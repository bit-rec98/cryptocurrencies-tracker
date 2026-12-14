# ADR-003: Follow CoinGecko's API Terms: 24-Hour Storage, Attribution, and a Demo Key

## Status

Accepted. Replaces the 90-day retention in [ADR-002](ADR-002-market-snapshot-implementation.md).

## Date and Deciders

- Date: 2026-12-14
- Deciders: Owner (Cristian)
- Revisit by: 2027-06-30, when CoinGecko changes its terms, or if CoinGecko grants written permission to store data for longer

## Context

ADR-001 and ADR-002 assumed that CoinGecko's terms allow storing snapshots for 90 days ([OQ-002](../../requirements/open-questions.md)). The [API terms](https://www.coingecko.com/en/api_terms) (version of 5 September 2025, read on 2026-12-14) do not support that assumption:

- **Storage (6.1, 6.2):** discouraged. If data is stored, it must be refreshed at least every 24 hours and kept encrypted and secure. Other copying or storing is not allowed.
- **Termination (6.1.4, 10.4):** all stored data is deleted promptly.
- **Attribution (4.1.3):** "Powered by CoinGecko", displayed prominently, in a legible font of size 10 or more.
- **Redistribution (4.1.6):** no redistributing or sublicensing of API access.

The free Demo plan allows 10,000 calls a month and 100 a minute, and needs a key and attribution. Access without a key is limited to a few calls a minute on a shared pool, and is not meant for production. This is the project's reading of the terms, not legal advice.

## Decision

- **Storage limit: 24 hours.** A constant in the code, not a setting, so a deployment cannot exceed it by configuration. Every capture first deletes the slots that are 23 hours old or older (the next purge is about an hour later), even when the capture itself is skipped or fails. The server also purges at startup. The history endpoint takes `hours` (1–24) instead of `days`, and never returns older rows.
- **Encryption:** the hosted database must encrypt data at rest, and connections use `sslmode=verify-full`.
- **Attribution:** "Powered by CoinGecko", linked, at the top of every page of the web app, and in the MCP server's instructions.
- **Key:** production uses a Demo key, sent as `x-cg-demo-api-key`. The previous header name, `x-cg-api-key`, was wrong.
- **Quota:** the server caches responses for 5 to 15 minutes. The snapshot job uses about 730 calls a month.
- **Not a data service:** the API exists for this project's own frontend and MCP server. It stays rate-limited, and the documentation does not offer it to third parties. The project is non-commercial.

## Alternatives Considered

- **Keep 90 days:** conflicts with the terms as written.
- **Ask CoinGecko for permission first:** possible later; it would delay the deployment with no certain answer.
- **Store only derived data (for example daily averages):** still derived from CoinGecko data, and the terms do not clearly allow it.
- **Remove the database:** the safest reading, but the 24-hour history fits the terms and the feature shows the job, migrations, and least-privilege access at work.
- **Another data provider:** every free plan has comparable limits; it would mean rewriting the integration.

## Consequences

- The stored history covers one day. Longer charts keep coming live from CoinGecko.
- If the backend is down and the schedule stops, nothing deletes the rows until one of them runs again. When taking the project offline, empty the tables ([deployment.md](../../operations/deployment.md#taking-it-offline)).
- Prices can be up to 5 minutes old on the server, plus one minute in the browser.
- A busy day can still exhaust the monthly quota. Users then see a "try again later" error.

## References

- [CoinGecko API terms](https://www.coingecko.com/en/api_terms), [pricing](https://www.coingecko.com/en/api/pricing)
- [ADR-001](ADR-001-postgresql-for-market-snapshots.md), [ADR-002](ADR-002-market-snapshot-implementation.md)
