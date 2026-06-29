// Ford vehicle client — STUB ONLY
//
// Ford FordConnect API was closed to individual developers in 2024.
// This stub implements the VehicleClient interface so the data model and
// routing code is ready. All methods throw NotImplementedError.
//
// When Ford re-opens access (or Smartcar is approved as alternative),
// implement this class. The interface guarantees no other code changes needed.

import type { VehicleClient, VehicleInfo, VehicleSnapshot, TokenPair } from './types.js';

class NotImplementedError extends Error {
  constructor(method: string) {
    super(
      `Ford API: ${method} not implemented. ` +
        'Ford FordConnect API is closed to individuals (2024). ' +
        'Implement via Smartcar (requires user approval) or wait for re-opening.'
    );
    this.name = 'NotImplementedError';
  }
}

export class FordVehicleClient implements VehicleClient {
  readonly brand = 'ford' as const;

  listVehicles(_accessToken: string): Promise<VehicleInfo[]> {
    throw new NotImplementedError('listVehicles');
  }
  getSnapshot(_accessToken: string, _externalId: string): Promise<VehicleSnapshot | null> {
    throw new NotImplementedError('getSnapshot');
  }
  wakeVehicle(_accessToken: string, _externalId: string): Promise<void> {
    throw new NotImplementedError('wakeVehicle');
  }
  refreshTokens(_refreshToken: string): Promise<TokenPair> {
    throw new NotImplementedError('refreshTokens');
  }
  revokeTokens(_accessToken: string): Promise<void> {
    throw new NotImplementedError('revokeTokens');
  }
}
