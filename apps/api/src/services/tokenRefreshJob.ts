import cron from 'node-cron';
import type { FastifyBaseLogger } from 'fastify';
import { vehicles } from '@evie/db';
import { encrypt, decrypt } from '@evie/db';
import { createTeslaClient } from '@evie/vehicle-clients';

const ONE_HOUR_MS = 60 * 60 * 1000;

async function refreshVehicleTokens(log: FastifyBaseLogger): Promise<void> {
  const client = createTeslaClient();
  const cutoff = new Date(Date.now() + ONE_HOUR_MS);

  const expiring = await vehicles()
    .find({ disconnected: false, tokenExpiresAt: { $lt: cutoff } })
    .toArray();

  if (expiring.length === 0) return;
  log.info({ count: expiring.length }, 'token-refresh: checking expiring vehicles');

  for (const vehicle of expiring) {
    try {
      const encryptedKey = process.env['VEHICLE_TOKEN_KEY'];
      if (!encryptedKey) throw new Error('VEHICLE_TOKEN_KEY not set');

      const rawRefreshToken = decrypt(vehicle.encryptedRefreshToken);
      const tokens = await client.refreshTokens(rawRefreshToken);

      await vehicles().updateOne(
        { _id: vehicle._id },
        {
          $set: {
            encryptedAccessToken: encrypt(tokens.accessToken),
            encryptedRefreshToken: encrypt(tokens.refreshToken),
            tokenExpiresAt: tokens.expiresAt,
            disconnected: false,
            updatedAt: new Date(),
          },
        }
      );

      log.info({ vehicleId: vehicle._id.toString() }, 'token-refresh: success');
    } catch (err) {
      log.warn({ vehicleId: vehicle._id.toString(), err }, 'token-refresh: failed — marking disconnected');

      await vehicles().updateOne(
        { _id: vehicle._id },
        {
          $set: {
            disconnected: true,
            'syncConfig.enabled': false,
            updatedAt: new Date(),
          },
        }
      );
    }
  }
}

export function startTokenRefreshJob(log: FastifyBaseLogger): cron.ScheduledTask {
  // Run every 30 minutes
  const task = cron.schedule('*/30 * * * *', () => {
    refreshVehicleTokens(log).catch((err) => {
      log.error({ err }, 'token-refresh: unhandled error');
    });
  });

  log.info('token-refresh: job scheduled (every 30 min)');
  return task;
}
