import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import jwtPlugin from '@fastify/jwt';

import { authRoutes } from './routes/auth/index.js';
import { usersRoutes } from './routes/users/index.js';
import { vehiclesRoutes } from './routes/vehicles/index.js';
import { oauthRoutes } from './routes/oauth/index.js';
import { tripsRoutes } from './routes/trips/index.js';
import { analyticsRoutes } from './routes/analytics/index.js';
import { chargingRoutes } from './routes/charging/index.js';
import { telemetryRoutes } from './routes/telemetry/index.js';
import { gatewayRoutes } from './routes/gateway/index.js';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: process.env['LOG_LEVEL'] ?? 'info',
      redact: ['req.headers.authorization', 'body.password', 'body.refreshToken'],
    },
  });

  // ─── Security ─────────────────────────────────────────────────────────────
  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  await app.register(cors, {
    origin: process.env['APP_ORIGIN'] ?? 'http://localhost:3000',
    credentials: true,
  });

  // ─── Auth ─────────────────────────────────────────────────────────────────
  const jwtSecret = process.env['JWT_SECRET'];
  if (!jwtSecret) throw new Error('JWT_SECRET env var is required');

  const cookieSecret = process.env['COOKIE_SECRET'] ?? jwtSecret;
  await app.register(cookie, { secret: cookieSecret });

  await app.register(rateLimit, {
    global: true,
    max: 100,
    timeWindow: '1 minute',
  });

  await app.register(jwtPlugin, {
    secret: jwtSecret,
    sign: { expiresIn: process.env['JWT_ACCESS_TTL'] ?? '900' },
  });

  app.decorate('authenticate', async function (request: Parameters<typeof app.authenticate>[0], reply: Parameters<typeof app.authenticate>[1]) {
    try {
      await request.jwtVerify();
    } catch {
      reply.code(401).send({ error: 'Unauthorized' });
    }
  });

  // ─── Error Handler ────────────────────────────────────────────────────────
  app.setErrorHandler((error, _request, reply) => {
    const isProd = process.env['NODE_ENV'] === 'production';
    const statusCode = error.statusCode ?? 500;

    if (statusCode >= 500) {
      app.log.error(error);
    }

    reply.code(statusCode).send({
      statusCode,
      error: error.name ?? 'Error',
      message: isProd && statusCode >= 500 ? 'Internal Server Error' : error.message,
    });
  });

  // ─── Health ───────────────────────────────────────────────────────────────
  app.get('/health', async () => ({ status: 'ok', ts: new Date().toISOString() }));

  // ─── Routes ───────────────────────────────────────────────────────────────
  await app.register(authRoutes, { prefix: '/api/v1/auth' });
  await app.register(usersRoutes, { prefix: '/api/v1/users' });
  await app.register(vehiclesRoutes, { prefix: '/api/v1/vehicles' });
  await app.register(oauthRoutes, { prefix: '/api/v1/oauth' });
  await app.register(tripsRoutes, { prefix: '/api/v1/trips' });
  await app.register(analyticsRoutes, { prefix: '/api/v1/analytics' });
  await app.register(chargingRoutes, { prefix: '/api/v1/charging' });
  await app.register(telemetryRoutes, { prefix: '/api/v1' });
  await app.register(gatewayRoutes, { prefix: '/api/v1/gateway' });

  return app;
}
