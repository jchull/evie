import type { FastifyPluginAsync } from 'fastify';
import { users, userSettings } from '@evie/db';
import { encrypt, decrypt } from '@evie/db';
import { ObjectId } from '@evie/db';

export const usersRoutes: FastifyPluginAsync = async (app) => {
  // All routes require auth
  app.addHook('preHandler', app.authenticate);

  // GET /users/me
  app.get('/me', async (request, reply) => {
    const user = await users().findOne({ _id: new ObjectId(request.user.userId) });
    if (!user) return reply.code(404).send({ error: 'Not found' });
    return { id: user._id.toString(), email: user.email, createdAt: user.createdAt.toISOString() };
  });

  // GET /users/me/settings
  app.get('/me/settings', async (request, reply) => {
    const userId = new ObjectId(request.user.userId);
    let settings = await userSettings().findOne({ userId });

    if (!settings) {
      // Create defaults
      const now = new Date();
      await userSettings().insertOne({
        _id: new ObjectId(),
        userId,
        homeLocation: null,
        homeRadiusMiles: 0.25,
        electricityRatePerKwh: 0.15,
        units: 'imperial',
        createdAt: now,
        updatedAt: now,
      });
      settings = await userSettings().findOne({ userId });
    }

    if (!settings) return reply.code(500).send({ error: 'Settings error' });

    return {
      homeLocation: settings.homeLocation,
      homeRadiusMiles: settings.homeRadiusMiles,
      electricityRatePerKwh: settings.electricityRatePerKwh,
      units: settings.units,
      hasOpenWeatherMapKey: !!settings.encryptedOpenWeatherMapApiKey,
      teslaGatewayIp: settings.teslaGatewayIp,
    };
  });

  // PUT /users/me/settings
  app.put(
    '/me/settings',
    {
      schema: {
        body: {
          type: 'object',
          properties: {
            homeLocation: {
              anyOf: [
                { type: 'object', properties: { lat: { type: 'number' }, lng: { type: 'number' } }, required: ['lat', 'lng'] },
                { type: 'null' },
              ],
            },
            homeRadiusMiles: { type: 'number', minimum: 0.01, maximum: 10 },
            electricityRatePerKwh: { type: 'number', minimum: 0, maximum: 5 },
            units: { type: 'string', enum: ['imperial', 'metric'] },
            openWeatherMapApiKey: { type: 'string' },
            teslaGatewayIp: { type: 'string' },
            teslaGatewayPassword: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const userId = new ObjectId(request.user.userId);
      const body = request.body as {
        homeLocation?: { lat: number; lng: number } | null;
        homeRadiusMiles?: number;
        electricityRatePerKwh?: number;
        units?: 'imperial' | 'metric';
        openWeatherMapApiKey?: string;
        teslaGatewayIp?: string;
        teslaGatewayPassword?: string;
      };

      const update: Record<string, unknown> = { updatedAt: new Date() };
      if (body.homeLocation !== undefined) update['homeLocation'] = body.homeLocation;
      if (body.homeRadiusMiles !== undefined) update['homeRadiusMiles'] = body.homeRadiusMiles;
      if (body.electricityRatePerKwh !== undefined) update['electricityRatePerKwh'] = body.electricityRatePerKwh;
      if (body.units !== undefined) update['units'] = body.units;
      if (body.openWeatherMapApiKey) update['encryptedOpenWeatherMapApiKey'] = encrypt(body.openWeatherMapApiKey);
      if (body.teslaGatewayIp) update['teslaGatewayIp'] = body.teslaGatewayIp;
      if (body.teslaGatewayPassword) update['encryptedTeslaGatewayPassword'] = encrypt(body.teslaGatewayPassword);

      await userSettings().updateOne(
        { userId },
        { $set: update, $setOnInsert: { _id: new ObjectId(), userId, createdAt: new Date() } },
        { upsert: true }
      );

      return reply.code(204).send();
    }
  );

  // PUT /users/me/password
  app.put(
    '/me/password',
    {
      schema: {
        body: {
          type: 'object',
          required: ['currentPassword', 'newPassword'],
          properties: {
            currentPassword: { type: 'string' },
            newPassword: { type: 'string', minLength: 12 },
          },
        },
      },
    },
    async (request, reply) => {
      const bcrypt = await import('bcrypt');
      const { currentPassword, newPassword } = request.body as {
        currentPassword: string;
        newPassword: string;
      };
      const user = await users().findOne({ _id: new ObjectId(request.user.userId) });
      if (!user) return reply.code(404).send({ error: 'Not found' });

      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) return reply.code(401).send({ error: 'Current password incorrect' });

      const hash = await bcrypt.hash(newPassword, 12);
      // Invalidate all sessions on password change
      await users().updateOne(
        { _id: user._id },
        { $set: { passwordHash: hash, refreshTokenHashes: [], updatedAt: new Date() } }
      );

      reply.clearCookie('refreshToken', { path: '/api/v1/auth/refresh' }).code(204).send();
    }
  );

  // POST /users/me/password-reset — STUB: requires email provider (not yet approved)
  app.post('/me/password-reset', async (_request, reply) => {
    return reply.code(501).send({
      error: 'Not Implemented',
      message: 'Password reset requires an email provider. Not yet configured.',
    });
  });
};
