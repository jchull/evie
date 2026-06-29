import type {
  UserDoc,
  VehicleDoc,
  TelemetryDoc,
  TripDoc,
  ChargingSessionDoc,
  UserSettingsDoc,
  SyncStateDoc,
} from '@evie/shared-types';
import { getCollection } from './client.js';

export const users = () => getCollection<UserDoc>('users');
export const vehicles = () => getCollection<VehicleDoc>('vehicles');
export const telemetry = () => getCollection<TelemetryDoc>('telemetry');
export const trips = () => getCollection<TripDoc>('trips');
export const chargingSessions = () => getCollection<ChargingSessionDoc>('charging_sessions');
export const userSettings = () => getCollection<UserSettingsDoc>('user_settings');
export const syncState = () => getCollection<SyncStateDoc>('sync_state');
