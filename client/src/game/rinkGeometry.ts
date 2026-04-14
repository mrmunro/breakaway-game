/**
 * Pure goal / playing-area geometry from docs/rink.md (tables are authoritative).
 * Used by createRink and unit-tested without Phaser.
 */
import {
  BOARD_THICKNESS,
  CANVAS_HEIGHT,
  CENTRE_X,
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
  OPP_GOAL_BACK_Y,
  OPP_GOAL_MOUTH_Y,
  PLAYER_GOAL_BACK_Y,
  PLAYER_GOAL_MOUTH_Y,
  POST_LEFT_CX,
  POST_RIGHT_CX,
  RINK_OFFSET_X,
  STRAIGHT_BOARD_COLLISION_INSET_PX,
  WALL_BOTTOM_END_X,
  WALL_BOTTOM_INNER_Y,
  WALL_BOTTOM_START_X,
  WALL_LEFT_INNER_X,
  WALL_RIGHT_INNER_X,
  WALL_SIDE_END_Y,
  WALL_SIDE_START_Y,
  WALL_TOP_END_X,
  WALL_TOP_INNER_Y,
  WALL_TOP_START_X,
} from '../constants';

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
 * Order: top, bottom, left, right.
 */
export function getStraightBoardRects(): [AxisRect, AxisRect, AxisRect, AxisRect] {
  const t = BOARD_THICKNESS;
  const topW = WALL_TOP_END_X - WALL_TOP_START_X;
  const bottomW = WALL_BOTTOM_END_X - WALL_BOTTOM_START_X;
  const sideH = WALL_SIDE_END_Y - WALL_SIDE_START_Y;

  const inset = STRAIGHT_BOARD_COLLISION_INSET_PX;
  const topInnerY = WALL_TOP_INNER_Y - inset;
  const bottomInnerY = WALL_BOTTOM_INNER_Y + inset;

  const top: AxisRect = {
    cx: (WALL_TOP_START_X + WALL_TOP_END_X) / 2,
    cy: topInnerY / 2,
    w: topW,
    h: topInnerY,
  };
  const bottom: AxisRect = {
    cx: (WALL_BOTTOM_START_X + WALL_BOTTOM_END_X) / 2,
    cy: (bottomInnerY + CANVAS_HEIGHT) / 2,
    w: bottomW,
    h: CANVAS_HEIGHT - bottomInnerY,
  };
  const left: AxisRect = {
    cx: RINK_OFFSET_X + t / 2,
    cy: (WALL_SIDE_START_Y + WALL_SIDE_END_Y) / 2,
    w: t,
    h: sideH,
  };
  const right: AxisRect = {
    cx: WALL_RIGHT_INNER_X + t / 2,
    cy: (WALL_SIDE_START_Y + WALL_SIDE_END_Y) / 2,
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

/**
 * Top-down 2D goal: no vertical “height” axis. The mouth is the open face toward the ice;
 * posts bound the opening laterally; the crossbar and back net sit at **back** Y only so they
 * never block entry through the mouth strip (see docs/rink.md — Top-down interpretation).
 */
export function getOppositionGoalGeometry(): {
  leftPost: AxisRect;
  rightPost: AxisRect;
  crossbar: AxisRect;
  backNet: AxisRect;
  mouthZone: AxisRect;
} {
  const postCy = (OPP_GOAL_BACK_Y + OPP_GOAL_MOUTH_Y) / 2;
  return {
    leftPost: { cx: POST_LEFT_CX, cy: postCy, w: GOAL_POST_WIDTH, h: GOAL_DEPTH },
    rightPost: { cx: POST_RIGHT_CX, cy: postCy, w: GOAL_POST_WIDTH, h: GOAL_DEPTH },
    crossbar: { cx: CENTRE_X, cy: OPP_GOAL_BACK_Y, w: CROSSBAR_SPAN, h: GOAL_CROSSBAR_HEIGHT },
    backNet: { cx: CENTRE_X, cy: OPP_GOAL_BACK_Y, w: GOAL_MOUTH_WIDTH, h: GOAL_BACK_NET_HEIGHT },
    mouthZone: {
      cx: CENTRE_X,
      cy: OPP_GOAL_MOUTH_Y,
      w: GOAL_MOUTH_WIDTH,
      h: GOAL_MOUTH_ZONE_HEIGHT,
    },
  };
}

/** Mirror of {@link getOppositionGoalGeometry} — mouth opens toward smaller Y (toward centre ice). */
export function getPlayerGoalGeometry(): {
  leftPost: AxisRect;
  rightPost: AxisRect;
  crossbar: AxisRect;
  backNet: AxisRect;
  mouthZone: AxisRect;
} {
  const postCy = (PLAYER_GOAL_BACK_Y + PLAYER_GOAL_MOUTH_Y) / 2;
  return {
    leftPost: { cx: POST_LEFT_CX, cy: postCy, w: GOAL_POST_WIDTH, h: GOAL_DEPTH },
    rightPost: { cx: POST_RIGHT_CX, cy: postCy, w: GOAL_POST_WIDTH, h: GOAL_DEPTH },
    crossbar: { cx: CENTRE_X, cy: PLAYER_GOAL_BACK_Y, w: CROSSBAR_SPAN, h: GOAL_CROSSBAR_HEIGHT },
    backNet: { cx: CENTRE_X, cy: PLAYER_GOAL_BACK_Y, w: GOAL_MOUTH_WIDTH, h: GOAL_BACK_NET_HEIGHT },
    mouthZone: {
      cx: CENTRE_X,
      cy: PLAYER_GOAL_MOUTH_Y,
      w: GOAL_MOUTH_WIDTH,
      h: GOAL_MOUTH_ZONE_HEIGHT,
    },
  };
}
