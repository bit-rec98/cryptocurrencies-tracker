import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { CallToolResult, ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import { CryptocurrencyService } from './services/cryptocurrency.service.js';
import {
  GetCryptoChartShape,
  GetCryptoDetailsShape,
  GetTopCryptosShape,
  SearchCryptosShape,
} from './types/mcp.types.js';

/** Every tool only reads market data; none changes state (AGENTS.md §4). */
const READ_ONLY: ToolAnnotations = { readOnlyHint: true, idempotentHint: true, openWorldHint: true };

const asJson = (result: unknown): CallToolResult => ({
  content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
});

/**
 * Registers the read-only tools. The SDK validates arguments against each input schema, and
 * turns an error thrown by a handler into a tool result with `isError: true`.
 */
export const registerCryptoTools = (server: McpServer, service: CryptocurrencyService): void => {
  server.registerTool(
    'get_top_cryptocurrencies',
    {
      title: 'Top cryptocurrencies',
      description: 'List cryptocurrencies ranked by market cap, one page at a time. `pagination.hasMore` says whether another page may exist.',
      inputSchema: GetTopCryptosShape,
      annotations: READ_ONLY,
    },
    async (args) => asJson(await service.getTopCryptocurrencies(args)),
  );

  server.registerTool(
    'get_cryptocurrency_details',
    {
      title: 'Cryptocurrency details',
      description: 'Get price, market data, description and links for one cryptocurrency.',
      inputSchema: GetCryptoDetailsShape,
      annotations: READ_ONLY,
    },
    async (args) => asJson(await service.getCryptocurrencyDetails(args)),
  );

  server.registerTool(
    'get_cryptocurrency_chart',
    {
      title: 'Price history',
      description: 'Get price, market cap and volume history for one cryptocurrency, as [unix ms, value] pairs.',
      inputSchema: GetCryptoChartShape,
      annotations: READ_ONLY,
    },
    async (args) => asJson(await service.getCryptocurrencyChart(args)),
  );

  server.registerTool(
    'search_cryptocurrencies',
    {
      title: 'Search cryptocurrencies',
      description: 'Find cryptocurrencies by name or symbol. Returns at most 25 matches with their coin ids.',
      inputSchema: SearchCryptosShape,
      annotations: READ_ONLY,
    },
    async (args) => asJson(await service.searchCryptocurrencies(args)),
  );

  server.registerTool(
    'get_trending_cryptocurrencies',
    {
      title: 'Trending cryptocurrencies',
      description: 'List the coins trending on CoinGecko in the last 24 hours.',
      annotations: READ_ONLY,
    },
    async () => asJson(await service.getTrendingCryptocurrencies()),
  );
};
