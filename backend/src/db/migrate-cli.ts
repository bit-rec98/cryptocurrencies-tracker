/**
 * `npm run migrate`: applies pending migrations. Run it as an explicit deployment step,
 * with DATABASE_MIGRATION_URL set to the schema-owner role (operations §7.3).
 */
import { config } from '../config/config';
import { logger } from '../utils/logger';
import { migrate } from './migrate';
import { createPool } from './pool';

const main = async (): Promise<void> => {
  const connectionString = config.database.migrationUrl ?? config.database.url;
  if (!connectionString) {
    throw new Error('Set DATABASE_MIGRATION_URL (or DATABASE_URL) to run migrations.');
  }
  const pool = createPool({ connectionString, max: 1, applicationName: 'crypto-tracker-migrate' });
  try {
    const applied = await migrate(pool);
    logger.info(applied.length > 0 ? 'Migrations applied' : 'Database schema is up to date', { applied });
  } finally {
    await pool.end();
  }
};

main().catch((error: unknown) => {
  logger.error('Migration failed', { error: error instanceof Error ? error.message : String(error) });
  process.exit(1);
});
