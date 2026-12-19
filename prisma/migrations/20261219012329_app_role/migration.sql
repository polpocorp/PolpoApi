-- Role the API uses at runtime. It owns nothing and cannot bypass Row Level
-- Security. Created without LOGIN or password: a person sets both by hand
-- (see README). Roles belong to the whole server, so it may already exist.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'polpo_app') THEN
    CREATE ROLE polpo_app NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
  ELSIF EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname = 'polpo_app' AND (rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole)
  ) THEN
    RAISE EXCEPTION 'polpo_app already exists with elevated privileges';
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO polpo_app;

-- Named one by one to leave "_prisma_migrations" out.
GRANT SELECT, INSERT, UPDATE, DELETE ON "Company", "User", "Token" TO polpo_app;

-- Tables that the role running this migration creates from now on.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO polpo_app;
