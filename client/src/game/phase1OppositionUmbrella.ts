import * as Phaser from 'phaser';
import {
  CENTRE_X,
  DEPTH_PLAYFIELD_ENTITIES,
  FORM_LEFT_X,
  FORM_RIGHT_X,
  OPP_BODY_SIZE,
  OPP_BOUNCE,
  OPP_COUNT_OUTFIELD,
  OPP_DRAG,
  OPP_MAX_VELOCITY,
  OPP_SPRINT_RANGE,
  OPP_SPRINT_VELOCITY,
  OPP_THRUST,
  PHASE1_UMBRELLA_CREASE_Y,
  PHASE1_UMBRELLA_PERIM_Y,
  PHASE1_UMBRELLA_PUCK_CHASE_WEIGHT,
  POST_LEFT_CX,
  POST_RIGHT_CX,
} from '../constants';
import type { RinkHandles } from './createRink';

export type Phase1OppositionUmbrellaHandles = {
  group: Phaser.Physics.Arcade.Group;
  /** Seek targets per skater (same order as group children). */
  anchors: readonly Phaser.Math.Vector2[];
};

const SEEK_ARRIVE_PX = 4;

function buildUmbrellaAnchors(): Phaser.Math.Vector2[] {
  return [
    new Phaser.Math.Vector2(FORM_LEFT_X, PHASE1_UMBRELLA_PERIM_Y),
    new Phaser.Math.Vector2(CENTRE_X, PHASE1_UMBRELLA_PERIM_Y),
    new Phaser.Math.Vector2(FORM_RIGHT_X, PHASE1_UMBRELLA_PERIM_Y),
    new Phaser.Math.Vector2(POST_LEFT_CX, PHASE1_UMBRELLA_CREASE_Y),
    new Phaser.Math.Vector2(POST_RIGHT_CX, PHASE1_UMBRELLA_CREASE_Y),
  ];
}

/**
 * Spawns five outfield opponents in the Umbrella formation (wave index 0).
 * No checking, scoring, or puck possession — blended seek (formation + puck) + sprint.
 */
export function createPhase1OppositionUmbrella(
  scene: Phaser.Scene,
  rinkHandles: RinkHandles,
  teammateSprites: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody[],
): Phase1OppositionUmbrellaHandles {
  const anchors = buildUmbrellaAnchors();
  const group = scene.physics.add.group({
    maxSize: OPP_COUNT_OUTFIELD,
    classType: Phaser.Physics.Arcade.Sprite,
    runChildUpdate: false,
  });

  for (let i = 0; i < OPP_COUNT_OUTFIELD; i++) {
    const a = anchors[i]!;
    const spr = scene.physics.add.sprite(a.x, a.y, 'opposition');
    spr.setDepth(DEPTH_PLAYFIELD_ENTITIES);
    spr.setCollideWorldBounds(false);
    const body = spr.body as Phaser.Physics.Arcade.Body;
    body.setCircle(OPP_BODY_SIZE / 2);
    body.setDrag(OPP_DRAG, OPP_DRAG);
    body.setBounce(OPP_BOUNCE, OPP_BOUNCE);
    body.setMaxVelocity(OPP_MAX_VELOCITY, OPP_MAX_VELOCITY);
    group.add(spr);
  }

  const children = group.getChildren() as Phaser.Physics.Arcade.Sprite[];
  for (const spr of children) {
    scene.physics.add.collider(spr, rinkHandles.boardStatics);
    scene.physics.add.collider(spr, rinkHandles.goalStatics);
    for (const tm of teammateSprites) {
      scene.physics.add.collider(spr, tm);
    }
  }

  return { group, anchors };
}

/**
 * Blend seek toward puck and toward formation anchor; ice glide; sprint when near P1 or puck.
 */
export function updatePhase1OppositionUmbrella(
  handles: Phase1OppositionUmbrellaHandles,
  playerCx: number,
  playerCy: number,
  puckCx: number,
  puckCy: number,
): void {
  const wPuck = PHASE1_UMBRELLA_PUCK_CHASE_WEIGHT;
  const wAnchor = 1 - wPuck;

  const children = handles.group.getChildren() as Phaser.Physics.Arcade.Sprite[];
  for (let i = 0; i < children.length; i++) {
    const sprite = children[i]!;
    const anchor = handles.anchors[i]!;
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    const cx = body.center.x;
    const cy = body.center.y;

    const puckDx = puckCx - cx;
    const puckDy = puckCy - cy;
    const puckDist = Math.hypot(puckDx, puckDy);
    const anchDx = anchor.x - cx;
    const anchDy = anchor.y - cy;
    const anchDist = Math.hypot(anchDx, anchDy);

    let sx = 0;
    let sy = 0;
    if (puckDist > SEEK_ARRIVE_PX) {
      sx += (puckDx / puckDist) * wPuck;
      sy += (puckDy / puckDist) * wPuck;
    }
    if (anchDist > SEEK_ARRIVE_PX) {
      sx += (anchDx / anchDist) * wAnchor;
      sy += (anchDy / anchDist) * wAnchor;
    }
    const slen = Math.hypot(sx, sy);
    let ax = 0;
    let ay = 0;
    if (slen > 1e-5) {
      ax = (sx / slen) * OPP_THRUST;
      ay = (sy / slen) * OPP_THRUST;
    } else if (puckDist > SEEK_ARRIVE_PX) {
      ax = (puckDx / puckDist) * OPP_THRUST;
      ay = (puckDy / puckDist) * OPP_THRUST;
    } else if (anchDist > SEEK_ARRIVE_PX) {
      ax = (anchDx / anchDist) * OPP_THRUST;
      ay = (anchDy / anchDist) * OPP_THRUST;
    }

    const dP1 = Math.hypot(cx - playerCx, cy - playerCy);
    const dPuck = Math.hypot(cx - puckCx, cy - puckCy);
    const sprint = Math.min(dP1, dPuck) <= OPP_SPRINT_RANGE;
    body.setMaxVelocity(
      sprint ? OPP_SPRINT_VELOCITY : OPP_MAX_VELOCITY,
      sprint ? OPP_SPRINT_VELOCITY : OPP_MAX_VELOCITY,
    );

    body.setAcceleration(ax, ay);
  }
}
