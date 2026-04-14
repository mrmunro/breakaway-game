import * as Phaser from 'phaser';
import {
  MIN_SHOOT_SPEED,
  P1_STICK_ANGLE_DEG,
  PUCK_CARRY_FACING_EPSILON,
  STICK_HANDLE_INSET_PX,
  STICK_LENGTH_PX,
} from '../constants';

export interface StickSegment {
  innerX: number;
  innerY: number;
  tipX: number;
  tipY: number;
}

export function computeStickAngleP1(): number {
  return Phaser.Math.DegToRad(P1_STICK_ANGLE_DEG);
}

/**
 * P1 blade points with glide/input (same priority as shot direction): velocity → move input →
 * carry-facing → `P1_STICK_ANGLE_DEG` (default screen-right).
 */
export function computeP1StickMovementAngleRad(
  velocityX: number,
  velocityY: number,
  moveInputX: number,
  moveInputY: number,
  carryFacingX: number,
  carryFacingY: number,
): number {
  const minSpd = MIN_SHOOT_SPEED;
  if (velocityX * velocityX + velocityY * velocityY >= minSpd * minSpd) {
    return Math.atan2(velocityY, velocityX);
  }
  const eps = PUCK_CARRY_FACING_EPSILON;
  if (moveInputX * moveInputX + moveInputY * moveInputY > eps * eps) {
    return Math.atan2(moveInputY, moveInputX);
  }
  if (carryFacingX * carryFacingX + carryFacingY * carryFacingY > eps * eps) {
    return Math.atan2(carryFacingY, carryFacingX);
  }
  return computeStickAngleP1();
}

export function computeStickAngleToward(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): number {
  const dx = toX - fromX;
  const dy = toY - fromY;
  if (dx * dx + dy * dy < 1e-6) return 0;
  return Math.atan2(dy, dx);
}

/**
 * Inner hinge at `bodyRadius - STICK_HANDLE_INSET` along angle from centre; tip at +STICK_LENGTH.
 */
export function getStickSegment(
  centreX: number,
  centreY: number,
  angleRad: number,
  bodyRadius: number,
): StickSegment {
  const innerDist = Math.max(2, bodyRadius - STICK_HANDLE_INSET_PX);
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const innerX = centreX + c * innerDist;
  const innerY = centreY + s * innerDist;
  const tipX = centreX + c * (innerDist + STICK_LENGTH_PX);
  const tipY = centreY + s * (innerDist + STICK_LENGTH_PX);
  return { innerX, innerY, tipX, tipY };
}

export function computeStickBladeCentre(
  centreX: number,
  centreY: number,
  angleRad: number,
  bodyRadius: number,
): { x: number; y: number } {
  const seg = getStickSegment(centreX, centreY, angleRad, bodyRadius);
  return { x: (seg.innerX + seg.tipX) / 2, y: (seg.innerY + seg.tipY) / 2 };
}

/** Squared distance from P to segment AB. */
export function pointSegmentDistanceSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq < 1e-12) return apx * apx + apy * apy;
  let t = (apx * abx + apy * aby) / abLenSq;
  t = Phaser.Math.Clamp(t, 0, 1);
  const qx = ax + t * abx;
  const qy = ay + t * aby;
  const dx = px - qx;
  const dy = py - qy;
  return dx * dx + dy * dy;
}

export function syncStickRectangle(
  rect: Phaser.GameObjects.Rectangle,
  centreX: number,
  centreY: number,
  angleRad: number,
  bodyRadius: number,
): void {
  const mid = computeStickBladeCentre(centreX, centreY, angleRad, bodyRadius);
  rect.setPosition(mid.x, mid.y);
  rect.setRotation(angleRad);
}

export function drawStickDebugLine(
  g: Phaser.GameObjects.Graphics,
  seg: StickSegment,
  color: number,
  lineWidth: number,
): void {
  g.lineStyle(lineWidth, color, 1);
  g.beginPath();
  g.moveTo(seg.innerX, seg.innerY);
  g.lineTo(seg.tipX, seg.tipY);
  g.strokePath();
}
