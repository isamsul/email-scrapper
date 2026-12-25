# XB Email Scraper (web)

Upload CSV lists of websites, let the background worker crawl every site politely (robots.txt and crawl delays
respected by default) and export the business emails found, named and de-duplicated, as CSV.

Next.js 16 · React 19 · TypeScript · Prisma 7 + PostgreSQL · Auth.js v5 · Tailwind CSS v4 · Playwright.

- How it is built: [ARCHITECTURE.md](ARCHITECTURE.md) (layers, API, database, queue, security, ADRs, checklists)
- How it looks: [DESIGN.md](DESIGN.md)
- Rules for contributors and AI agents: [AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md)

## Quick start (local)

Requirements: Node 24, npm, PostgreSQL 14+.

```bash
cp .env.example .env              # set DATABASE_URL, AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install                      # dependencies, Prisma client, git hooks
npx playwright install chromium
npm run db:deploy && npm run db:seed    # tables + admin user + default configuration
npm run dev                          # web app on http://localhost:3000
npm run dev:worker                   # the scrape worker (second terminal)
```

Sign in with the admin email and password from `.env`, upload CSV files on **Upload lists** and follow the jobs
live on **Jobs**. Each file becomes one list; the website column (`website`, `url`, `domain` …) and a business name
column are found automatically, and duplicates are removed.

## Docker (production, 2 GB)

```bash
cp .env.example .env              # set POSTGRES_PASSWORD, APP_URL, AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
docker compose up -d --build      # db, migrate (one-shot), web, worker
docker compose logs -f worker
```

| Service | Memory  | Role                                       |
| ------- | ------- | ------------------------------------------ |
| db      | 384 MB  | PostgreSQL 18 (tuned for small memory)     |
| migrate | 384 MB  | `prisma migrate deploy` + seed, then exits |
| web     | 448 MB  | Next.js standalone server on port 3000     |
| worker  | 1152 MB | the scraper with Chromium                  |

The running services add up to 1984 MiB. Every container has `mem_limit` equal to `memswap_limit`, so a container
that reaches its limit is killed and restarted instead of swapping. The migrate container finishes before web and
worker start. The Settings page caps the crawl concurrency so the worker stays inside its limit; raise those caps
only together with the worker's memory.

`AUTH_SECRET` must be a real secret (`openssl rand -base64 32`); the example value is refused at start-up.
`APP_URL` must be the public `https://` URL: it switches the session cookie to `Secure` and sends HSTS.

### Nginx (TLS)

The web port is published on `127.0.0.1` only (`WEB_PORT`, default 3000); Nginx terminates TLS and proxies to it.
The app trusts the **last** `X-Forwarded-For` hop for rate limits and the audit log, which is the address Nginx
appends, so keep the `proxy_add_x_forwarded_for` line.

```nginx
server {
    listen 443 ssl http2;
    server_name scraper.example.com;
    # ssl_certificate / ssl_certificate_key ...

    client_max_body_size 25m;                 # CSV uploads (the Nginx default of 1 MB rejects them)

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location = /api/v1/events {               # live updates (server-sent events)
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_buffering off;
        proxy_read_timeout 1h;
    }
}
```

Scale crawling with `docker compose up -d --scale worker=2` only after lowering `DB_POOL_MAX` for the worker (each
worker holds up to 11 of PostgreSQL's 40 connections) and only with the memory for it.

**Worker sandbox.** Docker's default seccomp profile blocks Chromium's own sandbox, so `docker-compose.yml`
sets `SCRAPER_NO_SANDBOX=1` for the worker (the container is the boundary: non-root user, memory limit, and
Chromium is started with only `PATH`, `HOME`, `TMPDIR`, `LANG` and `TZ`, never the database URL). To keep
Chromium's sandbox, set `SCRAPER_NO_SANDBOX=0` and run the worker with a seccomp profile that allows user
namespaces.

## Without Docker (pm2)

The secondary option: the same two processes under pm2, PostgreSQL installed on the host.

```bash
cp .env.example .env                       # set DATABASE_URL, APP_URL, AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm ci
npx playwright install --with-deps chromium
npm run db:deploy && npm run db:seed       # tables, admin user, default configuration
npm run build && npm run build:worker
pm2 start ecosystem.config.cjs             # scraper-web (448 MB restart cap), scraper-worker (1150 MB restart cap)
pm2 save && pm2 startup                    # start again after a reboot
pm2 install pm2-logrotate                  # logs otherwise grow without limit
```

`pm2 start` can run from any folder (`cwd` is set in `ecosystem.config.cjs`). The web server listens on
`127.0.0.1:3000`; put Nginx in front as above. `max_memory_restart` counts only the Node process, not
Chromium's, so on a 2 GB host keep the same Settings caps and leave about 500 MB free for Chromium and
PostgreSQL.

## Importing the command-line scraper's results

```bash
npm run db:import-sqlite -- --file=legacy-cli/results/db/scraper.db --websites=legacy-cli/websites           # dry run
npm run db:import-sqlite -- --file=legacy-cli/results/db/scraper.db --websites=legacy-cli/websites --write   # import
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
  state. Actions: start, scrape new sites, re-scrape all, retry failed / rate-limited / worker-crashed, continue out-of-time or
  capped sites, rebuild output, cancel, export, delete (admin). Selected lists can be moved to another category, and the table filters by upload date.
- **Jobs**: the queue with live progress; cancel, run again. The **Worker-crashed** filter lists what still has
  crashed sites, with **Retry crashed** on each. Lists run one after another unless **Scraper
  config → Lists in parallel** is raised.
- **Emails**: every email found in one table, with search, category and list filters, "each email once", and
  only or except domain endings (`.au`, `.gov`) plus generic endings, upload date, and export status (not exported
  yet / already exported, by address). **Export** opens a dialog that starts from the table's filters, shows the row
  count and file name, lets you pick the columns, and downloads exactly those rows: one CSV, or with several
  categories a ZIP with one CSV per category.
- **Scraper config** (admin): pages, browser pages, depth, time budget, concurrency, page-cache revalidation and
  retention, MX check, and the owner's "Ignore robots.txt Disallow rules" switch (off by default; with it on,
  "Retry failed" also retries robots-disallowed sites; a 5xx robots.txt and Crawl-delay still apply). Running jobs
  keep the settings they started with.
- **Users** (admin): add users, change roles, deactivate (signs them out), reset passwords.
