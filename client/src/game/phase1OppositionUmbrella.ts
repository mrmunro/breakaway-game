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
  OPP_GAP_COVER_FRAC,
  OPP_MAX_VELOCITY,
  OPP_P1_PRESSURE_COUNT,
  OPP_PUCK_CARRY_OFFSET_PX,
  OPP_PUCK_PICKUP_RADIUS_PX,
  OPP_SHOOT_SPEED,
  OPP_SHOT_LANE_HALF_WIDTH,
  OPP_SPRINT_VELOCITY,
  OPP_THRUST,
  PHASE1_UMBRELLA_CREASE_Y,
  PHASE1_UMBRELLA_PERIM_Y,
  PLAYER_GOAL_MOUTH_Y,
  POST_LEFT_CX,
  POST_RIGHT_CX,
} from '../constants';
import {
  findPassTargetIndex,
  hasClearShotLane,
  type Vec2,
} from './phase1OppositionAiPure';
import type { RinkHandles } from './createRink';
import {
  collectSkaterCentres,
  designateChaser,
  getPressureIndices,
  steerToward,
} from './phase1OppositionSteering';
import {
  PossessionState,
  SkaterState,
  UmbrellaRole,
  type OppositionSharedState,
} from './phase1OppositionTypes';

const DATA_STATE = 'oppSkaterState';
const DATA_STUNNED = 'oppStunned';

export type Phase1OppositionUmbrellaHandles = {
  group: Phaser.Physics.Arcade.Group;
  /** Seek targets per skater (same order as group children). */
  anchors: readonly Phaser.Math.Vector2[];
};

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
 * Spawns five outfield opponents in the Umbrella formation.
 * Hockey-sense AI: `updatePhase1OppositionUmbrella` + `OppositionSharedState`.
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

  const roles: UmbrellaRole[] = [
    UmbrellaRole.PERIM_LEFT,
    UmbrellaRole.PERIM_CENTRE,
    UmbrellaRole.PERIM_RIGHT,
    UmbrellaRole.CREASE_LEFT,
    UmbrellaRole.CREASE_RIGHT,
  ];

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
    spr.setData(DATA_STATE, SkaterState.IN_FORMATION);
    spr.setData('oppRole', roles[i]);
    spr.setData(DATA_STUNNED, false);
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

function fireShotTowardGoal(
  body: Phaser.Physics.Arcade.Body,
  puckBody: Phaser.Physics.Arcade.Body,
  sharedState: OppositionSharedState,
  children: Phaser.Physics.Arcade.Sprite[],
): void {
  const noise = (Math.random() - 0.5) * 20;
  const dx = CENTRE_X + noise - body.center.x;
  const dy = PLAYER_GOAL_MOUTH_Y - body.center.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-3) return;
  puckBody.setVelocity((dx / dist) * OPP_SHOOT_SPEED, (dy / dist) * OPP_SHOOT_SPEED);
  sharedState.possession = PossessionState.LOOSE;
  sharedState.carrierIndex = -1;
  designateChaser(collectSkaterCentres(children), { x: puckBody.center.x, y: puckBody.center.y }, sharedState);
}

function firePassToward(
  body: Phaser.Physics.Arcade.Body,
  puckBody: Phaser.Physics.Arcade.Body,
  tx: number,
  ty: number,
  sharedState: OppositionSharedState,
  children: Phaser.Physics.Arcade.Sprite[],
): void {
  const dx = tx - body.center.x;
  const dy = ty - body.center.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-3) return;
  puckBody.setVelocity((dx / dist) * OPP_SHOOT_SPEED, (dy / dist) * OPP_SHOOT_SPEED);
  sharedState.possession = PossessionState.LOOSE;
  sharedState.carrierIndex = -1;
  designateChaser(collectSkaterCentres(children), { x: puckBody.center.x, y: puckBody.center.y }, sharedState);
}

function resolveSkaterStates(
  children: Phaser.Physics.Arcade.Sprite[],
  sharedState: OppositionSharedState,
  puck: Vec2,
): SkaterState[] {
  const positions = collectSkaterCentres(children);
  const n = children.length;
  const out: SkaterState[] = new Array(n);

  for (let i = 0; i < n; i++) {
    if (children[i]!.getData(DATA_STUNNED) === true) {
      out[i] = SkaterState.STUNNED;
      continue;
    }
    switch (sharedState.possession) {
      case PossessionState.OPP_CARRY:
        out[i] = i === sharedState.carrierIndex ? SkaterState.CARRYING : SkaterState.IN_FORMATION;
        break;
      case PossessionState.LOOSE: {
        const ch = sharedState.chaserIndex;
        out[i] = i === ch ? SkaterState.CHASING_PUCK : SkaterState.IN_FORMATION;
        break;
      }
      case PossessionState.P1_CARRY: {
        const pressure = getPressureIndices(positions, puck, OPP_P1_PRESSURE_COUNT);
        out[i] = pressure.has(i) ? SkaterState.PRESSURING : SkaterState.IN_FORMATION;
        break;
      }
      default:
        out[i] = SkaterState.IN_FORMATION;
    }
  }
  return out;
}

function handleCarrierCarrying(
  sharedState: OppositionSharedState,
  children: Phaser.Physics.Arcade.Sprite[],
  puckBody: Phaser.Physics.Arcade.Body,
  playerCx: number,
  playerCy: number,
  trackerCentres: Vec2[],
): void {
  if (sharedState.possession !== PossessionState.OPP_CARRY || sharedState.carrierIndex < 0) return;
  const ci = sharedState.carrierIndex;
  const carrier = children[ci]!;
  const body = carrier.body as Phaser.Physics.Arcade.Body;
  const states = resolveSkaterStates(children, sharedState, {
    x: puckBody.center.x,
    y: puckBody.center.y,
  });
  const blockers: Vec2[] = [{ x: playerCx, y: playerCy }, ...trackerCentres];
  if (
    hasClearShotLane(body.center.y, CENTRE_X, PLAYER_GOAL_MOUTH_Y, OPP_SHOT_LANE_HALF_WIDTH, blockers)
  ) {
    fireShotTowardGoal(body, puckBody, sharedState, children);
    return;
  }
  const pt = findPassTargetIndex(ci, body.center.y, collectSkaterCentres(children), states);
  if (pt !== null) {
    const tb = children[pt]!.body as Phaser.Physics.Arcade.Body;
    firePassToward(body, puckBody, tb.center.x, tb.center.y, sharedState, children);
    return;
  }
  const advanceY = Math.min(body.center.y + 60, PLAYER_GOAL_MOUTH_Y - 80);
  steerToward(body, CENTRE_X, advanceY, OPP_THRUST);
  body.setMaxVelocity(OPP_MAX_VELOCITY, OPP_MAX_VELOCITY);
}

/**
 * Hockey sense: possession, single chaser, pressure on P1 carry, carrier shoot/pass/advance.
 */
export function updatePhase1OppositionUmbrella(
  handles: Phase1OppositionUmbrellaHandles,
  sharedState: OppositionSharedState,
  playerCx: number,
  playerCy: number,
  puckCx: number,
  puckCy: number,
  puckBody: Phaser.Physics.Arcade.Body,
  puckSprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody,
  trackerCentres: Vec2[],
  puckCarriedByP1: boolean,
): void {
  const children = handles.group.getChildren() as Phaser.Physics.Arcade.Sprite[];
  const puckVec: Vec2 = { x: puckCx, y: puckCy };

  if (puckCarriedByP1) {
    sharedState.possession = PossessionState.P1_CARRY;
    sharedState.carrierIndex = -1;
  } else if (sharedState.possession === PossessionState.P1_CARRY) {
    sharedState.possession = PossessionState.LOOSE;
    designateChaser(collectSkaterCentres(children), puckVec, sharedState);
  }

  if (
    !puckCarriedByP1 &&
    sharedState.possession === PossessionState.LOOSE &&
    sharedState.chaserIndex >= 0
  ) {
    const ch = children[sharedState.chaserIndex]!;
    const b = ch.body as Phaser.Physics.Arcade.Body;
    if (Math.hypot(b.center.x - puckCx, b.center.y - puckCy) < OPP_PUCK_PICKUP_RADIUS_PX) {
      sharedState.possession = PossessionState.OPP_CARRY;
      sharedState.carrierIndex = sharedState.chaserIndex;
    }
  }

  if (!puckCarriedByP1 && sharedState.possession === PossessionState.OPP_CARRY && sharedState.carrierIndex >= 0) {
    const carBody = children[sharedState.carrierIndex]!.body as Phaser.Physics.Arcade.Body;
    puckSprite.setPosition(carBody.center.x, carBody.center.y + OPP_PUCK_CARRY_OFFSET_PX);
    puckBody.setVelocity(0, 0);
    handleCarrierCarrying(sharedState, children, puckBody, playerCx, playerCy, trackerCentres);
  }

  const states = resolveSkaterStates(children, sharedState, puckVec);

  for (let i = 0; i < children.length; i++) {
    const sprite = children[i]!;
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    const anchor = handles.anchors[i]!;
    sprite.setData(DATA_STATE, states[i]);

    if (states[i] === SkaterState.CARRYING) {
      continue;
    }

    let gapX = anchor.x;
    if (
      sharedState.possession === PossessionState.LOOSE &&
      sharedState.chaserIndex >= 0 &&
      states[i] === SkaterState.IN_FORMATION
    ) {
      gapX = handles.anchors[sharedState.chaserIndex]!.x;
    }
    const adjX = Phaser.Math.Linear(anchor.x, gapX, OPP_GAP_COVER_FRAC);
    const adjAnchor = { x: adjX, y: anchor.y };

    switch (states[i]) {
      case SkaterState.IN_FORMATION:
        steerToward(body, adjAnchor.x, adjAnchor.y, OPP_THRUST * 0.8);
        body.setMaxVelocity(OPP_MAX_VELOCITY, OPP_MAX_VELOCITY);
        break;
      case SkaterState.CHASING_PUCK:
        steerToward(body, puckCx, puckCy, OPP_THRUST);
        body.setMaxVelocity(OPP_SPRINT_VELOCITY, OPP_SPRINT_VELOCITY);
        break;
      case SkaterState.PRESSURING: {
        const midX = (puckCx + adjAnchor.x) / 2;
        steerToward(body, midX, adjAnchor.y, OPP_THRUST * 0.9);
        body.setMaxVelocity(OPP_MAX_VELOCITY, OPP_MAX_VELOCITY);
        break;
      }
      case SkaterState.STUNNED:
        body.setAcceleration(0, 0);
        break;
      default:
        body.setAcceleration(0, 0);
        break;
    }
  }
}
