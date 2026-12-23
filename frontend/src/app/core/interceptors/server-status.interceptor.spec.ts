import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SLOW_REQUEST_MS, ServerStatusService } from '../services/server-status.service';
import { serverStatusInterceptor } from './server-status.interceptor';

describe('serverStatusInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let status: ServerStatusService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([serverStatusInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    status = TestBed.inject(ServerStatusService);
  });

  afterEach(() => vi.useRealTimers());

  it('stays quiet for a normal response', () => {
    http.get('/a').subscribe();
    vi.advanceTimersByTime(SLOW_REQUEST_MS - 1);
    backend.expectOne('/a').flush({});
    vi.advanceTimersByTime(SLOW_REQUEST_MS);
    expect(status.wakingUp()).toBe(false);
  });

  it('reports a slow server until every slow request has ended', () => {
    http.get('/a').subscribe();
    http.get('/b').subscribe({ error: () => undefined });
    vi.advanceTimersByTime(SLOW_REQUEST_MS);
    expect(status.wakingUp()).toBe(true);

    backend.expectOne('/a').flush({});
    expect(status.wakingUp()).toBe(true);
    backend.expectOne('/b').flush(null, { status: 503, statusText: 'Unavailable' });
    expect(status.wakingUp()).toBe(false);
  });

  it('stops when the request is cancelled', () => {
    const request = http.get('/a').subscribe();
    vi.advanceTimersByTime(SLOW_REQUEST_MS);
    request.unsubscribe();
    expect(status.wakingUp()).toBe(false);
  });
});
