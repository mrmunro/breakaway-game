import * as Phaser from 'phaser';
import {
  DEPTH_HOCKEY_STICK,
  FLIPPER_ANGLE_OFFSET,
  FLIPPER_SPEED,
  FLIPPER_TOUCH_SLACK_PX,
  FLIPPER_TWEEN_DURATION,
  DEPTH_PLAYFIELD_ENTITIES,
  OPP_BODY_SIZE,
  STICK_DEBUG_LINE_COLOR,
  STICK_DEBUG_LINE_WIDTH,
  STICK_LENGTH_PX,
  STICK_VISUAL_FILL_ALPHA,
  STICK_WIDTH_PX,
  TRACK1_END_Y,
  TRACK1_START_Y,
  TRACK_AI_LERP,
} from '../constants';
import {
  computeStickAngleToward,
  computeStickBladeCentre,
  drawStickDebugLine,
  getStickSegment,
  pointSegmentDistanceSq,
} from './stickGeometry';
import { defaultTracks, type TrackDef } from './trackModel';

/** Circle radius for track teammate physics (matches ~OPP_BODY_SIZE). */
export const TRACK_TEAMMATE_BODY_RADIUS = OPP_BODY_SIZE / 2;

/** How AI maps puck position → path parameter `t`. */
export type TrackPathKind = 'puckYStraight' | 'puckYCurved' | 'puckX';

export interface TrackPathState {
  path: Phaser.Curves.Path;
  t: number;
  minT: number;
  maxT: number;
  kind: TrackPathKind;
}

export interface TrackTeammateHandle {
  sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  track: TrackPathState;
  stickRect: Phaser.GameObjects.Rectangle;
  stickDebugGfx: Phaser.GameObjects.Graphics;
  /** When set and playing, `syncTrackStick` updates stick position but not rotation (flipper tween owns angle). */
  flipperTween: Phaser.Tweens.Tween | null;
}

export interface Phase1TracksHandles {
  teammates: TrackTeammateHandle[];
  paths: readonly [Phaser.Curves.Path, Phaser.Curves.Path, Phaser.Curves.Path];
}

/**
 * Build a Phaser path from a serializable {@link TrackDef} — the runtime adapter for the track
 * model. Segment kinds map 1:1 onto Phaser's path API, so a TrackDef produces the same curve the
 * old hardcoded construction did.
 */
export function pathFromTrackDef(def: TrackDef): Phaser.Curves.Path {
  const path = new Phaser.Curves.Path(def.start.x, def.start.y);
  for (const seg of def.segments) {
    if (seg.type === 'line') {
      path.lineTo(seg.to.x, seg.to.y);
    } else {
      path.quadraticBezierTo(seg.to.x, seg.to.y, seg.control.x, seg.control.y);
    }
  }
  return path;
}

/** World-space Phase 1 paths, derived from the track model (defaults to {@link defaultTracks}). */
export function createPhase1TrackPaths(
  tracks: readonly TrackDef[] = defaultTracks,
): readonly [Phaser.Curves.Path, Phaser.Curves.Path, Phaser.Curves.Path] {
  return [
    pathFromTrackDef(tracks[0]!),
    pathFromTrackDef(tracks[1]!),
    pathFromTrackDef(tracks[2]!),
  ];
}

/**
 * Rebuild the live paths from an edited track model and re-seat each skater on its new rail (used
 * by the track editor). The puck-follow `t` is kept and re-clamped; the next AI tick recomputes it.
 */
export function applyTracksToTeammates(
  handles: Phase1TracksHandles,
  tracks: readonly TrackDef[],
): void {
  const paths = createPhase1TrackPaths(tracks);
  handles.teammates.forEach((tm, i) => {
    const path = paths[i];
    if (!path) return;
    tm.track.path = path;
    tm.track.t = Phaser.Math.Clamp(tm.track.t, tm.track.minT, tm.track.maxT);
    syncSpriteToTrack(tm);
  });
  handles.paths = paths;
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

/** Horizontal track: `t` increases with X from path start to end. */
export function puckXToTHorizontal(path: Phaser.Curves.Path, puckX: number): number {
  const x0 = path.getPoint(0).x;
  const x1 = path.getPoint(1).x;
  if (Math.abs(x1 - x0) < 1e-6) return 0;
  if (puckX <= x0) return 0;
  if (puckX >= x1) return 1;
  return (puckX - x0) / (x1 - x0);
}

function syncSpriteToTrack(handle: TrackTeammateHandle): void {
  const { path, t } = handle.track;
  const pos = path.getPoint(t);
  handle.sprite.setPosition(pos.x, pos.y);
  const tan = path.getTangent(t);
  handle.sprite.setRotation(Math.atan2(tan.y, tan.x) - Math.PI / 2);
}

function syncTrackStick(
  handle: TrackTeammateHandle,
  puckCx: number,
  puckCy: number,
): void {
  const tb = handle.sprite.body as Phaser.Physics.Arcade.Body;
  const angle = computeStickAngleToward(tb.center.x, tb.center.y, puckCx, puckCy);
  const mid = computeStickBladeCentre(tb.center.x, tb.center.y, angle, TRACK_TEAMMATE_BODY_RADIUS);
  handle.stickRect.setPosition(mid.x, mid.y);
  const tw = handle.flipperTween;
  if (!tw || !tw.isPlaying()) {
    handle.stickRect.setRotation(angle);
  }
  const seg = getStickSegment(tb.center.x, tb.center.y, angle, TRACK_TEAMMATE_BODY_RADIUS);
  handle.stickDebugGfx.clear();
  drawStickDebugLine(handle.stickDebugGfx, seg, STICK_DEBUG_LINE_COLOR, STICK_DEBUG_LINE_WIDTH);
}

export function updateTrackAi(handles: TrackTeammateHandle[], puckCx: number, puckCy: number): void {
  handles.forEach((h) => {
    let targetT: number;
    switch (h.track.kind) {
      case 'puckYStraight':
        targetT = yToT(h.track.path, puckCy, true);
        break;
      case 'puckYCurved':
        targetT = yToT(h.track.path, puckCy, false);
        break;
      case 'puckX':
        targetT = puckXToTHorizontal(h.track.path, puckCx);
        break;
    }
    targetT = Phaser.Math.Clamp(targetT, h.track.minT, h.track.maxT);
    h.track.t = Phaser.Math.Linear(h.track.t, targetT, TRACK_AI_LERP);
    syncSpriteToTrack(h);
    syncTrackStick(h, puckCx, puckCy);
  });
}

const PHASE1_TRACK_SETUP: readonly {
  texture: 'teammate' | 'netminder';
  kind: TrackPathKind;
  initialT: number;
}[] = [
  { texture: 'teammate', kind: 'puckYStraight', initialT: 0 },
  { texture: 'teammate', kind: 'puckYCurved', initialT: 0 },
  { texture: 'netminder', kind: 'puckX', initialT: 0.5 },
];

export function createPhase1TrackTeammates(
  scene: Phaser.Scene,
  paths: readonly [Phaser.Curves.Path, Phaser.Curves.Path, Phaser.Curves.Path],
): Phase1TracksHandles {
  const teammates: TrackTeammateHandle[] = [];

  const configs: {
    path: Phaser.Curves.Path;
    texture: 'teammate' | 'netminder';
    kind: TrackPathKind;
    initialT: number;
  }[] = [
    { path: paths[0], ...PHASE1_TRACK_SETUP[0]! },
    { path: paths[1], ...PHASE1_TRACK_SETUP[1]! },
    { path: paths[2], ...PHASE1_TRACK_SETUP[2]! },
  ];

  for (const { path, ...setup } of configs) {
    const start = path.getPoint(setup.initialT);
    const sprite = scene.physics.add.sprite(start.x, start.y, setup.texture);
    sprite.setDepth(DEPTH_PLAYFIELD_ENTITIES);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setCircle(TRACK_TEAMMATE_BODY_RADIUS);
    body.setImmovable(true);
    body.setAllowGravity(false);
    body.setDrag(0, 0);
    body.setVelocity(0, 0);

    const track: TrackPathState = {
      path,
      t: setup.initialT,
      minT: 0,
      maxT: 1,
      kind: setup.kind,
    };
    const stickRect = scene.add.rectangle(
      start.x,
      start.y,
      STICK_LENGTH_PX,
      STICK_WIDTH_PX,
      0x00aa66,
      STICK_VISUAL_FILL_ALPHA,
    );
    stickRect.setStrokeStyle(1, 0x003311, 0.6);
    stickRect.setDepth(DEPTH_HOCKEY_STICK);
    const stickDebugGfx = scene.add.graphics().setDepth(DEPTH_HOCKEY_STICK + 1);

    const handle: TrackTeammateHandle = { sprite, track, stickRect, stickDebugGfx, flipperTween: null };
    syncSpriteToTrack(handle);
    teammates.push(handle);
  }

  return { teammates, paths };
}

function withinFlipperStickRange(
  px: number,
  py: number,
  puckR: number,
  seg: { innerX: number; innerY: number; tipX: number; tipY: number },
): boolean {
  const maxD = puckR + FLIPPER_TOUCH_SLACK_PX;
  const maxDSq = maxD * maxD;
  return pointSegmentDistanceSq(px, py, seg.innerX, seg.innerY, seg.tipX, seg.tipY) <= maxDSq;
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
    const angle = computeStickAngleToward(tb.center.x, tb.center.y, px, py);
    const seg = getStickSegment(tb.center.x, tb.center.y, angle, TRACK_TEAMMATE_BODY_RADIUS);
    if (!withinFlipperStickRange(px, py, puckR, seg)) {
      continue;
    }
    const d2 = pointSegmentDistanceSq(px, py, seg.innerX, seg.innerY, seg.tipX, seg.tipY);
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      best = h;
    }
  }

  if (!best) return;

  const bb = best.sprite.body as Phaser.Physics.Arcade.Body;
  const bestAngle = computeStickAngleToward(bb.center.x, bb.center.y, px, py);
  const bestSeg = getStickSegment(bb.center.x, bb.center.y, bestAngle, TRACK_TEAMMATE_BODY_RADIUS);
  let dx = px - bestSeg.tipX;
  let dy = py - bestSeg.tipY;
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

  best.flipperTween?.stop();
  best.flipperTween = scene.tweens.add({
    targets: best.stickRect,
    angle: best.stickRect.angle + FLIPPER_ANGLE_OFFSET,
    duration: FLIPPER_TWEEN_DURATION,
    yoyo: true,
    onComplete: () => {
      best.flipperTween = null;
    },
  });
}
