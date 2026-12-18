# Field Visits

An offline-first app for a field agent who visits small shops all day and often has no signal.
Log a visit, see today's visits, and trust that nothing is lost when the network drops.

Built with **React Native (Expo SDK 52) + TypeScript + zustand**.

## Run it

Needs Node 18+.

```bash
npm install
npm start
```

Then press `i` (iOS simulator), `a` (Android emulator), or scan the QR code with Expo Go on a phone.

```bash
npm test          # sync / retry tests
npm run typecheck # tsc --noEmit
```

If `npm install` complains about a version mismatch, `npx expo install --fix` will align the packages with your Expo version.

## What it does

- **Today** screen: today's visits, newest first, each with a sync badge (`Synced`, `Syncing…`, `Not synced`). Failed attempts show the error and that a retry is coming.
- **Log visit** screen: shop name (required), outcome, note, optional shop front photo (camera or library).
- **Persistence**: visits are written to AsyncStorage by zustand's `persist` middleware on every change, so they survive app restarts and being killed.
- **Sync**: each visit is posted to a fake endpoint (`src/api/fakeApi.ts`). It is slow, fails ~25% of the time at random, and always fails when you flip the **Offline** switch on the Today screen.
- **Retry**: exponential backoff (2s, 4s, 8s ... capped at 5 min), retried forever. Nothing is ever dropped.

### Try the offline flow (about a minute)

1. On Today, switch **Offline** on.
2. Log two visits. They show up immediately as `Not synced`, with a failure message and "will retry".
3. Kill and reopen the app. Both visits are still there.
4. Switch Offline off. They flip to `Synced` within a few seconds (or tap **Sync now**).

## How it is put together

```
src/
  sync/syncEngine.ts     pure retry/backoff logic (no React, no storage), fully unit tested
  store/visitStore.ts    zustand store + persistence + wiring the engine to the fake API
  api/fakeApi.ts         fake endpoint: latency, random failures, idempotent on visit id
  screens/               TodayScreen, LogVisitScreen
  components/            VisitCard, SyncBadge
__tests__/syncEngine.test.ts
```

Decisions worth knowing about:

- **Save first, sync second.** `addVisit` writes to local state (and so to disk) before it tries the network. A failed sync can never lose a visit.
- **Sync logic is a pure module.** `runSyncPass` takes the visits, a `send` function and a clock as arguments, so the tests need no mocks of React Native, timers or storage.
- **Idempotency key.** The visit `id` is generated on the phone and is what the server dedupes on. If a request succeeds but the response is lost, the retry does not create a duplicate. The fake API does this too.
- **Killed mid-request.** `syncing` is never trusted from disk: on launch it is reset to `pending`.
- **One pass at a time.** If a sync is requested while one is running (e.g. a visit saved mid-pass), it is queued and runs right after rather than being dropped or run in parallel.
- **When sync runs**: app launch, connectivity regained (NetInfo, ignores backoff), app returns to foreground, every 5s tick (backoff decides what is actually due), and the manual button.
- **A bad visit does not block the rest.** A failing visit gets its own backoff while the others carry on.
- Today's list only shows today's visits, but older unsynced visits still sync in the background.

## Tests

`__tests__/syncEngine.test.ts` covers: backoff growth and cap, which visits are due, success and failure transitions, offline then back online with no duplicate sends, backoff windows being respected, force-sync, ordering, one failure not blocking others, and the in-flight `syncing` state.

## What I'd do next

- Upload the photo for real (multipart or a presigned URL, as a second step so a big photo never blocks the visit record), and store photo paths relative to the documents dir, because the absolute path can change between app updates on iOS.
- Move storage from AsyncStorage to SQLite once there is more than a day's worth of data; a single JSON blob is rewritten on every change.
- Use a background task (`expo-background-fetch` / `expo-task-manager`) so syncing happens when the app is closed.
- Add jitter to the backoff so a fleet of agents reconnecting at once does not hit the server in lockstep.
- Distinguish permanent failures (400/422: the server rejects this visit) from temporary ones (network, 5xx), and surface permanent ones to the agent instead of retrying forever.
- Navigation via expo-router and a component test for the two screens.

## One thing I'd change

Right now the 5-second interval tick runs for as long as the app is open, even when everything is synced. It is cheap (the pass finds nothing due and returns), but the better design is event-driven: schedule a single timer for the earliest `nextAttemptAt` and wake up only then, plus the reconnect and foreground events.

## Notes

- No secrets, no real backend: the "server" is a stub living in memory inside the app.
- Screen recording: _add link here_
