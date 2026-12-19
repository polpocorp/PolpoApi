-- Whoever registers a company is its ADMIN (KAN-63). Until now they were stored
-- as USER, the default role. Only the oldest user of each company changes, and
-- only if still USER: roles set by hand stay, and running it again is harmless.
--
-- Order: publish the code first, then apply this migration. The other way
-- round, whoever registers in between stays USER.
--
-- Before applying it, run this query and save the ids. They are the users this
-- migration changes, and the only way to undo it exactly (see down.sql):
--
--   SELECT "id" FROM "User"
--   WHERE "role" = 'USER' AND "id" IN (
--     SELECT DISTINCT ON ("companyId") "id" FROM "User"
--     ORDER BY "companyId", "createdAt", "id"
--   );
UPDATE "User"
SET "role" = 'ADMIN', "updatedAt" = CURRENT_TIMESTAMP
WHERE "role" = 'USER' AND "id" IN (
  SELECT DISTINCT ON ("companyId") "id" FROM "User"
  ORDER BY "companyId", "createdAt", "id"
);
