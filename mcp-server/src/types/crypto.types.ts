import { z } from 'zod';

/*
 * Response schemas for the backend API. They check the fields the tools rely on, and allow
 * the nulls CoinGecko really returns: coins outside the ranking have no `market_cap_rank`, and
 * newly listed or illiquid coins have no 24 h change or range.
 */
const nullableNumber = z.number().nullable();

export const CryptocurrencySchema = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  image: z.string(),
  current_price: nullableNumber,
  market_cap: nullableNumber,
  market_cap_rank: nullableNumber,
  price_change_percentage_24h: nullableNumber,
  price_change_24h: nullableNumber,
  total_volume: nullableNumber,
  high_24h: nullableNumber,
  low_24h: nullableNumber,
  last_updated: z.string().nullable(),
});

export const CryptocurrencyDetailsSchema = CryptocurrencySchema.extend({
  description: z.object({ en: z.string() }).partial().optional(),
  links: z
    .object({
      homepage: z.array(z.string()),
      blockchain_site: z.array(z.string()),
    })
    .partial()
    .optional(),
});

const timeSeries = z.array(z.tuple([z.number(), z.number()]));

export const PriceHistorySchema = z.object({
  prices: timeSeries,
  market_caps: timeSeries,
  total_volumes: timeSeries,
});

const searchCoin = z.object({
  id: z.string(),
  name: z.string(),
  symbol: z.string(),
  thumb: z.string(),
  large: z.string(),
  market_cap_rank: nullableNumber,
});

export const SearchResultsSchema = z.array(searchCoin);

export const TrendingResponseSchema = z.object({
  coins: z.array(
    z.object({
      item: searchCoin.extend({ price_btc: nullableNumber.optional(), score: z.number().optional() }),
    }),
  ),
});

export const PaginationSchema = z.object({
  page: z.number(),
  limit: z.number(),
  count: z.number(),
  hasMore: z.boolean(),
});

/** The backend's success envelope around `data`. */
export const apiResponse = <T extends z.ZodType>(data: T) =>
  z.object({ success: z.literal(true), data, message: z.string().optional() });

export const paginatedResponse = <T extends z.ZodType>(data: T) =>
  apiResponse(data).extend({ pagination: PaginationSchema });

export type Cryptocurrency = z.infer<typeof CryptocurrencySchema>;
export type CryptocurrencyDetails = z.infer<typeof CryptocurrencyDetailsSchema>;
export type PriceHistory = z.infer<typeof PriceHistorySchema>;
export type SearchResult = z.infer<typeof searchCoin>;
export type TrendingResponse = z.infer<typeof TrendingResponseSchema>;
export type ApiResponse<T> = { success: true; data: T; message?: string };
export type PaginatedResponse<T> = ApiResponse<T> & { pagination: z.infer<typeof PaginationSchema> };
