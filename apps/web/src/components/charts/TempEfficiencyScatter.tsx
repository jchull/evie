import ReactECharts from 'echarts-for-react';

interface ScatterPoint {
  tripId: string;
  avgTempCelsius: number;
  efficiencyWhPerMile: number;
  distanceMiles: number;
}

interface TempEfficiencyScatterProps {
  data: ScatterPoint[];
}

export function TempEfficiencyScatter({ data }: TempEfficiencyScatterProps) {
  const option = {
    tooltip: {
      trigger: 'item',
      formatter: (params: { value: [number, number, number] }) => {
        const [temp, eff, dist] = params.value;
        return `Temp: ${temp}°C<br/>Efficiency: ${eff} Wh/mi<br/>Distance: ${dist?.toFixed(1)} mi`;
      },
    },
    grid: { left: 60, right: 20, top: 20, bottom: 40 },
    xAxis: {
      type: 'value',
      name: 'Temp (°C)',
      nameLocation: 'middle',
      nameGap: 30,
      axisLabel: { fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      name: 'Efficiency (Wh/mi)',
      nameLocation: 'middle',
      nameGap: 50,
      axisLabel: { fontSize: 11 },
    },
    series: [
      {
        type: 'scatter',
        data: data.map((d) => [d.avgTempCelsius, d.efficiencyWhPerMile, d.distanceMiles]),
        symbolSize: (val: number[]) => Math.max(6, Math.min(20, (val[2] ?? 1) * 1.5)),
        itemStyle: { color: '#6366f1', opacity: 0.7 },
      },
    ],
  };

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-200">
      <h3 className="mb-2 text-sm font-medium text-gray-600">Temperature vs Efficiency</h3>
      <ReactECharts option={option} style={{ height: 220 }} />
    </div>
  );
}
