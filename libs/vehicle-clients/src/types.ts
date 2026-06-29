// Common interface all vehicle brand clients must implement

export interface VehicleInfo {
  externalId: string;
  vin: string;
  displayName: string;
  model: string;
  year: number;
  batteryCapacityKwh: number;
  state: 'online' | 'asleep' | 'offline';
}

export interface VehicleSnapshot {
  externalId: string;
  timestamp: Date;
  latitude: number | null;
  longitude: number | null;
  speedMph: number | null;
  heading: number | null;
  odometerMiles: number | null;
  batteryLevelPct: number | null;
  batteryRangeMiles: number | null;
  powerKw: number | null;
  shiftState: 'P' | 'D' | 'R' | 'N' | null;
  chargingState: 'Disconnected' | 'Charging' | 'Complete' | 'NoPower' | null;
  outsideTempCelsius: number | null;
  insideTempCelsius: number | null;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

export interface VehicleClient {
  readonly brand: 'tesla' | 'ford';
  listVehicles(accessToken: string): Promise<VehicleInfo[]>;
  getSnapshot(accessToken: string, externalId: string): Promise<VehicleSnapshot | null>;
  wakeVehicle(accessToken: string, externalId: string): Promise<void>;
  refreshTokens(refreshToken: string): Promise<TokenPair>;
  revokeTokens(accessToken: string): Promise<void>;
}
