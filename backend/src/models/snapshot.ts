/**
 * Amounts are decimal strings (exact, never floating point) and always travel with an
 * ISO 4217 currency code (coding §16.2).
 */
export interface SnapshotInput {
  coinId: string;
  price: string;
  marketCap: string | null;
  totalVolume: string | null;
  marketCapRank: number | null;
}

export interface SnapshotPoint {
  capturedAt: string;
  price: string;
  marketCap: string | null;
  totalVolume: string | null;
  marketCapRank: number | null;
}

export interface SnapshotHistory {
  coinId: string;
  currency: string;
  from: string;
  to: string;
  snapshots: SnapshotPoint[];
}

export type CaptureResult =
  | { status: 'captured'; slot: string; currency: string; coinCount: number; skippedCoins: number; deletedRuns: number }
  | { status: 'skipped'; slot: string; currency: string; reason: 'already-captured' };
