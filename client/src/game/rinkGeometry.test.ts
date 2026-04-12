import { describe, it, expect } from 'vitest';
import {
  CROSSBAR_SPAN,
  getOppositionGoalGeometry,
  getPlayerGoalGeometry,
  getPlayingInnerEdges,
  POST_LEFT_CX,
  POST_RIGHT_CX,
} from './rinkGeometry';
import {
  BOARD_THICKNESS,
  CANVAS_WIDTH,
  CENTRE_X,
  CREASE_RADIUS,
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

/**
 * docs/rink.md — Goal Structure + Goal Bodies tables (authoritative).
 */
describe('rinkGeometry', () => {
  it('crossbar span equals mouth width plus two post widths (116 px)', () => {
    expect(CROSSBAR_SPAN).toBe(GOAL_MOUTH_WIDTH + 2 * GOAL_POST_WIDTH);
    expect(CROSSBAR_SPAN).toBe(116);
  });

  it('post anchor X matches rink.md (inner channel)', () => {
    expect(POST_LEFT_CX).toBe(182);
    expect(POST_RIGHT_CX).toBe(298);
  });

  it('playing inner edges match board thickness', () => {
    const { left, right } = getPlayingInnerEdges();
    expect(left).toBe(BOARD_THICKNESS);
    expect(right).toBe(CANVAS_WIDTH - BOARD_THICKNESS);
    expect(right - left).toBe(448);
  });

  describe('opposition goal', () => {
    it('matches rink.md body table (sizes and centres)', () => {
      const g = getOppositionGoalGeometry();
      expect(g.leftPost).toEqual({
        cx: 182,
        cy: OPP_GOAL_MOUTH_Y + GOAL_DEPTH / 2,
        w: GOAL_POST_WIDTH,
        h: GOAL_DEPTH,
      });
      expect(g.rightPost).toEqual({
        cx: 298,
        cy: OPP_GOAL_MOUTH_Y + GOAL_DEPTH / 2,
        w: GOAL_POST_WIDTH,
        h: GOAL_DEPTH,
      });
      expect(g.crossbar).toEqual({
        cx: CENTRE_X,
        cy: OPP_GOAL_BACK_Y,
        w: CROSSBAR_SPAN,
        h: GOAL_CROSSBAR_HEIGHT,
      });
      expect(g.backNet).toEqual({
        cx: CENTRE_X,
        cy: OPP_GOAL_BACK_Y,
        w: GOAL_MOUTH_WIDTH,
        h: GOAL_BACK_NET_HEIGHT,
      });
      expect(g.mouthZone).toEqual({
        cx: CENTRE_X,
        cy: OPP_GOAL_MOUTH_Y,
        w: GOAL_MOUTH_WIDTH,
        h: GOAL_MOUTH_ZONE_HEIGHT,
      });
    });
  });

  describe('player goal', () => {
    it('matches rink.md mirror (posts between back and mouth)', () => {
      const g = getPlayerGoalGeometry();
      const postCy = (PLAYER_GOAL_BACK_Y + PLAYER_GOAL_MOUTH_Y) / 2;
      expect(g.leftPost).toEqual({
        cx: 182,
        cy: postCy,
        w: GOAL_POST_WIDTH,
        h: GOAL_DEPTH,
      });
      expect(g.rightPost).toEqual({
        cx: 298,
        cy: postCy,
        w: GOAL_POST_WIDTH,
        h: GOAL_DEPTH,
      });
      expect(g.crossbar).toEqual({
        cx: CENTRE_X,
        cy: PLAYER_GOAL_BACK_Y,
        w: CROSSBAR_SPAN,
        h: GOAL_CROSSBAR_HEIGHT,
      });
      expect(g.backNet).toEqual({
        cx: CENTRE_X,
        cy: PLAYER_GOAL_BACK_Y,
        w: GOAL_MOUTH_WIDTH,
        h: GOAL_BACK_NET_HEIGHT,
      });
      expect(g.mouthZone).toEqual({
        cx: CENTRE_X,
        cy: PLAYER_GOAL_MOUTH_Y,
        w: GOAL_MOUTH_WIDTH,
        h: GOAL_MOUTH_ZONE_HEIGHT,
      });
    });
  });

  it('crease radius is documented 54 px', () => {
    expect(CREASE_RADIUS).toBe(54);
  });
});
