/**
 * Integration tests against a real PostgreSQL (coding §10.5). Needs TEST_DATABASE_URL, a
 * disposable database whose name contains "test": every test file drops and recreates its schema.
 */
/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/test/integration'],
  setupFiles: ['<rootDir>/test/setup-env.ts'],
  maxWorkers: 1,
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.test.json' }],
  },
};
