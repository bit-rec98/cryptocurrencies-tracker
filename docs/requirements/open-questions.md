# Open Questions

| ID | Question | Needed by | Owner | Status | Resolution |
|---|---|---|---|---|---|
| OQ-001 | Which free-tier hosts are used for the frontend, the backend, and PostgreSQL? | Before the first deployment | Owner | Open | Assumed: Cloudflare Pages (frontend), Render free web service (backend), Neon (PostgreSQL). Current free-tier limits must be checked; to be recorded in an ADR. |
| OQ-002 | What attribution and data-storage terms does the CoinGecko API impose on the plan in use (free or Demo key)? | Before the first deployment | Owner | Open | Assumed: attribution to CoinGecko is shown in the UI, and storing snapshots is allowed. Must be checked against CoinGecko's current terms. |
| OQ-003 | What triggers the snapshot job when the free-tier backend is asleep? | Before the snapshot feature is built | Owner | Open | Options: a GitHub Actions schedule calling a protected endpoint, or the host's own cron. To be decided in the database design. |
| OQ-004 | Which license does the public repository use? | Before the first deployment | Owner | Open | No license yet, which means all rights reserved. |
