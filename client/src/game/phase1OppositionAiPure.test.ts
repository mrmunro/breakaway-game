import { describe, it, expect } from 'vitest';
import {
  computeChaserIndex,
  computeNearestIndices,
  findPassTargetIndex,
  hasClearShotLane,
} from './phase1OppositionAiPure';
import { SkaterState } from './phase1OppositionTypes';

describe('computeChaserIndex', () => {
  it('returns index of skater nearest to puck', () => {
    const positions = [
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { x: 50, y: 50 },
    ];
    expect(computeChaserIndex(positions, { x: 99, y: 99 })).toBe(1);
  });

  it('returns -1 for empty positions', () => {
    expect(computeChaserIndex([], { x: 0, y: 0 })).toBe(-1);
  });
});

describe('computeNearestIndices', () => {
  it('returns two closest indices to puck', () => {
    const positions = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 100, y: 0 },
    ];
    const idx = computeNearestIndices(positions, { x: 5, y: 0 }, 2);
    expect(idx).toHaveLength(2);
    expect(idx.sort()).toEqual([0, 1]);
  });
});

describe('hasClearShotLane', () => {
  const goalX = 240;
  const goalY = 798;

  it('returns true when no blockers between carrier and goal', () => {
    expect(hasClearShotLane(400, goalX, goalY, 35, [{ x: 240, y: 100 }])).toBe(true);
  });

  it('returns false when a blocker sits in the lane between carrier and goal', () => {
    const carrierY = 400;
    const blocker = { x: 240, y: 600 };
    expect(hasClearShotLane(carrierY, goalX, goalY, 35, [blocker])).toBe(false);
  });

  it('returns true when blocker is outside lateral window', () => {
    const carrierY = 400;
    const blocker = { x: 10, y: 600 };
    expect(hasClearShotLane(carrierY, goalX, goalY, 35, [blocker])).toBe(true);
  });
});

describe('findPassTargetIndex', () => {
  it('picks IN_FORMATION teammate deepest toward goal (largest Y)', () => {
    const positions = [
      { x: 0, y: 500 },
      { x: 0, y: 600 },
      { x: 0, y: 550 },
    ];
    const states = [
      SkaterState.IN_FORMATION,
      SkaterState.IN_FORMATION,
      SkaterState.IN_FORMATION,
    ];
    expect(findPassTargetIndex(0, 500, positions, states)).toBe(1);
  });

  it('returns null when no deeper IN_FORMATION teammate exists', () => {
    const positions = [
      { x: 0, y: 600 },
      { x: 0, y: 500 },
    ];
    const states = [SkaterState.IN_FORMATION, SkaterState.IN_FORMATION];
    expect(findPassTargetIndex(0, 600, positions, states)).toBe(null);
  });
});
