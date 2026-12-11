import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CryptoHandlers } from '../src/handlers/crypto.handlers.js';
import type { CryptocurrencyService } from '../src/services/cryptocurrency.service.js';

const createServiceStub = () => ({
  getTopCryptocurrencies: vi.fn().mockResolvedValue({ success: true, data: [] }),
  getCryptocurrencyDetails: vi.fn().mockResolvedValue({ success: true, data: { id: 'bitcoin' } }),
  getCryptocurrencyChart: vi.fn().mockResolvedValue({ success: true, data: { prices: [] } }),
  searchCryptocurrencies: vi.fn().mockResolvedValue({ success: true, data: [] }),
  getTrendingCryptocurrencies: vi.fn().mockResolvedValue({ success: true, data: { coins: [] } }),
});

describe('CryptoHandlers', () => {
  let service: ReturnType<typeof createServiceStub>;
  let handlers: CryptoHandlers;

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    service = createServiceStub();
    handlers = new CryptoHandlers(service as unknown as CryptocurrencyService);
  });

  it('lists the five tools', () => {
    expect(handlers.getTools().map((tool) => tool.name)).toEqual([
      'get_top_cryptocurrencies',
      'get_cryptocurrency_details',
      'get_cryptocurrency_chart',
      'search_cryptocurrencies',
      'get_trending_cryptocurrencies',
    ]);
  });

  it('returns the service result as JSON text content', async () => {
    const result = await handlers.handleToolCall('get_cryptocurrency_details', { id: 'bitcoin' });

    expect(service.getCryptocurrencyDetails).toHaveBeenCalledWith({ id: 'bitcoin' });
    expect(result.content).toEqual([
      { type: 'text', text: JSON.stringify({ success: true, data: { id: 'bitcoin' } }, null, 2) },
    ]);
  });

  it('rejects invalid arguments before calling the backend', async () => {
    await expect(handlers.handleToolCall('search_cryptocurrencies', { query: 'b' })).rejects.toThrow();
    expect(service.searchCryptocurrencies).not.toHaveBeenCalled();
  });

  it('rejects an unknown tool name', async () => {
    await expect(handlers.handleToolCall('drop_database', {})).rejects.toThrow('Unknown tool: drop_database');
  });
});
