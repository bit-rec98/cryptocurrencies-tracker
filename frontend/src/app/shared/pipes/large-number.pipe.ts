import { Pipe, PipeTransform } from '@angular/core';
import { CURRENCY_SYMBOLS, Currency } from '../../core/config/api.config';

/**
 * Shortens a number by magnitude (K, M, B, T). Pass the currency for amounts of money; leave it
 * out for plain quantities such as a coin's supply.
 */
@Pipe({ name: 'largeNumber', standalone: true })
export class LargeNumberPipe implements PipeTransform {
  transform(value: number | null | undefined, decimals = 2, currency?: Currency): string {
    if (value == null || isNaN(value)) return '—';

    return `${currency ? CURRENCY_SYMBOLS[currency] : ''}${this.shorten(value, decimals)}`;
  }

  private shorten(value: number, decimals: number): string {
    const abs = Math.abs(value);

    if (abs >= 1_000_000_000_000) {
      return `${(value / 1_000_000_000_000).toFixed(decimals)}T`;
    }
    if (abs >= 1_000_000_000) {
      return `${(value / 1_000_000_000).toFixed(decimals)}B`;
    }
    if (abs >= 1_000_000) {
      return `${(value / 1_000_000).toFixed(decimals)}M`;
    }
    if (abs >= 1_000) {
      return `${(value / 1_000).toFixed(decimals)}K`;
    }

    return value.toFixed(decimals);
  }
}
