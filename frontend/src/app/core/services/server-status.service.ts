import { Injectable, computed, signal } from '@angular/core';

/** A normal response takes well under this; a sleeping free-tier server takes about a minute. */
export const SLOW_REQUEST_MS = 4_000;

/** Knows whether any API request has been waiting long enough that the server is likely waking up. */
@Injectable({ providedIn: 'root' })
export class ServerStatusService {
  private readonly slowRequests = signal(0);
  readonly wakingUp = computed(() => this.slowRequests() > 0);

  /** Call when a request starts; call the returned function once when it ends. */
  trackRequest(): () => void {
    let slow = false;
    const timer = setTimeout(() => {
      slow = true;
      this.slowRequests.update((count) => count + 1);
    }, SLOW_REQUEST_MS);

    return () => {
      clearTimeout(timer);
      if (slow) this.slowRequests.update((count) => count - 1);
    };
  }
}
