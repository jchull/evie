import type { TelemetryDoc, ChargingSessionDoc } from '@evie/shared-types';
import { telemetry, chargingSessions, vehicles, userSettings } from '@evie/db';
import { ObjectId } from '@evie/db';
import type { ObjectId as ObjectIdType } from '@evie/db';
import type { FastifyBaseLogger } from 'fastify';

function haversineDistanceMiles(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3958.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function detectChargingSessionsForVehicle(
  vehicleId: ObjectIdType,
  log: FastifyBaseLogger
): Promise<void> {
  const vehicle = await vehicles().findOne({ _id: vehicleId });
  if (!vehicle) return;

  // Fetch recent telemetry where charging was active, ordered by time
  const docs = await telemetry()
    .find({
      vehicleId,
      chargingState: { $in: ['Charging', 'Complete'] },
    })
    .sort({ timestamp: 1 })
    .toArray();

  if (docs.length < 2) return;

  // Group into continuous charging segments
  const segments: TelemetryDoc[][] = [];
  let current: TelemetryDoc[] = [docs[0]!];

  for (let i = 1; i < docs.length; i++) {
    const prev = docs[i - 1]!;
    const curr = docs[i]!;
    const gapMs = curr.timestamp.getTime() - prev.timestamp.getTime();

    // Gap > 10 min = separate session
    if (gapMs > 10 * 60 * 1000) {
      segments.push(current);
      current = [curr];
    } else {
      current.push(curr);
    }
  }
  segments.push(current);

  const settings = await userSettings().findOne({ userId: vehicle.userId });

  for (const segment of segments) {
    if (segment.length < 2) continue;

    const first = segment[0]!;
    const last = segment[segment.length - 1]!;

    // Skip if already stored
    const exists = await chargingSessions().findOne({
      vehicleId,
      startTime: first.timestamp,
    });
    if (exists) continue;

    const startPct = first.batteryLevelPct ?? 0;
    const endPct = last.batteryLevelPct ?? startPct;
    const energyAddedKwh = vehicle.batteryCapacityKwh * Math.max(0, endPct - startPct) / 100;

    const maxPowerKw = Math.max(...segment.map((p) => Math.abs(p.powerKw ?? 0)));

    // Classify charger type by max power
    const chargerType =
      maxPowerKw > 20 ? 'DC_Fast' : maxPowerKw > 7 ? 'AC_L2' : 'AC_L1';

    // Classify location
    const lat = first.latitude;
    const lng = first.longitude;
    let locationType: ChargingSessionDoc['locationType'] = 'other';

    if (lat != null && lng != null && settings?.homeLocation) {
      const distToHome = haversineDistanceMiles(lat, lng, settings.homeLocation.lat, settings.homeLocation.lng);
      if (distToHome <= (settings.homeRadiusMiles ?? 0.25)) {
        locationType = 'home';
      }
    }

    const rate = settings?.electricityRatePerKwh ?? 0.15;
    const totalCostUsd = locationType === 'home' ? energyAddedKwh * rate : 0;

    const session: Omit<ChargingSessionDoc, '_id'> = {
      vehicleId,
      userId: vehicle.userId,
      startTime: first.timestamp,
      endTime: last.timestamp,
      energyAddedKwh,
      startBatteryPct: startPct,
      endBatteryPct: endPct,
      location: { lat: lat ?? 0, lng: lng ?? 0 },
      locationType,
      chargerType: chargerType as ChargingSessionDoc['chargerType'],
      maxPowerKw,
      costPerKwh: locationType === 'home' ? rate : 0,
      totalCostUsd,
      createdAt: new Date(),
    };

    await chargingSessions().insertOne({ ...session, _id: new ObjectId() });

    log.info(
      { vehicleId: vehicleId.toString(), locationType, energyAddedKwh: energyAddedKwh.toFixed(2) },
      'charging-detection: inserted session'
    );
  }
}
