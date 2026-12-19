-- Products of each company (KAN-63). First table with company data: every
-- query must go through companyDb.run, which sets app.company_id.

-- CreateEnum
CREATE TYPE "ProductUnit" AS ENUM ('UNIT', 'KG', 'G', 'L', 'ML', 'M');

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "unit" "ProductUnit" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- Both indexes start with company_id, so they also serve the policy below and
-- the foreign key.
-- CreateIndex
CREATE UNIQUE INDEX "products_company_id_sku_key" ON "products"("company_id", "sku");

-- CreateIndex
CREATE UNIQUE INDEX "products_company_id_id_key" ON "products"("company_id", "id");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Explicit, so it does not depend on the default privileges of app_role.
GRANT SELECT, INSERT, UPDATE, DELETE ON "products" TO polpo_app;

-- FORCE applies the policies to the owner of the table too. On Neon the owner
-- has BYPASSRLS, so it does not stop them. An owner without BYPASSRLS (like the
-- one in the tests) sees 0 rows: a future data migration on products would
-- change nothing and give no error.
ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "products" FORCE ROW LEVEL SECURITY;

-- Without a company in the context the condition is NULL: no rows, no writes.
CREATE POLICY company_isolation ON "products" TO polpo_app
  USING ("company_id" = (SELECT nullif(current_setting('app.company_id', true), '')::uuid))
  WITH CHECK ("company_id" = (SELECT nullif(current_setting('app.company_id', true), '')::uuid));
