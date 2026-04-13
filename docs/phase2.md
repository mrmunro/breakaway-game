# Breakaway — Phase 2: Offense/Attack ("The Advantage Phase")
# Use this file when implementing Phase 2 enemy AI, wave logic, and scoring.
# Also load: ARCHITECTURE.md (coordinate system, FSM), controls.md, CONSTANTS.md, rink.md (track definitions)

## Overview
- Single-end ice. Offensive zone only. Opposition goal at the top of screen (`OPP_GOAL_MOUTH_Y`, y=86).
- Player 1 attacks from below, playing bottom-to-top (coordinate system unchanged).
- **Blue line at y=641 — near the bottom of the canvas.** Player 1 enters Phase 2 by crossing this line upward. It is the last landmark before the offensive zone.
- Player's own goal is off-screen below — **no goal to defend, no lives at risk** in Phase 2.
- **3 tracks** in Phase 2: left winger (Track 3 — Office Hours), centre forward (Track 4), right winger (Track 5). See `rink.md` for path definitions.
- With Player 1, this gives **4 attackers** on the ice simultaneously.
- **5 outfield defenders + 1 netminder** in Phase 2. Netminder present from Phase 2 onward; not present in Phase 1.
- 5 waves. Phase ends when all 5 waves complete. Transition to Phase 3 via fade.

## Phase 2 Tracks
Three tracks cover the offensive zone. All start just below the opposition blue line (y≈220) and extend upward into the zone. See `rink.md` for full path definitions and Phaser code.

| Track | Role | End position | Notes |
|---|---|---|---|
| Track 3 | Left Winger | (240, 12) — behind goal, centre | **Office Hours track** — triggers when t≥0.98 |
| Track 4 | Centre Forward | (240, `OPP_CREASE_Y + 15`) — in front of crease | Straight down the slot; highest-percentage shooting position |
| Track 5 | Right Winger | (330, 12) — right corner behind goal | Slight leftward curve; stays in corner for passing lanes |

**P2 key bindings in Phase 2:** key 1 = Track 3 (left winger), key 2 = Track 4 (centre), key 3 = Track 5 (right winger). ←/→ arrows cycle between them.

**On zone clear by opposition:** the Track 4 centre forward (not leftmost — see correction below) auto-moves to blue line (y=213) to receive the new puck. Flipper activates automatically at y=213.

**Passing lanes:** Track 3 (left, behind goal) ↔ Track 4 (slot) ↔ Track 5 (right corner). Player 1 can receive from any position. All three tracks align in Y at their endpoints (y=12), enabling wrap-around plays between the wingers.

## Netminder
The netminder moves laterally only (Y fixed at `NETMINDER_Y = 45`), tracking the puck's X position. It never leaves the crease area (`NETMINDER_X_MIN = 175` to `NETMINDER_X_MAX = 305`). It uses smooth tracking (`NETMINDER_REACTION_LERP = 0.06`) which creates a natural reaction delay — a fast cross-ice shot can beat it. See `CONSTANTS.md` for all netminder values.

```typescript
// In update() — netminder lateral tracking
const targetX = Phaser.Math.Clamp(puck.x, NETMINDER_X_MIN, NETMINDER_X_MAX);
netminder.x = Phaser.Math.Linear(netminder.x, targetX, NETMINDER_REACTION_LERP);
```

The netminder is a static `Arcade.StaticBody` (does not move via physics — position set directly). It has the same width as a standard opposition sprite (`OPP_BODY_SIZE = 20 px`) making it possible but difficult to shoot around.

## Opposition Behaviour
**5 outfield defenders** use formation AI. The netminder is separate and always present. All outfield players share the sprint model: within `OPP_SPRINT_RANGE` (120 px) of Player 1 or the puck, they accelerate to `OPP_SPRINT_VELOCITY` (480 px/s).

- Semi-free movement defending their goal at the top of screen.
- Aim to close passing lanes between Player 1 and track teammates.
- May break formation to:
  - Intercept a pass when the puck is within range
  - Check Player 1
- On puck possession:
  - Pass to a teammate to maintain possession
  - Attempt to clear the puck from the zone (if space exists)
- On successful zone clear (**puck exits canvas bottom, y > 854**):
  - Player 1 multiplier reduced by 1; score deduction applied
  - The Track 4 centre forward auto-moves to the blue line (y=213) to receive the new puck (flipper activates automatically) — see Phase 2 Tracks section
  - New attack wave starts

## Player 1 in Phase 2
- Free movement (WASD / arrows) — same as Phase 1.
- Shoots with X key (velocity-vector model — same as Phase 1).
- Flipper transfers to Player 2 in multiplayer; Player 1 retains it in single player.
- Goal: score as many goals as possible per wave.

## Player 2 in Phase 2 (Multiplayer)
Controls track teammates. Objectives:
- Pass to Player 1 to create goal-scoring opportunities
- Prevent pucks from escaping the zone (keep attack wave going)
- Position the track teammate behind the opposition goal to trigger **Office Hours** bonus

## Attack Wave End Conditions
A wave ends when ANY of:
- Opposition successfully clears puck from zone (exits bottom of screen) — NOT during Office Hours
- An Office Hours bonus completes (all 4 pucks scored or cleared)
- 2-minute countdown completes (Phase 3 only — Phase 2 has no timer)

## Phase 2 Opposition Formations

Three defensive formations. All use 5 defenders. Wave sequence: `waveIndex % 3` — Collapsing Box → 2 Lines → Zones → repeat.

These same formations are used in Phase 3 when `activeEnemyMode = DEFEND`.

**Shared geometry reference:**
```
Goal mouth:    OPP_GOAL_MOUTH_Y (86),  centred x=240,  mouth width 100px (x=190–290)
Crease edge:   OPP_CREASE_Y (160)
Back line Y:   FORM_BACK_Y (OPP_BLUE_LINE_Y − 32 → 181)
Blue line:     y=213
Left post out: x=182  →  left front/back start at x=155  (just outside post)
Right post out:x=298  →  right front/back start at x=325 (just outside post)
```

**Shared pressing rule (all formations):** If Player 1 or Player 2 is carrying the puck and enters a defender's **pressing radius** (`PRESS_RADIUS = 80px`), the nearest available defender breaks formation and presses toward the puck carrier. Only one defender presses at a time per formation. Pressed defender returns to formation start position on losing puck contact.

---

### Formation 1 — Collapsing Box

**Starting positions:**
| Player | Role | Start position |
|---|---|---|
| Left Front | Wide defender | (155, `OPP_CREASE_Y`) — outside left post, crease line |
| Right Front | Wide defender | (325, `OPP_CREASE_Y`) — outside right post, crease line |
| Centre | Point blocker | (240, `FORM_CENTRE_Y`) — centre ice, just ahead of crease |
| Left Back | Corner defender | (155, `FORM_BACK_Y`) — outside left post, below blue line |
| Right Back | Corner defender | (325, `FORM_BACK_Y`) — outside right post, below blue line |

**Box structure:**
```
y=OPP_CREASE_Y: [LF x=155] ............... [RF x=325]     ← crease line
y=FORM_CENTRE_Y:        [Centre x=240]
y=FORM_BACK_Y: [LB x=155] ............... [RB x=325]     ← back line
```

**Collapse behaviour:** as puck advances toward goal (lower y), all four box players converge inward and upward toward the goal posts. Centre tracks puck Y on the x=240 axis.

```typescript
const COLLAPSE_START_Y = OPP_BLUE_LINE_Y;  // y=213 — box is open
const COLLAPSE_END_Y   = OPP_GOAL_MOUTH_Y; // opposition goal mouth — box fully closed

// Collapse amount: 0 = open (puck at blue line), 1 = closed (puck at goal)
const collapseT = Phaser.Math.Clamp(
  1 - (puck.y - COLLAPSE_END_Y) / (COLLAPSE_START_Y - COLLAPSE_END_Y),
  0, 1
);

// Each player lerps from start to collapsed target
const positions = {
  leftFront:  lerpVec2({ x: 155, y: OPP_CREASE_Y }, { x: 182, y: OPP_GOAL_MOUTH_Y + 54 }, collapseT),
  rightFront: lerpVec2({ x: 325, y: OPP_CREASE_Y }, { x: 298, y: OPP_GOAL_MOUTH_Y + 54 }, collapseT),
  leftBack:   lerpVec2({ x: 155, y: FORM_BACK_Y }, { x: 182, y: OPP_CREASE_Y }, collapseT),
  rightBack:  lerpVec2({ x: 325, y: FORM_BACK_Y }, { x: 298, y: OPP_CREASE_Y }, collapseT),
};

// Centre tracks puck Y, clamped between crease front and back line Y
const centreY = Phaser.Math.Clamp(puck.y + 20, FORM_CENTRE_Y, positions.leftBack.y - 5);
positions.centre = { x: 240, y: centreY };
```

Fully collapsed target positions converge onto the goal posts (x=182/298) at the crease line and post height — creating a wall that seals off the goal mouth.

---

### Formation 2 — 2 Lines

**Starting positions:**
| Player | Role | Start position |
|---|---|---|
| Left Front | Front line | (155, `OPP_CREASE_Y`) |
| Centre Front | Front line | (240, `OPP_CREASE_Y`) |
| Right Front | Front line | (325, `OPP_CREASE_Y`) |
| Left Back | Back line | (155, `FORM_BACK_Y`) |
| Right Back | Back line | (325, `FORM_BACK_Y`) |

**Line structure:**
```
y=OPP_CREASE_Y: [LF x=155] [CF x=240] [RF x=325]    ← front line (3 players)
y=FORM_BACK_Y: [LB x=155] ........  [RB x=325]     ← back line (2 players)
```

**Movement rules:**

*Front line (3 players — move together as a unit):*
- Moves forward/backward (Y axis only) tracking puck Y.
- `frontLineY` is clamped: `min = OPP_CREASE_Y` — cannot advance past crease; `max = backLineY - 5` — cannot overlap back line.
- All three players maintain their starting X offsets (155, 240, 325) while sharing the same Y.

*Back line (2 players — move together as a unit):*
- Moves forward/backward (Y) AND laterally (X) tracking puck.
- `backLineY` clamped: `min = OPP_CREASE_Y` (cannot advance past front line start); `max = OPP_BLUE_LINE_Y (213)`.
- `backLineCentreX` tracks puck X with a lag, clamped: `min = 130; max = 350` — keeps both players within the zone.
- Left back: `x = backLineCentreX - 85`; right back: `x = backLineCentreX + 85`. Both clamped to boards.

**Non-overlap constraint:** Back line cannot advance beyond where the front line started (`OPP_CREASE_Y`). Front line cannot retreat behind the back line's current Y. This creates a pincer that compresses when the puck is deep, expands when it retreats.

```typescript
// Back line movement (updated each frame)
const backLineTargetY = Phaser.Math.Clamp(puck.y + BACK_LINE_Y_OFFSET, OPP_CREASE_Y, OPP_BLUE_LINE_Y);
backLineY = Phaser.Math.Linear(backLineY, backLineTargetY, 0.04); // smooth follow

const backLineCentreTarget = Phaser.Math.Clamp(puck.x, 130, 350);
backLineCentreX = Phaser.Math.Linear(backLineCentreX, backLineCentreTarget, 0.03);

// Front line movement — cannot go below back line
const frontLineTargetY = Phaser.Math.Clamp(puck.y + FRONT_LINE_Y_OFFSET, OPP_CREASE_Y, backLineY - 5);
frontLineY = Phaser.Math.Linear(frontLineY, frontLineTargetY, 0.05);
```

`BACK_LINE_Y_OFFSET = 40`, `FRONT_LINE_Y_OFFSET = 10` — tunable. These determine how far behind the puck each line positions itself.

---

### Formation 3 — Zones

**Starting positions:** identical to Collapsing Box.

| Player | Zone centre | Zone radius | Coverage area |
|---|---|---|---|
| Left Front | (155, `OPP_CREASE_Y`) | 80 px | Left crease + left corner |
| Right Front | (325, `OPP_CREASE_Y`) | 80 px | Right crease + right corner |
| Centre | (240, `FORM_CENTRE_Y`) | 65 px | Slot / crease mouth |
| Left Back | (155, `FORM_BACK_Y`) | 100 px | Left channel + corner behind goal line |
| Right Back | (325, `FORM_BACK_Y`) | 100 px | Right channel + corner behind goal line |

Adjacent zones overlap: distance between Left Front (155) and Centre (240) = 85px; combined radii (80+65 = 145px) — overlap of ~60px. No gaps in coverage between players.

**Zone patrol behaviour:** each defender moves toward the puck when it enters their zone radius. When the puck leaves, they return to their zone centre at `ZONE_RETURN_SPEED`.

```typescript
interface ZoneDefender {
  centre:  Phaser.Math.Vector2;  // starting / home position
  radius:  number;
  sprite:  Phaser.GameObjects.Sprite;
}

function updateZoneDefender(def: ZoneDefender, puck: Phaser.Math.Vector2): void {
  const distToPuck = Phaser.Math.Distance.BetweenPoints(def.sprite, puck);

  if (distToPuck < def.radius) {
    // Puck is in zone — move toward puck
    scene.physics.moveToObject(def.sprite, puck, ZONE_CHASE_SPEED);
  } else {
    // Puck outside zone — drift back to zone centre
    scene.physics.moveToObject(def.sprite, def.centre, ZONE_RETURN_SPEED);
  }

  // Office exclusion — back defenders cannot enter area behind goal centre
  enforceOfficeExclusion(def.sprite);
}

const OFFICE_EXCLUSION_CENTRE = new Phaser.Math.Vector2(240, 12);
const OFFICE_EXCLUSION_RADIUS = 55; // px — keeps defenders clear of the "office"

function enforceOfficeExclusion(sprite: Phaser.GameObjects.Sprite): void {
  const dist = Phaser.Math.Distance.Between(
    sprite.x, sprite.y,
    OFFICE_EXCLUSION_CENTRE.x, OFFICE_EXCLUSION_CENTRE.y
  );
  if (dist < OFFICE_EXCLUSION_RADIUS) {
    // Push sprite back along the vector away from office centre
    const angle = Phaser.Math.Angle.Between(
      OFFICE_EXCLUSION_CENTRE.x, OFFICE_EXCLUSION_CENTRE.y,
      sprite.x, sprite.y
    );
    sprite.setPosition(
      OFFICE_EXCLUSION_CENTRE.x + Math.cos(angle) * OFFICE_EXCLUSION_RADIUS,
      OFFICE_EXCLUSION_CENTRE.y + Math.sin(angle) * OFFICE_EXCLUSION_RADIUS
    );
    (sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
  }
}
```

**Why the office is naturally safe:** The left/right back defenders are at (155/325, `FORM_BACK_Y`). Distance to office (240, 12) is ~158px — outside their 100px zone radius. Without active movement toward the puck pulling them centrally, they cannot reach the office naturally. The `enforceOfficeExclusion` function is a safety net for cases where pressing pulls a back defender through the central channel.

**Zone overlap enables coordinated coverage:** when the puck moves through the overlap region between two defenders' zones, both track it — creating a pincer effect without explicit formation logic.

---

### Phase 2 Wave Sequence
```typescript
const PHASE_2_FORMATIONS = ['COLLAPSING_BOX', 'TWO_LINES', 'ZONES'];
// Access: PHASE_2_FORMATIONS[waveIndex % PHASE_2_FORMATIONS.length]
// Wave 1: Collapsing Box, Wave 2: 2 Lines, Wave 3: Zones, Wave 4: Collapsing Box, Wave 5: 2 Lines
```

Wave sequence: same recycling rule as Phase 1 — `waveIndex % formations.length`.

## Checking in Phase 2 (Player 1 Attacked)
When opposition checks Player 1:
- Player 1 knocked over + stunned for 1 second
- Player 1 loses puck possession (puck runs free)
- If Player 1 was NOT in possession: puck morphs into a **Power Play puck**

**Power Play puck rules:**
- Either Player 1 or Player 2 (via track teammate flipper) can collect to trigger power play
- **Penalty Kill:** the **centre defender** (position x=240, `FORM_CENTRE_Y` ≈ 175) is removed from the ice. Remaining 4 defenders switch to **Collapsing Box without a centre** (4-player variant: LF, RF, LB, RB only).
- Scoring with the power play puck: ×2 multiplier, ends the power play
  - Removed centre defender returns; opposition resets to the current wave's formation
- Power play ends ONLY when a goal is scored — it ends the attack wave
- Stacking prevention: if a power play puck is already active, Player 1 being checked = stun only

**Track teammate vs opposition collision (Phase 2):**
- Opposition player loses the collision and spins off (as per checking rules)
- Spin breaks on collision with: another opposition player, boards, goals, Player 1, any track teammate
- After second collision: opposition player attempts to return to formation

## Office Hours Bonus
Triggered when **Track 3 (Left Winger)** reaches `t≥0.98` — position (240, 12), directly behind the opposition goal. This is the only track that reaches behind the goal at centre; Tracks 4 and 5 cannot trigger Office Hours.
- Track 3 teammate is fully game-controlled for the duration (even if Player 2 is present)
- Stays at end-of-track position (240, 12) until all Office Hours pucks expire
- Auto-uses flipper on pucks within range
- Fires 4 pucks: one per second, 2 to the left of goal mouth, 2 to the right
- Each Office Hours puck: standard Arcade Physics body, scored normally
  - Scoring one does NOT end the attack wave; removes that puck from play
  - Can be cleared from zone (not replaced)
- Normal puck remains in play during Office Hours — if it exits the zone, the wave ends
- Bonus ends when all 4 Office Hours pucks are scored or cleared

**Mutual exclusion:** `bonusActive = true` during Office Hours. Breakaway cannot trigger while Office Hours is active.

## Scoring (Phase 2)
Check/ricochet scoring is identical to Phase 1 (see `CONSTANTS.md`). Goals and zone-specific events:

| Action | Base score | Multiplier effect |
|---|---|---|
| Goal (normal) | 1000 | +1 |
| Goal from Office Hours pass | 1500 | +1 |
| Office Hours auto-goal (no assist) | 800 | — |
| Power play goal | 1000 | ×2 |
| Breakaway goal | 3000 | ×3 |
| Zone clear by opposition | −500 | −1 (floor ×1) |
| Wave clear (no zone clear this wave) | 750 × mult | — |

The multiplier carries over from wave to wave within Phase 2. Stack ricochets and checks early in a wave to build the multiplier, then cash in with goals. A Power Play immediately after a chain check sequence is the highest single-wave scoring opportunity.

All multipliers reset at the Phase 2 → Phase 3 transition.

## Goalpost & Board Collision Scoring (Phase 2)
Identical rules to Phase 1 — see `phase1.md`. Applied to the opposition goal at the top (`OPP_GOAL_MOUTH_Y`).

Key Phase 2 specifics:
- Player 1 can be knocked into the opposition goalposts by opposition checks. Result: 1 s stun, no self-score.
- Puck rebounds off back of opposition net (y=56) stay in play — opposition may clear them.
- Opposition player knocked into their own goalpost after a check: 200 pts; spin continues.
- Spinning opposition hitting their own goalpost: 300 pts; chain scoring applies.

There is no player-goal (it is off-screen below) so player-goal post collisions cannot occur in Phase 2.
