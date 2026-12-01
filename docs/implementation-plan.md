# Implementation plan (as approved)

> The plan approved before implementation started, kept verbatim below. When it was written, the Next.js app lived in
> `next-app-prisma/` and the command-line scraper at the repository root. **After the restructure the Next.js app is
> the repository root and the old CLI is in `legacy-cli/`** (read `next-app-prisma/` as the repository root, and
> "the parent repo" as `legacy-cli/`). What was built differently, and what is missing, is in
> [gaps-and-differences.md](gaps-and-differences.md).

---

# Plan: production Next.js + Prisma 7 (PostgreSQL) email-scraper app in `next-app-prisma/`

## Context

The owner runs the TypeScript CLI scraper (repo root, `src/`, SQLite 5.8 GB) by hand on CSV lists. They want a production-grade, multi-user web app instead: upload many CSV lists at once, a queue that scrapes them one by one exactly as the CLI does, a global config page, CSV export, users and login. Everything is built inside the existing `next-app-prisma/` starter (its own git repo; Next 16.2.9, Prisma 7.8 + `@prisma/adapter-pg`, `User` model only). The CLI at the repo root stays untouched.

Decisions already made with the owner:

- **One app**: everything in `next-app-prisma/`. The scraper engine is moved into it as a module; nothing imports from the parent repo.
- **Worker = separate process, same codebase** (`src/worker/main.ts`), its own Docker service / pm2 app, so a Chromium crash or memory spike never takes down the website.
- **Live updates**: the worker sends Postgres `NOTIFY`; a Route Handler streams a data-less "changed" event (SSE); a tiny client component calls `router.refresh()`. All data still comes from Server Components.
- **Data import**: one-time, read-only import of the old SQLite results (categories, lists, site results, emails); the 5.4M-row page cache is not imported.
- Owner rules kept: robots.txt always enforced (no "ignore robots" setting), Chrome UA unchanged, no Claude author/co-author anywhere, the old SQLite DB is only ever opened read-only.

## Key findings that shape the design

- The engine is cleanly separable: `scrapeSite()` / `resumeSite()` / `mergeResults()` in `src/crawler.ts` take `CrawlOptions` and only reach storage through the `PagesView` interface (`src/db/pages-repo.ts`). The `SiteResult` type is the contract. `recheckSite()`, `assignRows()` (`src/output.ts`), `planRetries()` (`src/cache.ts`), `readSites()` / `siteKey()` (`src/input.ts`), `filterRows()` (`src/filter.ts`), `undeliverable()` (`src/mx.ts`) and `runSite()` (`src/run.ts:39`, hard timeout wrapper) are reusable as they are.
- What is CLI-only and gets replaced: `index.ts`, `cli.ts`, `paths.ts`, `fs-atomic.ts`, `stop.ts` (becomes an abort registry), file logging in `logger.ts`, and all of `src/db/` (SQLite + JSONL legacy).
- SQLite sizes: `pages` 4.9 GB + 700 MB indexes (5.4M rows, avg 900 B compressed links). `site_results` 117 MB (78k), `site_emails` 99 MB (856k). The storage problem is the page cache, so that is where the new schema saves the most.
- Package checks: `next` 16.4.6, `tailwindcss` 4.3.5, `@prisma/client` 7.10.1, `zod` 4.6, `react-hook-form` 7.92, `next-auth` 5.0.0-beta.32 (v5/Auth.js, the App Router version), `query-builder-prisma` 0.3.2 (fluent search, filter, sort, paginate over a delegate, `executeWithMeta()`), `cn` 0.5.2 (clsx + tailwind-merge replacement), `impeccable` 4.11.1 (`npx impeccable install`).

## 1. Database (PostgreSQL, Prisma 7) — 9 tables instead of 10, much smaller

Dropped: `runs`, `output_runs` (CLI process history and file outputs; exports are on demand now), `list_locks` (replaced by queue row locks), `import_sources` (JSONL import), `site_emails` (folded into JSONB), `generations` (a re-scrape overwrites per site, keyed by job).

| model           | purpose / key columns                                                                                                                                                                                                                                                                                                                                                                                                                          | indexes                                                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `User`          | id (cuid), email unique, name, passwordHash (argon2id), role `ADMIN \| USER`, active, sessionVersion int (bumped to invalidate sessions), lastLoginAt                                                                                                                                                                                                                                                                                          | email                                                                                                                          |
| `Category`      | id, name unique, slug unique                                                                                                                                                                                                                                                                                                                                                                                                                   | —                                                                                                                              |
| `List`          | id, categoryId, name, sourceFile, siteCount, emailCount, status `IDLE \| QUEUED \| RUNNING \| DONE \| FAILED`, lastJobId, createdBy, timestamps                                                                                                                                                                                                                                                                                                | unique (categoryId, name); (status)                                                                                            |
| `ListSite`      | **one row per input site and its result**: id, listId, url, siteKey, inputName, state `PENDING \| DONE \| FAILED`, jobId (the job that wrote the result), finalUrl, business, pages, reused, usedBrowser, rateLimited, budgetQueued, capQueued, error (enum-like text), errorDetail, **emails JSONB** (compact `[email, name, link, pageTitle, source, nameFrom]` tuples), **resume BYTEA** (zstd JSON, only for unfinished crawls), scrapedAt | unique (listId, siteKey); (listId, state); (listId, error) partial                                                             |
| `ListEmail`     | **materialized output rows** (what the CSV has): listId, email, name, nameKind, website, link, domain, tld                                                                                                                                                                                                                                                                                                                                     | PK (listId, email); (email); (listId, tld)                                                                                     |
| `ScrapeJob`     | the queue: id, listId, kind `SCRAPE \| RESUME \| NEW_ONLY \| RETRY_FAILED \| RETRY_RATE_LIMITED \| RETRY_BUDGET \| RETRY_CAPPED \| REBUILD`, status `QUEUED \| RUNNING \| COMPLETED \| FAILED \| CANCELLED`, priority, runAt, attempts, maxAttempts, lockedBy, heartbeatAt, startedAt, finishedAt, options JSONB (config snapshot), progress (sitesTotal, sitesDone, emails), summary JSONB (counts, reasons), error                           | partial index (status, priority desc, runAt, createdAt) where status='QUEUED'; (listId, createdAt desc); (status, heartbeatAt) |
| `Page`          | page cache: **key BYTEA(16)** = sha-256 prefix of `mode + pageKey()` (replaces the 478 MB text unique index), mode smallint, url, title, etag, lastModified, emails JSONB, links BYTEA (zstd JSON), gone, fetchedAt                                                                                                                                                                                                                            | PK key; BRIN (fetchedAt) for cheap age purges                                                                                  |
| `ScraperConfig` | singleton row (id = 1): every crawl option, typed columns + `version`                                                                                                                                                                                                                                                                                                                                                                          | —                                                                                                                              |
| `AuditLog`      | who did what (login, upload, job start/cancel, config change, export, user change): actorId, action, target, meta JSONB, ip, createdAt                                                                                                                                                                                                                                                                                                         | (createdAt) BRIN; (actorId)                                                                                                    |

Storage choices: provenance columns (`host`, `list_id`, `site`, `run_id`) dropped from `pages`; `emails` JSONB tuples instead of 856k rows with 2 indexes; `links`/`resume` zstd via Node 24 built-in `zlib.zstdCompressSync` (no package); a configurable page-cache TTL (default 90 days) purged nightly in batches by the worker. Domain-business names for naming (`loadDomainBusiness()`) come from one indexed query over `ListSite (business, url, finalUrl)` per job.

Migrations ship as reviewed SQL (`prisma migrate dev` in development, `prisma migrate deploy` in the container entrypoint). Partial and BRIN indexes are added by hand-edited SQL in the migration. Seed (`prisma/seed.ts`) is idempotent: admin user from `ADMIN_EMAIL` / `ADMIN_PASSWORD`, the `ScraperConfig` row with the CLI deep defaults, and an "Uncategorized" category.

## 2. Worker and scheduling (Postgres only, no queue package)

Recommendation: a **Postgres table queue claimed with `FOR UPDATE SKIP LOCKED`, woken by `LISTEN/NOTIFY`**, with a 30 s fallback poll. NOTIFY alone is not durable (lost if no one is listening), so the table is the source of truth and NOTIFY is only the doorbell. This is the pattern behind graphile-worker and pg-boss; it is written here in ~300 lines on `pg` (already pulled in by `@prisma/adapter-pg`).

- `src/worker/main.ts`: opens one dedicated `pg.Client` for `LISTEN scraper_jobs, scraper_control, scraper_config`, plus the Prisma client for everything else.
- **Claim**: `UPDATE scrape_jobs SET status='RUNNING', locked_by=$w, heartbeat_at=now(), attempts=attempts+1 WHERE id = (SELECT id FROM scrape_jobs WHERE status='QUEUED' AND run_at<=now() ORDER BY priority DESC, run_at, created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`. Lists run **one at a time** (config `parallelLists`, default 1, as the CLI does); sites inside a list run in parallel (`concurrency`).
- **Heartbeat** every 15 s; the **reaper** (every 60 s) puts RUNNING jobs with a heartbeat older than 2 min back to QUEUED (or FAILED after maxAttempts). Because each finished site is stored as it completes, a re-claimed job resumes where it stopped (`state = PENDING` or `jobId <> current`).
- **Cancel**: the API sets `status='CANCELLED'` and sends `NOTIFY scraper_control '{jobId}'`; the worker aborts that job's `AbortController`s. As in the CLI, a site cut off by a stop is not stored.
- **Config changes**: `NOTIFY scraper_config`; the worker reloads before the next job; a running job keeps the snapshot in `job.options`.
- **Progress**: after each site, update `progress` and send `NOTIFY scraper_events '{listId, jobId}'` (rate-limited to 1/s per job). The SSE route listens on that channel.
- **Scheduling**: `runAt` allows "start at" from the upload form; maintenance timers (page-cache purge, audit-log retention, reaper) are `setInterval` with an advisory lock (`pg_try_advisory_lock`) so only one worker runs them.
- **Graceful shutdown** on SIGTERM: stop claiming, abort running sites, release the job to QUEUED, close Chromium, exit (Docker `stop_grace_period: 60s`).
- **Job pipeline** (`src/modules/scraper/worker/process-list.ts`, replaces `processFile()`): load sites → `planRetries()` for retry kinds → `runSite()` per site through `p-limit(concurrency)` → `ListSite` upsert in one transaction per site → at the end `recheckSite()` + `assignRows()` (+ `undeliverable()` when `checkMx`) → replace `ListEmail` rows for the list in one transaction → summary → list status. `REBUILD` does only the last step (the old `--summary-only`).
- `PgPagesView` (`src/modules/scraper/store/pg-pages-view.ts`) implements the engine's `PagesView`: batched reads (300 keys per `WHERE key = ANY($1)`), buffered writes flushed every 250 ms with `INSERT ... ON CONFLICT (key) DO UPDATE WHERE excluded.fetched_at >= pages.fetched_at`, in-flight de-duplication, same semantics as the SQLite `PagesRepo`.

## 3. Memory budget (2 GB total) — Docker Compose, no pm2 inside containers

| service   | image                                                    | limit  | notes                                                                                                                                   |
| --------- | -------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `db`      | postgres:18-alpine                                       | 384 MB | `shared_buffers=96MB`, `work_mem=4MB`, `max_connections=30`, `effective_cache_size=256MB`, tuned via command flags                      |
| `web`     | node:24-slim, Next `output: 'standalone'`                | 448 MB | `NODE_OPTIONS=--max-old-space-size=320`, non-root user                                                                                  |
| `worker`  | node:24-slim + `playwright install --with-deps chromium` | 1.2 GB | `--max-old-space-size=512`; defaults scaled for the box: 6 sites, 2 browser pages, page concurrency 3 (all editable on the config page) |
| `migrate` | same as web, one-shot                                    | —      | `prisma migrate deploy && seed`, then exits; web and worker depend on it                                                                |

Docker restart policies (`unless-stopped`) and healthchecks replace pm2 in containers (one process per container is the recommended pattern). For running without Docker, `ecosystem.config.cjs` defines `web` and `worker` apps for pm2 with `max_memory_restart` (448M / 1200M). The worker is bundled to one ESM file with esbuild (`scripts/build-worker.mjs`) so the worker image needs no TypeScript toolchain.

## 4. Backend architecture (modular MVC, Next.js way)

Flow: **Server Component / Server Action → `apiClient` (server-only fetch to `/api/v1/*`, forwards the session cookie) → Route Handler → controller → service → repository → Prisma → PostgreSQL.** Every CRUD operation goes through the API routes as the spec requires; the extra in-process HTTP hop is documented as an ADR.

```
next-app-prisma/src/
  app/
    (marketing)/page.tsx, layout.tsx          landing (static, header + footer)
    (auth)/login/page.tsx
    (dashboard)/dashboard/…                   overview, lists, lists/[id], jobs, upload, exports, config, users, targets (placeholder)
    api/v1/<resource>/route.ts                thin: export const GET = handle(controller.list)
    api/v1/events/route.ts                    SSE (LISTEN scraper_events)
    api/health/route.ts                       liveness + DB ping + worker heartbeat age
    robots.ts, sitemap.ts, manifest.ts, opengraph-image.tsx
  modules/<feature>/                          auth, users, categories, lists, jobs, config, exports, audit, targets
    <feature>.controller.ts  <feature>.service.ts  <feature>.repository.ts
    <feature>.schema.ts (Zod, shared by forms, actions, routes)  <feature>.types.ts
    <feature>.actions.ts ('use server')  components/  index.ts (public interface)
  modules/scraper/engine/                     the ported CLI engine (crawler, extract, http, browser, robots, sitemap, urls, netguard, output, cache, filter, input, mx, words, data/*.txt); no Next imports
  modules/scraper/store/                      PgPagesView, site-result codec
  modules/scraper/worker/                     queue, claim, reaper, process-list, maintenance
  worker/main.ts                              worker entry
  server/                                     http/ (envelope, handle(), withAuth(role)), errors/ (AppError, normalizers), env.ts, logger.ts, db.ts, rate-limit.ts, api-client.ts, pg-listen.ts
  components/ui/                              design-system components
  hooks/                                      useZodForm, useActionToast, useDisclosure, useDebouncedSearchParam, useLiveRefresh
  providers/                                  ThemeProvider, AuthProvider (session context + useAuth/useSession hooks)
```

- **API contract**: `{ success: true, data, meta? }` / `{ success: false, error: { code, message, details?, requestId } }`; versioned under `/api/v1`; pagination `?page&limit&sort&order&q` with `limit ≤ 100`, built with `query-builder-prisma` in repositories (`executeWithMeta()`; `includeTotal:false` for huge email lists).
- **Errors**: `AppError(code, status, message, details)` with factories (`notFound`, `forbidden`, `conflict`, `validation`, `rateLimited`); `normalizeError()` maps `ZodError` → 422 with field errors and Prisma `P2002` → 409, `P2025` → 404, `P2003` → 409, `P2000`/`P2006` → 400, connection errors → 503; `handle()` wraps every route; `app/global-error.tsx` + per-segment `error.tsx` for the UI. Stack traces never reach the client.
- **Auth**: Auth.js v5 (`next-auth@beta`), Credentials provider, JWT session (8 h, sliding), cookies httpOnly + secure + sameSite=lax. `jwt` callback re-checks `active` and `sessionVersion` every 5 min, so deactivating a user or "sign out everywhere" takes effect. `proxy.ts` (Next 16's middleware) guards `/dashboard` and `/api/v1`; `withAuth('ADMIN')` checks roles in every controller. Login is rate-limited (5 per 15 min per IP + email, in-memory sliding window behind a `RateLimiter` interface).
- **Security**: CSP with nonces, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` via `next.config.ts` headers and `proxy.ts`; Server Actions get Next's built-in origin check (CSRF); `serverActions.bodySizeLimit: '25mb'` for uploads with a per-file size and type check; CSV cells sanitized against formula injection (`safeCell()` from the engine) on export; pino with `redact` for passwords, cookies, tokens.
- **Env**: `src/server/env.ts` validates `process.env` with Zod once (DATABASE_URL, AUTH_SECRET, AUTH_URL, ADMIN_*, LOG_LEVEL, APP_URL, INTERNAL_API_URL, WORKER_ID); the app fails fast on a bad config.
- **Observability**: pino JSON logs with `requestId` (from `proxy.ts`), per-job and per-site child loggers; `/api/health`; `instrumentation.ts` `onRequestError` logs every server error (the hook for Sentry or OTel later); the dashboard shows the worker heartbeat.

## 5. Features

- **Upload** (`/dashboard/upload`): multiple CSV files in one form (category select or new category, "start now" or "start at", priority). A Server Action posts `FormData` to `POST /api/v1/lists/import`; the service parses each file with the engine's `readSites()` logic (UTF-8/UTF-16, header detection, name column, dedupe by `siteKey()`), creates the `List` + `ListSite` rows in one transaction per file, and enqueues a `SCRAPE` job per file in alphabetical order (`compareInputs()` order), then `NOTIFY scraper_jobs`. Uploading a list whose name already exists in the category adds only the new sites and queues `NEW_ONLY`, as in the CLI.
- **Lists** table (search, category filter, status, paging) → list detail: summary counts, error reasons, sites table (state, pages, error), emails table (paged), actions: re-scrape, resume, retry failed / rate-limited / out-of-time / capped, rebuild output, cancel, delete.
- **Jobs**: queue view with live status and progress bars (SSE refresh), cancel, re-queue, change priority.
- **Export**: `GET /api/v1/exports/csv?lists=…|category=…&unique=1&include=.au,.nz&exclude=.gov&generic=1` streams `name,email,website,link` from `ListEmail` with a cursor in 2,000-row batches (flat memory for any size) as a download (a plain link, not a client fetch). Unique per category is `DISTINCT ON (email)` in SQL; the suffix filters reuse `filter.ts` rules (`.gov` ≠ `.gov.au`, `isGenericDomain()`). Streaming on request is what most teams use at this data size (856k rows total); background export jobs to object storage are recorded in the ADR as the next step if exports grow past millions of rows.
- **Config page** (admin): crawl mode preset (deep / quick), max pages, browser pages, max depth, budget minutes, sites in parallel, page concurrency, host concurrency, parallel lists, revalidate days, check MX, page-cache TTL days, browser sandbox. react-hook-form + Zod, range sliders and switches, saved through a Server Action → `PUT /api/v1/config`, version-checked (optimistic concurrency), audited, then `NOTIFY scraper_config`.
- **Users** (admin): list, create, edit role / name, activate / deactivate, reset password, sign out everywhere. Users can change their own password.
- **Targets**: a module stub with its nav item, an empty `targets` module (types, service interface) and a "coming soon" page; no tables until it is implemented.
- **Data import**: `npm run db:import-sqlite -- --file=../results/db/scraper.db` (`scripts/import-sqlite.ts`, `better-sqlite3` as a devDependency, read-only): for every category and list, the newest generation's `site_results` + `site_emails` become `ListSite` rows (emails into JSONB, resume kept), then `REBUILD` produces `ListEmail`. Idempotent (upserts by list + siteKey); dry run by default, `--write` to apply.

## 6. Frontend

- Tailwind v4 CSS-first: `globals.css` with `@import "tailwindcss"`, light and dark tokens as CSS variables (`--background`, `--foreground`, `--primary`, `--muted`, `--border`, `--ring`, `--destructive`, `--success`, `--warning`, chart colors) under `:root` and `.dark`, exposed through `@theme inline`; `@custom-variant dark`. Theme switch with `next-themes` (class strategy, no flash).
- shadcn-style components in `src/components/ui/`, written by hand (no shadcn CLI), each typed, `cn` (the `cn` package) and `class-variance-authority` for variants, all states (hover, focus-visible ring, active, disabled, aria-invalid, loading) and `motion-safe:` animations: Button, Input, Textarea, Label, FormField, Badge, Modal (native `<dialog>`, focus trap, Esc), Avatar, Switch, Checkbox, Radio group, Range slider, Table (semantic `<table>`, sortable header links), Select (native) and Select (custom listbox, keyboard), Pagination (links, so it works without JS), Tooltip (custom, CSS + `aria-describedby`), Card, Skeleton, Toast, Dropdown menu, File drop zone, Progress, Empty state.
- Every page is a Server Component; client islands only for forms, theme switch, dialogs, live refresh. `cacheComponents: true` (Next 16) with Suspense boundaries, so the static shell renders at once and data streams in; `loading.tsx`, `error.tsx`, `not-found.tsx` per segment. `updateTag()` / `refresh()` after mutations.
- SEO and a11y: `app/robots.ts` (allow `/`, disallow `/dashboard`, `/api`), `app/sitemap.ts` (public pages), JSON-LD (`Organization`, `WebSite`, `SoftwareApplication`) on the landing page, per-page `metadata`, Open Graph image, skip link, semantic landmarks, labelled inputs, contrast checked for both themes. `next/font` (Geist variable, `display: swap`), `next/image` for the landing illustration (`priority` only on the LCP image).

## 7. Tooling and docs

- `package.json` scripts: dev, dev:worker (`tsx watch src/worker/main.ts`), build, build:worker, start, start:worker, lint, lint:fix, format, format:check, typecheck, db:generate, db:migrate, db:deploy, db:seed, db:studio, db:import-sqlite, docker:up, docker:down, prepare (husky).
- ESLint 10 flat config (next core-web-vitals + typescript, `@typescript-eslint/no-explicit-any: error`, `max-lines-per-function: 150`, an override for `*.tsx` components `max-lines: 200`, `import/no-restricted-paths` to enforce layer direction: repositories cannot import services or controllers, modules only import each other's `index.ts`, the engine imports nothing from `app/` or `server/http`). Prettier with `prettier-plugin-tailwindcss`.
- Husky: `pre-commit` → lint-staged (eslint --fix + prettier on staged files) then `npm run typecheck`; `commit-msg` → commitlint (`@commitlint/config-conventional`). No GitHub workflow.
- `.vscode/settings.json` (format on save with Prettier, ESLint fix on save, Tailwind class regex for `cn`/`cva`, TypeScript SDK from the workspace) and `.vscode/extensions.json`.
- AI tooling: `.mcp.json` / `.vscode/mcp.json` / `.cursor/mcp.json` keep Prisma and add `next-devtools-mcp`, Playwright MCP and Context7; existing Prisma skills kept; `npx impeccable install -y --providers=claude,codex,cursor --scope=project` (adds the Impeccable design skill and its hooks), plus `impeccable detect src/` as a script.
- Docs: `architecture.md` (layers, folder layout, dependency rules, queue design, DB schema and storage decisions, memory budget, ADRs: in-process API hop, Postgres queue vs Redis, SSE+refresh, JWT sessions, streaming export, page-key hashing), `design.md` (tokens, typography, spacing, component states, motion, a11y rules), `AGENTS.md` and `CLAUDE.md` referencing both, with the code limits (function ≤ 150 lines, component ≤ 200 lines), the frontend and backend checklists and Definition of Done from the spec, and the rule that Claude is never author or co-author. `.claude/settings.json` gets `"attribution": {"commit": "", "pr": ""}`, `includeCoAuthoredBy: false` and denies `git config user.*` and `--author` (same as the parent repo). `README.md` covers setup, Docker, pm2 and the import.

## Order of work

1. Project setup: upgrade Next, React, Prisma to latest 7.x, add packages (`npm install cn` etc.), tsconfig strict (+ `noUncheckedIndexedAccess`), ESLint, Prettier, Husky, commitlint, VS Code, env validation, logger.
2. Prisma schema, first migration (hand-tuned indexes), seed.
3. Server core: AppError, normalizers, `handle()`, envelope, `withAuth`, rate limiter, `apiClient`, Auth.js + `proxy.ts`.
4. Port the engine into `modules/scraper/engine` (copy, drop CLI-only files, keep behaviour), `PgPagesView`, the site-result codec.
5. Worker: queue, claim, heartbeat, reaper, cancel, config reload, process-list, maintenance, SSE events.
6. Feature modules and API routes: users, categories, lists + import, jobs, config, exports, audit, targets stub, health.
7. UI: tokens, components, layouts (landing, auth, dashboard), pages, forms, live refresh.
8. SEO, a11y, security headers, docs, MCP / Impeccable, Docker, pm2, SQLite import script.
9. End-to-end verification (below).

## Verification

- `npm run typecheck`, `npm run lint`, `npm run build`, `npm run build:worker` all pass; a test commit runs the hooks (lint-staged, typecheck, commitlint) without being kept.
- `docker compose up --build`: `migrate` exits 0, `web` and `worker` healthy; `docker stats` shows the total under 2 GB during a crawl.
- In the built-in browser at `http://localhost:3000`: landing page renders, `/robots.txt` and `/sitemap.xml` answer, log in as the seeded admin, upload 2 small CSVs (e.g. `lumino.co.nz` and `adhb.health.nz`, the CLI's known baselines: 11 emails with deep defaults; `robots-disallowed`) and watch the jobs run one after another with live progress; cancel and re-queue a job; kill the worker container mid-job and see the reaper resume it; change config and see the next job use it; export a list CSV, a unique-per-category CSV and a suffix-filtered CSV and compare with the CLI's output for the same list; create a second user, sign in as them, confirm admin pages are refused; deactivate them and see the session end.
- API checks with curl: unauthenticated `/api/v1/lists` → 401 envelope; bad query → 422 with field errors; duplicate user email → 409; `limit=1000` is clamped to 100; login rate limit returns 429 after 5 failures.
- Lighthouse (Chrome DevTools in the built-in browser or `npx lighthouse`) on the landing and login pages for performance, accessibility, best practices, SEO; `npx impeccable detect src/` reports no blocking findings.
- Import: `npm run db:import-sqlite` dry run counts match the SQLite totals (78,610 site results, 856,357 emails, newest generation subset), then `--write` and spot-check 3 lists' CSV exports against the files in `results/emails/`.
