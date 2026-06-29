import type { FastifyPluginAsync } from 'fastify';
import { vehicles } from '@evie/db';
import { encrypt } from '@evie/db';
import { createTeslaClient } from '@evie/vehicle-clients';
import { ObjectId } from '@evie/db';
import { randomBytes, createHash } from 'crypto';

function base64url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

export const oauthRoutes: FastifyPluginAsync = async (app) => {
  const teslaClient = createTeslaClient();

  // GET /oauth/tesla/authorize
  // Returns the Tesla authorization URL; frontend handles the redirect.
  app.get(
    '/tesla/authorize',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const clientId = process.env['TESLA_CLIENT_ID'];
      const redirectUri = process.env['TESLA_REDIRECT_URI'];
      if (!clientId || !redirectUri) {
        return reply.code(503).send({ error: 'Tesla OAuth not configured' });
      }

      // PKCE
      const codeVerifier = base64url(randomBytes(32));
      const codeChallenge = base64url(
        Buffer.from(createHash('sha256').update(codeVerifier).digest())
      );
      const state = randomBytes(16).toString('hex');

      // Store PKCE + state in signed httpOnly cookie (10 min TTL)
      reply.setCookie(
        'oauth_pkce',
        JSON.stringify({ state, codeVerifier, userId: request.user.userId }),
        {
          httpOnly: true,
          sameSite: 'lax',
          secure: process.env['NODE_ENV'] === 'production',
          path: '/api/v1/oauth/tesla/callback',
          signed: true,
          maxAge: 600,
        }
      );

      const params = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: 'vehicle_device_data offline_access',
        state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
      });

      return {
        authUrl: `https://fleet-auth.prd.vn.cloud.tesla.com/oauth2/v3/authorize?${params}`,
      };
    }
  );

  // GET /oauth/tesla/callback
  app.get('/tesla/callback', async (request, reply) => {
    const { code, state, error } = request.query as {
      code?: string;
      state?: string;
      error?: string;
    };

    const cookieRaw = request.unsignCookie(request.cookies['oauth_pkce'] ?? '');
    reply.clearCookie('oauth_pkce', { path: '/api/v1/oauth/tesla/callback' });

    if (error || !code || !state || !cookieRaw.valid) {
      return reply.redirect(`${process.env['APP_ORIGIN'] ?? 'http://localhost:3000'}/vehicles?error=oauth_failed`);
    }

    const { state: storedState, codeVerifier, userId } = JSON.parse(cookieRaw.value) as {
      state: string;
      codeVerifier: string;
      userId: string;
    };

    if (state !== storedState) {
      return reply.redirect(`${process.env['APP_ORIGIN'] ?? 'http://localhost:3000'}/vehicles?error=state_mismatch`);
    }

    const clientId = process.env['TESLA_CLIENT_ID']!;
    const clientSecret = process.env['TESLA_CLIENT_SECRET']!;
    const redirectUri = process.env['TESLA_REDIRECT_URI']!;

    // Exchange code for tokens
    const tokenRes = await fetch('https://fleet-auth.prd.vn.cloud.tesla.com/oauth2/v3/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      }),
    });

    if (!tokenRes.ok) {
      app.log.warn({ status: tokenRes.status }, 'Tesla token exchange failed');
      return reply.redirect(`${process.env['APP_ORIGIN'] ?? 'http://localhost:3000'}/vehicles?error=token_exchange`);
    }

    const tokens = (await tokenRes.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
    };

    // Fetch vehicle list
    const vehicleList = await teslaClient.listVehicles(tokens.access_token);

    const userObjectId = new ObjectId(userId);
    for (const v of vehicleList) {
      await vehicles().updateOne(
        { userId: userObjectId, externalId: v.externalId },
        {
          $set: {
            userId: userObjectId,
            brand: 'tesla',
            externalId: v.externalId,
            vin: v.vin,
            displayName: v.displayName,
            model: v.model,
            year: v.year,
            batteryCapacityKwh: v.batteryCapacityKwh,
            disconnected: false,
            encryptedAccessToken: encrypt(tokens.access_token),
            encryptedRefreshToken: encrypt(tokens.refresh_token),
            tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
            updatedAt: new Date(),
          },
          $setOnInsert: {
            _id: new ObjectId(),
            syncConfig: {
              enabled: true,
              mode: 'polling',
              pollingIntervalSeconds: 60,
              tripGapMinutes: 10,
            },
            createdAt: new Date(),
          },
        },
        { upsert: true }
      );
    }

    return reply.redirect(`${process.env['APP_ORIGIN'] ?? 'http://localhost:3000'}/vehicles?connected=true`);
  });
};
