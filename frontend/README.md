# Crypto Tracker: Frontend

Angular 22 single-page app (standalone components and signals) that shows market data from the backend API. The architecture and routes are in the [root README](../README.md#frontend-routes).

## Commands

| Task | Command |
|---|---|
| Development server on <http://localhost:4200> | `npm start` |
| Production build against a local backend (to `dist/frontend/browser`) | `npm run build` |
| Production build for Cloudflare Pages, with security headers | `API_ORIGIN=https://… npm run build:pages` |
| Lint (angular-eslint, including template accessibility rules) | `npm run lint` |
| Type check | `npm run typecheck` |
| Unit tests (Vitest, through `ng test`) | `npm test` |
| Everything CI runs | `npm run check` |

The API URL comes from `src/environments/`; `scripts/build-pages.mjs` sets it for a deployment. The "Powered by CoinGecko" link in `app.component.html` is required by CoinGecko's terms ([ADR-003](../docs/architecture/decisions/ADR-003-coingecko-terms.md)). Unit tests sit next to the code they test (`*.spec.ts`).

## Layout

| Path | Responsibility |
|---|---|
| `src/app/core/` | API config, facade (state), repository (HTTP), interceptors (errors, slow-server notice), settings |
| `src/app/features/` | Pages: `home`, `market`, `coin-detail` |
| `src/app/shared/` | Navbar, price badge, loading spinner, number and price pipes |
| `src/styles.scss` | Design tokens and global styles |
