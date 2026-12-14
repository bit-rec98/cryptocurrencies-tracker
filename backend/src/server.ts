import { createApp } from './app';
import { config } from './config/config';
import { createPool } from './db/pool';
import { SnapshotRepository } from './repositories/snapshot-repository';
import { purgeExpiredSnapshots } from './services/snapshot-service';
import { logger } from './utils/logger';

const pool = config.database.url
  ? createPool({ connectionString: config.database.url, max: config.database.poolMax, applicationName: 'crypto-tracker-api' })
  : undefined;
if (!pool) {
  logger.info('DATABASE_URL is not set: market snapshots are disabled');
}

const app = createApp({ config, pool });

if (pool) {
  // The schedule may have been off while the server was down or asleep.
  purgeExpiredSnapshots(new SnapshotRepository(pool), new Date()).catch((error: Error) =>
    logger.warn('Could not purge expired snapshots at startup', { error: error.message }),
  );
}
if (config.nodeEnv === 'production' && !config.coinGecko.apiKey) {
  logger.warn('COINGECKO_API_KEY is not set: keyless access is limited to a few calls a minute');
}

const server = app.listen(config.port, () => {
  logger.info('Server listening', { port: config.port, nodeEnv: config.nodeEnv });
});

server.on('error', (error) => {
  logger.error('Server failed to start', { error: error.message });
  process.exit(1);
});

let shuttingDown = false;

/** Stops accepting connections, lets in-flight requests finish, then exits. */
const shutdown = (signal: NodeJS.Signals): void => {
  if (shuttingDown) return;
  shuttingDown = true;
  app.locals.shuttingDown = true;
  logger.info('Shutting down', { signal });

  setTimeout(() => {
    logger.error('Forced shutdown: connections still open after timeout', { timeoutMs: config.shutdownTimeoutMs });
    process.exit(1);
  }, config.shutdownTimeoutMs).unref();

  server.close((error) => {
    if (error) {
      logger.error('Error while closing the server', { error: error.message });
      process.exit(1);
    }
    logger.info('Server closed');
    void (pool?.end() ?? Promise.resolve())
      .catch((poolError: Error) => logger.warn('Error while closing the database pool', { error: poolError.message }))
      .finally(() => process.exit(0));
  });
  server.closeIdleConnections();
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// The process state is unknown after these; log and exit so the platform restarts it.
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', { reason: reason instanceof Error ? reason.stack : String(reason) });
  process.exit(1);
});
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', { stack: error.stack });
  process.exit(1);
});
