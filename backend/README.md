# Crypto Tracker: Backend API

Express 5 + TypeScript API that validates requests, rate-limits clients, and serves cached CoinGecko market data. The endpoint reference and configuration are in the [root README](../README.md#api-reference).

## Commands

| Task | Command |
|---|---|
| Development server (reloads on change) | `npm run dev` |
| Build / run the compiled server | `npm run build` / `npm start` |
| Lint / type check | `npm run lint` / `npm run typecheck` |
| Unit tests | `npm test` |
| Everything CI runs | `npm run check` |

## Layout

| Path | Responsibility |
|---|---|
| `src/server.ts` | Express app, middleware, and startup |
| `src/config/config.ts` | Reads environment variables (`.env.example` lists them) |
| `src/routes/` | Wiring of dependencies and routes |
| `src/controllers/` | HTTP request and response handling |
| `src/services/` | Validation and business rules |
| `src/repositories/` | CoinGecko calls, response mapping, and caching |
| `src/middleware/` | Joi validation, rate limiting, error handling |
| `src/utils/` | Axios HTTP client and Winston logger |
| `test/` | Jest unit tests |
