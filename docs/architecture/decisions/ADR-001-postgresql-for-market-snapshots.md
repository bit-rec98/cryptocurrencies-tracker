# ADR-001: Use PostgreSQL to Store Market Snapshots

## Status

Accepted. Its assumptions were checked in [ADR-003](ADR-003-coingecko-terms.md) (CoinGecko allows storage for 24 hours only) and [ADR-004](ADR-004-free-tier-hosting.md) (Neon).

## Date and Deciders

- Date: 2026-12-11
- Deciders: Owner (Cristian)
- Revisit by: 2027-02-28 (the free-tier assumptions below must be confirmed when the database is implemented)

## Context

All data comes live from the CoinGecko API, and the backend keeps a short in-memory cache. This has three limits:

- The CoinGecko free tier is rate-limited, so every cache miss spends shared quota.
- The cache is lost on every restart, and free-tier hosts restart or sleep often.
- The application cannot show any history of its own; charts depend entirely on CoinGecko.

The project is a portfolio piece, so a persistence layer should power a real feature without collecting personal data. The owner considered PostgreSQL and MySQL, and two scopes: (1) periodic market snapshots, with no user data; (2) user accounts with watchlists or portfolios. The owner chose scope 1.

## Decision

- Add **PostgreSQL** as the project's database.
- A scheduled job stores **market snapshots**: for the top coins by market cap, the price, market cap, and 24-hour volume at a point in time.
- Amounts are stored as `NUMERIC` with an explicit quote-currency code, never as floating point. Timestamps are `timestamptz` in UTC (coding §16).
- The schema changes only through versioned migrations (coding §13).
- No user accounts and no personal data. Adding them later needs a new ADR and a tier reassessment.
- The ORM or migration tool and the job scheduler are chosen when the feature is designed.

## Alternatives Considered

- **MySQL:** works for this data, but fewer hosts offer it for free, and PostgreSQL's JSONB and `timestamptz` fit raw CoinGecko payloads and time series better.
- **SQLite:** simplest, but free-tier web hosts have ephemeral disks, so the data would not survive a redeploy.
- **No database:** the app keeps working as it does now, but it gains no history and stays fully dependent on upstream rate limits.
- **Scope 2 (accounts with watchlists or portfolios):** a more visible feature, but it brings authentication, authorization tests, and personal-data obligations. Deferred.

## Consequences

- Adds the `database` and `background-jobs` flags (coding §13 and §15; security §11; operations §7).
- Needs migrations, integration tests against a real PostgreSQL engine (coding §10.5), separate runtime and migration credentials where the host allows it, and backups.
- The free-tier storage limit requires a retention policy, for example keeping fine-grained snapshots for a limited time and aggregating older data.
- A sleeping free-tier backend cannot run an in-process schedule reliably, so the job may need an external trigger ([OQ-003](../../requirements/open-questions.md)).

## Assumptions to Confirm

- A free PostgreSQL host exists with enough storage and connection limits for this workload (assumed: Neon; [OQ-001](../../requirements/open-questions.md)).
- CoinGecko's terms allow storing and redisplaying snapshot data, with attribution ([OQ-002](../../requirements/open-questions.md)).

## References

- Engineering standards v2.2.0: coding §10.5, §13, §15, §16; operations §7.
