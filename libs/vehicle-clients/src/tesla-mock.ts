import type { VehicleClient, VehicleInfo, VehicleSnapshot, TokenPair } from './types.js';

// Mock Tesla client for development before Tesla developer account approval (U1).
// Activated via TESLA_MOCK=true env var.
// Returns deterministic fixture data simulating 1 vehicle.

const MOCK_VEHICLE_ID = 'mock-tesla-001';

export class TeslaMockClient implements VehicleClient {
  readonly brand = 'tesla' as const;

  private _isOnline = true;
  private _odometer = 12_450;
  private _batteryPct = 80;
  private _shiftState: VehicleSnapshot['shiftState'] = 'P';
  private _charging: VehicleSnapshot['chargingState'] = 'Disconnected';

  listVehicles(_accessToken: string): Promise<VehicleInfo[]> {
    return Promise.resolve([
      {
        externalId: MOCK_VEHICLE_ID,
        vin: 'MOCK1234567890001',
        displayName: 'Mock Model Y',
        model: 'Model Y',
        year: 2023,
        batteryCapacityKwh: 82,
        state: this._isOnline ? 'online' : 'asleep',
      },
    ]);
  }

  getSnapshot(_accessToken: string, externalId: string): Promise<VehicleSnapshot | null> {
    if (externalId !== MOCK_VEHICLE_ID) return Promise.resolve(null);
    if (!this._isOnline) return Promise.resolve(null);

    // Simulate slow drain
    this._batteryPct = Math.max(10, this._batteryPct - 0.1);
    if (this._shiftState !== 'P') this._odometer += 0.016; // ~1 mile/min at 60mph

    return Promise.resolve({
      externalId,
      timestamp: new Date(),
      latitude: 37.7749 + (Math.random() - 0.5) * 0.01,
      longitude: -122.4194 + (Math.random() - 0.5) * 0.01,
      speedMph: this._shiftState === 'D' ? 35 + Math.random() * 30 : 0,
      heading: 180,
      odometerMiles: this._odometer,
      batteryLevelPct: this._batteryPct,
      batteryRangeMiles: (this._batteryPct / 100) * 280,
      powerKw: this._shiftState === 'D' ? -8 : 0,
      shiftState: this._shiftState,
      chargingState: this._charging,
      outsideTempCelsius: 18,
      insideTempCelsius: 22,
    });
  }

  wakeVehicle(_accessToken: string, _externalId: string): Promise<void> {
    this._isOnline = true;
    return Promise.resolve();
  }

  refreshTokens(_refreshToken: string): Promise<TokenPair> {
    return Promise.resolve({
      accessToken: 'mock-access-token-' + Date.now(),
      refreshToken: 'mock-refresh-token-' + Date.now(),
      expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000),
    });
  }

  revokeTokens(_accessToken: string): Promise<void> {
    return Promise.resolve();
  }
}
