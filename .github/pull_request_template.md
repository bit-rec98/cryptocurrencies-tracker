## What and why

<!-- What changed, and the reason for the change. Link the work item: Refs #NNN -->

## How it was verified

<!-- Commands run and results, manual checks, screenshots or a recording for UI changes. -->

## Not verified

<!-- What could not be checked and why. Write "Nothing" only if that is true. -->

## Risks, migrations, and rollback

<!-- Data migrations, configuration changes, breaking changes, and how to roll back. -->

## Checklist

- [ ] PR title follows Conventional Commits and the PR is single-purpose.
- [ ] CI is green. No checks were disabled or weakened.
- [ ] Tests added or updated (including a regression test for bug fixes).
- [ ] Documentation updated in this PR (README, API contract, configuration, diagrams).
- [ ] `CHANGELOG.md` updated for user-visible changes.
- [ ] ADR added or updated if a significant decision was made.
- [ ] No secrets, debug code, temporary files, or unrelated changes in the diff.
- [ ] Authorization, validation, and tenant isolation considered for new or changed endpoints.
- [ ] Security review items completed if this touches authentication, authorization, data access, secrets, dependencies, or infrastructure.
- [ ] AI assistance disclosed if the project policy requires it.
