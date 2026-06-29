import type { FastifyBaseLogger } from 'fastify';
import { vehicles, telemetry, syncState } from '@evie/db';
import { decrypt, ObjectId } from '@evie/db';
import { createTeslaClient } from '@evie/vehicle-clients';
import type { VehicleDoc } from '@evie/shared-types';
import { detectTripsForVehicle } from './tripDetection.js';
import { detectChargingSessionsForVehicle } from './chargingDetection.js';
import { enrichTripsWithWeather } from './weatherEnrichment.js';
import { geocodeTrips } from './geocoding.js';

// Per-vehicle debounce timers for trip detection trigger
const tripDebounceMap = new Map<string, NodeJS.Timeout>();

let pollingIntervalId: NodeJS.Timeout | null = null;

// Called after each telemetry write — debounces trip detection
function scheduleTripDetection(vehicleId: string, log: FastifyBaseLogger): void {
  const existing = tripDebounceMap.get(vehicleId);
  if (existing) clearTimeout(existing);

  const timer = setTimeout(async () => {
    tripDebounceMap.delete(vehicleId);
    log.debug({ vehicleId }, 'telemetry-poll: trip detection debounce fired');
    try {
      await detectTripsForVehicle(new ObjectId(vehicleId), log);
    } catch (err) {
      log.error({ vehicleId, err }, 'telemetry-poll: trip detection error');
    }
    try {
      await detectChargingSessionsForVehicle(new ObjectId(vehicleId), log);
    } catch (err) {
      log.error({ vehicleId, err }, 'telemetry-poll: charging detection error');
    }

    // Weather enrichment and geocoding run per-vehicle after detection
    const veh = await vehicles().findOne({ _id: new ObjectId(vehicleId) });
    if (veh) {
      try {
        await enrichTripsWithWeather(veh.userId, log);
      } catch (err) {
        log.warn({ vehicleId, err }, 'telemetry-poll: weather enrichment error');
      }
      try {
        await geocodeTrips(log);
      } catch (err) {
        log.warn({ vehicleId, err }, 'telemetry-poll: geocoding error');
      }
    }
  }, 30_000);

  tripDebounceMap.set(vehicleId, timer);
}

async function pollVehicle(vehicle: VehicleDoc, log: FastifyBaseLogger): Promise<void> {
  try {
    const client = createTeslaClient();
    const accessToken = decrypt(vehicle.encryptedAccessToken);
    const snapshot = await client.getSnapshot(accessToken, vehicle.externalId);

    if (!snapshot) {
      log.debug({ vehicleId: vehicle._id.toString() }, 'telemetry-poll: no snapshot (asleep)');
      return;
    }

    const doc = {
      vehicleId: vehicle._id,
      userId: vehicle.userId,
      timestamp: snapshot.timestamp,
      latitude: snapshot.latitude,
      longitude: snapshot.longitude,
      speedMph: snapshot.speedMph,
      heading: snapshot.heading,
      odometerMiles: snapshot.odometerMiles,
      batteryLevelPct: snapshot.batteryLevelPct,
      batteryRangeMiles: snapshot.batteryRangeMiles,
      powerKw: snapshot.powerKw,
      shiftState: snapshot.shiftState,
      chargingState: snapshot.chargingState,
      outsideTempCelsius: snapshot.outsideTempCelsius,
      insideTempCelsius: snapshot.insideTempCelsius,
      source: 'polling' as const,
    };

    await telemetry().insertOne(doc as never);

    // Update sync state
    await syncState().updateOne(
      { vehicleId: vehicle._id },
      {
        $set: { updatedAt: new Date() },
        $setOnInsert: {
          _id: new ObjectId(),
          vehicleId: vehicle._id,
          lastProcessedAt: snapshot.timestamp,
          lastTripEndAt: null,
        },
      },
      { upsert: true }
    );

    log.debug({ vehicleId: vehicle._id.toString() }, 'telemetry-poll: wrote snapshot');
    scheduleTripDetection(vehicle._id.toString(), log);
  } catch (err) {
    log.warn({ vehicleId: vehicle._id.toString(), err }, 'telemetry-poll: snapshot error');
  }
}

async function pollAllVehicles(log: FastifyBaseLogger): Promise<void> {
  const enabledVehicles = await vehicles()
    .find({ 'syncConfig.enabled': true, disconnected: false })
    .toArray();

  if (!enabledVehicles.length) return;

  // Poll all concurrently — each vehicle is independent
  await Promise.allSettled(enabledVehicles.map((v) => pollVehicle(v, log)));
}

export function startTelemetryPollJob(log: FastifyBaseLogger): void {
  if (pollingIntervalId) return;

  // Use a 60s base interval; per-vehicle intervals enforced inside pollVehicle (TODO)
  pollingIntervalId = setInterval(() => {
    pollAllVehicles(log).catch((err) => {
      log.error({ err }, 'telemetry-poll: unhandled error');
    });
  }, 60_000);

  log.info('telemetry-poll: job started (60s interval)');

  // Run immediately on start
  pollAllVehicles(log).catch((err) => {
    log.error({ err }, 'telemetry-poll: initial poll error');
  });
}

export function stopTelemetryPollJob(log: FastifyBaseLogger): void {
  if (pollingIntervalId) {
    clearInterval(pollingIntervalId);
    pollingIntervalId = null;
  }

  // Clear all pending trip detection debounce timers
  for (const [, timer] of tripDebounceMap) {
    clearTimeout(timer);
  }
  tripDebounceMap.clear();

  log.info('telemetry-poll: job stopped');
}
