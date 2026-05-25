'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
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
    showCaptureLinks: boolean;
    hideScore: boolean;
    message: string;
    fightTypes: string[];
  };
  currentTeam: null | { id: string; name: string; color: string };
  points: MapPoint[];
  triplets: MapTriplet[];
  moments: MomentState[];
  scores: { teamId: string; name: string; color: string; score: number }[];
  recentCaptures: RecentCapture[];
};

function useCountdown(endsAt: string) {
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    const compute = () => Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000));
    setSeconds(compute());
    const interval = window.setInterval(() => setSeconds(compute()), 1000);
    return () => window.clearInterval(interval);
  }, [endsAt]);

  if (seconds === null) return null;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

export default function LiveGame({ slug, initialState }: { slug: string; initialState: GameState }) {
  const [state, setState] = useState(initialState);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [drawnFight, setDrawnFight] = useState<string | null>(null);
  const [rolling, setRolling] = useState(false);
  const [rollDisplay, setRollDisplay] = useState('');
  const rollInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  const drawFight = () => {
    const types = state.game.fightTypes;
    if (types.length === 0 || rolling) return;
    const result = types[Math.floor(Math.random() * types.length)];
    setRolling(true);
    setRollDisplay(types[Math.floor(Math.random() * types.length)]);
    let elapsed = 0;
    rollInterval.current = setInterval(() => {
      elapsed += 80;
      if (elapsed >= 1000) {
        clearInterval(rollInterval.current!);
        setRolling(false);
        setDrawnFight(result);
      } else {
        setRollDisplay(types[Math.floor(Math.random() * types.length)]);
      }
    }, 80);
  };

  const focusPoint = (id: string) => setSelectedPointId((prev) => (prev === id ? `${id}-${Date.now()}` : id));

  const rateByTeamId = useMemo(() => {
    const map = new Map<string, number>();
    for (const point of state.points) {
      if (point.owner) map.set(point.owner.id, (map.get(point.owner.id) ?? 0) + point.value);
    }
    for (const triplet of state.triplets) {
      if (triplet.holder) map.set(triplet.holder.id, (map.get(triplet.holder.id) ?? 0) + triplet.bonusPerMinute);
    }
    return map;
  }, [state.points, state.triplets]);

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

  const countdownToStart = useCountdown(state.game.startsAt);
  const countdownToEnd = useCountdown(state.game.endsAt);

  return (
    <div style={{ display: 'grid', gap: '0.5rem', width: 'min(1100px, calc(100% - 1rem))', margin: '0 auto', padding: '0.5rem 0 1rem' }}>
      {state.game.testMode && (
        <p className="badge" style={{ justifySelf: 'start' }}>Testovací režim – GPS kontroly jsou vypnuté</p>
      )}

      {state.game.message && (
        <div className="panel" style={{ padding: '0.75rem 1rem', background: '#fefce8', borderLeft: '4px solid #eab308', display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
          <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>📢</span>
          <p style={{ margin: 0, fontWeight: 500, whiteSpace: 'pre-wrap' }}>{state.game.message}</p>
        </div>
      )}

      <div className="grid two-col" style={{ gap: '0.5rem' }}>
        <section className="panel" style={{ padding: '0.5rem' }}>
          <GameMap points={state.points} triplets={state.triplets} testMode={state.game.testMode} showCaptureLinks={state.game.showCaptureLinks} selectedPointId={selectedPointId} />
        </section>

        <aside style={{ display: 'grid', gap: '0.5rem', alignContent: 'start' }}>
          {state.game.fightTypes.length > 0 && (
            <section className="panel" style={{ padding: '0.75rem', textAlign: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <button onClick={drawFight} disabled={rolling} style={{ flexShrink: 0 }}>🎲</button>
                <span style={{
                  fontSize: '1.4rem', fontWeight: 700, flex: 1, textAlign: 'left',
                  opacity: rolling ? 0.4 : 1,
                  filter: rolling ? 'blur(2px)' : 'none',
                  color: !drawnFight && !rolling ? '#94a3b8' : undefined,
                }}>
                  {rolling ? rollDisplay : (drawnFight ?? 'Vylosovat druh boje')}
                </span>
              </div>
            </section>
          )}

          {!state.game.hideScore && (
            <section className="panel" style={{ padding: '0.75rem' }}>
              <div className="list no-dividers">
                {state.scores.map((team) => {
                  const rate = rateByTeamId.get(team.teamId) ?? 0;
                  return (
                    <div className="row" key={team.teamId}>
                      <span><strong>{team.name}</strong></span>
                      <span style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem' }}>
                        {rate > 0 && <span className="muted" style={{ fontSize: '0.78rem' }}>+{rate}/min</span>}
                        <strong style={{ color: team.color }}>{Math.round(team.score * 10) / 10}</strong>
                      </span>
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
                            <span style={{ cursor: 'pointer', textDecoration: 'underline dotted' }} onClick={() => focusPoint(point.id)}>{point.name}</span>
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

          {state.recentCaptures.length > 0 && (
            <section className="panel" style={{ padding: '0.75rem' }}>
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

          <section className="panel" style={{ padding: '0.75rem' }}>
            <div className="list no-dividers">
              {state.points.map((point) => (
                <div className="row" key={point.id}>
                  <span style={{ cursor: 'pointer', textDecoration: 'underline dotted' }} onClick={() => focusPoint(point.id)}>{point.name}</span>
                  <span className="badge" style={{ background: point.owner?.color ?? '#e2e8f0', color: point.owner ? 'white' : undefined }}>
                    {point.owner?.name ?? 'Neutrální'}
                  </span>
                </div>
              ))}
            </div>
          </section>

        </aside>
      </div>

      <footer className="panel" style={{ padding: '0.5rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {(() => {
          const now = Date.now();
          const started = now >= new Date(state.game.startsAt).getTime();
          const ended = now >= new Date(state.game.endsAt).getTime();
          if (state.game.status === 'FINISHED' || (state.game.status === 'ACTIVE' && ended)) {
            return <span className="muted" style={{ fontSize: '0.85rem' }}>Hra skončila</span>;
          }
          if (state.game.status === 'DRAFT') {
            return started
              ? <span className="muted" style={{ fontSize: '0.85rem' }}>Hra není aktivní</span>
              : <span style={{ fontSize: '0.85rem' }}>Začátek za <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{countdownToStart}</strong></span>;
          }
          if (!started) {
            return <span style={{ fontSize: '0.85rem' }}>Začátek za <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{countdownToStart}</strong></span>;
          }
          return <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, fontSize: '1.1rem' }}>{countdownToEnd}</span>;
        })()}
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
