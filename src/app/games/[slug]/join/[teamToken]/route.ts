import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { randomToken, sessionCookieName } from '@/lib/session';

export async function GET(_: Request, { params }: { params: { slug: string; teamToken: string } }) {
  const game = await prisma.game.findUnique({ where: { slug: params.slug } });
  if (!game) redirect('/');

  const team = await prisma.team.findFirst({
    where: { gameId: game.id, joinToken: params.teamToken },
  });

  if (!team) redirect(`/games/${params.slug}?join=invalid`);

  const session = await prisma.deviceSession.create({
    data: {
      gameId: game.id,
      teamId: team.id,
      token: randomToken(),
    },
  });

  cookies().set(sessionCookieName(), session.token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 30,
    path: '/',
  });

  redirect(`/games/${params.slug}?joined=${encodeURIComponent(team.name)}`);
}
