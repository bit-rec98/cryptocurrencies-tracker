import { Pool } from 'pg';
import { logger } from '../utils/logger';

export interface PoolOptions {
  connectionString: string;
  max: number;
  applicationName: string;
}

/**
 * A connection pool with bounded waits. TLS settings come from the connection string
 * (`sslmode=verify-full` for hosted databases); certificate checks are never disabled.
 * The server-side statement timeout is set on the database role (scripts/create-app-role.sql),
 * because connection poolers such as PgBouncer can reject it as a connection parameter.
 */
export const createPool = ({ connectionString, max, applicationName }: PoolOptions): Pool => {
  const pool = new Pool({
    connectionString,
    max,
    application_name: applicationName,
    // A serverless database may need a moment to wake up.
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 10_000,
    query_timeout: 15_000,
  });
  // An idle client can lose its connection (for example when a serverless database suspends).
  // The pool discards it; without this listener the error would crash the process.
  pool.on('error', (error) => logger.warn('Idle database connection failed', { error: error.message }));
  return pool;
};
