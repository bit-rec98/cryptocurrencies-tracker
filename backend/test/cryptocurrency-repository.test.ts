import { CryptocurrencyRepository } from '../src/repositories/cryptocurrency-repository';
import { IHttpClient } from '../src/interfaces/ihttpclient';

const createHttpClientStub = (response: unknown): jest.Mocked<IHttpClient> => ({
  get: jest.fn().mockResolvedValue(response),
});

// The repository keeps a module-level cache, so each test uses a distinct coin id.
describe('CryptocurrencyRepository.getCryptocurrencyById', () => {
  it('flattens currency-keyed market data for the requested currency', async () => {
    const httpClient = createHttpClientStub({
      id: 'mapping-coin',
      symbol: 'map',
      name: 'Mapping Coin',
      image: { large: 'large.png', small: 'small.png' },
      market_cap_rank: 3,
      last_updated: '2026-12-11T00:00:00.000Z',
      market_data: {
        current_price: { usd: 100, eur: 90 },
        market_cap: { usd: 1_000, eur: 900 },
        total_volume: { usd: 50, eur: 45 },
        high_24h: { eur: 95 },
        low_24h: { eur: 85 },
        fully_diluted_valuation: {},
        price_change_percentage_24h: 1.5,
        circulating_supply: 10,
        total_supply: null,
        max_supply: 21,
      },
    });
    const repository = new CryptocurrencyRepository(httpClient);

    const result = await repository.getCryptocurrencyById('mapping-coin', 'EUR');

    expect(result).toMatchObject({
      id: 'mapping-coin',
      image: 'large.png',
      current_price: 90,
      market_cap: 900,
      total_volume: 45,
      high_24h: 95,
      low_24h: 85,
      fully_diluted_valuation: null,
      price_change_percentage_24h: 1.5,
      total_supply: null,
      max_supply: 21,
    });
  });

  it('falls back to safe defaults when market data is missing', async () => {
    const httpClient = createHttpClientStub({ id: 'bare-coin', symbol: 'bare', name: 'Bare' });
    const repository = new CryptocurrencyRepository(httpClient);

    const result = await repository.getCryptocurrencyById('bare-coin', 'usd');

    expect(result).toMatchObject({ image: '', current_price: 0, max_supply: null, ath_date: '' });
  });

  it('serves a repeated request from the cache', async () => {
    const httpClient = createHttpClientStub({ id: 'cached-coin', market_data: {} });
    const repository = new CryptocurrencyRepository(httpClient);

    await repository.getCryptocurrencyById('cached-coin', 'usd');
    await repository.getCryptocurrencyById('cached-coin', 'usd');

    expect(httpClient.get).toHaveBeenCalledTimes(1);
  });
});
