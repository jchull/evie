import { trips } from '@evie/db';
import type { FastifyBaseLogger } from 'fastify';

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org/reverse';
const USER_AGENT = 'Evie-EV-Analytics/1.0 (personal project)';

// Nominatim rate limit: 1 req/sec — enforce via delay
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  if (lat === 0 && lng === 0) return null;

  const url = `${NOMINATIM_BASE}?format=json&lat=${lat}&lon=${lng}&zoom=16`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { display_name?: string };
    return body.display_name ?? null;
  } catch {
    return null;
  }
}

export async function geocodeTrips(log: FastifyBaseLogger): Promise<void> {
  // Find trips with missing address data (up to 5 per cycle — Nominatim rate limit)
  const pending = await trips()
    .find({
      $or: [
        { 'startLocation.address': { $exists: false } },
        { 'endLocation.address': { $exists: false } },
      ],
      'startLocation.lat': { $ne: 0 },
    })
    .limit(5)
    .toArray();

  for (const trip of pending) {
    const startAddr = await reverseGeocode(trip.startLocation.lat, trip.startLocation.lng);
    await delay(1100);
    const endAddr = await reverseGeocode(trip.endLocation.lat, trip.endLocation.lng);
    await delay(1100);

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (startAddr) updates['startLocation.address'] = startAddr;
    if (endAddr) updates['endLocation.address'] = endAddr;

    await trips().updateOne({ _id: trip._id }, { $set: updates });
    log.debug({ tripId: trip._id.toString() }, 'geocoding: addresses enriched');
  }
}
