# Crypto Tracker: Frontend

Angular 22 single-page app (standalone components and signals) that shows market data from the backend API. The architecture and routes are in the [root README](../README.md#frontend-routes).

## Commands

| Task | Command |
|---|---|
| Development server on <http://localhost:4200> | `npm start` |
| Production build (to `dist/frontend/browser`) | `npm run build` |
| Lint (angular-eslint, including template accessibility rules) | `npm run lint` |
| Type check | `npm run typecheck` |
| Unit tests (Vitest, through `ng test`) | `npm test` |
| Everything CI runs | `npm run check` |

The API URL comes from `src/environments/`. Unit tests sit next to the code they test (`*.spec.ts`).

## Layout

| Path | Responsibility |
|---|---|
| `src/app/core/` | API config, facade (state), repository (HTTP), error interceptor, settings |
| `src/app/features/` | Pages: `home`, `market`, `coin-detail` |
| `src/app/shared/` | Navbar, price badge, loading spinner, number and price pipes |
| `src/styles.scss` | Design tokens and global styles |
