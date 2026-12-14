import {
  CHART_DAYS,
  MAX_PAGE_LIMIT,
  SEARCH_MAX_LENGTH,
  SEARCH_MAX_RESULTS,
  SEARCH_MIN_LENGTH,
  SUPPORTED_CURRENCIES,
  isChartDays,
  isSupportedCurrency,
  isValidCoinId,
} from '../domain/constants';
import { ValidationError } from '../errors/app-error';
import { ICryptocurrencyRepository } from '../interfaces/icryptocurrency-repository';
import { ICryptocurrencyService } from '../interfaces/icryptocurrency-service';
import {
  Cryptocurrency,
  CryptocurrencyDetails,
  PriceHistory,
  SearchResult,
  TrendingResponse,
} from '../models/cryptocurrency';
import { logger } from '../utils/logger';

/**
 * Business rules for market data. Request validation already enforces the same limits at the
 * HTTP boundary; the service checks them again so that every caller gets the same guarantees.
 */
export class CryptocurrencyService implements ICryptocurrencyService {
  constructor(private readonly cryptocurrencyRepository: ICryptocurrencyRepository) {}

  async getTopCryptocurrencies(page: number, limit: number, currency: string): Promise<Cryptocurrency[]> {
    this.validatePagination(page, limit);
    const cur = this.validateCurrency(currency);

    const result = await this.cryptocurrencyRepository.getAllCryptocurrencies(page, limit, cur);
    logger.debug('Fetched cryptocurrencies', { page, limit, currency: cur, count: result.length });
    return result;
  }

  async getCryptocurrencyDetails(id: string, currency: string): Promise<CryptocurrencyDetails> {
    this.validateId(id);
    const cur = this.validateCurrency(currency);
    return this.cryptocurrencyRepository.getCryptocurrencyById(id, cur);
  }

  async getCryptocurrencyChart(id: string, days: number, currency: string): Promise<PriceHistory> {
    this.validateId(id);
    this.validateDays(days);
    const cur = this.validateCurrency(currency);
    return this.cryptocurrencyRepository.getCryptocurrencyPriceHistory(id, days, cur);
  }

  /** Returns at most SEARCH_MAX_RESULTS matches, in CoinGecko's relevance order. */
  async searchCryptocurrencies(query: string): Promise<SearchResult[]> {
    const trimmed = this.validateSearchQuery(query);
    const results = await this.cryptocurrencyRepository.searchCryptocurrencies(trimmed);
    return results.slice(0, SEARCH_MAX_RESULTS);
  }

  async getTrendingCryptocurrencies(): Promise<TrendingResponse> {
    return this.cryptocurrencyRepository.getTrendingCryptocurrencies();
  }

  private validatePagination(page: number, limit: number): void {
    if (!Number.isInteger(page) || page < 1) throw new ValidationError('Page must be an integer greater than 0.');
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_LIMIT) {
      throw new ValidationError(`Limit must be an integer between 1 and ${MAX_PAGE_LIMIT}.`);
    }
  }

  private validateCurrency(currency: string): string {
    const cur = currency.toLowerCase();
    if (!isSupportedCurrency(cur)) {
      throw new ValidationError(
        `Unsupported currency: ${currency}. Supported currencies: ${SUPPORTED_CURRENCIES.join(', ')}.`,
      );
    }
    return cur;
  }

  private validateId(id: string): void {
    if (!isValidCoinId(id)) {
      throw new ValidationError('Cryptocurrency ID must be a CoinGecko coin id such as "bitcoin".');
    }
  }

  private validateDays(days: number): void {
    if (!isChartDays(days)) {
      throw new ValidationError(`Unsupported days value: ${days}. Allowed values: ${CHART_DAYS.join(', ')}.`);
    }
  }

  private validateSearchQuery(query: string): string {
    const trimmed = query.trim();
    if (trimmed.length < SEARCH_MIN_LENGTH || trimmed.length > SEARCH_MAX_LENGTH) {
      throw new ValidationError(
        `Search query must be between ${SEARCH_MIN_LENGTH} and ${SEARCH_MAX_LENGTH} characters long.`,
      );
    }
    return trimmed;
  }
}
