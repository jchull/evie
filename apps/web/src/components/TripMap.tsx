import { MapContainer, TileLayer, Polyline, CircleMarker, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

interface RoutePoint {
  lat: number;
  lng: number;
  ts: number;
  speedMph: number;
  powerKw: number;
}

interface TripMapProps {
  routePoints: RoutePoint[];
  height?: string;
}

// Map speed mph → color (green=slow, yellow=medium, red=fast)
function speedColor(speedMph: number): string {
  if (speedMph < 25) return '#22c55e'; // green-500
  if (speedMph < 45) return '#eab308'; // yellow-500
  if (speedMph < 65) return '#f97316'; // orange-500
  return '#ef4444'; // red-500
}

export function TripMap({ routePoints, height = '300px' }: TripMapProps) {
  if (routePoints.length < 2) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center rounded-xl bg-gray-100 text-sm text-gray-400"
      >
        Not enough route points to display map
      </div>
    );
  }

  const center = routePoints[Math.floor(routePoints.length / 2)]!;
  const start = routePoints[0]!;
  const end = routePoints[routePoints.length - 1]!;

  // Build colored polyline segments
  const segments: Array<{ positions: [number, number][]; color: string }> = [];
  for (let i = 0; i < routePoints.length - 1; i++) {
    const p = routePoints[i]!;
    const next = routePoints[i + 1]!;
    segments.push({
      positions: [
        [p.lat, p.lng],
        [next.lat, next.lng],
      ],
      color: speedColor(p.speedMph),
    });
  }

  return (
    <div style={{ height }} className="overflow-hidden rounded-xl">
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={13}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {segments.map((seg, i) => (
          <Polyline key={i} positions={seg.positions} color={seg.color} weight={4} opacity={0.85} />
        ))}

        {/* Start marker */}
        <CircleMarker center={[start.lat, start.lng]} radius={8} color="#22c55e" fillColor="#22c55e" fillOpacity={1}>
          <Tooltip permanent direction="top">Start</Tooltip>
        </CircleMarker>

        {/* End marker */}
        <CircleMarker center={[end.lat, end.lng]} radius={8} color="#ef4444" fillColor="#ef4444" fillOpacity={1}>
          <Tooltip permanent direction="top">End</Tooltip>
        </CircleMarker>
      </MapContainer>
    </div>
  );
}
