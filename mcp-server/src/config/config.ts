import dotenv from 'dotenv';
import { z } from 'zod';

// `quiet` keeps dotenv from printing to stdout, which carries the MCP protocol.
dotenv.config({ quiet: true });

const LOG_LEVELS = ['error', 'warn', 'info', 'debug'] as const;
export type LogLevelName = (typeof LOG_LEVELS)[number];

const EnvSchema = z.object({
  BACKEND_API_URL: z.url({ protocol: /^https?$/ }).default('http://localhost:3000/api/v1'),
  BACKEND_API_TIMEOUT: z.coerce.number().int().min(1000).max(60000).default(10000),
  MCP_SERVER_NAME: z.string().min(1).default('crypto-tracker-mcp'),
  MCP_SERVER_VERSION: z.string().min(1).default('1.0.0'),
  MCP_SERVER_INSTRUCTIONS: z
    .string()
    .min(1)
    .default(
      'Read-only cryptocurrency market data from CoinGecko, through the Crypto Tracker API. Data powered by CoinGecko (https://www.coingecko.com): credit it when showing the data. ' +
        'Prices are in the requested currency (default usd). Use search_cryptocurrencies to find a coin id before asking for details or a chart.',
    ),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
});

export interface AppConfig {
  server: { name: string; version: string; instructions: string };
  backend: { apiUrl: string; timeout: number };
  logging: { level: LogLevelName };
}

export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid configuration:\n  - ${problems.join('\n  - ')}`);
    this.name = 'ConfigError';
  }
}

/** Validates the environment and fails fast with every problem listed. */
export const loadConfig = (env: NodeJS.ProcessEnv): AppConfig => {
  const result = EnvSchema.safeParse(env);
  if (!result.success) {
    throw new ConfigError(result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`));
  }
  const e = result.data;
  return {
    server: { name: e.MCP_SERVER_NAME, version: e.MCP_SERVER_VERSION, instructions: e.MCP_SERVER_INSTRUCTIONS },
    backend: { apiUrl: e.BACKEND_API_URL.replace(/\/+$/, ''), timeout: e.BACKEND_API_TIMEOUT },
    logging: { level: e.LOG_LEVEL },
  };
};

export const config = loadConfig(process.env);
