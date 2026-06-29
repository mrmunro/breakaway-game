/**
 * Pure goal / playing-area geometry from docs/rink.md (tables are authoritative).
 * Used by createRink and unit-tested without Phaser.
 */
import {
  BEHIND_NET_DEPTH_PX,
  CANVAS_HEIGHT,
  CORNER_BL_X,
  CORNER_BL_Y,
  CORNER_BR_X,
  CORNER_BR_Y,
  CORNER_PEG_ARC_RADIUS,
  CORNER_PEGS_PER_QUARTER,
  CORNER_TL_X,
  CORNER_TL_Y,
  CORNER_TR_X,
  CORNER_TR_Y,
  GOAL_BACK_NET_HEIGHT,
  GOAL_CROSSBAR_HEIGHT,
  GOAL_DEPTH,
  GOAL_MOUTH_WIDTH,
  GOAL_MOUTH_ZONE_HEIGHT,
  GOAL_POST_WIDTH,
  STRAIGHT_BOARD_COLLISION_INSET_PX,
  WALL_LEFT_INNER_X,
  WALL_RIGHT_INNER_X,
} from '../constants';
import { defaultRink, type RinkModel } from './rinkModel';

/** Centre-positioned rectangle in logical pixels. */
export type AxisRect = { cx: number; cy: number; w: number; h: number };

export type Vec2 = { x: number; y: number };

/** Arc centres: top-left, top-right, bottom-left, bottom-right (docs/rink.md). */
export const CORNER_ARC_CENTRES: readonly [Vec2, Vec2, Vec2, Vec2] = [
  { x: CORNER_TL_X, y: CORNER_TL_Y },
  { x: CORNER_TR_X, y: CORNER_TR_Y },
  { x: CORNER_BL_X, y: CORNER_BL_Y },
  { x: CORNER_BR_X, y: CORNER_BR_Y },
];

/**
 * Starting angles (radians) for each corner's quarter-arc, matching rink.md snippet.
 * Order matches CORNER_ARC_CENTRES.
 */
export const CORNER_START_ANGLES: readonly [number, number, number, number] = [
  Math.PI,
  1.5 * Math.PI,
  0.5 * Math.PI,
  0,
];

/**
 * Obstacle positions on the inner arc surface — evenly spaced per quarter, including endpoints.
 */
export function getCornerObstaclePositions(): Vec2[] {
  const out: Vec2[] = [];
  const n = CORNER_PEGS_PER_QUARTER;
  const span = Math.PI / 2;
  const denom = Math.max(1, n - 1);
  for (let i = 0; i < 4; i++) {
    const centre = CORNER_ARC_CENTRES[i]!;
    const startAngle = CORNER_START_ANGLES[i]!;
    for (let k = 0; k < n; k++) {
      const angle = startAngle + (k / denom) * span;
      out.push({
        x: centre.x + CORNER_PEG_ARC_RADIUS * Math.cos(angle),
        y: centre.y + CORNER_PEG_ARC_RADIUS * Math.sin(angle),
      });
    }
  }
  return out;
}

/**
 * Four straight board bands (outer shell) between corner arcs — axis-aligned for Arcade Physics.
 * Order: top, bottom, left, right. Derived from a rink model so the editor reshapes the walls by
 * editing `bounds` / `boardThickness` / `cornerRadius`; defaults to the production rink.
 */
export function getStraightBoardRects(
  model: RinkModel = defaultRink,
): [AxisRect, AxisRect, AxisRect, AxisRect] {
  const { left: innerLeft, right: innerRight, top: innerTop, bottom: innerBottom } = model.bounds;
  const t = model.boardThickness;
  const r = model.cornerRadius;
  const inset = STRAIGHT_BOARD_COLLISION_INSET_PX;

  // Straight spans begin where the corner arcs end.
  const startX = innerLeft + r;
  const endX = innerRight - r;
  const sideStartY = innerTop + r;
  const sideEndY = innerBottom - r;
  const spanW = endX - startX;
  const sideH = sideEndY - sideStartY;

  // Collision faces sit `inset` px inside the visual inner wall.
  const topInnerY = innerTop - inset;
  const bottomInnerY = innerBottom + inset;

  const top: AxisRect = {
    cx: (startX + endX) / 2,
    cy: topInnerY / 2,
    w: spanW,
    h: topInnerY,
  };
  const bottom: AxisRect = {
    cx: (startX + endX) / 2,
    cy: (bottomInnerY + CANVAS_HEIGHT) / 2,
    w: spanW,
    h: CANVAS_HEIGHT - bottomInnerY,
  };
  const left: AxisRect = {
    cx: innerLeft - t / 2,
    cy: (sideStartY + sideEndY) / 2,
    w: t,
    h: sideH,
  };
  const right: AxisRect = {
    cx: innerRight + t / 2,
    cy: (sideStartY + sideEndY) / 2,
    w: t,
    h: sideH,
  };

  return [top, bottom, left, right];
}

/** Crossbar spans outer post faces: `GOAL_MOUTH_WIDTH` + 2×`GOAL_POST_WIDTH` (rink.md). */
export const CROSSBAR_SPAN = GOAL_MOUTH_WIDTH + 2 * GOAL_POST_WIDTH;

export function getPlayingInnerEdges(): { left: number; right: number } {
  return {
    left: WALL_LEFT_INNER_X,
    right: WALL_RIGHT_INNER_X,
  };
}

/** Top-down 2D goal pieces (all axis-aligned rects). */
export interface GoalGeometry {
  leftPost: AxisRect;
  rightPost: AxisRect;
  crossbar: AxisRect;
  backNet: AxisRect;
  mouthZone: AxisRect;
}

/**
 * Build one goal's pieces from its mouth/back Y and the rink model. Posts/crossbar/net/mouth all
 * centre on the rink's horizontal midpoint so the net stays centred if the side walls move.
 */
function buildGoalGeometry(model: RinkModel, mouthY: number, backY: number): GoalGeometry {
  const goalCx = (model.bounds.left + model.bounds.right) / 2;
  const leftPostCx = goalCx - GOAL_MOUTH_WIDTH / 2 - GOAL_POST_WIDTH;
  const rightPostCx = goalCx + GOAL_MOUTH_WIDTH / 2 + GOAL_POST_WIDTH;
  const postCy = (backY + mouthY) / 2;
  return {
    leftPost: { cx: leftPostCx, cy: postCy, w: GOAL_POST_WIDTH, h: GOAL_DEPTH },
    rightPost: { cx: rightPostCx, cy: postCy, w: GOAL_POST_WIDTH, h: GOAL_DEPTH },
    crossbar: { cx: goalCx, cy: backY, w: CROSSBAR_SPAN, h: GOAL_CROSSBAR_HEIGHT },
    backNet: { cx: goalCx, cy: backY, w: GOAL_MOUTH_WIDTH, h: GOAL_BACK_NET_HEIGHT },
    mouthZone: { cx: goalCx, cy: mouthY, w: GOAL_MOUTH_WIDTH, h: GOAL_MOUTH_ZONE_HEIGHT },
  };
}

/**
 * Top-down 2D goal: no vertical “height” axis. The mouth is the open face toward the ice;
 * posts bound the opening laterally; the crossbar and back net sit at **back** Y only so they
 * never block entry through the mouth strip (see docs/rink.md — Top-down interpretation).
 *
 * Anchored to the model's top end wall — the net sits `BEHIND_NET_DEPTH_PX` into the ice and
 * travels when `bounds.top` moves; defaults to the production rink.
 */
export function getOppositionGoalGeometry(model: RinkModel = defaultRink): GoalGeometry {
  const mouthY = model.bounds.top + BEHIND_NET_DEPTH_PX;
  const backY = mouthY - GOAL_DEPTH;
  return buildGoalGeometry(model, mouthY, backY);
}

/** Mirror of {@link getOppositionGoalGeometry} — mouth opens toward smaller Y (toward centre ice). */
export function getPlayerGoalGeometry(model: RinkModel = defaultRink): GoalGeometry {
  const mouthY = model.bounds.bottom - BEHIND_NET_DEPTH_PX;
  const backY = mouthY + GOAL_DEPTH;
  return buildGoalGeometry(model, mouthY, backY);
}
