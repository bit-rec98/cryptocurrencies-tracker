import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { CryptocurrencyFacade } from './cryptocurrency.facade';
import { CryptocurrencyRepository } from '../repositories/cryptocurrency.repository';
import { SettingsService } from '../services/settings.service';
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
    const page = (id: string) => ({ success: true, data: [{ id }], pagination: { page: 1, limit: 50, count: 1, hasMore: false } });
    const ids = () => facade.cryptocurrencies().map((coin) => coin.id);

    // Regression: the cache ignored the currency, so old amounts were shown with the new symbol.
    it('requests the market again when the currency changes', () => {
      repository.getTopCryptocurrencies.mockReturnValueOnce(of(page('in-usd'))).mockReturnValueOnce(of(page('in-eur')));
      facade.loadMarket();
      facade.loadMarket();
      expect(repository.getTopCryptocurrencies).toHaveBeenCalledTimes(1);

      TestBed.inject(SettingsService).setCurrency('eur');
      facade.loadMarket();

      expect(repository.getTopCryptocurrencies).toHaveBeenLastCalledWith({ page: 1, limit: 50, currency: 'eur' });
      expect(ids()).toEqual(['in-eur']);
    });

    it('ignores a late response for an earlier request', () => {
      const slow = new Subject<ReturnType<typeof page>>();
      repository.getTopCryptocurrencies.mockReturnValueOnce(slow).mockReturnValueOnce(of(page('new')));
      facade.loadMarket(1);
      facade.loadMarket(2);

      slow.next(page('old'));

      expect(ids()).toEqual(['new']);
      expect(facade.marketLoading()).toBe(false);
    });

    it('clears an earlier error when cached data is shown again', () => {
      const settings = TestBed.inject(SettingsService);
      repository.getTopCryptocurrencies
        .mockReturnValueOnce(of(page('in-usd')))
        .mockReturnValueOnce(throwError(() => new Error('Server error')));
      facade.loadMarket();
      settings.setCurrency('eur');
      facade.loadMarket();
      expect(facade.marketError()).toBe('Server error');

      settings.setCurrency('usd');
      facade.loadMarket();

      expect(facade.marketError()).toBeNull();
      expect(ids()).toEqual(['in-usd']);
    });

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
