import dotenv from 'dotenv';
import Joi from 'joi';

/**
 * The only module that reads environment variables. Values are validated once at startup;
 * an invalid value stops the process with a message naming every problem.
 */
export interface AppConfig {
  port: number;
  nodeEnv: 'development' | 'production' | 'test';
  coinGecko: {
    apiUrl: string;
    apiKey?: string;
    timeoutMs: number;
  };
  corsOrigins: string[];
  rateLimit: {
    windowMs: number;
    max: number;
    searchMax: number;
  };
  trustProxy: number;
  log: {
    level: 'error' | 'warn' | 'info' | 'http' | 'debug' | 'silent';
    format: 'json' | 'pretty';
  };
  shutdownTimeoutMs: number;
  /** Absent when DATABASE_URL is unset: the snapshot feature is then disabled. */
  database: {
    url?: string;
    migrationUrl?: string;
    poolMax: number;
  };
  snapshots: {
    /** Bearer token for POST /internal/jobs/market-snapshot; the endpoint is off without it. */
    jobToken?: string;
    coinLimit: number;
    retentionDays: number;
  };
}

export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid configuration:\n  - ${problems.join('\n  - ')}`);
    this.name = 'ConfigError';
  }
}

/** An origin is exactly scheme://host[:port]: no path, no trailing slash. */
const isOrigin = (value: string): boolean => {
  try {
    return new URL(value).origin === value;
  } catch {
    return false;
  }
};

const splitOrigins = (value: string): string[] =>
  value.split(',').map((origin) => origin.trim()).filter(Boolean);

const envSchema = Joi.object({
  PORT: Joi.number().port().default(3000),
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  COINGECKO_API_URL: Joi.string()
    .uri({ scheme: ['https', 'http'] })
    .default('https://api.coingecko.com/api/v3'),
  COINGECKO_API_KEY: Joi.string().allow('').optional(),
  COINGECKO_TIMEOUT_MS: Joi.number().integer().min(1000).max(60000).default(10000),
  CORS_ORIGIN: Joi.string()
    .default('http://localhost:4200')
    .custom((value: string, helpers) => {
      const invalid = splitOrigins(value).filter((origin) => !isOrigin(origin));
      if (splitOrigins(value).length === 0 || invalid.length > 0) {
        return helpers.message({
          custom: `"CORS_ORIGIN" must be a comma-separated list of origins (scheme://host[:port], no path or trailing slash); invalid: ${invalid.join(', ') || '(empty)'}`,
        });
      }
      return value;
    }),
  RATE_LIMIT_WINDOW_MS: Joi.number().integer().min(1000).default(900000),
  RATE_LIMIT_MAX: Joi.number().integer().min(1).default(100),
  SEARCH_RATE_LIMIT_MAX: Joi.number().integer().min(1).default(30),
  TRUST_PROXY: Joi.number().integer().min(0).max(10).default(0),
  LOG_LEVEL: Joi.string().valid('error', 'warn', 'info', 'http', 'debug', 'silent').default('http'),
  LOG_FORMAT: Joi.string().valid('json', 'pretty').default('json'),
  SHUTDOWN_TIMEOUT_MS: Joi.number().integer().min(1000).max(60000).default(10000),
  DATABASE_URL: Joi.string().uri({ scheme: ['postgres', 'postgresql'] }).allow('').optional(),
  DATABASE_MIGRATION_URL: Joi.string().uri({ scheme: ['postgres', 'postgresql'] }).allow('').optional(),
  DATABASE_POOL_MAX: Joi.number().integer().min(1).max(20).default(5),
  SNAPSHOT_JOB_TOKEN: Joi.string()
    .allow('')
    .min(32)
    .pattern(/^[A-Za-z0-9._~+/=-]+$/)
    .optional()
    .messages({ 'string.pattern.base': '"SNAPSHOT_JOB_TOKEN" may contain only token characters (for example the output of `openssl rand -base64 48`)' }),
  SNAPSHOT_COIN_LIMIT: Joi.number().integer().min(1).max(250).default(100),
  SNAPSHOT_RETENTION_DAYS: Joi.number().integer().min(1).max(365).default(90),
})
  .unknown(true)
  .custom((env: Record<string, unknown>, helpers) => {
    if (env.SNAPSHOT_JOB_TOKEN && !env.DATABASE_URL) {
      return helpers.message({ custom: '"SNAPSHOT_JOB_TOKEN" requires "DATABASE_URL"' });
    }
    return env;
  });

export const loadConfig = (env: NodeJS.ProcessEnv): AppConfig => {
  const { error, value } = envSchema.validate(env, { abortEarly: false, convert: true });
  if (error) {
    throw new ConfigError(error.details.map((detail) => detail.message));
  }

  return {
    port: value.PORT,
    nodeEnv: value.NODE_ENV,
    coinGecko: {
      apiUrl: value.COINGECKO_API_URL,
      apiKey: value.COINGECKO_API_KEY || undefined,
      timeoutMs: value.COINGECKO_TIMEOUT_MS,
    },
    corsOrigins: splitOrigins(value.CORS_ORIGIN),
    rateLimit: {
      windowMs: value.RATE_LIMIT_WINDOW_MS,
      max: value.RATE_LIMIT_MAX,
      searchMax: value.SEARCH_RATE_LIMIT_MAX,
    },
    trustProxy: value.TRUST_PROXY,
    log: { level: value.LOG_LEVEL, format: value.LOG_FORMAT },
    shutdownTimeoutMs: value.SHUTDOWN_TIMEOUT_MS,
    database: {
      url: value.DATABASE_URL || undefined,
      migrationUrl: value.DATABASE_MIGRATION_URL || undefined,
      poolMax: value.DATABASE_POOL_MAX,
    },
    snapshots: {
      jobToken: value.SNAPSHOT_JOB_TOKEN || undefined,
      coinLimit: value.SNAPSHOT_COIN_LIMIT,
      retentionDays: value.SNAPSHOT_RETENTION_DAYS,
    },
  };
};

dotenv.config({ quiet: true });

export const config: AppConfig = loadConfig(process.env);
