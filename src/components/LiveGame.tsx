'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import { formatCzechDateTime, formatCzechTime } from '@/lib/date-time';
import type { MapPoint, MapTriplet } from './GameMap';

const GameMap = dynamic(() => import('./GameMap'), { ssr: false });

type MomentState = {
  id: string;
  name: string;
  scheduledAt: string;
  multiplier: number;
  triggeredAt: string | null;
  awards: { teamId: string; teamName: string; teamColor: string; points: number }[];
};

type RecentCapture = {
  pointName: string;
  teamName: string;
  teamColor: string;
  capturedAt: string;
};

type GameState = {
  game: {
    slug: string;
    name: string;
    startsAt: string;
    endsAt: string;
    status: string;
    testMode: boolean;
  };
  currentTeam: null | { id: string; name: string; color: string };
  points: MapPoint[];
  triplets: MapTriplet[];
  moments: MomentState[];
  scores: { teamId: string; name: string; color: string; score: number }[];
  recentCaptures: RecentCapture[];
};

function useCountdown(endsAt: string) {
  const [seconds, setSeconds] = useState(() => {
    return Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000));
  });

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSeconds(Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000)));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [endsAt]);

  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

export default function LiveGame({ slug, initialState }: { slug: string; initialState: GameState }) {
  const [state, setState] = useState(initialState);

  useEffect(() => {
    const channel = new BroadcastChannel(`capture-game-${slug}`);
    channel.onmessage = (event: MessageEvent<{ type: string }>) => {
      if (event.data.type === 'ping') channel.postMessage({ type: 'pong' });
    };
    return () => channel.close();
  }, [slug]);

  useEffect(() => {
    let controller = new AbortController();

    const load = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        controller.abort();
        controller = new AbortController();
        const response = await fetch(`/api/games/${slug}/state`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (response.ok) setState(await response.json());
      } catch {
        // aborted or network error — ignore
      }
    };

    const interval = window.setInterval(load, 5000);
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      controller.abort();
    };
  }, [slug]);

  const countdown = useCountdown(state.game.endsAt);

  return (
    <div style={{ display: 'grid', gap: '0.5rem', width: 'min(1100px, calc(100% - 1rem))', margin: '0 auto', padding: '0.5rem 0 1rem' }}>
      {state.game.testMode && (
        <p className="badge" style={{ justifySelf: 'start' }}>Testovací režim – GPS kontroly jsou vypnuté</p>
      )}

      <div className="grid two-col" style={{ gap: '0.5rem' }}>
        <section className="panel" style={{ padding: '0.5rem' }}>
          <GameMap points={state.points} triplets={state.triplets} testMode={state.game.testMode} />
        </section>

        <aside style={{ display: 'grid', gap: '0.5rem', alignContent: 'start' }}>
          <section className="panel" style={{ padding: '0.75rem' }}>
            <div className="list no-dividers">
              {state.scores.map((team, index) => (
                <div className="row" key={team.teamId}>
                  <span><strong>{team.name}</strong></span>
                  <strong style={{ color: team.color }}>{team.score}</strong>
                </div>
              ))}
            </div>
          </section>

          <section className="panel" style={{ padding: '0.75rem' }}>
            <div className="list no-dividers">
              {state.points.map((point) => (
                <div className="row" key={point.id}>
                  <span>{point.name}</span>
                  <span className="badge" style={{ background: point.owner?.color ?? '#e2e8f0', color: point.owner ? 'white' : undefined }}>
                    {point.owner?.name ?? 'Neutrální'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {state.recentCaptures.length > 0 && (
            <section className="panel" style={{ padding: '0.75rem' }}>
              <h2 style={{ margin: '0 0 0.5rem' }}>Poslední zabrání</h2>
              <div className="list no-dividers">
                {state.recentCaptures.map((c, i) => (
                  <div className="row" key={i}>
                    <span><strong style={{ color: c.teamColor }}>{c.teamName}</strong> → {c.pointName}</span>
                    <span className="muted" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>{formatCzechTime(new Date(c.capturedAt))}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {state.triplets.length > 0 && (
            <section className="panel" style={{ padding: '0.75rem' }}>
              <div className="grid" style={{ gap: '0.75rem' }}>
                {state.triplets.map((triplet) => {
                  const tripletPoints = triplet.pointIds
                    .map((id) => state.points.find((p) => p.id === id))
                    .filter(Boolean) as typeof state.points;
                  return (
                    <div key={triplet.id}>
                      <div className="row" style={{ borderBottom: 'none', paddingBottom: 0 }}>
                        <strong>{triplet.name}</strong>
                        <span className="muted" style={{ fontSize: '0.8rem' }}>+{triplet.bonusPerMinute}/min</span>
                      </div>
                      <div className="list no-dividers" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                        {tripletPoints.map((point) => (
                          <div className="row" key={point.id}>
                            <span>{point.name}</span>
                            <span className="badge" style={{ background: point.owner?.color ?? '#e2e8f0', color: point.owner ? 'white' : undefined }}>
                              {point.owner?.name ?? 'Neutrální'}
                            </span>
                          </div>
                        ))}
                      </div>
                      {triplet.holder && (
                        <p style={{ fontSize: '0.8rem', margin: '0.2rem 0 0', color: triplet.holder.color }}>
                          ✓ Bonus aktivní – {triplet.holder.name}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {state.moments.length > 0 && (
            <section className="panel" style={{ padding: '0.75rem' }}>
              <div style={{ display: 'grid', gap: '0.5rem' }}>
                {state.moments.map((moment) => (
                  <div key={moment.id}>
                    <div className="row" style={{ borderBottom: 'none', paddingBottom: 0 }}>
                      <strong>{moment.name}</strong>
                      <span className="muted" style={{ fontSize: '0.8rem' }}>
                        {moment.triggeredAt
                          ? formatCzechTime(new Date(moment.triggeredAt))
                          : formatCzechTime(new Date(moment.scheduledAt))}
                        {' '}×{moment.multiplier}
                      </span>
                    </div>
                    {moment.triggeredAt && moment.awards.length > 0 && (
                      <div className="list no-dividers" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                        {moment.awards.map((a) => (
                          <div className="row" key={a.teamId}>
                            <span style={{ color: a.teamColor }}>{a.teamName}</span>
                            <span>+{Math.round(a.points * 10) / 10}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>

      <footer className="panel" style={{ padding: '0.5rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, fontSize: '1.1rem' }}>{countdown}</span>
        {state.currentTeam ? (
          <span className="badge" style={{ background: state.currentTeam.color, color: 'white' }}>
            {state.currentTeam.name}
          </span>
        ) : (
          <span className="muted" style={{ fontSize: '0.85rem' }}>Naskenujte týmový QR kód</span>
        )}
      </footer>
    </div>
  );
}
