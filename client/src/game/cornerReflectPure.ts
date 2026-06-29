/**
 * Analytic corner confinement — pure geometry, no Phaser (unit-tested).
 *
 * Replaces the faceted ring of ~60 circular "peg" static bodies (15/quarter) with a
 * single radial reflection against each corner's true quarter-arc. A body inside a
 * corner's quadrant may not travel further than `CORNER_RADIUS - bodyRadius` from that
 * corner's arc centre; if it does, it is clamped back onto the boundary circle and the
 * OUTWARD component of its velocity is reflected (with restitution). Tangential motion is
 * preserved, so the body slides cleanly along the arc instead of snagging in peg valleys.
 *
 * Arcade Physics only resolves axis-aligned rectangles, which is why the corner was
 * approximated with pegs. Doing it analytically here sidesteps Arcade for the curved
 * region entirely; the straight boards remain ordinary Arcade colliders.
 *
 * The arc of radius CORNER_RADIUS meets the straight inner walls exactly (e.g. TL centre
 * x − CORNER_RADIUS = left inner wall x), so the boundary is continuous at the seams.
 */
import { cornerSpecsFromModel, defaultRink, type CornerSpec } from './rinkModel';

/**
 * One corner's arc centre, governed quadrant, and radius — derived from the active rink model
 * so the editor can reshape corners by writing the model rather than touching this file.
 */
export type CornerReflector = CornerSpec;

/** TL, TR, BL, BR — derived from {@link defaultRink}. */
export const CORNER_REFLECTORS: readonly CornerReflector[] = cornerSpecsFromModel(defaultRink);

export interface CornerReflectResult {
  /** Corrected body-centre position. */
  x: number;
  y: number;
  /** Corrected velocity. */
  vx: number;
  vy: number;
  /** True if the body was in a corner and got clamped (position and/or velocity changed). */
  hit: boolean;
}

/**
 * Confine a circular body of radius `bodyRadius` (its centre at x,y, velocity vx,vy) to the
 * inside of whichever corner quadrant it occupies. Returns the (possibly) corrected centre
 * and velocity. `restitution` is the bounce factor (0..1) applied to the outward velocity
 * component — pass the body's existing board bounce (e.g. PUCK_BOUNCE, PLAYER_BOUNCE).
 *
 * Corners are far apart, so a body can be in at most one corner zone; first match wins.
 */
export function reflectInCorners(
  x: number,
  y: number,
  vx: number,
  vy: number,
  bodyRadius: number,
  restitution: number,
  specs: readonly CornerReflector[] = CORNER_REFLECTORS,
): CornerReflectResult {
  for (const c of specs) {
    const dx = x - c.cx;
    const dy = y - c.cy;
    // Only this corner's quadrant; the straight-wall colliders own the rest.
    if (c.sx * dx < 0 || c.sy * dy < 0) continue;
    const dist = Math.hypot(dx, dy);
    const maxDist = c.radius - bodyRadius;
    if (dist <= maxDist || dist === 0) continue;

    // Outward unit normal (arc centre -> body): the direction "into the boards".
    const nx = dx / dist;
    const ny = dy / dist;
    // Clamp the centre back onto the boundary circle.
    const px = c.cx + nx * maxDist;
    const py = c.cy + ny * maxDist;

    // Reflect only if moving outward; leave inward-moving bodies' velocity untouched
    // (clamp position only) so they don't stick or double-bounce.
    const vn = vx * nx + vy * ny;
    if (vn > 0) {
      const j = (1 + restitution) * vn;
      return { x: px, y: py, vx: vx - j * nx, vy: vy - j * ny, hit: true };
    }
    return { x: px, y: py, vx, vy, hit: true };
  }
  return { x, y, vx, vy, hit: false };
}
