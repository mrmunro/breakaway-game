/** Shared Phase 1 opposition AI — formation-agnostic (see docs/hockey-sense.md). */

export const enum SkaterState {
  IN_FORMATION = 0,
  CHASING_PUCK = 1,
  PRESSURING = 2,
  CARRYING = 3,
  PASSING = 4,
  STUNNED = 5,
}

export const enum PossessionState {
  LOOSE = 0,
  OPP_CARRY = 1,
  P1_CARRY = 2,
}

/** Umbrella formation roles — indices match `anchors[]` / group children order. */
export const enum UmbrellaRole {
  PERIM_LEFT = 0,
  PERIM_CENTRE = 1,
  PERIM_RIGHT = 2,
  CREASE_LEFT = 3,
  CREASE_RIGHT = 4,
}

export type OppositionSharedState = {
  possession: PossessionState;
  /** Index into outfield group when `possession === OPP_CARRY`; otherwise -1. */
  carrierIndex: number;
  /** Designated chaser when `possession === LOOSE`; otherwise -1. */
  chaserIndex: number;
};

export function createOppositionSharedState(): OppositionSharedState {
  return {
    possession: PossessionState.LOOSE,
    carrierIndex: -1,
    chaserIndex: -1,
  };
}
