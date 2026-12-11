import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { AppConfig } from './config/config';
import { CryptocurrencyController } from './controllers/cryptocurrency-controller';
import { IHttpClient } from './interfaces/ihttpclient';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { createRateLimiters } from './middleware/rate-limiter';
import { requestContext } from './middleware/request-context';
import { CryptocurrencyRepository } from './repositories/cryptocurrency-repository';
import { createCryptocurrencyRoutes } from './routes/cryptocurrencies-routes';
import { createHealthRoutes } from './routes/health-routes';
import { CryptocurrencyService } from './services/cryptocurrency-service';
import { HttpClient } from './utils/http-client';

export interface AppDependencies {
  config: AppConfig;
  /** Overrides the CoinGecko client, for tests. */
  httpClient?: IHttpClient;
}

/** Builds the Express application without starting a server (see server.ts). */
export const createApp = ({ config, httpClient }: AppDependencies): Express => {
  const app = express();

  app.set('trust proxy', config.trustProxy);
  app.locals.shuttingDown = false;

  app.use(requestContext);
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins, methods: ['GET'], optionsSuccessStatus: 204 }));

  app.use(createHealthRoutes());

  const limiters = createRateLimiters(config.rateLimit);
  app.use('/api', limiters.api);

  const coinGeckoClient =
    httpClient ??
    new HttpClient(config.coinGecko.apiUrl, {
      timeout: config.coinGecko.timeoutMs,
      headers: config.coinGecko.apiKey ? { 'x-cg-api-key': config.coinGecko.apiKey } : {},
    });
  const controller = new CryptocurrencyController(
    new CryptocurrencyService(new CryptocurrencyRepository(coinGeckoClient)),
  );
  app.use('/api/v1/cryptocurrencies', createCryptocurrencyRoutes(controller, limiters.search));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
