'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type Result = {
  ok: boolean;
  captureId?: string;
  team?: { name: string; color: string };
  point?: { name: string };
  distanceMeters?: number;
  error?: string;
};

type Team = { id: string; name: string; color: string };

export default function CaptureClient({
  pointCode,
  pointName,
  testMode,
  gameSlug,
  currentTeam,
  owner: initialOwner,
}: {
  pointCode: string;
  pointName: string;
  testMode: boolean;
  gameSlug: string;
  currentTeam: Team;
  owner: Team | null;
}) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [owner, setOwner] = useState<Team | null>(initialOwner);
  const [mapOpen, setMapOpen] = useState(false);

  useEffect(() => {
    const channel = new BroadcastChannel(`capture-game-${gameSlug}`);
    channel.onmessage = (event: MessageEvent<{ type: string }>) => {
      if (event.data.type === 'pong') setMapOpen(true);
    };
    channel.postMessage({ type: 'ping' });
    return () => channel.close();
  }, [gameSlug]);

  async function submitCapture(position?: GeolocationPosition) {
    const response = await fetch(`/api/capture/${pointCode}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        position
          ? {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracyMeters: position.coords.accuracy,
            }
          : {},
      ),
    });
    const data = (await response.json()) as Result;
    setResult(response.ok ? { ...data, ok: true } : { ...data, ok: false });
    if (response.ok) setOwner(currentTeam);
    setLoading(false);
  }

  async function capture() {
    setLoading(true);
    setResult(null);

    if (testMode) {
      await submitCapture();
      return;
    }

    if (!navigator.geolocation) {
      setResult({ ok: false, error: 'Tento prohlížeč nepodporuje zjištění polohy přes GPS.' });
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      submitCapture,
      (error) => {
        setResult({ ok: false, error: error.message || 'Nepodařilo se získat GPS polohu.' });
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  return (
    <div className="page">
      <div className="panel capture-card grid">
        <h1>Obsadit: {pointName}</h1>
        <p className="muted">Obsazení potvrďte pouze tehdy, když jste fyzicky u tohoto QR kódu.</p>
        {testMode && <p className="badge">Testovací režim – GPS se nebude kontrolovat</p>}

        {owner ? (
          <p>
            Aktuálně drží: <strong style={{ color: owner.color }}>{owner.name}</strong>
          </p>
        ) : (
          <p className="muted">Bod je neutrální.</p>
        )}

        {owner?.id === currentTeam.id ? (
          <p className="muted">Váš tým tento bod již drží.</p>
        ) : (
          <button onClick={capture} disabled={loading}>
            {loading ? (testMode ? 'Obsazuji…' : 'Kontroluji GPS…') : 'Potvrdit obsazení'}
          </button>
        )}

        {result?.ok && (
          <div className="success">
            <strong>Obsazeno!</strong> {result.point?.name} nyní patří týmu {result.team?.name}. Vzdálenost:{' '}
            {result.distanceMeters} m.
          </div>
        )}

        {result && !result.ok && <div className="error">{result.error ?? 'Obsazení se nezdařilo.'}</div>}

        {mapOpen
          ? <button onClick={() => window.close()}>Zavřít</button>
          : <Link href={`/games/${gameSlug}`}>Zpět na mapu</Link>
        }
      </div>
    </div>
  );
}
