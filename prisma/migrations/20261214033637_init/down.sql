-- Rollback for migration 20261214033637_init (KAN-54).
--
-- Prisma does not generate or run down migrations. This file is for manual use
-- only and DROPS ALL DATA in these tables. Run it against the direct
-- (non-pooled) connection, then remove the migration row so Prisma forgets it:
--
--   psql "$DIRECT_URL" -f prisma/migrations/20261214033637_init/down.sql
--
-- Drop order is the reverse of creation: children first (Token -> User ->
-- Company), then the enum they use.

BEGIN;

DROP TABLE IF EXISTS "Token";
DROP TABLE IF EXISTS "User";
DROP TABLE IF EXISTS "Company";
DROP TYPE IF EXISTS "Role";

DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261214033637_init';

COMMIT;
