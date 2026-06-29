import { describe, it, expect, afterEach } from 'vitest';
import {
  getActiveCornerSpecs,
  getActiveRink,
  resetActiveRink,
  setActiveRink,
  subscribeActiveRink,
} from './activeRink';
import { cornerSpecsFromModel, defaultRink } from './rinkModel';

afterEach(() => resetActiveRink());

describe('activeRink', () => {
  it('starts at defaultRink with matching derived corners', () => {
    expect(getActiveRink()).toEqual(defaultRink);
    expect(getActiveCornerSpecs()).toEqual(cornerSpecsFromModel(defaultRink));
  });

  it('setActiveRink updates the derived corner specs', () => {
    const wider = { ...defaultRink, cornerRadius: defaultRink.cornerRadius + 30 };
    setActiveRink(wider);
    expect(getActiveCornerSpecs()).toEqual(cornerSpecsFromModel(wider));
    expect(getActiveCornerSpecs()[0]!.radius).toBe(defaultRink.cornerRadius + 30);
  });

  it('notifies subscribers and supports unsubscribe', () => {
    const seen: number[] = [];
    const unsub = subscribeActiveRink((m) => seen.push(m.cornerRadius));
    setActiveRink({ ...defaultRink, cornerRadius: 70 });
    setActiveRink({ ...defaultRink, cornerRadius: 90 });
    unsub();
    setActiveRink({ ...defaultRink, cornerRadius: 110 });
    expect(seen).toEqual([70, 90]);
  });

  it('resetActiveRink restores the default', () => {
    setActiveRink({ ...defaultRink, cornerRadius: 200 });
    resetActiveRink();
    expect(getActiveRink()).toEqual(defaultRink);
  });
});
