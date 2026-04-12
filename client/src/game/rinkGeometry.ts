/**
 * Pure goal / playing-area geometry from docs/rink.md (tables are authoritative).
 * Used by createRink and unit-tested without Phaser.
 */
import {
  BOARD_THICKNESS,
  CANVAS_WIDTH,
  CENTRE_X,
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
} from '../constants';

/** Centre-positioned rectangle in logical pixels. */
export type AxisRect = { cx: number; cy: number; w: number; h: number };

export const POST_LEFT_CX = 182;
export const POST_RIGHT_CX = 298;

/** Crossbar spans outer post faces: 100 + 8 + 8 (rink.md). */
export const CROSSBAR_SPAN = GOAL_MOUTH_WIDTH + 2 * GOAL_POST_WIDTH;

export function getPlayingInnerEdges(): { left: number; right: number } {
  return {
    left: BOARD_THICKNESS,
    right: CANVAS_WIDTH - BOARD_THICKNESS,
  };
}

export function getOppositionGoalGeometry(): {
  leftPost: AxisRect;
  rightPost: AxisRect;
  crossbar: AxisRect;
  backNet: AxisRect;
  mouthZone: AxisRect;
} {
  const postCy = OPP_GOAL_MOUTH_Y + GOAL_DEPTH / 2;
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
