import http from 'node:http';
import { AddressInfo } from 'node:net';
import { NotFoundError, UpstreamError } from '../src/errors/app-error';
import { HttpClient } from '../src/utils/http-client';

/** A real local HTTP server, so the Axios error paths are exercised end to end. */
describe('HttpClient error mapping', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const status = Number(req.url?.slice(1)) || 200;
      if (req.url === '/slow') return; // never answers
      if (status === 429) res.setHeader('Retry-After', '12');
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: status === 200 }));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  const client = () => new HttpClient(baseUrl, { timeout: 300 });

  it('returns the response body on success', async () => {
    await expect(client().get('/200')).resolves.toEqual({ ok: true });
  });

  it('maps 404 to NotFoundError', async () => {
    await expect(client().get('/404')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('maps 429 to a 503 UPSTREAM_RATE_LIMITED error carrying Retry-After', async () => {
    const error = await client().get('/429').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UpstreamError);
    expect(error).toMatchObject({ status: 503, code: 'UPSTREAM_RATE_LIMITED', retryAfterSeconds: 12 });
  });

  it('maps 5xx to a 502 UPSTREAM_UNAVAILABLE error', async () => {
    await expect(client().get('/500')).rejects.toMatchObject({ status: 502, code: 'UPSTREAM_UNAVAILABLE' });
  });

  it('maps a timeout to a 504 UPSTREAM_TIMEOUT error', async () => {
    await expect(client().get('/slow')).rejects.toMatchObject({ status: 504, code: 'UPSTREAM_TIMEOUT' });
  });

  it('maps a refused connection to UPSTREAM_UNAVAILABLE', async () => {
    const closed = new HttpClient('http://127.0.0.1:1', { timeout: 300 });
    await expect(closed.get('/x')).rejects.toMatchObject({ status: 502, code: 'UPSTREAM_UNAVAILABLE' });
  });
});
