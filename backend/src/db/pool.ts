import { Pool } from 'pg';
import { logger } from '../utils/logger';

export interface PoolOptions {
  connectionString: string;
  max: number;
  applicationName: string;
}

/**
 * A connection pool with bounded waits. TLS settings come from the connection string
 * (`sslmode=require` for hosted databases); certificate checks are never disabled.
 */
export const createPool = ({ connectionString, max, applicationName }: PoolOptions): Pool => {
  const pool = new Pool({
    connectionString,
    max,
    application_name: applicationName,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
    query_timeout: 15_000,
    statement_timeout: 15_000,
  });
  // An idle client can lose its connection (for example when a serverless database suspends).
  // The pool discards it; without this listener the error would crash the process.
  pool.on('error', (error) => logger.warn('Idle database connection failed', { error: error.message }));
  return pool;
};
