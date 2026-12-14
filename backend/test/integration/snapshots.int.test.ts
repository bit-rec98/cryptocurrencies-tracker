import { Express } from 'express';
import { Pool } from 'pg';
import request from 'supertest';
import { createApp } from '../../src/app';
import { UpstreamError } from '../../src/errors/app-error';
import { SnapshotRepository } from '../../src/repositories/snapshot-repository';
import { purgeExpiredSnapshots } from '../../src/services/snapshot-service';
import { coin } from '../fixtures';
import { createFakeCoinGecko, testConfig } from '../helpers/test-app';
import { createTestDatabase } from './db';

/** Not a credential: a placeholder that only the test app is configured with. */
const TOKEN = `test-token-${'x'.repeat(32)}`;
const NOW = new Date('2026-12-11T10:42:17.000Z');
const SLOT = '2026-12-11T10:00:00.000Z';

describe('market snapshots (PostgreSQL)', () => {
  let pool: Pool;
  let app: Express;
  let coinGecko: ReturnType<typeof createFakeCoinGecko>;
  let now: Date;

  /**
   * A new app, with a new CoinGecko fake and an empty market cache. The repository caches the
   * market list for 60 s, so simulated hours that follow each other need separate instances.
   */
  const buildApp = () => {
    coinGecko = createFakeCoinGecko();
    app = createApp({
      config: testConfig({ DATABASE_URL: 'postgres://unused/test', SNAPSHOT_JOB_TOKEN: TOKEN, SNAPSHOT_COIN_LIMIT: '3' }),
      httpClient: coinGecko.client,
      pool,
      clock: () => now,
    });
  };

  beforeEach(async () => {
    pool = await createTestDatabase();
    now = NOW;
    buildApp();
  });
  afterEach(async () => {
    await pool.end();
  });

  const capture = (token = TOKEN) =>
    request(app).post('/internal/jobs/market-snapshot').set('Authorization', `Bearer ${token}`);
  const count = async (table: string) => (await pool.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;

  describe('authorization', () => {
    it('rejects a request without a token', async () => {
      const res = await request(app).post('/internal/jobs/market-snapshot');
      expect(res.status).toBe(401);
      expect(res.headers['www-authenticate']).toBe('Bearer');
      expect(res.body).toMatchObject({ code: 'UNAUTHORIZED', detail: 'Authentication is required.' });
    });

    it('rejects a wrong token with the same response', async () => {
      const res = await capture(`wrong-token-${'x'.repeat(32)}`);
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ code: 'UNAUTHORIZED', detail: 'Authentication is required.' });
      expect(coinGecko.get).not.toHaveBeenCalled();
    });

    it('accepts the right token', async () => {
      coinGecko.on('/coins/markets', () => [coin()]);
      expect((await capture()).status).toBe(201);
    });
  });

  it('stores the top coins for the current hour with exact amounts and the currency code', async () => {
    coinGecko.on('/coins/markets', () => [
      coin({ id: 'bitcoin', current_price: 64250.123456789, market_cap: 1270000000000.456, total_volume: 31000000000.5, market_cap_rank: 1 }),
      coin({ id: 'tiny', current_price: 1.5e-7, market_cap: null, total_volume: null, market_cap_rank: null }),
    ]);

    const res = await capture();

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ status: 'captured', slot: SLOT, currency: 'USD', coinCount: 2, skippedCoins: 0, deletedRuns: 0 });
    expect(coinGecko.get).toHaveBeenCalledWith(expect.stringContaining('vs_currency=usd'));
    expect(coinGecko.get).toHaveBeenCalledWith(expect.stringContaining('per_page=3'));

    const { rows } = await pool.query(
      `SELECT coin_id, quote_currency, captured_at, trim_scale(price)::text AS price, market_cap::text, total_volume::text, market_cap_rank
       FROM market_snapshot ORDER BY coin_id`,
    );
    expect(rows).toEqual([
      { coin_id: 'bitcoin', quote_currency: 'USD', captured_at: new Date(SLOT), price: '64250.123456789', market_cap: '1270000000000.46', total_volume: '31000000000.50', market_cap_rank: 1 },
      { coin_id: 'tiny', quote_currency: 'USD', captured_at: new Date(SLOT), price: '0.00000015', market_cap: null, total_volume: null, market_cap_rank: null },
    ]);
  });

  it('rounds to the column scale half away from zero, in the database only', async () => {
    coinGecko.on('/coins/markets', () => [
      coin({ id: 'half-up', current_price: 5e-19, market_cap: 0.005 }),
      coin({ id: 'below-half', current_price: 4e-19, market_cap: 0.004 }),
    ]);

    await capture();

    const { rows } = await pool.query(`SELECT coin_id, price::text, market_cap::text FROM market_snapshot ORDER BY coin_id`);
    expect(rows).toEqual([
      { coin_id: 'below-half', price: '0.000000000000000000', market_cap: '0.00' },
      { coin_id: 'half-up', price: '0.000000000000000001', market_cap: '0.01' },
    ]);
  });

  it('skips coins without a usable price and keeps the others', async () => {
    coinGecko.on('/coins/markets', () => [coin({ id: 'bitcoin' }), coin({ id: 'no-price', current_price: null }), coin({ id: 'Bad/Id' })]);

    const res = await capture();

    expect(res.body.data).toMatchObject({ coinCount: 1, skippedCoins: 2 });
    expect(await count('market_snapshot')).toBe(1);
  });

  it('is idempotent: a second trigger in the same hour stores nothing', async () => {
    coinGecko.on('/coins/markets', () => [coin()]);
    await capture();
    now = new Date('2026-12-11T10:59:59.999Z');

    const res = await capture();

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ status: 'skipped', slot: SLOT, currency: 'USD', reason: 'already-captured' });
    expect(coinGecko.get).toHaveBeenCalledTimes(1);
    expect(await count('snapshot_run')).toBe(1);
    expect(await count('market_snapshot')).toBe(1);
  });

  it('stores one run when two triggers race', async () => {
    coinGecko.on('/coins/markets', () => [coin(), coin({ id: 'ethereum' })]);

    const results = await Promise.all([capture(), capture(), capture()]);

    expect(results.map((res) => res.body.data.status).sort()).toEqual(['captured', 'skipped', 'skipped']);
    expect(await count('snapshot_run')).toBe(1);
    expect(await count('market_snapshot')).toBe(2);
  });

  it('records an upstream failure as a failed run, and a retry in the same hour replaces it', async () => {
    coinGecko.on('/coins/markets', () => {
      throw new UpstreamError(503, 'UPSTREAM_RATE_LIMITED', 'The market data provider is limiting requests.', { retryAfterSeconds: 60 });
    });

    const failed = await capture();

    expect(failed.status).toBe(503);
    expect(failed.body.code).toBe('UPSTREAM_RATE_LIMITED');
    expect((await pool.query('SELECT status, error_code FROM snapshot_run')).rows).toEqual([
      { status: 'failed', error_code: 'UPSTREAM_RATE_LIMITED' },
    ]);

    coinGecko.on('/coins/markets', () => [coin()]);
    const retried = await capture();

    expect(retried.status).toBe(201);
    expect((await pool.query('SELECT status, error_code, coin_count FROM snapshot_run')).rows).toEqual([
      { status: 'succeeded', error_code: null, coin_count: 1 },
    ]);
  });

  it('treats an empty market list as a failure', async () => {
    coinGecko.on('/coins/markets', () => []);

    const res = await capture();

    expect(res.status).toBe(502);
    expect((await pool.query('SELECT status, error_code FROM snapshot_run')).rows).toEqual([
      { status: 'failed', error_code: 'UPSTREAM_EMPTY' },
    ]);
  });

  describe('24-hour storage limit (ADR-003)', () => {
    const captureAt = async (at: string, respond: () => unknown = () => [coin()]) => {
      now = new Date(at);
      buildApp();
      coinGecko.on('/coins/markets', respond);
      return capture();
    };
    const slots = async () =>
      (await pool.query('SELECT slot_start FROM snapshot_run ORDER BY slot_start')).rows.map((row) => row.slot_start.toISOString());

    it('deletes slots before they are 24 hours old, with their snapshots', async () => {
      await captureAt('2026-12-10T10:07:00Z');
      await captureAt('2026-12-10T11:07:00Z');

      const res = await captureAt('2026-12-11T09:07:00Z');

      expect(res.body.data.deletedRuns).toBe(1);
      expect(await slots()).toEqual(['2026-12-10T11:00:00.000Z', '2026-12-11T09:00:00.000Z']);
      expect(await count('market_snapshot')).toBe(2);
    });

    it('deletes expired data even when the capture fails', async () => {
      await captureAt('2026-12-09T10:07:00Z');

      const res = await captureAt('2026-12-11T10:07:00Z', () => []);

      expect(res.status).toBe(502);
      expect(await count('market_snapshot')).toBe(0);
    });

    it('deletes expired data at startup, without a capture', async () => {
      await captureAt('2026-12-09T10:07:00Z');
      expect(await purgeExpiredSnapshots(new SnapshotRepository(pool), NOW)).toBe(1);
      expect(await count('market_snapshot')).toBe(0);
    });
  });

  describe('GET /api/v1/cryptocurrencies/:id/snapshots', () => {
    beforeEach(async () => {
      let price = 100;
      for (const at of ['2026-12-10T12:00:00Z', '2026-12-11T09:00:00Z', '2026-12-11T10:00:00Z']) {
        now = new Date(at);
        price += 0.5;
        buildApp();
        coinGecko.on('/coins/markets', () => [coin({ id: 'bitcoin', current_price: price }), coin({ id: 'ethereum' })]);
        await capture();
      }
      now = new Date('2026-12-11T10:30:00Z');
    });

    it('returns the last 24 hours by default, oldest first, as decimal strings in USD', async () => {
      const res = await request(app).get('/api/v1/cryptocurrencies/bitcoin/snapshots');

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        coinId: 'bitcoin',
        currency: 'USD',
        from: '2026-12-10T10:30:00.000Z',
        to: '2026-12-11T10:30:00.000Z',
      });
      expect(res.body.data.snapshots).toEqual([
        { capturedAt: '2026-12-10T12:00:00.000Z', price: '100.5', marketCap: '1270000000000', totalVolume: '31000000000', marketCapRank: 1 },
        { capturedAt: '2026-12-11T09:00:00.000Z', price: '101', marketCap: '1270000000000', totalVolume: '31000000000', marketCapRank: 1 },
        { capturedAt: '2026-12-11T10:00:00.000Z', price: '101.5', marketCap: '1270000000000', totalVolume: '31000000000', marketCapRank: 1 },
      ]);
    });

    it('honours hours', async () => {
      const res = await request(app).get('/api/v1/cryptocurrencies/bitcoin/snapshots?hours=2');
      expect(res.body.data.snapshots.map((s: { price: string }) => s.price)).toEqual(['101', '101.5']);
    });

    it('returns an empty list for a coin without snapshots', async () => {
      const res = await request(app).get('/api/v1/cryptocurrencies/dogecoin/snapshots');
      expect(res.status).toBe(200);
      expect(res.body.data.snapshots).toEqual([]);
    });

    it.each(['hours=0', 'hours=25', 'hours=abc', 'days=7', 'currency=eur'])('rejects %s', async (query) => {
      const res = await request(app).get(`/api/v1/cryptocurrencies/bitcoin/snapshots?${query}`);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });
  });
});
