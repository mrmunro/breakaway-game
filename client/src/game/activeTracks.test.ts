import { describe, it, expect, afterEach } from 'vitest';
import {
  getActiveTracks,
  resetActiveTracks,
  setActiveTracks,
  subscribeActiveTracks,
} from './activeTracks';
import { defaultTracks, moveTrackHandle } from './trackModel';

afterEach(() => resetActiveTracks());

describe('activeTracks', () => {
  it('starts at the default tracks', () => {
    expect(getActiveTracks()).toEqual(defaultTracks);
  });

  it('setActiveTracks replaces the live tracks and notifies subscribers', () => {
    const seen: number[] = [];
    const unsub = subscribeActiveTracks((t) => seen.push(t.length));
    const edited = moveTrackHandle(defaultTracks, { trackIndex: 0, kind: 'start', segmentIndex: -1 }, { x: 1, y: 2 });
    setActiveTracks(edited);
    expect(getActiveTracks()[0]!.start).toEqual({ x: 1, y: 2 });
    expect(seen).toEqual([defaultTracks.length]);
    unsub();
  });

  it('unsubscribe stops notifications; reset restores defaults', () => {
    let calls = 0;
    const unsub = subscribeActiveTracks(() => (calls += 1));
    setActiveTracks(defaultTracks);
    unsub();
    setActiveTracks(defaultTracks);
    expect(calls).toBe(1);
    resetActiveTracks();
    expect(getActiveTracks()).toEqual(defaultTracks);
  });
});
