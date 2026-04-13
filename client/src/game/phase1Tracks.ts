import * as Phaser from 'phaser';
import {
  FLIPPER_ANGLE_OFFSET,
  FLIPPER_SPEED,
  FLIPPER_TOUCH_SLACK_PX,
  FLIPPER_TWEEN_DURATION,
  DEPTH_PLAYFIELD_ENTITIES,
  OPP_BODY_SIZE,
  TRACK1_END_Y,
  TRACK1_START_Y,
  TRACK1_X,
  TRACK2_BASE_X,
  TRACK2_CTRL_X,
  TRACK2_CTRL_Y,
  TRACK2_CURVE_START_Y,
  TRACK2_END_X,
  TRACK2_END_Y,
  TRACK2_START_Y,
  TRACK_AI_LERP,
} from '../constants';

/** Circle radius for track teammate physics (matches ~OPP_BODY_SIZE). */
export const TRACK_TEAMMATE_BODY_RADIUS = OPP_BODY_SIZE / 2;

export interface TrackPathState {
  path: Phaser.Curves.Path;
  t: number;
  minT: number;
  maxT: number;
}

export interface TrackTeammateHandle {
  sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  track: TrackPathState;
}

export interface Phase1TracksHandles {
  teammates: TrackTeammateHandle[];
  paths: [Phaser.Curves.Path, Phaser.Curves.Path];
}

/** World-space Phase 1 paths (constants already include `RINK_OFFSET_X` on X). */
export function createPhase1TrackPaths(): [Phaser.Curves.Path, Phaser.Curves.Path] {
  const track1 = new Phaser.Curves.Path(TRACK1_X, TRACK1_START_Y);
  track1.lineTo(TRACK1_X, TRACK1_END_Y);

  const track2 = new Phaser.Curves.Path(TRACK2_BASE_X, TRACK2_START_Y);
  track2.lineTo(TRACK2_BASE_X, TRACK2_CURVE_START_Y);
  track2.quadraticBezierTo(TRACK2_END_X, TRACK2_END_Y, TRACK2_CTRL_X, TRACK2_CTRL_Y);

  return [track1, track2];
}

/** Track 1 is vertical: y decreases linearly with t. */
function yToTTrack1(puckY: number): number {
  const y0 = TRACK1_START_Y;
  const y1 = TRACK1_END_Y;
  if (puckY >= y0) return 0;
  if (puckY <= y1) return 1;
  return (y0 - puckY) / (y0 - y1);
}

/**
 * Track 2: binary search on t so path.getPoint(t).y ≈ puckY (y decreases with t).
 */
function yToTTrack2(path: Phaser.Curves.Path, puckY: number): number {
  const y0 = path.getPoint(0).y;
  const y1 = path.getPoint(1).y;
  if (puckY >= y0) return 0;
  if (puckY <= y1) return 1;

  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    const my = path.getPoint(mid).y;
    if (my > puckY) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function yToT(path: Phaser.Curves.Path, puckY: number, straightVertical: boolean): number {
  if (straightVertical) return yToTTrack1(puckY);
  return yToTTrack2(path, puckY);
}

function syncSpriteToTrack(handle: TrackTeammateHandle): void {
  const { path, t } = handle.track;
  const pos = path.getPoint(t);
  handle.sprite.setPosition(pos.x, pos.y);
  const tan = path.getTangent(t);
  handle.sprite.setRotation(Math.atan2(tan.y, tan.x) - Math.PI / 2);
}

export function updateTrackAi(handles: TrackTeammateHandle[], puckY: number): void {
  handles.forEach((h, i) => {
    const straight = i === 0;
    let targetT = yToT(h.track.path, puckY, straight);
    targetT = Phaser.Math.Clamp(targetT, h.track.minT, h.track.maxT);
    h.track.t = Phaser.Math.Linear(h.track.t, targetT, TRACK_AI_LERP);
    syncSpriteToTrack(h);
  });
}

export function createPhase1TrackTeammates(
  scene: Phaser.Scene,
  paths: [Phaser.Curves.Path, Phaser.Curves.Path],
): Phase1TracksHandles {
  const teammates: TrackTeammateHandle[] = [];
  const [pathA, pathB] = paths;

  for (const path of [pathA, pathB]) {
    const start = path.getPoint(0);
    const sprite = scene.physics.add.sprite(start.x, start.y, 'teammate');
    sprite.setDepth(DEPTH_PLAYFIELD_ENTITIES);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setCircle(TRACK_TEAMMATE_BODY_RADIUS);
    body.setImmovable(true);
    body.setAllowGravity(false);
    body.setDrag(0, 0);
    body.setVelocity(0, 0);

    const track: TrackPathState = {
      path,
      t: 0,
      minT: 0,
      maxT: 1,
    };
    const handle: TrackTeammateHandle = { sprite, track };
    syncSpriteToTrack(handle);
    teammates.push(handle);
  }

  return { teammates, paths };
}

function withinFlipperRange(
  px: number,
  py: number,
  puckR: number,
  tcx: number,
  tcy: number,
  trackR: number,
): boolean {
  const maxD = puckR + trackR + FLIPPER_TOUCH_SLACK_PX;
  const dx = px - tcx;
  const dy = py - tcy;
  return dx * dx + dy * dy <= maxD * maxD;
}

/**
 * Space (JustDown) + loose puck: impulse along track→puck; nearest teammate in range wins.
 */
export function tryP1Flipper(
  scene: Phaser.Scene,
  handles: TrackTeammateHandle[],
  puckBody: Phaser.Physics.Arcade.Body,
  puckCarried: boolean,
  flipperRisingEdge: boolean,
): void {
  if (!flipperRisingEdge || puckCarried) return;

  const px = puckBody.center.x;
  const py = puckBody.center.y;
  const puckR = puckBody.halfWidth;

  let best: TrackTeammateHandle | null = null;
  let bestDistSq = Infinity;

  for (const h of handles) {
    const tb = h.sprite.body as Phaser.Physics.Arcade.Body;
    const tr = tb.halfWidth;
    if (!withinFlipperRange(px, py, puckR, tb.center.x, tb.center.y, tr)) {
      continue;
    }
    const dx = px - tb.center.x;
    const dy = py - tb.center.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      best = h;
    }
  }

  if (!best) return;

  const tcx = (best.sprite.body as Phaser.Physics.Arcade.Body).center.x;
  const tcy = (best.sprite.body as Phaser.Physics.Arcade.Body).center.y;
  let dx = px - tcx;
  let dy = py - tcy;
  let len = Math.hypot(dx, dy);
  if (len < 1e-3) {
    const tan = best.track.path.getTangent(best.track.t);
    len = Math.hypot(tan.x, tan.y);
    if (len < 1e-6) return;
    dx = tan.x / len;
    dy = tan.y / len;
  } else {
    dx /= len;
    dy /= len;
  }

  puckBody.setVelocity(dx * FLIPPER_SPEED, dy * FLIPPER_SPEED);

  scene.tweens.add({
    targets: best.sprite,
    angle: best.sprite.angle + FLIPPER_ANGLE_OFFSET,
    duration: FLIPPER_TWEEN_DURATION,
    yoyo: true,
  });
}
