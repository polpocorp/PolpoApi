-- Rollback for migration 20261219153613_products (KAN-63).
--
-- DELETES ALL PRODUCTS of every company. Make a backup first (on Neon, a branch)
-- and publish a version of the API that does not use this table.
--
-- Prisma does not generate or run down migrations. This file is for manual use
-- only, against the direct (non-pooled) connection:
--
--   psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f prisma/migrations/20261219153613_products/down.sql
--
-- Dropping the table also removes its indexes, policy and polpo_app's grants.

BEGIN;

DROP TABLE "products";
DROP TYPE "ProductUnit";

DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261219153613_products';

COMMIT;
