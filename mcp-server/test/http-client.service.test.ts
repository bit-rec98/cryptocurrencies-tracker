import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { toToolError } from '../src/services/http-client.service.js';

const responseError = (status: number, data: unknown) =>
  new AxiosError('Request failed', 'ERR_BAD_RESPONSE', undefined, undefined, {
    status,
    statusText: 'x',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data,
  });

describe('toToolError', () => {
  it('uses the problem detail returned by the backend', () => {
    const error = toToolError(responseError(404, { detail: 'No cryptocurrency found with id "x".' }));
    expect(error.message).toBe('No cryptocurrency found with id "x".');
  });

  it.each([
    [400, 'The backend rejected the request parameters.'],
    [429, 'Rate limit exceeded. Please try again later.'],
    [503, 'The backend API failed. Please try again later.'],
  ])('falls back to a generic message for %i without a detail', (status, message) => {
    expect(toToolError(responseError(status, '<html>')).message).toBe(message);
  });

  it('names the configured backend URL when it is unreachable', () => {
    const error = toToolError(new AxiosError('connect ECONNREFUSED', 'ECONNREFUSED'), 'https://api.example/api/v1');
    expect(error.message).toBe('The backend API is not reachable at https://api.example/api/v1. Is it running?');
  });

  it('reports a timeout', () => {
    expect(toToolError(new AxiosError('timeout', 'ECONNABORTED')).message).toMatch(/did not respond in time/);
  });
});
