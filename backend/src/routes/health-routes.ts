import express from 'express';

/**
 * Liveness (`/health/live`, also `/health`): the process is up.
 * Readiness (`/health/ready`): the instance accepts traffic; 503 while shutting down.
 * Neither depends on CoinGecko, so an upstream outage does not restart the instance.
 */
export const createHealthRoutes = () => {
  const router = express.Router();

  const live: express.RequestHandler = (_req, res) => {
    res.status(200).json({ status: 'UP', timestamp: new Date().toISOString() });
  };

  router.get('/health', live);
  router.get('/health/live', live);
  router.get('/health/ready', (req, res) => {
    const shuttingDown = req.app.locals.shuttingDown === true;
    res
      .status(shuttingDown ? 503 : 200)
      .json({ status: shuttingDown ? 'SHUTTING_DOWN' : 'READY', timestamp: new Date().toISOString() });
  });

  return router;
};
