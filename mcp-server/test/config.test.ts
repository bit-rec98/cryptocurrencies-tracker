import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/config/config.js';

describe('loadConfig', () => {
  it('uses the defaults for an empty environment', () => {
    expect(loadConfig({})).toMatchObject({
      backend: { apiUrl: 'http://localhost:3000/api/v1', timeout: 10000 },
      logging: { level: 'info' },
    });
  });

  it('reads and converts the variables, and trims a trailing slash from the URL', () => {
    const config = loadConfig({ BACKEND_API_URL: 'https://api.example.test/api/v1/', BACKEND_API_TIMEOUT: '5000', LOG_LEVEL: 'debug' });
    expect(config.backend).toEqual({ apiUrl: 'https://api.example.test/api/v1', timeout: 5000 });
    expect(config.logging.level).toBe('debug');
  });

  it('lists every invalid value', () => {
    try {
      loadConfig({ BACKEND_API_URL: 'ftp://x', BACKEND_API_TIMEOUT: 'soon', LOG_LEVEL: 'loud' });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      expect((error as ConfigError).problems.map((p) => p.split(':')[0])).toEqual([
        'BACKEND_API_URL',
        'BACKEND_API_TIMEOUT',
        'LOG_LEVEL',
      ]);
    }
  });
});
