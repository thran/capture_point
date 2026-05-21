import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import CaptureClient from '@/components/CaptureClient';
import { prisma } from '@/lib/db';
import { sessionCookieName } from '@/lib/session';

export default async function CapturePage({ params }: { params: { pointCode: string } }) {
  const token = cookies().get(sessionCookieName())?.value;

  if (!token) {
    return (
      <div className="page">
        <div className="panel capture-card grid">
          <h1>Naskenujte týmový QR kód</h1>
          <p className="muted">Před zabíráním bodů se nejprve připojte k týmu naskenováním týmového QR kódu.</p>
        </div>
      </div>
    );
  }

  const session = await prisma.deviceSession.findUnique({
    where: { token },
    include: { game: true, team: { select: { id: true, name: true, color: true } } },
  });

  if (!session) notFound();

  const point = await prisma.capturePoint.findFirst({
    where: { gameId: session.gameId, code: params.pointCode },
  });

  if (!point) notFound();

  const lastCapture = await prisma.capture.findFirst({
    where: { pointId: point.id },
    orderBy: { capturedAt: 'desc' },
    include: { team: { select: { id: true, name: true, color: true } } },
  });

  return (
    <CaptureClient
      pointCode={params.pointCode}
      pointName={point.name}
      testMode={session.game.testMode}
      gameSlug={session.game.slug}
      currentTeam={{ id: session.teamId, name: session.team.name, color: session.team.color }}
      owner={lastCapture ? { id: lastCapture.team.id, name: lastCapture.team.name, color: lastCapture.team.color } : null}
    />
  );
}
