import { MIN_SHOOT_SPEED, PUCK_CHARGE_MIN_FRACTION, PUCK_SHOOT_SPEED_MAX, PUCK_SHOOT_SPEED_MIN } from '../constants';

export type ShootPuckParams = {
  playerVx: number;
  playerVy: number;
  playerCx: number;
  playerCy: number;
  goalX: number;
  goalY: number;
  duringBreakaway: boolean;
  /** Resulting puck speed magnitude (px/s). */
  shotSpeedPx: number;
  /** Normalised movement input (−1..1); used when below MIN_SHOOT_SPEED before glide/goal fallback. */
  moveInputX?: number;
  moveInputY?: number;
  /**
   * Last facing while carrying (e.g. `puckCarryFacing`). Used when stopped with no input/glide
   * before goal aim.
   */
  shootFaceX?: number;
  shootFaceY?: number;
};

/** Velocity to apply to the puck, or `null` if no shot (Breakaway + below MIN_SHOOT_SPEED). */
export type PuckShotVelocity = { vx: number; vy: number } | null;

/**
 * Player 1 shot direction — docs/controls.md "Shooting Implementation".
 * `duringBreakaway`: no auto-aim; must be moving at least MIN_SHOOT_SPEED or returns null.
 */
export function computePuckShotVelocity(params: ShootPuckParams): PuckShotVelocity {
  const {
    playerVx,
    playerVy,
    playerCx,
    playerCy,
    goalX,
    goalY,
    duringBreakaway,
    shotSpeedPx,
    moveInputX = 0,
    moveInputY = 0,
    shootFaceX = 0,
    shootFaceY = 0,
  } = params;
  const speed = Math.hypot(playerVx, playerVy);

  if (duringBreakaway) {
    if (speed < MIN_SHOOT_SPEED) {
      return null;
    }
    const n = normalizeOrZero(playerVx, playerVy);
    return {
      vx: n.x * shotSpeedPx,
      vy: n.y * shotSpeedPx,
    };
  }

  if (speed >= MIN_SHOOT_SPEED) {
    const n = normalizeOrZero(playerVx, playerVy);
    return {
      vx: n.x * shotSpeedPx,
      vy: n.y * shotSpeedPx,
    };
  }

  const inputN = normalizeOrZero(moveInputX, moveInputY);
  if (inputN.x * inputN.x + inputN.y * inputN.y > 0) {
    return {
      vx: inputN.x * shotSpeedPx,
      vy: inputN.y * shotSpeedPx,
    };
  }

  const glideN = normalizeOrZero(playerVx, playerVy);
  if (glideN.x * glideN.x + glideN.y * glideN.y > 0) {
    return {
      vx: glideN.x * shotSpeedPx,
      vy: glideN.y * shotSpeedPx,
    };
  }

  const faceN = normalizeOrZero(shootFaceX, shootFaceY);
  if (faceN.x * faceN.x + faceN.y * faceN.y > 0) {
    return {
      vx: faceN.x * shotSpeedPx,
      vy: faceN.y * shotSpeedPx,
    };
  }

  const dx = goalX - playerCx;
  const dy = goalY - playerCy;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) {
    return { vx: 0, vy: -shotSpeedPx };
  }
  const nx = dx / len;
  const ny = dy / len;
  return { vx: nx * shotSpeedPx, vy: ny * shotSpeedPx };
}

function normalizeOrZero(x: number, y: number): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (len < 1e-6) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}

/** Maps accumulated charge (0–1) to shot speed with tap floor (`PUCK_CHARGE_MIN_FRACTION`). */
export function shotSpeedFromCharge01(charge01: number): number {
  const power = Math.max(PUCK_CHARGE_MIN_FRACTION, Math.min(1, charge01));
  return PUCK_SHOOT_SPEED_MIN + power * (PUCK_SHOOT_SPEED_MAX - PUCK_SHOOT_SPEED_MIN);
}
