import { describe, it, expect } from 'vitest';
import {
  cloneTrackDef,
  defaultTracks,
  isTrackDef,
  listTrackHandles,
  moveTrackHandle,
  type TrackSegment,
} from './trackModel';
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

describe('trackModel defaults (behaviour-preserving vs constants)', () => {
  it('track 1 is the straight vertical rail from the TRACK1 constants', () => {
    const t = defaultTracks[0]!;
    expect(t.start).toEqual({ x: TRACK1_X, y: TRACK1_START_Y });
    expect(t.segments).toEqual<TrackSegment[]>([
      { type: 'line', to: { x: TRACK1_X, y: TRACK1_END_Y } },
    ]);
  });

  it('track 2 is the line-into-quadratic curve from the TRACK2 constants', () => {
    const t = defaultTracks[1]!;
    expect(t.start).toEqual({ x: TRACK2_BASE_X, y: TRACK2_START_Y });
    expect(t.segments).toEqual<TrackSegment[]>([
      { type: 'line', to: { x: TRACK2_BASE_X, y: TRACK2_CURVE_START_Y } },
      {
        type: 'quadraticBezier',
        to: { x: TRACK2_END_X, y: TRACK2_END_Y },
        control: { x: TRACK2_CTRL_X, y: TRACK2_CTRL_Y },
      },
    ]);
  });

  it('netminder rail is the horizontal line from the P1_NETMINDER constants', () => {
    const t = defaultTracks[2]!;
    expect(t.start).toEqual({ x: P1_NETMINDER_TRACK_X_MIN, y: P1_NETMINDER_TRACK_Y });
    expect(t.segments).toEqual<TrackSegment[]>([
      { type: 'line', to: { x: P1_NETMINDER_TRACK_X_MAX, y: P1_NETMINDER_TRACK_Y } },
    ]);
  });

  it('there are exactly three rails (matches the runtime 3-tuple)', () => {
    expect(defaultTracks).toHaveLength(3);
  });
});

describe('trackModel validation + clone', () => {
  it('accepts the default tracks', () => {
    expect(defaultTracks.every(isTrackDef)).toBe(true);
  });

  it('rejects malformed tracks', () => {
    expect(isTrackDef({ id: 't', start: { x: 0 }, segments: [] })).toBe(false);
    expect(isTrackDef({ id: 't', start: { x: 0, y: 0 }, segments: [] })).toBe(false); // empty
    expect(isTrackDef({ id: 't', start: { x: 0, y: 0 }, segments: [{ type: 'arc' }] })).toBe(false);
    expect(
      isTrackDef({
        id: 't',
        start: { x: 0, y: 0 },
        segments: [{ type: 'quadraticBezier', to: { x: 1, y: 1 } }], // missing control
      }),
    ).toBe(false);
  });

  it('cloneTrackDef deep-copies (no shared references)', () => {
    const src = defaultTracks[1]!;
    const copy = cloneTrackDef(src);
    expect(copy).toEqual(src);
    expect(copy).not.toBe(src);
    expect(copy.start).not.toBe(src.start);
    expect(copy.segments[0]).not.toBe(src.segments[0]);
  });
});

describe('trackModel handles + editing', () => {
  it('lists one handle per editable point (start, endpoints, controls)', () => {
    const handles = listTrackHandles(defaultTracks);
    // track1: start + line.to = 2; track2: start + line.to + bezier.to + bezier.control = 4; netminder: 2
    expect(handles).toHaveLength(2 + 4 + 2);
    expect(handles.filter((h) => h.role === 'control')).toHaveLength(1);
    expect(handles[0]!.ref).toEqual({ trackIndex: 0, kind: 'start', segmentIndex: -1 });
  });

  it('the single control handle addresses track 2 segment 1', () => {
    const control = listTrackHandles(defaultTracks).find((h) => h.role === 'control')!;
    expect(control.ref).toEqual({ trackIndex: 1, kind: 'segmentControl', segmentIndex: 1 });
    expect(control.point).toEqual(defaultTracks[1]!.segments[1]!.type === 'quadraticBezier'
      ? (defaultTracks[1]!.segments[1] as { control: unknown }).control
      : undefined);
  });

  it('moveTrackHandle moves a start point without mutating the input', () => {
    const before = defaultTracks[0]!.start;
    const moved = moveTrackHandle(defaultTracks, { trackIndex: 0, kind: 'start', segmentIndex: -1 }, { x: 111, y: 222 });
    expect(moved[0]!.start).toEqual({ x: 111, y: 222 });
    expect(defaultTracks[0]!.start).toEqual(before); // input untouched
    expect(moved[1]).toEqual(defaultTracks[1]); // other tracks unchanged in value
  });

  it('moveTrackHandle moves a bezier control point', () => {
    const ref = { trackIndex: 1, kind: 'segmentControl' as const, segmentIndex: 1 };
    const moved = moveTrackHandle(defaultTracks, ref, { x: 5, y: 6 });
    const seg = moved[1]!.segments[1]!;
    expect(seg.type).toBe('quadraticBezier');
    if (seg.type === 'quadraticBezier') expect(seg.control).toEqual({ x: 5, y: 6 });
  });

  it('moveTrackHandle on a non-existent segment is a no-op clone', () => {
    const ref = { trackIndex: 0, kind: 'segmentControl' as const, segmentIndex: 9 };
    const moved = moveTrackHandle(defaultTracks, ref, { x: 1, y: 1 });
    expect(moved[0]).toEqual(defaultTracks[0]);
  });
});
