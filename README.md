# XB Email Scraper (web)

Upload CSV lists of websites, let the background worker crawl every site politely (robots.txt and crawl delays
always respected) and export the business emails found, named and de-duplicated, as CSV.

Next.js 16 · React 19 · TypeScript · Prisma 7 + PostgreSQL · Auth.js v5 · Tailwind CSS v4 · Playwright.

- How it is built: [architecture.md](architecture.md) (layers, API, database, queue, security, ADRs, checklists)
- How it looks: [design.md](design.md)
- Rules for contributors and AI agents: [AGENT.md](AGENT.md), [CLAUDE.md](CLAUDE.md)

## Quick start (local)

Requirements: Node 24, pnpm (`corepack enable`), PostgreSQL 14+.

```bash
cp .env.example .env              # set DATABASE_URL, AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
pnpm install                      # dependencies, Prisma client, git hooks
pnpm exec playwright install chromium
pnpm db:deploy && pnpm db:seed    # tables + admin user + default configuration
pnpm dev                          # web app on http://localhost:3000
pnpm dev:worker                   # the scrape worker (second terminal)
```

Sign in with the admin email and password from `.env`, upload CSV files on **Upload lists** and follow the jobs
live on **Jobs**. Each file becomes one list; the website column (`website`, `url`, `domain` …) and a business name
column are found automatically, and duplicates are removed.

## Docker (production, about 2 GB)

```bash
cp .env.example .env              # set POSTGRES_PASSWORD, AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, APP_URL
docker compose up -d --build      # db, migrate (one-shot), web, worker
docker compose logs -f worker
```

| Service | Memory  | Role                                       |
| ------- | ------- | ------------------------------------------ |
| db      | 384 MB  | PostgreSQL 18 (tuned for small memory)     |
| migrate | —       | `prisma migrate deploy` + seed, then exits |
| web     | 448 MB  | Next.js standalone server on port 3000     |
| worker  | 1.15 GB | the scraper with Chromium                  |

Put a TLS-terminating reverse proxy in front and set `APP_URL=https://…` (cookies become `__Secure-`). Scale
crawling with `docker compose up -d --scale worker=2` (memory permitting): workers share the queue safely.

**Worker sandbox.** Docker's default seccomp profile blocks Chromium's own sandbox, so `docker-compose.yml`
sets `SCRAPER_NO_SANDBOX=1` for the worker (the container is the boundary: non-root user, memory limit). To keep
Chromium's sandbox, set `SCRAPER_NO_SANDBOX=0` and run the worker with a seccomp profile that allows user
namespaces.

## Without Docker (pm2)

```bash
pnpm build && pnpm build:worker
pm2 start ecosystem.config.cjs    # scraper-web (448 MB cap) and scraper-worker (1.15 GB cap)
```

## Importing the command-line scraper's results

```bash
pnpm db:import-sqlite -- --file=legacy-cli/results/db/scraper.db --websites=legacy-cli/websites           # dry run
pnpm db:import-sqlite -- --file=legacy-cli/results/db/scraper.db --websites=legacy-cli/websites --write   # import
```

The SQLite file is opened read-only. The newest results of every list are imported (emails, saved crawl
state), output rows are rebuilt with the current naming rules; the page cache is not imported. Safe to re-run.

## Scripts

| Script                                                             | What it does                                              |
| ------------------------------------------------------------------ | --------------------------------------------------------- |
| `dev`, `dev:worker`                                                | web app and worker in watch mode                          |
| `build`, `build:worker`                                            | production builds (`.next/standalone`, `dist/worker.mjs`) |
| `start`, `start:worker`                                            | run the production builds                                 |
| `typecheck`, `lint`, `lint:fix`, `format`, `format:check`, `check` | code quality (`check` = all three)                        |
| `design:detect`                                                    | Impeccable's UI anti-pattern scan of `src/`               |
| `db:migrate`, `db:deploy`, `db:seed`, `db:studio`, `db:generate`   | Prisma                                                    |
| `db:import-sqlite`                                                 | one-time import from the CLI database                     |
| `docker:up`, `docker:down`, `docker:logs`                          | Docker Compose                                            |

Commits run lint-staged (ESLint fix + Prettier on staged files) and the typecheck; commit messages follow
Conventional Commits (commitlint). There is no CI workflow by design.

## Using the app

- **Lists**: per list, the emails (name, email, website, the page it was found on) and the websites with their
  state. Actions: start, scrape new sites, re-scrape all, retry failed / rate-limited, continue out-of-time or
  capped sites, rebuild output, cancel, export, delete (admin).
- **Jobs**: the queue with live progress; cancel, run again. Lists run one after another unless **Scraper
  config → Lists in parallel** is raised.
- **Export**: one list, several lists or a whole category; "each email once"; only or except domain endings
  (`.au`, `.gov`), plus generic endings.
- **Scraper config** (admin): pages, browser pages, depth, time budget, concurrency, page-cache revalidation and
  retention, MX check, and the owner's "Ignore robots.txt Disallow rules" switch (off by default; with it on,
  "Retry failed" also retries robots-disallowed sites; a 5xx robots.txt and Crawl-delay still apply). Running jobs
  keep the settings they started with.
- **Users** (admin): add users, change roles, deactivate (signs them out), reset passwords.
