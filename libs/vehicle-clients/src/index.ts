export type { VehicleClient, VehicleInfo, VehicleSnapshot, TokenPair } from './types.js';
export { TeslaVehicleClient } from './tesla.js';
export { TeslaMockClient } from './tesla-mock.js';
export { FordVehicleClient } from './ford.js';
export { TeslaGatewayClient } from './tesla-gateway.js';
export type { GatewaySnapshot, GatewayAggregates, GatewaySOE, GatewaySiteMaster } from './tesla-gateway.js';

import { TeslaVehicleClient } from './tesla.js';
import { TeslaMockClient } from './tesla-mock.js';

// Factory: switch on TESLA_MOCK env var to use mock client for dev
export function createTeslaClient(): TeslaVehicleClient | TeslaMockClient {
  return process.env['TESLA_MOCK'] === 'true' ? new TeslaMockClient() : new TeslaVehicleClient();
}
