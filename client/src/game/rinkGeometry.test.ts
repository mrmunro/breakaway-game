import { describe, it, expect } from 'vitest';
import { defaultRink } from './rinkModel';
import {
  CORNER_ARC_CENTRES,
  CROSSBAR_SPAN,
  getCornerObstaclePositions,
  getOppositionGoalGeometry,
  getPlayerGoalGeometry,
  getPlayingInnerEdges,
  getStraightBoardRects,
} from './rinkGeometry';
import {
  BOARD_THICKNESS,
  CENTRE_X,
  CORNER_BL_X,
  CORNER_BL_Y,
  CORNER_BR_X,
  CORNER_BR_Y,
  CORNER_OBSTACLE_RADIUS,
  CORNER_PEG_ARC_RADIUS,
  CORNER_PEGS_PER_QUARTER,
  CORNER_TL_X,
  CORNER_TL_Y,
  CORNER_TR_X,
  CORNER_TR_Y,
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
  POST_LEFT_CX,
  POST_RIGHT_CX,
  STRAIGHT_BOARD_COLLISION_INSET_PX,
  CANVAS_HEIGHT,
  WALL_BOTTOM_INNER_Y,
  WALL_LEFT_INNER_X,
  WALL_RIGHT_INNER_X,
  WALL_TOP_INNER_Y,
} from '../constants';

/**
 * docs/rink.md — Goal Structure + Goal Bodies tables (authoritative).
 */
describe('rinkGeometry', () => {
  it('crossbar span equals mouth width plus two post widths', () => {
    expect(CROSSBAR_SPAN).toBe(GOAL_MOUTH_WIDTH + 2 * GOAL_POST_WIDTH);
  });

  it('post anchor X matches centre + mouth width (derived from CENTRE_X)', () => {
    expect(POST_LEFT_CX).toBe(CENTRE_X - GOAL_MOUTH_WIDTH / 2 - GOAL_POST_WIDTH);
    expect(POST_RIGHT_CX).toBe(CENTRE_X + GOAL_MOUTH_WIDTH / 2 + GOAL_POST_WIDTH);
  });

  it('playing inner edges match board thickness', () => {
    const { left, right } = getPlayingInnerEdges();
    expect(left).toBe(WALL_LEFT_INNER_X);
    expect(right).toBe(WALL_RIGHT_INNER_X);
    expect(right - left).toBe(448);
  });

  describe('opposition goal', () => {
    it('matches rink.md body table (sizes and centres)', () => {
      const g = getOppositionGoalGeometry();
      const postCy = (OPP_GOAL_BACK_Y + OPP_GOAL_MOUTH_Y) / 2;
      expect(g.leftPost).toEqual({
        cx: POST_LEFT_CX,
        cy: postCy,
        w: GOAL_POST_WIDTH,
        h: GOAL_DEPTH,
      });
      expect(g.rightPost).toEqual({
        cx: POST_RIGHT_CX,
        cy: postCy,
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
        cx: POST_LEFT_CX,
        cy: postCy,
        w: GOAL_POST_WIDTH,
        h: GOAL_DEPTH,
      });
      expect(g.rightPost).toEqual({
        cx: POST_RIGHT_CX,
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

  describe('curved rink — corner arcs & boards (docs/rink.md)', () => {
    it('arc centres match CONSTANTS.md', () => {
      expect(CORNER_ARC_CENTRES).toEqual([
        { x: CORNER_TL_X, y: CORNER_TL_Y },
        { x: CORNER_TR_X, y: CORNER_TR_Y },
        { x: CORNER_BL_X, y: CORNER_BL_Y },
        { x: CORNER_BR_X, y: CORNER_BR_Y },
      ]);
    });

    it('corner obstacle positions lie on peg arc (4 × CORNER_PEGS_PER_QUARTER)', () => {
      const positions = getCornerObstaclePositions();
      expect(positions).toHaveLength(4 * CORNER_PEGS_PER_QUARTER);
      const eps = 0.5;
      for (let c = 0; c < 4; c++) {
        const centre = CORNER_ARC_CENTRES[c];
        for (let s = 0; s < CORNER_PEGS_PER_QUARTER; s++) {
          const p = positions[c * CORNER_PEGS_PER_QUARTER + s];
          const d = Math.hypot(p.x - centre.x, p.y - centre.y);
          expect(Math.abs(d - CORNER_PEG_ARC_RADIUS)).toBeLessThan(eps);
        }
      }
    });

    it('adjacent peg chords allow touching circles (no gap between peg radii)', () => {
      const positions = getCornerObstaclePositions();
      const maxChord = 2 * CORNER_OBSTACLE_RADIUS;
      for (let c = 0; c < 4; c++) {
        const base = c * CORNER_PEGS_PER_QUARTER;
        for (let s = 0; s < CORNER_PEGS_PER_QUARTER - 1; s++) {
          const a = positions[base + s]!;
          const b = positions[base + s + 1]!;
          const chord = Math.hypot(b.x - a.x, b.y - a.y);
          expect(chord).toBeLessThanOrEqual(maxChord + 0.01);
        }
      }
    });

    it('straight board rects align inner faces with documented wall extents', () => {
      const [top, bottom, left, right] = getStraightBoardRects();
      const t = BOARD_THICKNESS;
      const inset = STRAIGHT_BOARD_COLLISION_INSET_PX;
      const topInnerY = WALL_TOP_INNER_Y - inset;
      const bottomInnerY = WALL_BOTTOM_INNER_Y + inset;

      expect(top.cy + top.h / 2).toBe(topInnerY);
      expect(top.w).toBe(248);

      expect(bottom.cy - bottom.h / 2).toBe(bottomInnerY);
      expect(bottom.w).toBe(248);

      expect(left.cx + left.w / 2).toBe(WALL_LEFT_INNER_X);
      expect(left.h).toBe(622);

      expect(right.cx - right.w / 2).toBe(WALL_RIGHT_INNER_X);
      expect(right.h).toBe(622);

      expect(top.h).toBe(topInnerY);
      expect(bottom.h).toBe(CANVAS_HEIGHT - bottomInnerY);
      expect(left.w).toBe(t);
      expect(right.w).toBe(t);
    });

    it('derives identical rects from defaultRink as from the no-arg default', () => {
      expect(getStraightBoardRects(defaultRink)).toEqual(getStraightBoardRects());
    });

    it('reshaping the model bounds widens the top/bottom bands and moves the side walls', () => {
      const wider = { ...defaultRink, bounds: { ...defaultRink.bounds, right: defaultRink.bounds.right + 100 } };
      const [top0, , , right0] = getStraightBoardRects(defaultRink);
      const [top1, , , right1] = getStraightBoardRects(wider);
      // Top span grows by the same 100px the right edge moved.
      expect(top1.w).toBeCloseTo(top0.w + 100, 5);
      // Right wall inner face tracks the new bound.
      expect(right1.cx - right1.w / 2).toBeCloseTo(wider.bounds.right, 5);
      expect(right1.cx).toBeGreaterThan(right0.cx);
    });

    it('thicker boards push the side-wall centres outward and grow their width', () => {
      const thick = { ...defaultRink, boardThickness: defaultRink.boardThickness + 10 };
      const [, , left0] = getStraightBoardRects(defaultRink);
      const [, , left1] = getStraightBoardRects(thick);
      expect(left1.w).toBe(defaultRink.boardThickness + 10);
      // Inner face stays on the bound; centre shifts further out by half the added thickness.
      expect(left1.cx + left1.w / 2).toBeCloseTo(defaultRink.bounds.left, 5);
      expect(left1.cx).toBeLessThan(left0.cx);
    });
  });

  describe('model-driven goals', () => {
    it('derives identical goals from defaultRink as from the no-arg default', () => {
      expect(getOppositionGoalGeometry(defaultRink)).toEqual(getOppositionGoalGeometry());
      expect(getPlayerGoalGeometry(defaultRink)).toEqual(getPlayerGoalGeometry());
    });

    it('opposition net tracks bounds.top; player net is unaffected', () => {
      const moved = { ...defaultRink, bounds: { ...defaultRink.bounds, top: defaultRink.bounds.top + 20 } };
      const o0 = getOppositionGoalGeometry(defaultRink);
      const o1 = getOppositionGoalGeometry(moved);
      expect(o1.mouthZone.cy - o0.mouthZone.cy).toBeCloseTo(20, 5);
      expect(o1.backNet.cy - o0.backNet.cy).toBeCloseTo(20, 5);
      expect(getPlayerGoalGeometry(moved)).toEqual(getPlayerGoalGeometry(defaultRink));
    });

    it('player net tracks bounds.bottom; opposition net is unaffected', () => {
      const moved = { ...defaultRink, bounds: { ...defaultRink.bounds, bottom: defaultRink.bounds.bottom - 30 } };
      const p0 = getPlayerGoalGeometry(defaultRink);
      const p1 = getPlayerGoalGeometry(moved);
      expect(p1.mouthZone.cy - p0.mouthZone.cy).toBeCloseTo(-30, 5);
      expect(getOppositionGoalGeometry(moved)).toEqual(getOppositionGoalGeometry(defaultRink));
    });

    it('keeps the net centred on the rink midpoint when the side walls move', () => {
      const moved = { ...defaultRink, bounds: { ...defaultRink.bounds, right: defaultRink.bounds.right + 80 } };
      const expectedCx = (moved.bounds.left + moved.bounds.right) / 2;
      expect(getOppositionGoalGeometry(moved).mouthZone.cx).toBeCloseTo(expectedCx, 5);
    });
  });
});
