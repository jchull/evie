# Evie — AGENTS.md

Re-orientation document for AI coding agents. Read this before touching code.

## Project Overview

**Evie** is a self-hosted web application for tracking and analyzing electric vehicle trips, efficiency, and charging costs. Built for Tesla vehicles with a privacy-first, no-cloud approach.

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 22+ |
| Backend | Fastify 4 + TypeScript |
| Frontend | React 18 + TypeScript (React 19 NOT verified with echarts-for-react / react-leaflet) |
| Build | NX monorepo, Vite 6 (frontend), tsx watch (API dev), tsdown/esbuild (API prod) |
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
apps/api/              Fastify backend (Fastify 4, tsx dev, tsdown build)
apps/web/              React + Vite frontend
libs/shared-types/     TypeScript interfaces (no runtime code)
libs/db/               MongoDB client, collection wrappers, crypto utilities
libs/vehicle-clients/  Tesla client (real + mock), Ford stub, Tesla Gateway stub
docker/
  mongo/               Replica set init script
  nginx/               Production reverse proxy config
```

### Package Names

| Package | Name |
|---|---|
| API | `@evie/api` |
| Web | `@evie/web` |
| Shared types | `@evie/shared-types` |
| DB | `@evie/db` |
| Vehicle clients | `@evie/vehicle-clients` |

## Common Commands

```bash
# Dev (from repo root)
pnpm --filter @evie/api dev       # Fastify with tsx watch
pnpm --filter @evie/web dev       # Vite dev server
pnpm dev                          # Run both in parallel

# Build & typecheck
pnpm --filter @evie/api build     # tsdown
pnpm --filter @evie/web build     # tsc --noEmit + vite build
pnpm typecheck                    # All packages
pnpm lint                         # All packages

# Docker dev stack
docker compose -f docker-compose.dev.yml up --build

# Docker production
docker compose -f docker-compose.yml up --build

# Install after package.json changes
pnpm install
```

## Approved Libraries

All libraries currently in package.json files are approved. **Any NEW library requires user approval before adding.**

## React Rules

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

**Never mix units in one dimension.** Field names carry the unit suffix to prevent confusion.

## Authorization Pattern (IDOR protection — apply to ALL `:id` routes)

```typescript
const doc = await collection().findOne({ _id: new ObjectId(id) });
if (!doc || !doc.userId.equals(userId)) {
  return reply.code(404).send({ error: 'Not found' }); // 404, never 403
}
```

Return **404** (not 403) to avoid leaking document existence to unauthorized callers.

## Security Notes

- **Refresh tokens**: SHA-256 (NOT bcrypt) — tokens are high-entropy, bcrypt truncates >72 bytes
- **Vehicle OAuth tokens**: AES-256-GCM at rest — format: `base64(iv):base64(authTag):base64(ciphertext)`
- **Refresh cookie**: `httpOnly; SameSite=Strict`; Origin header validated on refresh route
- **Tesla OAuth**: PKCE stored in signed httpOnly cookie (10min TTL, `SameSite=Lax`)
- **bcrypt**: Used only for password hashing

## TypeScript Config Notes

- `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true` across all packages
- Apps override `paths` locally because `baseUrl` in each app shifts resolution
  - API: `module: NodeNext`, `moduleResolution: NodeNext`
  - Web: `module: ESNext`, `moduleResolution: bundler`
- MongoDB `$push`/`$pull` update operators require `as any` cast due to TS/driver incompatibility with `exactOptionalPropertyTypes`
- Shared path aliases: `@evie/shared-types`, `@evie/db`, `@evie/vehicle-clients`

## Environment

Copy `.env.example` → `.env`. Required vars that have no default:

```bash
JWT_SECRET=$(openssl rand -hex 32)
VEHICLE_TOKEN_KEY=$(openssl rand -hex 32)
COOKIE_SECRET=$(openssl rand -hex 32)   # can reuse JWT_SECRET
```

Optional but recommended:

```bash
TESLA_MOCK=true                          # use mock Tesla client (no real API calls)
TELEMETRY_TTL_DAYS=90                    # raw telemetry retention in days
OPENWEATHERMAP_API_KEY=                  # for weather enrichment
```

## Tesla Mock

`TESLA_MOCK=true` activates `TeslaMockClient` in `libs/vehicle-clients`. Returns 1 mock vehicle (Model Y 2023, VIN `MOCK1234567890001`). No Tesla developer account needed for local development.

## API Routes

All under `/api/v1`. Auth via `Authorization: Bearer <token>`.

| Method | Route | Description |
|---|---|---|
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Login, returns JWT |
| POST | `/auth/refresh` | Rotate refresh token (httpOnly cookie) |
| POST | `/auth/logout` | Invalidate refresh token |
| GET | `/users/me/settings` | User preferences |
| PUT | `/users/me/settings` | Update preferences |
| PUT | `/users/me/password` | Change password |
| GET | `/vehicles` | List connected vehicles |
| DELETE | `/vehicles/:id` | Disconnect vehicle |
| PUT | `/vehicles/:id/sync-config` | Update sync config |
| POST | `/vehicles/:id/sync-now` | Immediate telemetry poll |
| GET | `/oauth/tesla/authorize` | Start Tesla OAuth PKCE flow |
| GET | `/oauth/tesla/callback` | Tesla redirect callback |
| GET | `/trips` | Paginated trip list |
| GET | `/trips/:id` | Trip detail with route points |
| POST | `/trips/:id/reprocess` | Re-run trip detection |
| GET | `/analytics/summary` | Trip/charging summary |
| GET | `/analytics/efficiency-trend` | Wh/mi trend over time |
| GET | `/analytics/temperature-impact` | Temp vs efficiency scatter |
| GET | `/analytics/speed-profile` | Speed distribution |
| GET | `/charging/sessions` | Charging session list |
| GET | `/charging/analytics` | Charging analytics |
| GET | `/vehicles/:id/telemetry` | Raw telemetry (debug) |

## Background Jobs

| Job | Interval | Purpose |
|---|---|---|
| Telemetry poll | 60s | Fetch vehicle snapshot → write to time-series collection |
| Trip detection | 30s debounce | Join drive segments into trips after telemetry quiet period |
| Charging detection | After poll | Detect charge sessions from telemetry transitions |
| Token refresh | Every 30min | Refresh expiring Tesla OAuth tokens |
| Weather enrichment | After detection | OpenWeatherMap historical data (requires OWM API key) |
| Geocoding | After detection | Nominatim reverse geocode for trip start/end addresses |

## Implementation Status

| Epic | Status | Notes |
|---|---|---|
| 1 — Foundation | ✅ Complete | NX monorepo, shared libs, Docker |
| 2 — Auth | ✅ Backend complete | register, login, refresh, logout, change-password |
| 3 — Vehicles | ✅ Backend complete | CRUD, OAuth PKCE, token refresh cron |
| 4 — Telemetry Sync | ✅ Complete | Polling job (60s), sync-now, debounce → trip detection |
| 5 — Trip Detection | ✅ Complete | Haversine, gap joining, route downsampling, idempotent upsert |
| 6 — Trip UI + Maps | ✅ Complete | TripMap (Leaflet, speed-colored), SpeedChart, TripDetailPage |
| 7 — Analytics | ✅ Complete | ECharts efficiency trend + temp scatter on Dashboard |
| 8 — Charging | ✅ Complete | Session detection, cost calc, ChargingPage UI |
| 9 — Settings | ✅ Complete | Settings form, password change, usersApi RTK slice |
| 10 — Tesla Gateway | ⏳ Stub | Research only; requires local Gateway access |

## Remaining Work

- Frontend: VehiclesPage connect-Tesla flow needs OAuth redirect wiring
- Frontend: Per-vehicle sync config edit UI
- Backend: Weather enrichment via OpenWeatherMap (Epic 5.3) — needs API key
- Backend: Reverse geocoding for trip start/end addresses (Nominatim)
- Epic 10: Tesla Gateway/Powerwall (stretch, needs local hardware)
- Ford vehicle support via Smartcar (pending approval)
- Tesla Fleet Telemetry streaming (requires public endpoint + developer approval)
