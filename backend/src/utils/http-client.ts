import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { NotFoundError, UpstreamError } from '../errors/app-error';
import { IHttpClient } from '../interfaces/ihttpclient';
import { logger } from './logger';

const DEFAULT_RETRY_AFTER_SECONDS = 60;

const parseRetryAfter = (header: unknown): number => {
  const seconds = Number(header);
  return Number.isInteger(seconds) && seconds > 0 ? seconds : DEFAULT_RETRY_AFTER_SECONDS;
};

/**
 * Converts an upstream failure into an AppError. The provider's own message and status are
 * logged, never returned to API clients.
 */
export const toUpstreamError = (error: unknown): unknown => {
  if (!axios.isAxiosError(error)) return error;

  const status = error.response?.status;
  if (status === 404) {
    return new NotFoundError('NOT_FOUND', 'The requested resource was not found.', { cause: error });
  }
  if (status === 429) {
    return new UpstreamError(
      503,
      'UPSTREAM_RATE_LIMITED',
      'The market data provider is limiting requests. Please try again shortly.',
      { cause: error, retryAfterSeconds: parseRetryAfter(error.response?.headers['retry-after']) },
    );
  }
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return new UpstreamError(504, 'UPSTREAM_TIMEOUT', 'The market data provider did not respond in time.', {
      cause: error,
    });
  }
  return new UpstreamError(502, 'UPSTREAM_UNAVAILABLE', 'The market data provider is unavailable. Please try again later.', {
    cause: error,
  });
};

export class HttpClient implements IHttpClient {
  private readonly client: AxiosInstance;

  constructor(baseURL: string, defaultConfig: AxiosRequestConfig & { timeout: number }) {
    this.client = axios.create({ baseURL, ...defaultConfig });
  }

  async get<T>(url: string): Promise<T> {
    try {
      const response = await this.client.get<T>(url);
      logger.debug('Upstream response', { url, status: response.status });
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        logger.warn('Upstream request failed', { url, status: error.response?.status, errorCode: error.code });
      }
      throw toUpstreamError(error);
    }
  }
}
