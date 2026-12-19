-- Rollback for migration 20261219151315_founder_admin (KAN-63).
--
-- Prisma does not generate or run down migrations. This file is for manual use
-- only, against the direct (non-pooled) connection:
--
--   psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f prisma/migrations/20261219151315_founder_admin/down.sql
--
-- It changes no role by itself: a user changed by the migration looks the same
-- as one who registered later as ADMIN. Previous versions of the API work with
-- these ADMIN users.
--
-- To undo the roles too, uncomment the UPDATE and fill in the ids saved before
-- applying the migration (see the query in migration.sql).

BEGIN;

-- UPDATE "User" SET "role" = 'USER', "updatedAt" = CURRENT_TIMESTAMP
-- WHERE "role" = 'ADMIN' AND "id" IN ('<saved id>', '<saved id>');

DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261219151315_founder_admin';

COMMIT;
