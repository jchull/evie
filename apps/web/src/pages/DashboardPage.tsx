import { useGetSummaryQuery } from '../store/analyticsApi.js';
import { useGetTripsQuery } from '../store/tripsApi.js';
import { useGetVehiclesQuery } from '../store/vehiclesApi.js';

function StatCard({ label, value, unit }: { label: string; value: string | number; unit?: string }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-gray-900">
        {value}
        {unit && <span className="ml-1 text-sm font-normal text-gray-400">{unit}</span>}
      </p>
    </div>
  );
}

export function DashboardPage() {
  const { data: summary, isLoading: summaryLoading } = useGetSummaryQuery({});
  const { data: recentTrips } = useGetTripsQuery({ pageSize: 5 });
  const { data: vehicles } = useGetVehiclesQuery();

  return (
    <div className="p-8">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Dashboard</h1>

      {/* Vehicle status */}
      {vehicles && vehicles.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-gray-500">Vehicles</h2>
          <div className="flex flex-wrap gap-3">
            {vehicles.map((v) => (
              <div key={v.id} className="rounded-xl bg-white px-5 py-4 shadow-sm ring-1 ring-gray-200">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${v.disconnected ? 'bg-red-400' : 'bg-ev-green'}`} />
                  <span className="font-medium text-gray-900">{v.displayName}</span>
                </div>
                <p className="mt-1 text-xs text-gray-400">{v.year} {v.model}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Summary stats */}
      <section className="mb-8">
        <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-gray-500">All Time</h2>
        {summaryLoading ? (
          <p className="text-sm text-gray-400">Loading…</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Total trips" value={summary?.totalTrips ?? 0} />
            <StatCard label="Distance" value={(summary?.totalDistanceMiles ?? 0).toFixed(0)} unit="mi" />
            <StatCard label="Energy used" value={(summary?.totalEnergyKwh ?? 0).toFixed(1)} unit="kWh" />
            <StatCard
              label="Avg efficiency"
              value={(summary?.avgEfficiencyWhPerMile ?? 0).toFixed(0)}
              unit="Wh/mi"
            />
          </div>
        )}
      </section>

      {/* Recent trips */}
      <section>
        <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-gray-500">Recent trips</h2>
        {!recentTrips?.items.length ? (
          <p className="text-sm text-gray-400">No trips yet. Connect a vehicle to start syncing.</p>
        ) : (
          <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-200">
            <table className="min-w-full divide-y divide-gray-100">
              <thead>
                <tr className="bg-gray-50 text-xs font-medium uppercase tracking-wide text-gray-400">
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-right">Distance</th>
                  <th className="px-4 py-3 text-right">Duration</th>
                  <th className="px-4 py-3 text-right">Efficiency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {recentTrips.items.map((t) => (
                  <tr key={t.id} className="text-sm hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-700">
                      {new Date(t.startTime).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-900">
                      {t.distanceMiles.toFixed(1)} mi
                    </td>
                    <td className="px-4 py-3 text-right text-gray-500">
                      {t.durationMinutes} min
                    </td>
                    <td className="px-4 py-3 text-right text-gray-500">
                      {t.efficiencyWhPerMile.toFixed(0)} Wh/mi
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
