import type { ObjectId } from 'mongodb';

// ─── Users ────────────────────────────────────────────────────────────────────

export interface UserDoc {
  _id: ObjectId;
  email: string;
  passwordHash: string;
  // SHA-256 hex hashes of refresh tokens — indexed for O(1) lookup
  refreshTokenHashes: string[];
  createdAt: Date;
  updatedAt: Date;
}

// ─── Vehicles ────────────────────────────────────────────────────────────────

export type VehicleBrand = 'tesla' | 'ford';

export interface SyncConfig {
  enabled: boolean;
  mode: 'streaming' | 'polling';
  pollingIntervalSeconds: number;
  tripGapMinutes: number;
}

export interface VehicleDoc {
  _id: ObjectId;
  userId: ObjectId;
  brand: VehicleBrand;
  externalId: string;
  vin: string;
  displayName: string;
  model: string;
  year: number;
  batteryCapacityKwh: number;
  disconnected: boolean;
  // AES-256-GCM encrypted: base64(iv):base64(authTag):base64(ciphertext)
  encryptedAccessToken: string;
  encryptedRefreshToken: string;
  tokenExpiresAt: Date;
  syncConfig: SyncConfig;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Telemetry ───────────────────────────────────────────────────────────────

export type ShiftState = 'P' | 'D' | 'R' | 'N';
export type ChargingState = 'Disconnected' | 'Charging' | 'Complete' | 'NoPower';

export interface TelemetryDoc {
  vehicleId: ObjectId;
  userId: ObjectId;
  timestamp: Date;
  latitude: number | null;
  longitude: number | null;
  speedMph: number | null;
  heading: number | null;
  odometerMiles: number | null;
  batteryLevelPct: number | null;
  batteryRangeMiles: number | null;
  powerKw: number | null;
  shiftState: ShiftState | null;
  chargingState: ChargingState | null;
  outsideTempCelsius: number | null;
  insideTempCelsius: number | null;
  source: 'streaming' | 'polling';
}

// ─── Trips ───────────────────────────────────────────────────────────────────

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface RoutePoint extends GeoPoint {
  ts: number;
  speedMph: number;
  powerKw: number;
}

export interface TripDoc {
  _id: ObjectId;
  vehicleId: ObjectId;
  userId: ObjectId;
  startTime: Date;
  endTime: Date;
  durationMinutes: number;
  startLocation: GeoPoint & { address?: string };
  endLocation: GeoPoint & { address?: string };
  distanceMiles: number;
  // approximation: batteryCapacityKwh × (startPct - endPct) / 100
  energyUsedKwh: number;
  maxSpeedMph: number;
  avgSpeedMph: number;
  // (energyUsedKwh × 1000) / distanceMiles
  efficiencyWhPerMile: number;
  avgOutsideTempCelsius: number | null;
  weather: {
    source: 'telemetry' | 'openweathermap' | null;
    avgTempCelsius: number | null;
    description: string | null;
  };
  segmentCount: number;
  gapsFilledCount: number;
  // downsampled: n = ceil(totalRawPoints / 200)
  routePoints: RoutePoint[];
  createdAt: Date;
  updatedAt: Date;
}

// ─── Charging Sessions ────────────────────────────────────────────────────────

export type LocationType = 'home' | 'supercharger' | 'destination' | 'other';
export type ChargerType = 'AC_L1' | 'AC_L2' | 'DC_Fast';

export interface ChargingSessionDoc {
  _id: ObjectId;
  vehicleId: ObjectId;
  userId: ObjectId;
  startTime: Date;
  endTime: Date;
  energyAddedKwh: number;
  startBatteryPct: number;
  endBatteryPct: number;
  location: GeoPoint;
  locationType: LocationType;
  superchargerName?: string;
  chargerType: ChargerType;
  maxPowerKw: number;
  costPerKwh: number;
  totalCostUsd: number;
  createdAt: Date;
}

// ─── User Settings ───────────────────────────────────────────────────────────

export type Units = 'imperial' | 'metric';

export interface UserSettingsDoc {
  _id: ObjectId;
  userId: ObjectId;
  homeLocation: GeoPoint | null;
  homeRadiusMiles: number;
  electricityRatePerKwh: number;
  units: Units;
  // encrypted: base64(iv):base64(authTag):base64(ciphertext)
  encryptedOpenWeatherMapApiKey?: string;
  teslaGatewayIp?: string;
  encryptedTeslaGatewayPassword?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Sync State ──────────────────────────────────────────────────────────────

export interface SyncStateDoc {
  _id: ObjectId;
  vehicleId: ObjectId;
  lastProcessedAt: Date;
  lastTripEndAt: Date | null;
  updatedAt: Date;
}
