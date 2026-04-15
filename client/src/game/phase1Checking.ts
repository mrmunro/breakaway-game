import * as Phaser from 'phaser';
import {
  CHAIN_SPEED_TRANSFER_FRAC,
  CHAIN_TRANSFER_SPEED_MIN,
  CHECK_DROP_PUCK_SPEED,
  CHECK_ELIMINATION_BLUE_LINE_MARGIN_PX,
  OPP_BLUE_LINE_Y,
  OPP_BOUNCE,
  OPP_DRAG,
  OPP_MAX_VELOCITY,
  PUCK_BOUNCE,
  PUCK_DRAG,
  PUCK_MAX_VELOCITY,
} from '../constants';
import { applyCheckVelocityPure } from './phase1CheckingPure';
import { isNorthOfLineMinusMargin } from './phase1OppositionAiPure';

export const DATA_OPP_ELIMINATED = 'oppEliminated';
export const DATA_OPP_SPINNING = 'oppSpinning';
export const DATA_OPP_STUN_FREEZE_UNTIL = 'oppStunFreezeUntil';
export const DATA_OPP_NEXT_P1_CHECK_AT = 'oppNextP1CheckAt';
export const DATA_OPP_LAST_RICOCHET_SCORE_MS = 'oppLastRicochetScoreMs';
export const DATA_OPP_LAST_PUCK_KILL_MS = 'oppLastPuckKillMs';

/** Impulse from checker opp body onto victim (chain check). Uses striker speed if `impulseSpeed` omitted. */
export function applyChainImpulse(
  victimBody: Phaser.Physics.Arcade.Body,
  fromBody: Phaser.Physics.Arcade.Body,
  impulseSpeed?: number,
): void {
  const spd =
    impulseSpeed ??
    Math.max(
      CHAIN_TRANSFER_SPEED_MIN,
      Math.hypot(fromBody.velocity.x, fromBody.velocity.y) * CHAIN_SPEED_TRANSFER_FRAC,
    );
  let dx = victimBody.center.x - fromBody.center.x;
  let dy = victimBody.center.y - fromBody.center.y;
  let len = Math.hypot(dx, dy);
  if (len < 1e-3) {
    dx = fromBody.velocity.x;
    dy = fromBody.velocity.y;
    len = Math.hypot(dx, dy);
    if (len < 1e-3) {
      dx = 0;
      dy = -1;
      len = 1;
    }
  }
  const nx = dx / len;
  const ny = dy / len;
  victimBody.setVelocity(
    nx * spd + fromBody.velocity.x * 0.2,
    ny * spd + fromBody.velocity.y * 0.2,
  );
}

export function collectOppEligibility(
  children: readonly Phaser.Physics.Arcade.Sprite[],
): boolean[] {
  return children.map((c) => c.getData(DATA_OPP_ELIMINATED) !== true);
}

export function isPastEliminationBlueLine(cy: number): boolean {
  return isNorthOfLineMinusMargin(cy, OPP_BLUE_LINE_Y, CHECK_ELIMINATION_BLUE_LINE_MARGIN_PX);
}

/** Along P1→opp: sets checked skater speed to `speedAlong` (caller applies floor × transfer). */
export function applyCheckImpulse(
  oppBody: Phaser.Physics.Arcade.Body,
  p1Body: Phaser.Physics.Arcade.Body,
  speedAlong: number,
): void {
  const { vx, vy } = applyCheckVelocityPure(
    oppBody.center.x,
    oppBody.center.y,
    p1Body.center.x,
    p1Body.center.y,
    p1Body.velocity.x,
    p1Body.velocity.y,
    speedAlong,
  );
  oppBody.setVelocity(vx, vy);
}

/** Match loose puck Arcade tuning so checked skaters carom like the puck. */
export function enterSpinPhysics(body: Phaser.Physics.Arcade.Body): void {
  body.setBounce(PUCK_BOUNCE, PUCK_BOUNCE);
  body.setMaxVelocity(PUCK_MAX_VELOCITY, PUCK_MAX_VELOCITY);
  body.setDrag(PUCK_DRAG, PUCK_DRAG);
  body.setAcceleration(0, 0);
}

export function restoreNormalOppPhysics(body: Phaser.Physics.Arcade.Body): void {
  body.setBounce(OPP_BOUNCE, OPP_BOUNCE);
  body.setMaxVelocity(OPP_MAX_VELOCITY, OPP_MAX_VELOCITY);
  body.setDrag(OPP_DRAG, OPP_DRAG);
}

export function markSpinning(sprite: Phaser.Physics.Arcade.Sprite, spinning: boolean): void {
  sprite.setData(DATA_OPP_SPINNING, spinning);
}

export function isOppSpinning(sprite: Phaser.Physics.Arcade.Sprite): boolean {
  return sprite.getData(DATA_OPP_SPINNING) === true;
}

export function isOppEliminated(sprite: Phaser.Physics.Arcade.Sprite): boolean {
  return sprite.getData(DATA_OPP_ELIMINATED) === true;
}

export function eliminateOpponentSprite(
  sprite: Phaser.Physics.Arcade.Sprite,
  body: Phaser.Physics.Arcade.Body,
): void {
  sprite.setData(DATA_OPP_ELIMINATED, true);
  sprite.setData(DATA_OPP_SPINNING, false);
  sprite.setData(DATA_OPP_STUN_FREEZE_UNTIL, 0);
  body.setEnable(false);
  sprite.setVisible(false);
  sprite.setActive(false);
}

export function respawnOpponentAtAnchor(
  sprite: Phaser.Physics.Arcade.Sprite,
  body: Phaser.Physics.Arcade.Body,
  x: number,
  y: number,
): void {
  sprite.setData(DATA_OPP_ELIMINATED, false);
  sprite.setData(DATA_OPP_SPINNING, false);
  sprite.setVisible(true);
  sprite.setActive(true);
  body.setEnable(true);
  sprite.setPosition(x, y);
  body.setVelocity(0, 0);
  body.setAcceleration(0, 0);
  restoreNormalOppPhysics(body);
}

export type GoalSurfaceKind = 'post' | 'back_net' | 'crossbar';

export function goalSurfaceFromCollider(obj: Phaser.GameObjects.GameObject): GoalSurfaceKind | null {
  if (obj instanceof Phaser.GameObjects.Sprite) {
    const k = obj.texture.key;
    if (k === 'goal_post') return 'post';
    if (k === 'goal_back_net') return 'back_net';
    if (k === 'goal_crossbar') return 'crossbar';
  }
  return null;
}

/** Loose puck kick when a carrier is checked. */
export function applyLoosePuckSeparation(
  puckBody: Phaser.Physics.Arcade.Body,
  fromX: number,
  fromY: number,
): void {
  const dx = puckBody.center.x - fromX;
  const dy = puckBody.center.y - fromY;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) {
    puckBody.setVelocity(0, -CHECK_DROP_PUCK_SPEED);
    return;
  }
  puckBody.setVelocity((dx / len) * CHECK_DROP_PUCK_SPEED, (dy / len) * CHECK_DROP_PUCK_SPEED);
}
