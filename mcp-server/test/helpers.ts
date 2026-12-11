import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { loadConfig } from '../src/config/config.js';
import { createServer } from '../src/server.js';
import { CryptocurrencyService } from '../src/services/cryptocurrency.service.js';
import type { HttpClientService } from '../src/services/http-client.service.js';

export const coin = (overrides: Record<string, unknown> = {}) => ({
  id: 'bitcoin',
  symbol: 'btc',
  name: 'Bitcoin',
  image: 'https://example.test/btc.png',
  current_price: 64250.5,
  market_cap: 1_270_000_000_000,
  market_cap_rank: 1,
  price_change_percentage_24h: 1.2,
  price_change_24h: 760,
  total_volume: 31_000_000_000,
  high_24h: 64900,
  low_24h: 63100,
  last_updated: '2026-12-11T10:00:00.000Z',
  ...overrides,
});

/** A fake backend: maps a path prefix to the JSON body the HTTP client resolves with. */
export const createFakeHttp = (routes: Record<string, unknown | Error>) => {
  const get = async (url: string) => {
    const match = Object.keys(routes)
      .sort((a, b) => b.length - a.length)
      .find((prefix) => url.startsWith(prefix));
    if (match === undefined) throw new Error(`No fake route for ${url}`);
    const body = routes[match];
    if (body instanceof Error) throw body;
    return body;
  };
  const calls: string[] = [];
  return {
    calls,
    http: { get: async (url: string) => (calls.push(url), get(url)) } as unknown as HttpClientService,
  };
};

/** Connects a real MCP client to the server over an in-memory transport. */
export const connectClient = async (http: HttpClientService) => {
  const server = createServer(loadConfig({}), new CryptocurrencyService(http));
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return { client, close: () => Promise.all([client.close(), server.close()]) };
};
