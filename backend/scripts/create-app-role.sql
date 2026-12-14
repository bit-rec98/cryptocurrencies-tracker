-- Creates the API's least-privilege role (docs/operations/database.md). Run it once, with psql,
-- as the database owner, AFTER the first `npm run migrate`:
--
--   export CRYPTO_APP_PASSWORD=$(openssl rand -hex 32)
--   psql "$DATABASE_MIGRATION_URL" -f backend/scripts/create-app-role.sql
--
-- The password is read from the environment, so it stays out of the shell history.
-- On Neon, create this role here and not in the console: console roles get admin rights.
\set ON_ERROR_STOP on
\getenv app_password CRYPTO_APP_PASSWORD
\if :{?app_password}
\else
  \echo 'CRYPTO_APP_PASSWORD is not set.'
  DO $$ BEGIN RAISE EXCEPTION 'CRYPTO_APP_PASSWORD is not set'; END $$;
\endif

BEGIN;

CREATE ROLE crypto_app LOGIN PASSWORD :'app_password' NOCREATEDB NOCREATEROLE;
-- Set on the role, so it also applies through a connection pooler.
ALTER ROLE crypto_app SET statement_timeout = '15s';

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO crypto_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO crypto_app;
-- Tables created by later migrations (run by this same owner role).
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO crypto_app;
-- The API never touches the migration history.
REVOKE ALL ON schema_migration FROM crypto_app;

COMMIT;

\echo 'Role crypto_app created.'
