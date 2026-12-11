import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Pool } from 'pg';
import { MIGRATIONS_DIR, migrate } from '../../src/db/migrate';
import { createTestDatabase } from './db';

describe('migrations', () => {
  let pool: Pool;

  beforeEach(async () => {
    pool = await createTestDatabase({ migrate: false });
  });
  afterEach(async () => {
    await pool.end();
  });

  it('apply to an empty database, then do nothing on a second run', async () => {
    expect(await migrate(pool)).toEqual(['0001']);
    expect(await migrate(pool)).toEqual([]);

    const { rows } = await pool.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`,
    );
    expect(rows.map((row) => row.table_name)).toEqual(['market_snapshot', 'schema_migration', 'snapshot_run']);
  });

  it('refuse to run when an applied migration was edited', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'migrations-'));
    try {
      await cp(MIGRATIONS_DIR, dir, { recursive: true });
      await migrate(pool, dir);
      await writeFile(path.join(dir, '0001_create_market_snapshots.sql'), '-- edited\nSELECT 1;');

      await expect(migrate(pool, dir)).rejects.toThrow('Migration 0001_create_market_snapshots changed after it was applied.');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('roll back a failing migration completely', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'migrations-'));
    try {
      await writeFile(path.join(dir, '0001_broken.sql'), 'CREATE TABLE half_done (id int); SELECT no_such_function();');

      await expect(migrate(pool, dir)).rejects.toThrow();
      const { rowCount } = await pool.query(`SELECT 1 FROM information_schema.tables WHERE table_name = 'half_done'`);
      expect(rowCount).toBe(0);
      expect((await pool.query('SELECT count(*)::int AS n FROM schema_migration')).rows[0].n).toBe(0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('let only one of two concurrent runs apply the migrations', async () => {
    const results = await Promise.all([migrate(pool), migrate(pool)]);
    expect(results.flat()).toEqual(['0001']);
  });
});

describe('schema constraints', () => {
  let pool: Pool;
  let runId: string;

  beforeAll(async () => {
    pool = await createTestDatabase();
    const run = await pool.query(
      `INSERT INTO snapshot_run (slot_start, quote_currency, status) VALUES ('2026-12-11T10:00:00Z', 'USD', 'succeeded') RETURNING id`,
    );
    runId = run.rows[0].id;
  });
  afterAll(async () => {
    await pool.end();
  });

  const insertSnapshot = (overrides: Record<string, unknown>) => {
    const row = { coin_id: 'bitcoin', quote_currency: 'USD', price: '1', market_cap_rank: 1, ...overrides };
    return pool.query(
      `INSERT INTO market_snapshot (run_id, captured_at, coin_id, quote_currency, price, market_cap_rank)
       VALUES ($1, '2026-12-11T10:00:00Z', $2, $3, $4, $5)`,
      [runId, row.coin_id, row.quote_currency, row.price, row.market_cap_rank],
    );
  };

  it.each([
    ['a lowercase currency code', { quote_currency: 'usd' }, 'market_snapshot_quote_currency_ck'],
    ['a negative price', { price: '-0.01' }, 'market_snapshot_price_ck'],
    ['a coin id with a slash', { coin_id: '../x' }, 'market_snapshot_coin_id_ck'],
    ['a zero rank', { market_cap_rank: 0 }, 'market_snapshot_market_cap_rank_ck'],
  ])('reject %s', async (_label, overrides, constraint) => {
    await expect(insertSnapshot(overrides)).rejects.toMatchObject({ constraint });
  });

  it('reject a failed run without an error code', async () => {
    await expect(
      pool.query(`INSERT INTO snapshot_run (slot_start, quote_currency, status) VALUES (now(), 'USD', 'failed')`),
    ).rejects.toMatchObject({ constraint: 'snapshot_run_error_code_ck' });
  });

  it('reject a second snapshot of the same coin, currency and time', async () => {
    await insertSnapshot({ coin_id: 'ethereum' });
    await expect(insertSnapshot({ coin_id: 'ethereum' })).rejects.toMatchObject({
      constraint: 'market_snapshot_coin_id_quote_currency_captured_at_uq',
    });
  });
});
