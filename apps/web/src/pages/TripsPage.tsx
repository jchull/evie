import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGetTripsQuery } from '../store/tripsApi.js';

export function TripsPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useGetTripsQuery({ page, pageSize: 20 });

  return (
    <div className="p-8">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Trips</h1>

      {isLoading && <p className="text-sm text-gray-400">Loading…</p>}

      {data && (
        <>
          <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-200">
            <table className="min-w-full divide-y divide-gray-100">
              <thead>
                <tr className="bg-gray-50 text-xs font-medium uppercase tracking-wide text-gray-400">
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-left">Route</th>
                  <th className="px-4 py-3 text-right">Distance</th>
                  <th className="px-4 py-3 text-right">Duration</th>
                  <th className="px-4 py-3 text-right">Efficiency</th>
                  <th className="px-4 py-3 text-right">Energy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.items.map((t) => (
                  <tr key={t.id} className="text-sm hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-500">
                      {new Date(t.startTime).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <Link to={`/trips/${t.id}`} className="text-brand-600 hover:underline">
                        View trip
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-gray-900">
                      {t.distanceMiles.toFixed(1)} mi
                    </td>
                    <td className="px-4 py-3 text-right text-gray-500">{t.durationMinutes} min</td>
                    <td className="px-4 py-3 text-right text-gray-500">
                      {t.efficiencyWhPerMile.toFixed(0)} Wh/mi
                    </td>
                    <td className="px-4 py-3 text-right text-gray-500">
                      {t.energyUsedKwh.toFixed(2)} kWh
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
            <span>{data.total} trips total</span>
            <div className="flex gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-gray-200 px-3 py-1.5 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="px-2 py-1.5">
                {page} / {data.pages}
              </span>
              <button
                disabled={page >= data.pages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-gray-200 px-3 py-1.5 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}

      {data?.items.length === 0 && (
        <p className="text-sm text-gray-400">No trips yet.</p>
      )}
    </div>
  );
}
