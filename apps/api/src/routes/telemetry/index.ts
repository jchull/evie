import type { FastifyPluginAsync } from 'fastify';
import { telemetry, vehicles } from '@evie/db';
import { ObjectId } from '@evie/db';

export const telemetryRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.authenticate);

  // GET /vehicles/:id/telemetry — paginated raw telemetry (for debugging/diagnostics)
  app.get<{ Params: { id: string }; Querystring: { page?: string; pageSize?: string; from?: string; to?: string } }>(
    '/vehicles/:id/telemetry',
    async (request, reply) => {
      const userId = new ObjectId(request.user.userId);
      const vehicleId = new ObjectId(request.params.id);

      const v = await vehicles().findOne({ _id: vehicleId });
      if (!v || !v.userId.equals(userId)) return reply.code(404).send({ error: 'Not found' });

      const page = parseInt(request.query.page ?? '1', 10);
      const pageSize = Math.min(parseInt(request.query.pageSize ?? '100', 10), 500);
      const skip = (page - 1) * pageSize;

      const filter: Record<string, unknown> = { vehicleId };
      if (request.query.from || request.query.to) {
        filter['timestamp'] = {};
        if (request.query.from) (filter['timestamp'] as Record<string, unknown>)['$gte'] = new Date(request.query.from);
        if (request.query.to) (filter['timestamp'] as Record<string, unknown>)['$lte'] = new Date(request.query.to);
      }

      const [items, total] = await Promise.all([
        telemetry().find(filter).sort({ timestamp: -1 }).skip(skip).limit(pageSize).toArray(),
        telemetry().countDocuments(filter),
      ]);

      return {
        items,
        total,
        page,
        pageSize,
        pages: Math.ceil(total / pageSize),
      };
    }
  );
};
