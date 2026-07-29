import type { Schema } from '@powersync/common';
import { OPSqliteOpenFactory } from '@powersync/op-sqlite';
import { PowerSyncDatabase } from '@powersync/react-native';
import type { CreateSyncClientOptions } from './types';

// NATIVE (iOS/Android) platform variant: opens SQLite via OP-SQLite, the
// recommended native driver for Expo (SQLCipher-capable, New-Architecture
// friendly). Metro resolves this file on native builds. `dbWorker`/`syncWorker`
// are web-only and ignored here — native runs SQLite in-process, no web workers.
//
// Requires a native dev build (`expo prebuild` / custom dev client): the native
// SQLite module does not run in Expo Go.

export function createSyncClient(schema: Schema, options: CreateSyncClientOptions) {
  const factory = new OPSqliteOpenFactory({ dbFilename: options.dbFilename });

  return new PowerSyncDatabase({
    schema,
    database: factory,
  });
}
