// TODO Epic 8: Charging session detection + analytics UI
import { useGetSessionsQuery, useGetChargingAnalyticsQuery } from '../store/chargingApi.js';

const locationBadge: Record<string, string> = {
  home: 'bg-blue-50 text-blue-700',
  supercharger: 'bg-red-50 text-red-700',
  destination: 'bg-purple-50 text-purple-700',
  other: 'bg-gray-100 text-gray-600',
};

export function ChargingPage() {
  const { data: sessions, isLoading } = useGetSessionsQuery({ pageSize: 20 });
  const { data: analytics } = useGetChargingAnalyticsQuery({});

  return (
    <div className="p-8">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Charging</h1>

      {analytics && (
        <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-200">
            <p className="text-xs text-gray-400">Total energy</p>
            <p className="mt-1 text-xl font-bold text-gray-900">{analytics.totalEnergyKwh.toFixed(1)} kWh</p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-200">
            <p className="text-xs text-gray-400">Total cost</p>
            <p className="mt-1 text-xl font-bold text-gray-900">${analytics.totalCostUsd.toFixed(2)}</p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-200">
            <p className="text-xs text-gray-400">Home sessions</p>
            <p className="mt-1 text-xl font-bold text-gray-900">
              {analytics.byLocationType['home']?.sessions ?? 0}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-200">
            <p className="text-xs text-gray-400">Supercharger</p>
            <p className="mt-1 text-xl font-bold text-gray-900">
              {analytics.byLocationType['supercharger']?.sessions ?? 0}
            </p>
          </div>
        </div>
      )}

      {isLoading && <p className="text-sm text-gray-400">Loading…</p>}

      {sessions && sessions.items.length > 0 && (
        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-200">
          <table className="min-w-full divide-y divide-gray-100">
            <thead>
              <tr className="bg-gray-50 text-xs font-medium uppercase tracking-wide text-gray-400">
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-right">Energy</th>
                <th className="px-4 py-3 text-right">Battery</th>
                <th className="px-4 py-3 text-right">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {sessions.items.map((s) => (
                <tr key={s.id} className="text-sm">
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(s.startTime).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${locationBadge[s.locationType] ?? locationBadge['other']}`}>
                      {s.locationType}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-gray-900">{s.energyAddedKwh.toFixed(2)} kWh</td>
                  <td className="px-4 py-3 text-right text-gray-500">
                    {s.startBatteryPct}% → {s.endBatteryPct}%
                  </td>
                  <td className="px-4 py-3 text-right text-gray-500">
                    {s.totalCostUsd > 0 ? `$${s.totalCostUsd.toFixed(2)}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sessions?.items.length === 0 && (
        <p className="text-sm text-gray-400">No charging sessions detected yet.</p>
      )}
    </div>
  );
}
