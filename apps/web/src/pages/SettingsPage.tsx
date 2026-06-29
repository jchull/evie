// TODO Epic 9: Settings form — home location, electricity rate, units, API keys
export function SettingsPage() {
  return (
    <div className="p-8">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Settings</h1>
      <div className="max-w-lg rounded-xl bg-white p-6 shadow-sm ring-1 ring-gray-200">
        <p className="text-sm text-gray-500">Settings UI coming in Epic 9.</p>
        <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-gray-400">
          <li>Home location (map picker)</li>
          <li>Electricity rate ($/kWh)</li>
          <li>Units (imperial / metric)</li>
          <li>OpenWeatherMap API key</li>
          <li>Per-vehicle sync config</li>
        </ul>
      </div>
    </div>
  );
}
