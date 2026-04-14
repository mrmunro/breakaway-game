# Breakaway — Hockey Sense (Opposition AI Logic)
# Feed this file when implementing or modifying opposition AI behaviour.
# Also load: ARCHITECTURE.md, phase1.md, CONSTANTS.md, rink.md

## Scope
This document covers **Phase 1 only**, **Umbrella formation only** (`phase1OppositionUmbrella.ts`).
The same principles extend to Overload and 1-3-1 Trap in later work — only the anchor positions and role names change.

---

## The Core Problem with the Current Implementation
`updatePhase1OppositionUmbrella` blends every skater 62% toward the puck and 38% toward their anchor. Since all five players use the same weight simultaneously, they all converge on the puck, jam the crease, and block play. There is no:
- Concept of puck possession (who has it, which team)
- Role delegation (only the designated chaser should go hard for the puck)
- Carry/pass/shoot decision-making
- Formation discipline for non-chasing players

The fix is a **per-skater state machine** driven by shared game-state (possession, nearest-to-puck designation) evaluated each `update()` frame.

---

## Mental Model: Three Layers of Awareness

Every opposition skater needs awareness across three layers simultaneously:

### 1. Ice Awareness — where am I?
- My world-space position (`body.center.x`, `body.center.y`)
- Distance to the puck, to Player 1, to Player goal mouth (`PLAYER_GOAL_MOUTH_Y` = 798), to boards

### 2. Formation Awareness — what is my role?
- My assigned `UmbrellaRole` enum value (see below)
- My **anchor** position (`handles.anchors[i]`) — the home position for my role
- Whether I am currently "on anchor" (within `SEEK_ARRIVE_PX` = 4 px of anchor)
- Whether a **teammate** has temporarily left their anchor (their state is not `IN_FORMATION`)

### 3. Puck / Possession Awareness — who controls the game?
- `PossessionState`: `LOOSE | OPP_CARRY | P1_CARRY`
- Which specific skater (if any) is the **designated chaser** this frame
- Whether I am the carrier (if `OPP_CARRY`)

---

## Data Structures to Add

### Skater State Machine
```typescript
export const enum SkaterState {
  IN_FORMATION,   // On anchor; applying light pressure toward lane
  CHASING_PUCK,   // Designated chaser sprinting for loose puck
  PRESSURING,     // Not the chaser but drifting toward puck side to support
  CARRYING,       // Has possession; evaluating shoot or pass
  PASSING,        // Mid-pass execution (fixed velocity applied to puck)
  STUNNED,        // Checked by Player 1 — no movement input
}
```

### Umbrella Roles
```typescript
export const enum UmbrellaRole {
  PERIM_LEFT   = 0,  // anchor: FORM_LEFT_X,  PHASE1_UMBRELLA_PERIM_Y (y≈653)
  PERIM_CENTRE = 1,  // anchor: CENTRE_X,     PHASE1_UMBRELLA_PERIM_Y
  PERIM_RIGHT  = 2,  // anchor: FORM_RIGHT_X, PHASE1_UMBRELLA_PERIM_Y
  CREASE_LEFT  = 3,  // anchor: POST_LEFT_CX, PHASE1_UMBRELLA_CREASE_Y (y≈724)
  CREASE_RIGHT = 4,  // anchor: POST_RIGHT_CX,PHASE1_UMBRELLA_CREASE_Y
}
```

### Possession State
```typescript
export const enum PossessionState {
  LOOSE,     // Puck is free — no one carrying
  OPP_CARRY, // An opposition skater is carrying
  P1_CARRY,  // Player 1 is carrying (puckCarried === true in GameScene)
}

export type OppositionSharedState = {
  possession:   PossessionState;
  carrierIndex: number; // index into group.getChildren(); -1 if no opp carrier
  chaserIndex:  number; // index of designated chaser; -1 if none assigned
};
```

Add `state: SkaterState` and `role: UmbrellaRole` to each skater via `sprite.setData('state', SkaterState.IN_FORMATION)` / `sprite.setData('role', UmbrellaRole.PERIM_LEFT)` at spawn time, or store in parallel arrays alongside `anchors[]`.

---

## Possession Detection

### Picking up the puck (opposition gains possession)
Use an `Arcade.overlap` between each opposition skater and the puck. Fire only when `possession !== OPP_CARRY && possession !== P1_CARRY`:

```typescript
// In createPhase1OppositionUmbrella — set up once per skater
scene.physics.add.overlap(spr, puckSprite, (_skater, _puck) => {
  if (sharedState.possession === PossessionState.LOOSE) {
    sharedState.possession   = PossessionState.OPP_CARRY;
    sharedState.carrierIndex = i; // closure over loop index
    // skater state transitions to CARRYING in next update()
  }
});
```

### Losing possession (pass or interception)
- **Pass**: carrier fires puck velocity → set `possession = LOOSE`, `carrierIndex = -1`; puck is free until someone else overlaps it.
- **Player 1 intercepts**: set via GameScene when it detects P1 picks up the puck (`possession = P1_CARRY`).
- **P1 shoots / puck goes free**: set `possession = LOOSE`.

Pass `sharedState` into `updatePhase1OppositionUmbrella` so possession is read and written each frame.

### Carrying: puck follows carrier
While `sharedState.carrierIndex === i` and `state === CARRYING`, pin the puck ahead of the carrier (same pattern as Player 1's carry):
```typescript
const carryOffsetY = -PUCK_CARRY_OFFSET_PX; // skaters always attack downward (toward larger Y)
puckBody.setPosition(body.center.x, body.center.y + carryOffsetY);
puckBody.setVelocity(0, 0);
```

---

## State Machine Transitions

Evaluate these **once per frame** in `updatePhase1OppositionUmbrella`, before applying acceleration:

```
LOOSE puck:
  nearest skater to puck → CHASING_PUCK (one only; all others stay in formation or PRESSURING)
  
OPP_CARRY:
  carrier → CARRYING
  non-carriers → IN_FORMATION (return to anchors)
  
P1_CARRY:
  two closest skaters to puck → PRESSURING (intercept P1)
  remaining three → IN_FORMATION (hold formation; prepare to receive pass)

STUNNED:
  ignore all transitions until stun timer expires → back to IN_FORMATION
```

### Designating the chaser
```typescript
function designateChaser(
  children: Phaser.Physics.Arcade.Sprite[],
  puckCx: number, puckCy: number,
  sharedState: OppositionSharedState,
): void {
  let minDist = Infinity;
  let chaserIdx = -1;
  for (let i = 0; i < children.length; i++) {
    const body = children[i]!.body as Phaser.Physics.Arcade.Body;
    const d = Math.hypot(body.center.x - puckCx, body.center.y - puckCy);
    if (d < minDist) { minDist = d; chaserIdx = i; }
  }
  sharedState.chaserIndex = chaserIdx;
}
```

Call `designateChaser` **only when** `possession` transitions to `LOOSE` (not every frame — this prevents jitter as skaters converge).

---

## Per-State Movement Logic

Replace the single blended seek in `updatePhase1OppositionUmbrella` with a switch on each skater's state:

### IN_FORMATION
Hold anchor. Apply weak pull back to anchor. Do not chase puck.
```typescript
case SkaterState.IN_FORMATION: {
  steerToward(body, anchor.x, anchor.y, OPP_THRUST * 0.8);
  body.setMaxVelocity(OPP_MAX_VELOCITY, OPP_MAX_VELOCITY);
  break;
}
```

### CHASING_PUCK
Sprint directly at puck. One skater only.
```typescript
case SkaterState.CHASING_PUCK: {
  steerToward(body, puckCx, puckCy, OPP_THRUST);
  body.setMaxVelocity(OPP_SPRINT_VELOCITY, OPP_SPRINT_VELOCITY);
  break;
}
```

### PRESSURING
Drift toward the puck side but maintain rough formation depth. Used when P1 carries — two closest skaters.
```typescript
case SkaterState.PRESSURING: {
  // Blend: 50% toward puck X (intercept lane), 50% toward anchor
  const midX = (puckCx + anchor.x) / 2;
  const midY = anchor.y; // maintain formation depth row
  steerToward(body, midX, midY, OPP_THRUST * 0.9);
  body.setMaxVelocity(OPP_MAX_VELOCITY, OPP_MAX_VELOCITY);
  break;
}
```

### CARRYING
Move toward the goal mouth or toward a pass target. Evaluate each frame (see Shoot / Pass Decision below).
```typescript
case SkaterState.CARRYING: {
  const target = evaluateCarrierTarget(body, children, sharedState, puckCx, puckCy);
  steerToward(body, target.x, target.y, OPP_THRUST);
  body.setMaxVelocity(OPP_MAX_VELOCITY, OPP_MAX_VELOCITY);
  break;
}
```

### Shared steering helper
```typescript
function steerToward(
  body: Phaser.Physics.Arcade.Body,
  tx: number, ty: number,
  thrust: number,
): void {
  const dx = tx - body.center.x;
  const dy = ty - body.center.y;
  const dist = Math.hypot(dx, dy);
  if (dist < SEEK_ARRIVE_PX) { body.setAcceleration(0, 0); return; }
  body.setAcceleration((dx / dist) * thrust, (dy / dist) * thrust);
}
```

---

## Shoot / Pass Decision (Carrier Logic)

Called every frame while `state === CARRYING`. Returns a `{ x, y }` movement target OR fires the puck.

### Decision priority (in order):
1. **Shoot** if a clear lane exists to `PLAYER_GOAL_MOUTH_Y` (798).
2. **Pass** to a teammate who is closer to goal (lower Y in Phase 1 means deeper toward player goal — **larger Y** values are closer to the player goal at y=798).
3. **Advance** — skate toward the goal mouth.

### Shoot check
A shot lane is "clear" when Player 1 and the track teammates are not within a lateral window of `GOAL_MOUTH_WIDTH / 2 + 12` px of `CENTRE_X` along the shooting path.

```typescript
function hasClearShotLane(
  body: Phaser.Physics.Arcade.Body,
  playerCx: number, playerCy: number,
  trackerCentres: { x: number; y: number }[],
): boolean {
  const goalX = CENTRE_X;
  const goalY = PLAYER_GOAL_MOUTH_Y; // 798
  // Simple: is P1 between the carrier Y and the goal, laterally inside the goal mouth?
  const shotLaneHalfWidth = GOAL_MOUTH_WIDTH / 2 + 12;
  const blockers = [{ x: playerCx, y: playerCy }, ...trackerCentres];
  for (const b of blockers) {
    if (b.y > body.center.y && b.y < goalY) {
      if (Math.abs(b.x - goalX) < shotLaneHalfWidth) return false;
    }
  }
  return true;
}
```

If `hasClearShotLane` returns `true`:
```typescript
// Fire puck toward goal mouth with noise for realism
const noise = (Math.random() - 0.5) * 20; // ±10 px lateral spread
const dx = (CENTRE_X + noise) - body.center.x;
const dy = PLAYER_GOAL_MOUTH_Y - body.center.y;
const dist = Math.hypot(dx, dy);
puckBody.setVelocity((dx / dist) * OPP_SHOOT_SPEED, (dy / dist) * OPP_SHOOT_SPEED);
sharedState.possession   = PossessionState.LOOSE;
sharedState.carrierIndex = -1;
```

Add `OPP_SHOOT_SPEED` to `constants.ts` — suggested value `650` (between `OPP_SPRINT_VELOCITY` and `PUCK_SHOOT_SPEED_MAX`).

### Pass check
Pick the **nearest teammate** who is at a **larger Y** (closer to player goal) than the carrier and is `IN_FORMATION`. Pass to them if they exist.

```typescript
function findPassTarget(
  carrierIdx: number,
  children: Phaser.Physics.Arcade.Sprite[],
  carrierCy: number,
): number | null {
  let bestIdx: number | null = null;
  let bestDy = 0;
  for (let i = 0; i < children.length; i++) {
    if (i === carrierIdx) continue;
    const s = children[i]!;
    if (s.getData('state') !== SkaterState.IN_FORMATION) continue;
    const dy = (s.body as Phaser.Physics.Arcade.Body).center.y - carrierCy;
    if (dy > bestDy) { bestDy = dy; bestIdx = i; }
  }
  return bestIdx;
}
```

Pass execution: apply velocity to the puck toward the receiver's current position. Set `possession = LOOSE` (receiver will pick it up via overlap). Add a brief `PASSING` state (1–2 frames) during which carrier doesn't also chase the puck.

---

## Teammate Awareness: Responding to Formation Gaps

When a teammate leaves `IN_FORMATION` (becomes chaser or carrier), adjacent formation players should **shift slightly** to cover the vacated lane:

```typescript
// In update, after state assignment:
const formationGapX = computeFormationGapX(children, anchors);
// For each IN_FORMATION skater:
//   if a neighbour is absent, drift anchor.x toward gap by GAP_COVER_FRAC (e.g. 0.25)
const adjustedAnchorX = Phaser.Math.Linear(anchor.x, formationGapX, GAP_COVER_FRAC);
steerToward(body, adjustedAnchorX, anchor.y, OPP_THRUST * 0.8);
```

Keep `GAP_COVER_FRAC` small (0.2–0.3) so the formation stays recognisable while filling holes.

---

## Full `updatePhase1OppositionUmbrella` Skeleton

```typescript
export function updatePhase1OppositionUmbrella(
  handles:      Phase1OppositionUmbrellaHandles,
  sharedState:  OppositionSharedState,
  playerCx:     number,
  playerCy:     number,
  puckCx:       number,
  puckCy:       number,
  puckBody:     Phaser.Physics.Arcade.Body,
  trackerCentres: { x: number; y: number }[], // track teammate centres
  puckCarriedByP1: boolean,
): void {
  const children = handles.group.getChildren() as Phaser.Physics.Arcade.Sprite[];

  // 1. Update shared possession state
  if (puckCarriedByP1) {
    sharedState.possession = PossessionState.P1_CARRY;
  } else if (sharedState.possession !== PossessionState.OPP_CARRY) {
    // Loose (overlap callback sets OPP_CARRY; this handles P1 releasing)
    if (!puckCarriedByP1 && sharedState.possession === PossessionState.P1_CARRY) {
      sharedState.possession = PossessionState.LOOSE;
      designateChaser(children, puckCx, puckCy, sharedState);
    }
  }

  // 2. On transition to LOOSE, designate chaser (done in possession detection)

  // 3. Per-skater state update
  for (let i = 0; i < children.length; i++) {
    const sprite  = children[i]!;
    const body    = sprite.body as Phaser.Physics.Arcade.Body;
    const anchor  = handles.anchors[i]!;
    let   state   = sprite.getData('state') as SkaterState;

    // Resolve expected state from shared context
    if (sharedState.possession === PossessionState.OPP_CARRY) {
      state = i === sharedState.carrierIndex ? SkaterState.CARRYING : SkaterState.IN_FORMATION;
    } else if (sharedState.possession === PossessionState.LOOSE) {
      state = i === sharedState.chaserIndex ? SkaterState.CHASING_PUCK : SkaterState.IN_FORMATION;
    } else {
      // P1_CARRY: two nearest skaters pressure, rest form up
      // (compute nearest two and assign PRESSURING; see above)
    }
    sprite.setData('state', state);

    switch (state) {
      case SkaterState.IN_FORMATION:
        steerToward(body, anchor.x, anchor.y, OPP_THRUST * 0.8);
        body.setMaxVelocity(OPP_MAX_VELOCITY, OPP_MAX_VELOCITY);
        break;

      case SkaterState.CHASING_PUCK:
        steerToward(body, puckCx, puckCy, OPP_THRUST);
        body.setMaxVelocity(OPP_SPRINT_VELOCITY, OPP_SPRINT_VELOCITY);
        break;

      case SkaterState.PRESSURING: {
        const midX = (puckCx + anchor.x) / 2;
        steerToward(body, midX, anchor.y, OPP_THRUST * 0.9);
        body.setMaxVelocity(OPP_MAX_VELOCITY, OPP_MAX_VELOCITY);
        break;
      }

      case SkaterState.CARRYING: {
        if (hasClearShotLane(body, playerCx, playerCy, trackerCentres)) {
          fireShot(body, puckBody, sharedState);
        } else {
          const passTarget = findPassTarget(i, children, body.center.y);
          if (passTarget !== null) {
            const tb = (children[passTarget]!.body as Phaser.Physics.Arcade.Body);
            firePass(body, puckBody, tb.center.x, tb.center.y, sharedState);
          } else {
            // Advance — skate toward a shooting position (deeper Y)
            const advanceY = Math.min(body.center.y + 60, PLAYER_GOAL_MOUTH_Y - 80);
            steerToward(body, CENTRE_X, advanceY, OPP_THRUST);
          }
        }
        body.setMaxVelocity(OPP_MAX_VELOCITY, OPP_MAX_VELOCITY);
        break;
      }

      case SkaterState.STUNNED:
        // No acceleration — let physics drag and bounce resolve
        body.setAcceleration(0, 0);
        break;
    }
  }
}
```

---

## Constants to Add to `client/src/constants.ts`

```typescript
/** px/s — opposition shot speed (between sprint and puck max). */
export const OPP_SHOOT_SPEED = 650;

/** px — puck carry offset ahead of opposition skater (matches P1's PUCK_CARRY_OFFSET_PX). */
export const OPP_PUCK_CARRY_OFFSET_PX = 18;

/** 0–1 — how far IN_FORMATION players drift toward a vacated lane. */
export const OPP_GAP_COVER_FRAC = 0.25;

/** px — lateral half-width of the shot lane check window (GOAL_MOUTH_WIDTH/2 + clearance). */
export const OPP_SHOT_LANE_HALF_WIDTH = 35; // GOAL_MOUTH_WIDTH=46 → 23+12
```

---

## Passing `sharedState` and `puckBody` into the Update Function

`GameScene.update()` must pass the additional arguments when calling `updatePhase1OppositionUmbrella`. The `sharedState` object is created once in `GameScene.create()` and mutated in place each frame — do not recreate it.

```typescript
// GameScene.create()
this.oppSharedState = {
  possession:   PossessionState.LOOSE,
  carrierIndex: -1,
  chaserIndex:  -1,
};
// Designate initial chaser on wave start
designateChaser(children, puckBody.center.x, puckBody.center.y, this.oppSharedState);

// GameScene.update()
updatePhase1OppositionUmbrella(
  this.phase1Opposition,
  this.oppSharedState,
  body.center.x,
  body.center.y,
  puckBody.center.x,
  puckBody.center.y,
  puckBody,
  this.phase1Tracks.teammates.map(tm => ({ x: tm.sprite.body.center.x, y: tm.sprite.body.center.y })),
  this.puckCarried,
);
```

---

## P1 Carry → Puck Release Transitions

`GameScene` already tracks `this.puckCarried`. When it transitions `false → true`, set:
```typescript
this.oppSharedState.possession = PossessionState.P1_CARRY;
```
When it transitions `true → false` (shot or loose puck after a save):
```typescript
this.oppSharedState.possession = PossessionState.LOOSE;
this.oppSharedState.carrierIndex = -1;
designateChaser(children, puckBody.center.x, puckBody.center.y, this.oppSharedState);
```

---

## Key Invariants (Never Break These)
- **One chaser at a time** when puck is loose. Multiple chasers = swarming = the bug we are fixing.
- **Carrier pins puck** each frame while `state === CARRYING` (same as P1 carry). Puck must not drift away from the carrier.
- **Coordinate direction**: opposition skaters always attack toward **larger Y** (toward `PLAYER_GOAL_MOUTH_Y` = 798). "Advancing" always means increasing Y.
- **No Matter.js** — all movement via `body.setAcceleration()`. Ice glide is already provided by `OPP_DRAG = 400` set at spawn.
- **Sprint cap via `setMaxVelocity`** — set before `setAcceleration` each frame; do not call `setMaxVelocity` inside the overlap callback.
- **No possession overlap fires while puck is carried** — the puck collider in `GameScene` already has the `() => !this.puckCarried` process callback. Add an equivalent guard for `OPP_CARRY`: skip the overlap pickup callback when `sharedState.possession === PossessionState.OPP_CARRY`.
