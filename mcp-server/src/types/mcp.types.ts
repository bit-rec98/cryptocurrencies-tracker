import { z } from 'zod';

export const CURRENCIES = ['usd', 'eur', 'btc', 'eth', 'gbp', 'jpy', 'cad', 'aud'] as const;
export const CHART_DAYS = [1, 7, 14, 30, 90, 180, 365] as const;

/**
 * CoinGecko coin ids, the same rule the backend enforces: lowercase letters and digits with
 * single `-`, `_` or `.` separators. Keeps tool input from changing the backend request path.
 */
const coinId = z
  .string()
  .max(100)
  .regex(/^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/, 'Must be a CoinGecko coin id such as "bitcoin" or "usd-coin"')
  .describe('CoinGecko coin id, for example "bitcoin" or "usd-coin". Use search_cryptocurrencies to find it.');

const currency = z.enum(CURRENCIES).default('usd').describe('Currency for prices and market values');

/*
 * Tool input shapes. McpServer validates arguments against them and publishes them to clients
 * as JSON Schema, so the validation and the advertised schema cannot drift apart.
 */
export const GetTopCryptosShape = {
  page: z.number().int().min(1).max(10000).default(1).describe('Page number, starting at 1'),
  limit: z.number().int().min(1).max(250).default(50).describe('Coins per page (1 to 250)'),
  currency,
};

export const GetCryptoDetailsShape = { id: coinId, currency };

export const GetCryptoChartShape = {
  id: coinId,
  days: z.literal(CHART_DAYS).default(7).describe('Time range in days'),
  currency,
};

export const SearchCryptosShape = {
  query: z.string().trim().min(2).max(100).describe('Coin name or symbol (2 to 100 characters)'),
};

export const GetTopCryptosArgsSchema = z.strictObject(GetTopCryptosShape);
export const GetCryptoDetailsArgsSchema = z.strictObject(GetCryptoDetailsShape);
export const GetCryptoChartArgsSchema = z.strictObject(GetCryptoChartShape);
export const SearchCryptosArgsSchema = z.strictObject(SearchCryptosShape);

export type GetTopCryptosArgs = z.infer<typeof GetTopCryptosArgsSchema>;
export type GetCryptoDetailsArgs = z.infer<typeof GetCryptoDetailsArgsSchema>;
export type GetCryptoChartArgs = z.infer<typeof GetCryptoChartArgsSchema>;
export type SearchCryptosArgs = z.infer<typeof SearchCryptosArgsSchema>;
