# Deployment

How the production deployment is configured, checked, and rolled back. Decision: [ADR-004](../architecture/decisions/ADR-004-free-tier-hosting.md). Database details: [database.md](database.md).

```text
Browser ──► Cloudflare Pages (frontend, static files)
   └──────► Render (backend API) ──► CoinGecko
                 ▲        └────────► Neon (PostgreSQL 17)
                 └── GitHub Actions (hourly snapshot job)
```

## Configuration

**Render** (from `render.yaml`; the rows marked *dashboard* are typed in by hand):

| Variable | Value |
|---|---|
| `NODE_ENV`, `LOG_LEVEL` | `production`, `http` |
| `TRUST_PROXY` | Starts at `1`; see [Proxy count](#proxy-count) |
| `CORS_ORIGIN` (*dashboard*) | The Pages address, with no trailing slash |
| `COINGECKO_API_KEY` (*dashboard, secret*) | CoinGecko Demo key |
| `DATABASE_URL` (*dashboard, secret*) | `crypto_app` role, Neon's **pooled** address, `sslmode=verify-full` |
| `SNAPSHOT_JOB_TOKEN` (*dashboard, secret*) | At least 32 characters: `openssl rand -hex 32` |

**Cloudflare Pages:**

| Setting | Value |
|---|---|
| Production branch | `main` (preview deployments: none) |
| Root directory | `frontend` |
| Build command | `npm run build:pages` |
| Build output directory | `dist/frontend/browser` |
| `API_ORIGIN` | The Render address, for example `https://crypto-tracker-api.onrender.com`, with no path or trailing slash |
| `NODE_VERSION` | `24` (the `.nvmrc` is outside the root directory) |

**GitHub** (Settings → Secrets and variables → Actions): variables `SNAPSHOT_API_URL` (the Render address) and `SNAPSHOT_ENABLED=true`; secret `SNAPSHOT_JOB_TOKEN` (the same value as on Render).

`CORS_ORIGIN` and `API_ORIGIN` point at each other. Changing a host's address means changing both, then redeploying.

## Releasing

1. Check that the release has no new file in `backend/migrations/`. If it has one, run `npm run migrate` from your computer first ([database.md](database.md#migrations)).
2. Merge the release pull request (`development` → `main`) and tag it.
3. Render and Pages deploy `main` on their own. Render waits for CI.
4. Run the checks below.

## Checks After a Deploy

```bash
API=https://<render-address>; WEB=https://<pages-address>
curl -s $API/health/ready                                        # {"status":"READY"}, up to a minute after sleeping
curl -s "$API/api/v1/cryptocurrencies?limit=1"                   # one coin
curl -si -H "Origin: $WEB" "$API/api/v1/cryptocurrencies?limit=1" | grep -i access-control-allow-origin
curl -si -X POST $API/internal/jobs/market-snapshot | head -1    # 401
curl -si $WEB | grep -i content-security-policy                  # connect-src contains the API address
```

Then open the site: the home page, a coin page (reload it too), a search, and another currency.

## Proxy Count

`TRUST_PROXY` must equal the number of proxies in front of the API. Render does not document it, so measure it after the first deploy and after any host change:

- **Too high** lets anyone fake an address and escape the rate limit.
- **Too low** makes different visitors share one limit.

```bash
for i in 1 2 3 4; do
  curl -si -H "X-Forwarded-For: 203.0.113.$i" "$API/api/v1/cryptocurrencies/trending" | grep -i '^ratelimit:'
done
```

1. The remaining count (`r=`) must go down on every request, even though each one claims a different address. If it stays at the top, the value is too high: lower it.
2. Run one request from another network (for example a phone on mobile data). Its count must start near the top. If it continues the first network's count, the value is too low: raise it by 1 and repeat both steps.

Use the highest value that passes step 1 and also passes step 2. Then record it in `render.yaml`.

## Rollback

- **Render:** service → Events → an earlier deploy → Rollback. This turns automatic deploys off; turn them on again after the fix.
- **Cloudflare Pages:** project → Deployments → an earlier deployment → Rollback.
- **Database:** migrations are forward-only. They must stay compatible with the previous version, so rolling back the API never needs a schema change.

## Monitoring

- The hourly job is also the uptime check: a failed run makes GitHub email the owner.
- Logs: Render's dashboard. Search by `requestId`, which the API also returns in `X-Request-Id`.
- Usage: the CoinGecko dashboard (10,000 calls a month), Render (750 hours a month for the whole workspace), Neon (100 compute hours a month).

## Taking It Offline

CoinGecko's terms require deleting the stored data promptly when the use ends ([ADR-003](../architecture/decisions/ADR-003-coingecko-terms.md)):

1. Set the GitHub variable `SNAPSHOT_ENABLED` to `false`.
2. Delete the Neon project (or run `TRUNCATE snapshot_run CASCADE` as the owner).
3. Suspend the Render service, delete the Pages project, and revoke the CoinGecko key.
