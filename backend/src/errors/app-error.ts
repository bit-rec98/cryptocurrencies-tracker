/**
 * Errors the API turns into RFC 9457 problem responses. Each carries an HTTP status and a
 * stable machine-readable `code`; `detail` is safe to show to API clients.
 */
export interface FieldError {
  location: 'query' | 'params';
  field: string;
  message: string;
}

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    detail: string,
    options?: { cause?: unknown },
  ) {
    super(detail, options);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(
    detail: string,
    readonly errors: FieldError[] = [],
  ) {
    super(400, 'VALIDATION_ERROR', detail);
  }
}

export class NotFoundError extends AppError {
  constructor(code: string, detail: string, options?: { cause?: unknown }) {
    super(404, code, detail, options);
  }
}

/** Missing or wrong credentials. The detail never says which. */
export class UnauthorizedError extends AppError {
  constructor() {
    super(401, 'UNAUTHORIZED', 'Authentication is required.');
  }
}

/** A feature that this deployment has not configured (for example, no database). */
export class FeatureUnavailableError extends AppError {
  constructor(code: string, detail: string) {
    super(503, code, detail);
  }
}

export class RateLimitedError extends AppError {
  constructor(detail = 'Too many requests. Please try again later.') {
    super(429, 'RATE_LIMITED', detail);
  }
}

/** The upstream market-data provider failed; never exposes the provider's own message. */
export class UpstreamError extends AppError {
  constructor(
    status: 502 | 503 | 504,
    code: 'UPSTREAM_UNAVAILABLE' | 'UPSTREAM_RATE_LIMITED' | 'UPSTREAM_TIMEOUT',
    detail: string,
    options?: { cause?: unknown; retryAfterSeconds?: number },
  ) {
    super(status, code, detail, options);
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }

  readonly retryAfterSeconds?: number;
}
