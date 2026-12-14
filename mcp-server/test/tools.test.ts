import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { coin, connectClient, createFakeHttp } from './helpers.js';

type TextResult = { content: { type: string; text: string }[]; isError?: boolean };
const textOf = (result: unknown) => (result as TextResult).content[0].text;

describe('MCP tools over the protocol', () => {
  let close: () => Promise<unknown>;

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(async () => {
    await close?.();
    vi.restoreAllMocks();
  });

  const setup = async (routes: Record<string, unknown | Error>) => {
    const fake = createFakeHttp(routes);
    const connection = await connectClient(fake.http);
    close = connection.close;
    return { client: connection.client, calls: fake.calls };
  };

  it('lists five read-only tools with JSON Schema generated from the Zod schemas', async () => {
    const { client } = await setup({});
    const { tools } = await client.listTools();

    expect(tools.map((tool) => tool.name)).toEqual([
      'get_top_cryptocurrencies',
      'get_cryptocurrency_details',
      'get_cryptocurrency_chart',
      'search_cryptocurrencies',
      'get_trending_cryptocurrencies',
    ]);
    for (const tool of tools) {
      expect(tool.annotations).toMatchObject({ readOnlyHint: true, openWorldHint: true });
    }

    const details = tools.find((tool) => tool.name === 'get_cryptocurrency_details')!;
    expect(details.inputSchema.required).toEqual(['id']);
    expect(details.inputSchema.properties?.id).toMatchObject({ pattern: '^[a-z0-9]+(?:[-_.][a-z0-9]+)*$', maxLength: 100 });

    const chart = tools.find((tool) => tool.name === 'get_cryptocurrency_chart')!;
    expect(chart.inputSchema.properties?.days).toMatchObject({ enum: [1, 7, 14, 30, 90, 180, 365] });
  });

  it('sends the server instructions to the client', async () => {
    const { client } = await setup({});
    expect(client.getInstructions()).toMatch(/read-only cryptocurrency market data/i);
    expect(client.getInstructions()).toContain('powered by CoinGecko');
  });

  it('applies defaults and returns the backend response as JSON text', async () => {
    const body = { success: true, data: [coin()], pagination: { page: 1, limit: 50, count: 1, hasMore: false } };
    const { client, calls } = await setup({ '/cryptocurrencies?': body });

    const result = await client.callTool({ name: 'get_top_cryptocurrencies', arguments: {} });

    expect(calls).toEqual(['/cryptocurrencies?page=1&limit=50&currency=usd']);
    expect(JSON.parse(textOf(result))).toEqual(body);
  });

  // Regression: market_cap_rank and the 24 h change are null for unranked or new coins, and
  // the old schema rejected the whole page.
  it('accepts coins with null rank and null 24 h change', async () => {
    const unranked = coin({ id: 'new-coin', market_cap_rank: null, price_change_24h: null, price_change_percentage_24h: null });
    const body = { success: true, data: [unranked], pagination: { page: 4, limit: 1, count: 1, hasMore: true } };
    const { client } = await setup({ '/cryptocurrencies?': body });

    const result = await client.callTool({ name: 'get_top_cryptocurrencies', arguments: { page: 4, limit: 1 } });

    expect((result as TextResult).isError).toBeFalsy();
    expect(JSON.parse(textOf(result)).data[0].market_cap_rank).toBeNull();
  });

  it('rejects invalid arguments without calling the backend', async () => {
    const { client, calls } = await setup({});

    const result = await client.callTool({ name: 'get_cryptocurrency_details', arguments: { id: '../health' } });

    expect((result as TextResult).isError).toBe(true);
    expect(textOf(result)).toMatch(/Input validation error/);
    expect(calls).toEqual([]);
  });

  it('URL-encodes the coin id and passes the chart range', async () => {
    const body = { success: true, data: { prices: [[1, 2]], market_caps: [], total_volumes: [] } };
    const { client, calls } = await setup({ '/cryptocurrencies/usd-coin/chart': body });

    await client.callTool({ name: 'get_cryptocurrency_chart', arguments: { id: 'usd-coin', days: 30, currency: 'eur' } });

    expect(calls).toEqual(['/cryptocurrencies/usd-coin/chart?days=30&currency=eur']);
  });

  it('reports a backend error as a tool error with the readable message', async () => {
    const { client } = await setup({ '/cryptocurrencies/nope': new Error('No cryptocurrency found with id "nope".') });

    const result = await client.callTool({ name: 'get_cryptocurrency_details', arguments: { id: 'nope' } });

    expect(result).toMatchObject({ isError: true });
    expect(textOf(result)).toBe('No cryptocurrency found with id "nope".');
  });

  it('reports an unexpected backend response without dumping the schema error', async () => {
    const { client } = await setup({ '/cryptocurrencies/search': { success: true, data: [{ id: 42 }] } });

    const result = await client.callTool({ name: 'search_cryptocurrencies', arguments: { query: 'bit' } });

    expect(result).toMatchObject({ isError: true });
    expect(textOf(result)).toBe('The backend API returned data in an unexpected format.');
  });

  it('returns trending coins', async () => {
    const item = { id: 'pepe', name: 'Pepe', symbol: 'pepe', thumb: '', large: '', market_cap_rank: null, price_btc: 1e-10, score: 0 };
    const { client } = await setup({ '/cryptocurrencies/trending': { success: true, data: { coins: [{ item }] } } });

    const result = await client.callTool({ name: 'get_trending_cryptocurrencies', arguments: {} });

    expect(JSON.parse(textOf(result)).data.coins[0].item.id).toBe('pepe');
  });
});
