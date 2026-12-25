# syntax=docker/dockerfile:1.7
# One image recipe, three targets: `web` (Next.js standalone), `worker` (scraper + Chromium), `migrate` (one-shot).
ARG NODE_VERSION=24-bookworm-slim

FROM node:${NODE_VERSION} AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# ---- dependencies (cached on the lockfile) ----
FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN --mount=type=cache,id=npm,target=/root/.npm npm ci --ignore-scripts \
 && npm rebuild @node-rs/argon2 \
 && DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate

# ---- build both processes ----
FROM deps AS build
COPY . .
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate \
 && npm run build && npm run build:worker

# ---- production dependencies only (for the worker and migrate) ----
FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,id=npm,target=/root/.npm npm ci --omit=dev --ignore-scripts \
 && npm rebuild @node-rs/argon2

# ---- web: Next.js standalone server ----
FROM node:${NODE_VERSION} AS web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 SERVICE_NAME=web
WORKDIR /app
RUN groupadd -r app && useradd -r -g app -u 1001 app
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--max-old-space-size=320", "server.js"]

# ---- worker: bundled worker + Chromium (sandboxed, non-root) ----
# MALLOC_ARENA_MAX: glibc otherwise keeps freed memory in up to 8 arenas per core, which counts against the hard limit.
FROM node:${NODE_VERSION} AS worker
ENV NODE_ENV=production SERVICE_NAME=worker PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    SCRAPER_DATA_DIR=/app/data UV_THREADPOOL_SIZE=16 MALLOC_ARENA_MAX=2
WORKDIR /app
RUN groupadd -r app && useradd -r -g app -u 1001 -m app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/src/generated ./src/generated
RUN node node_modules/playwright/cli.js install --with-deps chromium && rm -rf /var/lib/apt/lists/* && chmod -R a+rx /ms-playwright
COPY --from=build --chown=app:app /app/dist ./dist
COPY --from=build --chown=app:app /app/src/modules/scraper/engine/data ./data
COPY package.json ./
USER app
CMD ["node", "--conditions=react-server", "--max-old-space-size=512", "--enable-source-maps", "dist/worker.mjs"]

# ---- migrate: apply migrations and seed, then exit ----
FROM base AS migrate
ENV NODE_ENV=production
# Prisma's query engine needs OpenSSL to be detectable; the slim base image does not ship it.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY package.json prisma.config.ts tsconfig.json ./
COPY prisma ./prisma
COPY src/server ./src/server
COPY src/modules/users/users.schema.ts ./src/modules/users/users.schema.ts
COPY --from=build /app/src/generated ./src/generated
# The binary directly: `npm run <cmd>` would add startup overhead and is not needed here.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node_modules/.bin/prisma db seed"]
