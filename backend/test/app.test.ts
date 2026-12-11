import request from 'supertest';
import { AxiosError, AxiosHeaders } from 'axios';
import { toUpstreamError } from '../src/utils/http-client';
import { createTestApp } from './helpers/test-app';

const PROBLEM_JSON = /application\/problem\+json/;

const coin = (id: string) => ({ id, symbol: id.slice(0, 3), name: id, market_data: { current_price: { usd: 1 } } });

/** Builds the error the real HTTP client would throw for an upstream response. */
const upstreamFailure = (status: number, headers: Record<string, string> = {}) =>
  toUpstreamError(
    new AxiosError('Request failed', 'ERR_BAD_RESPONSE', undefined, undefined, {
      status,
      statusText: 'Upstream',
      headers,
      config: { headers: new AxiosHeaders() },
      data: { error: 'secret upstream detail' },
    }),
  );

describe('health endpoints', () => {
  it('reports liveness on /health and /health/live', async () => {
    const { app } = createTestApp();
    for (const path of ['/health', '/health/live']) {
      const res = await request(app).get(path).expect(200);
      expect(res.body.status).toBe('UP');
    }
  });

  it('reports readiness, and 503 while shutting down', async () => {
    const { app } = createTestApp();
    await request(app).get('/health/ready').expect(200, /READY/);

    app.locals.shuttingDown = true;
    const res = await request(app).get('/health/ready').expect(503);
    expect(res.body.status).toBe('SHUTTING_DOWN');
  });
});

describe('request id', () => {
  it('generates an X-Request-Id and includes it in problem responses', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/nope').expect(404);
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
  });

  it('reuses a well-formed incoming X-Request-Id and replaces a malformed one', async () => {
    const { app } = createTestApp();
    await request(app).get('/health').set('X-Request-Id', 'abc-123').expect('X-Request-Id', 'abc-123');
    const res = await request(app).get('/health').set('X-Request-Id', 'bad id <script>');
    expect(res.headers['x-request-id']).not.toBe('bad id <script>');
  });
});

describe('GET /api/v1/cryptocurrencies', () => {
  it('returns a page with count and hasMore', async () => {
    const { app, coinGecko } = createTestApp();
    coinGecko.on('/coins/markets', () => [coin('bitcoin'), coin('ethereum')]);

    const res = await request(app).get('/api/v1/cryptocurrencies?limit=2&page=3&currency=EUR').expect(200);

    expect(res.body).toMatchObject({ success: true, pagination: { page: 3, limit: 2, count: 2, hasMore: true } });
    expect(coinGecko.get).toHaveBeenCalledWith(expect.stringContaining('vs_currency=eur'));
    expect(coinGecko.get).toHaveBeenCalledWith(expect.stringContaining('per_page=2&page=3'));
  });

  it('applies defaults and reports hasMore=false on a short page', async () => {
    const { app, coinGecko } = createTestApp();
    coinGecko.on('/coins/markets', () => [coin('bitcoin')]);

    const res = await request(app).get('/api/v1/cryptocurrencies').expect(200);

    expect(res.body.pagination).toEqual({ page: 1, limit: 50, count: 1, hasMore: false });
  });

  it.each([
    ['limit=0', 'limit'],
    ['limit=251', 'limit'],
    ['page=0', 'page'],
    ['page=abc', 'page'],
    ['currency=xyz', 'currency'],
    ['unexpected=1', 'unexpected'],
  ])('rejects %s with a 400 problem naming the field', async (query, field) => {
    const { app, coinGecko } = createTestApp();

    const res = await request(app).get(`/api/v1/cryptocurrencies?${query}`).expect(400).expect('Content-Type', PROBLEM_JSON);

    expect(res.body).toMatchObject({
      type: 'about:blank',
      title: 'Bad Request',
      status: 400,
      code: 'VALIDATION_ERROR',
      instance: '/api/v1/cryptocurrencies',
    });
    expect(res.body.errors).toEqual([expect.objectContaining({ location: 'query', field })]);
    expect(coinGecko.get).not.toHaveBeenCalled();
  });
});

describe('GET /api/v1/cryptocurrencies/:id', () => {
  it('returns the coin details', async () => {
    const { app, coinGecko } = createTestApp();
    coinGecko.on('/coins/usd-coin', () => coin('usd-coin'));

    const res = await request(app).get('/api/v1/cryptocurrencies/usd-coin').expect(200);

    expect(res.body.data).toMatchObject({ id: 'usd-coin', current_price: 1 });
  });

  it.each(['BTC!', '-bitcoin', 'a..b', 'x'.repeat(101)])('rejects the id %p before calling upstream', async (id) => {
    const { app, coinGecko } = createTestApp();

    const res = await request(app).get(`/api/v1/cryptocurrencies/${encodeURIComponent(id)}`).expect(400);

    expect(res.body.errors[0]).toMatchObject({ location: 'params', field: 'id' });
    expect(coinGecko.get).not.toHaveBeenCalled();
  });

  it('never sends a dot-segment id upstream', async () => {
    const { app, coinGecko } = createTestApp();
    // Both forms are normalized to /api/v1 before routing, so no coin route matches.
    await request(app).get('/api/v1/cryptocurrencies/..').expect(404);
    await request(app).get('/api/v1/cryptocurrencies/%2e%2e').expect(404);
    expect(coinGecko.get).not.toHaveBeenCalled();
  });

  it('rejects an unsupported currency with 400, not 500', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/api/v1/cryptocurrencies/bitcoin?currency=xxx').expect(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('maps an upstream 404 to COIN_NOT_FOUND', async () => {
    const { app, coinGecko } = createTestApp();
    coinGecko.on('/coins/', () => {
      throw upstreamFailure(404);
    });

    const res = await request(app).get('/api/v1/cryptocurrencies/not-a-coin').expect(404);

    expect(res.body).toMatchObject({ code: 'COIN_NOT_FOUND', detail: 'No cryptocurrency found with id "not-a-coin".' });
  });
});

describe('GET /api/v1/cryptocurrencies/:id/chart', () => {
  it('rejects unsupported days', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/api/v1/cryptocurrencies/bitcoin/chart?days=2').expect(400);
    expect(res.body.errors[0]).toMatchObject({ field: 'days' });
  });

  it('passes valid days and currency upstream', async () => {
    const { app, coinGecko } = createTestApp();
    coinGecko.on('/coins/bitcoin/market_chart', () => ({ prices: [], market_caps: [], total_volumes: [] }));

    await request(app).get('/api/v1/cryptocurrencies/bitcoin/chart?days=30&currency=gbp').expect(200);

    expect(coinGecko.get).toHaveBeenCalledWith('/coins/bitcoin/market_chart?vs_currency=gbp&days=30');
  });
});

describe('GET /api/v1/cryptocurrencies/search', () => {
  it('requires q with at least two characters', async () => {
    const { app } = createTestApp();
    await request(app).get('/api/v1/cryptocurrencies/search').expect(400);
    await request(app).get('/api/v1/cryptocurrencies/search?q=%20b%20').expect(400);
  });

  it('caps the number of results at 25', async () => {
    const { app, coinGecko } = createTestApp();
    coinGecko.on('/search', () => ({
      coins: Array.from({ length: 40 }, (_, i) => ({ id: `coin-${i}` })),
    }));

    const res = await request(app).get('/api/v1/cryptocurrencies/search?q=coin').expect(200);

    expect(res.body.data).toHaveLength(25);
  });
});

describe('upstream failures', () => {
  it.each([
    [429, 503, 'UPSTREAM_RATE_LIMITED'],
    [500, 502, 'UPSTREAM_UNAVAILABLE'],
    [401, 502, 'UPSTREAM_UNAVAILABLE'],
  ])('maps upstream %i to %i %s without leaking the upstream body', async (upstream, status, code) => {
    const { app, coinGecko } = createTestApp();
    coinGecko.on('/search/trending', () => {
      throw upstreamFailure(upstream, { 'retry-after': '30' });
    });

    const res = await request(app).get('/api/v1/cryptocurrencies/trending').expect(status);

    expect(res.body.code).toBe(code);
    expect(JSON.stringify(res.body)).not.toContain('secret upstream detail');
    if (upstream === 429) expect(res.headers['retry-after']).toBe('30');
  });

  it('returns a generic 500 for unexpected errors', async () => {
    const { app, coinGecko } = createTestApp();
    coinGecko.on('/search/trending', () => {
      throw new Error('database password is hunter2');
    });

    const res = await request(app).get('/api/v1/cryptocurrencies/trending').expect(500);

    expect(res.body).toMatchObject({ code: 'INTERNAL_ERROR', detail: 'An unexpected error occurred.' });
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
  });
});

describe('rate limiting', () => {
  it('answers 429 with a problem body once the limit is reached', async () => {
    const { app, coinGecko } = createTestApp({ RATE_LIMIT_MAX: '2' });
    coinGecko.on('/search/trending', () => ({ coins: [] }));

    await request(app).get('/api/v1/cryptocurrencies/trending').expect(200);
    await request(app).get('/api/v1/cryptocurrencies/trending').expect(200);
    const res = await request(app).get('/api/v1/cryptocurrencies/trending').expect(429).expect('Content-Type', PROBLEM_JSON);

    expect(res.body.code).toBe('RATE_LIMITED');
  });

  it('does not rate-limit health checks', async () => {
    const { app } = createTestApp({ RATE_LIMIT_MAX: '1' });
    for (let i = 0; i < 3; i++) await request(app).get('/health').expect(200);
  });

  it('limits per client IP from X-Forwarded-For when TRUST_PROXY is set', async () => {
    const { app, coinGecko } = createTestApp({ RATE_LIMIT_MAX: '1', TRUST_PROXY: '1' });
    coinGecko.on('/search/trending', () => ({ coins: [] }));
    const call = (ip: string) => request(app).get('/api/v1/cryptocurrencies/trending').set('X-Forwarded-For', ip);

    await call('203.0.113.1').expect(200);
    await call('203.0.113.2').expect(200);
    await call('203.0.113.1').expect(429);
  });
});

describe('CORS', () => {
  it('allows only the configured origins', async () => {
    const { app } = createTestApp({ CORS_ORIGIN: 'https://tracker.example,http://localhost:4200' });

    const allowed = await request(app).get('/health').set('Origin', 'https://tracker.example');
    expect(allowed.headers['access-control-allow-origin']).toBe('https://tracker.example');

    const denied = await request(app).get('/health').set('Origin', 'https://evil.example');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('unknown routes', () => {
  it('return a 404 problem', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/api/v1/unknown?x=1').expect(404).expect('Content-Type', PROBLEM_JSON);
    expect(res.body).toMatchObject({ code: 'ROUTE_NOT_FOUND', instance: '/api/v1/unknown' });
  });
});
