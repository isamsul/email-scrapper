-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'USER');

-- CreateEnum
CREATE TYPE "ListStatus" AS ENUM ('IDLE', 'QUEUED', 'RUNNING', 'DONE', 'FAILED');

-- CreateEnum
CREATE TYPE "SiteState" AS ENUM ('PENDING', 'DONE', 'FAILED');

-- CreateEnum
CREATE TYPE "JobKind" AS ENUM ('SCRAPE', 'NEW_ONLY', 'RETRY_FAILED', 'RETRY_RATE_LIMITED', 'RETRY_BUDGET', 'RETRY_CAPPED', 'REBUILD');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "session_version" INTEGER NOT NULL DEFAULT 1,
    "last_login_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lists" (
    "id" SERIAL NOT NULL,
    "category_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "source_file" TEXT NOT NULL,
    "site_count" INTEGER NOT NULL DEFAULT 0,
    "email_count" INTEGER NOT NULL DEFAULT 0,
    "status" "ListStatus" NOT NULL DEFAULT 'IDLE',
    "summary" JSONB,
    "created_by" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "list_sites" (
    "id" SERIAL NOT NULL,
    "list_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "site_key" TEXT NOT NULL,
    "input_name" TEXT,
    "state" "SiteState" NOT NULL DEFAULT 'PENDING',
    "job_id" INTEGER,
    "final_url" TEXT,
    "business" TEXT,
    "pages" INTEGER NOT NULL DEFAULT 0,
    "reused" INTEGER,
    "used_browser" BOOLEAN NOT NULL DEFAULT false,
    "rate_limited" INTEGER,
    "budget_queued" INTEGER,
    "cap_queued" INTEGER,
    "error" TEXT,
    "error_detail" TEXT,
    "email_count" INTEGER NOT NULL DEFAULT 0,
    "emails" JSONB,
    "resume" BYTEA,
    "scraped_at" TIMESTAMPTZ(3),

    CONSTRAINT "list_sites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "list_emails" (
    "list_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "website" TEXT NOT NULL,
    "link" TEXT NOT NULL,

    CONSTRAINT "list_emails_pkey" PRIMARY KEY ("list_id","position")
);

-- CreateTable
CREATE TABLE "scrape_jobs" (
    "id" SERIAL NOT NULL,
    "list_id" INTEGER NOT NULL,
    "kind" "JobKind" NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'QUEUED',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "run_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 3,
    "locked_by" TEXT,
    "heartbeat_at" TIMESTAMPTZ(3),
    "started_at" TIMESTAMPTZ(3),
    "finished_at" TIMESTAMPTZ(3),
    "options" JSONB,
    "sites_total" INTEGER NOT NULL DEFAULT 0,
    "sites_done" INTEGER NOT NULL DEFAULT 0,
    "emails_found" INTEGER NOT NULL DEFAULT 0,
    "summary" JSONB,
    "error" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scrape_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pages" (
    "key" BYTEA NOT NULL,
    "mode" SMALLINT NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT,
    "etag" TEXT,
    "last_modified" TEXT,
    "emails" JSONB,
    "links" BYTEA,
    "gone" BOOLEAN NOT NULL DEFAULT false,
    "fetched_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "pages_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "scraper_config" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "quick" BOOLEAN NOT NULL DEFAULT false,
    "max_pages" INTEGER NOT NULL DEFAULT 0,
    "browser_pages" INTEGER NOT NULL DEFAULT 60,
    "max_depth" INTEGER NOT NULL DEFAULT 0,
    "budget_minutes" INTEGER NOT NULL DEFAULT 20,
    "concurrency" INTEGER NOT NULL DEFAULT 6,
    "page_concurrency" INTEGER NOT NULL DEFAULT 3,
    "host_concurrency" INTEGER NOT NULL DEFAULT 3,
    "browser_pool" INTEGER NOT NULL DEFAULT 2,
    "parallel_lists" INTEGER NOT NULL DEFAULT 1,
    "revalidate_days" INTEGER NOT NULL DEFAULT 30,
    "page_ttl_days" INTEGER NOT NULL DEFAULT 90,
    "check_mx" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_by" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "scraper_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "actor_id" TEXT,
    "action" TEXT NOT NULL,
    "target" TEXT,
    "meta" JSONB,
    "ip" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "categories_name_key" ON "categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE INDEX "lists_status_idx" ON "lists"("status");

-- CreateIndex
CREATE INDEX "lists_created_at_idx" ON "lists"("created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "lists_category_id_name_key" ON "lists"("category_id", "name");

-- CreateIndex
CREATE INDEX "list_sites_list_id_state_idx" ON "list_sites"("list_id", "state");

-- CreateIndex
CREATE INDEX "list_sites_list_id_position_idx" ON "list_sites"("list_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "list_sites_list_id_site_key_key" ON "list_sites"("list_id", "site_key");

-- CreateIndex
CREATE INDEX "scrape_jobs_list_id_created_at_idx" ON "scrape_jobs"("list_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "scrape_jobs_status_heartbeat_at_idx" ON "scrape_jobs"("status", "heartbeat_at");

-- CreateIndex
CREATE INDEX "scrape_jobs_created_at_idx" ON "scrape_jobs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");

-- AddForeignKey
ALTER TABLE "lists" ADD CONSTRAINT "lists_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lists" ADD CONSTRAINT "lists_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "list_sites" ADD CONSTRAINT "list_sites_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "list_emails" ADD CONSTRAINT "list_emails_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scrape_jobs" ADD CONSTRAINT "scrape_jobs_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---- Hand-written: what Prisma's schema language cannot express -------------------------------------------

-- The queue's claim query only ever reads QUEUED rows, in this order: a small partial index serves it.
CREATE INDEX "scrape_jobs_claim_idx" ON "scrape_jobs" ("priority" DESC, "run_at", "created_at") WHERE "status" = 'QUEUED';

-- One active job per list: two workers can never scrape one list at once.
CREATE UNIQUE INDEX "scrape_jobs_one_active_per_list" ON "scrape_jobs" ("list_id") WHERE "status" IN ('QUEUED', 'RUNNING');

-- Page-cache age purges scan by fetch time; rows are appended roughly in time order, so BRIN is tiny and enough.
CREATE INDEX "pages_fetched_at_brin" ON "pages" USING BRIN ("fetched_at");
CREATE INDEX "audit_logs_created_at_brin" ON "audit_logs" USING BRIN ("created_at");

-- Failed sites per list, for retry planning and the list page's failure breakdown.
CREATE INDEX "list_sites_failed_idx" ON "list_sites" ("list_id", "error") WHERE "error" IS NOT NULL;

-- Page keys are fixed-size digests.
ALTER TABLE "pages" ADD CONSTRAINT "pages_key_len" CHECK (octet_length("key") = 16);

-- The configuration is a singleton.
ALTER TABLE "scraper_config" ADD CONSTRAINT "scraper_config_singleton" CHECK ("id" = 1);

-- Big binary/JSON columns compress with lz4 (faster than pglz, PostgreSQL 14+).
ALTER TABLE "pages" ALTER COLUMN "links" SET COMPRESSION lz4;
ALTER TABLE "pages" ALTER COLUMN "emails" SET COMPRESSION lz4;
ALTER TABLE "list_sites" ALTER COLUMN "emails" SET COMPRESSION lz4;
ALTER TABLE "list_sites" ALTER COLUMN "resume" SET COMPRESSION lz4;
