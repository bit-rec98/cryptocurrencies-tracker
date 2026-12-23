import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { config } from '../config/config.js';
import { logger } from '../utils/logger.js';

/** Fallback messages when the backend's response carries no problem `detail`. */
const FALLBACK_BY_STATUS: Record<number, string> = {
  400: 'The backend rejected the request parameters.',
  404: 'The requested cryptocurrency was not found.',
  429: 'Rate limit exceeded. Please try again later.',
};

/**
 * Turns a failed backend call into an Error whose message is safe to show to the model.
 * The backend returns RFC 9457 problem details; their `detail` is written for API clients.
 */
export const toToolError = (error: unknown, backendUrl: string = config.backend.apiUrl): Error => {
  if (!axios.isAxiosError(error)) {
    return error instanceof Error ? error : new Error('Unknown error while calling the backend API.');
  }

  if (!error.response) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return new Error('The backend API did not respond in time. Please try again.');
    }
    return new Error(`The backend API is not reachable at ${backendUrl}. Is it running?`);
  }

  const { status, data } = error.response;
  const detail = (data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === 'string' && detail.length > 0) {
    return new Error(detail);
  }
  return new Error(FALLBACK_BY_STATUS[status] ?? 'The backend API failed. Please try again later.');
};

export class HttpClientService {
  private readonly client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: config.backend.apiUrl,
      timeout: config.backend.timeout,
      headers: { Accept: 'application/json' },
    });
  }

  async get<T>(url: string, requestConfig?: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.client.get<T>(url, requestConfig);
      logger.debug(`[HTTP] ${response.status} GET ${url}`);
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        logger.warn(`[HTTP] GET ${url} failed`, error.response?.status ?? error.code);
      }
      throw toToolError(error);
    }
  }
}
