import ReactECharts from 'echarts-for-react';
import { useGetSnapshotQuery } from '../store/gatewayApi.js';

function wToKw(w: number) {
  return (w / 1000).toFixed(2);
}

function PowerMeter({ label, value, unit = 'W', color }: { label: string; value: number; unit?: string; color: string }) {
  return (
    <div className="flex flex-col items-center rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
      <span className={`text-3xl font-bold`} style={{ color }}>
        {unit === 'kW' ? wToKw(value) : value.toFixed(0)}
      </span>
      <span className="mt-1 text-sm text-gray-400">{unit}</span>
      <span className="mt-0.5 text-xs font-medium text-gray-600">{label}</span>
    </div>
  );
}

function FlowChart({ snapshot }: { snapshot: NonNullable<ReturnType<typeof useGetSnapshotQuery>['data']> }) {
  const option = {
    tooltip: { trigger: 'item', formatter: '{b}: {c} W' },
    series: [
      {
        type: 'sankey',
        layout: 'none',
        emphasis: { focus: 'adjacency' },
        nodeGap: 20,
        data: [
          { name: 'Solar', itemStyle: { color: '#eab308' } },
          { name: 'Grid', itemStyle: { color: '#6366f1' } },
          { name: 'Battery', itemStyle: { color: '#22c55e' } },
          { name: 'Home', itemStyle: { color: '#f97316' } },
        ],
        links: [
          snapshot.solarToHome > 1 && { source: 'Solar', target: 'Home', value: Math.round(snapshot.solarToHome) },
          snapshot.solarToBattery > 1 && { source: 'Solar', target: 'Battery', value: Math.round(snapshot.solarToBattery) },
          snapshot.solarToGrid > 1 && { source: 'Solar', target: 'Grid', value: Math.round(snapshot.solarToGrid) },
          snapshot.gridToHome > 1 && { source: 'Grid', target: 'Home', value: Math.round(snapshot.gridToHome) },
          snapshot.gridToBattery > 1 && { source: 'Grid', target: 'Battery', value: Math.round(snapshot.gridToBattery) },
          snapshot.batteryW > 1 && { source: 'Battery', target: 'Home', value: Math.round(snapshot.batteryW) },
        ].filter(Boolean),
      },
    ],
  };

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-200">
      <h3 className="mb-2 text-sm font-medium text-gray-600">Power Flow</h3>
      <ReactECharts option={option} style={{ height: 260 }} />
    </div>
  );
}

export function PowerwallPage() {
  const { data: snapshot, isLoading, error, refetch } = useGetSnapshotQuery(undefined, {
    pollingInterval: 10_000,
  });

  const isNotConfigured =
    error && 'status' in error && error.status === 503;

  return (
    <div className="p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Powerwall</h1>
        <button
          onClick={() => refetch()}
          className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
        >
          Refresh
        </button>
      </div>

      {isLoading && <p className="text-sm text-gray-400">Connecting to Gateway…</p>}

      {isNotConfigured && (
        <div className="rounded-xl border-2 border-dashed border-gray-200 p-12 text-center">
          <p className="font-medium text-gray-500">Gateway not configured</p>
          <p className="mt-1 text-sm text-gray-400">
            Enter your Gateway IP and password in{' '}
            <a href="/settings" className="text-brand-600 hover:underline">Settings</a>{' '}
            to enable Powerwall integration.
          </p>
        </div>
      )}

      {error && !isNotConfigured && (
        <p className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
          Gateway unreachable — check that your device is on the same network as the Gateway.
        </p>
      )}

      {snapshot && (
        <>
          {/* Live meters */}
          <section className="mb-6">
            <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-gray-400">Live Power</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <PowerMeter label="Solar" value={snapshot.solarW} color="#eab308" />
              <PowerMeter label="Home Load" value={snapshot.homeLoadW} color="#f97316" />
              <PowerMeter
                label={snapshot.batteryW >= 0 ? 'Battery (out)' : 'Battery (in)'}
                value={Math.abs(snapshot.batteryW)}
                color="#22c55e"
              />
              <PowerMeter
                label={snapshot.gridW >= 0 ? 'Grid (import)' : 'Grid (export)'}
                value={Math.abs(snapshot.gridW)}
                color="#6366f1"
              />
            </div>
          </section>

          {/* Battery SOE */}
          <section className="mb-6">
            <div className="flex items-center gap-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
              <div className="flex-1">
                <p className="text-xs text-gray-400">Battery charge</p>
                <p className="mt-1 text-3xl font-bold text-ev-green">{snapshot.batteryPct.toFixed(1)}%</p>
              </div>
              <div className="h-4 flex-1 overflow-hidden rounded-full bg-gray-100">
                <div
                  className="h-full rounded-full bg-ev-green transition-all"
                  style={{ width: `${snapshot.batteryPct}%` }}
                />
              </div>
              <div className="text-right text-xs text-gray-400">
                <p>{snapshot.connectedToTesla ? '✓ Tesla cloud' : '⚠ Offline'}</p>
                <p className="mt-1">
                  {new Date(snapshot.timestamp).toLocaleTimeString()}
                </p>
              </div>
            </div>
          </section>

          {/* Sankey flow diagram */}
          <section>
            <FlowChart snapshot={snapshot} />
          </section>
        </>
      )}
    </div>
  );
}
