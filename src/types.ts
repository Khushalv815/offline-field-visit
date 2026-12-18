export type Outcome = 'sale' | 'follow_up' | 'no_sale' | 'closed';

export const OUTCOMES: { value: Outcome; label: string }[] = [
  { value: 'sale', label: 'Sale' },
  { value: 'follow_up', label: 'Follow up' },
  { value: 'no_sale', label: 'No sale' },
  { value: 'closed', label: 'Shop closed' },
];

export const outcomeLabel = (o: Outcome) =>
  OUTCOMES.find((x) => x.value === o)?.label ?? o;

/**
 * pending  = saved on the phone, not on the server yet (also covers "waiting to retry")
 * syncing  = a request is in flight right now (never persisted, see store merge)
 * synced   = server accepted it
 */
export type SyncStatus = 'pending' | 'syncing' | 'synced';

export interface Visit {
  /** Generated on the phone. Doubles as the idempotency key for the server. */
  id: string;
  shopName: string;
  outcome: Outcome;
  note: string;
  photoUri: string | null;
  createdAt: string; // ISO
  status: SyncStatus;
  attempts: number;
  /** epoch ms; null = try as soon as possible */
  nextAttemptAt: number | null;
  lastError: string | null;
  syncedAt: number | null;
}

export interface NewVisitInput {
  shopName: string;
  outcome: Outcome;
  note: string;
  photoUri?: string | null;
}
