import { createSyncClient } from '@hokulanitopping/sync-client';
import { AppSchema } from './schema';

export const powersync = createSyncClient(AppSchema, { dbFilename: 'notes.db' });
