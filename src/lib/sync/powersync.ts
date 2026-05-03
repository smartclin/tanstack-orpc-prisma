/**
 * Re-exports from the canonical PowerSync client.
 *
 * Use `getPowerSyncDatabase()` instead of the old `powerSync` global.
 * This file is kept for backward-compatibility while migration is in progress.
 */
export {
  connectPowerSync,
  disconnectPowerSync,
  getPowerSyncDatabase,
} from "./powersyn-client";
