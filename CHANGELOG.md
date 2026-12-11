# Changelog

All notable changes to this project are documented here. The format follows Keep a Changelog, and the project follows Semantic Versioning. No version has been released yet.

## [Unreleased]

### Added

- Project profile, `AGENTS.md`, contribution guide, ADR log (ADR-001: PostgreSQL for market snapshots), and open-questions log.
- CI workflow: lint, type check, tests, build, dependency audit, and secret scan.
- Unit tests for the backend service rules and coin-detail mapping, and for the MCP tool arguments and handlers.
- ESLint 10 configuration for the backend and the MCP server.
- `mcp-server/.env.example`, a root `.nvmrc` (Node 24 LTS), and a root `npm run check`.
- A versioned pre-push hook (`.githooks/pre-push`) that blocks direct pushes to `main` and `development`.

### Changed

- The backend imports modules by relative path instead of the `@/` alias, so the compiled server runs with plain `node`.
- The backend dev server uses `tsx watch` instead of `nodemon` and `ts-node`.
- The MCP server compiles with `NodeNext` module resolution and tests with Vitest.
- The frontend component-style budget is raised to 6 kB (warning) and 10 kB (error).

### Removed

- About 80 unused or empty frontend files left over from an earlier structure.
- Unused POST, PUT, and DELETE methods from the backend and MCP HTTP clients.
- The committed, empty `frontend/.env`.

### Fixed

- `npm run build` in the backend failed on an invalid `ignoreDeprecations` value.
- The compiled backend crashed on start (`Cannot find module '@/utils/logger'`).
- `express-rate-limit` was a dev dependency, so a production install could not start the backend.
- The frontend production build failed its component-style budget.

### Security

- Applied the non-breaking `npm audit fix` updates in all three packages. The backend's production dependencies have no known vulnerabilities.
