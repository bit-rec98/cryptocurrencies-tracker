import { z } from 'zod';
import { HttpClientService } from './http-client.service.js';
import { logger } from '../utils/logger.js';
import {
  ApiResponse,
  Cryptocurrency,
  CryptocurrencyDetails,
  CryptocurrencyDetailsSchema,
  CryptocurrencySchema,
  PaginatedResponse,
  PriceHistory,
  PriceHistorySchema,
  SearchResult,
  SearchResultsSchema,
  TrendingResponse,
  TrendingResponseSchema,
  apiResponse,
  paginatedResponse,
} from '../types/crypto.types.js';
import { GetCryptoChartArgs, GetCryptoDetailsArgs, GetTopCryptosArgs, SearchCryptosArgs } from '../types/mcp.types.js';

const TopListResponse = paginatedResponse(z.array(CryptocurrencySchema));
const DetailsResponse = apiResponse(CryptocurrencyDetailsSchema);
const ChartResponse = apiResponse(PriceHistorySchema);
const SearchResponse = apiResponse(SearchResultsSchema);
const TrendingResponseEnvelope = apiResponse(TrendingResponseSchema);

/**
 * Checks a backend response against its schema. A mismatch means the backend changed: the
 * details go to the log, and the model gets a short message instead of a schema dump.
 */
const checkResponse = (schema: z.ZodType, response: unknown, endpoint: string): void => {
  const result = schema.safeParse(response);
  if (!result.success) {
    logger.warn(`Unexpected response shape from ${endpoint}`, z.prettifyError(result.error));
    throw new Error('The backend API returned data in an unexpected format.');
  }
};

export class CryptocurrencyService {
  constructor(private readonly httpClient: HttpClientService) {}

  async getTopCryptocurrencies({ page, limit, currency }: GetTopCryptosArgs): Promise<PaginatedResponse<Cryptocurrency[]>> {
    const params = new URLSearchParams({ page: String(page), limit: String(limit), currency });
    const response = await this.httpClient.get<PaginatedResponse<Cryptocurrency[]>>(`/cryptocurrencies?${params}`);
    checkResponse(TopListResponse, response, 'GET /cryptocurrencies');
    return response;
  }

  async getCryptocurrencyDetails({ id, currency }: GetCryptoDetailsArgs): Promise<ApiResponse<CryptocurrencyDetails>> {
    const params = new URLSearchParams({ currency });
    const response = await this.httpClient.get<ApiResponse<CryptocurrencyDetails>>(
      `/cryptocurrencies/${encodeURIComponent(id)}?${params}`,
    );
    checkResponse(DetailsResponse, response, 'GET /cryptocurrencies/:id');
    return response;
  }

  async getCryptocurrencyChart({ id, days, currency }: GetCryptoChartArgs): Promise<ApiResponse<PriceHistory>> {
    const params = new URLSearchParams({ days: String(days), currency });
    const response = await this.httpClient.get<ApiResponse<PriceHistory>>(
      `/cryptocurrencies/${encodeURIComponent(id)}/chart?${params}`,
    );
    checkResponse(ChartResponse, response, 'GET /cryptocurrencies/:id/chart');
    return response;
  }

  async searchCryptocurrencies({ query }: SearchCryptosArgs): Promise<ApiResponse<SearchResult[]>> {
    const params = new URLSearchParams({ q: query });
    const response = await this.httpClient.get<ApiResponse<SearchResult[]>>(`/cryptocurrencies/search?${params}`);
    checkResponse(SearchResponse, response, 'GET /cryptocurrencies/search');
    return response;
  }

  async getTrendingCryptocurrencies(): Promise<ApiResponse<TrendingResponse>> {
    const response = await this.httpClient.get<ApiResponse<TrendingResponse>>('/cryptocurrencies/trending');
    checkResponse(TrendingResponseEnvelope, response, 'GET /cryptocurrencies/trending');
    return response;
  }
}
