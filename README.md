# Field Visits

An offline-first app for a field agent who visits small shops all day and often has no signal.

Log a visit, see today's visits, and trust that nothing is lost when the network drops.

Built with **React Native (Expo SDK 52) + TypeScript + Zustand**.

## Run it

Requires **Node.js 18 or higher**.

### 1. Install Expo Go (SDK 52)

This project uses **Expo SDK 52**, so you need a compatible version of Expo Go to run the application on a physical device.

1. Visit [https://expo.dev/go](https://expo.dev/go).
2. Select **SDK 52** from the available versions.
3. Download and install the compatible Expo Go app on your Android or iOS device.

### 2. Install Dependencies

Open the project directory in your terminal and run:

```bash
npm install
```

This will install all the required project dependencies.

If `npm install` complains about a version mismatch, run:

```bash
npx expo install --fix
```

This will align the packages with your Expo SDK version.

### 3. Start the Development Server

Run the following command:

```bash
npm start
```

Wait for the Expo development server to start and generate the QR code in your terminal.

### 4. Run the Application

1. Open the Expo Go app on your mobile device.
2. Scan the QR code displayed in your terminal.
3. Wait for the application to bundle and load.

You can now explore and use the Field Visits application on your mobile device.

**Important:** Make sure your computer and mobile device are connected to the same Wi-Fi network when scanning the QR code.

### Other Commands

```bash
npm test          # Run sync / retry tests
npm run typecheck # Run TypeScript checks (tsc --noEmit)
```

## What it does

- **Today screen:** Displays today's visits, newest first, each with a sync badge (`Synced`, `Syncing…`, `Not synced`). Failed attempts show the error and indicate that a retry is coming.
- **Log Visit screen:** Allows agents to enter a shop name (required), outcome, note, and optional shop-front photo (camera or library).
- **Persistence:** Visits are written to AsyncStorage using Zustand's `persist` middleware on every change, so they survive app restarts and being killed.
- **Sync:** Each visit is posted to a fake endpoint (`src/api/fakeApi.ts`). It is slow, fails approximately 25% of the time at random, and always fails when you enable the **Offline** switch on the Today screen.
- **Retry:** Uses exponential backoff (2s, 4s, 8s, etc., capped at 5 minutes) and retries indefinitely. Nothing is ever dropped.

### Try the Offline Flow (About a Minute)

1. On the Today screen, switch **Offline** on.
2. Log two visits. They appear immediately as `Not synced`, with a failure message and an indication that a retry is coming.
3. Kill and reopen the app. Both visits are still there.
4. Switch Offline off. They should change to `Synced` within a few seconds (or tap **Sync now**).

## How it is put together

```text
src/
  sync/syncEngine.ts     pure retry/backoff logic (no React, no storage), fully unit tested
  store/visitStore.ts    Zustand store + persistence + wiring the engine to the fake API
  api/fakeApi.ts         fake endpoint: latency, random failures, idempotent on visit id
  screens/               TodayScreen, LogVisitScreen
  components/            VisitCard, SyncBadge
__tests__/syncEngine.test.ts
```

### Decisions Worth Knowing About

- **Save first, sync second:** `addVisit` writes to local state (and therefore to disk) before attempting the network request. A failed sync can never lose a visit.
- **Sync logic is a pure module:** `runSyncPass` takes the visits, a `send` function, and a clock as arguments, so the tests need no mocks of React Native, timers, or storage.
- **Idempotency key:** The visit `id` is generated on the phone and is what the server uses for deduplication. If a request succeeds but the response is lost, the retry does not create a duplicate. The fake API does this too.
- **Killed mid-request:** `syncing` is never trusted from disk. On launch, it is reset to `pending`.
- **One pass at a time:** If a sync is requested while one is running (e.g., a visit is saved mid-pass), it is queued and runs immediately afterward rather than being dropped or run in parallel.
- **When sync runs:** App launch, connectivity regained (NetInfo, ignores backoff), app returns to foreground, every 5-second tick (backoff decides what is actually due), and the manual button.
- **A bad visit does not block the rest:** A failing visit gets its own backoff while the others continue syncing.
- **Today's list only shows today's visits:** Older unsynced visits still sync in the background.

## Tests

`__tests__/syncEngine.test.ts` covers:

- Backoff growth and cap.
- Which visits are due.
- Success and failure transitions.
- Offline then back online with no duplicate sends.
- Backoff windows being respected.
- Force-sync.
- Ordering.
- One failure not blocking others.
- The in-flight `syncing` state.

## What I'd Do Next

- **Upload photos for real:** Use multipart upload or a presigned URL as a second step, so a large photo never blocks the visit record. Store photo paths relative to the documents directory because absolute paths can change between app updates on iOS.
- **Move storage to SQLite:** Replace AsyncStorage once there is more than a day's worth of data, because a single JSON blob is rewritten on every change.
- **Add background syncing:** Use `expo-background-fetch` / `expo-task-manager` so syncing can happen when the app is closed.
- **Add jitter to backoff:** Prevent a fleet of agents reconnecting at once from hitting the server in lockstep.
- **Handle permanent failures:** Distinguish permanent failures (400/422: the server rejects this visit) from temporary ones (network errors, 5xx), and show permanent failures to the agent instead of retrying forever.
- **Improve navigation and testing:** Add navigation using Expo Router and component tests for both screens.

## One Thing I'd Change

Right now, the 5-second interval tick runs for as long as the app is open, even when everything is synced.

It is cheap (the pass finds nothing due and returns), but a better design would be event-driven: schedule a single timer for the earliest `nextAttemptAt` and wake up only then, alongside reconnect and foreground events.

## Notes

- No secrets or real backend are required. The "server" is a stub living in memory inside the app.
- Expo Go SDK 52 compatibility is required to run the application on a physical device.
- Screen recording: https://drive.google.com/file/d/1jTZQFHYL9lTWV7mL5wQDXW_qoc1ZuPlx/view?usp=sharing