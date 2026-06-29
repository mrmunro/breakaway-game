/**
 * Serializable player-track (rail) model — the STIGA rails the player's skaters ride.
 *
 * A track is pure geometry: a start point plus an ordered list of segments (straight or
 * quadratic-bezier), mirroring how Phaser.Curves.Path is built. This is what the editor will let
 * you drag (start / end / control points) to reshape a rail. The runtime turns each TrackDef into
 * a Phaser path via `pathFromTrackDef` (in phase1Tracks.ts); the puck-follow math is unchanged.
 *
 * Positions are flat rink-space pixels (same space as the rink/goals). Pure data — no Phaser — so
 * it serializes and unit-tests cleanly. `defaultTracks` reproduces today's three hardcoded rails
 * exactly, so swapping the runtime onto this model is behaviour-preserving.
 */
import {
  P1_NETMINDER_TRACK_X_MAX,
  P1_NETMINDER_TRACK_X_MIN,
  P1_NETMINDER_TRACK_Y,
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
} from '../constants';

/** A point in flat rink-space pixels. */
export interface TrackPoint {
  x: number;
  y: number;
}

/** One path segment, mirroring Phaser.Curves.Path's `lineTo` / `quadraticBezierTo`. */
export type TrackSegment =
  | { type: 'line'; to: TrackPoint }
  | { type: 'quadraticBezier'; to: TrackPoint; control: TrackPoint };

/** A player rail as serializable geometry. */
export interface TrackDef {
  id: string;
  start: TrackPoint;
  segments: TrackSegment[];
}

/**
 * The three Phase 1 rails, reconstructed from the existing TRACK and netminder constants:
 *  - a straight vertical rail (right side),
 *  - a curved rail (left side: short straight into a quadratic bend),
 *  - the horizontal netminder rail.
 * Order matches `createPhase1TrackPaths` / `PHASE1_TRACK_SETUP` so teammate placement is unchanged.
 */
export const defaultTracks: TrackDef[] = [
  {
    id: 'p1_track1_straight',
    start: { x: TRACK1_X, y: TRACK1_START_Y },
    segments: [{ type: 'line', to: { x: TRACK1_X, y: TRACK1_END_Y } }],
  },
  {
    id: 'p1_track2_curved',
    start: { x: TRACK2_BASE_X, y: TRACK2_START_Y },
    segments: [
      { type: 'line', to: { x: TRACK2_BASE_X, y: TRACK2_CURVE_START_Y } },
      {
        type: 'quadraticBezier',
        to: { x: TRACK2_END_X, y: TRACK2_END_Y },
        control: { x: TRACK2_CTRL_X, y: TRACK2_CTRL_Y },
      },
    ],
  },
  {
    id: 'p1_netminder',
    start: { x: P1_NETMINDER_TRACK_X_MIN, y: P1_NETMINDER_TRACK_Y },
    segments: [{ type: 'line', to: { x: P1_NETMINDER_TRACK_X_MAX, y: P1_NETMINDER_TRACK_Y } }],
  },
];

function clonePoint(p: TrackPoint): TrackPoint {
  return { x: p.x, y: p.y };
}

/** Deep-clone a segment (so callers/editor never alias the default model). */
export function cloneSegment(s: TrackSegment): TrackSegment {
  return s.type === 'line'
    ? { type: 'line', to: clonePoint(s.to) }
    : { type: 'quadraticBezier', to: clonePoint(s.to), control: clonePoint(s.control) };
}

/** Deep-clone a track definition. */
export function cloneTrackDef(t: TrackDef): TrackDef {
  return { id: t.id, start: clonePoint(t.start), segments: t.segments.map(cloneSegment) };
}

function isTrackPoint(v: unknown): v is TrackPoint {
  const p = v as Partial<TrackPoint>;
  return !!p && typeof p.x === 'number' && typeof p.y === 'number';
}

function isTrackSegment(v: unknown): v is TrackSegment {
  const s = v as Partial<TrackSegment> & { type?: string };
  if (!s) return false;
  if (s.type === 'line') return isTrackPoint(s.to);
  if (s.type === 'quadraticBezier') {
    return isTrackPoint(s.to) && isTrackPoint((s as { control?: unknown }).control);
  }
  return false;
}

/** Structural validator used when loading a level from JSON. */
export function isTrackDef(v: unknown): v is TrackDef {
  const t = v as Partial<TrackDef>;
  return (
    !!t &&
    typeof t.id === 'string' &&
    isTrackPoint(t.start) &&
    Array.isArray(t.segments) &&
    t.segments.length > 0 &&
    t.segments.every(isTrackSegment)
  );
}

/** Which editable point of a track a handle refers to. */
export type TrackHandleKind = 'start' | 'segmentTo' | 'segmentControl';

/** Addresses one draggable point within a set of tracks. */
export interface TrackHandleRef {
  trackIndex: number;
  kind: TrackHandleKind;
  /** Segment index for segmentTo/segmentControl; -1 for start. */
  segmentIndex: number;
}

/** A draggable point: where it is, what it addresses, and whether it's an anchor or curve control. */
export interface TrackHandle {
  ref: TrackHandleRef;
  point: TrackPoint;
  role: 'anchor' | 'control';
}

/**
 * Enumerate every editable point across the tracks, in a stable order: each track's start, then
 * each segment's endpoint, and each quadratic segment's control point. The editor renders one
 * draggable dot per handle; the order is stable so dots can be repositioned by index after edits.
 */
export function listTrackHandles(tracks: readonly TrackDef[]): TrackHandle[] {
  const handles: TrackHandle[] = [];
  tracks.forEach((track, trackIndex) => {
    handles.push({ ref: { trackIndex, kind: 'start', segmentIndex: -1 }, point: track.start, role: 'anchor' });
    track.segments.forEach((seg, segmentIndex) => {
      handles.push({ ref: { trackIndex, kind: 'segmentTo', segmentIndex }, point: seg.to, role: 'anchor' });
      if (seg.type === 'quadraticBezier') {
        handles.push({
          ref: { trackIndex, kind: 'segmentControl', segmentIndex },
          point: seg.control,
          role: 'control',
        });
      }
    });
  });
  return handles;
}

/** Immutably move the point a handle addresses to `to`, returning a fresh tracks array. */
export function moveTrackHandle(
  tracks: readonly TrackDef[],
  ref: TrackHandleRef,
  to: TrackPoint,
): TrackDef[] {
  return tracks.map((track, i) => {
    const next = cloneTrackDef(track);
    if (i !== ref.trackIndex) return next;
    if (ref.kind === 'start') {
      next.start = { x: to.x, y: to.y };
      return next;
    }
    const seg = next.segments[ref.segmentIndex];
    if (!seg) return next;
    if (ref.kind === 'segmentTo') {
      seg.to = { x: to.x, y: to.y };
    } else if (ref.kind === 'segmentControl' && seg.type === 'quadraticBezier') {
      seg.control = { x: to.x, y: to.y };
    }
    return next;
  });
}
