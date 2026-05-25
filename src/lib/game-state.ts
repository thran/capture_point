import { unstable_cache } from 'next/cache';
import { prisma } from './db';
import { calculateScores } from './scoring';

async function triggerPendingMoments(gameId: string) {
  // Fast pre-check: skip the heavy query if nothing is due
  const count = await prisma.scoringMoment.count({
    where: { gameId, triggeredAt: null, scheduledAt: { lte: new Date() } },
  });
  if (count === 0) return;

  const pending = await prisma.scoringMoment.findMany({
    where: { gameId, triggeredAt: null, scheduledAt: { lte: new Date() } },
    include: {
      game: {
        include: {
          points: true,
          triplets: { include: { points: true } },
          captures: { select: { pointId: true, teamId: true }, orderBy: { capturedAt: 'asc' } },
        },
      },
    },
  });

  for (const moment of pending) {
    const ownerByPoint = new Map<string, string>();
    for (const cap of moment.game.captures) {
      ownerByPoint.set(cap.pointId, cap.teamId);
    }

    const teamPoints = new Map<string, number>();
    const add = (teamId: string, pts: number) =>
      teamPoints.set(teamId, (teamPoints.get(teamId) ?? 0) + pts);

    for (const point of moment.game.points) {
      const owner = ownerByPoint.get(point.id);
      if (owner) add(owner, point.value * moment.multiplier);
    }

    for (const triplet of moment.game.triplets) {
      if (triplet.points.length !== 3) continue;
      const owners = triplet.points.map((p) => ownerByPoint.get(p.id) ?? null);
      if (owners[0] !== null && owners.every((o) => o === owners[0])) {
        add(owners[0], triplet.bonusPerMinute * moment.multiplier);
      }
    }

    await prisma.$transaction([
      prisma.scoringMomentAward.createMany({
        data: Array.from(teamPoints.entries()).map(([teamId, points]) => ({
          momentId: moment.id,
          teamId,
          points,
        })),
      }),
      prisma.scoringMoment.update({
        where: { id: moment.id },
        data: { triggeredAt: new Date() },
      }),
    ]);
  }
}

// Captures only need these three fields for scoring + ownership
type SlimCapture = { pointId: string; teamId: string; capturedAt: Date; pointValue: number };

async function fetchGameState(slug: string) {
  const game = await prisma.game.findUnique({
    where: { slug },
    include: {
      teams: true,
      points: { orderBy: { name: 'asc' } },
      captures: {
        select: { pointId: true, teamId: true, capturedAt: true },
        orderBy: { capturedAt: 'asc' },
      },
      triplets: { include: { points: true } },
      moments: { include: { awards: true } },
    },
  });

  if (!game) return null;

  const recentCaptures = await prisma.capture.findMany({
    where: { gameId: game.id },
    select: { capturedAt: true, point: { select: { name: true } }, team: { select: { name: true, color: true } } },
    orderBy: { capturedAt: 'desc' },
    take: 20,
  });

  const pointValueById = new Map(game.points.map((p) => [p.id, p.value]));
  const captures: SlimCapture[] = game.captures.map((c) => ({
    ...c,
    pointValue: pointValueById.get(c.pointId) ?? 0,
  }));

  const latestByPoint = new Map<string, SlimCapture>();
  for (const cap of captures) {
    latestByPoint.set(cap.pointId, cap);
  }

  const teamsById = new Map(game.teams.map((t) => [t.id, t]));
  const momentAwards = game.moments.flatMap((m) => m.awards);

  const mappedPoints = game.points.map((point) => {
    const latest = latestByPoint.get(point.id);
    const owner = latest ? teamsById.get(latest.teamId) : null;
    return {
      id: point.id,
      name: point.name,
      description: point.description,
      code: point.code,
      latitude: point.latitude,
      longitude: point.longitude,
      radiusMeters: point.radiusMeters,
      value: point.value,
      owner: owner ? { id: owner.id, name: owner.name, color: owner.color } : null,
      lastCapturedAt: latest?.capturedAt.toISOString() ?? null,
    };
  });

  const ownerByPointId = new Map(mappedPoints.map((p) => [p.id, p.owner]));

  return {
    game: {
      id: game.id,
      slug: game.slug,
      name: game.name,
      startsAt: game.startsAt.toISOString(),
      endsAt: game.endsAt.toISOString(),
      status: game.status,
      testMode: game.testMode,
      showCaptureLinks: game.showCaptureLinks,
      hideScore: game.hideScore,
      message: game.message,
      fightTypes: game.fightTypes.split(',').map((s) => s.trim()).filter(Boolean),
    },
    points: mappedPoints,
    triplets: game.triplets.map((triplet) => {
      const owners = triplet.points.map((p) => ownerByPointId.get(p.id) ?? null);
      const holder =
        owners.length === 3 && owners[0] !== null && owners.every((o) => o?.id === owners[0]?.id)
          ? owners[0]
          : null;
      return {
        id: triplet.id,
        name: triplet.name,
        bonusPerMinute: triplet.bonusPerMinute,
        pointIds: triplet.points.map((p) => p.id),
        holder,
      };
    }),
    moments: game.moments.map((moment) => ({
      id: moment.id,
      name: moment.name,
      scheduledAt: moment.scheduledAt.toISOString(),
      multiplier: moment.multiplier,
      triggeredAt: moment.triggeredAt?.toISOString() ?? null,
      awards: moment.awards.map((a) => {
        const team = teamsById.get(a.teamId);
        return { teamId: a.teamId, teamName: team?.name ?? '', teamColor: team?.color ?? '#94a3b8', points: a.points };
      }),
    })),
    scores: calculateScores(game, game.teams, captures, game.triplets, momentAwards),
    recentCaptures: recentCaptures.map((c) => ({
      pointName: c.point.name,
      teamName: c.team.name,
      teamColor: c.team.color,
      capturedAt: c.capturedAt.toISOString(),
    })),
  };
}

const getCachedGameState = unstable_cache(fetchGameState, ['game-state'], { revalidate: 2 });

export async function getGameState(slug: string, sessionToken?: string) {
  const slugRecord = await prisma.game.findUnique({ where: { slug }, select: { id: true } });
  if (!slugRecord) return null;

  await triggerPendingMoments(slugRecord.id);

  const state = await getCachedGameState(slug);
  if (!state) return null;

  const currentSession = sessionToken
    ? await prisma.deviceSession.findUnique({ where: { token: sessionToken }, include: { team: true } })
    : null;

  const currentTeam =
    currentSession && currentSession.gameId === state.game.id
      ? { id: currentSession.team.id, name: currentSession.team.name, color: currentSession.team.color }
      : null;

  const { id: _id, ...gameWithoutId } = state.game;
  return { ...state, game: gameWithoutId, currentTeam };
}
