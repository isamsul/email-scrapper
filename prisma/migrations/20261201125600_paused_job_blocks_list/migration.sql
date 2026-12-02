-- A paused job still owns its list: no second job may be queued until it is resumed or cancelled.
-- (Separate from the migration that adds PAUSED: a new enum value cannot be used in the transaction that adds it.)
DROP INDEX "scrape_jobs_one_active_per_list";
CREATE UNIQUE INDEX "scrape_jobs_one_active_per_list" ON "scrape_jobs" ("list_id") WHERE "status" IN ('QUEUED', 'RUNNING', 'PAUSED');
