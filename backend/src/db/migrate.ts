import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';
import { logger } from '../utils/logger';

/** `backend/migrations`, from both `src/db` (tsx, tests) and `dist/db` (compiled). */
export const MIGRATIONS_DIR = path.resolve(__dirname, '../../migrations');

const FILE_PATTERN = /^(\d{4})_([a-z0-9_]+)\.sql$/;
/** Arbitrary constant for pg_advisory_lock, so two deploys cannot migrate at the same time. */
const LOCK_KEY = 4_217_001;

interface Migration {
  version: string;
  name: string;
  sql: string;
  checksum: string;
}

const loadMigrations = async (dir: string): Promise<Migration[]> => {
  const files = (await readdir(dir)).filter((file) => file.endsWith('.sql')).sort();
  return Promise.all(
    files.map(async (file) => {
      const match = FILE_PATTERN.exec(file);
      if (!match) throw new Error(`Migration file name must look like 0001_description.sql: ${file}`);
      const sql = await readFile(path.join(dir, file), 'utf8');
      return { version: match[1], name: match[2], sql, checksum: createHash('sha256').update(sql).digest('hex') };
    }),
  );
};

/**
 * Applies pending migrations in order, each in its own transaction. Applied migrations must
 * not change: a checksum mismatch stops the run (create a new migration instead).
 * Returns the versions applied by this call.
 */
export const migrate = async (pool: Pool, dir: string = MIGRATIONS_DIR): Promise<string[]> => {
  const migrations = await loadMigrations(dir);
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migration (
        version     text        NOT NULL,
        name        text        NOT NULL,
        checksum    text        NOT NULL,
        applied_at  timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT schema_migration_pk PRIMARY KEY (version)
      )`);
    const { rows } = await client.query<{ version: string; checksum: string }>(
      'SELECT version, checksum FROM schema_migration',
    );
    const applied = new Map(rows.map((row) => [row.version, row.checksum]));

    const newlyApplied: string[] = [];
    for (const migration of migrations) {
      const checksum = applied.get(migration.version);
      if (checksum !== undefined) {
        if (checksum !== migration.checksum) {
          throw new Error(`Migration ${migration.version}_${migration.name} changed after it was applied.`);
        }
        continue;
      }
      await client.query('BEGIN');
      try {
        await client.query(migration.sql);
        await client.query('INSERT INTO schema_migration (version, name, checksum) VALUES ($1, $2, $3)', [
          migration.version,
          migration.name,
          migration.checksum,
        ]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
      logger.info('Applied migration', { version: migration.version, name: migration.name });
      newlyApplied.push(migration.version);
    }
    return newlyApplied;
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => undefined);
    client.release();
  }
};
