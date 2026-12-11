import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-price-badge',
    imports: [],
    templateUrl: './price-badge.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './price-badge.component.scss'
})
export class PriceBadgeComponent {
  @Input() value: number | null | undefined = null;
  @Input() showIcon = true;

  get isPositive(): boolean {
    return (this.value ?? 0) >= 0;
  }

  get formatted(): string {
    if (this.value == null) return '—';
    return `${Math.abs(this.value).toFixed(2)}%`;
  }
}
