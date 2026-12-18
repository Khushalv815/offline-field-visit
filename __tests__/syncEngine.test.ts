import {
  BASE_DELAY_MS,
  MAX_DELAY_MS,
  attemptSync,
  backoffDelay,
  isDue,
  runSyncPass,
} from '../src/sync/syncEngine';
import type { Visit } from '../src/types';

const makeVisit = (over: Partial<Visit> = {}): Visit => ({
  id: 'v1',
  shopName: 'Test Shop',
  outcome: 'sale',
  note: '',
  photoUri: null,
  createdAt: '2026-01-01T10:00:00.000Z',
  status: 'pending',
  attempts: 0,
  nextAttemptAt: null,
  lastError: null,
  syncedAt: null,
  ...over,
});

/** In-memory stand-in for the store, so runSyncPass can be tested end to end. */
function makeWorld(initial: Visit[]) {
  let visits = initial;
  let clock = 1_000_000;
  return {
    getVisits: () => visits,
    updateVisit: (u: Visit) => {
      visits = visits.map((v) => (v.id === u.id ? u : v));
    },
    now: () => clock,
    advance: (ms: number) => {
      clock += ms;
    },
    get: (id: string) => visits.find((v) => v.id === id)!,
  };
}

describe('backoffDelay', () => {
  it('doubles each attempt', () => {
    expect(backoffDelay(1)).toBe(BASE_DELAY_MS);
    expect(backoffDelay(2)).toBe(BASE_DELAY_MS * 2);
    expect(backoffDelay(3)).toBe(BASE_DELAY_MS * 4);
  });
  it('is capped', () => {
    expect(backoffDelay(50)).toBe(MAX_DELAY_MS);
  });
});

describe('isDue', () => {
  it('is due when never attempted', () => {
    expect(isDue(makeVisit(), 100)).toBe(true);
  });
  it('is not due before nextAttemptAt, due after', () => {
    const v = makeVisit({ nextAttemptAt: 500 });
    expect(isDue(v, 499)).toBe(false);
    expect(isDue(v, 500)).toBe(true);
  });
  it('force ignores backoff', () => {
    expect(isDue(makeVisit({ nextAttemptAt: 9_999 }), 100, true)).toBe(true);
  });
  it('never picks synced or in-flight visits', () => {
    expect(isDue(makeVisit({ status: 'synced' }), 100, true)).toBe(false);
    expect(isDue(makeVisit({ status: 'syncing' }), 100, true)).toBe(false);
  });
});

describe('attemptSync', () => {
  it('marks synced on success', async () => {
    const out = await attemptSync(makeVisit(), async () => {}, 42);
    expect(out).toMatchObject({ status: 'synced', syncedAt: 42, lastError: null, nextAttemptAt: null });
  });
  it('stays pending, counts the attempt and schedules a retry on failure', async () => {
    const out = await attemptSync(makeVisit(), async () => { throw new Error('boom'); }, 1000);
    expect(out).toMatchObject({
      status: 'pending',
      attempts: 1,
      lastError: 'boom',
      nextAttemptAt: 1000 + BASE_DELAY_MS,
    });
  });
  it('keeps the visit data intact on failure', async () => {
    const v = makeVisit({ note: 'important' });
    const out = await attemptSync(v, async () => { throw new Error('x'); }, 0);
    expect(out.note).toBe('important');
    expect(out.shopName).toBe('Test Shop');
  });
});

describe('runSyncPass', () => {
  it('fails while offline, then succeeds once the network is back, without duplicates', async () => {
    const world = makeWorld([makeVisit()]);
    let online = false;
    const send = jest.fn(async () => {
      if (!online) throw new Error('offline');
    });
    const pass = (force = false) => runSyncPass({ ...world, send, force });

    expect(await pass()).toEqual({ synced: 0, failed: 1 });
    expect(world.get('v1')).toMatchObject({ status: 'pending', attempts: 1 });

    // still inside the backoff window: nothing is sent
    expect(await pass()).toEqual({ synced: 0, failed: 0 });
    expect(send).toHaveBeenCalledTimes(1);

    // network returns and the backoff has elapsed
    online = true;
    world.advance(BASE_DELAY_MS + 1);
    expect(await pass()).toEqual({ synced: 1, failed: 0 });
    expect(world.get('v1').status).toBe('synced');

    // synced visits are never sent again
    expect(await pass(true)).toEqual({ synced: 0, failed: 0 });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('force skips the backoff wait', async () => {
    const world = makeWorld([makeVisit({ attempts: 3, nextAttemptAt: 9_999_999 })]);
    const send = jest.fn(async () => {});
    const res = await runSyncPass({ ...world, send, force: true });
    expect(res.synced).toBe(1);
  });

  it('sends oldest first', async () => {
    const world = makeWorld([
      makeVisit({ id: 'new', createdAt: '2026-01-01T12:00:00.000Z' }),
      makeVisit({ id: 'old', createdAt: '2026-01-01T08:00:00.000Z' }),
    ]);
    const order: string[] = [];
    await runSyncPass({ ...world, send: async (v) => { order.push(v.id); } });
    expect(order).toEqual(['old', 'new']);
  });

  it('one failing visit does not block the others', async () => {
    const world = makeWorld([
      makeVisit({ id: 'bad', createdAt: '2026-01-01T08:00:00.000Z' }),
      makeVisit({ id: 'good', createdAt: '2026-01-01T09:00:00.000Z' }),
    ]);
    const send = async (v: Visit) => {
      if (v.id === 'bad') throw new Error('rejected');
    };
    const res = await runSyncPass({ ...world, send });
    expect(res).toEqual({ synced: 1, failed: 1 });
    expect(world.get('good').status).toBe('synced');
    expect(world.get('bad').status).toBe('pending');
  });

  it('marks a visit as syncing while its request is in flight', async () => {
    const world = makeWorld([makeVisit()]);
    let statusDuringSend: string | undefined;
    await runSyncPass({
      ...world,
      send: async () => {
        statusDuringSend = world.get('v1').status;
      },
    });
    expect(statusDuringSend).toBe('syncing');
  });
});
