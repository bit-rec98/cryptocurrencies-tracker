/**
 * Production build for Cloudflare Pages: `npm run build:pages`.
 * Needs API_ORIGIN, the backend's origin, for example https://crypto-tracker-api.onrender.com.
 * It is compiled into the bundle and allowed in the Content-Security-Policy.
 */
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const apiOrigin = process.env.API_ORIGIN ?? '';
let parsed;
try {
  parsed = new URL(apiOrigin);
} catch {
  // Reported below.
}
if (parsed?.protocol !== 'https:' || parsed.origin !== apiOrigin) {
  console.error(`API_ORIGIN must be an https origin without a path or trailing slash; got "${apiOrigin}".`);
  process.exit(1);
}

const root = fileURLToPath(new URL('..', import.meta.url));
const build = spawnSync('npx', ['ng', 'build', '--define', `BUILD_API_BASE_URL='${apiOrigin}/api/v1'`], {
  cwd: root,
  stdio: 'inherit',
});
if (build.status !== 0) process.exit(build.status ?? 1);

const csp = [
  "default-src 'none'",
  "script-src 'self'",
  // Angular adds component styles as <style> elements at run time.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://*.coingecko.com",
  `connect-src ${apiOrigin}`,
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

// Cloudflare Pages reads this file from the output directory.
writeFileSync(
  new URL('../dist/frontend/browser/_headers', import.meta.url),
  `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), geolocation=(), microphone=(), payment=()
`,
);
console.log(`Built for ${apiOrigin}; wrote _headers.`);
