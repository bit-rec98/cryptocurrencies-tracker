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
- Upgrade to a supported Angular release, frontend tests, and lint.
- Deployment on free-tier hosting ([OQ-001](docs/requirements/open-questions.md)).

**Known limitations**

- Data depends on CoinGecko's free tier, which is rate-limited. The backend caches responses for 30 seconds to 5 minutes, depending on the endpoint.
- `pagination.total` in the list response is the number of items on the current page, not the total number of coins.

## Technology Stack

| Area | Technology |
|---|---|
| Runtime | Node.js 24 LTS (`.nvmrc`), TypeScript 5.9 |
| Backend | Express 5, Joi validation, Axios, node-cache, Winston, Helmet, CORS, express-rate-limit |
| Frontend | Angular 18 (standalone components, signals), RxJS, Chart.js, SCSS |
| MCP server | `@modelcontextprotocol/sdk` (stdio transport), Zod |
| Tests | Jest (backend), Vitest (MCP server) |
| CI | GitHub Actions: lint, type check, tests, build, `npm audit`, gitleaks |

## Architecture Overview

```text
Angular SPA ──┐
              ├──HTTP──► Express API ──► CoinGecko REST API
MCP server ───┘          (validation, rate limit, in-memory cache)
(stdio, run locally by an MCP client)
```

- **Backend:** `routes → controllers → services → repositories → IHttpClient`. Controllers handle HTTP only. Services enforce the validation and business rules. Repositories are the only code that calls CoinGecko, and they cache its responses.
- **Frontend:** `component → CryptocurrencyFacade (signals) → CryptocurrencyRepository → HttpClient`. Pages are lazy-loaded standalone components. `errorInterceptor` turns HTTP errors into user-facing messages.
- **MCP server:** each tool validates its arguments with Zod, calls the backend API, and returns the JSON response as text.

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

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Port the API listens on |
| `NODE_ENV` | `development` | `development`, `production`, or `test` |
| `COINGECKO_API_URL` | `https://api.coingecko.com/api/v3` | CoinGecko base URL |
| `COINGECKO_API_KEY` | *(empty)* | Optional; sent as `x-cg-api-key` |
| `CORS_ORIGIN` | `http://localhost:4200` | The only origin allowed to call the API from a browser |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Rate-limit window (15 minutes) |
| `RATE_LIMIT_MAX` | `100` | Requests per IP per window on `/api` |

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
npm test --prefix backend      # Jest unit tests
npm test --prefix mcp-server   # Vitest unit tests
npm run check                  # lint, type check, tests and build for all packages (same as CI)
```

## API Reference

Base path `/api/v1/cryptocurrencies`. Successful responses are `{ "success": true, "data": ... }`, and errors are `{ "success": false, "message": "..." }`.

| Method | Path | Query parameters | Description |
|---|---|---|---|
| GET | `/` | `page` (≥ 1, default 1), `limit` (1–250, default 50), `currency` | Top coins by market cap; the response adds `pagination` |
| GET | `/trending` | none | CoinGecko trending coins (`data.coins[].item`) |
| GET | `/search` | `q` (required, ≥ 2 characters) | Coins matching a name or symbol |
| GET | `/:id` | `currency` | Details for one coin (CoinGecko id, for example `bitcoin`) |
| GET | `/:id/chart` | `days` (1, 7, 14, 30, 90, 180, or 365; default 7), `currency` | Price, market-cap, and volume history (`[timestamp_ms, value]` pairs) |

- `currency` is one of `usd`, `eur`, `btc`, `eth`, `gbp`, `jpy`, `cad`, `aud`; the default is `usd`.
- `GET /health` (outside the API base path) returns `{ "status": "UP", "timestamp": "..." }`.
- Rate limits: 100 requests per 15 minutes per IP on `/api`, plus 30 per 15 minutes on `/search`. Over the limit, the API answers `429`.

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
