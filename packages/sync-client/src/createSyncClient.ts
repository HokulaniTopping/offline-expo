// Default entry for the bare `./createSyncClient` specifier. Two jobs:
//   1. The module TypeScript (and non-React-Native bundlers) resolve.
//   2. The web fallback for bundlers without RN platform resolution.
// React Native's Metro overrides this per platform: createSyncClient.web.ts on
// web, createSyncClient.native.ts on native — so the right SQLite engine is
// bundled and the other platform's SDK is never imported.
export { createSyncClient } from './createSyncClient.web';
export type { CreateSyncClientOptions } from './types';
