-- Rollback for migration 20261219012329_app_role (KAN-63).
--
-- Prisma does not generate or run down migrations. This file is for manual use
-- only. It deletes no data, but the API stops working if it still connects as
-- polpo_app: point DATABASE_URL back to the owner role first.
--
-- Revert later migrations before this one: DROP ROLE fails while a policy or
-- another database on the server still refers to polpo_app. Run it with the same
-- role that applied the migration, against the direct (non-pooled) connection:
--
--   psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f prisma/migrations/20261219012329_app_role/down.sql

BEGIN;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE SELECT, INSERT, UPDATE, DELETE ON TABLES FROM polpo_app;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM polpo_app;
REVOKE USAGE ON SCHEMA public FROM polpo_app;
DROP ROLE polpo_app;

DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261219012329_app_role';

COMMIT;
