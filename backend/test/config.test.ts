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

  describe('database and snapshots', () => {
    const TOKEN = 'x'.repeat(32);

    it('leaves the feature off by default', () => {
      expect(loadConfig({})).toMatchObject({
        database: { url: undefined, migrationUrl: undefined, poolMax: 5 },
        snapshots: { jobToken: undefined, coinLimit: 100, retentionDays: 90 },
      });
    });

    it('reads the database and snapshot settings', () => {
      const config = loadConfig({
        DATABASE_URL: 'postgresql://app:secret@db.example/crypto?sslmode=require',
        DATABASE_MIGRATION_URL: 'postgres://owner:secret@db.example/crypto?sslmode=require',
        SNAPSHOT_JOB_TOKEN: TOKEN,
        SNAPSHOT_COIN_LIMIT: '50',
        SNAPSHOT_RETENTION_DAYS: '30',
      });
      expect(config.database.url).toBe('postgresql://app:secret@db.example/crypto?sslmode=require');
      expect(config.snapshots).toEqual({ jobToken: TOKEN, coinLimit: 50, retentionDays: 30 });
    });

    it.each([
      ['a non-PostgreSQL URL', { DATABASE_URL: 'mysql://db.example/crypto' }],
      ['a short job token', { DATABASE_URL: 'postgres://db.example/x', SNAPSHOT_JOB_TOKEN: 'short' }],
      ['a job token with spaces', { DATABASE_URL: 'postgres://db.example/x', SNAPSHOT_JOB_TOKEN: `${TOKEN} x` }],
      ['a job token without a database', { SNAPSHOT_JOB_TOKEN: TOKEN }],
      ['a coin limit above 250', { SNAPSHOT_COIN_LIMIT: '251' }],
    ])('rejects %s', (_label, env) => {
      expect(() => loadConfig(env)).toThrow(ConfigError);
    });

    it('does not echo the database URL in its error message', () => {
      expect(() => loadConfig({ DATABASE_URL: 'ftp://user:hunter2@db.example/x' })).toThrow(
        expect.objectContaining({ message: expect.not.stringContaining('hunter2') }),
      );
    });
  });
});
