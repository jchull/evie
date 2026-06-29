import { useGetVehiclesQuery, useDeleteVehicleMutation, useSyncNowMutation } from '../store/vehiclesApi.js';

export function VehiclesPage() {
  const { data: vehicles, isLoading } = useGetVehiclesQuery();
  const [deleteVehicle] = useDeleteVehicleMutation();
  const [syncNow] = useSyncNowMutation();

  const handleConnectTesla = async () => {
    const res = await fetch('/api/v1/oauth/tesla/authorize', {
      headers: { authorization: `Bearer ${localStorage.getItem('accessToken') ?? ''}` },
    });
    if (res.ok) {
      const { authUrl } = (await res.json()) as { authUrl: string };
      window.location.href = authUrl;
    }
  };

  if (isLoading) {
    return (
      <div className="p-8">
        <p className="text-sm text-gray-400">Loading vehicles…</p>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Vehicles</h1>
        <button
          onClick={handleConnectTesla}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          Connect Tesla
        </button>
      </div>

      {!vehicles?.length ? (
        <div className="rounded-xl border-2 border-dashed border-gray-200 p-12 text-center">
          <p className="text-gray-400">No vehicles connected.</p>
          <p className="mt-1 text-sm text-gray-300">Click "Connect Tesla" to link your vehicle.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {vehicles.map((v) => (
            <div key={v.id} className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${v.disconnected ? 'bg-red-400' : 'bg-ev-green'}`} />
                    <h2 className="font-semibold text-gray-900">{v.displayName}</h2>
                  </div>
                  <p className="mt-0.5 text-sm text-gray-500">
                    {v.year} {v.model} · {v.vin} · {v.batteryCapacityKwh} kWh
                  </p>
                  {v.disconnected && (
                    <p className="mt-1 text-xs text-red-500">
                      Disconnected — re-authorize to resume sync
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => syncNow(v.id)}
                    className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
                  >
                    Sync now
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Remove this vehicle?')) deleteVehicle(v.id);
                    }}
                    className="rounded-lg border border-red-100 px-3 py-1.5 text-xs font-medium text-red-500 hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>
              </div>

              <div className="mt-3 flex gap-4 text-xs text-gray-400">
                <span>Sync: {v.syncConfig.enabled ? 'enabled' : 'disabled'}</span>
                <span>Interval: {v.syncConfig.pollingIntervalSeconds}s</span>
                <span>Trip gap: {v.syncConfig.tripGapMinutes} min</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
