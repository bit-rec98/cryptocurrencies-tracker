import winston from 'winston';
import { config } from '../config/config';
import { getRequestId } from './request-context';

const { combine, timestamp, colorize, printf, json, errors } = winston.format;

const REDACTED = '[REDACTED]';
const SENSITIVE_KEY = /pass(word)?|secret|token|api[-_]?key|authorization|cookie/i;

/** Replaces the values of sensitive-looking keys, at any depth, before anything is written. */
const redact = (value: unknown, depth = 0): unknown => {
  if (depth > 5 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      SENSITIVE_KEY.test(key) ? REDACTED : redact(entry, depth + 1),
    ]),
  );
};

const redactFormat = winston.format((info) => {
  for (const key of Object.keys(info)) {
    if (SENSITIVE_KEY.test(key)) {
      info[key] = REDACTED;
    } else if (typeof info[key] === 'object') {
      info[key] = redact(info[key]);
    }
  }
  return info;
});

const requestIdFormat = winston.format((info) => {
  const requestId = getRequestId();
  if (requestId && info.requestId === undefined) info.requestId = requestId;
  return info;
});

const prettyFormat = combine(
  colorize({ all: true }),
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  printf(({ level, message, timestamp, stack, ...meta }) => {
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `[${timestamp}] ${level}: ${stack ?? message}${metaStr}`;
  }),
);

/**
 * Structured logger. Writes to stdout only: hosting platforms collect stdout, and their
 * filesystems are ephemeral.
 */
export const logger = winston.createLogger({
  level: config.log.level === 'silent' ? 'error' : config.log.level,
  silent: config.log.level === 'silent',
  format: combine(
    errors({ stack: true }),
    requestIdFormat(),
    redactFormat(),
    config.log.format === 'json' ? combine(timestamp(), json()) : prettyFormat,
  ),
  transports: [new winston.transports.Console()],
});
