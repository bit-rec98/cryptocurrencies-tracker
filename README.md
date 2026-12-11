# Crypto Tracker

A full-stack cryptocurrency market tracker. An Angular web app and an MCP server (for LLM clients such as Claude Desktop) both read market data through a TypeScript/Express API, which caches and validates calls to the [CoinGecko API](https://www.coingecko.com/en/api).

**Status:** in development. It is being prepared as a portfolio project and is not deployed yet.

## Features

**Implemented**

- Top cryptocurrencies by market cap, with pagination.
- Coin detail page with price, market data, links, and a price-history chart (1 day to 1 year).
- Search by name or symbol, and a list of trending coins.
- Prices in USD, EUR, GBP, JPY, CAD, AUD, BTC, or ETH.
- MCP server exposing the same data as five read-only tools.

**Planned** (not yet implemented)

- Market snapshots stored in PostgreSQL by a scheduled job ([ADR-001](docs/architecture/decisions/ADR-001-postgresql-for-market-snapshots.md)).
- Deployment on free-tier hosting ([OQ-001](docs/requirements/open-questions.md)).

**Known limitations**

- Data depends on CoinGecko's free tier, which is rate-limited. The backend caches responses for 30 seconds to 5 minutes, depending on the endpoint.
- The market list cannot show a total page count, because CoinGecko does not report the number of coins.

## Technology Stack

| Area | Technology |
|---|---|
| Runtime | Node.js 24 LTS (`.nvmrc`), TypeScript 5.9 |
| Backend | Express 5, Joi validation, Axios, node-cache, Winston (structured JSON logs), Helmet, CORS, express-rate-limit |
| Frontend | Angular 22 (standalone components, signals), RxJS, Chart.js, SCSS; Vitest and angular-eslint |
| MCP server | `@modelcontextprotocol/sdk` 1.x (stdio transport), Zod 4 |
| Tests | Jest and supertest (backend), Vitest (MCP server) |
| CI | GitHub Actions: lint, type check, tests, build, `npm audit`, gitleaks |

## Architecture Overview

```text
Angular SPA ──┐
              ├──HTTP──► Express API ──► CoinGecko REST API
MCP server ───┘          (validation, rate limit, in-memory cache)
(stdio, run locally by an MCP client)
```

- **Backend:** `routes → controllers → services → repositories → IHttpClient`. Request validation (Joi) runs before the controllers. Controllers handle HTTP only. Services enforce the business rules. Repositories are the only code that calls CoinGecko; they cache its responses, and the HTTP client converts CoinGecko failures into the API's own errors. `createApp()` builds the app, and `server.ts` starts it and handles graceful shutdown.
- **Frontend:** `component → CryptocurrencyFacade (signals) → CryptocurrencyRepository → HttpClient`. Pages are lazy-loaded standalone components. `errorInterceptor` turns HTTP errors into user-facing messages.
- **MCP server:** tools are registered on the SDK's `McpServer` with Zod input schemas, which both validate the arguments and generate the JSON Schema clients see. Each tool calls the backend API, checks the response shape, and returns the JSON as text. All tools are marked read-only.

## Prerequisites

- Node.js 24 (`nvm use` reads `.nvmrc`) and npm 11.
- A CoinGecko API key is optional; the public endpoints work without one.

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
| `COINGECKO_API_KEY` | *(empty)* | Optional; sent as `x-cg-api-key` |
| `COINGECKO_TIMEOUT_MS` | `10000` | Timeout for each CoinGecko request |
| `CORS_ORIGIN` | `http://localhost:4200` | Comma-separated browser origins allowed to call the API (`scheme://host[:port]`, no trailing slash) |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Rate-limit window (15 minutes) |
| `RATE_LIMIT_MAX` | `100` | Requests per client IP per window on `/api` |
| `SEARCH_RATE_LIMIT_MAX` | `30` | Search requests per client IP per window |
| `TRUST_PROXY` | `0` | Number of reverse proxies in front of the API; set `1` behind a hosting proxy so rate limits see the client IP |
| `LOG_LEVEL` | `http` | `error`, `warn`, `info`, `http` (adds one line per request), `debug`, or `silent` |
| `LOG_FORMAT` | `json` | `json` (structured, for hosting) or `pretty` (local development) |
| `SHUTDOWN_TIMEOUT_MS` | `10000` | Grace period for in-flight requests on `SIGTERM` |

### Frontend configuration

The API URL is compiled into the bundle from `frontend/src/environments/`: `environment.development.ts` for `ng serve`, and `environment.prod.ts` for production builds. Set `apiBaseUrl` in `environment.prod.ts` before deploying.

### MCP server configuration

See [`mcp-server/README.md`](mcp-server/README.md).

## Running

```bash
npm run dev --prefix backend   # API on http://localhost:3000 (reloads on change)
npm start --prefix frontend    # web app on http://localhost:4200
```

Production build of the API: `npm run build --prefix backend && npm start --prefix backend`.

## Testing

```bash
npm test --prefix backend      # Jest unit and HTTP tests (no network needed)
npm test --prefix mcp-server   # Vitest unit tests
npm run check                  # lint, type check, tests and build for all packages (same as CI)
```

## API Reference

Base path `/api/v1/cryptocurrencies`. Only `GET` is supported. Successful responses are `{ "success": true, "data": ... }`.

| Method | Path | Query parameters | Description |
|---|---|---|---|
| GET | `/` | `page` (1–10000, default 1), `limit` (1–250, default 50), `currency` | Top coins by market cap. The response adds `pagination` (see below) |
| GET | `/trending` | none | CoinGecko trending coins (`data.coins[].item`) |
| GET | `/search` | `q` (required, 2–100 characters) | Up to 25 coins matching a name or symbol |
| GET | `/:id` | `currency` | Details for one coin |
| GET | `/:id/chart` | `days` (1, 7, 14, 30, 90, 180, or 365; default 7), `currency` | Price, market-cap, and volume history (`[timestamp_ms, value]` pairs) |

- `:id` is a CoinGecko coin id: lowercase letters and digits with single `-`, `_` or `.` separators, at most 100 characters (for example `bitcoin`, `usd-coin`).
- `currency` is one of `usd`, `eur`, `btc`, `eth`, `gbp`, `jpy`, `cad`, `aud` (case-insensitive); the default is `usd`.
- Unknown query parameters are rejected with `400`.
- **Pagination:** `{ "page": 1, "limit": 50, "count": 50, "hasMore": true }`. CoinGecko does not report a total, so `hasMore` is `true` when the page is full and another page may exist.
- **Rate limits:** `RATE_LIMIT_MAX` requests per window per client IP on `/api`, plus `SEARCH_RATE_LIMIT_MAX` on `/search`. Responses carry `RateLimit` and `RateLimit-Policy` headers.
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
| 404 | `COIN_NOT_FOUND` | CoinGecko has no coin with that id |
| 404 | `ROUTE_NOT_FOUND` | No such endpoint |
| 429 | `RATE_LIMITED` | This client exceeded the API's rate limit |
| 500 | `INTERNAL_ERROR` | Unexpected server error (details are logged, never returned) |
| 502 | `UPSTREAM_UNAVAILABLE` | CoinGecko failed or could not be reached |
| 503 | `UPSTREAM_RATE_LIMITED` | CoinGecko is rate-limiting this API; includes `Retry-After` |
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
| `docs/` | Project profile, ADRs, open questions |
| `.github/` | CI workflow and pull-request template |

## Documentation

- Project profile: [`docs/project-profile.md`](docs/project-profile.md)
- Architecture decisions: [`docs/architecture/decisions/`](docs/architecture/decisions/)
- Open questions: [`docs/requirements/open-questions.md`](docs/requirements/open-questions.md)
- Contributing: [`CONTRIBUTING.md`](CONTRIBUTING.md) · Agents: [`AGENTS.md`](AGENTS.md) · Changes: [`CHANGELOG.md`](CHANGELOG.md)

Market data is provided by [CoinGecko](https://www.coingecko.com).
