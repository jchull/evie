import { useParams, Link } from 'react-router-dom';
import { useGetTripQuery } from '../store/tripsApi.js';
import { TripMap } from '../components/TripMap.js';
import { SpeedChart } from '../components/charts/SpeedChart.js';

export function TripDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: trip, isLoading, error } = useGetTripQuery(id!);

  if (isLoading) return <div className="p-8 text-sm text-gray-400">Loading…</div>;
  if (error || !trip) return <div className="p-8 text-sm text-red-500">Trip not found.</div>;

  return (
    <div className="p-8">
      <div className="mb-4">
        <Link to="/trips" className="text-sm text-brand-600 hover:underline">← Trips</Link>
      </div>

      <h1 className="mb-1 text-xl font-bold text-gray-900">
        {new Date(trip.startTime).toLocaleDateString('en-US', {
          weekday: 'long', month: 'long', day: 'numeric',
        })}
      </h1>
      <p className="mb-6 text-sm text-gray-500">
        {new Date(trip.startTime).toLocaleTimeString()} –{' '}
        {new Date(trip.endTime).toLocaleTimeString()}
      </p>

      {/* Stats strip */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Distance', value: `${trip.distanceMiles.toFixed(1)} mi` },
          { label: 'Duration', value: `${trip.durationMinutes} min` },
          { label: 'Efficiency', value: `${trip.efficiencyWhPerMile.toFixed(0)} Wh/mi` },
          { label: 'Energy', value: `${trip.energyUsedKwh.toFixed(2)} kWh` },
          { label: 'Max speed', value: `${trip.maxSpeedMph.toFixed(0)} mph` },
          { label: 'Avg speed', value: `${trip.avgSpeedMph.toFixed(0)} mph` },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-lg bg-white p-3 shadow-sm ring-1 ring-gray-200">
            <p className="text-xs text-gray-400">{label}</p>
            <p className="mt-0.5 font-semibold text-gray-900">{value}</p>
          </div>
        ))}
      </div>

      {/* Map */}
      <div className="mb-6">
        <TripMap routePoints={trip.routePoints} height="320px" />
      </div>

      {/* Speed + power chart */}
      {trip.routePoints.length > 1 && (
        <div className="mb-4">
          <SpeedChart routePoints={trip.routePoints} />
        </div>
      )}

      {/* Weather */}
      {trip.avgOutsideTempCelsius != null && (
        <p className="text-xs text-gray-400">
          Avg outside temp: {trip.avgOutsideTempCelsius.toFixed(1)}°C
          {trip.weather.description && ` · ${trip.weather.description}`}
          {trip.weather.source && ` (${trip.weather.source})`}
        </p>
      )}

      <p className="mt-1 text-xs text-gray-400">
        {trip.segmentCount} segment{trip.segmentCount !== 1 ? 's' : ''},{' '}
        {trip.gapsFilledCount} gap{trip.gapsFilledCount !== 1 ? 's' : ''} merged ·{' '}
        {trip.routePoints.length} route points
      </p>
    </div>
  );
}
