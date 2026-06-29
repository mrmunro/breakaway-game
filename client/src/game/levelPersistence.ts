/**
 * Level persistence — save/load the full LevelModel (rink + tracks + spawns + waves) so editor
 * edits survive a reload, and export/import for sharing.
 *
 * The core read/write functions take an injected store (a localStorage-shaped object) so they are
 * unit-testable without a browser; the app-facing wrappers use the real `localStorage` when present
 * and degrade to no-ops when it isn't (e.g. SSR, private mode, storage disabled). All operations are
 * wrapped so a quota/parse/availability failure never throws into game code.
 */
import { deserializeLevel, serializeLevel, type LevelModel } from './levelModel';

/** Versioned key so a future breaking LevelModel change can't load stale data. */
export const LEVEL_STORAGE_KEY = 'breakaway.level.v1';

/** Minimal localStorage-shaped contract (lets tests inject a fake). */
export interface LevelStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Write a level to a store. Returns false on failure (quota, serialization) rather than throwing. */
export function writeLevelTo(store: LevelStore, level: LevelModel): boolean {
  try {
    store.setItem(LEVEL_STORAGE_KEY, serializeLevel(level));
    return true;
  } catch {
    return false;
  }
}

/** Read + validate a level from a store. Returns null if absent, malformed, or unreadable. */
export function readLevelFrom(store: LevelStore): LevelModel | null {
  try {
    const raw = store.getItem(LEVEL_STORAGE_KEY);
    if (!raw) return null;
    return deserializeLevel(raw);
  } catch {
    return null;
  }
}

/** Remove any saved level from a store. */
export function clearLevelIn(store: LevelStore): void {
  try {
    store.removeItem(LEVEL_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** The browser store, or null when localStorage is unavailable. */
function browserStore(): LevelStore | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** Persist a level to localStorage (no-op + false when unavailable). */
export function saveLevel(level: LevelModel): boolean {
  const store = browserStore();
  return store ? writeLevelTo(store, level) : false;
}

/** Load a previously saved level from localStorage, or null. */
export function loadSavedLevel(): LevelModel | null {
  const store = browserStore();
  return store ? readLevelFrom(store) : null;
}

/** Forget any saved level. */
export function clearSavedLevel(): void {
  const store = browserStore();
  if (store) clearLevelIn(store);
}
