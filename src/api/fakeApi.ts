import type { Visit } from '../types';

/**
 * A stand-in for a real backend.
 *  - takes a moment to answer
 *  - fails randomly (FAILURE_RATE) like a flaky mobile connection
 *  - fails always when `offline` is true (the demo switch on the Today screen)
 *  - is idempotent on visit.id, like a real endpoint should be, so a retry after
 *    a lost response never creates a duplicate
 */
const FAILURE_RATE = 0.25;
const received = new Map<string, { shopName: string; receivedAt: number }>();

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function fakePostVisit(visit: Visit, opts: { offline: boolean }): Promise<void> {
  await sleep(500 + Math.random() * 400);

  if (opts.offline) throw new Error('Simulated: no connection');
  if (Math.random() < FAILURE_RATE) throw new Error('Server error (503)');

  if (!received.has(visit.id)) {
    received.set(visit.id, { shopName: visit.shopName, receivedAt: Date.now() });
  }
}

/** For debugging / demos: how many distinct visits the "server" holds. */
export const fakeServerCount = () => received.size;
