/**
 * The single live rink the running game reads each frame. Starts as `defaultRink`; the rink
 * editor (dev) writes new models into it via `setActiveRink`, and systems that consume rink
 * geometry (currently corner reflection) read the derived data through the getters here.
 *
 * This is the read-from-model seam: instead of physics reading frozen module constants, it
 * reads `getActiveCornerSpecs()`, so editing the model live-updates the game. No Phaser here,
 * so it stays unit-testable.
 */
import { cornerSpecsFromModel, defaultRink, type CornerSpec, type RinkModel } from './rinkModel';

let current: RinkModel = defaultRink;
let cornerSpecs: readonly CornerSpec[] = cornerSpecsFromModel(current);
const listeners = new Set<(model: RinkModel) => void>();

export function getActiveRink(): RinkModel {
  return current;
}

/** Corner arcs derived from the active rink — what `reflectInCorners` consumes at runtime. */
export function getActiveCornerSpecs(): readonly CornerSpec[] {
  return cornerSpecs;
}

/** Replace the active rink and notify subscribers. Pass a fresh object (do not mutate in place). */
export function setActiveRink(model: RinkModel): void {
  current = model;
  cornerSpecs = cornerSpecsFromModel(model);
  for (const fn of listeners) fn(model);
}

/** Restore the production default rink. */
export function resetActiveRink(): void {
  setActiveRink(defaultRink);
}

/** Subscribe to active-rink changes; returns an unsubscribe function. */
export function subscribeActiveRink(fn: (model: RinkModel) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
