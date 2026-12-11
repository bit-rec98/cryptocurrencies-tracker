import { createHash, timingSafeEqual } from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../errors/app-error';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/**
 * Requires `Authorization: Bearer <token>`. The comparison is constant-time: both sides are
 * hashed to the same length first, so neither the content nor the length of the expected
 * token leaks through timing. Failures get one generic 401.
 */
export const requireBearerToken = (expectedToken: string) => {
  const expected = digest(expectedToken);
  return (req: Request, _res: Response, next: NextFunction): void => {
    const match = /^Bearer ([^\s]+)$/.exec(req.get('authorization') ?? '');
    if (!match || !timingSafeEqual(digest(match[1]), expected)) {
      next(new UnauthorizedError());
      return;
    }
    next();
  };
};
