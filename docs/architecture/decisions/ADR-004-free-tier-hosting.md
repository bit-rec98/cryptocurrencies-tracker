# ADR-004: Host on Cloudflare Pages, Render, and Neon Free Tiers

## Status

Accepted

## Date and Deciders

- Date: 2026-12-14
- Deciders: Owner (Cristian)
- Revisit by: 2027-06-30, or when a provider changes its free plan

## Context

The project is a portfolio piece with no budget. It needs a static host, a Node.js host, and PostgreSQL ([OQ-001](../../requirements/open-questions.md)). Limits below are from the providers' documentation on 2026-12-14.

| Part | Host | Limits that matter |
|---|---|---|
| Frontend | Cloudflare Pages | 500 builds a month |
| Backend | Render, free web service | Sleeps after 15 minutes without traffic and takes about a minute to wake; 750 instance hours a month, shared by the whole workspace; no pre-deploy command, cron, or shell |
| Database | Neon, PostgreSQL 17 | 1 GB, 100 compute hours a month, suspends after 5 minutes, 6-hour restore window; encrypted at rest (AES-256) |

## Decision

- Use these three hosts. Production deploys from `main` only, after CI passes; preview deployments are off.
- **Backend settings** live in `render.yaml`. Secrets are typed into Render's dashboard.
- **Frontend build:** `npm run build:pages` takes the API address from `API_ORIGIN`, compiles it into the bundle, and writes the `_headers` file with the Content-Security-Policy that allows only that address. An invalid address fails the build.
- **Waking up:** when a request takes longer than 4 seconds, the web app says that the server is waking up.
- **Migrations** run from the owner's computer with the owner role, before the release is merged. Render never holds the credentials that can change the schema.
- **Database role:** `backend/scripts/create-app-role.sql` creates the API's role with SQL, because roles created in Neon's console get administrator rights. The API connects through Neon's pooled address; migrations use the direct one.

## Alternatives Considered

- **Everything on Render:** its free PostgreSQL expires, and a static site there has no advantage over Pages.
- **Vercel or Netlify with serverless functions:** the backend is a long-running Express app with an in-memory cache and rate limits; functions would need a redesign.
- **Keeping the backend awake with periodic pings:** uses up the workspace's shared hours to hide a limit that the app can explain instead.
- **Migrations in Render's start command:** simpler, but puts the owner credentials on the internet-facing server.

## Consequences

- The first visit after a quiet period waits about a minute. The hourly job wakes the server for roughly 6 hours a day in total (about 200 of the 750 hours a month).
- The in-memory cache and rate-limit counters reset whenever the server sleeps. That is acceptable for one instance.
- The owner must remember to run migrations before merging a release that contains one.
- `style-src` allows inline styles, because Angular adds component styles at run time. Scripts are limited to the site's own files.

## References

- [`docs/operations/deployment.md`](../../operations/deployment.md), [`docs/operations/database.md`](../../operations/database.md)
- Render: [free plan](https://render.com/docs/free), [Blueprint reference](https://render.com/docs/blueprint-spec). Neon: [roles](https://neon.com/docs/manage/roles), [pooling](https://neon.com/docs/connect/connection-pooling). Cloudflare Pages: [headers](https://developers.cloudflare.com/pages/configuration/headers/).
