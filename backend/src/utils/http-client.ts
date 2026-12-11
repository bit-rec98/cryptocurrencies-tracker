import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { IHttpClient } from '../interfaces/ihttpclient';
import { logger } from './logger';

const DEFAULT_TIMEOUT_MS = 10_000;

export class HttpClient implements IHttpClient {
  private readonly client: AxiosInstance;

  constructor(baseURL: string, defaultConfig?: AxiosRequestConfig) {
    this.client = axios.create({
      baseURL,
      timeout: DEFAULT_TIMEOUT_MS,
      ...defaultConfig,
    });

    this.client.interceptors.response.use(
      (response) => {
        logger.debug('Upstream response', {
          url: response.config.url,
          status: response.status,
        });
        return response;
      },
      (error: unknown) => {
        if (axios.isAxiosError(error)) {
          logger.warn('Upstream request failed', {
            url: error.config?.url,
            status: error.response?.status,
            code: error.code,
          });
        }
        return Promise.reject(error);
      },
    );
  }

  async get<T>(url: string): Promise<T> {
    const response = await this.client.get<T>(url);
    return response.data;
  }
}
