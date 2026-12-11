# Database Operations

How the PostgreSQL database for market snapshots is set up, migrated, fed, and recovered. Decisions: [ADR-001](../architecture/decisions/ADR-001-postgresql-for-market-snapshots.md), [ADR-002](../architecture/decisions/ADR-002-market-snapshot-implementation.md).

## Data Held

| Table | Content | Personal data | Retention |
|---|---|---|---|
| `snapshot_run` | One row per hourly capture: slot, currency, status, error code | None | 90 days (`SNAPSHOT_RETENTION_DAYS`) |
| `market_snapshot` | Price, market cap, 24 h volume and rank per coin and hour, in USD | None | Deleted with its run |
| `schema_migration` | Applied migrations and their checksums | None | Permanent |

Retention runs after every successful capture. Deletion is a hard delete; there is nothing to anonymize.

## Roles (Least Privilege)

Two roles, so the running API cannot change the schema (security §11, operations §7.3):

| Role | Used by | Variable | Rights |
|---|---|---|---|
| `crypto_owner` | `npm run migrate` | `DATABASE_MIGRATION_URL` | Owns the `public` schema and the tables |
| `crypto_app` | The API | `DATABASE_URL` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` on the tables |

Run once, as an administrator, in the application database (on Neon: create both roles in the console, then run the statements in the SQL editor):

```sql
REVOKE ALL ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO crypto_owner;
GRANT USAGE ON SCHEMA public TO crypto_app;
-- Tables that crypto_owner creates later (every migration) are readable and writable by the app.
ALTER DEFAULT PRIVILEGES FOR ROLE crypto_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO crypto_app;
```

These statements were checked against PostgreSQL 17: after them, `crypto_app` can capture and read snapshots, and gets `permission denied` or `must be owner` for `CREATE TABLE` and `DROP TABLE`.

Connection strings for a hosted database include `sslmode=require`. Use the host's pooled endpoint for `DATABASE_URL`, and keep `DATABASE_POOL_MAX` small (default 5). Both URLs are secrets: set them in the host's environment, never in the repository.

## Migrations

- Files: `backend/migrations/NNNN_description.sql`, applied in order, each in its own transaction. Never edit an applied migration; add a new one. A checksum mismatch stops `npm run migrate`.
- Deploy order: run `npm run migrate` (with `DATABASE_MIGRATION_URL`) **before** starting the new version. Migrations must stay compatible with the running version (expand, deploy, then contract; development-process §11.4).
- Concurrent runs are safe: an advisory lock serializes them.
- Locally: `docker compose up -d`, then `DATABASE_URL=postgres://crypto:crypto@127.0.0.1:5433/crypto_tracker npm run migrate:dev --prefix backend`.

## The Snapshot Job

- Trigger: `.github/workflows/market-snapshot.yml`, hourly at minute 7, calls `POST /internal/jobs/market-snapshot` with `Authorization: Bearer <SNAPSHOT_JOB_TOKEN>`.
- Enable it: set the backend's `SNAPSHOT_JOB_TOKEN` (generate with `openssl rand -base64 48`), add the same value as the repository secret `SNAPSHOT_JOB_TOKEN`, set the repository variables `SNAPSHOT_API_URL` (the backend's base URL) and `SNAPSHOT_ENABLED=true`.
- Responses: `201` captured, `200` already captured this hour, `401` wrong token, `502`/`503`/`504` CoinGecko failed (the run is recorded as `failed`).
- Failure: the workflow run fails and GitHub notifies the owner. Check the backend log line `Market snapshot failed` (with `errorCode`) or query the runs:

  ```sql
  SELECT slot_start, status, error_code, coin_count FROM snapshot_run ORDER BY slot_start DESC LIMIT 24;
  ```

- Replay: run the workflow by hand (**Actions → market-snapshot → Run workflow**). The job is idempotent per hour, so replaying is always safe. Past hours cannot be filled in; a gap needs no repair.
- Rotate the token: generate a new one, set it on the backend and as the GitHub secret, then run the workflow once to confirm. Runs in between fail with `401` and are simply missed hours.
- GitHub disables scheduled workflows after 60 days without repository activity; re-enable it in the Actions tab.

## Backups and Recovery

- Recovery objectives: RPO 24 hours, RTO 1 day. The data is not critical: it is re-derivable market history, and losing some hours only leaves a gap.
- Backups: the host's built-in point-in-time restore. Its window on the free plan must be confirmed when the host is chosen ([OQ-001](../requirements/open-questions.md)), and recorded here.
- Restore procedure: restore to a new branch or database at a point in time, run `npm run migrate` against it (a no-op if the schema matches), point `DATABASE_URL` at it, and restart the API.
- Restore test: once after the first deployment, then after any host change. Record the date and result below.

| Date | Restore test | Result |
|---|---|---|
| — | Not yet deployed | — |
