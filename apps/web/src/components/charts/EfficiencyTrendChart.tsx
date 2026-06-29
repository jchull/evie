import ReactECharts from 'echarts-for-react';

interface DataPoint {
  date: string;
  avgEfficiencyWhPerMile: number;
  avgTempCelsius: number | null;
  tripCount: number;
}

interface EfficiencyTrendChartProps {
  data: DataPoint[];
}

export function EfficiencyTrendChart({ data }: EfficiencyTrendChartProps) {
  const option = {
    tooltip: {
      trigger: 'axis',
      formatter: (params: unknown[]) => {
        const date = (params as Array<{ name: string }>)[0]?.name ?? '';
        const eff = (params as Array<{ value: number }>)[0]?.value;
        const temp = (params as Array<{ value: number }>)[1]?.value;
        return `${date}<br/>Efficiency: ${eff ?? '—'} Wh/mi${temp != null ? `<br/>Temp: ${temp.toFixed(1)}°C` : ''}`;
      },
    },
    legend: { data: ['Efficiency (Wh/mi)', 'Avg Temp (°C)'], bottom: 0 },
    grid: { left: 60, right: 60, top: 20, bottom: 40 },
    xAxis: {
      type: 'category',
      data: data.map((d) => d.date),
      axisLabel: { fontSize: 11, rotate: 30 },
    },
    yAxis: [
      { type: 'value', name: 'Wh/mi', nameTextStyle: { fontSize: 11 }, axisLabel: { fontSize: 11 } },
      { type: 'value', name: '°C', nameTextStyle: { fontSize: 11 }, axisLabel: { fontSize: 11 } },
    ],
    series: [
      {
        name: 'Efficiency (Wh/mi)',
        type: 'line',
        data: data.map((d) => d.avgEfficiencyWhPerMile.toFixed(0)),
        smooth: true,
        showSymbol: false,
        lineStyle: { color: '#6366f1', width: 2 },
        areaStyle: { color: 'rgba(99,102,241,0.1)' },
      },
      {
        name: 'Avg Temp (°C)',
        type: 'line',
        yAxisIndex: 1,
        data: data.map((d) => d.avgTempCelsius?.toFixed(1) ?? null),
        smooth: true,
        showSymbol: false,
        lineStyle: { color: '#f97316', width: 2, type: 'dashed' },
      },
    ],
  };

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-200">
      <h3 className="mb-2 text-sm font-medium text-gray-600">Efficiency Trend</h3>
      <ReactECharts option={option} style={{ height: 220 }} />
    </div>
  );
}
