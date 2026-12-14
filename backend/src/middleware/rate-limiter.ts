import { NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AppConfig } from '../config/config';
import { RateLimitedError } from '../errors/app-error';

/**
 * Per-client-IP limits. Behind a proxy, `trust proxy` (TRUST_PROXY) must be set so that
 * `req.ip` is the client and not the proxy.
 */
export const createRateLimiters = (options: AppConfig['rateLimit']) => {
  const rejectWith = (detail: string) => (_req: Request, _res: Response, next: NextFunction) =>
    next(new RateLimitedError(detail));

  return {
    api: rateLimit({
      windowMs: options.windowMs,
      limit: options.max,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: rejectWith('Too many requests from this client. Please try again later.'),
    }),
    search: rateLimit({
      windowMs: options.windowMs,
      limit: options.searchMax,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: rejectWith('Too many search requests from this client. Please try again later.'),
    }),
    /** The scheduler calls the job once an hour; this only slows down token guessing. */
    job: rateLimit({
      windowMs: options.windowMs,
      limit: 10,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: rejectWith('Too many job requests. Please try again later.'),
    }),
  };
};
