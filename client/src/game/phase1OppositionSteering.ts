import type * as Phaser from 'phaser';
import {
  computeChaserIndex,
  computeChaserIndexMasked,
  computeNearestIndices,
  computeNearestIndicesMasked,
  type Vec2,
} from './phase1OppositionAiPure';
import type { OppositionSharedState } from './phase1OppositionTypes';

export const SEEK_ARRIVE_PX = 4;

export function steerToward(
  body: Phaser.Physics.Arcade.Body,
  tx: number,
  ty: number,
  thrust: number,
): void {
  const dx = tx - body.center.x;
  const dy = ty - body.center.y;
  const dist = Math.hypot(dx, dy);
  if (dist < SEEK_ARRIVE_PX) {
    body.setAcceleration(0, 0);
    return;
  }
  body.setAcceleration((dx / dist) * thrust, (dy / dist) * thrust);
}

export function collectSkaterCentres(
  children: readonly Phaser.Physics.Arcade.Sprite[],
): Vec2[] {
  return children.map((s) => {
    const b = s.body as Phaser.Physics.Arcade.Body;
    return { x: b.center.x, y: b.center.y };
  });
}

/** Call when transitioning to loose puck (e.g. P1 releases, or opp shoots/passes). */
export function designateChaser(
  positions: readonly Vec2[],
  puck: Vec2,
  sharedState: OppositionSharedState,
  eligible?: readonly boolean[],
): void {
  sharedState.chaserIndex = eligible
    ? computeChaserIndexMasked(positions, puck, eligible)
    : computeChaserIndex(positions, puck);
}

export function getPressureIndices(
  positions: readonly Vec2[],
  puck: Vec2,
  pressureCount: number,
): Set<number> {
  return new Set(computeNearestIndices(positions, puck, pressureCount));
}

export function getPressureIndicesMasked(
  positions: readonly Vec2[],
  puck: Vec2,
  pressureCount: number,
  eligible: readonly boolean[],
): Set<number> {
  return new Set(computeNearestIndicesMasked(positions, puck, pressureCount, eligible));
}
