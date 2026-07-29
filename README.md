# offline-expo

A reusable **offline-first sync layer for Expo apps**, built on [PowerSync](https://docs.powersync.com/) — plus a demo app and a self-hostable backend to develop and test it against.

The published package is **[`@hokulanitopping/sync-client`](https://www.npmjs.com/package/@hokulanitopping/sync-client)**. Drop it into an Expo app and you get a local-first SQLite database, automatic sync, an offline write queue, and a sync-status banner in ~3 lines — on web *and* native (iOS/Android).

---

## What's in this repo

| Path | What it is |
|---|---|
| [`packages/sync-client/`](packages/sync-client) | The reusable package (published to npm as `@hokulanitopping/sync-client`). |
| [`apps/notes/`](apps/notes) | A demo Expo app that uses the package — the reference for how to wire it up. |
| [`powersync/`](powersync) | A self-hostable backend stack (Docker): the PowerSync service, the app's Postgres, and a small REST API. |

It's an npm-workspaces monorepo, so one `npm install` at the root wires all three together.

---

## Using the package in your own app

You **don't need this repo** to use the package — just install it:

```bash
expo install @hokulanitopping/sync-client
# or: npm install @hokulanitopping/sync-client
```

Full usage — schema, client, connector, `SyncProvider`, and web + native setup — is in the **[package README](packages/sync-client/README.md)**.

> ⚠️ The package is the **client half**. Your app also needs a running **PowerSync service + a REST backend** that follows the [backend contract](packages/sync-client/README.md#backend-contract). The `powersync/` folder here is a working reference you can self-host.

---

## Running this repo locally (development)

For working *on* the package, or running the demo app end-to-end.

### Prerequisites
- **Node 20+** and npm
- **Docker** (for the backend stack)
- Native iOS: **Xcode** · native Android: **Android Studio**

### 1. Install
```bash
git clone https://github.com/HokulaniTopping/offline-expo
cd offline-expo
npm install
```

### 2. Start the backend (Docker)
```bash
cd powersync
cp .env.example .env
node scripts/generate-keys.mjs     # generates JWT signing keys, fills PS_JWK_* in .env
docker compose up -d               # PowerSync :8080 · backend API :8091 · Postgres :5432
```

### 3. Configure the demo app
```bash
cd ../apps/notes
cp .env.example .env.local          # EXPO_PUBLIC_BACKEND_URL, EXPO_PUBLIC_DEMO_USER
```

### 4. Run it

**Web** — from the repo root:
```bash
npm run web                         # opens the notes app at http://localhost:8081
```

**Native (iOS/Android)** — needs a dev build (OP-SQLite is a native module, so **not** Expo Go):
```bash
cd apps/notes
npx expo prebuild
npx expo run:ios                    # or: npx expo run:android
```

You should see a green **"Connected — up to date"** banner, and be able to create / edit / delete notes offline that sync automatically when you reconnect.

### Backend cheat-sheet
```bash
# from powersync/
docker compose ps         # status
docker compose stop       # pause (keeps data)
docker compose down       # remove containers (keeps data volumes)
docker compose down -v    # wipe everything, including data
```

---

## How it works (in one breath)

The app reads and writes a **local SQLite database** — instant, and fully functional offline. `SyncProvider` connects that local DB to the backend: PowerSync streams the signed-in user's rows **down** into it, while local writes are queued and pushed **up** to the REST API, which persists them to Postgres. Offline writes flush automatically on reconnect. You choose exactly which tables/rows sync via the [sync rules](powersync/config/sync-config.yaml).

---

## Links
- **npm:** https://www.npmjs.com/package/@hokulanitopping/sync-client
- **Package docs:** [packages/sync-client/README.md](packages/sync-client/README.md)
- **PowerSync docs:** https://docs.powersync.com/
