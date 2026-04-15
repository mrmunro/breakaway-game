/**
 * Phase 1 multiplier rules (docs/CONSTANTS.md): score uses multiplier **before** update, then effect applies.
 */
import { MULTIPLIER_CAP, MULTIPLIER_FLOOR } from '../constants';

export type ScoreMultiplierEffect = 'plus1' | 'plus2' | 'times2' | 'times3' | 'minus1' | 'none';

export interface Phase1ScoreState {
  multiplier: number;
  totalScore: number;
}

export function createPhase1ScoreState(): Phase1ScoreState {
  return { multiplier: 1, totalScore: 0 };
}

/**
 * @returns Points earned this event (base × multiplier before update).
 */
export function applyPhase1ScoreEvent(
  state: Phase1ScoreState,
  basePoints: number,
  effect: ScoreMultiplierEffect,
): number {
  const earned = Math.floor(basePoints * state.multiplier);
  state.totalScore += earned;

  switch (effect) {
    case 'plus1':
      state.multiplier = Math.min(MULTIPLIER_CAP, state.multiplier + 1);
      break;
    case 'plus2':
      state.multiplier = Math.min(MULTIPLIER_CAP, state.multiplier + 2);
      break;
    case 'times2':
      state.multiplier = Math.min(MULTIPLIER_CAP, state.multiplier * 2);
      break;
    case 'times3':
      state.multiplier = Math.min(MULTIPLIER_CAP, state.multiplier * 3);
      break;
    case 'minus1':
      state.multiplier = Math.max(MULTIPLIER_FLOOR, state.multiplier - 1);
      break;
    case 'none':
      break;
    default: {
      const _exhaustive: never = effect;
      void _exhaustive;
      break;
    }
  }

  return earned;
}
