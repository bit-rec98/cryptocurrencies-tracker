import NodeCache from 'node-cache';
import { NotFoundError } from '../errors/app-error';
import { ICryptocurrencyRepository } from '../interfaces/icryptocurrency-repository';
import { IHttpClient } from '../interfaces/ihttpclient';
import {
  CoinGeckoCoinResponse,
  Cryptocurrency,
  CryptocurrencyDetails,
  PriceHistory,
  SearchResult,
  TrendingResponse,
} from '../models/cryptocurrency';
import { logger } from '../utils/logger';

/**
 * Cache lifetimes in seconds. The CoinGecko Demo plan allows 10,000 calls a month (about 330 a
 * day), so every visitor within these windows shares one upstream call.
 */
const TTL = {
  trending: 600,
  list: 300,
  details: 300,
  chart: 900,
  search: 600,
};

export class CryptocurrencyRepository implements ICryptocurrencyRepository {
  private readonly cache = new NodeCache({ useClones: false });

  constructor(private readonly httpClient: IHttpClient) {}

  async getAllCryptocurrencies(page: number, limit: number, currency: string): Promise<Cryptocurrency[]> {
    const params = new URLSearchParams({
      vs_currency: currency,
      order: 'market_cap_desc',
      per_page: String(limit),
      page: String(page),
      sparkline: 'false',
      price_change_percentage: '24h',
    });
    return this.cached(`list:${currency}:${page}:${limit}`, TTL.list, () =>
      this.httpClient.get<Cryptocurrency[]>(`/coins/markets?${params}`),
    );
  }

  async getCryptocurrencyById(id: string, currency: string): Promise<CryptocurrencyDetails> {
    const cur = currency.toLowerCase();
    return this.cached(`details:${id}:${cur}`, TTL.details, async () => {
      const params = new URLSearchParams({
        localization: 'false',
        tickers: 'false',
        market_data: 'true',
        community_data: 'false',
        developer_data: 'false',
        sparkline: 'false',
      });
      const raw = await this.forCoin(id, () =>
        this.httpClient.get<CoinGeckoCoinResponse>(`/coins/${encodeURIComponent(id)}?${params}`),
      );
      return mapCoinDetails(raw, cur);
    });
  }

  async getCryptocurrencyPriceHistory(id: string, days: number, currency: string): Promise<PriceHistory> {
    const params = new URLSearchParams({ vs_currency: currency, days: String(days) });
    return this.cached(`chart:${id}:${currency}:${days}`, TTL.chart, () =>
      this.forCoin(id, () =>
        this.httpClient.get<PriceHistory>(`/coins/${encodeURIComponent(id)}/market_chart?${params}`),
      ),
    );
  }

  async searchCryptocurrencies(query: string): Promise<SearchResult[]> {
    const normalized = query.toLowerCase();
    return this.cached(`search:${normalized}`, TTL.search, async () => {
      const response = await this.httpClient.get<{ coins: SearchResult[] }>(
        `/search?${new URLSearchParams({ query: normalized })}`,
      );
      return response.coins;
    });
  }

  async getTrendingCryptocurrencies(): Promise<TrendingResponse> {
    return this.cached('trending', TTL.trending, () => this.httpClient.get<TrendingResponse>('/search/trending'));
  }

  private async cached<T>(key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
    const hit = this.cache.get<T>(key);
    if (hit !== undefined) {
      logger.debug('Cache hit', { key });
      return hit;
    }
    logger.debug('Cache miss', { key });
    const value = await load();
    this.cache.set(key, value, ttlSeconds);
    return value;
  }

  /** Turns an upstream 404 on a coin endpoint into a "coin not found" error. */
  private async forCoin<T>(id: string, request: () => Promise<T>): Promise<T> {
    try {
      return await request();
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw new NotFoundError('COIN_NOT_FOUND', `No cryptocurrency found with id "${id}".`, { cause: error });
      }
      throw error;
    }
  }
}

/** Flattens CoinGecko's currency-keyed market data into the API's coin shape. */
const mapCoinDetails = (raw: CoinGeckoCoinResponse, cur: string): CryptocurrencyDetails => {
  const md = raw.market_data ?? {};
  return {
    id: raw.id,
    symbol: raw.symbol,
    name: raw.name,
    image: raw.image?.large ?? raw.image?.small ?? raw.image?.thumb ?? '',
    market_cap_rank: raw.market_cap_rank,
    last_updated: raw.last_updated,
    description: raw.description,
    links: raw.links,
    current_price: md.current_price?.[cur] ?? 0,
    market_cap: md.market_cap?.[cur] ?? 0,
    fully_diluted_valuation: md.fully_diluted_valuation?.[cur] ?? null,
    total_volume: md.total_volume?.[cur] ?? 0,
    high_24h: md.high_24h?.[cur] ?? 0,
    low_24h: md.low_24h?.[cur] ?? 0,
    ath: md.ath?.[cur] ?? 0,
    ath_change_percentage: md.ath_change_percentage?.[cur] ?? 0,
    ath_date: md.ath_date?.[cur] ?? '',
    atl: md.atl?.[cur] ?? 0,
    atl_change_percentage: md.atl_change_percentage?.[cur] ?? 0,
    atl_date: md.atl_date?.[cur] ?? '',
    // These come as plain numbers (not currency-keyed).
    price_change_24h: md.price_change_24h ?? 0,
    price_change_percentage_24h: md.price_change_percentage_24h ?? 0,
    market_cap_change_24h: md.market_cap_change_24h ?? 0,
    market_cap_change_percentage_24h: md.market_cap_change_percentage_24h ?? 0,
    circulating_supply: md.circulating_supply ?? 0,
    total_supply: md.total_supply ?? null,
    max_supply: md.max_supply ?? null,
  };
};
