import { CryptoPricePipe } from './crypto-price.pipe';

describe('CryptoPricePipe', () => {
  const pipe = new CryptoPricePipe();

  it.each([
    [null, 'usd', '—'],
    [undefined, 'usd', '—'],
    [Number.NaN, 'usd', '—'],
    [64250.456, 'usd', '$64,250.46'],
    [1.5, 'eur', '€1.50'],
    [0.0523, 'gbp', '£0.0523'],
    [0.000123, 'usd', '$0.000123'],
    [0.00000123, 'usd', '$0.00000123'],
    [0.05, 'btc', '₿0.05000000'],
    [12.5, 'eth', 'Ξ12.50000000'],
    [1234, 'cad', 'CA$1,234'],
  ] as const)('formats %p %s as %p', (value, currency, expected) => {
    expect(pipe.transform(value, currency)).toBe(expected);
  });
});
