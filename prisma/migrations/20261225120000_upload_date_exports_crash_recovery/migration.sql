-- When each list was uploaded. Existing lists: the day they were created (later re-uploads were not recorded).
ALTER TABLE "lists" ADD COLUMN "uploaded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "lists" SET "uploaded_at" = "created_at";
CREATE INDEX "lists_uploaded_at_idx" ON "lists"("uploaded_at" DESC);

-- Crawls of a site that began and never ended (the worker died during them).
ALTER TABLE "list_sites" ADD COLUMN "crashes" INTEGER NOT NULL DEFAULT 0;

-- An attempt now means "stopped without finishing a single site"; jobs still to run get the new limit too.
ALTER TABLE "scrape_jobs" ALTER COLUMN "max_attempts" SET DEFAULT 5;
UPDATE "scrape_jobs" SET "max_attempts" = 5 WHERE "max_attempts" < 5;

-- Every address that was in a finished export download.
CREATE TABLE "exported_emails" (
    "email" TEXT NOT NULL,
    "first_exported_at" TIMESTAMPTZ(3) NOT NULL,
    "last_exported_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "exported_emails_pkey" PRIMARY KEY ("email")
);
