# @hokulanitopping/sync-client

Reusable offline-first sync layer for company apps, built on [PowerSync](https://docs.powersync.com/).
It gives you a local-first SQLite database, a REST upload connector, and a sync-status
banner — so a new app gets offline support in ~3 lines instead of a from-scratch PowerSync
integration.

PowerSync is the engine (local DB + sync loop + offline queue). This package is the
**opinionated wiring** around it: how the DB is opened, how writes upload to your backend,
how conflicts are handled, and how sync status is shown. Bring your schema + ~3 lines of
config; skip the week of setup.

## Quick start

Already a PowerSync web/Expo app with a REST backend (see [Requirements](#requirements))?
Adding offline sync is an install plus a few lines:

```bash
expo install @hokulanitopping/sync-client
npx expo install @powersync/common @powersync/react @powersync/web react react-native
```

```tsx
import { createSyncClient, createConnector, SyncProvider } from '@hokulanitopping/sync-client';
import { AppSchema } from './schema';

const db = createSyncClient(AppSchema, { dbFilename: 'myapp.db' });
const connector = createConnector({
  backendUrl: process.env.EXPO_PUBLIC_BACKEND_URL!,
  tableRoutes: { items: { endpoint: 'items' } }, // table name -> /api/items/:id
});

export default function App() {
  return (
    <SyncProvider db={db} connector={connector} showStatus>
      {/* your screens — useQuery / useStatus / SyncStatusIndicator all work here */}
    </SyncProvider>
  );
}
```

`SyncProvider` supplies the PowerSync React context and owns the connect/disconnect lifecycle,
so there's no boilerplate to wire up. Got your own auth? Pass `fetchToken` to `createConnector`
instead of relying on the default token endpoint. Full walkthrough — schema, one-time app-side
setup, and every option — is below.

## What installs

When you install this package you get only the compiled `dist/` (plus `package.json` and
`README.md`) — the green box below. The source, demo app, and backend stay in the repo, and
peer dependencies are yours to provide.

<img src="https://raw.githubusercontent.com/HokulaniTopping/offline-expo/main/packages/sync-client/docs/distribution.svg" alt="What downloads when you install @hokulanitopping/sync-client: the compiled dist/ folder, package.json and README download into your app; source, config, the demo app and Docker backend stay in the repo; react, react-native and the @powersync/* packages are installed separately as peer dependencies." width="680">

---

## Requirements

This package is **not** a drop-in for any app. A consuming app must be:

| Requirement | Why |
|---|---|
| **A PowerSync app** | The package *is* PowerSync — it returns a `PowerSyncDatabase` and a `PowerSyncBackendConnector`. You need a running PowerSync service + a Postgres-backed API. |
| **Web or native (Expo)** | `createSyncClient` auto-selects the engine per platform: `@powersync/web` (WASM SQLite) on web, `@powersync/op-sqlite` on native iOS/Android. Same import either way — Metro picks the right file. Native requires a **dev build** (it does not run in Expo Go). |
| **Expo / React-Native-shaped** | `SyncStatusIndicator` renders `react-native` components, and `react-native` is a required peer dep. Works in Expo on both web and native. Plain web-React apps (Vite/Next/Redwood) can use `createSyncClient` + `createConnector`, but **not** `SyncStatusIndicator` without `react-native-web`. |
| **A backend following the REST contract** | See [Backend contract](#backend-contract). Backends with a different shape (e.g. GraphQL) must hand-roll their own connector. |

---

## Installation

```bash
expo install @hokulanitopping/sync-client
# or: npm install @hokulanitopping/sync-client
```

### Peer dependencies
Always install the shared peers (versions should match your Expo SDK):

```bash
npx expo install @powersync/common @powersync/react react react-native
```

Then install the SQLite engine for the platform(s) you target:

```bash
# Web
npx expo install @powersync/web

# Native (iOS/Android)
npx expo install @powersync/react-native @powersync/op-sqlite
npx expo install @op-engineering/op-sqlite@^15   # pin ^15: the range @powersync/op-sqlite supports
```

> A web-only app installs the web engine; a native-only app installs the native ones; a
> universal app installs both. The engine packages are **optional peer deps** — you'll see a
> peer warning for the one(s) you skip, which is expected.

<details>
<summary>Installing from a local tarball instead (unpublished / pre-release)</summary>

If you're testing an unpublished build, install the packed tarball directly:

```bash
npm install /path/to/hokulanitopping-sync-client-0.1.0.tgz
# or: pnpm add /path/to/hokulanitopping-sync-client-0.1.0.tgz
```

> ⚠️ Use `npm`/`pnpm`, **not** `npx expo install`, for a *local* `.tgz` — `expo install`
> mis-records it (writes an `undefined` dependency). `expo install` only works against the
> published registry version.
</details>

---

## App-side setup

The package is the client library; the app still needs a little platform-specific environment
setup that PowerSync depends on. Do the section(s) for the platform(s) you target.

### Web

**1. Serve the WASM workers** — add a postinstall step so the workers land in `public/`:
```jsonc
// package.json
"scripts": {
  "postinstall": "powersync-web copy-assets"
}
```

**2. Metro config** — treat `.wasm` as an asset and set cross-origin isolation headers
(needed for OPFS/SharedArrayBuffer in the browser):
```js
// metro.config.js
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('wasm');

config.server = {
  ...config.server,
  enhanceMiddleware: (middleware) => (req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    return middleware(req, res, next);
  },
};

module.exports = config;
```

**3. Async-iterator polyfill** — import once, first thing in your entrypoint (PowerSync's
watched queries rely on async iterators):
```ts
// index.ts (before anything else)
import '@azure/core-asynciterator-polyfill';
```

> Metro package-exports must be enabled to resolve `@powersync/web/umd`. It's **on by default
> in Expo SDK 57+**; on older SDKs set `config.resolver.unstable_enablePackageExports = true`.

### Native (iOS/Android)

No WASM workers, no `copy-assets`, no cross-origin headers — OP-SQLite runs in-process.

**1. Use a dev build, not Expo Go.** OP-SQLite is a native module, so run a custom dev client:
```bash
npx expo prebuild
npx expo run:ios      # or run:android
```

**2. Metro config** — OP-SQLite recommends a small tweak to avoid build issues; see the
[PowerSync RN metro-config notes](https://github.com/powersync-ja/powersync-js/tree/main/packages/react-native#metro-config-optional).

**3. Async-iterator polyfill** — same as web, import once in your entrypoint:
```ts
import '@azure/core-asynciterator-polyfill';
```

> The `createSyncClient` import is identical on both platforms — Metro resolves the web engine
> on web and OP-SQLite on native automatically. Everything else (schema, connector,
> `SyncProvider`, `SyncStatusIndicator`) is shared.

---

## Usage

Four small files. This is the entire client layer — you supply your schema, queries, and config.

### 1. Define your schema
```ts
// lib/powersync/schema.ts
import { column, Schema, Table } from '@powersync/common';

// PowerSync auto-adds an `id` primary key — don't declare one.
const items = new Table({
  user_id: column.text,
  title: column.text,
  created_at: column.text,
  updated_at: column.text,
});

export const AppSchema = new Schema({ items });
export type Database = (typeof AppSchema)['types'];
export type ItemRecord = Database['items'];
```

### 2. Create the client
```ts
// lib/powersync/client.ts
import { createSyncClient } from '@hokulanitopping/sync-client';
import { AppSchema } from './schema';

export const powersync = createSyncClient(AppSchema, { dbFilename: 'myapp.db' });
```

### 3. Create the connector
```ts
// lib/powersync/connector.ts
import { createConnector } from '@hokulanitopping/sync-client';

export const connector = createConnector({
  backendUrl: process.env.EXPO_PUBLIC_BACKEND_URL ?? 'http://localhost:8081',
  authPath: '/api/auth/token',            // returns { token, endpoint }
  tableRoutes: {
    items: { endpoint: 'items' },         // table name -> /api/items/:id
  },
});
```

Already have your own auth (a header, an in-memory token, secure storage, an SDK call)?
Pass `fetchToken` instead of `authPath` — it takes precedence and lets you plug in whatever
your app already does:
```ts
export const connector = createConnector({
  backendUrl: process.env.EXPO_PUBLIC_BACKEND_URL ?? 'http://localhost:8081',
  fetchToken: async () => {
    const token = await auth.getAccessToken();          // however your app gets it
    return { token, endpoint: process.env.EXPO_PUBLIC_POWERSYNC_URL! };
  },
  tableRoutes: { items: { endpoint: 'items' } },
});
```

### 4. Wire it up
`SyncProvider` provides the PowerSync React context and owns the connect/disconnect
lifecycle — so `useQuery`, `useStatus`, and `SyncStatusIndicator` just work. Wrap your app once:
```tsx
// App.tsx
import { View } from 'react-native';
import { SyncProvider } from '@hokulanitopping/sync-client';
import { powersync } from './lib/powersync/client';
import { connector } from './lib/powersync/connector';

export default function App() {
  return (
    <SyncProvider db={powersync} connector={connector} showStatus>
      <View style={{ flex: 1 }}>
        {/* your screens */}
      </View>
    </SyncProvider>
  );
}
```

<details>
<summary>Prefer to own the wiring yourself?</summary>

`SyncProvider` is optional sugar. You can provide the context and connect manually — this is
exactly what it does under the hood:
```tsx
import { PowerSyncContext } from '@powersync/react';
import { useEffect } from 'react';
import { SyncStatusIndicator } from '@hokulanitopping/sync-client';

useEffect(() => {
  powersync.connect(connector);
  return () => { powersync.disconnect(); };
}, []);

return (
  <PowerSyncContext.Provider value={powersync}>
    <SyncStatusIndicator />
    {/* your screens */}
  </PowerSyncContext.Provider>
);
```
</details>

### Reading and writing
Reads are reactive via `useQuery`; writes go through `powersync.execute` and sync automatically.
```tsx
import { useQuery } from '@powersync/react';
import { powersync } from './lib/powersync/client';

// live query — re-renders on every local or synced change
const { data: items } = useQuery<ItemRecord>('SELECT * FROM items ORDER BY updated_at DESC');

// write locally; the connector uploads it when online
await powersync.execute(
  'INSERT INTO items (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
  [id, userId, title, now, now],
);
```

---

## API

### `createSyncClient(schema, options)`
Returns a web `PowerSyncDatabase`.
- `schema: Schema` — your PowerSync schema.
- `options.dbFilename: string` — local DB filename (use a distinct one per app, e.g. `'myapp.db'`).
- `options.dbWorker?`, `options.syncWorker?` — worker URL overrides. Default to the
  `powersync-web copy-assets` layout (`/@powersync/worker/...`).

### `createConnector(options)`
Returns a `PowerSyncBackendConnector` for backends following the [contract](#backend-contract).
- `backendUrl: string` — base URL of your sync backend (used for write uploads).
- `tableRoutes: Record<string, { endpoint: string }>` — maps each synced table to its REST path.
- `fetchToken?: () => Promise<{ token, endpoint }>` — plug in your own auth. When provided, it
  takes precedence and `authPath`/`credentialsInclude` are ignored.
- `authPath?: string` — default auth seam: path returning `{ token, endpoint }`. Default `'/api/auth/token'`.
- `credentialsInclude?: boolean` — send cookies on the default token request (for httpOnly-cookie sessions). Default `false`.

### `SyncProvider`
A component that provides the PowerSync React context and manages the connect/disconnect
lifecycle. Renders `SyncStatusIndicator` when `showStatus` is set.
- `db: AbstractPowerSyncDatabase` — from `createSyncClient`.
- `connector: PowerSyncBackendConnector` — from `createConnector`.
- `showStatus?: boolean` — render the status banner above children. Default `false`.

### `SyncStatusIndicator`
A `react-native` banner showing connection/sync state (offline / syncing / connecting /
up-to-date). Must be rendered inside a `SyncProvider` (or a `PowerSyncContext.Provider`).

---

## Backend contract

`createConnector` speaks a specific REST shape. Your backend must implement it (or you
hand-roll your own connector).

**Auth / credentials**
```
GET  <authPath>            -> 200 { "token": "<JWT>", "endpoint": "<PowerSync URL>" }
```
`token` is an RS256 JWT whose `sub` is the user id; the client attaches it as a bearer token
on every write.

**Per-table writes** — `/api/<endpoint>/:id`, all with `Authorization: Bearer <token>`:

| Method | Body | Meaning | Success |
|---|---|---|---|
| `PUT` | full row | upsert | `204` |
| `PATCH` | changed fields | partial update | `204` |
| `DELETE` | none | delete | `204` |

- **`409`** → the client **discards** the op (server-detected conflict; a stale write can't win on retry).
- Any other **non-2xx** → the client **throws**, leaving the op queued for retry.
- The server must derive the row owner from the JWT `sub`, **never** from the request body.

A matching self-hostable backend + PowerSync stack lives in `powersync/` in this repo.

---

## Limitations / not yet

- **Native needs a dev build.** OP-SQLite is a native module, so native targets require
  `expo prebuild` + a custom dev client — it won't run in Expo Go. (Web runs anywhere.)
- **op-sqlite version range.** `@powersync/op-sqlite` currently supports `@op-engineering/op-sqlite ^13–15`; pin to `^15`, not latest.
- **One backend convention.** Non-REST backends (e.g. GraphQL) need a custom connector.

---

## Publishing (maintainers)

Published to the public npm registry as `@hokulanitopping/sync-client`.

```bash
cd packages/sync-client
npm version patch          # or minor / major — bumps version + tags
npm publish                # prepack runs clean + build; publishConfig makes it public
```

- `prepack` rebuilds `dist/` automatically, and `files: ["dist"]` keeps the published tarball
  to the compiled output (see [What installs](#what-installs)).
- Published under the maintainer's personal npm scope (`@hokulanitopping`), which exists
  automatically with your username — no org needed. Just `npm login` as that user first.
- Verify before shipping with `npm publish --dry-run` (prints the exact file list).
