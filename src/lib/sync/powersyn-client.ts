// lib/sync/powersync-client.ts
import {
  type PowerSyncBackendConnector,
  PowerSyncDatabase,
} from "@powersync/web";

import { POWER_SYNC_SCHEMA } from "./powersync-schema";

/**
 * Canonical PowerSync singleton.
 *
 * All collection factories import `getPowerSyncDatabase()` from here.
 * Never instantiate PowerSyncDatabase anywhere else.
 */
let _db: PowerSyncDatabase | null = null;
let _initPromise: Promise<PowerSyncDatabase> | null = null;

export async function getPowerSyncDatabase(): Promise<PowerSyncDatabase> {
  // Already initialised — return immediately
  if (_db) return _db;

  // Init already in-flight — wait for it
  if (_initPromise) return _initPromise;

  _initPromise = (async () => {
    const db = new PowerSyncDatabase({
      database: { dbFilename: "pedia-care.db" },
      schema: POWER_SYNC_SCHEMA,
      flags: {
        // Share a single OPFS worker across browser tabs for lower memory usage
        enableMultiTabs: typeof window !== "undefined",
      },
    });

    await db.init();
    _db = db;
    return db;
  })();

  return _initPromise;
}

/**
 * Connect PowerSync to a backend after authentication.
 * Call this once the user's auth token is available.
 */
export async function connectPowerSync(
  connector: PowerSyncBackendConnector,
): Promise<void> {
  const db = await getPowerSyncDatabase();
  await db.connect(connector);
}

/**
 * Disconnect PowerSync — call this on logout.
 */
export async function disconnectPowerSync(): Promise<void> {
  if (_db) {
    await _db.disconnect();
  }
}
