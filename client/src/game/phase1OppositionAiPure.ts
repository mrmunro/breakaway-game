/**
 * Pure helpers for Phase 1 opposition hockey sense — unit-tested without Phaser.
 * See docs/hockey-sense.md.
 */
import { SkaterState } from './phase1OppositionTypes';

export type Vec2 = { x: number; y: number };

/** `true` when `cy` is far enough **above** a horizontal line in canvas space (smaller Y). */
export function isNorthOfLineMinusMargin(cy: number, lineY: number, marginPx: number): boolean {
  return cy < lineY - marginPx;
}

/** Nearest skater index to puck; -1 if `positions` is empty. */
export function computeChaserIndex(positions: readonly Vec2[], puck: Vec2): number {
  let minDist = Infinity;
  let chaserIdx = -1;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i]!;
    const d = Math.hypot(p.x - puck.x, p.y - puck.y);
    if (d < minDist) {
      minDist = d;
      chaserIdx = i;
    }
  }
  return chaserIdx;
}

/** Like `computeChaserIndex` but skips indices where `eligible[i] === false`. */
export function computeChaserIndexMasked(
  positions: readonly Vec2[],
  puck: Vec2,
  eligible: readonly boolean[],
): number {
  let minDist = Infinity;
  let chaserIdx = -1;
  for (let i = 0; i < positions.length; i++) {
    if (eligible[i] === false) continue;
    const p = positions[i]!;
    const d = Math.hypot(p.x - puck.x, p.y - puck.y);
    if (d < minDist) {
      minDist = d;
      chaserIdx = i;
    }
  }
  return chaserIdx;
}

/**
 * Indices of the `count` skaters nearest to `puck` (sorted by distance ascending).
 * Used for P1 carry pressure (typically count = 2).
 */
export function computeNearestIndices(
  positions: readonly Vec2[],
  puck: Vec2,
  count: number,
): number[] {
  const scored = positions.map((p, i) => ({
    i,
    d: Math.hypot(p.x - puck.x, p.y - puck.y),
  }));
  scored.sort((a, b) => a.d - b.d);
  return scored.slice(0, Math.min(count, scored.length)).map((s) => s.i);
}

/** Like `computeNearestIndices` but only considers `eligible[i] === true`. */
export function computeNearestIndicesMasked(
  positions: readonly Vec2[],
  puck: Vec2,
  count: number,
  eligible: readonly boolean[],
): number[] {
  const scored = positions
    .map((p, i) => ({ i, d: Math.hypot(p.x - puck.x, p.y - puck.y), ok: eligible[i] !== false }))
    .filter((s) => s.ok);
  scored.sort((a, b) => a.d - b.d);
  return scored.slice(0, Math.min(count, scored.length)).map((s) => s.i);
}

/**
 * Shot lane: from carrier toward `goalY` (player goal, larger Y). Blockers strictly between
 * carrier and goal in Y, inside lateral window around `goalX`, block the lane.
 */
export function hasClearShotLane(
  carrierY: number,
  goalX: number,
  goalY: number,
  laneHalfWidth: number,
  blockers: readonly Vec2[],
): boolean {
  for (const b of blockers) {
    if (b.y > carrierY && b.y < goalY && Math.abs(b.x - goalX) < laneHalfWidth) {
      return false;
    }
  }
  return true;
}

/**
 * Pass to IN_FORMATION teammate with largest (teammateY - carrierY) — deeper toward player goal.
 */
export function findPassTargetIndex(
  carrierIdx: number,
  carrierY: number,
  positions: readonly Vec2[],
  states: readonly SkaterState[],
): number | null {
  let bestIdx: number | null = null;
  let bestDy = 0;
  for (let i = 0; i < positions.length; i++) {
    if (i === carrierIdx) continue;
    if (states[i] === SkaterState.ELIMINATED) continue;
    if (states[i] !== SkaterState.IN_FORMATION) continue;
    const dy = positions[i]!.y - carrierY;
    if (dy > bestDy) {
      bestDy = dy;
      bestIdx = i;
    }
  }
  return bestIdx;
}
