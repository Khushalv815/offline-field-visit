import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { fakePostVisit } from '../api/fakeApi';
import { runSyncPass } from '../sync/syncEngine';
import type { NewVisitInput, Visit } from '../types';

interface VisitState {
  visits: Visit[];
  /** demo switch: make every request fail */
  simulateOffline: boolean;
  /** from NetInfo */
  isOnline: boolean;
  isSyncing: boolean;

  addVisit: (input: NewVisitInput) => Visit;
  syncNow: (opts?: { force?: boolean }) => Promise<void>;
  setSimulateOffline: (v: boolean) => void;
  setIsOnline: (v: boolean) => void;
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// Only one sync pass at a time. If something asks for a sync while one is running
// (e.g. a visit saved mid-pass) we remember it and run once more afterwards.
let running = false;
let rerun: { force: boolean } | null = null;
const takeRerun = () => {
  const r = rerun;
  rerun = null;
  return r;
};

export const useVisitStore = create<VisitState>()(
  persist(
    (set, get) => {
      const send = async (visit: Visit) => {
        if (!get().isOnline) throw new Error('No network connection');
        await fakePostVisit(visit, { offline: get().simulateOffline });
      };

      return {
        visits: [],
        simulateOffline: false,
        isOnline: true,
        isSyncing: false,

        addVisit: (input) => {
          const visit: Visit = {
            id: newId(),
            shopName: input.shopName.trim(),
            outcome: input.outcome,
            note: input.note.trim(),
            photoUri: input.photoUri ?? null,
            createdAt: new Date().toISOString(),
            status: 'pending',
            attempts: 0,
            nextAttemptAt: null,
            lastError: null,
            syncedAt: null,
          };
          // Saved to the phone first (persist middleware writes on every set)...
          set((s) => ({ visits: [visit, ...s.visits] }));
          // ...then we *try* to sync. Failure here is fine, the visit is already safe.
          void get().syncNow({ force: true });
          return visit;
        },

        syncNow: async (opts) => {
          const force = opts?.force ?? false;
          if (running) {
            rerun = { force: force || (rerun?.force ?? false) };
            return;
          }
          running = true;
          set({ isSyncing: true });
          try {
            let next: { force: boolean } | null = { force };
            while (next) {
              await runSyncPass({
                getVisits: () => get().visits,
                updateVisit: (u) =>
                  set((s) => ({ visits: s.visits.map((v) => (v.id === u.id ? u : v)) })),
                send,
                now: Date.now,
                force: next.force,
              });
              next = takeRerun();
            }
          } finally {
            running = false;
            set({ isSyncing: false });
          }
        },

        setSimulateOffline: (v) => set({ simulateOffline: v }),
        setIsOnline: (v) => set({ isOnline: v }),
      };
    },
    {
      name: 'field-visits-v1',
      storage: createJSONStorage(() => AsyncStorage),
      // only visits go to disk; connectivity flags are runtime state
      partialize: (s) => ({ visits: s.visits }),
      // If the app was killed mid-request, "syncing" is a lie on next launch: put it back to pending.
      merge: (persisted, current) => {
        const saved = (persisted as { visits?: Visit[] } | undefined)?.visits ?? [];
        return {
          ...current,
          visits: saved.map((v) => (v.status === 'syncing' ? { ...v, status: 'pending' as const } : v)),
        };
      },
    },
  ),
);

/** true once AsyncStorage has been read into the store */
export const hasHydrated = () => useVisitStore.persist.hasHydrated();
