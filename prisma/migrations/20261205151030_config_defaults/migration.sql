-- AlterTable
ALTER TABLE "scraper_config" ALTER COLUMN "max_pages" SET DEFAULT 2000,
ALTER COLUMN "max_depth" SET DEFAULT 6,
ALTER COLUMN "budget_minutes" SET DEFAULT 60,
ALTER COLUMN "page_concurrency" SET DEFAULT 2,
ALTER COLUMN "host_concurrency" SET DEFAULT 2,
ALTER COLUMN "check_mx" SET DEFAULT true;
