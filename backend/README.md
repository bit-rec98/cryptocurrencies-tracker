# Crypto Tracker: Backend API

Express 5 + TypeScript API that validates requests, rate-limits clients, and serves cached CoinGecko market data. The endpoint reference and configuration are in the [root README](../README.md#api-reference).

## Commands

| Task | Command |
|---|---|
| Development server (reloads on change) | `npm run dev` |
| Build / run the compiled server | `npm run build` / `npm start` |
| Lint / type check | `npm run lint` / `npm run typecheck` |
| Unit tests | `npm test` |
| Integration tests (real PostgreSQL; set `TEST_DATABASE_URL`, see the root README) | `npm run test:integration` |
| Apply migrations (compiled / from source) | `npm run migrate` / `npm run migrate:dev` |
| Everything CI runs | `npm run check` |

## Layout

| Path | Responsibility |
|---|---|
| `src/app.ts` | `createApp()`: middleware, routes, and dependency wiring, without listening |
| `src/server.ts` | Starts the server; graceful shutdown on `SIGTERM`/`SIGINT`; exits on unhandled errors |
| `src/config/config.ts` | The only reader of environment variables; validates them at startup |
| `src/domain/constants.ts` | Business limits shared by validation and services (currencies, chart ranges, coin-id rule) |
| `src/errors/app-error.ts` | Error classes with HTTP status and stable `code` |
| `src/routes/` | Cryptocurrency, snapshot, and health routes |
| `src/db/` | Connection pool and the SQL migration runner (`npm run migrate`) |
| `scripts/create-app-role.sql` | Creates the API's least-privilege database role |
| `migrations/` | Versioned SQL migrations; never edit one that has been applied |
| `src/controllers/` | HTTP request and response handling |
| `src/services/` | Business rules |
| `src/repositories/` | CoinGecko calls, response mapping, and per-instance caching; PostgreSQL access for snapshots |
| `src/middleware/` | Request id and access log, Joi validation, rate limiting, RFC 9457 error handler |
| `src/utils/` | Axios HTTP client (maps upstream failures), Winston logger (JSON, redaction), request context |
| `test/` | Jest unit tests, plus HTTP tests with supertest against `createApp()` and a fake CoinGecko client |
| `test/integration/` | Tests against a real PostgreSQL: migrations, constraints, the snapshot job, and the history endpoint |
