# Evie — EV Analytics

A self-hosted web application for tracking and analyzing electric vehicle trips, efficiency, and charging costs. Built for Tesla vehicles with a privacy-first, no-cloud approach.

## Features

- **Trip tracking** — automatic detection from telemetry, gap-joining for stops, route reconstruction
- **Interactive maps** — speed-colored Leaflet routes with start/end markers
- **Efficiency analytics** — Wh/mi trend charts, temperature vs efficiency scatter plots
- **Charging analytics** — home vs supercharger sessions, cost tracking
- **Weather enrichment** — OpenWeatherMap historical data overlaid on trips
- **Reverse geocoding** — trip start/end addresses via Nominatim (no API key needed)
- **Mock Tesla client** — full dev workflow without a real vehicle or developer account

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 22 |
| Backend | Fastify 4 + TypeScript |
| Frontend | React 18 + Vite 6 + Tailwind v4 |
| State | Redux Toolkit + RTK Query |
| Database | MongoDB 7 (native driver, no Mongoose) |
| Auth | JWT + opaque refresh tokens + bcrypt |
| Maps | Leaflet + react-leaflet |
| Charts | Apache ECharts + echarts-for-react |
| Infra | Docker Compose |

## Quick Start

### Prerequisites

- Node.js 22+
- pnpm 9+
- Docker + Docker Compose

### 1. Clone and install

```bash
git clone https://github.com/jchull/evie.git
cd evie
pnpm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and set the required secrets:

```bash
JWT_SECRET=$(openssl rand -hex 32)
VEHICLE_TOKEN_KEY=$(openssl rand -hex 32)
COOKIE_SECRET=$(openssl rand -hex 32)
```

Set `TESLA_MOCK=true` to run without a real Tesla account (returns a simulated Model Y).

### 3. Start the dev stack

```bash
docker compose -f docker-compose.dev.yml up --build
```

Services:
- **Web** → http://localhost:3000
- **API** → http://localhost:3001
- **MongoDB** → localhost:27017

Or run without Docker:

```bash
# Terminal 1 — MongoDB (needs a running replica set)
# Terminal 2 — API
pnpm --filter @evie/api dev

# Terminal 3 — Web
pnpm --filter @evie/web dev
```

## Project Structure

```
apps/
  api/              Fastify backend
  web/              React + Vite frontend
libs/
  shared-types/     TypeScript interfaces (no runtime code)
  db/               MongoDB client, collections, crypto utilities
  vehicle-clients/  Tesla client (real + mock), Ford stub
docker/
  mongo/            Replica set init script
  nginx/            Production reverse proxy config
```

## API Overview

All routes under `/api/v1`. Auth via `Authorization: Bearer <token>`.

```
POST   /auth/register          Create account
POST   /auth/login             Login, returns JWT
POST   /auth/refresh           Rotate refresh token (httpOnly cookie)
POST   /auth/logout

GET    /users/me/settings      User preferences (electricity rate, home location, units)
PUT    /users/me/settings
PUT    /users/me/password

GET    /vehicles               List connected vehicles
DELETE /vehicles/:id
PUT    /vehicles/:id/sync-config
POST   /vehicles/:id/sync-now  Immediate telemetry poll

GET    /oauth/tesla/authorize  Start Tesla OAuth PKCE flow
GET    /oauth/tesla/callback   Tesla redirect callback

GET    /trips                  Paginated trip list
GET    /trips/:id              Trip detail with route points
POST   /trips/:id/reprocess

GET    /analytics/summary
GET    /analytics/efficiency-trend
GET    /analytics/temperature-impact
GET    /analytics/speed-profile

GET    /charging/sessions
GET    /charging/analytics

GET    /vehicles/:id/telemetry Raw telemetry (debug)
```

## Background Jobs

| Job | Interval | Purpose |
|---|---|---|
| Telemetry poll | 60s | Fetches vehicle snapshot, writes to time-series collection |
| Trip detection | 30s debounce | Joins drive segments into trips after telemetry quiet period |
| Charging detection | After poll | Detects charge sessions from telemetry transitions |
| Token refresh | Every 30min | Refreshes expiring Tesla OAuth tokens |
| Weather enrichment | After detection | OpenWeatherMap historical data (requires OWM API key) |
| Geocoding | After detection | Nominatim reverse geocode for trip addresses |

## Security

- Refresh tokens: opaque random 32 bytes → SHA-256 hash stored in DB
- Vehicle OAuth tokens: AES-256-GCM at rest
- Refresh cookie: `httpOnly; SameSite=Strict`; Origin header validated
- Tesla OAuth: PKCE + signed httpOnly state cookie
- All `:id` routes verify ownership; return 404 (not 403) on mismatch

## Development Notes

- `TESLA_MOCK=true` — activates `TeslaMockClient`, no real Tesla API calls
- TypeScript: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`
- Units convention: distance in miles, speed in mph, temperature in Celsius, energy in kWh
- Field names include unit suffix: `speedMph`, `odometerMiles`, `outsideTempCelsius`

## Roadmap

- [ ] Weather enrichment (needs OpenWeatherMap key in settings)
- [ ] Per-vehicle sync config edit UI
- [ ] Tesla Fleet Telemetry streaming (requires public endpoint + developer approval)
- [ ] Tesla Gateway / Powerwall integration (local network, stretch goal)
- [ ] Ford vehicle support via Smartcar (pending approval)
