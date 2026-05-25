'use client';

import { FormEvent, useEffect, useMemo, useState, useTransition } from 'react';
import Toast from './Toast';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { divIcon, latLngBounds } from 'leaflet';

export type ExistingPoint = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
};

type PointCreateFormProps = {
  action: (formData: FormData) => void | Promise<void>;
  gameId: string;
  slug: string;
  existingPoints: ExistingPoint[];
  defaultRadius?: number;
  defaultValue?: number;
};

type LatLng = { latitude: number; longitude: number };

function InitialView({ points, fallbackCenter }: { points: ExistingPoint[]; fallbackCenter: [number, number] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) {
      map.setView(fallbackCenter, 14);
      return;
    }

    if (points.length === 1) {
      map.setView([points[0].latitude, points[0].longitude], 16);
      return;
    }

    const bounds = latLngBounds(points.map((point) => [point.latitude, point.longitude] as [number, number]));
    map.fitBounds(bounds, { padding: [40, 40] });
  }, [map, points, fallbackCenter]);

  return null;
}

function LocationSelector({ onSelect }: { onSelect: (location: LatLng) => void }) {
  useMapEvents({
    click(event) {
      onSelect({ latitude: event.latlng.lat, longitude: event.latlng.lng });
    },
  });
  return null;
}

export default function PointCreateForm({
  action,
  gameId,
  slug,
  existingPoints,
  defaultRadius = 25,
  defaultValue = 1,
}: PointCreateFormProps) {
  const [selected, setSelected] = useState<LatLng | null>(null);
  const [radius, setRadius] = useState<number>(defaultRadius);
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [toastVisible, setToastVisible] = useState(false);

  const fallbackCenter: [number, number] = existingPoints.length
    ? [existingPoints[0].latitude, existingPoints[0].longitude]
    : [50.087, 14.421];

  const selectedIcon = useMemo(
    () =>
      divIcon({
        html: '<div class="marker-dot" style="background: var(--primary); border-width: 4px"></div>',
        className: '',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      }),
    [],
  );

  const existingIcon = useMemo(
    () =>
      divIcon({
        html: '<div class="marker-dot" style="background: #94a3b8"></div>',
        className: '',
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      }),
    [],
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) {
      setTriedSubmit(true);
      return;
    }
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      await action(formData);
      setSelected(null);
      setTriedSubmit(false);
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 2000);
    });
  }

  return (
    <>
    <form className="grid" onSubmit={handleSubmit}>
      <input type="hidden" name="gameId" value={gameId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="latitude" value={selected ? selected.latitude : ''} readOnly />
      <input type="hidden" name="longitude" value={selected ? selected.longitude : ''} readOnly />

      <input name="name" placeholder="Název bodu" required />
      <textarea name="description" placeholder="Krátký popis (volitelné)" rows={2} />

      <div className="grid" style={{ gap: '0.25rem' }}>
        <span className="muted" style={{ fontSize: '0.9rem' }}>
          Klikněte do mapy pro výběr polohy nového bodu.
        </span>
        <div style={{ fontSize: '0.95rem' }}>
          Souřadnice:{' '}
          {selected ? (
            <strong>
              {selected.latitude.toFixed(6)}, {selected.longitude.toFixed(6)}
            </strong>
          ) : (
            <span className="muted">zatím nevybráno</span>
          )}
        </div>
      </div>

      <MapContainer center={fallbackCenter} zoom={15} scrollWheelZoom className="map-select">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <InitialView points={existingPoints} fallbackCenter={fallbackCenter} />
        <LocationSelector onSelect={setSelected} />
        {existingPoints.map((point) => (
          <Marker
            key={point.id}
            position={[point.latitude, point.longitude]}
            icon={existingIcon}
          >
            <Popup>
              <strong>{point.name}</strong>
              <br />
              {point.latitude.toFixed(6)}, {point.longitude.toFixed(6)}
            </Popup>
          </Marker>
        ))}
        {selected && (
          <>
            <Marker position={[selected.latitude, selected.longitude]} icon={selectedIcon} />
            <Circle
              center={[selected.latitude, selected.longitude]}
              radius={Math.max(radius, 1)}
              pathOptions={{ color: 'var(--primary)', fillColor: 'var(--primary)', fillOpacity: 0.15 }}
            />
          </>
        )}
      </MapContainer>

      <label className="grid">
        <span>Dosah v metrech</span>
        <input
          name="radiusMeters"
          type="number"
          min={1}
          step={1}
          defaultValue={defaultRadius}
          onChange={(event) => {
            const value = Number(event.target.value);
            setRadius(Number.isFinite(value) ? value : defaultRadius);
          }}
          required
        />
      </label>

      <label className="grid">
        <span>Hodnota skóre / minuta</span>
        <input name="value" type="number" min={0} step={1} defaultValue={defaultValue} required />
      </label>

      <button disabled={!selected || isPending}>Vytvořit bod</button>
      {!selected && triedSubmit && <p className="error">Než formulář odešlete, vyberte polohu na mapě.</p>}
    </form>
    {toastVisible && <Toast message="Bod vytvořen" />}
    </>
  );
}
