/**
 * Options for `createSyncClient`, shared across the web and native variants.
 * `dbWorker`/`syncWorker` are web-only (PowerSync runs SQLite in web workers
 * there) and are ignored on native, where OP-SQLite runs in-process.
 */
export interface CreateSyncClientOptions {
  /** Local database filename. Use a distinct name per app, e.g. 'notes.db'. */
  dbFilename: string;
  /**
   * Web only. URL path the app serves the PowerSync DB worker from. Defaults to
   * the `powersync-web copy-assets` layout (`/@powersync/worker/...`). Ignored
   * on native.
   */
  dbWorker?: string;
  /**
   * Web only. URL path the app serves the PowerSync sync worker from. Defaults
   * to the `powersync-web copy-assets` layout. Ignored on native.
   */
  syncWorker?: string;
}
