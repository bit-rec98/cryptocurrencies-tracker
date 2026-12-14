# ADR-002: Implement Market Snapshots with node-postgres, SQL Migrations, and a Scheduled Trigger

## Status

Accepted. [ADR-003](ADR-003-coingecko-terms.md) replaces the 90-day retention and `SNAPSHOT_RETENTION_DAYS` with a fixed 24-hour limit.

## Date and Deciders

- Date: 2026-12-11
- Deciders: Owner (Cristian)
- Revisit by: 2027-02-28, together with ADR-001, or when the snapshot volume or the host changes

## Context

[ADR-001](ADR-001-postgresql-for-market-snapshots.md) chose PostgreSQL for hourly market snapshots and left the data-access library, the migration tool, and the job trigger open. Constraints:

- Free-tier hosting: the backend sleeps when idle and has no free cron; the database has a small storage quota and few connections.
- Two tables and a handful of queries. Amounts must be exact decimals with a currency code (coding §16.2).
- Jobs run at least once and must be idempotent, with failures visible and replayable (coding §15.1).
- The project rules ask for approval before adding major dependencies.

## Decision

- **Data access:** `pg` (node-postgres) with hand-written, parameterized SQL in one repository class (`SnapshotRepository`). No ORM.
- **Migrations:** plain SQL files in `backend/migrations/` (`0001_description.sql`), applied in order by a small runner (`src/db/migrate.ts`). Each migration runs in its own transaction, under a PostgreSQL advisory lock, and is recorded with a checksum in `schema_migration`; an edited migration stops the run. Forward-only: a fix is a new migration. Migrations run as an explicit step (`npm run migrate`) with the schema-owner credentials in `DATABASE_MIGRATION_URL`; the API connects with a runtime role that can only read and write rows.
- **Identifiers:** `bigint` identity primary keys. The tables are internal; snapshot ids are never exposed through the API, so enumeration is not a concern (coding §13.2).
- **Schema:** `snapshot_run` (one row per hour and currency, `succeeded` or `failed` with an error code) and `market_snapshot` (coin, instant, currency, price, market cap, volume, rank). Amounts are `numeric(38,18)` for price and `numeric(30,2)` for market cap and volume; the currency is an ISO 4217 code (`USD`). Rounding to the column scale happens only in the database (half away from zero).
- **Slot and idempotency:** a capture belongs to the UTC hour that contains it. The run row is unique per hour and currency, and the snapshots are stored in the same transaction that marks the run succeeded. A second or concurrent trigger in the same hour stores nothing. A failed run is recorded and is replaced by a later success in the same hour.
- **Trigger:** a GitHub Actions schedule (`.github/workflows/market-snapshot.yml`, hourly at minute 7) calls `POST /internal/jobs/market-snapshot` with a bearer token (`SNAPSHOT_JOB_TOKEN`, at least 32 characters, compared in constant time). The request also wakes a sleeping backend. A failure fails the workflow run, which GitHub reports to the owner; replay is a manual run of the workflow. This resolves [OQ-003](../../requirements/open-questions.md).
- **Scope and retention:** the top 100 coins by market cap (`SNAPSHOT_COIN_LIMIT`), in USD only. Runs older than 90 days (`SNAPSHOT_RETENTION_DAYS`) are deleted, with their snapshots, after each successful capture. At about 2,400 rows a day this stays far below a free-tier storage quota.
- **Optional feature:** without `DATABASE_URL` the API runs as before; the history endpoint answers `503 SNAPSHOTS_UNAVAILABLE` and the job endpoint does not exist.

## Alternatives Considered

- **Prisma or Drizzle:** typed queries and generated migrations, but a large dependency (Prisma adds a query engine binary) for two tables. Revisit if the schema grows.
- **Kysely or node-pg-migrate:** lighter, but still a dependency for what is about 100 lines here. Revisit if migrations need down scripts or more tooling.
- **In-process scheduler (`node-cron`):** does not run while the free-tier backend sleeps, and would run once per instance if it ever scaled out.
- **Host cron (for example Render cron jobs):** not available on the free tier.
- **UUID keys:** no benefit for internal rows that are never exposed; larger indexes.
- **Store amounts as `double precision`:** rejected by coding §16.2.

## Consequences

- One new runtime dependency (`pg`). The migration runner is project code and is covered by integration tests (empty database, re-run, edited migration, failed migration, concurrent runs).
- Integration tests run against PostgreSQL 17 in CI (a service container) and locally (`compose.yaml`).
- The trigger depends on GitHub Actions schedules: they can be delayed under load, and GitHub disables them after 60 days without repository activity. A missed hour leaves a gap in the history and needs no repair.
- Deploying needs two database roles, a token shared between the host and a GitHub secret, and the migration step before the new version starts ([docs/operations/database.md](../../operations/database.md)).

## References

- Engineering standards v2.2.0: coding §10.5, §13, §15.1, §16; operations §7; security §11.
- [ADR-001](ADR-001-postgresql-for-market-snapshots.md)
