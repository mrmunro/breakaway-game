import * as Phaser from 'phaser';
import {
  BOARD_THICKNESS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CENTRE_ICE_Y,
  CENTRE_X,
  CREASE_RADIUS,
  GOAL_DEPTH,
  GOAL_MOUTH_WIDTH,
  OPP_BLUE_LINE_Y,
  OPP_GOAL_MOUTH_Y,
  PLAYER_BLUE_LINE_Y,
  PLAYER_GOAL_BACK_Y,
  PLAYER_GOAL_MOUTH_Y,
} from '../constants';
import type { AxisRect } from './rinkGeometry';
import { getOppositionGoalGeometry, getPlayerGoalGeometry, getPlayingInnerEdges } from './rinkGeometry';

export type RinkHandles = {
  boardStatics: Phaser.Physics.Arcade.StaticGroup;
  goalStatics: Phaser.Physics.Arcade.StaticGroup;
  oppositionMouthZone: Phaser.GameObjects.Zone;
  playerMouthZone: Phaser.GameObjects.Zone;
};

const ICE_BG = 0x1a2a3a;

function addStaticSprite(
  scene: Phaser.Scene,
  group: Phaser.Physics.Arcade.StaticGroup,
  textureKey: string,
  r: AxisRect,
): void {
  const s = scene.add.sprite(r.cx, r.cy, textureKey);
  s.setOrigin(0.5);
  s.setDisplaySize(r.w, r.h);
  scene.physics.add.existing(s, true);
  (s.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
  group.add(s);
}

function addMouthZone(scene: Phaser.Scene, r: AxisRect): Phaser.GameObjects.Zone {
  const z = scene.add.zone(r.cx, r.cy, r.w, r.h);
  scene.physics.world.enable(z, Phaser.Physics.Arcade.STATIC_BODY);
  return z;
}

export function createBoardStatics(scene: Phaser.Scene): Phaser.Physics.Arcade.StaticGroup {
  const g = scene.physics.add.staticGroup();
  const t = BOARD_THICKNESS;
  const w = CANVAS_WIDTH;
  const h = CANVAS_HEIGHT;

  const addBoard = (x: number, y: number, bw: number, bh: number): void => {
    const r = scene.add.rectangle(x, y, bw, bh, 0xffffff);
    scene.physics.add.existing(r, true);
    g.add(r);
  };

  addBoard(w / 2, t / 2, w, t);
  addBoard(w / 2, h - t / 2, w, t);
  addBoard(t / 2, h / 2, t, h);
  addBoard(w - t / 2, h / 2, t, h);
  return g;
}

/**
 * Blue lines, centre line, optional yellow goal outlines, crease arcs (rink.md).
 */
export function drawRinkMarkings(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const { left, right } = getPlayingInnerEdges();

  g.lineStyle(2, 0xffff00, 0.85);
  const halfW = GOAL_MOUTH_WIDTH / 2;
  g.strokeRect(CENTRE_X - halfW, OPP_GOAL_MOUTH_Y, GOAL_MOUTH_WIDTH, GOAL_DEPTH);
  g.strokeRect(CENTRE_X - halfW, PLAYER_GOAL_BACK_Y, GOAL_MOUTH_WIDTH, GOAL_DEPTH);

  g.lineStyle(2, 0x4488ff, 1);
  g.lineBetween(left, OPP_BLUE_LINE_Y, right, OPP_BLUE_LINE_Y);
  g.lineBetween(left, PLAYER_BLUE_LINE_Y, right, PLAYER_BLUE_LINE_Y);

  g.lineStyle(2, 0xff4444, 1);
  g.lineBetween(left, CENTRE_ICE_Y, right, CENTRE_ICE_Y);

  g.lineStyle(1, 0xffff00, 0.45);
  drawCreaseArc(g, OPP_GOAL_MOUTH_Y, 'down');
  drawCreaseArc(g, PLAYER_GOAL_MOUTH_Y, 'up');

  return g;
}

/**
 * Semicircle radius CREASE_RADIUS from goal mouth into the ice (rink.md).
 */
function drawCreaseArc(
  g: Phaser.GameObjects.Graphics,
  mouthY: number,
  facing: 'down' | 'up',
): void {
  const cx = CENTRE_X;
  if (facing === 'down') {
    const cy = mouthY + CREASE_RADIUS;
    g.beginPath();
    g.arc(cx, cy, CREASE_RADIUS, Math.PI, 0, true);
    g.strokePath();
  } else {
    const cy = mouthY - CREASE_RADIUS;
    g.beginPath();
    g.arc(cx, cy, CREASE_RADIUS, 0, Math.PI, true);
    g.strokePath();
  }
}

export function createGoalAssembly(
  scene: Phaser.Scene,
  goalStatics: Phaser.Physics.Arcade.StaticGroup,
): { oppositionMouthZone: Phaser.GameObjects.Zone; playerMouthZone: Phaser.GameObjects.Zone } {
  const opp = getOppositionGoalGeometry();
  const pl = getPlayerGoalGeometry();

  addStaticSprite(scene, goalStatics, 'goal_post', opp.leftPost);
  addStaticSprite(scene, goalStatics, 'goal_post', opp.rightPost);
  addStaticSprite(scene, goalStatics, 'goal_crossbar', opp.crossbar);
  addStaticSprite(scene, goalStatics, 'goal_back_net', opp.backNet);

  addStaticSprite(scene, goalStatics, 'goal_post', pl.leftPost);
  addStaticSprite(scene, goalStatics, 'goal_post', pl.rightPost);
  addStaticSprite(scene, goalStatics, 'goal_crossbar', pl.crossbar);
  addStaticSprite(scene, goalStatics, 'goal_back_net', pl.backNet);

  return {
    oppositionMouthZone: addMouthZone(scene, opp.mouthZone),
    playerMouthZone: addMouthZone(scene, pl.mouthZone),
  };
}

export function createRink(scene: Phaser.Scene): RinkHandles {
  scene.cameras.main.setBackgroundColor(ICE_BG);

  const boardStatics = createBoardStatics(scene);
  const goalStatics = scene.physics.add.staticGroup();
  const { oppositionMouthZone, playerMouthZone } = createGoalAssembly(scene, goalStatics);

  drawRinkMarkings(scene);

  return {
    boardStatics,
    goalStatics,
    oppositionMouthZone,
    playerMouthZone,
  };
}
