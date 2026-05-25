'use client';

import { FormEvent, useMemo, useState, useTransition } from 'react';
import Toast from './Toast';
import { Circle, MapContainer, Marker, TileLayer } from 'react-leaflet';
import { divIcon } from 'leaflet';

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  pointId: string;
  slug: string;
  name: string;
  description: string | null;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  value: number;
};

export default function PointEditForm({ action, pointId, slug, name, description, latitude, longitude, radiusMeters, value }: Props) {
  const [position, setPosition] = useState({ latitude, longitude });
  const [radius, setRadius] = useState(radiusMeters);
  const [isPending, startTransition] = useTransition();
  const [toastVisible, setToastVisible] = useState(false);

  const markerIcon = useMemo(
    () =>
      divIcon({
        html: '<div class="marker-dot" style="background: var(--primary); border-width: 4px"></div>',
        className: '',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      }),
    [],
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      await action(formData);
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 2000);
    });
  }

  return (
    <>
      <form className="grid" onSubmit={handleSubmit}>
        <input type="hidden" name="pointId" value={pointId} />
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="latitude" value={position.latitude} readOnly />
        <input type="hidden" name="longitude" value={position.longitude} readOnly />

        <input name="name" placeholder="Název bodu" defaultValue={name} required />
        <textarea name="description" placeholder="Krátký popis (volitelné)" defaultValue={description ?? ''} rows={2} />

        <div>
          <p className="muted" style={{ fontSize: '0.85rem', marginBottom: '0.4rem' }}>Přetáhněte bod pro změnu polohy.</p>
          <MapContainer center={[latitude, longitude]} zoom={17} scrollWheelZoom className="map-select">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Marker
              position={[position.latitude, position.longitude]}
              icon={markerIcon}
              draggable
              eventHandlers={{
                dragend(event) {
                  const { lat, lng } = (event.target as { getLatLng(): { lat: number; lng: number } }).getLatLng();
                  setPosition({ latitude: lat, longitude: lng });
                },
              }}
            />
            <Circle
              center={[position.latitude, position.longitude]}
              radius={Math.max(radius, 1)}
              pathOptions={{ color: 'var(--primary)', fillColor: 'var(--primary)', fillOpacity: 0.15 }}
            />
          </MapContainer>
          <p className="muted" style={{ fontSize: '0.78rem', marginTop: '0.25rem' }}>
            {position.latitude.toFixed(6)}, {position.longitude.toFixed(6)}
          </p>
        </div>

        <label className="grid">
          <span>Dosah v metrech</span>
          <input
            name="radiusMeters"
            type="number"
            min={1}
            step={1}
            defaultValue={radiusMeters}
            onChange={(e) => { const v = Number(e.target.value); if (v > 0) setRadius(v); }}
          />
        </label>

        <label className="grid">
          <span>Hodnota skóre / minuta</span>
          <input name="value" type="number" min={0} step={1} defaultValue={value} />
        </label>

        <button disabled={isPending}>Uložit bod</button>
      </form>
      {toastVisible && <Toast message="Bod uložen" />}
    </>
  );
}
