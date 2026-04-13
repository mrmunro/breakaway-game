import { describe, it, expect } from 'vitest';
import { computePuckShotVelocity, shotSpeedFromCharge01 } from './shootPuck';
import { CENTRE_X, MIN_SHOOT_SPEED, OPP_GOAL_MOUTH_Y, PUCK_SHOOT_SPEED_MAX } from '../constants';

describe('computePuckShotVelocity', () => {
  it('when stationary, aims toward goal at given shot speed', () => {
    const r = computePuckShotVelocity({
      playerVx: 0,
      playerVy: 0,
      playerCx: CENTRE_X,
      playerCy: 750,
      goalX: CENTRE_X,
      goalY: OPP_GOAL_MOUTH_Y,
      duringBreakaway: false,
      shotSpeedPx: 500,
    });
    expect(r).not.toBeNull();
    const mag = Math.hypot(r!.vx, r!.vy);
    expect(mag).toBeCloseTo(500, 5);
    expect(r!.vy).toBeLessThan(0);
  });

  it('when moving fast diagonally, preserves direction at given shot speed', () => {
    const vx = 300;
    const vy = -400;
    const r = computePuckShotVelocity({
      playerVx: vx,
      playerVy: vy,
      playerCx: 200,
      playerCy: 400,
      goalX: CENTRE_X,
      goalY: OPP_GOAL_MOUTH_Y,
      duringBreakaway: false,
      shotSpeedPx: PUCK_SHOOT_SPEED_MAX,
    });
    expect(r).not.toBeNull();
    const mag = Math.hypot(r!.vx, r!.vy);
    expect(mag).toBeCloseTo(PUCK_SHOOT_SPEED_MAX, 5);
    expect(r!.vx / r!.vy).toBeCloseTo(vx / vy, 5);
  });

  it('during Breakaway, returns null when below MIN_SHOOT_SPEED', () => {
    const r = computePuckShotVelocity({
      playerVx: 10,
      playerVy: 0,
      playerCx: CENTRE_X,
      playerCy: 400,
      goalX: CENTRE_X,
      goalY: OPP_GOAL_MOUTH_Y,
      duringBreakaway: true,
      shotSpeedPx: PUCK_SHOOT_SPEED_MAX,
    });
    expect(r).toBeNull();
  });

  it('during Breakaway, shoots when speed >= MIN_SHOOT_SPEED', () => {
    const r = computePuckShotVelocity({
      playerVx: MIN_SHOOT_SPEED,
      playerVy: 0,
      playerCx: CENTRE_X,
      playerCy: 400,
      goalX: CENTRE_X,
      goalY: OPP_GOAL_MOUTH_Y,
      duringBreakaway: true,
      shotSpeedPx: 420,
    });
    expect(r).not.toBeNull();
    expect(Math.hypot(r!.vx, r!.vy)).toBeCloseTo(420, 5);
  });
});

describe('shotSpeedFromCharge01', () => {
  it('applies minimum charge fraction for weak tap', () => {
    const s = shotSpeedFromCharge01(0);
    const minTap = shotSpeedFromCharge01(0.001);
    expect(minTap).toBe(s);
    expect(s).toBeGreaterThan(0);
  });

  it('interpolates toward max as charge approaches 1', () => {
    const s = shotSpeedFromCharge01(1);
    expect(s).toBeCloseTo(PUCK_SHOOT_SPEED_MAX, 5);
  });
});
