# Breakaway — Phase 1: Defense ("The Deny Phase")
# Use this file when implementing Phase 1 enemy AI, wave logic, and checking.
# Also load: ARCHITECTURE.md (coordinate system, FSM), controls.md (checking trigger), CONSTANTS.md, rink.md (track definitions)

## Overview
- Single-end ice. Defensive zone only. Player's goal at the bottom of screen (`PLAYER_GOAL_MOUTH_Y` = **798** — see `client/src/constants.ts`).
- Opposition attacks from top of screen downward toward the player goal.
- Player 1 plays bottom-to-top (W/↑ = toward opposition). Coordinate system never changes.
- **`OPP_BLUE_LINE_Y` (213)** — near the top of the canvas; opponents enter the zone by crossing this line downward (toward larger Y). **`PLAYER_BLUE_LINE_Y` (641)** — player defensive-zone blue line; Umbrella perimeter anchors sit just inside this line toward the player goal (see Umbrella implementation below).
- **3 tracks** in Phase 1: **2 defensive rods** (vertical paths) plus **1 P1 netminder** (horizontal path in front of the player goal). See `rink.md` for path definitions and movement implementation.
- **5 waves** (`PHASE_1_WAVES`). Lose a life on each opposition goal. Lives pool is shared with Phase 3.
- Phase ends when all 5 waves are complete. Transition to Phase 2 via fade (see ARCHITECTURE.md).

## Phase 1 Tracks
Two defensive tracks modelled on Stiga Playoff Hockey defensive layout run from behind the player goal upward to just before the blue line. A third track places the **P1 netminder** on a horizontal line just in front of the player goal mouth. Track position uses path-following (`t` value 0→1); see `rink.md` for full implementation.

| Track | Side | X range | Y range | Shape |
|---|---|---|---|---|
| Track 1 — Right Defender | Right of goal | x=352 (fixed) | y=846 → y=648 | Straight |
| Track 2 — Left Defender | Left of goal | x=128 → x=175 | y=846 → y=648 | Curved rightward near blue line |
| P1 netminder | In front of player goal | post centres ±10 px (`P1_NETMINDER_TRACK_X_MIN` … `P1_NETMINDER_TRACK_X_MAX`) | fixed `P1_NETMINDER_TRACK_Y` | Straight horizontal |

**Track 1** covers the right channel. Positioned one-third of the way from the right goalpost to the right board. Blocks right-side shots and cross-ice passes when positioned low.

**Track 2** covers the left channel with extended reach. Starts one-third from the left goalpost to the left board. Runs straight until approximately y=720 then curves rightward, finishing at x=175 by y=648. The curve positions the teammate closer to the front-of-net centre at full extension — effective for deflecting shots across the crease.

**AI track behaviour:** Defensive tracks (1 and 2) use a lerp-smoothed `t` along the path, tracking the puck's **Y** position. The P1 netminder tracks the puck's **X** position laterally on its horizontal path (`TRACK_AI_LERP`). See `rink.md` — Track Movement section.

**P2 human control:** P2 selects a defensive track (key 1 or 2, or ←/→), then moves the selected teammate with ↑/↓. The unselected defensive track reverts to AI control. The P1 netminder track is AI-only until P2 bindings include it. Flipper activates with Space.

## Opposition Behaviour
**Always 5 outfield players. No opposition netminder in Phase 1** — the computer-controlled goalie at the far end appears from Phase 2 onward. The **player** goal is defended by Player 1, the two defensive track teammates, and the **P1 netminder** track sprite in front of the net. See `CONSTANTS.md` for speed values (`OPP_MAX_VELOCITY`, `OPP_SPRINT_VELOCITY`).

- Semi-free movement following Phaser.Paths set by formation/tactic.
- **Sprint trigger:** any opposition player within `OPP_SPRINT_RANGE` (120 px) of Player 1 or the puck accelerates to `OPP_SPRINT_VELOCITY` (480 px/s). Outside range: moves at `OPP_MAX_VELOCITY` (300 px/s).
- Pass quickly to create scoring opportunities at pre-configured positions.
- Defensive opposition players: move parallel to blue line only — do not advance into attacking zone.
- Forward opposition players: may break formation to collect puck IF puck is within specified range.
  - On collection: pass to a defensive teammate OR attempt shot if near pre-configured shooting positions.
  - If they cannot collect: return to formation starting position. Reset and restart.
- On Player 1 interception/turnover: ALL opposition return to formation start. New puck enters play.
- On Player 1 check: checked player enters spin state (see Checking section below).

## Puck Rules
- **Phase 1 — P1 shot first contact:** See **Wave End Conditions** above. Implementation note: opposition overlap is evaluated **before** boards/goals/teammates/P1 so a puck clipping an opponent and the boards in the same frame still counts as hitting the opponent first.
- Hard cap: **5 pucks maximum** in play simultaneously.
- If 5 pucks in play: opposition starts movement without puck, aiming to intercept/steal.
- If a puck escapes the zone (crosses blue line without a sprite possessing it):
  - A new opposition player skates in from the top at the puck's exit X position.
  - They collect the puck and pass to an opposition defenseman.
  - If opposition already holds a puck: the defenseman attempts a slapshot from the blue line.
- Pool management: use `Phaser.Physics.Arcade.Group` with hard limit of 5. On return to pool: `body.setEnable(false)`.

## Wave Sequence
Fixed order — no randomisation. Recycling via `waveIndex % formations.length`:

| Wave index | Formation |
|---|---|
| 0 | Umbrella |
| 1 | Overload |
| 2 | 1-3-1 Trap |
| 3 | Umbrella (recycled) |
| 4 | Overload (recycled) |

```typescript
// client/src/constants.ts — matches docs
export const PHASE_1_FORMATIONS = [
  'UMBRELLA',
  'OVERLOAD',
  'TRAP_131',
  'UMBRELLA',
  'OVERLOAD',
] as const;
// Access: PHASE_1_FORMATIONS[waveIndex % PHASE_1_FORMATIONS.length]
```

## Formations

### The Umbrella
- 3 attackers at the perimeter (blue line/half-boards)
- 2 near the crease
- Creates a wide arc — player must intercept from multiple angles

**Implemented (wave 0 only — `client/src/game/phase1OppositionUmbrella.ts`):**
- Five outfield skaters (`OPP_COUNT_OUTFIELD`): **perimeter** row at **`PHASE1_UMBRELLA_PERIM_Y`** = `PLAYER_BLUE_LINE_Y` + `PHASE1_UMBRELLA_PERIM_INSET_PX` (default **653**), lateral positions `FORM_LEFT_X`, `CENTRE_X`, `FORM_RIGHT_X` (world space includes `RINK_OFFSET_X`); **crease** pair at **`PHASE1_UMBRELLA_CREASE_Y`** (= `PLAYER_CREASE_Y` + optional offset), `POST_LEFT_CX` / `POST_RIGHT_CX`.
- Movement: Arcade circle bodies (`OPP_BODY_SIZE`), `OPP_THRUST` + `OPP_DRAG`, sprint cap via `OPP_SPRINT_RANGE` / `OPP_SPRINT_VELOCITY` / `OPP_MAX_VELOCITY`.
- Steering blends toward the **puck** and toward the role anchor: **`PHASE1_UMBRELLA_PUCK_CHASE_WEIGHT`** (default **0.62**) toward puck, remainder toward anchor — see `updatePhase1OppositionUmbrella` in the same module.
- Wired in `GameScene`: colliders with boards, goals, track teammates, Player 1, puck (puck collider skipped while carried); **checking** via P1–opposition overlap at `CHECK_THRESHOLD`, spin cap `MAX_SPINNING_ENEMIES`, chain checks, blue-line elimination, and ricochet scoring (Phase 1 MVP uses Arcade physics for spinning skaters; tween/server authority is the future multiplayer path per ARCHITECTURE.md).

### The Overload
- All attackers crowd one side of the ice
- Forces player into tight corner engagement
- Goal: force a turnover via sheer pressure in one zone

### The 1-3-1 Trap (boss wave)
- 1 lead forechecker
- 3 players spread across the middle
- 1 deep defender
- Neutral-zone setup that limits breakout lanes — acts as the phase's hardest wave

## Wave End Conditions
A wave ends when ANY of:
- Opposition scores (life lost; lives--; broadcast `LIFE_LOST` event)
- All opposition players eliminated:
  - **P1 direct shot (Phase 1 only):** When Player 1 **shoots** the puck (releases from carry), the puck is in a **first-contact** state until it overlaps something. If the **first** overlap is with an **opposition skater**, that skater is **eliminated** (same elimination scoring as other wave-clear paths). If the **first** overlap is with **anything else** (boards, goal frame, track teammates, Player 1 pickup, etc.), the first-contact state **ends** and play continues normally — the puck does not eliminate on later hits unless another rule applies (e.g. kill vs spinning). This rule does **not** apply in Phase 2+ unless explicitly ported.
  - Player 1 checks them into another opposition player (chain) or off-screen beyond the blue line, or other elimination rules in play
- Player 1 triggers **Breakaway** (see below)

## Checking Rules
Checking is auto-triggered — no button. Implemented as an Arcade Physics `overlap` callback:

```typescript
const CHECK_THRESHOLD = 250; // px/s — tunable constant

scene.physics.add.overlap(player1, oppositionGroup, (p1, opp) => {
  const spd = Math.hypot(p1.body.velocity.x, p1.body.velocity.y);
  if (spd >= CHECK_THRESHOLD) triggerCheck(p1, opp);
  // Below threshold: passive bump — no checking outcome
});
```

On check in Phase 1 (defense): checked opposition player enters **spin state**:
- Physics body continues moving (bounce off boards, goals, track teammates, other players)
- Each bounce/collision while spinning = additional score
- Spin ends when:
  - Spins into another opposition player (chain check — that player also spins)
  - Exits screen beyond the blue line
  - Player 1 shoots puck at them ("kill")
- Cap: max 3 spinning enemies simultaneously. When at cap, new checks trigger a 1-second stun-freeze instead.
- Spinning enemies use **Tweens** driven from server-broadcast positions — NOT physics bodies (keeps them out of broadphase).

## Breakaway Trigger (Phase 1)
Triggered when Player 1 receives a pass at or beyond the blue line from any teammate (track teammate or Player 2, game- or human-controlled), not blocked by an opposition defenseman.

On trigger:
1. `bonusActive = true`
2. **All track teammates are immediately removed from the ice.** Track sprites are hidden; physics bodies disabled.
3. **If Player 2 is present:** `p2FreeMovement = true` is broadcast to all clients. Player 2 becomes a second free-moving skater (arrow keys + Space to shoot). Player 1 starts with the puck.
4. Cinematic overlay appears
5. During cinematic: background swaps from defensive zone to offensive zone; all enemies cleared except opposition netminder; netminder spawns at top of screen
6. Cinematic ends: Player 1 positioned near bottom of offensive zone, still moving upward
7. `player1.body.setVelocity(0, -BREAKAWAY_BURST_SPEED)` fires
8. Timer pauses for Phase 3 (N/A in Phase 1)
9. On Breakaway sequence end: `bonusActive = false`; `p2FreeMovement = false`; track teammates reform at their Phase 1 start positions (t=0); wave ends

See `docs/ARCHITECTURE.md` — Coordinate System for full Breakaway transition sequence.

## Scoring (Phase 1)
See `CONSTANTS.md` — Scoring & Multiplier System for the full reference. Key values:

| Action | Base score | Multiplier effect |
|---|---|---|
| Puck interception | 100 | — |
| Check | 250 | +1 |
| Ricochet (each surface hit) | 150 | +1 |
| Opponent hits boards (spin) | 100 | +1 |
| Opponent hits goalpost (spin) | 200 | +1 |
| Shoot spinning opponent | 400 | +1 |
| Spinning opp hits goalpost | 300 | ×2 |
| Spinning opp hits back of net | 350 | ×2 |
| Chain check (spin-to-spin) | 400 | ×2 |
| Opponent elimination | 600 | — |
| Opponent elimination via chain | 600 | +2 |
| Wave clear (no life lost) | 500 × mult | — |
| Puck hits post | 50 | — |
| Puck hits back of net (rebound) | 25 | — |
| Breakaway goal | 3000 | ×3 |

Multiplier starts at ×1 per phase; **persists across all waves within the phase**. Every ricochet/spin adds to it — a long chain before a Breakaway goal can produce very large payoffs. See `CONSTANTS.md` for full multiplier rules.

## Goalpost & Board Collision Scoring
Every collision generates points — collisions are scoring opportunities, not just obstacles.

| Collision event | Points | Juice |
|---|---|---|
| Puck hits goalpost (either goal) | 50 | Post flashes red/white (100 ms); "clang" SFX; micro screen-shake |
| Puck hits back of net — rebounds out, no goal | 25 | Short SFX; puck stays in play |
| Opposition hits goalpost after check | 200 | Spin continues after impact |
| Spinning opposition hits goalpost | 300 | Chain bonus |
| Spinning opposition hits back of net | 350 | Rare — maximum chain reward |
| Opposition hits boards during spin | 100 | Spin continues |
| Player 1 hits goalpost | 0 | 1 s stun + SFX; no self-score |
| Player 1 hits boards | 0 | Speed clamp; no stun |

**Puck rebound from back of net:** puck does not score and does not end the wave — it rebounds at bounce=0.9 back into play. A misdirected shot that comes back out is an opportunity for a follow-up.

**Player 1 / goalpost collision:** Player 1 can be knocked into the goalposts by opposition checks or by their own momentum. Result is a 1-second stun only — identical to being checked. No self-scoring.

**Registering which post was hit:** Track left post vs right post vs crossbar separately so the Juice system can play the correct directional screen-shake and so chain analytics are possible.

## Power Play
- Triggered when Player 1 is checked while NOT possessing the puck (attack context — see Phase 2 for full rules).
- In Phase 1 (defense): Player 1 being checked = knocked over + stunned 1 second + loses puck possession (puck runs free).
- Power play stacking prevention: if a power play puck is already active, being checked again = stun only (no new power play puck).
