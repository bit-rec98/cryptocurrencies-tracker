import { ConfigError, loadConfig } from '../src/config/config';

describe('loadConfig', () => {
  it('applies defaults', () => {
    const config = loadConfig({});
    expect(config).toMatchObject({
      port: 3000,
      nodeEnv: 'development',
      corsOrigins: ['http://localhost:4200'],
      trustProxy: 0,
      log: { level: 'http', format: 'json' },
      coinGecko: { apiUrl: 'https://api.coingecko.com/api/v3', apiKey: undefined, timeoutMs: 10000 },
      rateLimit: { windowMs: 900000, max: 100, searchMax: 30 },
    });
  });

  it('parses a comma-separated CORS_ORIGIN list', () => {
    const config = loadConfig({ CORS_ORIGIN: 'https://a.example, http://localhost:4200' });
    expect(config.corsOrigins).toEqual(['https://a.example', 'http://localhost:4200']);
  });

  it.each(['https://a.example/', 'https://a.example/app', 'a.example', ''])(
    'rejects the CORS origin %p',
    (origin) => {
      expect(() => loadConfig({ CORS_ORIGIN: origin })).toThrow(ConfigError);
    },
  );

  it('reports every invalid value at once', () => {
    try {
      loadConfig({ PORT: 'abc', LOG_LEVEL: 'loud', TRUST_PROXY: '-1' });
      throw new Error('expected loadConfig to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      expect((error as ConfigError).problems).toHaveLength(3);
    }
  });

  it('treats an empty API key as absent', () => {
    expect(loadConfig({ COINGECKO_API_KEY: '' }).coinGecko.apiKey).toBeUndefined();
  });
});
