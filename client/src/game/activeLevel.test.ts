import { describe, it, expect, afterEach } from 'vitest';
import { applyLevel, getCurrentLevel } from './activeLevel';
import { defaultLevel } from './levelModel';
import { resetActiveRink, getActiveRink } from './activeRink';
import { resetActiveTracks, getActiveTracks, setActiveTracks } from './activeTracks';
import { defaultRink } from './rinkModel';
import { moveTrackHandle } from './trackModel';

afterEach(() => {
  applyLevel(defaultLevel);
  resetActiveRink();
  resetActiveTracks();
});

describe('activeLevel bridge', () => {
  it('getCurrentLevel assembles the default level from the live holders', () => {
    expect(getCurrentLevel()).toEqual(defaultLevel);
  });

  it('reflects live track edits in the assembled level', () => {
    const edited = moveTrackHandle(getActiveTracks(), { trackIndex: 0, kind: 'start', segmentIndex: -1 }, { x: 9, y: 9 });
    setActiveTracks(edited);
    expect(getCurrentLevel().tracks[0]!.start).toEqual({ x: 9, y: 9 });
  });

  it('applyLevel pushes rink + tracks onto the holders and round-trips', () => {
    const widened = {
      ...defaultLevel,
      rink: { ...defaultRink, cornerRadius: defaultRink.cornerRadius + 25 },
    };
    applyLevel(widened);
    expect(getActiveRink().cornerRadius).toBe(defaultRink.cornerRadius + 25);
    expect(getActiveTracks()).toEqual(defaultLevel.tracks);
    expect(getCurrentLevel()).toEqual(widened);
  });
});
