import { z } from 'zod';

/**
 * CoinGecko coin ids, the same rule the backend enforces: lowercase letters and digits with
 * single `-`, `_` or `.` separators. Keeps tool input from changing the backend request path.
 */
const coinId = z
  .string()
  .max(100)
  .regex(/^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/, 'Must be a CoinGecko coin id such as "bitcoin" or "usd-coin"');

// MCP Tool argument schemas
export const GetTopCryptosArgsSchema = z.object({
  page: z.number().min(1).default(1).optional(),
  limit: z.number().min(1).max(250).default(50).optional(),
  currency: z.enum(['usd', 'eur', 'btc', 'eth', 'gbp', 'jpy', 'cad', 'aud']).default('usd').optional(),
});

export const GetCryptoDetailsArgsSchema = z.object({
  id: coinId,
  currency: z.enum(['usd', 'eur', 'btc', 'eth', 'gbp', 'jpy', 'cad', 'aud']).default('usd').optional(),
});

export const GetCryptoChartArgsSchema = z.object({
  id: coinId,
  // Fix: Use z.number() with refinement instead of z.enum() for numbers
  days: z.number().refine(
    (val) => [1, 7, 14, 30, 90, 180, 365].includes(val),
    {
      message: "Days must be one of: 1, 7, 14, 30, 90, 180, 365"
    }
  ).default(7).optional(),
  currency: z.enum(['usd', 'eur', 'btc', 'eth', 'gbp', 'jpy', 'cad', 'aud']).default('usd').optional(),
});

export const SearchCryptosArgsSchema = z.object({
  query: z.string().trim().min(2).max(100),
});

// TypeScript types
export type GetTopCryptosArgs = z.infer<typeof GetTopCryptosArgsSchema>;
export type GetCryptoDetailsArgs = z.infer<typeof GetCryptoDetailsArgsSchema>;
export type GetCryptoChartArgs = z.infer<typeof GetCryptoChartArgsSchema>;
export type SearchCryptosArgs = z.infer<typeof SearchCryptosArgsSchema>;