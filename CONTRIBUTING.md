# Contributing

This project follows the shared engineering standards (version in [`docs/project-profile.md`](docs/project-profile.md)). The defaults for process are in the standards' `development-process.md`. This file states the choices specific to this project.

## Local Setup

See [`README.md`](README.md#setup). Run the full local check before opening a pull request:

```bash
npm run check
```

## Branching

- `main`: released code. `development`: integration. Create `feature/*`, `fix/*`, `chore/*`, `docs/*`, and `refactor/*` branches from `development`. Create `hotfix/*` branches from `main`.
- Branch names are lowercase kebab-case, for example `feature/market-snapshots`.
- Do not push directly to `main` or `development`. GitHub rulesets enforce this on the server: both branches accept changes only through pull requests with the four CI jobs (`backend`, `frontend`, `mcp-server`, `secrets-scan`) passing, and reject force pushes and deletion.
- The versioned pre-push hook in `.githooks/` rejects such pushes before they leave your machine. `npm run install:all` turns it on; in a clone where you skip that, run `npm run hooks` (`git config core.hooksPath .githooks`). Never use `git push --no-verify` on this repository.

## Commits

Follow Conventional Commits: `type(scope): summary`.

- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Scopes: `backend`, `frontend`, `mcp`, `ci`, `docs`, `deps`.
- Write in English, in the imperative mood. Mark breaking changes with `!` and a `BREAKING CHANGE:` footer.

## Pull Requests

- Use the pull-request template. The title follows the commit convention.
- State what changed and why, how it was verified, what was **not** verified, and any risks.
- Keep PRs small and single-purpose. CI must be green.
- Update tests, documentation, and `CHANGELOG.md` in the same PR.
- Merge rules: squash into `development`; merge commit from `development` into `main`.
- The repository allows only squash merges. For a release or hotfix PR into `main` (which accepts only merge commits), enable merge commits for that merge and disable them right after:

  ```bash
  gh repo edit --enable-merge-commit       # then merge the PR with "Create a merge commit"
  gh repo edit --enable-merge-commit=false
  ```

## Code Style

- Formatting follows `.editorconfig`. Linting uses ESLint (`npm run lint` in `backend/` and `mcp-server/`) and runs in CI.
- Follow the coding guidelines of the shared standards and the project rules in [`AGENTS.md`](AGENTS.md).

## Tests

- Backend: Jest, in `backend/test/` (`npm test --prefix backend`).
- MCP server: Vitest, in `mcp-server/test/` (`npm test --prefix mcp-server`).
- Frontend: Vitest through `ng test`, in `*.spec.ts` files next to the code (`npm test --prefix frontend`).
- Bug fixes include a regression test.

## Reporting Security Issues

Do not open a public issue for a vulnerability. Report it privately through the repository's **Security → Report a vulnerability** form (GitHub private vulnerability reporting).
