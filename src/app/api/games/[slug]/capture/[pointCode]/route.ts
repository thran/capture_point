import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { distanceMeters } from '@/lib/geo';
import { sessionCookieName } from '@/lib/session';

const MAX_ACCURACY_METERS = 60;
const DUPLICATE_WINDOW_SECONDS = 10;

type Body = {
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number;
};

export async function POST(request: Request, { params }: { params: { slug: string; pointCode: string } }) {
  const body = (await request.json()) as Body;
  const token = cookies().get(sessionCookieName())?.value;

  if (!token) {
    return NextResponse.json({ error: 'Před obsazováním bodů naskenujte týmový QR kód.' }, { status: 401 });
  }

  const game = await prisma.game.findUnique({ where: { slug: params.slug } });
  if (!game) return NextResponse.json({ error: 'Hra nebyla nalezena.' }, { status: 404 });

  const now = new Date();
  if (game.status !== 'ACTIVE' || now < game.startsAt || now > game.endsAt) {
    return NextResponse.json({ error: 'Hra nyní není aktivní.' }, { status: 409 });
  }

  const session = await prisma.deviceSession.findUnique({ where: { token }, include: { team: true } });
  if (!session || session.gameId !== game.id) {
    return NextResponse.json({ error: 'Neplatné týmové přihlášení.' }, { status: 401 });
  }

  const point = await prisma.capturePoint.findFirst({ where: { gameId: game.id, code: params.pointCode } });
  if (!point) return NextResponse.json({ error: 'Obsazený bod nebyl nalezen.' }, { status: 404 });

  const hasGps =
    typeof body.latitude === 'number' &&
    typeof body.longitude === 'number' &&
    typeof body.accuracyMeters === 'number';

  if (!game.testMode && !hasGps) {
    return NextResponse.json({ error: 'Chybí GPS poloha.' }, { status: 400 });
  }

  if (!game.testMode && body.accuracyMeters! > MAX_ACCURACY_METERS) {
    return NextResponse.json(
      { error: `Přesnost GPS je příliš nízká (${Math.round(body.accuracyMeters!)} m). Zkuste to znovu venku nebo blíže k bodu.` },
      { status: 400 },
    );
  }

  const submittedLatitude = hasGps ? body.latitude! : point.latitude;
  const submittedLongitude = hasGps ? body.longitude! : point.longitude;
  const submittedAccuracy = hasGps ? body.accuracyMeters! : 0;

  const distance = game.testMode
    ? 0
    : distanceMeters(
        { latitude: submittedLatitude, longitude: submittedLongitude },
        { latitude: point.latitude, longitude: point.longitude },
      );

  if (!game.testMode && distance > point.radiusMeters) {
    return NextResponse.json(
      { error: `Jste vzdáleni ${Math.round(distance)} m. Požadovaná vzdálenost je maximálně ${Math.round(point.radiusMeters)} m.` },
      { status: 400 },
    );
  }

  const duplicate = await prisma.capture.findFirst({
    where: {
      pointId: point.id,
      teamId: session.teamId,
      capturedAt: { gte: new Date(now.getTime() - DUPLICATE_WINDOW_SECONDS * 1000) },
    },
  });

  if (duplicate) {
    return NextResponse.json({ error: 'Tento bod právě zabral váš tým.' }, { status: 409 });
  }

  const capture = await prisma.capture.create({
    data: {
      gameId: game.id,
      pointId: point.id,
      teamId: session.teamId,
      deviceSessionId: session.id,
      latitude: submittedLatitude,
      longitude: submittedLongitude,
      accuracyMeters: submittedAccuracy,
      distanceMeters: distance,
    },
  });

  await prisma.deviceSession.update({ where: { id: session.id }, data: { lastSeenAt: now } });

  return NextResponse.json({
    ok: true,
    captureId: capture.id,
    team: { name: session.team.name, color: session.team.color },
    point: { name: point.name },
    distanceMeters: Math.round(distance),
  });
}
