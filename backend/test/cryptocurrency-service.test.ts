import { CryptocurrencyService } from '../src/services/cryptocurrency-service';
import { ICryptocurrencyRepository } from '../src/interfaces/icryptocurrency-repository';

const createRepositoryStub = (): jest.Mocked<ICryptocurrencyRepository> => ({
  getAllCryptocurrencies: jest.fn().mockResolvedValue([]),
  getCryptocurrencyById: jest.fn().mockResolvedValue({ id: 'bitcoin' }),
  getCryptocurrencyPriceHistory: jest
    .fn()
    .mockResolvedValue({ prices: [], market_caps: [], total_volumes: [] }),
  searchCryptocurrencies: jest.fn().mockResolvedValue([]),
  getTrendingCryptocurrencies: jest.fn().mockResolvedValue({ coins: [] }),
});

describe('CryptocurrencyService', () => {
  let repository: jest.Mocked<ICryptocurrencyRepository>;
  let service: CryptocurrencyService;

  beforeEach(() => {
    repository = createRepositoryStub();
    service = new CryptocurrencyService(repository);
  });

  describe('getTopCryptocurrencies', () => {
    it('passes valid pagination and currency to the repository', async () => {
      await service.getTopCryptocurrencies(2, 25, 'eur');
      expect(repository.getAllCryptocurrencies).toHaveBeenCalledWith(2, 25, 'eur');
    });

    it.each([
      [0, 50],
      [1, 0],
      [1, 251],
    ])('rejects page=%i limit=%i', async (page, limit) => {
      await expect(service.getTopCryptocurrencies(page, limit, 'usd')).rejects.toThrow();
      expect(repository.getAllCryptocurrencies).not.toHaveBeenCalled();
    });

    it('accepts the limit boundaries 1 and 250', async () => {
      await service.getTopCryptocurrencies(1, 1, 'usd');
      await service.getTopCryptocurrencies(1, 250, 'usd');
      expect(repository.getAllCryptocurrencies).toHaveBeenCalledTimes(2);
    });

    it('rejects an unsupported currency', async () => {
      await expect(service.getTopCryptocurrencies(1, 50, 'xyz')).rejects.toThrow(
        'Unsupported currency: xyz',
      );
    });
  });

  describe('getCryptocurrencyDetails', () => {
    it('rejects a blank id', async () => {
      await expect(service.getCryptocurrencyDetails('   ', 'usd')).rejects.toThrow(
        'Cryptocurrency ID is required',
      );
      expect(repository.getCryptocurrencyById).not.toHaveBeenCalled();
    });
  });

  describe('getCryptocurrencyChart', () => {
    it.each([1, 7, 14, 30, 90, 180, 365])('accepts days=%i', async (days) => {
      await service.getCryptocurrencyChart('bitcoin', days, 'usd');
      expect(repository.getCryptocurrencyPriceHistory).toHaveBeenCalledWith('bitcoin', days, 'usd');
    });

    it.each([0, 2, 366])('rejects days=%i', async (days) => {
      await expect(service.getCryptocurrencyChart('bitcoin', days, 'usd')).rejects.toThrow(
        'Unsupported days value',
      );
    });
  });

  describe('searchCryptocurrencies', () => {
    it.each(['', 'a', ' b '])('rejects the too-short query %p', async (query) => {
      await expect(service.searchCryptocurrencies(query)).rejects.toThrow(
        'Search query must be at least 2 characters long',
      );
    });

    it('accepts a two-character query', async () => {
      await service.searchCryptocurrencies('bt');
      expect(repository.searchCryptocurrencies).toHaveBeenCalledWith('bt');
    });
  });
});
