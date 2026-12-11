import { Pool } from 'pg';
import { ISnapshotRepository } from '../interfaces/isnapshot-repository';
import { SnapshotInput, SnapshotPoint } from '../models/snapshot';

/**
 * PostgreSQL access for market snapshots. Every statement is parameterized. Amounts go in and
 * out as decimal strings; `trim_scale` drops the zero padding of the numeric columns.
 */
export class SnapshotRepository implements ISnapshotRepository {
  constructor(private readonly pool: Pool) {}

  async hasSucceededRun(slotStart: Date, currency: string): Promise<boolean> {
    const { rowCount } = await this.pool.query(
      `SELECT 1 FROM snapshot_run WHERE slot_start = $1 AND quote_currency = $2 AND status = 'succeeded'`,
      [slotStart, currency],
    );
    return rowCount === 1;
  }

  async saveSucceededRun(slotStart: Date, currency: string, snapshots: SnapshotInput[]): Promise<boolean> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // A concurrent run for the same slot waits on the row lock here, then finds it
      // succeeded and returns no row: at-least-once triggers store each slot once.
      const run = await client.query<{ id: string }>(
        `INSERT INTO snapshot_run (slot_start, quote_currency, status, coin_count)
         VALUES ($1, $2, 'succeeded', $3)
         ON CONFLICT ON CONSTRAINT snapshot_run_slot_start_quote_currency_uq DO UPDATE
           SET status = 'succeeded', coin_count = EXCLUDED.coin_count, error_code = NULL, updated_at = now()
           WHERE snapshot_run.status = 'failed'
         RETURNING id`,
        [slotStart, currency, snapshots.length],
      );
      if (run.rowCount !== 1) {
        await client.query('ROLLBACK');
        return false;
      }

      await client.query(
        `INSERT INTO market_snapshot
           (run_id, captured_at, quote_currency, coin_id, price, market_cap, total_volume, market_cap_rank)
         SELECT $1, $2, $3, s.coin_id, s.price, s.market_cap, s.total_volume, s.market_cap_rank
         FROM unnest($4::text[], $5::numeric[], $6::numeric[], $7::numeric[], $8::integer[])
           AS s (coin_id, price, market_cap, total_volume, market_cap_rank)
         ON CONFLICT ON CONSTRAINT market_snapshot_coin_id_quote_currency_captured_at_uq DO UPDATE
           SET run_id = EXCLUDED.run_id, price = EXCLUDED.price, market_cap = EXCLUDED.market_cap,
               total_volume = EXCLUDED.total_volume, market_cap_rank = EXCLUDED.market_cap_rank,
               updated_at = now()`,
        [
          run.rows[0].id,
          slotStart,
          currency,
          snapshots.map((s) => s.coinId),
          snapshots.map((s) => s.price),
          snapshots.map((s) => s.marketCap),
          snapshots.map((s) => s.totalVolume),
          snapshots.map((s) => s.marketCapRank),
        ],
      );
      await client.query('COMMIT');
      return true;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async recordFailedRun(slotStart: Date, currency: string, errorCode: string): Promise<void> {
    await this.pool.query(
      `INSERT INTO snapshot_run (slot_start, quote_currency, status, error_code)
       VALUES ($1, $2, 'failed', $3)
       ON CONFLICT ON CONSTRAINT snapshot_run_slot_start_quote_currency_uq DO UPDATE
         SET error_code = EXCLUDED.error_code, updated_at = now()
         WHERE snapshot_run.status = 'failed'`,
      [slotStart, currency, errorCode],
    );
  }

  async deleteRunsBefore(cutoff: Date): Promise<number> {
    const { rowCount } = await this.pool.query('DELETE FROM snapshot_run WHERE slot_start < $1', [cutoff]);
    return rowCount ?? 0;
  }

  async listForCoin(coinId: string, currency: string, from: Date, to: Date): Promise<SnapshotPoint[]> {
    const { rows } = await this.pool.query<{
      captured_at: Date;
      price: string;
      market_cap: string | null;
      total_volume: string | null;
      market_cap_rank: number | null;
    }>(
      `SELECT captured_at, trim_scale(price)::text AS price, trim_scale(market_cap)::text AS market_cap,
              trim_scale(total_volume)::text AS total_volume, market_cap_rank
       FROM market_snapshot
       WHERE coin_id = $1 AND quote_currency = $2 AND captured_at >= $3 AND captured_at < $4
       ORDER BY captured_at`,
      [coinId, currency, from, to],
    );
    return rows.map((row) => ({
      capturedAt: row.captured_at.toISOString(),
      price: row.price,
      marketCap: row.market_cap,
      totalVolume: row.total_volume,
      marketCapRank: row.market_cap_rank,
    }));
  }
}
