# Architecture

The email scraper as a full-stack Next.js 16 application: users upload CSV lists of websites, a background
worker crawls every site (the same engine as the command-line scraper) and the emails found are exported as
CSV. One codebase, two processes: **web** (Next.js) and **worker** (Node.js), sharing one PostgreSQL database.

Design rules for the UI are in [DESIGN.md](DESIGN.md). Working rules for people and AI agents are in
[AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md).

## 1. Stack

| Concern    | Choice                                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------------ |
| Framework  | Next.js 16 (App Router, Cache Components / Partial Prerendering, Server Actions, `proxy.ts`), React 19 |
| Language   | TypeScript, `strict`, no `any` (lint error)                                                            |
| Database   | PostgreSQL 14+ (18 in Docker) through Prisma 7 with the `@prisma/adapter-pg` driver adapter            |
| Auth       | Auth.js v5 (`next-auth@beta`), credentials only, JWT session cookie                                    |
| Validation | Zod 4, shared by forms, Server Actions and API routes                                                  |
| Forms      | react-hook-form + `@hookform/resolvers/zod`                                                            |
| Lists      | `query-builder-prisma` (search, filter, sort, paginate, meta)                                          |
| Styling    | Tailwind CSS v4 (CSS-first, `@theme inline`), `cn`, `class-variance-authority`                         |
| Scraping   | the CLI engine: undici, cheerio, Playwright Chromium, robots-parser, tldts                             |
| Queue      | PostgreSQL table + `FOR UPDATE SKIP LOCKED` + `LISTEN/NOTIFY` (no queue package)                       |
| Logging    | pino (JSON to stdout, redaction)                                                                       |
| Runtime    | Docker Compose (db, migrate, web, worker) within 2 GB; pm2 config for bare metal                       |

## 2. Layers and request flow

```
Browser
  │  (navigation, form submit, Server Action call; never fetch() to the API)
  ▼
Server Component (read)  ──┐        Server Action (write)  ──┐
  modules/*/*.queries.ts   │          modules/*/*.actions.ts  │  validates with the shared Zod schema, checks the session
                           ▼                                   ▼
                 server/api-client.ts  (server-only fetch to /api/v1, forwards the session cookie, x-api-client header)
                           │
                           ▼
Route Handler  app/api/v1/**/route.ts      thin: export const GET = handle(controller.list, 'user')
  server/http/handle.ts                    request id, CSRF check, auth + role, logging, global error handler
                           ▼
Controller   modules/*/*.controller.ts     HTTP only: parse query/body/params with Zod, call the service, answer
                           ▼
Service      modules/*/*.service.ts        business rules, transactions across repositories, audit, NOTIFY
                           ▼
Repository   modules/*/*.repository.ts     data access only (Prisma, query-builder-prisma, raw SQL where needed)
                           ▼
Prisma client (server/db.ts) ──► PostgreSQL
```

The worker uses the same lower layers (repositories, Prisma, the engine) without HTTP:

```
worker/main.ts ─► modules/scraper/worker (queue loop, job pipeline) ─► scraper/store + scraper/queue repositories ─► Prisma
                                         └► modules/scraper/engine (crawl, extract, name, summarize)
```

### Dependency rules (enforced by ESLint `import/no-restricted-paths`)

- Lower layers never import higher ones: repositories don't import services/controllers/actions; services don't
  import controllers/actions; `src/server` never imports `src/app` or UI.
- `src/components/ui` (the design system) imports neither modules nor server code: no business logic in UI.
- `src/modules/scraper/engine` is framework-free: no imports from `app`, `components`, `hooks`, `providers`,
  `server/http` or any other feature module.
- Modules talk to each other through their `index.ts` (public interface) or, for server-to-server use, their
  service. A module's repository is private to it (the auth module reads users through `usersRepository` by
  design: it is the user store's own authentication path).

## 3. Folder structure

```
src/
  app/                         routes only (pages, layouts, route handlers, metadata files)
    (auth)/login/              sign-in (static shell)
    dashboard/                 signed-in area (static shell + streamed data)
    api/v1/**                  versioned REST API
    api/auth/[...nextauth]     Auth.js
    api/health                 liveness + readiness
    robots.ts manifest.ts icon.svg
  modules/<feature>/           auth, users, categories, lists, jobs, config, exports, audit, health, dashboard
    <feature>.schema.ts        Zod schemas + inferred types (single source of truth)
    <feature>.types.ts         DTOs returned by the API
    <feature>.repository.ts    data access
    <feature>.service.ts       business logic
    <feature>.controller.ts    HTTP adapter
    <feature>.queries.ts       reads for Server Components (through the API client)
    <feature>.actions.ts       Server Actions (through the API client)
    components/                the feature's UI
    index.ts                   public interface
  modules/scraper/
    engine/                    the ported CLI engine (crawler, extract, http, browser, robots, sitemap, urls,
                               netguard, output naming, retries, summary, word lists in data/)
    store/                     PageStore (PagesView on Postgres), sites repository, codec
    queue/                     queue repository (claim, heartbeat, reap), NOTIFY channels
    worker/                    ScrapeWorker, job planning, job pipeline, output rebuild, maintenance
  worker/main.ts               the worker process entry
  server/                      env, db, logger, errors, http (contract, handle, parse, response), actions,
                               api-client, api-query, pg-listen, events (SSE), security (password, rate limit)
  components/ui/               design system      components/layout/  shells      components/shared/  app widgets
  hooks/                       useZodForm, applyActionResult, useLiveRefresh, useDisclosure
  providers/                   ThemeProvider, AuthProvider (+ useAuth/useUser/useIsAdmin), ToastProvider
  config/site.ts               public site facts       lib/  pure helpers (format, search params)
  generated/prisma/            generated client (git-ignored)
prisma/                        schema.prisma, migrations/, seed.ts
scripts/                       build-worker.mjs, import-sqlite.ts
```

## 4. Principles in practice

- **Single responsibility / separation of concerns**: a controller never touches Prisma; a repository never
  decides a business rule; components receive DTOs and call actions.
- **One source of truth for validation**: e.g. `createUserSchema` validates the react-hook-form form, the
  `createUserAction` input and the `POST /api/v1/users` body. Types are `z.infer`/`z.input` of the schemas.
- **Dependency injection where it helps**: the engine takes its page store as a `PagesView` interface (the CLI's
  SQLite store and this app's Postgres `PageStore` both implement it); `loadDomainBusiness()` takes a row loader;
  the rate limiter is behind a `RateLimiter` interface; `handle()` injects the user, ip and request id.
- **DRY**: one `handle()` for every route, one `runAction()` for every Server Action, one `apiQuery()` for every
  read, one pagination schema (`listQuerySchema`), one envelope.
- **Function ≤ 150 lines, component file ≤ 200 lines** (lint errors).

## 5. API contract

- Versioned: `/api/v1/...`. A breaking change gets `/api/v2` while v1 keeps working.
- Success: `{ "success": true, "data": ..., "meta"?: { page, limit, total, totalPage } }`.
- Failure: `{ "success": false, "error": { code, message, fieldErrors?, details?, requestId } }` with the HTTP
  status of the code: 400 BAD_REQUEST, 401 UNAUTHORIZED, 403 FORBIDDEN, 404 NOT_FOUND, 409 CONFLICT,
  413 PAYLOAD_TOO_LARGE, 422 VALIDATION_ERROR, 429 RATE_LIMITED (+ `Retry-After`), 503 SERVICE_UNAVAILABLE,
  500 INTERNAL_ERROR. Messages are safe for users; stack traces and internals are only logged.
- Lists: `?page&limit&q&sort&order` (+ resource filters). `limit` is clamped to 100; `sort` is whitelisted.
- Errors are normalized in `server/errors/normalize.ts`: `ZodError` → 422 with field errors; Prisma `P2002` → 409
  (with the fields), `P2025`/`P2001` → 404, `P2003`/`P2014` → 409, `P2000`/`P2006`/`P2007`/`P2011`/`P2012` → 400,
  `P1001`/`P1002`/`P1017`/`P2024`/initialization → 503.

| Method    | Path                                                                                                                                                                                                                                                                                                         | Access        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| GET/POST  | `/users`                                                                                                                                                                                                                                                                                                     | admin         |
| GET/PATCH | `/users/:id` · PUT `/users/:id/password`                                                                                                                                                                                                                                                                     | admin         |
| DELETE    | `/users/:id/sessions` (sign out everywhere)                                                                                                                                                                                                                                                                  | self or admin |
| GET       | `/users/me` · PUT `/users/me/password`                                                                                                                                                                                                                                                                       | user          |
| GET/POST  | `/categories` · DELETE `/categories/:id` (admin)                                                                                                                                                                                                                                                             | user          |
| GET       | `/lists` · `/lists/:id` · `/lists/:id/sites` · `/lists/:id/emails`                                                                                                                                                                                                                                           | user          |
| POST      | `/lists/import` (multipart: `files[]`, categoryId/newCategory, start, runAt, priority)                                                                                                                                                                                                                       | user          |
| POST      | `/lists/bulk` · `/lists/bulk-category` (`ids` or the table's `filter`) · `/lists/bulk-delete` (admin)                                                                                                                                                                                                        | user          |
| DELETE    | `/lists/:id`                                                                                                                                                                                                                                                                                                 | admin         |
| GET/POST  | `/jobs` · GET/PATCH `/jobs/:id` · POST `/jobs/:id/cancel` · POST `/jobs/:id/pause` · POST `/jobs/:id/resume` · POST `/jobs/:id/requeue` · DELETE `/jobs/:id` (admin) · GET `/jobs/counts` · `?crashed=1`: one job per list that has `worker-crashed` sites                                                   | user          |
| GET/PUT   | `/config` (PUT: admin)                                                                                                                                                                                                                                                                                       | user          |
| GET       | `/exports/emails` (the table, paginated) · `/exports/count` · `/exports/lists` · `/exports/csv` · `/exports/zip` (a CSV per category). Same filter: `q`, `lists`, `categoryId`, `unique`, `include`, `exclude`, `generic`, `exported` (yes/no), `uploadedFrom`, `uploadedTo`, `tz`; downloads also `columns` | user          |
| GET       | `/events` (Server-Sent Events) · `/stats`                                                                                                                                                                                                                                                                    | user          |
| GET       | `/api/health`                                                                                                                                                                                                                                                                                                | public        |

## 6. Database

PostgreSQL through Prisma 7 (`prisma/schema.prisma`). Every schema change is a reviewed migration in
`prisma/migrations` (`npm run db:migrate -- --name <change>` in development, `prisma migrate deploy` on start in Docker).
Partial, BRIN and check constraints are hand-written at the end of the migration SQL.

All times are UTC `timestamptz`, and every Prisma session sets `timezone=UTC` (the driver adapter reads timestamps as
UTC whatever offset the server writes). A date filter gets calendar days plus the browser's time zone (`tz`), and
`lib/date-range.ts` turns them into UTC instants, daylight saving included.

| Table             | Holds                                                                                                                                            | Key / indexes                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `users`           | accounts (argon2id hash, role, active, session_version)                                                                                          | email unique                                                                                                                |
| `categories`      | list groups                                                                                                                                      | name, slug unique                                                                                                           |
| `lists`           | one uploaded list: counters, status, last summary (JSONB), `uploaded_at` (when a file last added sites)                                          | (category_id, name) unique; status; created_at; uploaded_at                                                                 |
| `list_sites`      | **one row per input site and its result**: the engine's `SiteResult` as columns, emails as compact JSONB tuples, saved crawl state as zstd bytes | (list_id, site_key) unique; (list_id, state); (list_id, position); partial (list_id, error)                                 |
| `list_emails`     | the materialized output rows of a list (what the CSV holds)                                                                                      | PK (list_id, position)                                                                                                      |
| `scrape_jobs`     | the queue and the job history                                                                                                                    | partial (priority desc, run_at, created_at) WHERE QUEUED; **unique (list_id) WHERE QUEUED/RUNNING**; (status, heartbeat_at) |
| `pages`           | the page cache shared by every list                                                                                                              | PK 16-byte key; BRIN (fetched_at)                                                                                           |
| `scraper_config`  | the global settings, one row (check id = 1), optimistic `version`                                                                                | —                                                                                                                           |
| `exported_emails` | every address that was in a finished download, with the first and last time (by address, not by list)                                            | PK email                                                                                                                    |
| `audit_logs`      | who did what                                                                                                                                     | BRIN (created_at); actor_id                                                                                                 |

### What changed from the CLI's SQLite design, and why

| CLI table                      | Here                          | Reason                                                                                                                                                                     |
| ------------------------------ | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `runs`, `output_runs`          | removed                       | process-level history and written files: a web app has jobs (`scrape_jobs`) and on-demand exports                                                                          |
| `list_runs`                    | → `scrape_jobs`               | a job is the unit of work, queue entry and history row at once                                                                                                             |
| `list_locks`                   | removed                       | the queue's row locks and the one-active-job-per-list unique index do this                                                                                                 |
| `import_sources`               | removed                       | JSON-lines import is a CLI concern                                                                                                                                         |
| `site_results` + `site_emails` | → `list_sites` (emails JSONB) | emails of a site are only read whole; 856k rows + 2 indexes become one JSONB column                                                                                        |
| generations                    | removed                       | a re-scrape overwrites site by site; the old result counts until its new one replaces it                                                                                   |
| `pages`                        | slimmer                       | 16-byte sha-256 key instead of a text unique index (478 MB → ~110 MB at 5.4M rows); provenance columns (`host`, `list_id`, `site`, `run_id`) dropped; lz4 TOAST; TTL purge |

Storage: links and resume state are zstd-compressed JSON (Node's built-in `zlib.zstd*`); big columns use lz4
TOAST compression; `list_emails` stores only the four CSV columns plus its key. Reads: every list page is an
index range (`list_id`, ordered by `position`); counters on `lists` avoid counting tables for the overview.

## 7. Worker and queue

**Decision (ADR-002)**: a table queue in PostgreSQL, claimed with `FOR UPDATE SKIP LOCKED`, woken by
`LISTEN/NOTIFY`, with a 30 s fallback poll. NOTIFY alone is not durable (lost when nobody listens), so the table
is the source of truth and NOTIFY is the doorbell. This is the pattern of graphile-worker and pg-boss, in a few
hundred lines, with no extra service (Redis) in a 2 GB budget.

| Channel           | Payload           | Sent by → read by                                                      |
| ----------------- | ----------------- | ---------------------------------------------------------------------- |
| `scraper_jobs`    | `{jobId}`         | API (enqueue) → workers claim                                          |
| `scraper_control` | `{cancel: jobId}` | API (cancel) → the worker running it aborts                            |
| `scraper_config`  | `{version}`       | API (config saved) → workers reload before their next job              |
| `scraper_events`  | `{listId, jobId}` | worker (progress, 1/s per job) → web SSE → browsers `router.refresh()` |

- **Claim**: one atomic `UPDATE ... WHERE id = (SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING`, ordered by
  priority, run_at (scheduled start), created_at. Lists run one at a time by default (`parallelLists = 1`, as the
  CLI); sites of a list run in parallel (`concurrency`).
- **Heartbeat** every 15 s; every update is guarded by `locked_by`, so a worker that lost its job can't write it.
- **Reaper** every 60 s: RUNNING jobs silent for 2 min go back to QUEUED (or FAILED after `max_attempts`).
- **Attempts** (5) count stops in a row that got nothing done: a finished site sets the count back, so a list of any
  length survives any number of restarts. From the third attempt the job crawls one site at a time.
- **Failure** (an error thrown by the job): retried with backoff (1, 4, 16, 64 min).
- **A site that keeps killing the worker**: `list_sites.crashes` goes up when a site starts and is cleared when it is
  stored (a pause, cancel or normal shutdown takes it back). After two it runs alone, at the end; after three the job
  stores it with the error `worker-crashed` (an earlier good result is kept) and finishes the list. "Retry
  worker-crashed" (list page and bulk bar) crawls only those again, one at a time and one try each (a site that kills the worker
  again is given up at once, so several of them can't fail the job); "Retry failed" includes them too.
- **Memory** (`memory-guard.ts`, checked every 2 s): at 75% of the container's limit (without page cache), or with
  little host memory left, no new site starts until running ones end and Chromium is replaced; at 88% twice in a
  row the worker restarts itself cleanly before the kernel would SIGKILL it. A spike faster than the checks can still
  be killed; the attempts and crash marks above cover that. Chromium is also replaced after 40 sites (when idle) or
  120, and the sitemap cache keeps the last 200 origins.
- **Resume**: each finished site is stored at once (`list_sites.job_id` = the job), so a re-claimed job skips the
  sites it already did. A site cut off by cancel/shutdown is not stored (it would look finished).
- **Settings snapshot**: a job copies the global settings into `scrape_jobs.options` when it first starts; later
  attempts and config changes don't alter a running job.
- **Graceful shutdown** (SIGTERM): stop claiming, abort running sites, flush the page cache, release the job to
  its place in the queue without counting the attempt, close Chromium (Docker `stop_grace_period: 60s`).
- **Maintenance** (every 6 h, under a transaction advisory lock): delete cached pages older than `pageTtlDays`
  in 20k-row batches; delete audit rows older than 180 days.
- **Job kinds**: SCRAPE (sites not stored; with `fresh` every site, revalidating stored pages), NEW_ONLY,
  RETRY_FAILED, RETRY_RATE_LIMITED, RETRY_BUDGET, RETRY_CAPPED (the engine's `planRetries()`), RETRY_CRASHED
  (only the `worker-crashed` sites, one at a time), REBUILD (no
  network: output rebuilt with the current naming rules).
- **Pipeline** (`process-job.ts` → `build-output.ts`): plan → `runSite()` per site (hard timeout = budget + 4 min)
  → store → `recheckSite()` + optional MX check → `assignRows()` → replace `list_emails` + summary in one
  transaction → list DONE.

The crawl itself is unchanged from the CLI (see the CLI's ARCHITECTURE.md): two phases (HTTP then Chromium),
robots.txt per origin enforced (unless the admin turns on the owner's `ignoreRobotDisallow` setting: Disallow rules
are then ignored, 5xx robots.txt and Crawl-delay still apply; process-wide, so keep it equal across parallel lists), crawl-delay honoured, per-server request slots, private-address guard,
priority queue by level, the page cache revalidated with `If-None-Match`/`If-Modified-Since`.

## 8. Rendering, data fetching and live updates

- Every page is a Server Component. `cacheComponents: true` (Partial Prerendering): the login page
  is fully static (`/` redirects to it, or to the dashboard when signed in); dashboard pages prerender a static shell (sidebar, top bar, skeleton) and stream the data in
  behind Suspense. Nothing user-specific is cached on the server.
- Reads: `*.queries.ts` → `apiQuery()` → `/api/v1` (forwarding the cookie). 401 → redirect to /login,
  403 → `forbidden()`, 404 → `notFound()`.
- Writes: client event → Server Action (`'use server'`, checks the session, validates) → `api()` → `refresh()`.
- Live progress (ADR-003): the worker NOTIFYs `scraper_events`; `GET /api/v1/events` (one shared LISTEN connection
  per web process) streams a data-less ping over SSE; `useLiveRefresh()` calls `router.refresh()` (throttled,
  paused in hidden tabs). The browser never fetches data from the API itself.
- Table changes (search, filters, sort, page, page size, tabs) are client navigations to the same page with new
  search params. They report their pending state (`useLinkStatus` via `LinkPending`, or a transition via
  `usePendingSignal`) to `NavigationProgressProvider`, and `TopProgressBar` shows it on the top bar.
- Downloads: the Export dialog on `/dashboard/emails` is a GET form to `/api/v1/exports/csv` or, for one file per
  category, `/exports/zip`; the browser saves the streamed file. Its addresses are written to `exported_emails` once
  the whole response was produced, so a cancelled or failed download records nothing. The dialog's row count comes from a Server Action (`countExportAction`) that calls `/exports/count`; its
  filter options also replace the table's URL (`useTableSync`), so the table follows the dialog.

## 9. Security

- Sessions: Auth.js JWT in an httpOnly, sameSite=lax, secure (`__Secure-`) cookie, 8 h, refreshed every 15 min;
  re-checked against the database every 5 min (deactivated user or bumped `session_version` = signed out).
- Passwords: argon2id (19 MiB, t=2); unknown emails cost the same time as wrong passwords (no user enumeration).
- Login rate limit: 5 failures / 15 min per IP + email (`RateLimiter`, in memory; ADR-006).
- Authorization: `proxy.ts` keeps signed-out users out of `/dashboard` by verifying the session cookie's
  signature and expiry only (`getToken`; it loads no server-only or database code, `auth.config.ts`); every
  route checks the full session in `handle()` (user / admin, including the database re-check); every Server
  Action checks the session again (`actionUser()`); admin pages call `requireAdmin()`. An admin can't remove
  their own admin access, and the last active admin stays.
- CSRF: Server Actions have Next.js's Origin check; cookie-authenticated API writes need the `x-api-client`
  header (only the server-side client sends it) or a same-origin `Origin`.
- Headers: `next.config.ts` sets the static ones (X-Frame-Options DENY, nosniff, Referrer-Policy,
  Permissions-Policy, COOP; `poweredByHeader` off). `proxy.ts` sets the CSP (no nonce, ADR-007) and, only when
  `APP_URL` is https, HSTS and `upgrade-insecure-requests` (`server/security/headers.ts`): these depend on the
  deployment, and Next.js bakes config headers in at build time.
- Input: Zod everywhere; uploads limited to 20 files × 10 MB, `.csv`, 50k sites per file; CSV cells escaped
  against formula injection on export; JSON-LD escaped.
- Secrets only in validated environment variables (`server/env.ts`, lazy so builds need none); pino redacts
  passwords, hashes, tokens, cookies and authorization headers.
- Chromium runs sandboxed; the crawler refuses private addresses (`netguard.ts`).

## 10. Configuration and observability

- `src/server/env.ts`: Zod schema of every variable; the first use fails fast with a list of problems.
- Logs: pino JSON on stdout, with `requestId` (from `proxy.ts` → `x-request-id`), `jobId`, `listId`, `site` via
  `withLogContext()` (AsyncLocalStorage). Docker and pm2 collect stdout.
- Error tracking: `instrumentation.ts` `onRequestError` logs every unhandled render/route error with its route
  and request id; plug Sentry or OpenTelemetry in there.
- Health: `GET /api/health` (database latency, workers connected = their LISTEN sessions in
  `pg_stat_activity`, queue depth; 503 if the database is down), used by Docker healthchecks; the admin page
  `/dashboard/health` shows it.

## 11. Deployment and memory budget (2 GB)

| Service                  | Limit   | Notes                                                              |
| ------------------------ | ------- | ------------------------------------------------------------------ |
| db (postgres:18-alpine)  | 384 MB  | shared_buffers 96 MB, work_mem 4 MB, max_connections 40            |
| migrate (one-shot)       | 384 MB  | `prisma migrate deploy` + seed, then exits (before web and worker) |
| web (Next standalone)    | 448 MB  | `--max-old-space-size=320`, non-root                               |
| worker (Node + Chromium) | 1152 MB | `--max-old-space-size=512`; defaults: 6 sites, 2 browser pages     |

Running services: 384 + 448 + 1152 = 1984 MiB. `memswap_limit` equals `mem_limit` everywhere (no swap, so the
2 GB cap is hard). The config bounds (sites ≤ 12, requests per site ≤ 6, browser pages ≤ 3, lists ≤ 2) keep the
worker inside its container; the worker clamps stored values the same way. Container logs rotate (20 MB × 5) and
the worker runs with `init: true` so Chromium's orphaned children are reaped.

One process per container with restart policies and healthchecks; pm2 is only for running without Docker
(`ecosystem.config.cjs`, `max_memory_restart`). Scale out by running more worker containers (SKIP LOCKED makes
that safe); run several web containers behind a load balancer once the rate limiter moves to a shared store.

## 12. Architectural decision records

- **ADR-001 Server Components read through the app's own API.** The spec requires every CRUD operation to pass
  the API routes, so validation, authorization and error handling live in one place and the API is reusable by
  other clients. Cost: one in-process HTTP hop per read (~1–3 ms on loopback). Reads still render on the server.
- **ADR-002 PostgreSQL queue (SKIP LOCKED + LISTEN/NOTIFY) instead of Redis/BullMQ.** No extra service in a 2 GB
  budget, transactional enqueue with the list rows, durable history. Revisit above ~100 jobs/s.
- **ADR-003 Live updates = SSE ping + `router.refresh()`.** Keeps "no client-side data fetching": the event has
  only ids, the data is re-rendered by Server Components. Alternative (timed polling) costs more reads and lags.
- **ADR-004 JWT sessions with a periodic database re-check.** Credentials provider needs JWT; the 5-minute
  re-check gives revocation (deactivate, password reset, sign out everywhere) without a session table lookup
  per request.
- **ADR-005 Streaming export on request.** Keyset batches of 2,000 rows, one CSV or a ZIP (`fflate`, compressed as it
  streams) with a CSV per category; lists are always merged. A Set of the addresses in the download serves `unique`
  and the export record (~80 MB per million). Background export jobs to object storage are the next step if a single
  export grows past several million rows.
- **ADR-005b Emails page filters run in SQL.** The emails table, the count and the CSV share one filter schema
  (`exports.schema.ts`). `exports.sql.ts` turns the search and the domain-ending rules into SQL that equals the
  scraper's `keepEmail` (checked row by row against it); "each email once" is `DISTINCT ON (email COLLATE "C")` in
  export order (category, list, position), so the table, the count and the file agree. One page costs about half a
  second at ~200k rows; add a de-duplicated projection if it grows well past a million.
- **ADR-006 In-memory login rate limiter.** One web process; swap the `RateLimiter` implementation for a
  PostgreSQL or Redis store before running several web instances.
- **ADR-007 Static CSP without nonces.** A nonce makes every page dynamic and gives up the prerendered shell
  (and the Lighthouse score). No user content is rendered as HTML; scripts are Next.js's own.
- **ADR-008 Hashed page keys.** A 16-byte sha-256 prefix of `mode + pageKey()` is the primary key: fixed size,
  collision odds ~10⁻²⁴ at 10M pages, and a fraction of the old text index.
- **ADR-009 The engine is ported, not shared.** The web app is self-contained and deployable alone; the engine's
  behaviour (naming rules, retries, robots) is kept identical to the CLI, and its storage is injected.
- **ADR-010 Overwrite instead of generations.** A web user expects "re-scrape" to update the list; history of
  what each job did stays in `scrape_jobs.summary`.

## 13. Checklists

### Frontend (every feature and pull request)

- [ ] The page is a Server Component by default; `"use client"` only where interactivity needs it, as low in the tree as possible.
- [ ] No client-side API calls: reads in Server Components (`*.queries.ts`), writes through Server Actions (`*.actions.ts`).
- [ ] Forms use react-hook-form with the shared Zod schema (`useZodForm`), show field-level and form-level errors (`applyActionResult`), and handle loading, success (toast) and error states.
- [ ] Every component is reusable, strictly typed, under 200 lines; every function under 150 lines.
- [ ] Colors come from the CSS variables (DESIGN.md) and work in light and dark themes. No hard-coded colors.
- [ ] Every interactive element has hover, focus-visible, active and disabled states.
- [ ] The layout is responsive and checked from 360 px to desktop.
- [ ] Semantic HTML (header, nav, main, section, footer, headings in order, tables for tabular data).
- [ ] Accessibility: keyboard navigation, visible focus, ARIA only where needed, labels on all inputs, AA contrast, screen-reader check.
- [ ] Images use `next/image` with size, alt text and lazy loading (`priority` only for the LCP image).
- [ ] Fonts through `next/font` (Geist); no layout shift.
- [ ] Each page has its own metadata (title, description, Open Graph) and JSON-LD where relevant.
- [ ] Loading, empty and error states exist for every data view (`loading.tsx`, `error.tsx`, `not-found.tsx`, `EmptyState`).
- [ ] Animations are subtle and use `motion-safe:`; `prefers-reduced-motion` is honoured globally.
- [ ] Bundle size checked; no unnecessary client-side dependencies.
- [ ] Component tests are written (when the test suite is introduced) and the Lighthouse score is checked.
- [ ] ESLint, Prettier and the TypeScript check pass before commit (Husky enforces it).

### Backend (every feature and pull request)

- [ ] All database access goes through a repository and Prisma. Nothing else touches the database.
- [ ] Every API route validates its input (body, query, params) with Zod before doing any work.
- [ ] Every route checks authentication and role in `handle()` before doing any work; every Server Action calls `actionUser()`.
- [ ] Errors are thrown as `AppError` and handled by the global handler; raw errors and stack traces never reach the client.
- [ ] Zod and Prisma errors are normalized by code into consistent responses (`normalizeError`).
- [ ] Responses use the standard envelope and correct status codes.
- [ ] Lists are paginated, filtered and sorted with `query-builder-prisma`, with the maximum page size enforced.
- [ ] Schema changes ship as reviewed migrations; the seed stays idempotent and creates the admin user.
- [ ] Multi-step writes use transactions; queried fields have indexes.
- [ ] Passwords are hashed with argon2id; secrets live only in validated environment variables.
- [ ] Sessions are secure (httpOnly, secure, sameSite cookies, expiry, invalidation).
- [ ] Rate limiting on login, CSRF protection, security headers, input sanitization, no sensitive data in logs.
- [ ] Logging is structured and sensitive data is redacted.
- [ ] Every function under 150 lines; strictly typed, no `any`.
- [ ] ESLint, Prettier and the TypeScript check pass before commit.

### Definition of done

A feature is done when both checklists are satisfied, this file and DESIGN.md are updated if the change affects
them, and it is reviewed and merged with a conventional commit message that does not name Claude (or any AI) as
author or co-author.
