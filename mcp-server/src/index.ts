import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { logger } from './utils/logger.js';

// stdout carries the MCP protocol: every log line goes to stderr (see utils/logger.ts).
const main = async (): Promise<void> => {
  // Loaded dynamically: the config module validates the environment when it is first
  // imported, and an invalid value must reach the catch below as a readable message.
  const { config } = await import('./config/config.js');
  logger.setLevel(config.logging.level);
  const { HttpClientService } = await import('./services/http-client.service.js');
  const { CryptocurrencyService } = await import('./services/cryptocurrency.service.js');
  const { createServer } = await import('./server.js');

  const server = createServer(config, new CryptocurrencyService(new HttpClientService()));
  await server.connect(new StdioServerTransport());
  logger.info(`${config.server.name} v${config.server.version} started; backend API at ${config.backend.apiUrl}`);

  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`${signal} received, shutting down`);
    await server.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
};

main().catch((error: unknown) => {
  if (error instanceof Error && error.name === 'ConfigError') {
    console.error(error.message);
  } else {
    console.error('Failed to start the MCP server:', error);
  }
  process.exit(1);
});
