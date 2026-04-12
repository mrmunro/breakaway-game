# Breakaway — Phase 3: Full Ice ("The Third Period")
# Use this file when implementing Phase 3 zone-switching, timer, and combined AI.
# Also load: ARCHITECTURE.md, phase1.md (attack AI), phase2.md (defensive AI), CONSTANTS.md, rink.md (track definitions)

## Overview
- Full rink active. Player's goal bottom (`PLAYER_GOAL_MOUTH_Y`, y=798); opposition goal top (`OPP_GOAL_MOUTH_Y`, y=56).
- Player 1 has free movement across entire rink (bottom-to-top coordinate system unchanged).
- **Player 1 is the centre forward** in Phase 3 — Track 4 (Centre Forward) is removed. Player 1 covers the slot and neutral zone transitions.
- **4 tracks** active: Tracks 1, 2, 3, 5. See `rink.md` — Phase 3 Track Layout for full path definitions and `activeEnemyMode` clamp values.
- **2-minute countdown** from phase start. Timer is server-side.
- Lives still at risk — opposition scoring on player's goal = life lost.
- Phase ends on timer expiry OR lives = 0, whichever comes first.
- No win condition — Phase 3 is score maximisation. Final score = sum of all three phases.

## Phase 3 Tracks

| Track | Role | Range | Notes |
|---|---|---|---|
| Track 1 | Right Defender | (352, 846) → (352, 648) | Unchanged from Phase 1 |
| Track 2 | Left Defender + Neutral | (128, 846) → (215, 320) | Extended past centre line with rightward curve |
| Track 3 | Left Winger / Office Hours | (128, 220) → (240, 12) | Unchanged from Phase 2 |
| Track 5 | Right Winger (full rink) | (352, 641) → (330, 12) | Extended to start at player blue line |

**Player 1 role:** covers the centre lane (x≈190–290) across all zones — the slot in attack (y≈`OPP_CREASE_Y`–213), neutral zone transitions, and defensive positioning in front of the player's crease.

**Zone clear puck recipient (Phase 3):** Track 4 does not exist in Phase 3. When opposition clears the puck from the offensive zone during `DEFEND` mode, **Track 2** advances to intercept in the neutral zone (its Phase 3 max position at t=1.0, ≈215, 320). Track 2's Phase 3 extension was specifically designed to cover this role.

## Zone-Based Enemy Role Switching
The ice is divided by the two blue lines. Each frame, read `puck.y` and set `activeEnemyMode`:

```typescript
enum EnemyMode { ATTACK, CHASE, DEFEND }

function updateEnemyMode(puckY: number): EnemyMode {
  if (puckY > PLAYER_BLUE_LINE_Y)     return EnemyMode.ATTACK;  // puck in player's end (y > 641)
  if (puckY < OFFENSIVE_BLUE_LINE_Y)  return EnemyMode.DEFEND;  // puck in opp's end (y < 213)
  return EnemyMode.CHASE;                                         // puck in neutral zone
}
```

Pass `activeEnemyMode` to both enemy AI and track clamp logic each frame.

| Puck zone | `activeEnemyMode` | Enemy behaviour | AI reused from |
|---|---|---|---|
| Defensive zone (puck.y > 641) | `ATTACK` | Attack in formations toward player's goal | Phase 1 AI — Umbrella / Overload / 1-3-1 Trap |
| Neutral zone (213 < puck.y < 641) | `CHASE` | Simple seek toward puck; no formations | Minimal — new logic |
| Offensive zone (puck.y < 213) | `DEFEND` | Defend opposition goal in formation | Phase 2 AI — Collapsing Box / 2 Lines / Zones |

**5 outfield players + 1 netminder** are present throughout Phase 3. The netminder remains at `NETMINDER_Y = 45` tracking the puck laterally at all times.

**Possession-based behaviour:** the `activeEnemyMode` zone determines the strategy, but puck possession determines *urgency* within that strategy.

| Possession | Mode | Behaviour |
|---|---|---|
| Opposition has puck | DEFEND | Break from formation — advance puck toward y=641 (Player's blue line); attempt pass to a player ahead |
| Opposition has puck | CHASE / ATTACK | Continue attacking; shoot when near Player 1's crease |
| Player 1 / P2 has puck | DEFEND | Formation AI — defend goal in current defensive formation |
| Player 1 / P2 has puck | CHASE | Sprint toward puck; no formation |
| Player 1 / P2 has puck | ATTACK | Phase 1 attack formations targeting Player 1's goal |
| Loose puck | Any | Nearest opposition player breaks to collect; others hold position |

**Transition:** when opposition carries puck past y=641 downward, `activeEnemyMode` switches to `ATTACK` automatically (puck is now in player's defensive zone). Opposition picks up Phase 1 attack formations at the current formation index — no reset.

**Zone clear (puck exits canvas, y > 854):** same as Phase 2 — Track 2 advances to its Phase 3 max position (≈215, 320) to receive the new puck. New puck enters from top of screen.

**Formation continuity across zone switches:** when `activeEnemyMode` changes, the active formation index carries over — enemies do not reset on every zone change. The current formation continues with positions re-targeting to the new mode's behaviour.

**No discrete waves in Phase 3.** The wave clear bonus (`SCORE_WAVE_CLEAR_BONUS_P2`) does not apply. Scoring is continuous for the 2-minute duration.

## Track Clamp Logic in Phase 3
Each track's `maxT` updates when `activeEnemyMode` changes. Values are starting estimates — calibrate during playtesting. See `CONSTANTS.md` for the named constants.

```typescript
function applyTrackClamps(mode: EnemyMode, tracks: TrackState[]): void {
  const [t1, t2, t3, t5] = tracks; // indices match track numbers (track4 absent)
  switch (mode) {
    case EnemyMode.ATTACK:   // enemies attacking — tracks defend
      t1.maxT = T1_MAX_ATTACK;  // 1.0  — full defensive range
      t2.maxT = T2_MAX_ATTACK;  // 0.70 — held below centre line
      t3.maxT = T3_MAX_ATTACK;  // 0.0  — held at blue line start
      t5.maxT = T5_MAX_ATTACK;  // 0.33 — held near centre
      break;
    case EnemyMode.CHASE:    // puck in neutral — intermediate positions
      t1.maxT = T1_MAX_CHASE;   // 1.0
      t2.maxT = T2_MAX_CHASE;   // 0.70
      t3.maxT = T3_MAX_CHASE;   // 0.30
      t5.maxT = T5_MAX_CHASE;   // 0.50
      break;
    case EnemyMode.DEFEND:   // enemies defending — tracks attack
      t1.maxT = T1_MAX_DEFEND;  // 0.30 — retracted near player net
      t2.maxT = T2_MAX_DEFEND;  // 1.0  — full neutral zone reach
      t3.maxT = T3_MAX_DEFEND;  // 1.0  — full offensive range
      t5.maxT = T5_MAX_DEFEND;  // 1.0  — full offensive range
      break;
  }
  // minT is always 0.0 for all tracks
}
```

## Timer
- `phaseTimeRemaining: number` in Colyseus schema, decremented server-side each tick.
- Timer **pauses** when Breakaway cinematic overlay is active; resumes when cinematic ends.
- On `phaseTimeRemaining === 0`: server broadcasts `PHASE_END` → FSM transitions to `GAME_OVER`.
- Client displays countdown HUD reading from `phaseTimeRemaining`.
- No scene restart when timer expires — overlay appears on existing GameScene.

## Breakaway in Phase 3
Same trigger as Phase 1: pass received at or beyond the defensive blue line (y=641), moving upward. Can trigger in any `activeEnemyMode` — a Breakaway pass at the defensive blue line is equally valid whether the puck was in the neutral or defensive zone.

- During Breakaway: timer pauses (`bonusActive = true`).
- Background is already full-ice — no background swap needed.
- **All track teammates (Tracks 1, 2, 3, 5) are removed from the ice** for the duration. Sprites hidden; bodies disabled.
- **If Player 2 is present:** `p2FreeMovement = true` — P2 becomes a second free skater alongside Player 1 (same as Phase 1 Breakaway). Player 1 starts with the puck.
- All enemies except opposition netminder are cleared from the offensive zone.
- Player 1 momentum preserved; cinematic covers the enemy clear.
- On sequence end: timer resumes; `bonusActive = false`; `p2FreeMovement = false`; track teammates reform at their Phase 3 start positions.

## Office Hours in Phase 3
Triggered by Track 3 reaching `t≥0.98` — **only possible when `activeEnemyMode = DEFEND`** (puck in offensive zone). When mode is ATTACK or CHASE, `T3_MAX_ATTACK = 0.0` and `T3_MAX_CHASE = 0.30` cap Track 3 before it can reach the Office position. This is intentional: Track 3 should be in attack position only when the team is actually attacking.

- `bonusActive = true` for duration.
- Timer does **not** pause during Office Hours.
- Mechanics otherwise identical to Phase 2 Office Hours (4 pucks, 1/second, auto-flipper).
- On completion: `bonusActive = false`.

Both Breakaway and Office Hours are fully available in Phase 3. They occur at opposite ends of the ice and in different `activeEnemyMode` states, so their mutual exclusion (`bonusActive` flag) is rarely a practical constraint.

## Mutual Exclusion
`bonusActive: boolean` (Colyseus schema). Checked before triggering either bonus:
- If `bonusActive === true`: Breakaway and Office Hours cannot trigger.
- Set to `true` at sequence start; `false` at sequence end.

## Phase 3 End
On whichever comes first:
- `phaseTimeRemaining === 0` → server broadcasts `PHASE_END`
- `lives === 0` → server broadcasts `GAME_OVER`

Either event triggers the end screen overlay on top of the GameScene ice.
Final score = Phase 1 total + Phase 2 total + Phase 3 total.
