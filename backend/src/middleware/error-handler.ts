import { STATUS_CODES } from 'node:http';
import { ErrorRequestHandler, NextFunction, Request, Response } from 'express';
import { AppError, NotFoundError, UnauthorizedError, UpstreamError, ValidationError } from '../errors/app-error';
import { logger } from '../utils/logger';

/** RFC 9457 problem details, plus a stable `code` and the request id. */
interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  code: string;
  requestId?: string;
  errors?: ValidationError['errors'];
}

const hasClientErrorStatus = (err: unknown): err is { status: number } => {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500;
};

const toAppError = (err: unknown): AppError => {
  if (err instanceof AppError) return err;
  // Errors raised by Express itself, such as a malformed percent-encoded path.
  if (hasClientErrorStatus(err)) return new AppError(err.status, 'BAD_REQUEST', 'The request is malformed.');
  return new AppError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
};

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const appError = toAppError(err);
  const logMeta = { code: appError.code, status: appError.status, method: req.method, path: req.originalUrl };

  if (appError.status >= 500) {
    // Log the original error (stack included). Its message never reaches the client.
    const original = err instanceof Error ? err : new Error(String(err));
    logger.error(original.message, { ...logMeta, stack: original.stack });
  } else {
    logger.info(`Request rejected: ${appError.message}`, logMeta);
  }

  const problem: ProblemDetails = {
    type: 'about:blank',
    title: STATUS_CODES[appError.status] ?? 'Error',
    status: appError.status,
    detail: appError.message,
    instance: req.originalUrl.split('?')[0],
    code: appError.code,
    requestId: res.locals.requestId,
    ...(appError instanceof ValidationError && appError.errors.length > 0 && { errors: appError.errors }),
  };

  if (appError instanceof UpstreamError && appError.retryAfterSeconds !== undefined) {
    res.setHeader('Retry-After', String(appError.retryAfterSeconds));
  }

  if (appError instanceof UnauthorizedError) {
    res.setHeader('WWW-Authenticate', 'Bearer');
  }

  res.status(appError.status).type('application/problem+json').json(problem);
};

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
  next(new NotFoundError('ROUTE_NOT_FOUND', `No route matches ${req.method} ${req.originalUrl.split('?')[0]}.`));
};
