import { describe, it, expect } from 'vitest';
import {
  applyPhase1ScoreEvent,
  createPhase1ScoreState,
} from './phase1ScoreMultiplier';

describe('applyPhase1ScoreEvent', () => {
  it('applies base × multiplier before updating (+1)', () => {
    const s = createPhase1ScoreState();
    const earned = applyPhase1ScoreEvent(s, 250, 'plus1');
    expect(earned).toBe(250);
    expect(s.totalScore).toBe(250);
    expect(s.multiplier).toBe(2);
  });

  it('applies ×2 effect after scoring (chain check)', () => {
    const s = createPhase1ScoreState();
    applyPhase1ScoreEvent(s, 400, 'times2');
    expect(s.totalScore).toBe(400);
    expect(s.multiplier).toBe(2);
  });

  it('stacks: second +1 uses updated multiplier', () => {
    const s = createPhase1ScoreState();
    applyPhase1ScoreEvent(s, 100, 'plus1');
    const e2 = applyPhase1ScoreEvent(s, 100, 'plus1');
    expect(e2).toBe(200);
    expect(s.multiplier).toBe(3);
  });

  it('applies +2 multiplier step (chain elimination)', () => {
    const s = createPhase1ScoreState();
    applyPhase1ScoreEvent(s, 600, 'plus2');
    expect(s.totalScore).toBe(600);
    expect(s.multiplier).toBe(3);
  });
});
