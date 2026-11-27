-- DropIndex
DROP INDEX "audit_logs_created_at_brin";

-- DropIndex
DROP INDEX "pages_fetched_at_brin";

-- AlterTable
ALTER TABLE "scraper_config" ADD COLUMN     "ignore_robot_disallow" BOOLEAN NOT NULL DEFAULT false;
