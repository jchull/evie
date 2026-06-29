import { trips, userSettings } from '@evie/db';
import { decrypt } from '@evie/db';
import type { ObjectId as ObjectIdType } from '@evie/db';
import type { FastifyBaseLogger } from 'fastify';

interface OWMResponse {
  data: Array<{ temp: number; weather: Array<{ description: string }> }>;
}

async function getWeatherAtPoint(
  lat: number,
  lng: number,
  timestamp: Date,
  apiKey: string
): Promise<{ avgTempCelsius: number; description: string } | null> {
  const dt = Math.floor(timestamp.getTime() / 1000);
  const url = `https://api.openweathermap.org/data/3.0/onecall/timemachine?lat=${lat}&lon=${lng}&dt=${dt}&units=metric&appid=${apiKey}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const body = (await res.json()) as OWMResponse;
    const point = body.data[0];
    if (!point) return null;
    return {
      avgTempCelsius: point.temp,
      description: point.weather[0]?.description ?? '',
    };
  } catch {
    return null;
  }
}

export async function enrichTripsWithWeather(
  userId: ObjectIdType,
  log: FastifyBaseLogger
): Promise<void> {
  const settings = await userSettings().findOne({ userId });
  if (!settings?.encryptedOpenWeatherMapApiKey) return;

  const apiKey = decrypt(settings.encryptedOpenWeatherMapApiKey);

  // Find trips missing weather data with a valid start location
  const pending = await trips()
    .find({
      userId,
      'weather.source': null,
      avgOutsideTempCelsius: null,
      'startLocation.lat': { $ne: 0 },
    })
    .limit(20) // Max 20 per cycle (OWM free tier: 1000/day)
    .toArray();

  for (const trip of pending) {
    const weather = await getWeatherAtPoint(
      trip.startLocation.lat,
      trip.startLocation.lng,
      trip.startTime,
      apiKey
    );

    if (!weather) continue;

    await trips().updateOne(
      { _id: trip._id },
      {
        $set: {
          avgOutsideTempCelsius: weather.avgTempCelsius,
          'weather.source': 'openweathermap',
          'weather.avgTempCelsius': weather.avgTempCelsius,
          'weather.description': weather.description,
          updatedAt: new Date(),
        },
      }
    );

    log.debug({ tripId: trip._id.toString() }, 'weather-enrichment: enriched');
  }
}
