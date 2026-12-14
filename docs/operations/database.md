# Database Operations

How the PostgreSQL database for market snapshots is set up, migrated, fed, and recovered. Decisions: [ADR-001](../architecture/decisions/ADR-001-postgresql-for-market-snapshots.md), [ADR-002](../architecture/decisions/ADR-002-market-snapshot-implementation.md), [ADR-003](../architecture/decisions/ADR-003-coingecko-terms.md).

## Data Held

| Table | Content | Personal data | Retention |
|---|---|---|---|
| `snapshot_run` | One row per hourly capture: slot, currency, status, error code | None | 24 hours |
| `market_snapshot` | Price, market cap, 24 h volume and rank per coin and hour, in USD | None | Deleted with its run |
| `schema_migration` | Applied migrations and their checksums | None | Permanent |

The 24-hour limit comes from CoinGecko's terms ([ADR-003](../architecture/decisions/ADR-003-coingecko-terms.md)); it is a constant in the code. Every capture first deletes the slots that are 23 hours old or older, even if the capture then fails, and the API does the same when it starts. Deletion is a hard delete; there is nothing to anonymize.

## Roles (Least Privilege)

Two roles, so the running API cannot change the schema (security §11, operations §7.3):

| Role | Used by | Variable | Rights |
|---|---|---|---|
| The database owner (on Neon, the role created with the project, such as `neondb_owner`) | `npm run migrate`, from the owner's computer | `DATABASE_MIGRATION_URL` | Owns the tables |
| `crypto_app` | The API | `DATABASE_URL` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` on the snapshot tables |

Create the second role once, after the first migration:

```bash
export DATABASE_MIGRATION_URL='postgresql://…?sslmode=verify-full'   # owner role, direct address
npm run build --prefix backend && npm run migrate --prefix backend
export CRYPTO_APP_PASSWORD=$(openssl rand -hex 32)
psql "${DATABASE_MIGRATION_URL}&sslrootcert=system" -f backend/scripts/create-app-role.sql
```

- Do not create `crypto_app` in Neon's console: roles created there get administrator rights (`neon_superuser`).
- `sslrootcert=system` is for `psql` only (version 16 or later). Node.js uses its own certificate list.
- The script was checked on PostgreSQL 17 with an owner that is not a superuser: `crypto_app` can capture and read snapshots, also through PgBouncer in transaction mode, and is refused `CREATE TABLE`, `DROP TABLE`, and reading `schema_migration`.
- To change the password: `ALTER ROLE crypto_app PASSWORD '…'` as the owner, then update `DATABASE_URL` on the host.

`DATABASE_URL` uses the host's pooled address (on Neon, the one with `-pooler`); migrations use the direct one, because their advisory lock needs a session. Both use `sslmode=verify-full`, and keep `DATABASE_POOL_MAX` small (default 5). Both URLs are secrets: `DATABASE_URL` is set only on the host, and `DATABASE_MIGRATION_URL` never leaves the owner's computer.

## Migrations

- Files: `backend/migrations/NNNN_description.sql`, applied in order, each in its own transaction. Never edit an applied migration; add a new one. A checksum mismatch stops `npm run migrate`.
- Deploy order: run `npm run migrate` (with `DATABASE_MIGRATION_URL`) **before** starting the new version. Migrations must stay compatible with the running version (expand, deploy, then contract; development-process §11.4).
- Concurrent runs are safe: an advisory lock serializes them.
- Locally: `docker compose up -d`, then `DATABASE_URL=postgres://crypto:crypto@127.0.0.1:5433/crypto_tracker npm run migrate:dev --prefix backend`.

## The Snapshot Job

- Trigger: `.github/workflows/market-snapshot.yml`, hourly at minute 7, calls `POST /internal/jobs/market-snapshot` with `Authorization: Bearer <SNAPSHOT_JOB_TOKEN>`.
- Enable it: set the backend's `SNAPSHOT_JOB_TOKEN` (generate with `openssl rand -hex 32`), add the same value as the repository secret `SNAPSHOT_JOB_TOKEN`, set the repository variables `SNAPSHOT_API_URL` (the backend's base URL) and `SNAPSHOT_ENABLED=true`.
- Responses: `201` captured, `200` already captured this hour, `401` wrong token, `502`/`503`/`504` CoinGecko failed (the run is recorded as `failed`).
- Failure: the workflow run fails and GitHub notifies the owner. Check the backend log line `Market snapshot failed` (with `errorCode`) or query the runs:

  ```sql
  SELECT slot_start, status, error_code, coin_count FROM snapshot_run ORDER BY slot_start DESC LIMIT 24;
  ```

- Replay: run the workflow by hand (**Actions → market-snapshot → Run workflow**). The job is idempotent per hour, so replaying is always safe. Past hours cannot be filled in; a gap needs no repair.
- Rotate the token: generate a new one, set it on the backend and as the GitHub secret, then run the workflow once to confirm. Runs in between fail with `401` and are simply missed hours.
- GitHub disables scheduled workflows after 60 days without repository activity; re-enable it in the Actions tab.

## Backups and Recovery

- Recovery objectives: RPO 24 hours, RTO 1 day. The data is not critical: it is deleted after 24 hours anyway, and losing some hours only leaves a gap.
- Backups: Neon's built-in point-in-time restore, with a 6-hour window on the free plan. There is no other copy, on purpose: a backup must not keep CoinGecko data for longer than 24 hours.
- Full loss: create an empty database, run the migrations and `create-app-role.sql`, and update `DATABASE_URL`. The next hourly capture starts the history again.
- Restore procedure: create a Neon branch from a point in time inside the window, run `npm run migrate` against it (a no-op if the schema matches), and point `DATABASE_URL` at it. Delete the branch that is no longer used, so no copy outlives the 24-hour limit.
- Restore test: once after the first deployment, then after any host change. Record the date and result below.

| Date | Restore test | Result |
|---|---|---|
| — | Not yet deployed | — |
