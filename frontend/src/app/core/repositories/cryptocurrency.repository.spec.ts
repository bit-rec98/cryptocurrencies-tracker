import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CryptocurrencyRepository } from './cryptocurrency.repository';
import { API_BASE_URL } from '../config/api.config';

describe('CryptocurrencyRepository', () => {
  let repository: CryptocurrencyRepository;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    repository = TestBed.inject(CryptocurrencyRepository);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('sends pagination and currency as query parameters', () => {
    repository.getTopCryptocurrencies({ page: 2, limit: 25, currency: 'eur' }).subscribe();
    backend.expectOne(`${API_BASE_URL}/cryptocurrencies?page=2&limit=25&currency=eur`).flush({});
  });

  it('URL-encodes the coin id taken from the route', () => {
    repository.getCryptocurrencyById('../health', 'usd').subscribe();
    repository.getCryptocurrencyChart('a/b', 30, 'usd').subscribe();

    backend.expectOne(`${API_BASE_URL}/cryptocurrencies/..%2Fhealth?currency=usd`).flush({});
    backend.expectOne(`${API_BASE_URL}/cryptocurrencies/a%2Fb/chart?days=30&currency=usd`).flush({});
  });
});
