import { LargeNumberPipe } from './large-number.pipe';

describe('LargeNumberPipe', () => {
  const pipe = new LargeNumberPipe();

  it.each([
    [null, '—'],
    [Number.NaN, '—'],
    [999, '999.00'],
    [1_500, '1.50K'],
    [2_340_000, '2.34M'],
    [1_200_000_000, '1.20B'],
    [3_100_000_000_000, '3.10T'],
    [-2_500_000, '-2.50M'],
  ])('formats %p as %p', (value, expected) => {
    expect(pipe.transform(value)).toBe(expected);
  });

  it('honours the decimals argument', () => {
    expect(pipe.transform(1_234_567, 0)).toBe('1M');
  });

  it('adds the symbol of the currency, for amounts only', () => {
    expect(new LargeNumberPipe().transform(1_500_000, 2, 'eur')).toBe('€1.50M');
    expect(new LargeNumberPipe().transform(1_500_000, 2)).toBe('1.50M');
    expect(new LargeNumberPipe().transform(null, 2, 'eur')).toBe('—');
  });
});
