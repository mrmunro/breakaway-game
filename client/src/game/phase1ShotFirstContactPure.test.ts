import { describe, expect, it } from 'vitest';
import { resolveP1ShotFirstContactPure } from './phase1ShotFirstContactPure';

describe('resolveP1ShotFirstContactPure', () => {
  it('prioritises opposition over boards/track', () => {
    expect(resolveP1ShotFirstContactPure(true, true)).toBe('eliminate_opp');
  });

  it('clears awaiting when only non-opp is hit', () => {
    expect(resolveP1ShotFirstContactPure(false, true)).toBe('clear_awaiting');
  });

  it('no resolution when puck has not touched anything yet', () => {
    expect(resolveP1ShotFirstContactPure(false, false)).toBe('none');
  });
});
