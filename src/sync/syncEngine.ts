import type { Visit } from '../types';

/**
 * Pure sync + retry logic. No React, no storage, no network of its own:
 * the caller injects `send` and the clock, which is what makes it testable.
 */

export const BASE_DELAY_MS = 2_000;
export const MAX_DELAY_MS = 5 * 60_000;

export type SendFn = (visit: Visit) => Promise<void>;

/** 1st failure -> 2s, then 4s, 8s ... capped at 5 min. */
export function backoffDelay(attempts: number): number {
  const exp = Math.max(0, attempts - 1);
  return Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** exp);
}

/** A visit is due if it is waiting and its backoff has elapsed (or we force it). */
export function isDue(visit: Visit, now: number, force = false): boolean {
  if (visit.status !== 'pending') return false;
  return force || visit.nextAttemptAt === null || visit.nextAttemptAt <= now;
}

/** Try to send one visit; always resolves with the updated visit. Never throws. */
export async function attemptSync(visit: Visit, send: SendFn, now: number): Promise<Visit> {
  try {
    await send(visit);
    return { ...visit, status: 'synced', syncedAt: now, nextAttemptAt: null, lastError: null };
  } catch (e) {
    const attempts = visit.attempts + 1;
    return {
      ...visit,
      status: 'pending',
      attempts,
      nextAttemptAt: now + backoffDelay(attempts),
      lastError: e instanceof Error ? e.message : String(e),
    };
  }
}

export interface SyncPassDeps {
  getVisits: () => Visit[];
  updateVisit: (visit: Visit) => void;
  send: SendFn;
  now: () => number;
  /** ignore backoff (manual "Sync now", or the network just came back) */
  force?: boolean;
}

/**
 * One pass over everything that is due, oldest first.
 * A failing visit does not block the ones behind it.
 */
export async function runSyncPass(deps: SyncPassDeps): Promise<{ synced: number; failed: number }> {
  const due = deps
    .getVisits()
    .filter((v) => isDue(v, deps.now(), deps.force))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  let synced = 0;
  let failed = 0;
  for (const visit of due) {
    deps.updateVisit({ ...visit, status: 'syncing' });
    const result = await attemptSync(visit, deps.send, deps.now());
    deps.updateVisit(result);
    if (result.status === 'synced') synced++;
    else failed++;
  }
  return { synced, failed };
}
