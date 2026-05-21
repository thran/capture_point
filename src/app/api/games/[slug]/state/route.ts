import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getGameState } from '@/lib/game-state';
import { sessionCookieName } from '@/lib/session';

export async function GET(_: Request, { params }: { params: { slug: string } }) {
  const token = cookies().get(sessionCookieName())?.value;
  const state = await getGameState(params.slug, token);

  if (!state) {
    return NextResponse.json({ error: 'Hra nebyla nalezena' }, { status: 404 });
  }

  return NextResponse.json(state);
}
