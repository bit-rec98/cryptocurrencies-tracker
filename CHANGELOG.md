# Changelog

All notable changes to this project are documented here. The format follows Keep a Changelog, and the project follows Semantic Versioning. No version has been released yet.

## [Unreleased]

### Added

- Deployment configuration for Cloudflare Pages, Render, and Neon ([ADR-004](docs/architecture/decisions/ADR-004-free-tier-hosting.md)): `render.yaml`, `npm run build:pages` (API address and security headers, including a Content-Security-Policy), `backend/scripts/create-app-role.sql`, and `docs/operations/deployment.md`.
- "Powered by CoinGecko" on every page, as CoinGecko's terms require ([ADR-003](docs/architecture/decisions/ADR-003-coingecko-terms.md)).
- Frontend: a notice when the server is waking up, and an error message with a retry button for the home page's market table.
- MIT license.
- Backend: hourly market snapshots of the top 100 coins in USD, stored in PostgreSQL as exact decimals with the currency code ([ADR-002](docs/architecture/decisions/ADR-002-market-snapshot-implementation.md)). The capture is idempotent per hour, records failed runs, and keeps snapshots for at most 24 hours, the limit in CoinGecko's terms.
- Backend: `GET /api/v1/cryptocurrencies/:id/snapshots?hours=` (1–24) returns the stored history; `POST /internal/jobs/market-snapshot`, protected by a bearer token, runs the capture.
- Backend: versioned SQL migrations with a checksum-checking runner (`npm run migrate`), and integration tests against PostgreSQL 17 in CI.
- `.github/workflows/market-snapshot.yml` triggers the job hourly once enabled; `compose.yaml` runs PostgreSQL locally; `docs/operations/database.md` covers roles, migrations, the job, and backups.
- Backend: RFC 9457 problem-details errors with a stable `code` and the request id.
- Backend: `X-Request-Id` on every response, with the id on every log line; one structured log line per request.
- Backend: validated configuration that stops startup with a list of every invalid value. New variables: `COINGECKO_TIMEOUT_MS`, `SEARCH_RATE_LIMIT_MAX`, `TRUST_PROXY`, `LOG_LEVEL`, `LOG_FORMAT`, `SHUTDOWN_TIMEOUT_MS`. `CORS_ORIGIN` accepts a comma-separated list.
- Backend: `/health/live` and `/health/ready` (503 while shutting down); graceful shutdown on `SIGTERM`.
- Backend: HTTP tests with supertest for validation, errors, rate limits, CORS, and health; tests for the configuration and the upstream error mapping.

- Project profile, `AGENTS.md`, contribution guide, ADR log (ADR-001: PostgreSQL for market snapshots), and open-questions log.
- CI workflow: lint, type check, tests, build, dependency audit, and secret scan.
- Unit tests for the backend service rules and coin-detail mapping, and for the MCP tool arguments and handlers.
- ESLint 10 configuration for the backend and the MCP server.
- `mcp-server/.env.example`, a root `.nvmrc` (Node 24 LTS), and a root `npm run check`.
- A versioned pre-push hook (`.githooks/pre-push`) that blocks direct pushes to `main` and `development`.
- Frontend: unit tests (Vitest) for the facade, repository, error interceptor, and pipes; angular-eslint with the template accessibility rules. CI runs both.
- `.gitattributes`, so text files are stored with LF line endings.
- MCP server: tools carry titles and read-only annotations; the server sends its instructions to the client; the configuration is validated at startup.
- MCP server: tests that drive the server through a real MCP client over an in-memory transport.

### Changed

- Backend: CoinGecko responses are cached for 5 to 15 minutes (before: 30 seconds to 5 minutes), to stay within the Demo plan's monthly quota.
- MCP server: the instructions sent to the client credit CoinGecko.
- Backend: the CoinGecko market model marks the fields that CoinGecko returns as `null` (rank, 24 h change, range) as nullable.
- **Breaking (API):** errors are `application/problem+json` (`type`, `title`, `status`, `detail`, `instance`, `code`) instead of `{ success: false, message }`. The frontend and the MCP server read `detail`.
- **Breaking (API):** list pagination is `{ page, limit, count, hasMore }`; `total` is removed because it was only the page size.
- Backend: search returns at most 25 results, and its query must be 2 to 100 characters long.
- Backend: logs go to stdout only, as JSON by default (`LOG_FORMAT=pretty` for local use), and sensitive keys are redacted.
- Backend: `createApp()` is separated from `server.ts`, and each app instance has its own cache.

- The backend imports modules by relative path instead of the `@/` alias, so the compiled server runs with plain `node`.
- The backend dev server uses `tsx watch` instead of `nodemon` and `ts-node`.
- The MCP server compiles with `NodeNext` module resolution and tests with Vitest.
- The frontend component-style budget is raised to 6 kB (warning) and 10 kB (error).
- Frontend: Angular 18 → 22, built with `@angular/build` (esbuild) instead of `@angular-devkit/build-angular`. Components use Angular's default `OnPush` change detection; Karma and Jasmine are replaced by Vitest.
- MCP server: `@modelcontextprotocol/sdk` 0.5 → 1.x and Zod 3 → 4. Tools are registered with `McpServer.registerTool`, so the JSON Schema clients see is generated from the Zod schemas that validate the arguments (the hand-written copies had drifted: the coin-id pattern was missing). The `days` argument is advertised as an enum.
- MCP server: an unexpected backend response is logged in full, and the model gets a short message instead of a schema dump. Errors are logged once instead of twice.

### Removed

- Backend: `morgan` (replaced by the request logger), the unused `src/index.ts`, and the log files written in production.

- About 80 unused or empty frontend files left over from an earlier structure.
- Unused POST, PUT, and DELETE methods from the backend and MCP HTTP clients.
- The committed, empty `frontend/.env`.

### Fixed

- Backend: the CoinGecko key was sent in a header that CoinGecko does not read; it is now `x-cg-demo-api-key`.
- Frontend: changing the currency changed only the symbol, so the old amounts were shown as if they were in the new currency. The pages now load the amounts again.
- Frontend: market caps and volumes always showed `$`, whatever the currency.
- Frontend: searching for a coin from another coin's page changed the address but not the page.
- Frontend: a slow response for an earlier page, coin, or currency could replace newer data.
- Backend: invalid input (for example `currency=xxx` on the details endpoint) returned 500 instead of 400.
- Backend: CoinGecko's status code and message were passed straight to clients. Upstream failures now map to 502, 503, or 504 with a generic message, and an unknown coin to 404 `COIN_NOT_FOUND`.
- Backend: behind a hosting proxy, every client shared one rate-limit bucket (`trust proxy` was not set).
- Frontend: the market pagination controls never appeared, because `total` equalled the page size.
- Frontend: after one failed search, the navbar search stopped sending requests until the page was reloaded.
- MCP server: `get_top_cryptocurrencies` failed on any page with an unranked coin or a coin without 24 h change data, because those fields are `null`.
- MCP server: the server instructions were set on the server info, where clients ignore them.

- `npm run build` in the backend failed on an invalid `ignoreDeprecations` value.
- The compiled backend crashed on start (`Cannot find module '@/utils/logger'`).
- `express-rate-limit` was a dev dependency, so a production install could not start the backend.
- The frontend production build failed its component-style budget.

### Security

- Coin ids must match CoinGecko's id format and are URL-encoded before reaching CoinGecko, in the backend and in the MCP server, so input cannot change the upstream request path.
- Unknown query parameters are rejected, the API accepts only `GET`, and request bodies are no longer parsed.
- Frontend: the coin id from the URL is URL-encoded before it is put in the API path.
- Frontend: the Angular upgrade removes the high-severity advisories in the frontend's production dependencies; its CI audit now blocks.
- MCP server: the SDK and Zod upgrades remove the high-severity advisories in its production dependencies; its CI audit now blocks, so every package's audit blocks.
- MCP server: tool arguments are validated as strict objects (unknown keys are rejected), with whole-number `page` and `limit`.

- Applied the non-breaking `npm audit fix` updates in all three packages. The backend's production dependencies have no known vulnerabilities.
