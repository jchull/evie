FROM node:22-alpine AS builder
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@latest --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY apps/api/package.json ./apps/api/
COPY libs/db/package.json ./libs/db/
COPY libs/shared-types/package.json ./libs/shared-types/
COPY libs/vehicle-clients/package.json ./libs/vehicle-clients/

RUN pnpm install --frozen-lockfile

COPY apps/api/ ./apps/api/
COPY libs/ ./libs/

RUN pnpm --filter @evie/api build

# --- Production image ---
FROM node:22-alpine
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@latest --activate

COPY --from=builder /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml ./
COPY --from=builder /app/apps/api/package.json ./apps/api/
COPY --from=builder /app/libs/db/package.json ./libs/db/
COPY --from=builder /app/libs/shared-types/package.json ./libs/shared-types/
COPY --from=builder /app/libs/vehicle-clients/package.json ./libs/vehicle-clients/

RUN pnpm install --frozen-lockfile --prod

COPY --from=builder /app/apps/api/dist ./apps/api/dist

EXPOSE 3001
CMD ["node", "apps/api/dist/main.mjs"]
