import { useState } from 'react';
import { useGetSettingsQuery, useUpdateSettingsMutation, useChangePasswordMutation } from '../store/usersApi.js';

function FormRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium text-gray-700">{label}</label>
      {children}
    </div>
  );
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 ${props.className ?? ''}`}
    />
  );
}

export function SettingsPage() {
  const { data: settings, isLoading } = useGetSettingsQuery();
  const [updateSettings, { isLoading: saving }] = useUpdateSettingsMutation();
  const [changePassword, { isLoading: changingPwd }] = useChangePasswordMutation();

  const [rate, setRate] = useState('');
  const [radius, setRadius] = useState('');
  const [units, setUnits] = useState<'imperial' | 'metric'>('imperial');
  const [owmKey, setOwmKey] = useState('');
  const [gatewayIp, setGatewayIp] = useState('');
  const [gatewayPassword, setGatewayPassword] = useState('');
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [pwdSaved, setPwdSaved] = useState(false);

  // Sync form state from loaded settings (once)
  if (settings && !rate) {
    setRate(String(settings.electricityRatePerKwh));
    setRadius(String(settings.homeRadiusMiles));
    setUnits(settings.units);
    if (settings.teslaGatewayIp) setGatewayIp(settings.teslaGatewayIp);
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      electricityRatePerKwh: parseFloat(rate),
      homeRadiusMiles: parseFloat(radius),
      units,
      ...(owmKey ? { openWeatherMapApiKey: owmKey } : {}),
      ...(gatewayIp ? { teslaGatewayIp: gatewayIp } : {}),
      ...(gatewayPassword ? { teslaGatewayPassword: gatewayPassword } : {}),
    });
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 3000);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (newPwd.length < 12) {
      setPwdError('New password must be at least 12 characters');
      return;
    }
    try {
      await changePassword({ currentPassword: currentPwd, newPassword: newPwd }).unwrap();
      setCurrentPwd('');
      setNewPwd('');
      setPwdSaved(true);
      setTimeout(() => setPwdSaved(false), 3000);
    } catch {
      setPwdError('Current password incorrect or server error');
    }
  };

  if (isLoading) return <div className="p-8 text-sm text-gray-400">Loading…</div>;

  return (
    <div className="p-8">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Settings</h1>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Preferences */}
        <form onSubmit={handleSaveSettings} className="flex-1 max-w-md rounded-xl bg-white p-6 shadow-sm ring-1 ring-gray-200">
          <h2 className="mb-4 font-semibold text-gray-900">Preferences</h2>

          <div className="flex flex-col gap-4">
            <FormRow label="Units">
              <div className="flex gap-2">
                {(['imperial', 'metric'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnits(u)}
                    className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      units === u
                        ? 'border-brand-500 bg-brand-50 text-brand-700'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {u.charAt(0).toUpperCase() + u.slice(1)}
                  </button>
                ))}
              </div>
            </FormRow>

            <FormRow label="Electricity rate ($/kWh)">
              <Input
                type="number"
                step="0.01"
                min="0"
                max="5"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
              />
            </FormRow>

            <FormRow label="Home radius (miles)">
              <Input
                type="number"
                step="0.05"
                min="0.05"
                max="10"
                value={radius}
                onChange={(e) => setRadius(e.target.value)}
              />
            </FormRow>

            <FormRow label={`OpenWeatherMap API key${settings?.hasOpenWeatherMapKey ? ' (set)' : ''}`}>
              <Input
                type="password"
                placeholder={settings?.hasOpenWeatherMapKey ? '••••••••' : 'Enter key to enable weather enrichment'}
                value={owmKey}
                onChange={(e) => setOwmKey(e.target.value)}
              />
            </FormRow>

            <FormRow label="Tesla Gateway IP">
              <Input
                type="text"
                placeholder="192.168.1.xxx"
                value={gatewayIp}
                onChange={(e) => setGatewayIp(e.target.value)}
              />
            </FormRow>

            <FormRow label={`Gateway password${settings?.teslaGatewayIp ? ' (set)' : ''}`}>
              <Input
                type="password"
                placeholder={settings?.teslaGatewayIp ? '••••••••' : 'Customer or installer password'}
                value={gatewayPassword}
                onChange={(e) => setGatewayPassword(e.target.value)}
              />
            </FormRow>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save preferences'}
            </button>
            {settingsSaved && <span className="text-sm text-ev-green">Saved!</span>}
          </div>
        </form>

        {/* Change password */}
        <form onSubmit={handleChangePassword} className="flex-1 max-w-md rounded-xl bg-white p-6 shadow-sm ring-1 ring-gray-200">
          <h2 className="mb-4 font-semibold text-gray-900">Change Password</h2>

          <div className="flex flex-col gap-4">
            <FormRow label="Current password">
              <Input
                type="password"
                required
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
              />
            </FormRow>
            <FormRow label="New password (min 12 chars)">
              <Input
                type="password"
                required
                minLength={12}
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
              />
            </FormRow>
          </div>

          {pwdError && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{pwdError}</p>
          )}

          <div className="mt-5 flex items-center gap-3">
            <button
              type="submit"
              disabled={changingPwd}
              className="rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-white hover:bg-gray-900 disabled:opacity-50"
            >
              {changingPwd ? 'Updating…' : 'Change password'}
            </button>
            {pwdSaved && <span className="text-sm text-ev-green">Updated!</span>}
          </div>
          <p className="mt-2 text-xs text-gray-400">Changing password signs out all other sessions.</p>
        </form>
      </div>
    </div>
  );
}
