// API request/response shapes — separate from DB documents

// ─── Auth DTOs ────────────────────────────────────────────────────────────────

export interface RegisterBody {
  email: string;
  password: string;
}

export interface LoginBody {
  email: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  user: { id: string; email: string };
}

// ─── User DTOs ────────────────────────────────────────────────────────────────

export interface UserResponse {
  id: string;
  email: string;
  createdAt: string;
}

export interface UserSettingsResponse {
  homeLocation: { lat: number; lng: number } | null;
  homeRadiusMiles: number;
  electricityRatePerKwh: number;
  units: 'imperial' | 'metric';
  hasOpenWeatherMapKey: boolean;
  teslaGatewayIp?: string;
}

export interface UpdateUserSettingsBody {
  homeLocation?: { lat: number; lng: number } | null;
  homeRadiusMiles?: number;
  electricityRatePerKwh?: number;
  units?: 'imperial' | 'metric';
  openWeatherMapApiKey?: string;
  teslaGatewayIp?: string;
  teslaGatewayPassword?: string;
}

// ─── Vehicle DTOs ─────────────────────────────────────────────────────────────

export interface VehicleResponse {
  id: string;
  brand: 'tesla' | 'ford';
  displayName: string;
  model: string;
  year: number;
  vin: string;
  batteryCapacityKwh: number;
  disconnected: boolean;
  syncConfig: {
    enabled: boolean;
    mode: 'streaming' | 'polling';
    pollingIntervalSeconds: number;
    tripGapMinutes: number;
  };
  updatedAt: string;
}

export interface UpdateSyncConfigBody {
  enabled?: boolean;
  mode?: 'streaming' | 'polling';
  pollingIntervalSeconds?: number;
  tripGapMinutes?: number;
}

// ─── Telemetry DTOs ──────────────────────────────────────────────────────────

export interface TelemetryPoint {
  timestamp: string;
  latitude: number | null;
  longitude: number | null;
  speedMph: number | null;
  batteryLevelPct: number | null;
  batteryRangeMiles: number | null;
  powerKw: number | null;
  shiftState: string | null;
  chargingState: string | null;
  outsideTempCelsius: number | null;
}

// ─── Trip DTOs ────────────────────────────────────────────────────────────────

export interface TripSummary {
  id: string;
  vehicleId: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  distanceMiles: number;
  energyUsedKwh: number;
  efficiencyWhPerMile: number;
  maxSpeedMph: number;
  avgSpeedMph: number;
  avgOutsideTempCelsius: number | null;
  startLocation: { lat: number; lng: number; address?: string };
  endLocation: { lat: number; lng: number; address?: string };
}

export interface TripDetail extends TripSummary {
  weather: {
    source: 'telemetry' | 'openweathermap' | null;
    avgTempCelsius: number | null;
    description: string | null;
  };
  segmentCount: number;
  gapsFilledCount: number;
  routePoints: Array<{ lat: number; lng: number; ts: number; speedMph: number; powerKw: number }>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

// ─── Analytics DTOs ──────────────────────────────────────────────────────────

export interface AnalyticsSummary {
  totalTrips: number;
  totalDistanceMiles: number;
  totalEnergyKwh: number;
  avgEfficiencyWhPerMile: number;
  period: { from: string; to: string };
}

export interface EfficiencyTrendPoint {
  date: string;
  avgEfficiencyWhPerMile: number;
  avgTempCelsius: number | null;
  tripCount: number;
}

export interface TemperatureImpactPoint {
  tripId: string;
  avgTempCelsius: number;
  efficiencyWhPerMile: number;
  distanceMiles: number;
  startTime: string;
}

// ─── Charging DTOs ───────────────────────────────────────────────────────────

export interface ChargingSessionResponse {
  id: string;
  vehicleId: string;
  startTime: string;
  endTime: string;
  energyAddedKwh: number;
  startBatteryPct: number;
  endBatteryPct: number;
  locationType: 'home' | 'supercharger' | 'destination' | 'other';
  superchargerName?: string;
  chargerType: 'AC_L1' | 'AC_L2' | 'DC_Fast';
  maxPowerKw: number;
  costPerKwh: number;
  totalCostUsd: number;
}

export interface ChargingAnalytics {
  totalEnergyKwh: number;
  totalCostUsd: number;
  byLocationType: {
    home: { energyKwh: number; costUsd: number; sessions: number };
    supercharger: { energyKwh: number; costUsd: number; sessions: number };
    other: { energyKwh: number; costUsd: number; sessions: number };
  };
  costPerMileUsd: number;
}
