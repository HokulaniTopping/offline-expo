import type { Schema } from '@powersync/common';
// The /umd build is precompiled (no `import.meta`), which older Metro versions
// (e.g. Expo 52) can't parse in the default ESM build — a hard, silent,
// whole-bundle syntax error. Resolving the /umd subpath requires Metro's
// package-exports support: default-on in Expo 57+, needs
// `resolver.unstable_enablePackageExports = true` in metro.config.js before that.
import { PowerSyncDatabase, WASQLiteOpenFactory } from '@powersync/web/umd';
import type { CreateSyncClientOptions } from './types';

// WEB platform variant: opens SQLite via WASM (wa-sqlite) in web workers. Metro
// resolves this file on web; createSyncClient.native.ts is picked on native.

export function createSyncClient(schema: Schema, options: CreateSyncClientOptions) {
  const factory = new WASQLiteOpenFactory({
    dbFilename: options.dbFilename,
    worker: options.dbWorker ?? '/@powersync/worker/WASQLiteDB.umd.js',
  });

  return new PowerSyncDatabase({
    schema,
    database: factory,
    sync: {
      worker: options.syncWorker ?? '/@powersync/worker/SharedSyncImplementation.umd.js',
    },
  });
}
