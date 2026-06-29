import type { TelemetryDoc, TripDoc, SyncStateDoc } from '@evie/shared-types';
import { telemetry, trips, syncState, vehicles } from '@evie/db';
import { ObjectId } from '@evie/db';
import type { ObjectId as ObjectIdType } from '@evie/db';
import type { FastifyBaseLogger } from 'fastify';

const MIN_TRIP_DISTANCE_MILES = 0.1;
const NO_TELEMETRY_TIMEOUT_MS = 30 * 60 * 1000; // 30 min

interface DriveSegment {
  points: TelemetryDoc[];
  start: Date;
  end: Date;
}

function haversineDistanceMiles(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3958.8; // Earth radius miles
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function segmentDistanceMiles(points: TelemetryDoc[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    if (a.latitude == null || a.longitude == null || b.latitude == null || b.longitude == null) continue;
    total += haversineDistanceMiles(a.latitude, a.longitude, b.latitude, b.longitude);
  }
  return total;
}

function downsampleRoutePoints(
  points: TelemetryDoc[]
): Array<{ lat: number; lng: number; ts: number; speedMph: number; powerKw: number }> {
  const n = Math.ceil(points.length / 200);
  return points
    .filter((_, i) => i % n === 0)
    .filter((p) => p.latitude != null && p.longitude != null)
    .map((p) => ({
      lat: p.latitude!,
      lng: p.longitude!,
      ts: p.timestamp.getTime(),
      speedMph: p.speedMph ?? 0,
      powerKw: p.powerKw ?? 0,
    }));
}

function buildTripDoc(
  vehicleId: ObjectIdType,
  userId: ObjectIdType,
  batteryCapacityKwh: number,
  segments: DriveSegment[],
  gapsFilled: number
): Omit<TripDoc, '_id'> | null {
  const allPoints = segments.flatMap((s) => s.points);
  if (allPoints.length < 2) return null;

  const first = allPoints[0]!;
  const last = allPoints[allPoints.length - 1]!;

  const startPct = first.batteryLevelPct ?? 0;
  const endPct = last.batteryLevelPct ?? 0;
  const energyUsedKwh = batteryCapacityKwh * Math.max(0, startPct - endPct) / 100;

  const distanceMiles = segments.reduce((sum, s) => sum + segmentDistanceMiles(s.points), 0);
  if (distanceMiles < MIN_TRIP_DISTANCE_MILES) return null;

  const durationMinutes = (last.timestamp.getTime() - first.timestamp.getTime()) / 60000;
  const efficiencyWhPerMile = distanceMiles > 0 ? (energyUsedKwh * 1000) / distanceMiles : 0;

  const speedPoints = allPoints.filter((p) => p.speedMph != null);
  const maxSpeedMph = speedPoints.length ? Math.max(...speedPoints.map((p) => p.speedMph!)) : 0;
  const avgSpeedMph = speedPoints.length
    ? speedPoints.reduce((s, p) => s + p.speedMph!, 0) / speedPoints.length
    : 0;

  const tempPoints = allPoints.filter((p) => p.outsideTempCelsius != null);
  const avgOutsideTempCelsius = tempPoints.length
    ? tempPoints.reduce((s, p) => s + p.outsideTempCelsius!, 0) / tempPoints.length
    : null;

  const now = new Date();
  return {
    vehicleId,
    userId,
    startTime: first.timestamp,
    endTime: last.timestamp,
    durationMinutes: Math.round(durationMinutes),
    startLocation: {
      lat: first.latitude ?? 0,
      lng: first.longitude ?? 0,
    },
    endLocation: {
      lat: last.latitude ?? 0,
      lng: last.longitude ?? 0,
    },
    distanceMiles,
    energyUsedKwh,
    maxSpeedMph,
    avgSpeedMph,
    efficiencyWhPerMile,
    avgOutsideTempCelsius,
    weather: {
      source: avgOutsideTempCelsius != null ? 'telemetry' : null,
      avgTempCelsius: avgOutsideTempCelsius,
      description: null,
    },
    segmentCount: segments.length,
    gapsFilledCount: gapsFilled,
    routePoints: downsampleRoutePoints(allPoints),
    createdAt: now,
    updatedAt: now,
  };
}

export async function detectTripsForVehicle(
  vehicleId: ObjectIdType,
  log: FastifyBaseLogger
): Promise<void> {
  const vehicle = await vehicles().findOne({ _id: vehicleId });
  if (!vehicle) return;

  const tripGapMs = vehicle.syncConfig.tripGapMinutes * 60 * 1000;

  // Find last processed time from sync state
  const state = await syncState().findOne({ vehicleId });
  const since = state?.lastProcessedAt ?? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  // Fetch all telemetry since last processed
  const docs = await telemetry()
    .find({ vehicleId, timestamp: { $gt: since } })
    .sort({ timestamp: 1 })
    .toArray();

  if (!docs.length) return;

  // Split into drive segments (shiftState D/R/N means moving)
  const segments: DriveSegment[] = [];
  let current: TelemetryDoc[] = [];

  for (const doc of docs) {
    const isMoving = doc.shiftState === 'D' || doc.shiftState === 'R' || doc.shiftState === 'N';

    if (isMoving) {
      current.push(doc);
    } else if (current.length > 0) {
      segments.push({ points: current, start: current[0]!.timestamp, end: current[current.length - 1]!.timestamp });
      current = [];
    }
  }
  if (current.length > 0) {
    segments.push({ points: current, start: current[0]!.timestamp, end: current[current.length - 1]!.timestamp });
  }

  if (!segments.length) return;

  // Check if last segment is "open" (no parked gap since it ended)
  const lastSeg = segments[segments.length - 1]!;
  const timeSinceLastPoint = Date.now() - lastSeg.end.getTime();
  const lastSegOpen = timeSinceLastPoint < NO_TELEMETRY_TIMEOUT_MS;

  // Process all except the potentially open last segment
  const segmentsToProcess = lastSegOpen ? segments.slice(0, -1) : segments;
  if (!segmentsToProcess.length) return;

  // Join segments separated by gaps < tripGapMinutes into trips
  const joinedGroups: DriveSegment[][] = [];
  let currentGroup: DriveSegment[] = [segmentsToProcess[0]!];
  let gapsFilled = 0;

  for (let i = 1; i < segmentsToProcess.length; i++) {
    const prev = currentGroup[currentGroup.length - 1]!;
    const curr = segmentsToProcess[i]!;
    const gapMs = curr.start.getTime() - prev.end.getTime();

    if (gapMs < tripGapMs) {
      currentGroup.push(curr);
      gapsFilled++;
    } else {
      joinedGroups.push(currentGroup);
      currentGroup = [curr];
      gapsFilled = 0;
    }
  }
  joinedGroups.push(currentGroup);

  let lastProcessedAt = since;

  for (const group of joinedGroups) {
    const tripData = buildTripDoc(vehicleId, vehicle.userId, vehicle.batteryCapacityKwh, group, gapsFilled);
    if (!tripData) continue;

    // Upsert by vehicleId + startTime (idempotent)
    await trips().updateOne(
      { vehicleId, startTime: tripData.startTime },
      { $set: tripData, $setOnInsert: { _id: new ObjectId() } as never },
      { upsert: true }
    );

    log.info(
      {
        vehicleId: vehicleId.toString(),
        startTime: tripData.startTime.toISOString(),
        distanceMiles: tripData.distanceMiles.toFixed(2),
      },
      'trip-detection: upserted trip'
    );

    lastProcessedAt = tripData.endTime;
  }

  // Update sync state
  await syncState().updateOne(
    { vehicleId },
    {
      $set: { lastProcessedAt, updatedAt: new Date() },
      $setOnInsert: { _id: new ObjectId(), vehicleId, lastTripEndAt: lastProcessedAt },
    } as never,
    { upsert: true }
  );
}
