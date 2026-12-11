# Open Questions

| ID | Question | Needed by | Owner | Status | Resolution |
|---|---|---|---|---|---|
| OQ-001 | Which free-tier hosts are used for the frontend, the backend, and PostgreSQL? | Before the first deployment | Owner | Open | Assumed: Cloudflare Pages (frontend), Render free web service (backend), Neon (PostgreSQL). Current free-tier limits must be checked; to be recorded in an ADR. |
| OQ-002 | What attribution and data-storage terms does the CoinGecko API impose on the plan in use (free or Demo key)? | Before the first deployment | Owner | Open | Assumed: attribution to CoinGecko is shown in the UI, and storing snapshots is allowed. Must be checked against CoinGecko's current terms. |
| OQ-003 | What triggers the snapshot job when the free-tier backend is asleep? | Before the snapshot feature is built | Owner | Resolved (2026-12-11) | A GitHub Actions schedule calls a token-protected endpoint hourly ([ADR-002](../architecture/decisions/ADR-002-market-snapshot-implementation.md)). Free-tier hosts offer no cron, and an in-process scheduler does not run while the backend sleeps. |
| OQ-004 | Which license does the public repository use? | Before the first deployment | Owner | Open | No license yet, which means all rights reserved. |
