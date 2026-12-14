import http from 'node:http';
import { AddressInfo } from 'node:net';
import request from 'supertest';
import { createApp } from '../src/app';
import { testConfig } from './helpers/test-app';

/** The real HTTP client against a local server, to check what is sent to CoinGecko. */
describe('CoinGecko authentication', () => {
  let server: http.Server;
  let received: http.IncomingHttpHeaders;

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      received = req.headers;
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"coins":[]}');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  });
  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  it.each([
    ['sends the Demo plan header when a key is set', 'fake-demo-key', 'fake-demo-key'],
    ['sends no key header without a key', '', undefined],
  ])('%s', async (_label, key, expected) => {
    const COINGECKO_API_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const app = createApp({ config: testConfig({ COINGECKO_API_URL, COINGECKO_API_KEY: key }) });

    expect((await request(app).get('/api/v1/cryptocurrencies/trending')).status).toBe(200);
    expect(received['x-cg-demo-api-key']).toBe(expected);
  });
});
