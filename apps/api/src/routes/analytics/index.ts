// TODO Epic 7: Analytics aggregation endpoints
import type { FastifyPluginAsync } from 'fastify';
import { trips } from '@evie/db';
import { ObjectId } from '@evie/db';

export const analyticsRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.authenticate);

  // GET /analytics/summary
  app.get('/summary', async (request) => {
    const userId = new ObjectId(request.user.userId);
    const { vehicleId, from, to } = request.query as { vehicleId?: string; from?: string; to?: string };

    const match: Record<string, unknown> = { userId };
    if (vehicleId) match['vehicleId'] = new ObjectId(vehicleId);
    if (from || to) {
      match['startTime'] = {};
      if (from) (match['startTime'] as Record<string, unknown>)['$gte'] = new Date(from);
      if (to) (match['startTime'] as Record<string, unknown>)['$lte'] = new Date(to);
    }

    const [result] = await trips().aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalTrips: { $sum: 1 },
          totalDistanceMiles: { $sum: '$distanceMiles' },
          totalEnergyKwh: { $sum: '$energyUsedKwh' },
          avgEfficiencyWhPerMile: { $avg: '$efficiencyWhPerMile' },
        },
      },
    ]).toArray();

    return result ?? {
      totalTrips: 0,
      totalDistanceMiles: 0,
      totalEnergyKwh: 0,
      avgEfficiencyWhPerMile: 0,
      period: { from, to },
    };
  });

  // GET /analytics/efficiency-trend
  app.get('/efficiency-trend', async (request) => {
    const userId = new ObjectId(request.user.userId);
    const { vehicleId, granularity = 'day', from, to } = request.query as {
      vehicleId?: string; granularity?: 'day' | 'week'; from?: string; to?: string;
    };

    const match: Record<string, unknown> = { userId };
    if (vehicleId) match['vehicleId'] = new ObjectId(vehicleId);
    if (from || to) {
      match['startTime'] = {};
      if (from) (match['startTime'] as Record<string, unknown>)['$gte'] = new Date(from);
      if (to) (match['startTime'] as Record<string, unknown>)['$lte'] = new Date(to);
    }

    const dateFormat = granularity === 'week' ? '%Y-W%V' : '%Y-%m-%d';
    return trips().aggregate([
      { $match: match },
      {
        $group: {
          _id: { $dateToString: { format: dateFormat, date: '$startTime' } },
          avgEfficiencyWhPerMile: { $avg: '$efficiencyWhPerMile' },
          avgTempCelsius: { $avg: '$avgOutsideTempCelsius' },
          tripCount: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', avgEfficiencyWhPerMile: 1, avgTempCelsius: 1, tripCount: 1 } },
    ]).toArray();
  });

  // GET /analytics/temperature-impact
  app.get('/temperature-impact', async (request) => {
    const userId = new ObjectId(request.user.userId);
    const { vehicleId } = request.query as { vehicleId?: string };

    const match: Record<string, unknown> = { userId, avgOutsideTempCelsius: { $ne: null } };
    if (vehicleId) match['vehicleId'] = new ObjectId(vehicleId);

    return trips().aggregate([
      { $match: match },
      {
        $project: {
          tripId: { $toString: '$_id' },
          avgTempCelsius: '$avgOutsideTempCelsius',
          efficiencyWhPerMile: 1,
          distanceMiles: 1,
          startTime: { $dateToString: { format: '%Y-%m-%dT%H:%M:%SZ', date: '$startTime' } },
        },
      },
    ]).toArray();
  });

  // GET /analytics/speed-profile
  app.get('/speed-profile', async (request) => {
    const userId = new ObjectId(request.user.userId);
    const { vehicleId } = request.query as { vehicleId?: string };
    const match: Record<string, unknown> = { userId };
    if (vehicleId) match['vehicleId'] = new ObjectId(vehicleId);

    // Unwrap routePoints and bucket speeds
    return trips().aggregate([
      { $match: match },
      { $unwind: '$routePoints' },
      {
        $bucket: {
          groupBy: '$routePoints.speedMph',
          boundaries: [0, 10, 20, 30, 40, 50, 60, 70, 80, 100],
          default: '80+',
          output: { count: { $sum: 1 } },
        },
      },
    ]).toArray();
  });
};
