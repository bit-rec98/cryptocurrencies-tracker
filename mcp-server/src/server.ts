import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { AppConfig } from './config/config.js';
import { CryptocurrencyService } from './services/cryptocurrency.service.js';
import { registerCryptoTools } from './tools.js';

/** Builds the MCP server without a transport, so tests can connect to it in memory. */
export const createServer = (config: AppConfig, service: CryptocurrencyService): McpServer => {
  const server = new McpServer(
    { name: config.server.name, version: config.server.version },
    { instructions: config.server.instructions },
  );
  registerCryptoTools(server, service);
  return server;
};
