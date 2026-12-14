import { AppError, UpstreamError, ValidationError } from '../errors/app-error';
import { ICryptocurrencyRepository } from '../interfaces/icryptocurrency-repository';
import { ISnapshotRepository } from '../interfaces/isnapshot-repository';
import { SNAPSHOT_HISTORY_MAX_HOURS, SNAPSHOT_PURGE_AFTER_HOURS, isValidCoinId } from '../domain/constants';
import { Cryptocurrency } from '../models/cryptocurrency';
import { CaptureResult, SnapshotHistory, SnapshotInput } from '../models/snapshot';
import { logger } from '../utils/logger';

/** Snapshots are quoted in US dollars only, for now (ADR-002). ISO 4217 code. */
export const SNAPSHOT_CURRENCY = 'USD';

const HOUR_MS = 3_600_000;

export interface SnapshotOptions {
  coinLimit: number;
}

/**
 * The start of the UTC hour containing `instant`. Unix time has no leap seconds and UTC has
 * no daylight saving time, so an hour is always 3,600,000 ms here.
 */
export const hourSlot = (instant: Date): Date => new Date(Math.floor(instant.getTime() / HOUR_MS) * HOUR_MS);

/**
 * A JSON number as a decimal string for a numeric column. `String()` gives the shortest
 * representation that round-trips (possibly in exponent form, which PostgreSQL accepts), so
 * no float arithmetic happens here. Rounding to the column scale happens once, in the
 * database (numeric rounds half away from zero).
 */
export const toDecimalString = (value: number | null | undefined): string | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? String(value) : null;

const toSnapshotInput = (coin: Cryptocurrency): SnapshotInput | null => {
  const price = toDecimalString(coin.current_price);
  if (price === null || !isValidCoinId(coin.id)) return null;
  const rank = coin.market_cap_rank;
  return {
    coinId: coin.id,
    price,
    marketCap: toDecimalString(coin.market_cap),
    totalVolume: toDecimalString(coin.total_volume),
    marketCapRank: typeof rank === 'number' && Number.isInteger(rank) && rank > 0 ? rank : null,
  };
};

/**
 * Deletes the runs that reached the storage limit, with their snapshots. Called before every
 * capture and when the server starts, in case the schedule stopped for a while.
 */
export const purgeExpiredSnapshots = (snapshots: ISnapshotRepository, now: Date): Promise<number> =>
  snapshots.deleteRunsBefore(new Date(now.getTime() - SNAPSHOT_PURGE_AFTER_HOURS * HOUR_MS));

export class SnapshotService {
  constructor(
    private readonly snapshots: ISnapshotRepository,
    private readonly market: ICryptocurrencyRepository,
    private readonly options: SnapshotOptions,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  /**
   * Captures the top coins for the current hour. Idempotent: a second call in the same hour,
   * or a concurrent one, stores nothing. A failure is recorded as a failed run and rethrown,
   * so the caller (the scheduler) sees it; the next trigger in the same hour retries.
   */
  async capture(): Promise<CaptureResult> {
    const slot = hourSlot(this.clock());
    const base = { slot: slot.toISOString(), currency: SNAPSHOT_CURRENCY };

    // First, so that expired data goes even when the capture is skipped or fails.
    const deletedRuns = await purgeExpiredSnapshots(this.snapshots, this.clock());

    if (await this.snapshots.hasSucceededRun(slot, SNAPSHOT_CURRENCY)) {
      return { ...base, status: 'skipped', reason: 'already-captured' };
    }

    let coins: Cryptocurrency[];
    try {
      coins = await this.market.getAllCryptocurrencies(1, this.options.coinLimit, SNAPSHOT_CURRENCY.toLowerCase());
    } catch (error) {
      const code = error instanceof AppError ? error.code : 'INTERNAL_ERROR';
      await this.snapshots.recordFailedRun(slot, SNAPSHOT_CURRENCY, code);
      logger.warn('Market snapshot failed', { ...base, errorCode: code });
      throw error;
    }

    const inputs = coins.map(toSnapshotInput).filter((input): input is SnapshotInput => input !== null);
    if (inputs.length === 0) {
      // An empty market list is a provider fault, not a successful capture of nothing.
      await this.snapshots.recordFailedRun(slot, SNAPSHOT_CURRENCY, 'UPSTREAM_EMPTY');
      logger.warn('Market snapshot failed', { ...base, errorCode: 'UPSTREAM_EMPTY', received: coins.length });
      throw new UpstreamError(502, 'UPSTREAM_UNAVAILABLE', 'The market data provider returned no usable data.');
    }
    const saved = await this.snapshots.saveSucceededRun(slot, SNAPSHOT_CURRENCY, inputs);
    if (!saved) {
      return { ...base, status: 'skipped', reason: 'already-captured' };
    }

    const result: CaptureResult = {
      ...base,
      status: 'captured',
      coinCount: inputs.length,
      skippedCoins: coins.length - inputs.length,
      deletedRuns,
    };
    logger.info('Market snapshot captured', result);
    return result;
  }

  /** The stored snapshots of one coin over the last `hours` hours, oldest first. */
  async history(coinId: string, hours: number): Promise<SnapshotHistory> {
    if (!isValidCoinId(coinId)) {
      throw new ValidationError('The coin id is not valid.');
    }
    if (!Number.isInteger(hours) || hours < 1 || hours > SNAPSHOT_HISTORY_MAX_HOURS) {
      throw new ValidationError(`"hours" must be between 1 and ${SNAPSHOT_HISTORY_MAX_HOURS}.`);
    }
    const to = this.clock();
    const from = new Date(to.getTime() - hours * HOUR_MS);
    const snapshots = await this.snapshots.listForCoin(coinId, SNAPSHOT_CURRENCY, from, to);
    return { coinId, currency: SNAPSHOT_CURRENCY, from: from.toISOString(), to: to.toISOString(), snapshots };
  }
}
