import { createSyncClient } from '@purplemaia/sync-client';
import { AppSchema } from './schema';

export const powersync = createSyncClient(AppSchema, { dbFilename: 'notes.db' });
