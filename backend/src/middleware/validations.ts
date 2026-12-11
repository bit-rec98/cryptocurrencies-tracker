import { NextFunction, Request, Response } from 'express';
import Joi from 'joi';
import { FieldError, ValidationError } from '../errors/app-error';
import {
  CHART_DAYS,
  COIN_ID_MAX_LENGTH,
  COIN_ID_PATTERN,
  DEFAULT_CHART_DAYS,
  DEFAULT_CURRENCY,
  DEFAULT_PAGE,
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
  SEARCH_MAX_LENGTH,
  SEARCH_MIN_LENGTH,
  SUPPORTED_CURRENCIES,
  DEFAULT_SNAPSHOT_DAYS,
  SNAPSHOT_HISTORY_MAX_DAYS,
} from '../domain/constants';

type Location = 'params' | 'query';

interface ValidatedInput {
  params?: unknown;
  query?: unknown;
}

/**
 * Validates `req.params` and `req.query` against Joi schemas. Unknown parameters are rejected.
 * The converted values (numbers, defaults) are stored for the controller in `res.locals`.
 */
export const validate =
  (schemas: Partial<Record<Location, Joi.ObjectSchema>>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const errors: FieldError[] = [];
    const validated: ValidatedInput = {};

    for (const location of ['params', 'query'] as const) {
      const schema = schemas[location];
      if (!schema) continue;

      const { error, value } = schema.validate(req[location] ?? {}, { abortEarly: false, convert: true });
      if (error) {
        errors.push(
          ...error.details.map((detail) => ({
            location,
            field: detail.path.join('.'),
            message: detail.message,
          })),
        );
      } else {
        validated[location] = value;
      }
    }

    if (errors.length > 0) {
      next(new ValidationError('The request has invalid parameters.', errors));
      return;
    }

    res.locals.validated = validated;
    next();
  };

/** Returns the values produced by `validate` for the given location. */
export const getValidated = <T>(res: Response, location: Location): T =>
  (res.locals.validated as ValidatedInput)[location] as T;

const currency = Joi.string()
  .lowercase()
  .valid(...SUPPORTED_CURRENCIES)
  .default(DEFAULT_CURRENCY);

export const cryptocurrencySchemas = {
  coinIdParams: Joi.object({
    id: Joi.string()
      .max(COIN_ID_MAX_LENGTH)
      .pattern(COIN_ID_PATTERN)
      .required()
      .messages({ 'string.pattern.base': '"id" must be a CoinGecko coin id such as "bitcoin" or "usd-coin"' }),
  }),

  listQuery: Joi.object({
    page: Joi.number().integer().min(1).max(10000).default(DEFAULT_PAGE),
    limit: Joi.number().integer().min(1).max(MAX_PAGE_LIMIT).default(DEFAULT_PAGE_LIMIT),
    currency,
  }),

  detailsQuery: Joi.object({ currency }),

  chartQuery: Joi.object({
    days: Joi.number()
      .valid(...CHART_DAYS)
      .default(DEFAULT_CHART_DAYS),
    currency,
  }),

  searchQuery: Joi.object({
    q: Joi.string().trim().min(SEARCH_MIN_LENGTH).max(SEARCH_MAX_LENGTH).required(),
  }),

  snapshotQuery: Joi.object({
    days: Joi.number().integer().min(1).max(SNAPSHOT_HISTORY_MAX_DAYS).default(DEFAULT_SNAPSHOT_DAYS),
  }),

  noQuery: Joi.object({}),
};
