import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { Pool } from 'pg';
import { AppConfig } from './config/config';
import { CryptocurrencyController } from './controllers/cryptocurrency-controller';
import { SnapshotController } from './controllers/snapshot-controller';
import { FeatureUnavailableError } from './errors/app-error';
import { IHttpClient } from './interfaces/ihttpclient';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { createRateLimiters } from './middleware/rate-limiter';
import { requestContext } from './middleware/request-context';
import { CryptocurrencyRepository } from './repositories/cryptocurrency-repository';
import { createCryptocurrencyRoutes } from './routes/cryptocurrencies-routes';
import { createHealthRoutes } from './routes/health-routes';
import { createSnapshotHistoryRoutes, createSnapshotJobRoutes } from './routes/snapshot-routes';
import { SnapshotRepository } from './repositories/snapshot-repository';
import { CryptocurrencyService } from './services/cryptocurrency-service';
import { SnapshotService } from './services/snapshot-service';
import { HttpClient } from './utils/http-client';

/** Demo-plan key header. Paid plans use another header and another host (pro-api.coingecko.com). */
const COINGECKO_KEY_HEADER = 'x-cg-demo-api-key';

export interface AppDependencies {
  config: AppConfig;
  /** Overrides the CoinGecko client, for tests. */
  httpClient?: IHttpClient;
  /** The database pool; without it the snapshot feature answers 503. Owned by the caller. */
  pool?: Pool;
  /** Overrides the clock of time-dependent logic, for tests. */
  clock?: () => Date;
}

/** Builds the Express application without starting a server (see server.ts). */
export const createApp = ({ config, httpClient, pool, clock }: AppDependencies): Express => {
  const app = express();

  app.set('trust proxy', config.trustProxy);
  app.locals.shuttingDown = false;

  app.use(requestContext);
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins, methods: ['GET'], optionsSuccessStatus: 204 }));

  app.use(createHealthRoutes());

  const limiters = createRateLimiters(config.rateLimit);

  const coinGeckoClient =
    httpClient ??
    new HttpClient(config.coinGecko.apiUrl, {
      timeout: config.coinGecko.timeoutMs,
      headers: config.coinGecko.apiKey ? { [COINGECKO_KEY_HEADER]: config.coinGecko.apiKey } : {},
    });
  const marketRepository = new CryptocurrencyRepository(coinGeckoClient);
  const controller = new CryptocurrencyController(new CryptocurrencyService(marketRepository));

  const snapshotController = pool
    ? new SnapshotController(
        new SnapshotService(new SnapshotRepository(pool), marketRepository, config.snapshots, clock),
      )
    : undefined;

  // Server-to-server, outside /api (no CORS use, its own rate limit). Registered only when a
  // token is configured, so a deployment without one has no such route at all.
  if (snapshotController && config.snapshots.jobToken) {
    app.use(createSnapshotJobRoutes(snapshotController, config.snapshots.jobToken, limiters.job));
  }

  app.use('/api', limiters.api);
  app.use(
    '/api/v1/cryptocurrencies',
    snapshotController
      ? createSnapshotHistoryRoutes(snapshotController)
      : express.Router().get('/:id/snapshots', () => {
          throw new FeatureUnavailableError('SNAPSHOTS_UNAVAILABLE', 'Snapshot history is not enabled on this server.');
        }),
  );
  app.use('/api/v1/cryptocurrencies', createCryptocurrencyRoutes(controller, limiters.search));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
