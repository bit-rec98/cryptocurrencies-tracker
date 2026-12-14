/** Business rules shared by request validation and the service layer. */

export const SUPPORTED_CURRENCIES = ['usd', 'eur', 'btc', 'eth', 'gbp', 'jpy', 'cad', 'aud'] as const;
export type Currency = (typeof SUPPORTED_CURRENCIES)[number];
export const DEFAULT_CURRENCY: Currency = 'usd';

export const CHART_DAYS = [1, 7, 14, 30, 90, 180, 365] as const;
export type ChartDays = (typeof CHART_DAYS)[number];
export const DEFAULT_CHART_DAYS: ChartDays = 7;

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_LIMIT = 50;
export const MAX_PAGE_LIMIT = 250;

export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 100;
export const SEARCH_MAX_RESULTS = 25;

/**
 * CoinGecko's API terms (clause 6.1) require stored data to be refreshed at least every 24 hours.
 * A constant, not a setting: keeping data longer needs CoinGecko's written permission (ADR-003).
 */
export const SNAPSHOT_HISTORY_MAX_HOURS = 24;
/** The purge runs about once an hour, so it removes slots one hour early to stay within the limit. */
export const SNAPSHOT_PURGE_AFTER_HOURS = SNAPSHOT_HISTORY_MAX_HOURS - 1;

/**
 * CoinGecko coin ids: lowercase letters and digits, with single `-`, `_` or `.` separators
 * (for example `bitcoin`, `usd-coin`, `wrapped-steth`). Rejecting `/`, leading dots and `..`
 * keeps user input from changing the path of the upstream request.
 */
export const COIN_ID_PATTERN = /^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/;
export const COIN_ID_MAX_LENGTH = 100;

export const isSupportedCurrency = (value: string): value is Currency =>
  (SUPPORTED_CURRENCIES as readonly string[]).includes(value);

export const isChartDays = (value: number): value is ChartDays =>
  (CHART_DAYS as readonly number[]).includes(value);

export const isValidCoinId = (value: string): boolean =>
  value.length <= COIN_ID_MAX_LENGTH && COIN_ID_PATTERN.test(value);
