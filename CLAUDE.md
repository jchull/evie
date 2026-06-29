# Evie — CLAUDE.md

Re-orientation document for new Claude Code sessions. Read this before touching code.

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 22+ |
| Backend | Fastify 4 + TypeScript |
| Frontend | React 18 + TypeScript (React 19 NOT verified with echarts-for-react / react-leaflet) |
| Build | NX monorepo, Vite 6 (frontend), tsx watch (API dev), esbuild (API prod) |
| State | Redux Toolkit + RTK Query |
| DB | MongoDB 7 native driver — NO Mongoose |
| Auth | JWT (access) + opaque refresh tokens, bcrypt, @fastify/jwt |
| Vehicle APIs | Tesla Fleet API + mock client; Ford stub only |
| Maps | Leaflet + react-leaflet |
| Charts | Apache ECharts + echarts-for-react |
| Styling | Tailwind v4 (CSS-first, `@tailwindcss/vite` plugin, no tailwind.config.js) |
| Infra | Docker Compose (dev: docker-compose.dev.yml, prod: docker-compose.yml) |

## Monorepo Structure

```
apps/api/          Fastify backend
apps/web/          React + Vite frontend
libs/shared-types/ TypeScript interfaces (no runtime code)
libs/db/           MongoDB client + collection wrappers + crypto
libs/vehicle-clients/ Tesla client (real + mock), Ford stub
docker/            Mongo init script, nginx config
```

## Common Commands

```bash
# Dev (from repo root)
pnpm --filter @evie/api dev       # Fastify with tsx watch
pnpm --filter @evie/web dev       # Vite dev server

# Typecheck
pnpm --filter @evie/api typecheck
pnpm --filter @evie/web typecheck

# Docker dev stack
docker compose -f docker-compose.dev.yml up --build

# Install after package.json changes
pnpm install
```

## Approved Libraries

All libraries currently in package.json files are approved. Any NEW library requires user approval before adding.

## React Rules (binding)

- Prefer composition over inheritance
- Avoid `useEffect` — use RTK Query, event handlers, or derived state instead
- No class components
- AuthGuard uses `<Outlet />` composition pattern (not HOC wrapping)

## Units Convention (canonical stored values)

| Dimension | Unit | Field suffix example |
|---|---|---|
| Distance | miles | `distanceMiles`, `odometerMiles` |
| Speed | mph | `speedMph`, `maxSpeedMph` |
| Temperature | Celsius | `outsideTempCelsius`, `avgOutsideTempCelsius` |
| Energy | kWh / kW | `energyUsedKwh`, `powerKw` |

Never mix units in one dimension. Field names carry the unit suffix to prevent confusion.

## Authorization Pattern (IDOR protection — apply to ALL `:id` routes)

```typescript
const doc = await collection().findOne({ _id: new ObjectId(id) });
if (!doc || !doc.userId.equals(userId)) {
  return reply.code(404).send({ error: 'Not found' }); // 404, never 403
}
```

Return 404 (not 403) to avoid leaking existence to unauthorized callers.

## Security Notes

- SHA-256 (NOT bcrypt) for refresh token hashes — tokens are high-entropy, bcrypt truncates >72 bytes
- AES-256-GCM for vehicle OAuth tokens — format: `base64(iv):base64(authTag):base64(ciphertext)`
- Refresh cookie: `httpOnly; SameSite=Strict`; Origin header validated on refresh route
- Tesla OAuth: PKCE stored in signed httpOnly cookie (10min TTL, `SameSite=Lax`)

## TypeScript Config Notes

- `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true` across all packages
- Apps override `paths` locally because `baseUrl` in each app shifts the resolution base
- API: `module: NodeNext`, `moduleResolution: NodeNext`
- Web: `module: ESNext`, `moduleResolution: bundler`
- MongoDB `$push`/`$pull` update operators require `as any` cast due to TS/driver incompatibility with `exactOptionalPropertyTypes`

## Environment

Copy `.env.example` → `.env`. Required vars that have no default:
- `JWT_SECRET` — `openssl rand -hex 32`
- `VEHICLE_TOKEN_KEY` — `openssl rand -hex 32`
- `COOKIE_SECRET` — can reuse JWT_SECRET or separate

Set `TESLA_MOCK=true` for local dev (no real Tesla API needed).

## Tesla Mock

`TESLA_MOCK=true` activates `TeslaMockClient` in `libs/vehicle-clients`. Returns 1 mock vehicle (Model Y 2023, VIN MOCK1234567890001). No Tesla developer account needed for development.

## Development Plan

Full plan at `/Users/jchull/.claude/plans/initialize-a-new-project-steady-dewdrop.md`.
Epics 1 (Foundation) and 2 (Auth API) are implemented. Frontend scaffolded.
Next: Epic 3 (vehicle token refresh job), Epic 4 (telemetry polling), Epic 5 (trip detection).
