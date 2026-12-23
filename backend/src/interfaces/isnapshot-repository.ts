import { SnapshotInput, SnapshotPoint } from '../models/snapshot';

export interface ISnapshotRepository {
  /** True when a run for this slot and currency already succeeded. */
  hasSucceededRun(slotStart: Date, currency: string): Promise<boolean>;
  /**
   * Stores the snapshots and marks the run succeeded, in one transaction. Returns false,
   * and stores nothing, when another run for the slot succeeded first.
   */
  saveSucceededRun(slotStart: Date, currency: string, snapshots: SnapshotInput[]): Promise<boolean>;
  /** Records a failed run, unless the slot already succeeded. */
  recordFailedRun(slotStart: Date, currency: string, errorCode: string): Promise<void>;
  /** Deletes runs (and their snapshots) whose slot starts before `cutoff`. Returns the run count. */
  deleteRunsBefore(cutoff: Date): Promise<number>;
  listForCoin(coinId: string, currency: string, from: Date, to: Date): Promise<SnapshotPoint[]>;
}
