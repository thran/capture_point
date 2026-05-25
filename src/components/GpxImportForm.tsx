'use client';

import { ChangeEvent, FormEvent, useRef, useState, useTransition } from 'react';
import Toast from './Toast';

type WaypointPreview = {
  name: string;
  description: string | null;
  latitude: number;
  longitude: number;
};

type GpxImportFormProps = {
  action: (formData: FormData) => void | Promise<void>;
  gameId: string;
  slug: string;
};

function parseGpx(xml: string): WaypointPreview[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const wpts = Array.from(doc.getElementsByTagName('wpt'));
  return wpts.flatMap((wpt) => {
    const lat = parseFloat(wpt.getAttribute('lat') ?? '');
    const lon = parseFloat(wpt.getAttribute('lon') ?? '');
    if (!isFinite(lat) || !isFinite(lon)) return [];
    const name = wpt.getElementsByTagName('name')[0]?.textContent?.trim() || `Bod ${lat.toFixed(5)},${lon.toFixed(5)}`;
    const desc = wpt.getElementsByTagName('desc')[0]?.textContent?.trim() || null;
    return [{ name, description: desc, latitude: lat, longitude: lon }];
  });
}

export default function GpxImportForm({ action, gameId, slug }: GpxImportFormProps) {
  const [waypoints, setWaypoints] = useState<WaypointPreview[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [toastVisible, setToastVisible] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      setWaypoints(parseGpx(e.target?.result as string));
    };
    reader.readAsText(file);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set('points', JSON.stringify(waypoints));
    startTransition(async () => {
      await action(formData);
      setWaypoints([]);
      setFileName(null);
      formRef.current?.reset();
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 2000);
    });
  }

  return (
    <>
    <form ref={formRef} className="grid" onSubmit={handleSubmit}>
      <input type="hidden" name="gameId" value={gameId} />
      <input type="hidden" name="slug" value={slug} />

      <input type="file" accept=".gpx" onChange={handleFile} required />

      {fileName && (
        <p className="muted" style={{ fontSize: '0.9rem' }}>
          {waypoints.length > 0
            ? `Nalezeno ${waypoints.length} trasových bodů v souboru ${fileName}`
            : `V souboru ${fileName} nebyly nalezeny žádné trasové body.`}
        </p>
      )}

      {waypoints.length > 0 && (
        <div className="list" style={{ maxHeight: '180px', overflowY: 'auto', fontSize: '0.85rem' }}>
          {waypoints.map((wp, i) => (
            <div className="row" key={i}>
              <span>{wp.name}</span>
              <span className="muted">{wp.latitude.toFixed(5)}, {wp.longitude.toFixed(5)}</span>
            </div>
          ))}
        </div>
      )}

      <label className="grid">
        <span>Dosah v metrech (pro všechny body)</span>
        <input name="radiusMeters" type="number" min={1} step={1} defaultValue={25} required />
      </label>

      <label className="grid">
        <span>Hodnota skóre / minuta (pro všechny body)</span>
        <input name="value" type="number" min={0} step={1} defaultValue={1} required />
      </label>

      <button disabled={waypoints.length === 0 || isPending}>
        {isPending ? 'Importuji…' : `Importovat ${waypoints.length > 0 ? `${waypoints.length} bodů` : 'body'}`}
      </button>
    </form>
    {toastVisible && <Toast message="Body importovány" />}
    </>
  );
}
