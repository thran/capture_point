import type { CapturePoint, Game, PointTriplet, ScoringMomentAward, Team } from '@prisma/client';

type SlimCapture = { pointId: string; teamId: string; capturedAt: Date; pointValue: number };
type TripletWithPoints = PointTriplet & { points: CapturePoint[] };

export function calculateScores(
  game: Game,
  teams: Team[],
  captures: SlimCapture[],
  triplets: TripletWithPoints[],
  momentAwards: ScoringMomentAward[],
) {
  const scores = new Map(teams.map((team) => [team.id, 0]));
  const byPoint = new Map<string, SlimCapture[]>();

  for (const capture of captures) {
    const list = byPoint.get(capture.pointId) ?? [];
    list.push(capture);
    byPoint.set(capture.pointId, list);
  }

  const gameStart = game.startsAt.getTime();
  const scoringEnd = Math.min(Date.now(), game.endsAt.getTime());

  // --- continuous hold scoring ---
  for (const pointCaptures of byPoint.values()) {
    pointCaptures.sort((a, b) => a.capturedAt.getTime() - b.capturedAt.getTime());

    for (let i = 0; i < pointCaptures.length; i += 1) {
      const current = pointCaptures[i];
      const next = pointCaptures[i + 1];
      const start = Math.max(current.capturedAt.getTime(), gameStart);
      const end = next ? next.capturedAt.getTime() : scoringEnd;
      const ownedSeconds = Math.max(0, (end - start) / 1000);
      const pts = (ownedSeconds / 60) * current.pointValue;
      scores.set(current.teamId, (scores.get(current.teamId) ?? 0) + pts);
    }
  }

  // --- triplet bonus ---
  for (const triplet of triplets) {
    if (triplet.points.length !== 3) continue;

    type Window = { teamId: string; start: number; end: number };
    const timelines: Window[][] = triplet.points.map((point) => {
      const caps = (byPoint.get(point.id) ?? []).slice().sort((a, b) => a.capturedAt.getTime() - b.capturedAt.getTime());
      return caps.map((cap, i) => ({
        teamId: cap.teamId,
        start: Math.max(cap.capturedAt.getTime(), gameStart),
        end: caps[i + 1] ? caps[i + 1].capturedAt.getTime() : scoringEnd,
      })).filter((w) => w.end > w.start);
    });

    const boundaries = Array.from(
      new Set([gameStart, scoringEnd, ...timelines.flat().flatMap((w) => [w.start, w.end])]),
    ).sort((a, b) => a - b);

    for (let i = 0; i < boundaries.length - 1; i += 1) {
      const t = (boundaries[i] + boundaries[i + 1]) / 2;
      const intervalStart = boundaries[i];
      const intervalEnd = boundaries[i + 1];
      if (intervalEnd <= intervalStart) continue;

      const owners = timelines.map((windows) => {
        const w = windows.find((w) => w.start <= t && t < w.end);
        return w?.teamId ?? null;
      });

      if (owners[0] !== null && owners.every((o) => o === owners[0])) {
        const seconds = (intervalEnd - intervalStart) / 1000;
        const bonus = (seconds / 60) * triplet.bonusPerMinute;
        const teamId = owners[0];
        scores.set(teamId, (scores.get(teamId) ?? 0) + bonus);
      }
    }
  }

  // --- scoring moment awards ---
  for (const award of momentAwards) {
    scores.set(award.teamId, (scores.get(award.teamId) ?? 0) + award.points);
  }

  return teams
    .map((team) => ({
      teamId: team.id,
      name: team.name,
      color: team.color,
      score: Math.round((scores.get(team.id) ?? 0) * 10) / 10,
    }))
    .sort((a, b) => b.score - a.score);
}
