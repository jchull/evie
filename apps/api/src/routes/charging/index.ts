// TODO Epic 8: Charging session detection + analytics
import type { FastifyPluginAsync } from 'fastify';
import { chargingSessions } from '@evie/db';
import { ObjectId } from '@evie/db';

export const chargingRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.authenticate);

  // GET /charging/sessions
  app.get('/sessions', async (request) => {
    const userId = new ObjectId(request.user.userId);
    const { page = 1, pageSize = 20, vehicleId, locationType } = request.query as {
      page?: number; pageSize?: number; vehicleId?: string; locationType?: string;
    };

    const filter: Record<string, unknown> = { userId };
    if (vehicleId) filter['vehicleId'] = new ObjectId(vehicleId);
    if (locationType) filter['locationType'] = locationType;

    const skip = (Number(page) - 1) * Number(pageSize);
    const [items, total] = await Promise.all([
      chargingSessions().find(filter).sort({ startTime: -1 }).skip(skip).limit(Number(pageSize)).toArray(),
      chargingSessions().countDocuments(filter),
    ]);

    return {
      items: items.map((s) => ({
        id: s._id.toString(),
        vehicleId: s.vehicleId.toString(),
        startTime: s.startTime.toISOString(),
        endTime: s.endTime.toISOString(),
        energyAddedKwh: s.energyAddedKwh,
        startBatteryPct: s.startBatteryPct,
        endBatteryPct: s.endBatteryPct,
        locationType: s.locationType,
        superchargerName: s.superchargerName,
        chargerType: s.chargerType,
        maxPowerKw: s.maxPowerKw,
        costPerKwh: s.costPerKwh,
        totalCostUsd: s.totalCostUsd,
      })),
      total,
      page: Number(page),
      pageSize: Number(pageSize),
      pages: Math.ceil(total / Number(pageSize)),
    };
  });

  // GET /charging/analytics
  app.get('/analytics', async (request) => {
    const userId = new ObjectId(request.user.userId);
    const { vehicleId } = request.query as { vehicleId?: string };

    const match: Record<string, unknown> = { userId };
    if (vehicleId) match['vehicleId'] = new ObjectId(vehicleId);

    const [result] = await chargingSessions().aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalEnergyKwh: { $sum: '$energyAddedKwh' },
          totalCostUsd: { $sum: '$totalCostUsd' },
          homeEnergy: { $sum: { $cond: [{ $eq: ['$locationType', 'home'] }, '$energyAddedKwh', 0] } },
          homeCost: { $sum: { $cond: [{ $eq: ['$locationType', 'home'] }, '$totalCostUsd', 0] } },
          homeSessions: { $sum: { $cond: [{ $eq: ['$locationType', 'home'] }, 1, 0] } },
          superchargerEnergy: { $sum: { $cond: [{ $eq: ['$locationType', 'supercharger'] }, '$energyAddedKwh', 0] } },
          superchargerCost: { $sum: { $cond: [{ $eq: ['$locationType', 'supercharger'] }, '$totalCostUsd', 0] } },
          superchargerSessions: { $sum: { $cond: [{ $eq: ['$locationType', 'supercharger'] }, 1, 0] } },
          otherEnergy: { $sum: { $cond: [{ $eq: ['$locationType', 'other'] }, '$energyAddedKwh', 0] } },
          otherCost: { $sum: { $cond: [{ $eq: ['$locationType', 'other'] }, '$totalCostUsd', 0] } },
          otherSessions: { $sum: { $cond: [{ $eq: ['$locationType', 'other'] }, 1, 0] } },
        },
      },
    ]).toArray() as unknown[];

    if (!result) return { totalEnergyKwh: 0, totalCostUsd: 0, byLocationType: { home: {}, supercharger: {}, other: {} }, costPerMileUsd: 0 };

    const r = result as Record<string, number>;
    return {
      totalEnergyKwh: r['totalEnergyKwh'],
      totalCostUsd: r['totalCostUsd'],
      byLocationType: {
        home: { energyKwh: r['homeEnergy'], costUsd: r['homeCost'], sessions: r['homeSessions'] },
        supercharger: { energyKwh: r['superchargerEnergy'], costUsd: r['superchargerCost'], sessions: r['superchargerSessions'] },
        other: { energyKwh: r['otherEnergy'], costUsd: r['otherCost'], sessions: r['otherSessions'] },
      },
      // TODO Epic 8: join with trips to compute cost per mile
      costPerMileUsd: null,
    };
  });
};
