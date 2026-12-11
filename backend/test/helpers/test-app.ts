import { Express } from 'express';
import { createApp } from '../../src/app';
import { AppConfig, loadConfig } from '../../src/config/config';
import { IHttpClient } from '../../src/interfaces/ihttpclient';

/** Builds a config from environment-style values, with test-friendly defaults. */
export const testConfig = (env: Record<string, string> = {}): AppConfig =>
  loadConfig({ LOG_LEVEL: 'silent', CORS_ORIGIN: 'http://localhost:4200', ...env });

/** A CoinGecko client whose responses are set per path prefix; unmatched paths throw. */
export const createFakeCoinGecko = () => {
  const handlers: { prefix: string; respond: () => unknown }[] = [];
  const get = jest.fn(async (url: string) => {
    const handler = handlers.find(({ prefix }) => url.startsWith(prefix));
    if (!handler) throw new Error(`No fake response for ${url}`);
    return handler.respond();
  });
  return {
    client: { get } as jest.Mocked<IHttpClient>,
    get,
    /** Respond to requests whose path starts with `prefix`. `respond` may throw. */
    on(prefix: string, respond: () => unknown) {
      handlers.unshift({ prefix, respond });
    },
  };
};

export const createTestApp = (env: Record<string, string> = {}) => {
  const coinGecko = createFakeCoinGecko();
  const app: Express = createApp({ config: testConfig(env), httpClient: coinGecko.client });
  return { app, coinGecko };
};
