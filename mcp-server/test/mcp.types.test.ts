import { describe, expect, it } from 'vitest';
import {
  GetCryptoChartArgsSchema,
  GetCryptoDetailsArgsSchema,
  GetTopCryptosArgsSchema,
  SearchCryptosArgsSchema,
} from '../src/types/mcp.types.js';

describe('tool argument schemas', () => {
  it('fills the defaults for get_top_cryptocurrencies', () => {
    expect(GetTopCryptosArgsSchema.parse({})).toEqual({ page: 1, limit: 50, currency: 'usd' });
  });

  it.each([{ page: 0 }, { page: 1.5 }, { limit: 0 }, { limit: 251 }, { currency: 'xyz' }, { extra: true }])(
    'rejects invalid top-list arguments %o',
    (args) => {
      expect(GetTopCryptosArgsSchema.safeParse(args).success).toBe(false);
    },
  );

  it.each(['../health', 'bit/coin', 'BTC', '-x', 'a..b'])('rejects the coin id %p', (id) => {
    expect(GetCryptoDetailsArgsSchema.safeParse({ id }).success).toBe(false);
    expect(GetCryptoChartArgsSchema.safeParse({ id }).success).toBe(false);
  });

  it('requires a non-empty id for details', () => {
    expect(GetCryptoDetailsArgsSchema.safeParse({}).success).toBe(false);
    expect(GetCryptoDetailsArgsSchema.safeParse({ id: '' }).success).toBe(false);
    expect(GetCryptoDetailsArgsSchema.safeParse({ id: 'bitcoin' }).success).toBe(true);
  });

  it.each([1, 7, 14, 30, 90, 180, 365])('accepts chart days=%i', (days) => {
    expect(GetCryptoChartArgsSchema.safeParse({ id: 'bitcoin', days }).success).toBe(true);
  });

  it.each([0, 2, 366])('rejects chart days=%i', (days) => {
    expect(GetCryptoChartArgsSchema.safeParse({ id: 'bitcoin', days }).success).toBe(false);
  });

  it('requires a search query of at least two characters', () => {
    expect(SearchCryptosArgsSchema.safeParse({ query: 'b' }).success).toBe(false);
    expect(SearchCryptosArgsSchema.safeParse({ query: ' b ' }).success).toBe(false);
    expect(SearchCryptosArgsSchema.parse({ query: ' bt ' })).toEqual({ query: 'bt' });
  });
});
