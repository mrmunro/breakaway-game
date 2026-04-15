/** Pure helper: P1 direct-shot first contact — opposition beats any other obstacle. */

export type P1ShotFirstContactResolution = 'eliminate_opp' | 'clear_awaiting' | 'none';

export function resolveP1ShotFirstContactPure(
  overlapsOpposition: boolean,
  overlapsNonOppObstacle: boolean,
): P1ShotFirstContactResolution {
  if (overlapsOpposition) return 'eliminate_opp';
  if (overlapsNonOppObstacle) return 'clear_awaiting';
  return 'none';
}
