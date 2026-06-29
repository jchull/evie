import type { FastifyPluginAsync } from 'fastify';
import { vehicles, syncState } from '@evie/db';
import { decrypt } from '@evie/db';
import { createTeslaClient } from '@evie/vehicle-clients';
import { ObjectId } from '@evie/db';

export const vehiclesRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.authenticate);
  const teslaClient = createTeslaClient();

  // GET /vehicles
  app.get('/', async (request) => {
    const userId = new ObjectId(request.user.userId);
    const docs = await vehicles().find({ userId }).sort({ createdAt: -1 }).toArray();
    return docs.map((v) => ({
      id: v._id.toString(),
      brand: v.brand,
      displayName: v.displayName,
      model: v.model,
      year: v.year,
      vin: v.vin,
      batteryCapacityKwh: v.batteryCapacityKwh,
      disconnected: v.disconnected,
      syncConfig: v.syncConfig,
      updatedAt: v.updatedAt.toISOString(),
    }));
  });

  // GET /vehicles/:id
  app.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = new ObjectId(request.user.userId);
    const v = await vehicles().findOne({ _id: new ObjectId(id) });
    // Return 404 on mismatch to avoid leaking existence (IDOR protection)
    if (!v || !v.userId.equals(userId)) return reply.code(404).send({ error: 'Not found' });
    return {
      id: v._id.toString(),
      brand: v.brand,
      displayName: v.displayName,
      model: v.model,
      year: v.year,
      vin: v.vin,
      batteryCapacityKwh: v.batteryCapacityKwh,
      disconnected: v.disconnected,
      syncConfig: v.syncConfig,
      updatedAt: v.updatedAt.toISOString(),
    };
  });

  // DELETE /vehicles/:id
  app.delete('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = new ObjectId(request.user.userId);
    const v = await vehicles().findOne({ _id: new ObjectId(id) });
    if (!v || !v.userId.equals(userId)) return reply.code(404).send({ error: 'Not found' });

    // Revoke Tesla tokens
    try {
      const accessToken = decrypt(v.encryptedAccessToken);
      await teslaClient.revokeTokens(accessToken);
    } catch (err) {
      app.log.warn({ err }, 'Token revocation failed — continuing with deletion');
    }

    await vehicles().deleteOne({ _id: v._id });
    await syncState().deleteOne({ vehicleId: v._id });

    reply.code(204).send();
  });

  // GET /vehicles/:id/sync-config
  app.get('/:id/sync-config', async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = new ObjectId(request.user.userId);
    const v = await vehicles().findOne({ _id: new ObjectId(id) });
    if (!v || !v.userId.equals(userId)) return reply.code(404).send({ error: 'Not found' });
    return v.syncConfig;
  });

  // PUT /vehicles/:id/sync-config
  app.put(
    '/:id/sync-config',
    {
      schema: {
        body: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean' },
            mode: { type: 'string', enum: ['streaming', 'polling'] },
            pollingIntervalSeconds: { type: 'number', minimum: 30, maximum: 3600 },
            tripGapMinutes: { type: 'number', minimum: 1, maximum: 60 },
          },
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const userId = new ObjectId(request.user.userId);
      const v = await vehicles().findOne({ _id: new ObjectId(id) });
      if (!v || !v.userId.equals(userId)) return reply.code(404).send({ error: 'Not found' });

      const body = request.body as Partial<{
        enabled: boolean;
        mode: 'streaming' | 'polling';
        pollingIntervalSeconds: number;
        tripGapMinutes: number;
      }>;

      const updates: Record<string, unknown> = { updatedAt: new Date() };
      for (const [k, val] of Object.entries(body)) {
        updates[`syncConfig.${k}`] = val;
      }
      await vehicles().updateOne({ _id: v._id }, { $set: updates });

      return reply.code(204).send();
    }
  );

  // POST /vehicles/:id/sync-now — manual trigger (implemented in Epic 4)
  app.post('/:id/sync-now', async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = new ObjectId(request.user.userId);
    const v = await vehicles().findOne({ _id: new ObjectId(id) });
    if (!v || !v.userId.equals(userId)) return reply.code(404).send({ error: 'Not found' });
    // TODO Epic 4: trigger immediate poll
    return { queued: true };
  });
};
