/**
 * The live player rails the running game reads. Starts as {@link defaultTracks}; the track editor
 * writes edited layouts via `setActiveTracks`, and GameScene rebuilds the Phaser paths and re-seats
 * the skaters in response. Mirrors `activeRink`. No Phaser — unit-testable.
 *
 * (Future: `activeRink` + `activeTracks` + spawns/waves unify into a single `activeLevel` holding a
 * LevelModel; kept separate for now to avoid a disruptive migration.)
 */
import { defaultTracks, type TrackDef } from './trackModel';

let current: TrackDef[] = defaultTracks;
const listeners = new Set<(tracks: TrackDef[]) => void>();

export function getActiveTracks(): TrackDef[] {
  return current;
}

/** Replace the active tracks and notify subscribers. Pass a fresh array (do not mutate in place). */
export function setActiveTracks(tracks: TrackDef[]): void {
  current = tracks;
  for (const fn of listeners) fn(tracks);
}

/** Restore the production default rails. */
export function resetActiveTracks(): void {
  setActiveTracks(defaultTracks);
}

/** Subscribe to active-tracks changes; returns an unsubscribe function. */
export function subscribeActiveTracks(fn: (tracks: TrackDef[]) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
