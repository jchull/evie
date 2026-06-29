import { getDb } from './client.js';

export async function ensureIndexes(): Promise<void> {
  const db = getDb();

  // users
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('users').createIndex({ refreshTokenHashes: 1 });

  // vehicles
  await db.collection('vehicles').createIndex({ userId: 1 });
  await db.collection('vehicles').createIndex({ userId: 1, brand: 1 });

  // telemetry — time series collection (created at startup)
  // compound index for trip detection queries
  await db.collection('telemetry').createIndex({ vehicleId: 1, timestamp: 1 });
  await db.collection('telemetry').createIndex({ vehicleId: 1, chargingState: 1, timestamp: -1 });

  // trips
  await db.collection('trips').createIndex({ userId: 1, startTime: -1 });
  await db.collection('trips').createIndex({ vehicleId: 1, startTime: -1 });
  // upsert key for idempotent trip detection
  await db.collection('trips').createIndex({ vehicleId: 1, startTime: 1 }, { unique: true });

  // charging_sessions
  await db.collection('charging_sessions').createIndex({ userId: 1, startTime: -1 });
  await db.collection('charging_sessions').createIndex({ vehicleId: 1, startTime: -1 });

  // user_settings — 1:1 with users
  await db.collection('user_settings').createIndex({ userId: 1 }, { unique: true });

  // sync_state — 1:1 with vehicles
  await db.collection('sync_state').createIndex({ vehicleId: 1 }, { unique: true });

  console.log('[db] indexes ensured');
}

export async function ensureTimeSeries(ttlDays: number): Promise<void> {
  const db = getDb();
  const collections = await db.listCollections({ name: 'telemetry' }).toArray();
  if (collections.length === 0) {
    await db.createCollection('telemetry', {
      timeseries: {
        timeField: 'timestamp',
        metaField: 'vehicleId',
        granularity: 'seconds',
      },
      expireAfterSeconds: ttlDays * 24 * 60 * 60,
    });
    console.log('[db] telemetry time-series collection created');
  }
}
