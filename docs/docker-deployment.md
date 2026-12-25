# Docker deployment guide

How to deploy XB Email Scraper on a Linux server with Docker Compose. Written for DevOps engineers and for the
client's own IT team. Follow the sections in order; each ends with a check that tells you it worked.

- [1. What gets deployed](#1-what-gets-deployed)
- [2. Server requirements](#2-server-requirements)
- [3. Install Docker](#3-install-docker)
- [4. Get the code](#4-get-the-code)
- [5. Configure `.env`](#5-configure-env)
- [6. Build and start](#6-build-and-start)
- [7. Put Nginx and HTTPS in front](#7-put-nginx-and-https-in-front)
- [8. First sign-in](#8-first-sign-in)
- [9. Day-to-day operations](#9-day-to-day-operations)
- [10. Backups and restore](#10-backups-and-restore)
- [11. Updating to a new version](#11-updating-to-a-new-version)
- [12. Scaling and memory tuning](#12-scaling-and-memory-tuning)
- [13. Troubleshooting](#13-troubleshooting)
- [14. Production checklist](#14-production-checklist)

## 1. What gets deployed

One `docker compose up` starts four containers from one `Dockerfile` (project name `email-scraper`):

| Service   | Image / target                | Role                                                                     | Memory limit |
| --------- | ----------------------------- | ------------------------------------------------------------------------ | ------------ |
| `db`      | `postgres:18-alpine`          | PostgreSQL. Data lives in the `pgdata` volume.                           | 384 MB       |
| `migrate` | `Dockerfile` target `migrate` | One-shot: applies database migrations, seeds the admin user, then exits. | 384 MB       |
| `web`     | `Dockerfile` target `web`     | Next.js server (UI and `/api/v1`) on container port 3000.                | 448 MB       |
| `worker`  | `Dockerfile` target `worker`  | Background scraper (Node + Chromium). Picks up jobs from PostgreSQL.     | 1152 MB      |

Start order is enforced: `db` (healthy) → `migrate` (completed successfully) → `web` and `worker`.

The running services add up to 1984 MiB, which is why a **2 GB server** is the sizing target. There is no Redis or
other queue: the job queue is PostgreSQL. All state is in the one `pgdata` volume.

```text
Internet ──443──▶ Nginx (TLS) ──▶ 127.0.0.1:3000 ──▶ web ──▶ db ◀── worker
                  (on the host)                       (Docker network)
```

## 2. Server requirements

| Item     | Minimum                                      | Notes                                                                                        |
| -------- | -------------------------------------------- | -------------------------------------------------------------------------------------------- |
| OS       | 64-bit Linux (Ubuntu 22.04/24.04, Debian 12) | Any distro that runs Docker Engine works.                                                    |
| RAM      | 2 GB (4 GB recommended while building)       | The image build is heavier than running the app; see [Troubleshooting](#13-troubleshooting). |
| CPU      | 2 vCPU                                       | Crawling is I/O bound, but Chromium benefits from a second core.                             |
| Disk     | 20 GB free                                   | Images (~2 GB, includes Chromium), database, logs, backups.                                  |
| Software | Docker Engine 24+ and the Compose v2 plugin  | `docker compose version` must work (not the old `docker-compose`).                           |
| Network  | Inbound 80/443; outbound HTTP/HTTPS          | The worker crawls the public internet and does DNS/MX lookups.                               |
| Domain   | A DNS name pointing at the server            | Needed for HTTPS, e.g. `scraper.example.com`.                                                |

## 3. Install Docker

Use Docker's official instructions for your distribution: <https://docs.docker.com/engine/install/>. Then:

```bash
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"     # log out and back in so the group applies
docker --version
docker compose version
```

Check: both version commands print a version, and `docker run --rm hello-world` succeeds.

## 4. Get the code

```bash
git clone <repository-url> xb-email-scrapper
cd xb-email-scrapper
```

If you received a release archive instead, extract it and `cd` into the folder that contains `docker-compose.yml`.
Every command below runs from that folder.

## 5. Configure `.env`

```bash
cp .env.example .env
chmod 600 .env          # it holds secrets; never commit it (it is git-ignored and excluded from the image)
```

Generate the secrets:

```bash
openssl rand -base64 32    # AUTH_SECRET
openssl rand -hex 24       # POSTGRES_PASSWORD (hex only: see the warning below)
```

Edit `.env` and set the **required** values. Compose refuses to start if one is missing.

| Variable            | Required | Example                       | Meaning                                                                                          |
| ------------------- | -------- | ----------------------------- | ------------------------------------------------------------------------------------------------ |
| `APP_URL`           | yes      | `https://scraper.example.com` | The public URL users open. Use `https://` in production (turns on Secure cookies and HSTS).      |
| `AUTH_SECRET`       | yes      | output of `openssl rand ...`  | Session signing secret, at least 32 characters. The example placeholder is rejected at start-up. |
| `POSTGRES_PASSWORD` | yes      | output of `openssl rand ...`  | Password of the database user. Set it once; see the warning below.                               |
| `ADMIN_EMAIL`       | yes      | `admin@example.com`           | Email of the first administrator, created by the seed.                                           |
| `ADMIN_PASSWORD`    | yes      | (your choice)                 | At least 6 characters with an uppercase letter, a lowercase letter and a digit.                  |

Optional values you may want to change (all have defaults):

| Variable                                                               | Default                                         | Meaning                                                  |
| ---------------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------- |
| `ADMIN_NAME`                                                           | `Administrator`                                 | Display name of the first administrator.                 |
| `POSTGRES_USER`, `POSTGRES_DB`                                         | `scraper`, `email_scraper`                      | Database user and name.                                  |
| `WEB_BIND`, `WEB_PORT`                                                 | `127.0.0.1`, `3000`                             | Host address and port the web container is published on. |
| `SESSION_MAX_AGE_HOURS`                                                | `8`                                             | How long a sign-in lasts.                                |
| `LOG_LEVEL`                                                            | `info`                                          | `debug`, `info`, `warn`, `error`.                        |
| `DB_MEM_LIMIT`, `WEB_MEM_LIMIT`, `WORKER_MEM_LIMIT`, `WORKER_SHM_SIZE` | see [section 12](#12-scaling-and-memory-tuning) | Hard memory limits.                                      |

**Warnings**

- **`POSTGRES_PASSWORD` goes into a connection URL.** Use only letters and digits (`openssl rand -hex 24` is safe).
  Characters such as `@ : / ? # %` break the URL and the app cannot connect.
- **`POSTGRES_PASSWORD` is only applied when the database volume is first created.** Changing it in `.env`
  later does not change the password inside an existing database; the app then fails to log in. To rotate it,
  run `ALTER USER` inside PostgreSQL first, then update `.env`.
- **Do not use `DATABASE_URL`** for Docker. The compose file builds it from the `POSTGRES_*` values.
- **Do not set `SCRAPER_ALLOW_PRIVATE=1`.** It disables the protection that stops the scraper from reaching
  internal network addresses.

### Recommended production `.env`

This is a complete, recommended `.env` for a 2 GB server behind Nginx. Values in `<angle brackets>` are yours to
fill in; everything else can be used exactly as written (these are also the defaults, written out so nothing is
hidden). Never copy example secrets from any document: generate your own.

```dotenv
# ---- App -----------------------------------------------------------------------------------------
APP_URL=https://<your-domain>                # the public https URL, no trailing slash
LOG_LEVEL=info
APP_VERSION=1.0.0                            # shown by /api/health; set it to your release number

# ---- Auth ----------------------------------------------------------------------------------------
AUTH_SECRET=<output of: openssl rand -base64 32>
AUTH_TRUST_HOST=true                         # required behind Nginx
SESSION_MAX_AGE_HOURS=8

# ---- First administrator (created by the seed on first start) ------------------------------------
ADMIN_EMAIL=<admin email>
ADMIN_PASSWORD=<6+ characters, upper + lower case + digit>
ADMIN_NAME=Administrator
SEED_RESET_ADMIN_PASSWORD=0                  # keep 0; set 1 only for a password reset (section 9)

# ---- Database (the compose file builds DATABASE_URL from these) ----------------------------------
POSTGRES_USER=scraper
POSTGRES_PASSWORD=<output of: openssl rand -hex 24>
POSTGRES_DB=email_scraper

# ---- Network -------------------------------------------------------------------------------------
WEB_BIND=127.0.0.1                           # keep: only Nginx on the same server reaches the app
WEB_PORT=3000

# ---- Memory limits (hard, no swap; total 1984 MiB for a 2 GB server) -----------------------------
DB_MEM_LIMIT=384m
MIGRATE_MEM_LIMIT=384m
WEB_MEM_LIMIT=448m
WORKER_MEM_LIMIT=1152m
WORKER_SHM_SIZE=256m                         # Chromium needs more than Docker's default 64 MB

# ---- Database connections (PostgreSQL max_connections is 40) -------------------------------------
WEB_DB_POOL_MAX=8
WORKER_DB_POOL_MAX=10

# ---- Worker --------------------------------------------------------------------------------------
SCRAPER_NO_SANDBOX=1                         # the container is the boundary (see section 12)
UV_THREADPOOL_SIZE=16
```

Notes:

- `AUTH_URL` and `NEXTAUTH_URL` are left out on purpose: they default to `APP_URL`. Set them only if the
  address users see differs from `APP_URL`.
- Leave out `DATABASE_URL`, `PORT`, `NODE_ENV`, `SCRAPER_ALLOW_PRIVATE` and the other "advanced" lines of
  `.env.example`. Docker sets what it needs, and `SCRAPER_ALLOW_PRIVATE` must never be set in production.
- On a **larger server** change only the memory block (see [section 12](#12-scaling-and-memory-tuning)). For a
  **temporary test without a domain** see the note at the end of [section 7](#7-put-nginx-and-https-in-front).

Check: `docker compose config --quiet` prints nothing. An error such as `set POSTGRES_PASSWORD` names the missing
variable.

## 6. Build and start

```bash
docker compose up -d --build
```

The first build downloads the base images, installs dependencies, compiles the app and downloads Chromium. Expect
5–15 minutes depending on the server. Later builds reuse the cache and are faster.

Watch the start-up:

```bash
docker compose ps
docker compose logs migrate        # should end with "admin user ready: <ADMIN_EMAIL>"
docker compose logs -f worker      # Ctrl+C to stop following
```

Expected result of `docker compose ps`:

| Service   | Expected state                                                  |
| --------- | --------------------------------------------------------------- |
| `db`      | `running (healthy)`                                             |
| `migrate` | not listed, or `exited (0)` (it is a one-shot, this is correct) |
| `web`     | `running (healthy)` (the first check can take about 30 s)       |
| `worker`  | `running`                                                       |

Check the health endpoint from the server:

```bash
curl -s http://127.0.0.1:3000/api/health
```

```json
{
  "status": "ok",
  "db": { "ok": true, "latencyMs": 3 },
  "workers": 1,
  "queue": { "queued": 0, "running": 0 },
  "uptimeSec": 42,
  "version": "1.0.0"
}
```

`"status":"degraded"` with `"workers":0` means the web app is fine but no worker is connected yet. Wait a few
seconds, then check `docker compose logs worker`. `503` or `"status":"down"` means the database is unreachable.

At this point the app answers on `127.0.0.1:3000` only. Continue with the next section to publish it over HTTPS.

## 7. Put Nginx and HTTPS in front

The web port is bound to `127.0.0.1` on purpose: the app must be reached through a reverse proxy that terminates
TLS. Install Nginx and Certbot on the host (not in Docker):

```bash
sudo apt update && sudo apt install -y nginx certbot python3-certbot-nginx
```

Create `/etc/nginx/sites-available/scraper.conf` (replace `scraper.example.com`):

```nginx
server {
    listen 80;
    server_name scraper.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name scraper.example.com;
    # ssl_certificate and ssl_certificate_key are added by Certbot (next step)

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

Why these lines matter:

- `X-Forwarded-For $proxy_add_x_forwarded_for` is required. The app uses the **last** forwarded address for rate
  limiting and the audit log, which is the one Nginx appends. Do not remove it or replace it with a fixed value.
- `client_max_body_size 25m` matches the application's upload limit.
- The `/api/v1/events` block turns off buffering. Without it the live job progress does not update.

Get a certificate and enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/scraper.conf /etc/nginx/sites-enabled/
sudo certbot --nginx -d scraper.example.com     # needs the DNS record to point at this server already
sudo nginx -t && sudo systemctl reload nginx
```

Certbot installs a renewal timer. Verify it with `sudo certbot renew --dry-run`.

Firewall: allow only SSH, HTTP and HTTPS.

```bash
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```

Check: `https://scraper.example.com/api/health` returns the JSON from the previous section, and the sign-in page
opens over HTTPS with a valid certificate.

> **Temporary test without a domain.** To try the app over plain HTTP, set `APP_URL=http://<server-ip>:3000` and
> `WEB_BIND=0.0.0.0` in `.env`, then run `docker compose up -d`. The session cookie is not `Secure` in this mode.
> Docker publishes ports around `ufw`, so anyone who can reach the server can open the app. Switch back to
> `WEB_BIND=127.0.0.1` and an `https://` `APP_URL` for real use.

## 8. First sign-in

1. Open `APP_URL` in a browser.
2. Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`.
3. Create further users from the Users page and change the scraper limits on **Scraper config**.
4. Smoke test: upload a small CSV on **Upload lists**, start it and watch the job on **Jobs**. The **System health**
   page (`/dashboard/health`) shows the connected workers.

The admin account is created only if it does not exist. Changing `ADMIN_PASSWORD` in `.env` later does **not**
change an existing account's password (see [Reset the admin password](#reset-the-admin-password)). Change the
password in the app after the first sign-in, and keep `.env` private: `ADMIN_PASSWORD` must stay set because the
compose file requires it on every start.

## 9. Day-to-day operations

Run all commands from the project folder.

| Task                         | Command                                                                  |
| ---------------------------- | ------------------------------------------------------------------------ |
| Status                       | `docker compose ps`                                                      |
| Follow logs (all services)   | `docker compose logs -f --tail=100`                                      |
| Logs of one service          | `docker compose logs -f worker` (or `web`, `db`, `migrate`)              |
| Restart one service          | `docker compose restart worker`                                          |
| Stop everything (keeps data) | `docker compose down`                                                    |
| Start again                  | `docker compose up -d`                                                   |
| Resource usage               | `docker stats`                                                           |
| Shell in the database        | `docker compose exec db sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"'` |

`npm run docker:up`, `docker:down` and `docker:logs` are shortcuts for the up, down and logs commands if Node is
installed; they are not needed on a server.

All services restart automatically after a crash or a reboot (`restart: unless-stopped`; make sure the Docker
service is enabled, as in [section 3](#3-install-docker)). Container logs rotate at 20 MB × 5 files per service, so
they do not fill the disk.

Stopping the worker is safe: it has a 60 s grace period to finish what it is doing, and unfinished work is
picked up again after the restart.

> **Never run `docker compose down -v`.** The `-v` flag deletes the `pgdata` volume, which is the entire database.

### Reset the admin password

If the administrator is locked out, set the reset flag, run the seed, and set the flag back:

```bash
# 1. in .env: SEED_RESET_ADMIN_PASSWORD=1 and a new ADMIN_PASSWORD
docker compose run --rm migrate
# 2. in .env: SEED_RESET_ADMIN_PASSWORD=0
```

This restores the admin role, re-activates the account and signs out its existing sessions.

## 10. Backups and restore

The database holds everything (users, lists, found emails, settings, job history). Back it up regularly.

**Backup** (a compressed SQL dump):

```bash
mkdir -p ~/backups
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' \
  | gzip > ~/backups/email_scraper_$(date +%F_%H%M).sql.gz
```

Run it nightly from cron, keep several days, and copy the files off the server. Example crontab line (`crontab -e`,
adjust the folder path):

```cron
15 2 * * * cd /opt/xb-email-scrapper && docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' | gzip > /var/backups/email_scraper_$(date +\%F).sql.gz
```

**Restore** (replaces the current data):

```bash
docker compose stop web worker
gunzip -c ~/backups/email_scraper_2026-12-02_0215.sql.gz \
  | docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
docker compose start web worker
```

Test a restore on a spare machine at least once; an untested backup is not a backup.

## 11. Updating to a new version

```bash
cd xb-email-scrapper
# 1. back up first (section 10)
git pull                              # or extract the new release over the folder
docker compose stop worker            # running jobs go back to the queue; also frees memory for the build
docker compose up -d --build
docker compose logs migrate           # confirm migrations applied without errors
docker compose logs --tail=50 worker  # look for "worker started"
curl -s http://127.0.0.1:3000/api/health
```

What happens: the images are rebuilt, `migrate` applies any new database migrations and runs the idempotent seed,
then `web` and `worker` start from the new images. A running job is not lost: the stopping worker puts it back in the
queue, the new worker takes it up, and sites already stored are not crawled again (only those in progress at the
stop). A paused job stays paused; a failed one can be run again from the Jobs page and continues where it stopped. There is a short outage of the web UI (seconds) while `web` is recreated.

If you change only `.env` (no code change), apply it with `docker compose up -d`. If you need the seed or
migrations to run again without a rebuild, use `docker compose run --rm migrate`.

Free disk space occasionally by removing old images and build cache:

```bash
docker image prune -f
docker builder prune -f
```

**Rollback.** Migrations only go forward. To go back to an older version, check out the older code or release, then
restore the database backup you took before the update (section 10), then run `docker compose up -d --build`.
Rolling the code back without the matching database may fail if the update changed the schema.

## 12. Scaling and memory tuning

The defaults are tuned for a 2 GB server. On a larger server, raise the limits in `.env` and keep these rules:

- Memory limits are **hard** (no swap). A container that reaches its limit is killed and restarted.
- `WORKER_MEM_LIMIT` is the one to raise for more crawling. Also raise the crawl limits on the app's **Scraper config**
  page; the page caps them to what fits the worker. Raise them only together with the worker's memory.
- The Node heap limits are set in the `Dockerfile` (`--max-old-space-size`: web 320 MB, worker 512 MB). If you
  raise `WEB_MEM_LIMIT` or `WORKER_MEM_LIMIT` substantially, change them in the matching `CMD` line too and
  rebuild.
- PostgreSQL is configured with `max_connections=40`. The web uses up to `WEB_DB_POOL_MAX` (8) and each worker up
  to `WORKER_DB_POOL_MAX` (10) connections, plus one for listening. Keep the sum of all processes under 40.

Run more than one worker only if the server has the memory for it:

```bash
# in .env first: WORKER_DB_POOL_MAX=5  (each worker then uses up to ~6 of the 40 connections)
docker compose up -d --scale worker=2
```

Workers cooperate safely (the queue uses `SKIP LOCKED`). Do not run more than one `web` container: the login rate
limiter is in memory and would not be shared.

**Worker sandbox.** Docker's default seccomp profile blocks Chromium's own sandbox, so the worker runs with
`SCRAPER_NO_SANDBOX=1`. The container is the security boundary: non-root user, hard memory limit, and Chromium is
started without the database credentials. To keep Chromium's sandbox instead, set `SCRAPER_NO_SANDBOX=0` and run
the worker with a seccomp profile that allows user namespaces.

## 13. Troubleshooting

| Symptom                                                                  | Likely cause and fix                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `set POSTGRES_PASSWORD` (or another `set ...`) when running compose      | A required variable is empty or missing in `.env`. Fill it in ([section 5](#5-configure-env)).                                                                                                                                        |
| `web` exits immediately; log says `AUTH_SECRET: still the example value` | Replace the placeholder with `openssl rand -base64 32`.                                                                                                                                                                               |
| `migrate` fails with `password authentication failed`                    | `POSTGRES_PASSWORD` in `.env` differs from the one the volume was created with, or it contains URL-special characters. See the warnings in section 5. For a brand-new install with no data, `docker compose down -v` and start again. |
| `migrate` fails on the admin seed                                        | `ADMIN_EMAIL` is not a valid email, or `ADMIN_PASSWORD` is under 6 characters or lacks an uppercase letter, lowercase letter or digit.                                                                                                |
| Sign-in loops back to the login page                                     | `APP_URL` does not match the address in the browser (scheme, host, port), or Nginx does not send `X-Forwarded-Proto`.                                                                                                                 |
| CSV upload fails with `413`                                              | Nginx `client_max_body_size` is missing or below 25 MB.                                                                                                                                                                               |
| Job progress does not update live                                        | The `/api/v1/events` Nginx block is missing, or proxy buffering is on.                                                                                                                                                                |
| Jobs stay `Queued`; health shows `"workers":0`                           | The worker is down or restarting: `docker compose ps` and `docker compose logs worker`.                                                                                                                                               |
| `worker` keeps restarting, `docker inspect` shows `OOMKilled`            | Crawl settings exceed the memory. Lower the concurrency on the Scraper config page or raise `WORKER_MEM_LIMIT`. `journalctl -k \| grep -i oom` on the server shows what the kernel killed.                                            |
| Worker log says `memory is high` or `memory is nearly used up`           | The memory guard at work: it slows down or restarts cleanly, and jobs continue. If it happens all the time, lower the concurrency or raise `WORKER_MEM_LIMIT`.                                                                        |
| A site has the error `worker-crashed`                                    | The worker stopped three times while crawling it, so the job gave it up and finished the list. "Retry worker-crashed" on the list (or for selected lists) tries only these again.                                                     |
| Chromium crashes with shared-memory errors                               | `WORKER_SHM_SIZE` is too small. Keep it at `256m` or more.                                                                                                                                                                            |
| `docker compose up --build` is killed or the server freezes              | Out of memory while building. Add temporary swap (e.g. 2 GB), or stop other services during the build, then retry.                                                                                                                    |
| `502 Bad Gateway` from Nginx                                             | `web` is not running or not healthy. `docker compose ps`, `docker compose logs web`; check `WEB_PORT` matches `proxy_pass`.                                                                                                           |
| Port 3000 already in use                                                 | Set another `WEB_PORT` in `.env` and update `proxy_pass` to match.                                                                                                                                                                    |
| Disk is filling up                                                       | Old images and build cache (`docker image prune -f`, `docker builder prune -f`) and old backup files.                                                                                                                                 |

Useful diagnostics:

```bash
docker compose ps -a                                   # includes the exited migrate container
docker compose logs --tail=200 web worker migrate
docker inspect --format '{{.State.OOMKilled}} {{.State.ExitCode}}' email-scraper-worker-1
docker compose exec db pg_isready
```

## 14. Production checklist

- [ ] DNS record points to the server; `APP_URL` is the final `https://` address.
- [ ] `AUTH_SECRET` and `POSTGRES_PASSWORD` are random, unique, and not in git; `.env` has mode `600`.
- [ ] `WEB_BIND=127.0.0.1`; only ports 22, 80 and 443 are open on the firewall.
- [ ] Nginx has TLS, `client_max_body_size 25m`, the `X-Forwarded-*` headers and the `/api/v1/events` block.
- [ ] `docker compose ps` shows `db` and `web` healthy, `worker` running; `/api/health` returns `"status":"ok"`.
- [ ] The first sign-in works and a test CSV is scraped end to end.
- [ ] The Docker service starts on boot; the server reboots cleanly with all containers coming back.
- [ ] Nightly database backups run, are copied off the server, and a restore has been tested.
- [ ] Certificate renewal works (`sudo certbot renew --dry-run`).
- [ ] Someone is named to apply updates ([section 11](#11-updating-to-a-new-version)).

For how the system is built, see [ARCHITECTURE.md](../ARCHITECTURE.md); for the non-Docker (pm2) setup, see the
README.
