'use client';

import Link from 'next/link';
import { useState } from 'react';

type Result = {
  ok: boolean;
  captureId?: string;
  team?: { name: string; color: string };
  point?: { name: string };
  distanceMeters?: number;
  error?: string;
};

export default function CaptureClient({
  pointCode,
  pointName,
  testMode,
  gameSlug,
}: {
  pointCode: string;
  pointName: string;
  testMode: boolean;
  gameSlug: string;
}) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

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
        <h1>Zabrat bod: {pointName}</h1>
        <p className="muted">Zabrání potvrďte pouze tehdy, když jste fyzicky u tohoto QR kódu.</p>
        {testMode && <p className="badge">Testovací režim – GPS se nebude kontrolovat</p>}

        <button onClick={capture} disabled={loading}>
          {loading ? (testMode ? 'Zabírám…' : 'Kontroluji GPS…') : 'Potvrdit zabrání'}
        </button>

        {result?.ok && (
          <div className="success">
            <strong>Zabráno!</strong> Bod {result.point?.name} nyní patří týmu {result.team?.name}. Vzdálenost:{' '}
            {result.distanceMeters} m.
          </div>
        )}

        {result && !result.ok && <div className="error">{result.error ?? 'Zabrání se nezdařilo.'}</div>}

        <Link href={`/games/${gameSlug}`}>Zpět na mapu</Link>
      </div>
    </div>
  );
}
