import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  const failWith = async (status: number, body: string | object | null = null): Promise<string> => {
    const request = firstValueFrom(http.get('/api/test'));
    backend.expectOne('/api/test').flush(body, { status, statusText: 'x' });
    return request.then(
      () => 'no error',
      (error: Error) => error.message,
    );
  };

  it('shows the problem detail for a 400', async () => {
    const message = await failWith(400, { code: 'VALIDATION_ERROR', detail: 'The request has invalid parameters.' });
    expect(message).toBe('The request has invalid parameters.');
  });

  it('falls back to a generic message for a 400 without a problem body', async () => {
    expect(await failWith(400, '<html>')).toBe('An unexpected error occurred');
  });

  it.each([
    [404, 'The requested resource was not found.'],
    [429, 'Too many requests. Please wait before trying again.'],
    [503, 'Server error. Please try again later.'],
  ])('maps status %i to a fixed message', async (status, expected) => {
    expect(await failWith(status, { detail: 'internal detail' })).toBe(expected);
  });

  it('reports a network failure', async () => {
    const request = firstValueFrom(http.get('/api/test'));
    backend.expectOne('/api/test').error(new ProgressEvent('error'));
    await expect(request).rejects.toThrow('Unable to reach the server. Please check your connection.');
  });
});
