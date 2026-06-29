/**
 * Bridges the separate live holders (`activeRink`, `activeTracks`) into a single LevelModel for
 * save/load/export, and applies a loaded level back onto them. Spawns/waves/name aren't live-edited
 * yet, so they're carried in a `baseLevel` that load/apply replaces.
 *
 * (When `activeRink` + `activeTracks` eventually unify into one `activeLevel` holder, this module is
 * where that lives; for now it's a thin assembler so persistence works without that migration.)
 */
import { getActiveRink, setActiveRink, subscribeActiveRink } from './activeRink';
import { getActiveTracks, setActiveTracks, subscribeActiveTracks } from './activeTracks';
import { defaultLevel, type LevelModel } from './levelModel';
import { saveLevel } from './levelPersistence';

let baseLevel: LevelModel = defaultLevel;

/** Assemble the current edit state into a full LevelModel. */
export function getCurrentLevel(): LevelModel {
  return { ...baseLevel, rink: getActiveRink(), tracks: getActiveTracks() };
}

/** Apply a level to the live holders (updates rink + tracks; carries spawns/waves/name). */
export function applyLevel(level: LevelModel): void {
  baseLevel = level;
  setActiveRink(level.rink);
  setActiveTracks(level.tracks);
}

/**
 * Auto-save the current level (debounced) whenever the rink or tracks change. Returns a dispose
 * function. Debounced so a drag doesn't write to storage every frame.
 */
export function enableLevelAutoSave(debounceMs = 300): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const schedule = (): void => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      saveLevel(getCurrentLevel());
      timer = null;
    }, debounceMs);
  };
  const unsubRink = subscribeActiveRink(schedule);
  const unsubTracks = subscribeActiveTracks(schedule);
  return () => {
    if (timer) clearTimeout(timer);
    unsubRink();
    unsubTracks();
  };
}
