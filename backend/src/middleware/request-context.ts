import { randomUUID } from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { runWithRequestContext } from '../utils/request-context';
import { logger } from '../utils/logger';

const INCOMING_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

/**
 * Assigns each request an id (reusing a well-formed incoming `X-Request-Id`), returns it in the
 * response header, makes it available to every log line, and logs the request when it ends.
 */
export const requestContext = (req: Request, res: Response, next: NextFunction): void => {
  const incoming = req.get('x-request-id');
  const requestId = incoming && INCOMING_REQUEST_ID.test(incoming) ? incoming : randomUUID();
  const startedAt = process.hrtime.bigint();

  res.setHeader('X-Request-Id', requestId);
  res.locals.requestId = requestId;

  res.on('finish', () => {
    logger.http('request completed', {
      requestId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Number((process.hrtime.bigint() - startedAt) / 1_000_000n),
    });
  });

  runWithRequestContext({ requestId }, () => next());
};
