import * as Phaser from 'phaser';
import {
  BOARD_THICKNESS,
  DEPTH_RINK_ART,
  CORNER_OBSTACLE_RADIUS,
  USE_ANALYTIC_CORNERS,
  CORNER_RADIUS,
  CENTRE_ICE_Y,
  CENTRE_X,
  CREASE_RADIUS,
  OPP_BLUE_LINE_Y,
  OPP_GOAL_MOUTH_Y,
  PLAYER_BLUE_LINE_Y,
  PLAYER_GOAL_MOUTH_Y,
  RINK_ART_SIZE,
  RINK_OFFSET_X,
} from '../constants';
import { FULL_RINK_TEXTURE_KEY } from './rinkBackgroundAsset';
import type { AxisRect } from './rinkGeometry';
import {
  DATA_GOAL_END,
  DATA_GOAL_PIECE_KIND,
  type GoalEndId,
  type GoalPieceKind,
} from './phase1Checking';
import {
  CORNER_ARC_CENTRES,
  CORNER_START_ANGLES,
  getCornerObstaclePositions,
  getOppositionGoalGeometry,
  getPlayerGoalGeometry,
  getPlayingInnerEdges,
  getStraightBoardRects,
} from './rinkGeometry';
import { getActiveRink } from './activeRink';
import type { RinkModel } from './rinkModel';

export type RinkHandles = {
  boardStatics: Phaser.Physics.Arcade.StaticGroup;
  /** The four straight board collider rects (top, bottom, left, right) for live editing. */
  straightBoards: Phaser.GameObjects.Rectangle[];
  goalStatics: Phaser.Physics.Arcade.StaticGroup;
  /** Goal piece colliders (opp leftPost,rightPost,crossbar,backNet then player) for live editing. */
  goalSprites: Phaser.GameObjects.Sprite[];
  oppositionMouthZone: Phaser.GameObjects.Zone;
  playerMouthZone: Phaser.GameObjects.Zone;
};

/** Letterbox behind scaled canvas when `full_rink_bg` does not cover (rare). */
const ICE_BG = 0x0a0a0a;

function addStaticSprite(
  scene: Phaser.Scene,
  group: Phaser.Physics.Arcade.StaticGroup,
  textureKey: string,
  r: AxisRect,
  goalTag?: { kind: GoalPieceKind; end: GoalEndId },
): Phaser.GameObjects.Sprite {
  const s = scene.add.sprite(r.cx, r.cy, textureKey);
  s.setOrigin(0.5);
  s.setDisplaySize(r.w, r.h);
  scene.physics.add.existing(s, true);
  (s.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
  if (goalTag) {
    s.setData(DATA_GOAL_PIECE_KIND, goalTag.kind);
    s.setData(DATA_GOAL_END, goalTag.end);
  }
  group.add(s);
  return s;
}

function addMouthZone(scene: Phaser.Scene, r: AxisRect): Phaser.GameObjects.Zone {
  const z = scene.add.zone(r.cx, r.cy, r.w, r.h);
  scene.physics.world.enable(z, Phaser.Physics.Arcade.STATIC_BODY);
  return z;
}

function createCornerObstacles(scene: Phaser.Scene, group: Phaser.Physics.Arcade.StaticGroup): void {
  if (USE_ANALYTIC_CORNERS) return; // corners handled analytically in GameScene.update()
  for (const p of getCornerObstaclePositions()) {
    const peg = scene.physics.add.staticImage(p.x, p.y, 'corner_peg');
    peg.setOrigin(0.5);
    peg.setDisplaySize(16, 16);
    peg.setAlpha(0);
    peg.setCircle(CORNER_OBSTACLE_RADIUS);
    peg.refreshBody();
    group.add(peg);
  }
}

export function createBoardStatics(scene: Phaser.Scene): {
  group: Phaser.Physics.Arcade.StaticGroup;
  rects: Phaser.GameObjects.Rectangle[];
} {
  const g = scene.physics.add.staticGroup();
  const rects: Phaser.GameObjects.Rectangle[] = [];
  for (const r of getStraightBoardRects(getActiveRink())) {
    const rect = scene.add.rectangle(r.cx, r.cy, r.w, r.h, 0xffffff);
    rect.setAlpha(0);
    scene.physics.add.existing(rect, true);
    g.add(rect);
    rects.push(rect);
  }
  createCornerObstacles(scene, g);
  return { group: g, rects };
}

/**
 * Reposition/resize the four straight board colliders to match a rink model (top, bottom, left,
 * right — same order as {@link getStraightBoardRects}). Lets the editor move the walls live; the
 * static bodies are re-synced from the game objects after the change.
 */
export function repositionStraightBoards(
  rects: Phaser.GameObjects.Rectangle[],
  model: RinkModel,
): void {
  const next = getStraightBoardRects(model);
  for (let i = 0; i < rects.length && i < next.length; i++) {
    const rect = rects[i]!;
    const r = next[i]!;
    rect.setPosition(r.cx, r.cy);
    rect.setSize(Math.max(1, r.w), Math.max(1, r.h));
    (rect.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
  }
}

/**
 * Filled quarter-annulus (board thickness) so corners read continuous with straight boards.
 * Inner radius = ice boundary; outer = inner + BOARD_THICKNESS (docs/rink.md).
 */
function drawRinkCorners(g: Phaser.GameObjects.Graphics): void {
  const outerR = CORNER_RADIUS + BOARD_THICKNESS;
  const innerR = CORNER_RADIUS;
  g.fillStyle(0xffffff, 1);
  for (let i = 0; i < 4; i++) {
    const centre = CORNER_ARC_CENTRES[i]!;
    const startAngle = CORNER_START_ANGLES[i]!;
    const endAngle = startAngle + Math.PI / 2;
    g.beginPath();
    g.arc(centre.x, centre.y, outerR, startAngle, endAngle, false);
    g.arc(centre.x, centre.y, innerR, endAngle, startAngle, true);
    g.closePath();
    g.fillPath();
  }
}

/**
 * Draws the U-shaped frame (posts + back crossbar line) without stroking the mouth edge toward
 * the ice — mouth stays visually open (Task B / docs/rink.md top-down semantics).
 */
function drawOpenGoalFrameTopDown(
  g: Phaser.GameObjects.Graphics,
  mouthY: number,
  backY: number,
  crossbar: { cx: number; w: number },
): void {
  const half = crossbar.w / 2;
  const xL = crossbar.cx - half;
  const xR = crossbar.cx + half;
  const yTop = Math.min(mouthY, backY);
  const yBot = Math.max(mouthY, backY);
  g.lineBetween(xL, yTop, xL, yBot);
  g.lineBetween(xR, yTop, xR, yBot);
  g.lineBetween(xL, backY, xR, backY);
}

/**
 * Blue lines, centre line, yellow goal frame (open mouth), crease arcs (rink.md).
 * When `skipBoardCornerFills` is true, the white quarter-annulus board corners are omitted so a
 * bitmap rink background is not covered (see docs/rink-art-assets.md).
 */
export function drawRinkMarkings(
  scene: Phaser.Scene,
  options?: { skipBoardCornerFills?: boolean },
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  if (!options?.skipBoardCornerFills) {
    drawRinkCorners(g);
  }

  const { left, right } = getPlayingInnerEdges();

  g.lineStyle(2, 0xffff00, 0.85);
  const opp = getOppositionGoalGeometry();
  const pl = getPlayerGoalGeometry();
  drawOpenGoalFrameTopDown(g, OPP_GOAL_MOUTH_Y, opp.crossbar.cy, opp.crossbar);
  drawOpenGoalFrameTopDown(g, PLAYER_GOAL_MOUTH_Y, pl.crossbar.cy, pl.crossbar);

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

/**
 * Rink-only background (Option A, docs/rink-art-assets.md): 480×854 logical px, centred in the
 * wider world at `RINK_OFFSET_X`. Source art is landscape; rotate 90° then scale so the axis-aligned
 * footprint matches portrait `RINK_ART_SIZE` (swap w/h before rotation so the rotated AABB is w×h).
 *
 * Call once from GameScene after the rest of the scene is set up so the texture is on the display list
 * above physics/collider visuals (depth 0) and below player/puck (`DEPTH_PLAYFIELD_ENTITIES`).
 */
export function addFullRinkBackdrop(scene: Phaser.Scene): void {
  const cx = RINK_OFFSET_X + RINK_ART_SIZE.w / 2;
  const cy = RINK_ART_SIZE.h / 2;
  const bg = scene.add.image(cx, cy, FULL_RINK_TEXTURE_KEY);
  bg.setOrigin(0.5, 0.5);
  bg.setDisplaySize(RINK_ART_SIZE.h, RINK_ART_SIZE.w);
  bg.setAngle(90);
  bg.setDepth(DEPTH_RINK_ART);
  bg.setScrollFactor(1, 1);
}

export function createGoalAssembly(
  scene: Phaser.Scene,
  goalStatics: Phaser.Physics.Arcade.StaticGroup,
): {
  oppositionMouthZone: Phaser.GameObjects.Zone;
  playerMouthZone: Phaser.GameObjects.Zone;
  goalSprites: Phaser.GameObjects.Sprite[];
} {
  const opp = getOppositionGoalGeometry();
  const pl = getPlayerGoalGeometry();

  // Order matches getO/getP goal geometry: leftPost, rightPost, crossbar, backNet (opp then player).
  const goalSprites = [
    addStaticSprite(scene, goalStatics, 'goal_post', opp.leftPost, { kind: 'left_post', end: 'opp' }),
    addStaticSprite(scene, goalStatics, 'goal_post', opp.rightPost, { kind: 'right_post', end: 'opp' }),
    addStaticSprite(scene, goalStatics, 'goal_crossbar', opp.crossbar, { kind: 'crossbar', end: 'opp' }),
    addStaticSprite(scene, goalStatics, 'goal_back_net', opp.backNet, { kind: 'back_net', end: 'opp' }),
    addStaticSprite(scene, goalStatics, 'goal_post', pl.leftPost, { kind: 'left_post', end: 'player' }),
    addStaticSprite(scene, goalStatics, 'goal_post', pl.rightPost, { kind: 'right_post', end: 'player' }),
    addStaticSprite(scene, goalStatics, 'goal_crossbar', pl.crossbar, { kind: 'crossbar', end: 'player' }),
    addStaticSprite(scene, goalStatics, 'goal_back_net', pl.backNet, { kind: 'back_net', end: 'player' }),
  ];

  return {
    oppositionMouthZone: addMouthZone(scene, opp.mouthZone),
    playerMouthZone: addMouthZone(scene, pl.mouthZone),
    goalSprites,
  };
}

function syncStaticRect(
  obj: Phaser.GameObjects.Sprite | Phaser.GameObjects.Zone,
  r: AxisRect,
): void {
  obj.setPosition(r.cx, r.cy);
  obj.setDisplaySize(Math.max(1, r.w), Math.max(1, r.h));
  (obj.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
}

/**
 * Reposition the goal colliders + mouth zones to match a rink model, so the nets travel with the
 * end walls under live editing. Sprite order must match {@link createGoalAssembly}.
 */
export function repositionGoals(handles: RinkHandles, model: RinkModel): void {
  const opp = getOppositionGoalGeometry(model);
  const pl = getPlayerGoalGeometry(model);
  const rects = [
    opp.leftPost,
    opp.rightPost,
    opp.crossbar,
    opp.backNet,
    pl.leftPost,
    pl.rightPost,
    pl.crossbar,
    pl.backNet,
  ];
  for (let i = 0; i < handles.goalSprites.length && i < rects.length; i++) {
    syncStaticRect(handles.goalSprites[i]!, rects[i]!);
  }
  syncStaticRect(handles.oppositionMouthZone, opp.mouthZone);
  syncStaticRect(handles.playerMouthZone, pl.mouthZone);
}

export function createRink(scene: Phaser.Scene): RinkHandles {
  scene.cameras.main.setBackgroundColor(ICE_BG);

  const hasRinkBg = scene.textures.exists(FULL_RINK_TEXTURE_KEY);

  const { group: boardStatics, rects: straightBoards } = createBoardStatics(scene);
  const goalStatics = scene.physics.add.staticGroup();
  const { oppositionMouthZone, playerMouthZone, goalSprites } = createGoalAssembly(scene, goalStatics);

  if (!hasRinkBg) {
    drawRinkMarkings(scene);
  } else {
    for (const obj of goalStatics.getChildren()) {
      if (obj instanceof Phaser.GameObjects.Sprite) {
        obj.setAlpha(0);
      }
    }
  }

  return {
    boardStatics,
    straightBoards,
    goalStatics,
    goalSprites,
    oppositionMouthZone,
    playerMouthZone,
  };
}
