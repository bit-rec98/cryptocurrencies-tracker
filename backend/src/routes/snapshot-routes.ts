import express, { RequestHandler } from 'express';
import { SnapshotController } from '../controllers/snapshot-controller';
import { requireBearerToken } from '../middleware/bearer-auth';
import { cryptocurrencySchemas as schemas, validate } from '../middleware/validations';

/** POST /internal/jobs/market-snapshot: called by the scheduler (ADR-002). No body is read. */
export const createSnapshotJobRoutes = (controller: SnapshotController, jobToken: string, limiter: RequestHandler) => {
  const router = express.Router();
  router.post(
    '/internal/jobs/market-snapshot',
    limiter,
    requireBearerToken(jobToken),
    validate({ query: schemas.noQuery }),
    controller.capture,
  );
  return router;
};

/** GET /api/v1/cryptocurrencies/:id/snapshots */
export const createSnapshotHistoryRoutes = (controller: SnapshotController) => {
  const router = express.Router();
  router.get(
    '/:id/snapshots',
    validate({ params: schemas.coinIdParams, query: schemas.snapshotQuery }),
    controller.history,
  );
  return router;
};
