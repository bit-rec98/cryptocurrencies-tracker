/** A coin from CoinGecko's markets list. Many numbers are null for unranked, new or illiquid coins. */
export interface Cryptocurrency {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number | null;
  market_cap: number | null;
  market_cap_rank: number | null;
  fully_diluted_valuation: number | null;
  total_volume: number | null;
  high_24h: number | null;
  low_24h: number | null;
  price_change_24h: number | null;
  price_change_percentage_24h: number | null;
  market_cap_change_24h: number | null;
  market_cap_change_percentage_24h: number | null;
  circulating_supply: number;
  total_supply: number | null;
  max_supply: number | null;
  ath: number;
  ath_change_percentage: number;
  ath_date: string;
  atl: number;
  atl_change_percentage: number;
  atl_date: string;
  last_updated: string;
}

export interface CryptocurrencyDetails extends Cryptocurrency {
  description?: {
    en: string;
  };
  links?: {
    homepage: string[];
    blockchain_site: string[];
    official_forum_url: string[];
    chat_url: string[];
    announcement_url: string[];
    twitter_screen_name: string;
    facebook_username: string;
    bitcointalk_thread_identifier: number | null;
    telegram_channel_identifier: string;
    subreddit_url: string;
    repos_url: {
      github: string[];
      bitbucket: string[];
    };
  };
  market_data?: {
    current_price: { [key: string]: number };
    market_cap: { [key: string]: number };
    total_volume: { [key: string]: number };
  };
}

export interface PriceHistory {
  prices: [number, number][];
  market_caps: [number, number][];
  total_volumes: [number, number][];
}

export interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
}

/**
 * CoinGecko does not report the total number of coins, so the API cannot return a total.
 * `hasMore` is true when the page is full, which means another page may exist.
 */
export interface PaginatedResponse<T> extends ApiResponse<T> {
  pagination: {
    page: number;
    limit: number;
    count: number;
    hasMore: boolean;
  };
}


export interface SearchResult {
  id: string;
  name: string;
  symbol: string;
  thumb: string;
  large: string;
  market_cap_rank: number | null;
}

export interface TrendingCoin {
  item: {
    id: string;
    name: string;
    symbol: string;
    thumb: string;
    large: string;
    market_cap_rank: number | null;
    price_btc: number;
    score: number;
    data?: {
      price: number;
      price_change_percentage_24h?: Record<string, number>;
    };
  };
}

export interface TrendingResponse {
  coins: TrendingCoin[];
}

type CurrencyMap<T = number> = Partial<Record<string, T>>;

/** Raw shape of CoinGecko's `GET /coins/{id}` response (only the fields this API reads). */
export interface CoinGeckoCoinResponse {
  id: string;
  symbol: string;
  name: string;
  image?: { thumb?: string; small?: string; large?: string };
  market_cap_rank: number;
  last_updated: string;
  description?: CryptocurrencyDetails['description'];
  links?: CryptocurrencyDetails['links'];
  market_data?: {
    current_price?: CurrencyMap;
    market_cap?: CurrencyMap;
    fully_diluted_valuation?: CurrencyMap;
    total_volume?: CurrencyMap;
    high_24h?: CurrencyMap;
    low_24h?: CurrencyMap;
    ath?: CurrencyMap;
    ath_change_percentage?: CurrencyMap;
    ath_date?: CurrencyMap<string>;
    atl?: CurrencyMap;
    atl_change_percentage?: CurrencyMap;
    atl_date?: CurrencyMap<string>;
    price_change_24h?: number;
    price_change_percentage_24h?: number;
    market_cap_change_24h?: number;
    market_cap_change_percentage_24h?: number;
    circulating_supply?: number;
    total_supply?: number | null;
    max_supply?: number | null;
  };
}
