import { Request, Response } from 'express';
import { getValidated } from '../middleware/validations';
import { ICryptocurrencyService } from '../interfaces/icryptocurrency-service';
import { ApiResponse, Cryptocurrency, PaginatedResponse } from '../models/cryptocurrency';

interface ListQuery {
  page: number;
  limit: number;
  currency: string;
}

/** HTTP layer only: reads validated input, calls the service, shapes the response. */
export class CryptocurrencyController {
  constructor(private readonly cryptoService: ICryptocurrencyService) {}

  getTopCryptocurrencies = async (_req: Request, res: Response): Promise<void> => {
    const { page, limit, currency } = getValidated<ListQuery>(res, 'query');
    const cryptos = await this.cryptoService.getTopCryptocurrencies(page, limit, currency);

    const response: PaginatedResponse<Cryptocurrency[]> = {
      success: true,
      data: cryptos,
      pagination: { page, limit, count: cryptos.length, hasMore: cryptos.length === limit },
    };
    res.status(200).json(response);
  };

  getCryptocurrencyById = async (_req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: string }>(res, 'params');
    const { currency } = getValidated<{ currency: string }>(res, 'query');
    const crypto = await this.cryptoService.getCryptocurrencyDetails(id, currency);
    res.status(200).json(ok(crypto));
  };

  getCryptocurrencyChart = async (_req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: string }>(res, 'params');
    const { days, currency } = getValidated<{ days: number; currency: string }>(res, 'query');
    const chartData = await this.cryptoService.getCryptocurrencyChart(id, days, currency);
    res.status(200).json(ok(chartData));
  };

  searchCryptocurrencies = async (_req: Request, res: Response): Promise<void> => {
    const { q } = getValidated<{ q: string }>(res, 'query');
    const results = await this.cryptoService.searchCryptocurrencies(q);
    res.status(200).json(ok(results));
  };

  getTrendingCryptocurrencies = async (_req: Request, res: Response): Promise<void> => {
    const trending = await this.cryptoService.getTrendingCryptocurrencies();
    res.status(200).json(ok(trending));
  };
}

const ok = <T>(data: T): ApiResponse<T> => ({ success: true, data });
