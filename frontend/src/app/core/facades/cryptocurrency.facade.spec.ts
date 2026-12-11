import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { CryptocurrencyFacade } from './cryptocurrency.facade';
import { CryptocurrencyRepository } from '../repositories/cryptocurrency.repository';
import { ApiResponse, SearchResult } from '../models/cryptocurrency.model';

const result = (id: string): SearchResult => ({
  id,
  name: id,
  symbol: id,
  thumb: '',
  large: '',
  market_cap_rank: 1,
});

describe('CryptocurrencyFacade', () => {
  let repository: {
    searchCryptocurrencies: ReturnType<typeof vi.fn>;
    getTopCryptocurrencies: ReturnType<typeof vi.fn>;
  };
  let facade: CryptocurrencyFacade;

  beforeEach(() => {
    vi.useFakeTimers();
    repository = { searchCryptocurrencies: vi.fn(), getTopCryptocurrencies: vi.fn() };
    TestBed.configureTestingModule({
      providers: [{ provide: CryptocurrencyRepository, useValue: repository }],
    });
    facade = TestBed.inject(CryptocurrencyFacade);
  });

  afterEach(() => vi.useRealTimers());

  const searchAndWait = (query: string) => {
    facade.search(query);
    vi.advanceTimersByTime(400); // past the 350 ms debounce
  };

  describe('search', () => {
    it('does not call the API for fewer than two characters', () => {
      searchAndWait('b');
      expect(repository.searchCryptocurrencies).not.toHaveBeenCalled();
      expect(facade.searchResults()).toEqual([]);
    });

    it('debounces and stores the results', () => {
      repository.searchCryptocurrencies.mockReturnValue(of({ success: true, data: [result('bitcoin')] }));

      facade.search('bi');
      facade.search('bit');
      vi.advanceTimersByTime(400);

      expect(repository.searchCryptocurrencies).toHaveBeenCalledTimes(1);
      expect(repository.searchCryptocurrencies).toHaveBeenCalledWith('bit');
      expect(facade.searchResults()).toEqual([result('bitcoin')]);
      expect(facade.searchLoading()).toBe(false);
    });

    // Regression: an error used to end the search stream, so later searches did nothing.
    it('keeps working after a failed search', () => {
      repository.searchCryptocurrencies
        .mockReturnValueOnce(throwError(() => new Error('Server error')))
        .mockReturnValueOnce(of({ success: true, data: [result('ethereum')] }) as Observable<ApiResponse<SearchResult[]>>);

      searchAndWait('bitcoin');
      expect(facade.searchResults()).toEqual([]);
      expect(facade.searchLoading()).toBe(false);

      searchAndWait('ethereum');
      expect(repository.searchCryptocurrencies).toHaveBeenCalledTimes(2);
      expect(facade.searchResults()).toEqual([result('ethereum')]);
    });
  });

  describe('loadMarket', () => {
    it('stores the page and its pagination', () => {
      const pagination = { page: 2, limit: 50, count: 50, hasMore: true };
      repository.getTopCryptocurrencies.mockReturnValue(of({ success: true, data: [], pagination }));

      facade.loadMarket(2, 50);

      expect(repository.getTopCryptocurrencies).toHaveBeenCalledWith({ page: 2, limit: 50, currency: 'usd' });
      expect(facade.pagination()).toEqual(pagination);
      expect(facade.marketLoading()).toBe(false);
    });

    it('exposes the error message when loading fails', () => {
      repository.getTopCryptocurrencies.mockReturnValue(throwError(() => new Error('Server error. Please try again later.')));

      facade.loadMarket();

      expect(facade.marketError()).toBe('Server error. Please try again later.');
      expect(facade.marketLoading()).toBe(false);
    });
  });
});
