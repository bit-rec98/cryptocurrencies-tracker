# Crypto Tracker

A full-stack cryptocurrency market tracker. An Angular web app and an MCP server (for LLM clients such as Claude Desktop) both read market data through a TypeScript/Express API, which caches and validates calls to the [CoinGecko API](https://www.coingecko.com/en/api).

**Status:** portfolio project, ready for its first deployment. It is non-commercial, and its API is not a public data service.

## Features

**Implemented**

- Top cryptocurrencies by market cap, with pagination.
- Coin detail page with price, market data, links, and a price-history chart (1 day to 1 year).
- Search by name or symbol, and a list of trending coins.
- Prices in USD, EUR, GBP, JPY, CAD, AUD, BTC, or ETH.
- MCP server exposing the same data as five read-only tools.
- Hourly market snapshots of the top 100 coins in USD, stored in PostgreSQL with exact decimal amounts and served by the API. They cover the last 24 hours, the longest that CoinGecko's terms allow ([ADR-001](docs/architecture/decisions/ADR-001-postgresql-for-market-snapshots.md), [ADR-002](docs/architecture/decisions/ADR-002-market-snapshot-implementation.md), [ADR-003](docs/architecture/decisions/ADR-003-coingecko-terms.md)). Optional: without a database the rest of the app works as before.

**Planned** (not yet implemented)

- Showing the stored snapshot history in the web app and the MCP server.
- The first deployment, on Cloudflare Pages, Render, and Neon free tiers ([ADR-004](docs/architecture/decisions/ADR-004-free-tier-hosting.md), [`docs/operations/deployment.md`](docs/operations/deployment.md)).

**Known limitations**

- Data depends on CoinGecko's free Demo plan (10,000 calls a month). The backend caches responses for 5 to 15 minutes, depending on the endpoint, so prices are not real-time.
- On free hosting the backend sleeps when idle; the first visit then takes about a minute, and the web app says so.
- The market list cannot show a total page count, because CoinGecko does not report the number of coins.

## Technology Stack

| Area | Technology |
|---|---|
| Runtime | Node.js 24 LTS (`.nvmrc`), TypeScript 5.9 |
| Backend | Express 5, Joi validation, Axios, node-cache, Winston (structured JSON logs), Helmet, CORS, express-rate-limit |
| Database | PostgreSQL 17 through `pg` (node-postgres), versioned SQL migrations |
| Frontend | Angular 22 (standalone components, signals), RxJS, Chart.js, SCSS; Vitest and angular-eslint |
| MCP server | `@modelcontextprotocol/sdk` 1.x (stdio transport), Zod 4 |
| Tests | Jest and supertest (backend; integration tests against a real PostgreSQL), Vitest (frontend, MCP server) |
| CI | GitHub Actions: lint, type check, tests, build, `npm audit`, gitleaks |

## Architecture Overview

```text
Angular SPA ──┐
              ├──HTTP──► Express API ──► CoinGecko REST API
MCP server ───┘          (validation, rate limit, in-memory cache)
(stdio, run locally         │  ▲
 by an MCP client)          ▼  │ POST /internal/jobs/market-snapshot (hourly)
                        PostgreSQL   GitHub Actions schedule
                        (snapshots)
```

- **Backend:** `routes → controllers → services → repositories → IHttpClient`. Request validation (Joi) runs before the controllers. Controllers handle HTTP only. Services enforce the business rules. Repositories are the only code that calls CoinGecko or PostgreSQL; the CoinGecko repository caches responses, and the HTTP client converts CoinGecko failures into the API's own errors. `SnapshotService` captures the top coins once per UTC hour, idempotently, and serves the stored history. `createApp()` builds the app, and `server.ts` starts it and handles graceful shutdown.
- **Frontend:** `component → CryptocurrencyFacade (signals) → CryptocurrencyRepository → HttpClient`. Pages are lazy-loaded standalone components. `errorInterceptor` turns HTTP errors into user-facing messages.
- **MCP server:** tools are registered on the SDK's `McpServer` with Zod input schemas, which both validate the arguments and generate the JSON Schema clients see. Each tool calls the backend API, checks the response shape, and returns the JSON as text. All tools are marked read-only.

## Prerequisites

- Node.js 24 (`nvm use` reads `.nvmrc`) and npm 11.
- A free CoinGecko Demo API key. Optional for local use: without one, CoinGecko allows only a few calls a minute.
- Optional, for snapshots and the backend's integration tests: Docker, to run PostgreSQL 17 from `compose.yaml`.

## Setup

```bash
git clone https://github.com/bit-rec98/cryptocurrencies-tracker.git
cd cryptocurrencies-tracker
nvm use
npm run install:all                  # enables the git hooks, then npm ci in each package
cp backend/.env.example backend/.env # then adjust values if needed
```

### Backend configuration (`backend/.env`)

All variables are optional. The server validates them at startup and refuses to start, listing every problem, if any value is invalid. `backend/.env.example` is a commented template.

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Port the API listens on |
| `NODE_ENV` | `development` | `development`, `production`, or `test` |
| `COINGECKO_API_URL` | `https://api.coingecko.com/api/v3` | CoinGecko base URL |
| `COINGECKO_API_KEY` | *(empty)* | CoinGecko Demo-plan key, sent as `x-cg-demo-api-key`. Needed in production |
| `COINGECKO_TIMEOUT_MS` | `10000` | Timeout for each CoinGecko request |
| `CORS_ORIGIN` | `http://localhost:4200` | Comma-separated browser origins allowed to call the API (`scheme://host[:port]`, no trailing slash) |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Rate-limit window (15 minutes) |
| `RATE_LIMIT_MAX` | `100` | Requests per client IP per window on `/api` |
| `SEARCH_RATE_LIMIT_MAX` | `30` | Search requests per client IP per window |
| `TRUST_PROXY` | `0` | Number of reverse proxies in front of the API; behind a hosting proxy, [measure it](docs/operations/deployment.md#proxy-count) so rate limits see the client IP |
| `LOG_LEVEL` | `http` | `error`, `warn`, `info`, `http` (adds one line per request), `debug`, or `silent` |
| `LOG_FORMAT` | `json` | `json` (structured, for hosting) or `pretty` (local development) |
| `SHUTDOWN_TIMEOUT_MS` | `10000` | Grace period for in-flight requests on `SIGTERM` |
| `DATABASE_URL` | *(empty)* | PostgreSQL connection string for the API's runtime role. Empty disables snapshots |
| `DATABASE_MIGRATION_URL` | *(empty)* | Schema-owner connection string, used only by `npm run migrate` (falls back to `DATABASE_URL`) |
| `DATABASE_POOL_MAX` | `5` | Maximum database connections (1–20) |
| `SNAPSHOT_JOB_TOKEN` | *(empty)* | Bearer token for the snapshot job endpoint, at least 32 characters (`openssl rand -hex 32`). Empty: no job endpoint. Requires `DATABASE_URL` |
| `SNAPSHOT_COIN_LIMIT` | `100` | Coins captured per hour (1–250) |

### Frontend configuration

The API URL is compiled into the bundle from `frontend/src/environments/`: `environment.development.ts` for `ng serve`, and `environment.prod.ts` for production builds. `npm run build` targets a local backend; `npm run build:pages` builds for a deployment, with the backend's address in `API_ORIGIN`, and also writes the security headers.

### MCP server configuration

See [`mcp-server/README.md`](mcp-server/README.md).

## Running

```bash
npm run dev --prefix backend   # API on http://localhost:3000 (reloads on change)
npm start --prefix frontend    # web app on http://localhost:4200
```

Production build of the API: `npm run build --prefix backend && npm start --prefix backend`.

With snapshots (optional):

```bash
docker compose up -d                                   # PostgreSQL 17 on 127.0.0.1:5433
export DATABASE_URL=postgres://crypto:crypto@127.0.0.1:5433/crypto_tracker
npm run migrate:dev --prefix backend                   # apply the migrations
export SNAPSHOT_JOB_TOKEN=$(openssl rand -hex 32)
npm run dev --prefix backend &
curl -X POST -H "Authorization: Bearer $SNAPSHOT_JOB_TOKEN" localhost:3000/internal/jobs/market-snapshot
```

Database setup, roles, the job, and backups for a real deployment: [`docs/operations/database.md`](docs/operations/database.md).

## Testing

```bash
npm test --prefix backend      # Jest unit and HTTP tests (no network or database needed)
npm test --prefix frontend     # Vitest unit tests
npm test --prefix mcp-server   # Vitest unit and protocol tests
npm run check                  # lint, type check, tests and build for all packages

# Backend integration tests against a real PostgreSQL (CI runs these too). The database is reset.
docker compose up -d
TEST_DATABASE_URL=postgres://crypto:crypto@127.0.0.1:5433/crypto_tracker_test npm run test:integration --prefix backend
```

## API Reference

Base path `/api/v1/cryptocurrencies`. Only `GET` is supported. Successful responses are `{ "success": true, "data": ... }`. Live data comes from CoinGecko; `/:id/snapshots` comes from this project's database.

| Method | Path | Query parameters | Description |
|---|---|---|---|
| GET | `/` | `page` (1–10000, default 1), `limit` (1–250, default 50), `currency` | Top coins by market cap. The response adds `pagination` (see below) |
| GET | `/trending` | none | CoinGecko trending coins (`data.coins[].item`) |
| GET | `/search` | `q` (required, 2–100 characters) | Up to 25 coins matching a name or symbol |
| GET | `/:id` | `currency` | Details for one coin |
| GET | `/:id/chart` | `days` (1, 7, 14, 30, 90, 180, or 365; default 7), `currency` | Price, market-cap, and volume history (`[timestamp_ms, value]` pairs) |
| GET | `/:id/snapshots` | `hours` (1–24, default 24) | Stored hourly snapshots, oldest first (see below) |

- `:id` is a CoinGecko coin id: lowercase letters and digits with single `-`, `_` or `.` separators, at most 100 characters (for example `bitcoin`, `usd-coin`).
- `currency` is one of `usd`, `eur`, `btc`, `eth`, `gbp`, `jpy`, `cad`, `aud` (case-insensitive); the default is `usd`.
- Unknown query parameters are rejected with `400`.
- **Pagination:** `{ "page": 1, "limit": 50, "count": 50, "hasMore": true }`. CoinGecko does not report a total, so `hasMore` is `true` when the page is full and another page may exist.
- **Rate limits:** `RATE_LIMIT_MAX` requests per window per client IP on `/api`, plus `SEARCH_RATE_LIMIT_MAX` on `/search`. Responses carry `RateLimit` and `RateLimit-Policy` headers.
- **Snapshots:** amounts are exact decimal strings, and always come with their currency (`USD`):

  ```json
  { "coinId": "bitcoin", "currency": "USD", "from": "2026-12-10T10:30:00.000Z", "to": "2026-12-11T10:30:00.000Z",
    "snapshots": [{ "capturedAt": "2026-12-11T10:00:00.000Z", "price": "64250.123456789",
                    "marketCap": "1270000000000.46", "totalVolume": "31000000000.5", "marketCapRank": 1 }] }
  ```

  `marketCap`, `totalVolume`, and `marketCapRank` can be `null`. A coin outside the captured top 100 has an empty list.
- **Snapshot job:** `POST /internal/jobs/market-snapshot` with `Authorization: Bearer <SNAPSHOT_JOB_TOKEN>`, for the scheduler only. `201` captured, `200` already captured this hour. It exists only when `SNAPSHOT_JOB_TOKEN` is set.
- Every response carries an `X-Request-Id` header. A well-formed incoming `X-Request-Id` is reused, so callers can correlate logs.

### Errors

Errors use [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) problem details with `Content-Type: application/problem+json`:

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "The request has invalid parameters.",
  "instance": "/api/v1/cryptocurrencies/bitcoin",
  "code": "VALIDATION_ERROR",
  "requestId": "7cfd9f62-3885-4b66-9e5e-d2a0745ce47e",
  "errors": [{ "location": "query", "field": "currency", "message": "\"currency\" must be one of [usd, eur, btc, eth, gbp, jpy, cad, aud]" }]
}
```

`code` is stable and meant for programs; `detail` is meant for people. `errors` appears only on validation errors.

| Status | `code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid or unknown parameters |
| 400 | `BAD_REQUEST` | Malformed request, such as a bad percent-encoding |
| 401 | `UNAUTHORIZED` | Missing or wrong job token (`WWW-Authenticate: Bearer`) |
| 404 | `COIN_NOT_FOUND` | CoinGecko has no coin with that id |
| 404 | `ROUTE_NOT_FOUND` | No such endpoint |
| 429 | `RATE_LIMITED` | This client exceeded the API's rate limit |
| 500 | `INTERNAL_ERROR` | Unexpected server error (details are logged, never returned) |
| 502 | `UPSTREAM_UNAVAILABLE` | CoinGecko failed, could not be reached, or returned no usable data |
| 503 | `UPSTREAM_RATE_LIMITED` | CoinGecko is rate-limiting this API; includes `Retry-After` |
| 503 | `SNAPSHOTS_UNAVAILABLE` | Snapshot history requested, but this server has no database configured |
| 504 | `UPSTREAM_TIMEOUT` | CoinGecko did not answer within `COINGECKO_TIMEOUT_MS` |

### Health checks

These live outside the API base path and are not rate-limited.

| Path | Meaning |
|---|---|
| `GET /health/live` (also `/health`) | Liveness: the process is up. `200 { "status": "UP" }` |
| `GET /health/ready` | Readiness: `200 { "status": "READY" }`, or `503 { "status": "SHUTTING_DOWN" }` after `SIGTERM` |

Neither check calls CoinGecko, so an upstream outage does not make the host restart the API.

## Frontend Routes

| Path | Page |
|---|---|
| `/` | Home: market overview and trending coins |
| `/market` | Market table with pagination |
| `/coin/:id` | Coin details and price chart |

## Project Structure

| Path | Responsibility |
|---|---|
| `backend/` | Express API ([`backend/README.md`](backend/README.md)) |
| `frontend/` | Angular web app ([`frontend/README.md`](frontend/README.md)) |
| `mcp-server/` | MCP server ([`mcp-server/README.md`](mcp-server/README.md)) |
| `docs/` | Project profile, ADRs, open questions, operations |
| `.github/` | CI workflow, the hourly snapshot trigger, and the pull-request template |
| `compose.yaml` | Local PostgreSQL for development and integration tests |
| `render.yaml` | Render Blueprint for the backend |

## Documentation

- Project profile: [`docs/project-profile.md`](docs/project-profile.md)
- Architecture decisions: [`docs/architecture/decisions/`](docs/architecture/decisions/)
- Open questions: [`docs/requirements/open-questions.md`](docs/requirements/open-questions.md)
- Operations: [deployment](docs/operations/deployment.md), [database](docs/operations/database.md)
- Contributing: [`CONTRIBUTING.md`](CONTRIBUTING.md) · Agents: [`AGENTS.md`](AGENTS.md) · Changes: [`CHANGELOG.md`](CHANGELOG.md)

## License

[MIT](LICENSE) for the code. The market data is not part of it: it is powered by [CoinGecko](https://www.coingecko.com) and subject to [CoinGecko's API terms](https://www.coingecko.com/en/api_terms).
