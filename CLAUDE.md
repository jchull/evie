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

## Implementation Status (as of 2026-06-28)

| Epic | Status | Notes |
|---|---|---|
| 1 — Foundation | ✅ Complete | NX monorepo, shared libs, Docker, CLAUDE.md |
| 2 — Auth | ✅ Backend complete | Routes: register, login, refresh, logout, change-password. Frontend: LoginPage, RegisterPage, AuthGuard |
| 3 — Vehicles | ✅ Backend complete | CRUD, OAuth PKCE, token refresh cron (every 30min), disconnect on failure |
| 4 — Telemetry Sync | ✅ Complete | Polling job (60s), sync-now endpoint, debounce → trip detection |
| 5 — Trip Detection | ✅ Backend complete | Haversine distance, gap joining, route downsampling, idempotent upsert |
| 6 — Trip UI + Maps | ✅ Complete | TripMap (Leaflet, speed-colored), SpeedChart, TripDetailPage |
| 7 — Analytics | ✅ Complete | ECharts efficiency trend + temp scatter on Dashboard; all 4 API endpoints |
| 8 — Charging | ✅ Backend complete | Session detection from telemetry; location type; cost calc. ChargingPage UI done |
| 9 — Settings | ✅ Complete | Settings form, password change, usersApi RTK slice |
| 10 — Tesla Gateway | ⏳ Stub | Research only; requires local Gateway access |

**Remaining work:**
- Frontend: VehiclesPage connect-Tesla flow needs OAuth redirect wiring
- Frontend: Per-vehicle sync config edit UI
- Backend: Weather enrichment via OpenWeatherMap (Epic 5.3) — needs API key
- Backend: Reverse geocoding for trip start/end addresses (Nominatim)
- Epic 10: Tesla Gateway/Powerwall (stretch, needs local hardware)

## Development Plan

Full plan at `/Users/jchull/.claude/plans/initialize-a-new-project-steady-dewdrop.md`.
