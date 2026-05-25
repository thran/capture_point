import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import LiveGame from '@/components/LiveGame';
import { getGameState } from '@/lib/game-state';
import { sessionCookieName } from '@/lib/session';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const state = await getGameState(params.slug);
  return { title: state?.game.name ?? 'Hra' };
}

export default async function GamePage({ params }: { params: { slug: string } }) {
  const token = cookies().get(sessionCookieName())?.value;
  const state = await getGameState(params.slug, token);

  if (!state) notFound();

  return <LiveGame slug={params.slug} initialState={state} />;
}
