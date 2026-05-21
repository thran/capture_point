'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { divIcon } from 'leaflet';
import { Circle, MapContainer, Marker, Polygon, Popup, TileLayer, useMap } from 'react-leaflet';

export type MapPoint = {
  id: string;
  name: string;
  description: string | null;
  code: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  value: number;
  owner: null | { id: string; name: string; color: string };
  lastCapturedAt: string | null;
};

export type MapTriplet = {
  id: string;
  name: string;
  bonusPerMinute: number;
  pointIds: string[];
  holder: null | { id: string; name: string; color: string };
};

function markerIcon(color: string) {
  return divIcon({
    html: `<div class="marker-dot" style="background:${color}"></div>`,
    className: '',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

function UserRecenter({ position, minZoom = 15 }: { position: [number, number]; minZoom?: number }) {
  const map = useMap();
  const hasCenteredRef = useRef(false);

  useEffect(() => {
    if (!hasCenteredRef.current) {
      const currentZoom = map.getZoom();
      map.setView(position, Math.max(currentZoom, minZoom));
      hasCenteredRef.current = true;
    }
  }, [map, position, minZoom]);

  return null;
}

export default function GameMap({ points, triplets = [], testMode = false }: { points: MapPoint[]; triplets?: MapTriplet[]; testMode?: boolean }) {
  const [userPosition, setUserPosition] = useState<[number, number] | null>(null);
  const [userAccuracy, setUserAccuracy] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) return;

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setUserPosition([position.coords.latitude, position.coords.longitude]);
        setUserAccuracy(Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null);
      },
      () => {
        setUserPosition(null);
        setUserAccuracy(null);
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  const userIcon = useMemo(
    () =>
      divIcon({
        html: '<div class="marker-dot" style="background:#0ea5e9; box-shadow: 0 0 0 4px rgba(14, 165, 233, 0.35);"></div>',
        className: '',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      }),
    [],
  );

  const pointsById = useMemo(() => new Map(points.map((p) => [p.id, p])), [points]);

  const center = userPosition
    ? (userPosition as [number, number])
    : points.length
      ? ([points[0].latitude, points[0].longitude] as [number, number])
      : ([50.087, 14.421] as [number, number]);

  return (
    <MapContainer center={center} zoom={16} scrollWheelZoom className="map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {userPosition && <UserRecenter position={userPosition} />}

      {triplets.map((triplet) => {
        const pts = triplet.pointIds.map((id) => pointsById.get(id)).filter(Boolean) as MapPoint[];
        if (pts.length !== 3) return null;
        const color = triplet.holder?.color ?? '#94a3b8';
        const positions = pts.map((p) => [p.latitude, p.longitude] as [number, number]);
        return (
          <Polygon
            key={triplet.id}
            positions={positions}
            pathOptions={{ color, fillColor: color, fillOpacity: triplet.holder ? 0.15 : 0.05, weight: 2, dashArray: triplet.holder ? undefined : '6 4' }}
          >
            <Popup>
              <strong>{triplet.name}</strong>
              <br />
              Bonus: +{triplet.bonusPerMinute} bodů / minuta
              <br />
              {triplet.holder ? `Drží: ${triplet.holder.name}` : 'Nikdo nedrží všechny tři body'}
            </Popup>
          </Polygon>
        );
      })}

      {points.map((point) => (
        <Marker
          key={point.id}
          position={[point.latitude, point.longitude]}
          icon={markerIcon(point.owner?.color ?? '#94a3b8')}
        >
          <Popup>
            <strong>{point.name}</strong>
            {point.description && <><br />{point.description}</>}
            <br />
            +{point.value}/min
            {testMode && (
              <>
                <br />
                <a href={`/capture/${point.code}`}>Zabrat bod</a>
              </>
            )}
          </Popup>
        </Marker>
      ))}

      {userPosition && (
        <>
          <Marker position={userPosition} icon={userIcon}>
            <Popup>Vaše poloha</Popup>
          </Marker>
          {userAccuracy && userAccuracy > 0 && (
            <Circle
              center={userPosition}
              radius={Math.max(userAccuracy, 5)}
              pathOptions={{ color: '#0ea5e9', fillColor: '#0ea5e9', fillOpacity: 0.1 }}
            />
          )}
        </>
      )}
    </MapContainer>
  );
}
