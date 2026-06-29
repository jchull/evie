import type { VehicleClient, VehicleInfo, VehicleSnapshot, TokenPair } from './types.js';

// Tesla Fleet API — North America base URL
// Region selection: detect from vehicle data in future
const BASE_URL = 'https://fleet-api.prd.na.vn.cloud.tesla.com';
const AUTH_URL = 'https://fleet-auth.prd.vn.cloud.tesla.com/oauth2/v3';

async function teslaFetch(
  path: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<Response> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  if (res.status === 429) {
    const retryAfter = parseInt(res.headers.get('Retry-After') ?? '60', 10);
    await new Promise((r) => setTimeout(r, retryAfter * 1000));
    return teslaFetch(path, accessToken, options);
  }

  return res;
}

export class TeslaVehicleClient implements VehicleClient {
  readonly brand = 'tesla' as const;

  async listVehicles(accessToken: string): Promise<VehicleInfo[]> {
    const res = await teslaFetch('/api/1/vehicles', accessToken);
    if (!res.ok) throw new Error(`Tesla listVehicles failed: ${res.status}`);
    const data = (await res.json()) as { response: Array<Record<string, unknown>> };
    return data.response.map((v) => ({
      externalId: String(v['id']),
      vin: String(v['vin']),
      displayName: String(v['display_name'] ?? 'My Tesla'),
      model: String(v['model'] ?? ''),
      year: Number(v['year'] ?? 0),
      batteryCapacityKwh: 0, // fetched from vehicle_config
      state: (v['state'] as 'online' | 'asleep' | 'offline') ?? 'offline',
    }));
  }

  async getSnapshot(accessToken: string, externalId: string): Promise<VehicleSnapshot | null> {
    const res = await teslaFetch(
      `/api/1/vehicles/${externalId}/vehicle_data?endpoints=drive_state%3Bcharge_state%3Bclimate_state`,
      accessToken
    );
    if (res.status === 408 || res.status === 503) return null; // vehicle asleep
    if (!res.ok) throw new Error(`Tesla getSnapshot failed: ${res.status}`);

    const { response: r } = (await res.json()) as { response: Record<string, unknown> };
    const drive = r['drive_state'] as Record<string, unknown>;
    const charge = r['charge_state'] as Record<string, unknown>;
    const climate = r['climate_state'] as Record<string, unknown>;

    return {
      externalId,
      timestamp: new Date(),
      latitude: (drive['latitude'] as number | null) ?? null,
      longitude: (drive['longitude'] as number | null) ?? null,
      speedMph: (drive['speed'] as number | null) ?? null,
      heading: (drive['heading'] as number | null) ?? null,
      odometerMiles: (drive['odometer'] as number | null) ?? null,
      batteryLevelPct: (charge['battery_level'] as number | null) ?? null,
      batteryRangeMiles: (charge['battery_range'] as number | null) ?? null,
      powerKw: null, // not in standard vehicle_data; available in Fleet Telemetry
      shiftState: ((drive['shift_state'] as string | null) ?? null) as VehicleSnapshot['shiftState'],
      chargingState: ((charge['charging_state'] as string | null) ?? null) as VehicleSnapshot['chargingState'],
      outsideTempCelsius: (climate['outside_temp'] as number | null) ?? null,
      insideTempCelsius: (climate['inside_temp'] as number | null) ?? null,
    };
  }

  async wakeVehicle(accessToken: string, externalId: string): Promise<void> {
    const maxAttempts = 10;
    for (let i = 0; i < maxAttempts; i++) {
      const res = await teslaFetch(`/api/1/vehicles/${externalId}/wake_up`, accessToken, {
        method: 'POST',
      });
      if (!res.ok) throw new Error(`Tesla wakeVehicle failed: ${res.status}`);
      const { response: r } = (await res.json()) as { response: { state: string } };
      if (r.state === 'online') return;
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
    throw new Error(`Vehicle ${externalId} did not wake after ${maxAttempts} attempts`);
  }

  async refreshTokens(refreshToken: string): Promise<TokenPair> {
    const clientId = process.env['TESLA_CLIENT_ID'];
    if (!clientId) throw new Error('TESLA_CLIENT_ID env var required');

    const res = await fetch(`${AUTH_URL}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: clientId,
        refresh_token: refreshToken,
      }),
    });
    if (!res.ok) throw new Error(`Tesla token refresh failed: ${res.status}`);
    const data = (await res.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
    };
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: new Date(Date.now() + data.expires_in * 1000),
    };
  }

  async revokeTokens(accessToken: string): Promise<void> {
    await teslaFetch('/api/1/auth/revoke', accessToken, { method: 'POST' });
  }
}
