import request from 'supertest';
import { Pool } from 'pg';
import { createApp } from '../src/app';
import { hourSlot, toDecimalString } from '../src/services/snapshot-service';
import { createTestApp, testConfig } from './helpers/test-app';

describe('snapshot feature without a database', () => {
  it('answers 503 SNAPSHOTS_UNAVAILABLE on the history endpoint', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/api/v1/cryptocurrencies/bitcoin/snapshots');

    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ code: 'SNAPSHOTS_UNAVAILABLE' });
  });

  it('has no job endpoint', async () => {
    const { app } = createTestApp();
    const res = await request(app).post('/internal/jobs/market-snapshot').set('Authorization', 'Bearer x');
    expect(res.status).toBe(404);
  });
});

/** Not a credential: a placeholder of the minimum length, built so scanners do not flag it. */
const FAKE_TOKEN = 'x'.repeat(32);

describe('snapshot job endpoint', () => {
  // The pool connects lazily; these requests are rejected before any query.
  const pool = new Pool({ connectionString: 'postgres://nobody@127.0.0.1:1/none' });
  afterAll(() => pool.end());

  it('does not exist when a database is configured but no token is', async () => {
    const app = createApp({ config: testConfig({ DATABASE_URL: 'postgres://db.example/x' }), pool });
    expect((await request(app).post('/internal/jobs/market-snapshot')).status).toBe(404);
  });

  it.each([
    ['no Authorization header', undefined],
    ['another scheme', 'Basic dXNlcjpwYXNz'],
    ['an empty bearer token', 'Bearer '],
    ['a token prefix', 'Bearer 0123456789abcdef'],
  ])('rejects %s with a generic 401', async (_label, header) => {
    const app = createApp({
      config: testConfig({ DATABASE_URL: 'postgres://db.example/x', SNAPSHOT_JOB_TOKEN: FAKE_TOKEN }),
      pool,
    });
    const req = request(app).post('/internal/jobs/market-snapshot');
    const res = await (header ? req.set('Authorization', header) : req);

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ code: 'UNAUTHORIZED', detail: 'Authentication is required.' });
  });

  it('accepts only POST', async () => {
    const app = createApp({
      config: testConfig({ DATABASE_URL: 'postgres://db.example/x', SNAPSHOT_JOB_TOKEN: FAKE_TOKEN }),
      pool,
    });
    expect((await request(app).get('/internal/jobs/market-snapshot')).status).toBe(404);
  });
});

describe('hourSlot', () => {
  it.each([
    ['2026-12-11T10:00:00.000Z', '2026-12-11T10:00:00.000Z'],
    ['2026-12-11T10:59:59.999Z', '2026-12-11T10:00:00.000Z'],
    ['2026-12-31T23:30:00.000Z', '2026-12-31T23:00:00.000Z'],
  ])('maps %s to %s', (instant, slot) => {
    expect(hourSlot(new Date(instant)).toISOString()).toBe(slot);
  });
});

describe('toDecimalString', () => {
  it.each([
    [64250.123456789, '64250.123456789'],
    [1.5e-7, '1.5e-7'],
    [0, '0'],
    [null, null],
    [undefined, null],
    [Number.NaN, null],
    [Number.POSITIVE_INFINITY, null],
    [-1, null],
  ])('converts %p to %p', (value, expected) => {
    expect(toDecimalString(value)).toBe(expected);
  });
});
