import express, { RequestHandler } from 'express';
import { CryptocurrencyController } from '../controllers/cryptocurrency-controller';
import { cryptocurrencySchemas as schemas, validate } from '../middleware/validations';

export const createCryptocurrencyRoutes = (
  controller: CryptocurrencyController,
  searchLimiter: RequestHandler,
) => {
  const router = express.Router();

  router.get('/', validate({ query: schemas.listQuery }), controller.getTopCryptocurrencies);
  router.get('/trending', validate({ query: schemas.noQuery }), controller.getTrendingCryptocurrencies);
  router.get('/search', searchLimiter, validate({ query: schemas.searchQuery }), controller.searchCryptocurrencies);
  router.get(
    '/:id',
    validate({ params: schemas.coinIdParams, query: schemas.detailsQuery }),
    controller.getCryptocurrencyById,
  );
  router.get(
    '/:id/chart',
    validate({ params: schemas.coinIdParams, query: schemas.chartQuery }),
    controller.getCryptocurrencyChart,
  );

  return router;
};
