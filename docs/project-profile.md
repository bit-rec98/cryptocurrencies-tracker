# Project Profile

Explanation of each field: `project-profiles.md` in the engineering standards.

## 1. Identity

| Field | Value |
|---|---|
| Project name | Crypto Tracker (`cryptocurrencies-tracker`) |
| Owner / decision maker | Cristian ([@bit-rec98](https://github.com/bit-rec98)) |
| Project type | Web app (Angular SPA) + HTTP API, plus a local MCP server |
| Lifecycle stage | Active development (preparing the first public deployment as a portfolio project) |
| Standards version | `v2.2.0` of the engineering standards (<https://github.com/bit-rec98/engineering-standards>) |

## 2. Classification

| Field | Value |
|---|---|
| **Tier** | T2 |
| Rule that produced the tier | It will be public-facing on the internet, so it is at least T2. No T3 trigger applies: no payments, accounts, personal data, or third-party credentials. |

### Capability flags

- [ ] `auth`
- [x] `database`: PostgreSQL stores market snapshots ([ADR-001](architecture/decisions/ADR-001-postgresql-for-market-snapshots.md), [ADR-002](architecture/decisions/ADR-002-market-snapshot-implementation.md); operations in [`operations/database.md`](operations/database.md)).
- [x] `ui-frontend`
- [ ] `public-api`: the API is reachable on the internet, but its only consumers are this project's frontend and MCP server.
- [ ] `multi-tenant`
- [ ] `personal-data`
- [x] `money`: prices and market caps are amounts in a quoted currency (display only; no money moves).
- [ ] `payments`
- [x] `outbound-integrations`: CoinGecko REST API.
- [ ] `third-party-oauth`
- [ ] `inbound-webhooks`
- [x] `background-jobs`: an hourly job, triggered by a GitHub Actions schedule, collects market snapshots ([ADR-002](architecture/decisions/ADR-002-market-snapshot-implementation.md)).
- [ ] `file-uploads`
- [ ] `containers`
- [x] `deployed`: planned; the configuration is ready. Cloudflare Pages, Render, and Neon free tiers ([ADR-004](architecture/decisions/ADR-004-free-tier-hosting.md); operations in [`operations/deployment.md`](operations/deployment.md)).
- [ ] `ai-llm`: the MCP server exposes read-only tools to an LLM client, but the product itself does not call a model.
- [ ] `regulated`

### Overlays

None.

## 3. Working Agreements

| Topic | Choice |
|---|---|
| Branching model | Default (`main` + `development`) |
| Merge rules | Squash into `development`; merge commit `development` into `main`. Enforced by GitHub rulesets `protect-development` (squash or merge) and `protect-main` (merge only); the repository allows only squash merges except during a release merge. |
| Branch protection | GitHub rulesets on `main` and `development`: pull request required (0 approvals; solo maintainer), required checks `backend`, `frontend`, `mcp-server`, `secrets-scan`; no force push; no deletion; no bypass actors. Plus a local pre-push hook (`.githooks/pre-push`). |
| Environments | Local / CI / Production (free tier). No pre-production; see §4. |
| Deployment approval | The owner approves every production deploy. |
| Languages | Code and technical docs: English. User-facing text: English (`en-US`). |
| Runtime versions | Node.js 24 LTS (`.nvmrc`); TypeScript 5.9 |
| Documents kept outside the repository | Standards audit of 2026-12-11 (owner's notes; not published because the repository is public) |

## 4. Deviations from the Standards

| Requirement (reference) | Tier default | What the project does instead | Justification | Owner | Review date |
|---|---|---|---|---|---|
| Separate pre-production environment (project-profiles §6.4) | S | Production only. | Portfolio project on free-tier hosting. Every change still passes CI before deploy. | Owner | 2027-06-30 |

## 5. Review Log

| Date | Trigger | Result |
|---|---|---|
| 2026-12-14 | Hosts chosen and CoinGecko's terms checked (ADR-003, ADR-004) | `deployed` stays planned until the first deployment. No change to tier or flags. |
| 2026-12-11 | Market snapshots implemented (PostgreSQL, hourly job) | `database` and `background-jobs` move from planned to active. No change to tier. |
| 2026-12-11 | MCP SDK 1.x and Zod 4 upgrade | Closed the dependency-audit deviation: every package's audit now blocks CI. No change to tier or flags. |
| 2026-12-11 | Angular 22 upgrade, with frontend lint and unit tests in CI | Closed the frontend CI deviation; the frontend audit now blocks. No change to tier or flags. |
| 2026-12-11 | Branch protection configured (rulesets and pre-push hook); default branch set to `development` | No change to tier or flags. |
| 2026-12-11 | Initial profile, written during the standards audit | T2. Flags: `ui-frontend`, `money`, `outbound-integrations`; planned: `database`, `background-jobs`, `deployed`. |
