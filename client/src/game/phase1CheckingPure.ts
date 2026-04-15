/**
 * Pure helpers for Phase 1 checking — unit-testable without Phaser.
 */

export type P1CheckThresholdOpts = {
  checkThreshold: number;
  thrust: number;
  intentAccelMin: number;
};

/** Mirrors GameScene `p1MeetsCheckThreshold` / overlap eligibility. */
export function p1MeetsCheckThresholdPure(
  speed: number,
  accelX: number,
  accelY: number,
  moveX: number,
  moveY: number,
  opts: P1CheckThresholdOpts,
): boolean {
  if (speed >= opts.checkThreshold) return true;
  const accel = Math.hypot(accelX, accelY);
  const intentAccel = Math.hypot(moveX * opts.thrust, moveY * opts.thrust);
  return Math.max(accel, intentAccel) >= opts.intentAccelMin;
}

export function effectiveP1SkateSpeedPure(
  vx: number,
  vy: number,
  moveX: number,
  moveY: number,
  playerMaxVelocity: number,
): number {
  const v = Math.hypot(vx, vy);
  const intent = playerMaxVelocity * Math.hypot(moveX, moveY);
  return Math.max(v, intent);
}

export function computeCheckTransferAlong(
  effectiveSkateSpeed: number,
  transferMin: number,
  transferFrac: number,
): number {
  return Math.max(transferMin, effectiveSkateSpeed * transferFrac);
}

/** P1–opp overlap should run the handler only for these gates (not speed — gate speed inside handler). */
export function shouldRunP1CheckProcessPure(
  oppEliminated: boolean,
  oppSpinning: boolean,
  freezeUntilMs: number | undefined,
  nowMs: number,
): boolean {
  if (oppEliminated || oppSpinning) return false;
  if (typeof freezeUntilMs === 'number' && freezeUntilMs > 0 && nowMs < freezeUntilMs) {
    return false;
  }
  return true;
}

/** Unit direction from P1 toward opp (check direction); falls back to P1 velocity then toward -Y. */
export function checkSeparationUnitPure(
  oppCx: number,
  oppCy: number,
  p1Cx: number,
  p1Cy: number,
  p1Vx: number,
  p1Vy: number,
): { nx: number; ny: number } {
  let dx = oppCx - p1Cx;
  let dy = oppCy - p1Cy;
  let len = Math.hypot(dx, dy);
  if (len < 1e-3) {
    dx = p1Vx;
    dy = p1Vy;
    len = Math.hypot(dx, dy);
    if (len < 1e-3) {
      return { nx: 0, ny: -1 };
    }
  }
  return { nx: dx / len, ny: dy / len };
}

/** How many outfielders currently count toward `MAX_SPINNING_ENEMIES` (alive + spinning). */
export function countActiveSpinningOpponentsPure(
  entries: readonly { eliminated: boolean; spinning: boolean }[],
): number {
  let n = 0;
  for (const e of entries) {
    if (!e.eliminated && e.spinning) n++;
  }
  return n;
}

export function applyCheckVelocityPure(
  oppCx: number,
  oppCy: number,
  p1Cx: number,
  p1Cy: number,
  p1Vx: number,
  p1Vy: number,
  speedAlong: number,
): { vx: number; vy: number } {
  const { nx, ny } = checkSeparationUnitPure(oppCx, oppCy, p1Cx, p1Cy, p1Vx, p1Vy);
  return { vx: nx * speedAlong, vy: ny * speedAlong };
}
