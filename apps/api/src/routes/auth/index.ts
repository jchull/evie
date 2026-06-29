import type { FastifyPluginAsync } from 'fastify';
import { users } from '@evie/db';
import { hashToken, generateToken } from '@evie/db';
import { ObjectId } from '@evie/db';
import bcrypt from 'bcrypt';

const BCRYPT_ROUNDS = 12;

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { userId: string; email: string };
    user: { userId: string; email: string };
  }
}

export const authRoutes: FastifyPluginAsync = async (app) => {
  // POST /auth/register
  app.post(
    '/register',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 hour' } },
      schema: {
        body: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 12 },
          },
        },
      },
    },
    async (request, reply) => {
      const { email, password } = request.body as { email: string; password: string };
      const col = users();

      const existing = await col.findOne({ email: email.toLowerCase() });
      if (existing) return reply.code(409).send({ error: 'Email already registered' });

      const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      const refreshToken = generateToken();
      const tokenHash = hashToken(refreshToken);

      const now = new Date();
      await col.insertOne({
        _id: new ObjectId(),
        email: email.toLowerCase(),
        passwordHash,
        refreshTokenHashes: [tokenHash],
        createdAt: now,
        updatedAt: now,
      });

      const user = await col.findOne({ email: email.toLowerCase() });
      if (!user) return reply.code(500).send({ error: 'User creation failed' });

      const accessToken = app.jwt.sign({ userId: user._id.toString(), email: user.email });

      reply
        .setCookie('refreshToken', refreshToken, {
          httpOnly: true,
          sameSite: 'strict',
          secure: process.env['NODE_ENV'] === 'production',
          path: '/api/v1/auth/refresh',
          maxAge: parseInt(process.env['JWT_REFRESH_TTL'] ?? '604800', 10),
        })
        .send({ accessToken, user: { id: user._id.toString(), email: user.email } });
    }
  );

  // POST /auth/login
  app.post(
    '/login',
    {
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
      schema: {
        body: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string' },
            password: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const { email, password } = request.body as { email: string; password: string };
      const col = users();

      const user = await col.findOne({ email: email.toLowerCase() });
      if (!user) return reply.code(401).send({ error: 'Invalid credentials' });

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) return reply.code(401).send({ error: 'Invalid credentials' });

      const refreshToken = generateToken();
      const tokenHash = hashToken(refreshToken);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await col.updateOne(
        { _id: user._id },
        { $push: { refreshTokenHashes: tokenHash }, $set: { updatedAt: new Date() } } as any
      );

      const accessToken = app.jwt.sign({ userId: user._id.toString(), email: user.email });

      reply
        .setCookie('refreshToken', refreshToken, {
          httpOnly: true,
          sameSite: 'strict',
          secure: process.env['NODE_ENV'] === 'production',
          path: '/api/v1/auth/refresh',
          maxAge: parseInt(process.env['JWT_REFRESH_TTL'] ?? '604800', 10),
        })
        .send({ accessToken, user: { id: user._id.toString(), email: user.email } });
    }
  );

  // POST /auth/refresh
  app.post(
    '/refresh',
    { config: { rateLimit: { max: 30, timeWindow: '15 minutes' } } },
    async (request, reply) => {
      // CSRF: validate Origin header
      const origin = request.headers['origin'];
      const allowedOrigin = process.env['APP_ORIGIN'] ?? 'http://localhost:3000';
      if (origin && origin !== allowedOrigin) {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      const rawToken = request.cookies['refreshToken'];
      if (!rawToken) return reply.code(401).send({ error: 'No refresh token' });

      const col = users();
      const incomingHash = hashToken(rawToken);

      const user = await col.findOne({ refreshTokenHashes: incomingHash });
      if (!user) return reply.code(401).send({ error: 'Invalid refresh token' });

      // Rotate: remove old hash, add new one atomically
      const newToken = generateToken();
      const newHash = hashToken(newToken);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await col.updateOne(
        { _id: user._id },
        {
          $pull: { refreshTokenHashes: incomingHash },
          $push: { refreshTokenHashes: newHash },
          $set: { updatedAt: new Date() },
        } as any
      );

      const accessToken = app.jwt.sign({ userId: user._id.toString(), email: user.email });

      reply
        .setCookie('refreshToken', newToken, {
          httpOnly: true,
          sameSite: 'strict',
          secure: process.env['NODE_ENV'] === 'production',
          path: '/api/v1/auth/refresh',
          maxAge: parseInt(process.env['JWT_REFRESH_TTL'] ?? '604800', 10),
        })
        .send({ accessToken });
    }
  );

  // POST /auth/logout
  app.post('/logout', async (request, reply) => {
    const rawToken = request.cookies['refreshToken'];
    if (rawToken) {
      const hash = hashToken(rawToken);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await users().updateOne(
        { refreshTokenHashes: hash },
        { $pull: { refreshTokenHashes: hash }, $set: { updatedAt: new Date() } } as any
      );
    }
    reply.clearCookie('refreshToken', { path: '/api/v1/auth/refresh' }).send({ ok: true });
  });
};
