import { describe, expect, it } from 'vitest';
import {
  applyCheckVelocityPure,
  checkSeparationUnitPure,
  computeCheckTransferAlong,
  countActiveSpinningOpponentsPure,
  effectiveP1SkateSpeedPure,
  p1MeetsCheckThresholdPure,
  shouldRunP1CheckProcessPure,
} from './phase1CheckingPure';

const THRESHOLD_OPTS = {
  checkThreshold: 250,
  thrust: 800,
  intentAccelMin: 576,
} as const;

describe('p1MeetsCheckThresholdPure', () => {
  it('passes when body speed meets threshold', () => {
    expect(
      p1MeetsCheckThresholdPure(260, 0, 0, 0, 0, THRESHOLD_OPTS),
    ).toBe(true);
  });

  it('passes on intent accel when speed is collider-damped (accel+intent path)', () => {
    expect(
      p1MeetsCheckThresholdPure(40, 0, 0, 0, -1, THRESHOLD_OPTS),
    ).toBe(true);
  });

  it('fails when slow and no input', () => {
    expect(
      p1MeetsCheckThresholdPure(40, 0, 0, 0, 0, THRESHOLD_OPTS),
    ).toBe(false);
  });

  it('passes when acceleration alone is high (physics-after-update)', () => {
    expect(
      p1MeetsCheckThresholdPure(40, 0, -800, 0, 0, THRESHOLD_OPTS),
    ).toBe(true);
  });
});

describe('shouldRunP1CheckProcessPure', () => {
  it('blocks eliminated and spinning', () => {
    expect(shouldRunP1CheckProcessPure(true, false, undefined, 0)).toBe(false);
    expect(shouldRunP1CheckProcessPure(false, true, undefined, 0)).toBe(false);
  });

  it('blocks while stun-freeze is active', () => {
    expect(shouldRunP1CheckProcessPure(false, false, 1000, 500)).toBe(false);
  });

  it('allows when freeze expired or unset', () => {
    expect(shouldRunP1CheckProcessPure(false, false, 1000, 1000)).toBe(true);
    expect(shouldRunP1CheckProcessPure(false, false, undefined, 0)).toBe(true);
    expect(shouldRunP1CheckProcessPure(false, false, 0, 0)).toBe(true);
  });
});

describe('effectiveP1SkateSpeedPure', () => {
  it('uses max of speed and stick intent cap', () => {
    expect(effectiveP1SkateSpeedPure(100, 0, 0, -1, 360)).toBe(360);
    expect(effectiveP1SkateSpeedPure(300, 0, 0, 0, 360)).toBe(300);
  });
});

describe('computeCheckTransferAlong', () => {
  it('applies floor and fraction', () => {
    expect(computeCheckTransferAlong(100, 220, 0.92)).toBe(220);
    expect(computeCheckTransferAlong(400, 220, 0.92)).toBeCloseTo(368, 5);
  });
});

describe('countActiveSpinningOpponentsPure', () => {
  it('ignores eliminated even if spinning flag stale', () => {
    expect(
      countActiveSpinningOpponentsPure([
        { eliminated: true, spinning: true },
        { eliminated: false, spinning: true },
        { eliminated: false, spinning: false },
      ]),
    ).toBe(1);
  });

  it('matches simultaneous spin cap bookkeeping', () => {
    expect(
      countActiveSpinningOpponentsPure([
        { eliminated: false, spinning: true },
        { eliminated: false, spinning: true },
        { eliminated: false, spinning: true },
      ]),
    ).toBe(3);
  });
});

describe('checkSeparationUnitPure / applyCheckVelocityPure', () => {
  it('points from P1 toward opp', () => {
    const u = checkSeparationUnitPure(110, 100, 100, 100, 0, 0);
    expect(u.nx).toBeCloseTo(1, 5);
    expect(u.ny).toBeCloseTo(0, 5);
  });

  it('scales by speedAlong', () => {
    const v = applyCheckVelocityPure(110, 100, 100, 100, 0, 0, 200);
    expect(v.vx).toBeCloseTo(200, 5);
    expect(v.vy).toBeCloseTo(0, 5);
  });
});
