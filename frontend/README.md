# Crypto Tracker: Frontend

Angular 18 single-page app (standalone components and signals) that shows market data from the backend API. The architecture and routes are in the [root README](../README.md#frontend-routes).

## Commands

| Task | Command |
|---|---|
| Development server on <http://localhost:4200> | `npm start` |
| Production build (to `dist/frontend/browser`) | `npm run build` |
| Type check | `npm run typecheck` |
| Everything CI runs | `npm run check` |

The API URL comes from `src/environments/`. Unit tests and lint are added with the planned Angular upgrade.

## Layout

| Path | Responsibility |
|---|---|
| `src/app/core/` | API config, facade (state), repository (HTTP), error interceptor, settings |
| `src/app/features/` | Pages: `home`, `market`, `coin-detail` |
| `src/app/shared/` | Navbar, price badge, loading spinner, number and price pipes |
| `src/styles.scss` | Design tokens and global styles |
