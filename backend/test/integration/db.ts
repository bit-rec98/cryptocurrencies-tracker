import { Pool } from 'pg';
import { migrate } from '../../src/db/migrate';
import { createPool } from '../../src/db/pool';

/**
 * A pool on TEST_DATABASE_URL with a freshly migrated, empty schema. Refuses any database
 * whose name does not contain "test", because the schema is dropped.
 */
export const createTestDatabase = async (options: { migrate?: boolean } = {}): Promise<Pool> => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('Set TEST_DATABASE_URL to a disposable PostgreSQL database (see backend/README.md).');
  }
  const name = new URL(url).pathname.slice(1);
  if (!name.includes('test')) {
    throw new Error(`Refusing to reset "${name}": the test database name must contain "test".`);
  }

  const pool = createPool({ connectionString: url, max: 4, applicationName: 'crypto-tracker-test' });
  await pool.query('DROP SCHEMA public CASCADE');
  await pool.query('CREATE SCHEMA public');
  if (options.migrate !== false) {
    await migrate(pool);
  }
  return pool;
};
