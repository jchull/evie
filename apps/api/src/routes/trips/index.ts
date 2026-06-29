// TODO Epic 5: Trip list, detail, reprocess endpoints
import type { FastifyPluginAsync } from 'fastify';
import { trips } from '@evie/db';
import { ObjectId } from '@evie/db';

export const tripsRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.authenticate);

  // GET /trips
  app.get('/', async (request) => {
    const userId = new ObjectId(request.user.userId);
    const { page = 1, pageSize = 20, vehicleId, from, to } = request.query as {
      page?: number; pageSize?: number; vehicleId?: string; from?: string; to?: string;
    };

    const filter: Record<string, unknown> = { userId };
    if (vehicleId) filter['vehicleId'] = new ObjectId(vehicleId);
    if (from || to) {
      filter['startTime'] = {};
      if (from) (filter['startTime'] as Record<string, unknown>)['$gte'] = new Date(from);
      if (to) (filter['startTime'] as Record<string, unknown>)['$lte'] = new Date(to);
    }

    const skip = (Number(page) - 1) * Number(pageSize);
    const [items, total] = await Promise.all([
      trips().find(filter).sort({ startTime: -1 }).skip(skip).limit(Number(pageSize)).toArray(),
      trips().countDocuments(filter),
    ]);

    return {
      items: items.map((t) => ({
        id: t._id.toString(),
        vehicleId: t.vehicleId.toString(),
        startTime: t.startTime.toISOString(),
        endTime: t.endTime.toISOString(),
        durationMinutes: t.durationMinutes,
        distanceMiles: t.distanceMiles,
        energyUsedKwh: t.energyUsedKwh,
        efficiencyWhPerMile: t.efficiencyWhPerMile,
        maxSpeedMph: t.maxSpeedMph,
        avgSpeedMph: t.avgSpeedMph,
        avgOutsideTempCelsius: t.avgOutsideTempCelsius,
        startLocation: t.startLocation,
        endLocation: t.endLocation,
      })),
      total,
      page: Number(page),
      pageSize: Number(pageSize),
      pages: Math.ceil(total / Number(pageSize)),
    };
  });

  // GET /trips/:id
  app.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = new ObjectId(request.user.userId);
    const t = await trips().findOne({ _id: new ObjectId(id) });
    if (!t || !t.userId.equals(userId)) return reply.code(404).send({ error: 'Not found' });
    return {
      id: t._id.toString(),
      vehicleId: t.vehicleId.toString(),
      startTime: t.startTime.toISOString(),
      endTime: t.endTime.toISOString(),
      durationMinutes: t.durationMinutes,
      distanceMiles: t.distanceMiles,
      energyUsedKwh: t.energyUsedKwh,
      efficiencyWhPerMile: t.efficiencyWhPerMile,
      maxSpeedMph: t.maxSpeedMph,
      avgSpeedMph: t.avgSpeedMph,
      avgOutsideTempCelsius: t.avgOutsideTempCelsius,
      startLocation: t.startLocation,
      endLocation: t.endLocation,
      weather: t.weather,
      segmentCount: t.segmentCount,
      gapsFilledCount: t.gapsFilledCount,
      routePoints: t.routePoints,
    };
  });

  // POST /trips/:id/reprocess — implemented in Epic 5
  app.post('/:id/reprocess', async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = new ObjectId(request.user.userId);
    const t = await trips().findOne({ _id: new ObjectId(id) });
    if (!t || !t.userId.equals(userId)) return reply.code(404).send({ error: 'Not found' });
    // TODO Epic 5: delete trip and re-run detection from raw telemetry
    return reply.code(202).send({ queued: true });
  });
};
