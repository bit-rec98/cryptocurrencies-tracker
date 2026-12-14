# Open Questions

| ID | Question | Needed by | Owner | Status | Resolution |
|---|---|---|---|---|---|
| OQ-001 | Which free-tier hosts are used for the frontend, the backend, and PostgreSQL? | Before the first deployment | Owner | Resolved (2026-12-14) | Cloudflare Pages (frontend), Render free web service (backend), Neon (PostgreSQL 17): [ADR-004](../architecture/decisions/ADR-004-free-tier-hosting.md). |
| OQ-002 | What attribution and data-storage terms does the CoinGecko API impose on the plan in use (free or Demo key)? | Before the first deployment | Owner | Resolved (2026-12-14) | Stored data is kept for at most 24 hours, "Powered by CoinGecko" is shown on every page, and production uses a Demo key: [ADR-003](../architecture/decisions/ADR-003-coingecko-terms.md). |
| OQ-003 | What triggers the snapshot job when the free-tier backend is asleep? | Before the snapshot feature is built | Owner | Resolved (2026-12-11) | A GitHub Actions schedule calls a token-protected endpoint hourly ([ADR-002](../architecture/decisions/ADR-002-market-snapshot-implementation.md)). Free-tier hosts offer no cron, and an in-process scheduler does not run while the backend sleeps. |
| OQ-004 | Which license does the public repository use? | Before the first deployment | Owner | Resolved (2026-12-14) | MIT, copyright holder `bit-rec98` ([`LICENSE`](../../LICENSE)). It covers the code, not CoinGecko's data. |
