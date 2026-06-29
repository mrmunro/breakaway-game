import { describe, it, expect } from 'vitest';
import {
  LEVEL_STORAGE_KEY,
  clearLevelIn,
  readLevelFrom,
  writeLevelTo,
  type LevelStore,
} from './levelPersistence';
import { defaultLevel } from './levelModel';

class FakeStore implements LevelStore {
  map = new Map<string, string>();
  getItem(k: string): string | null {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
  removeItem(k: string): void {
    this.map.delete(k);
  }
}

describe('levelPersistence (injected store)', () => {
  it('writes then reads back an identical level', () => {
    const store = new FakeStore();
    expect(writeLevelTo(store, defaultLevel)).toBe(true);
    expect(readLevelFrom(store)).toEqual(defaultLevel);
  });

  it('returns null when nothing is stored', () => {
    expect(readLevelFrom(new FakeStore())).toBeNull();
  });

  it('returns null (does not throw) on corrupt JSON', () => {
    const store = new FakeStore();
    store.setItem(LEVEL_STORAGE_KEY, '{not valid json');
    expect(readLevelFrom(store)).toBeNull();
  });

  it('returns null on a structurally invalid level', () => {
    const store = new FakeStore();
    store.setItem(LEVEL_STORAGE_KEY, JSON.stringify({ schemaVersion: 1, name: 'x' }));
    expect(readLevelFrom(store)).toBeNull();
  });

  it('clearLevelIn removes the saved level', () => {
    const store = new FakeStore();
    writeLevelTo(store, defaultLevel);
    clearLevelIn(store);
    expect(readLevelFrom(store)).toBeNull();
  });

  it('write returns false (no throw) when the store rejects', () => {
    const throwing: LevelStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
      removeItem: () => undefined,
    };
    expect(writeLevelTo(throwing, defaultLevel)).toBe(false);
  });
});
