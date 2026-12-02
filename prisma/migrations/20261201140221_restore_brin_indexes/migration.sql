-- CreateIndex
CREATE INDEX "audit_logs_created_at_brin" ON "audit_logs" USING BRIN ("created_at");

-- CreateIndex
CREATE INDEX "pages_fetched_at_brin" ON "pages" USING BRIN ("fetched_at");
