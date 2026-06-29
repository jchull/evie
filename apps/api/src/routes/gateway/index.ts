import type { FastifyPluginAsync } from 'fastify';
import { userSettings } from '@evie/db';
import { decrypt, ObjectId } from '@evie/db';
import { TeslaGatewayClient } from '@evie/vehicle-clients';

// Cache client per user to avoid re-login on every request
const clientCache = new Map<string, { client: TeslaGatewayClient; expiresAt: number }>();
const SESSION_TTL_MS = 60 * 60 * 1000; // 1 hour

async function getGatewayClient(
  userId: string,
  gatewayIp: string,
  encryptedPassword: string
): Promise<TeslaGatewayClient> {
  const cached = clientCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.client;

  const password = decrypt(encryptedPassword);
  const client = new TeslaGatewayClient(gatewayIp);
  await client.login('customer', password);

  clientCache.set(userId, { client, expiresAt: Date.now() + SESSION_TTL_MS });
  return client;
}

export const gatewayRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.authenticate);

  // GET /gateway/snapshot — live power flows
  app.get('/snapshot', async (request, reply) => {
    const userId = new ObjectId(request.user.userId);
    const settings = await userSettings().findOne({ userId });

    if (!settings?.teslaGatewayIp || !settings.encryptedTeslaGatewayPassword) {
      return reply.code(503).send({
        error: 'Gateway not configured',
        message: 'Set Gateway IP and password in Settings to enable Powerwall integration.',
      });
    }

    try {
      const client = await getGatewayClient(
        userId.toString(),
        settings.teslaGatewayIp,
        settings.encryptedTeslaGatewayPassword
      );
      const snapshot = await client.getSnapshot();
      return snapshot;
    } catch (err) {
      // Clear cached session on auth failure so next request re-logs in
      clientCache.delete(userId.toString());
      app.log.warn({ userId: userId.toString(), err }, 'gateway: snapshot failed');
      return reply.code(502).send({ error: 'Gateway unreachable', message: String(err) });
    }
  });

  // GET /gateway/aggregates — raw meter data
  app.get('/aggregates', async (request, reply) => {
    const userId = new ObjectId(request.user.userId);
    const settings = await userSettings().findOne({ userId });

    if (!settings?.teslaGatewayIp || !settings.encryptedTeslaGatewayPassword) {
      return reply.code(503).send({ error: 'Gateway not configured' });
    }

    try {
      const client = await getGatewayClient(
        userId.toString(),
        settings.teslaGatewayIp,
        settings.encryptedTeslaGatewayPassword
      );
      return client.getAggregates();
    } catch (err) {
      clientCache.delete(userId.toString());
      return reply.code(502).send({ error: 'Gateway unreachable', message: String(err) });
    }
  });

  // GET /gateway/soe — battery state of energy
  app.get('/soe', async (request, reply) => {
    const userId = new ObjectId(request.user.userId);
    const settings = await userSettings().findOne({ userId });

    if (!settings?.teslaGatewayIp || !settings.encryptedTeslaGatewayPassword) {
      return reply.code(503).send({ error: 'Gateway not configured' });
    }

    try {
      const client = await getGatewayClient(
        userId.toString(),
        settings.teslaGatewayIp,
        settings.encryptedTeslaGatewayPassword
      );
      return client.getSOE();
    } catch (err) {
      clientCache.delete(userId.toString());
      return reply.code(502).send({ error: 'Gateway unreachable', message: String(err) });
    }
  });
};
