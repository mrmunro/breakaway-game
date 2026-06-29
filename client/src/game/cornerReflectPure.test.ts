import { describe, it, expect } from 'vitest';
import { CORNER_REFLECTORS, reflectInCorners } from './cornerReflectPure';
import { CORNER_RADIUS, CORNER_TL_X, CORNER_TL_Y } from '../constants';

const SQRT1_2 = Math.SQRT1_2; // cos/sin 45°

describe('reflectInCorners', () => {
  it('leaves a body well inside the ice untouched', () => {
    const r = reflectInCorners(CORNER_TL_X + 300, CORNER_TL_Y + 300, 50, -20, 6, 0.9);
    expect(r.hit).toBe(false);
    expect(r).toMatchObject({ x: CORNER_TL_X + 300, y: CORNER_TL_Y + 300, vx: 50, vy: -20 });
  });

  it('does not trigger for a point at exactly the boundary radius', () => {
    // Straight above the TL centre, on the arc (== top inner wall seam), bodyRadius 0.
    const r = reflectInCorners(CORNER_TL_X, CORNER_TL_Y - CORNER_RADIUS, 0, -10, 0, 1);
    expect(r.hit).toBe(false);
  });

  it('clamps an over-radius body back onto the boundary circle', () => {
    // 80px up-left of TL centre => dist 113.1 > maxDist 100 (bodyRadius 0).
    const r = reflectInCorners(CORNER_TL_X - 80, CORNER_TL_Y - 80, 0, 0, 0, 1);
    expect(r.hit).toBe(true);
    const dist = Math.hypot(r.x - CORNER_TL_X, r.y - CORNER_TL_Y);
    expect(dist).toBeCloseTo(CORNER_RADIUS, 5);
    // Stays in the same quadrant (up-left of centre).
    expect(r.x).toBeLessThan(CORNER_TL_X);
    expect(r.y).toBeLessThan(CORNER_TL_Y);
  });

  it('reflects the outward velocity component with restitution', () => {
    // Outward (up-left) velocity at an over-radius point; e = 1 flips it cleanly inward.
    const r = reflectInCorners(CORNER_TL_X - 80, CORNER_TL_Y - 80, -10, -10, 0, 1);
    expect(r.hit).toBe(true);
    expect(r.vx).toBeCloseTo(10, 5);
    expect(r.vy).toBeCloseTo(10, 5);
  });

  it('honours the restitution factor on the normal component', () => {
    // Pure outward velocity along the 45° normal, e = 0.5 -> magnitude halves & flips.
    const speed = 20;
    const r = reflectInCorners(
      CORNER_TL_X - 80,
      CORNER_TL_Y - 80,
      -speed * SQRT1_2,
      -speed * SQRT1_2,
      0,
      0.5,
    );
    // outgoing normal speed = e * incoming = 0.5 * 20 = 10, pointing inward (+,+).
    expect(Math.hypot(r.vx, r.vy)).toBeCloseTo(10, 5);
    expect(r.vx).toBeGreaterThan(0);
    expect(r.vy).toBeGreaterThan(0);
  });

  it('preserves tangential velocity (slides along the arc, no snag)', () => {
    // Tangent at 45° normal is (-1,1)/√2; this velocity has zero normal component.
    const r = reflectInCorners(CORNER_TL_X - 80, CORNER_TL_Y - 80, -10, 10, 0, 1);
    expect(r.hit).toBe(true);
    expect(r.vx).toBeCloseTo(-10, 5);
    expect(r.vy).toBeCloseTo(10, 5);
  });

  it('clamps position but leaves inward-moving velocity alone (no double-bounce)', () => {
    const r = reflectInCorners(CORNER_TL_X - 80, CORNER_TL_Y - 80, 10, 10, 0, 1);
    expect(r.hit).toBe(true);
    expect(r.vx).toBeCloseTo(10, 5);
    expect(r.vy).toBeCloseTo(10, 5);
  });

  it('subtracts the body radius from the usable radius', () => {
    const bodyRadius = 6;
    const r = reflectInCorners(CORNER_TL_X - 80, CORNER_TL_Y - 80, 0, 0, bodyRadius, 1);
    const dist = Math.hypot(r.x - CORNER_TL_X, r.y - CORNER_TL_Y);
    expect(dist).toBeCloseTo(CORNER_RADIUS - bodyRadius, 5);
  });

  it('confines all four corners, each in its own quadrant only', () => {
    for (const c of CORNER_REFLECTORS) {
      // 80px diagonally OUTWARD from this corner centre is in-zone and over-radius.
      const inZone = reflectInCorners(c.cx + c.sx * 80, c.cy + c.sy * 80, 0, 0, 0, 1);
      expect(inZone.hit).toBe(true);
      // The mirror point (opposite diagonal) is in a different quadrant -> not this corner.
      const wrongZone = reflectInCorners(c.cx - c.sx * 80, c.cy - c.sy * 80, 0, 0, 0, 1);
      // It may belong to no corner at all (interior) => hit false, or to another corner far
      // away => still false because it's within radius of none here.
      expect(wrongZone.hit).toBe(false);
    }
  });
});
