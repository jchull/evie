import ReactECharts from 'echarts-for-react';

interface RoutePoint {
  ts: number;
  speedMph: number;
  powerKw: number;
}

interface SpeedChartProps {
  routePoints: RoutePoint[];
}

export function SpeedChart({ routePoints }: SpeedChartProps) {
  const timestamps = routePoints.map((p) => new Date(p.ts).toLocaleTimeString());
  const speeds = routePoints.map((p) => p.speedMph);
  const powers = routePoints.map((p) => p.powerKw);

  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
    },
    legend: {
      data: ['Speed (mph)', 'Power (kW)'],
      bottom: 0,
    },
    grid: { left: 60, right: 60, top: 20, bottom: 40 },
    xAxis: {
      type: 'category',
      data: timestamps,
      axisLabel: { fontSize: 11 },
      boundaryGap: false,
    },
    yAxis: [
      {
        type: 'value',
        name: 'mph',
        nameTextStyle: { fontSize: 11 },
        axisLabel: { fontSize: 11 },
      },
      {
        type: 'value',
        name: 'kW',
        nameTextStyle: { fontSize: 11 },
        axisLabel: { fontSize: 11 },
      },
    ],
    series: [
      {
        name: 'Speed (mph)',
        type: 'line',
        data: speeds,
        smooth: true,
        showSymbol: false,
        lineStyle: { color: '#6366f1', width: 2 },
        areaStyle: { color: 'rgba(99,102,241,0.1)' },
      },
      {
        name: 'Power (kW)',
        type: 'line',
        yAxisIndex: 1,
        data: powers,
        smooth: true,
        showSymbol: false,
        lineStyle: { color: '#22c55e', width: 2 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(34,197,94,0.25)' },
              { offset: 0.5, color: 'rgba(34,197,94,0)' },
            ],
          },
        },
      },
    ],
  };

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-200">
      <h3 className="mb-2 text-sm font-medium text-gray-600">Speed & Power</h3>
      <ReactECharts option={option} style={{ height: 220 }} />
    </div>
  );
}
