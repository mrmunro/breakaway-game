# Breakaway — UI: Title Screen, End Screen, HUD & Portal System
# Use this file when implementing TitleScene, end screen overlay, HUD, or Vibeverse portal.
# Also load: multiplayer.md (room lifecycle), ARCHITECTURE.md (scene order), CONSTANTS.md

## Scene Order
```
BootScene (1 frame) → PreloadScene (silent) → TitleScene
```
Competition rule: **no loading screen visible to player**. `PreloadScene` completes silently before `TitleScene` appears.

---

## Shoot-to-Choose Mechanic (Title Screen & End Screen)

**There is no "Start Game" button.** All Player 1 decisions — start a game, enter the Vibeverse, return to a previous game — are made by **shooting a puck into a labelled goal net**.

This unifies the mechanic across all screens: the same action (aim, shoot) that Player 1 uses throughout gameplay is the same action used to navigate. No mouse clicks, no UI buttons for Player 1.

### Title Screen Nets (arranged horizontally near the bottom of the canvas)

| Net | Position | Label | Trigger condition |
|---|---|---|---|
| Return portal | Left — x=100, y=780 | "RETURN TO [hostname]" | Only shown if `?ref=` present in URL |
| Start game | Centre — x=240, y=780 | "SHOOT TO START" | Always shown |
| Vibeverse portal | Right — x=380, y=780 | "VIBEVERSE" | Always shown |

Each net has a puck auto-spawned directly in front of it (y=750 for all three). Player 1 spawns at centre ice (x=240, y=427) on normal load and skates toward their chosen net.

**Name validation on Start net:** if Player 1 shoots into the Start net without having entered a name, the goal does not trigger — instead a `SCORE_UPDATE`-style floating text appears: `"Enter your name first!"`. The puck rebounds normally. Once a name is entered, the same shot triggers `startGame()`.

```typescript
// On puck overlap with Start net mouth zone:
function onStartNetScore(): void {
  const name = (document.getElementById('name-input') as HTMLInputElement).value.trim();
  if (!name) {
    showFloatingText(240, 700, 'Enter your name first!', 0xff4444);
    return;
  }
  startGame(name);
}
```

**Portal nets on the title screen** use the existing portal trigger logic (see Portal System section). The Return portal net is only rendered if `?ref=` was detected on TitleScene load.

### End Screen Nets

| Net | Position | Label |
|---|---|---|
| Return to Title | Centre — x=180, y=750 | "PLAY AGAIN" |
| Vibeverse portal | Right — x=340, y=750 | "VIBEVERSE" |

Pucks auto-spawn in front of each net when the end screen overlay appears. Colyseus room stays open; Player 2 remains connected when Player 1 returns to title.

---

## Title Screen

### Player 1 View (Room Creator)
- Game title + brief flavour text
- **Player 1 name entry** (DOM text input — required before Start net triggers)
- **Room code display** — large and prominent (e.g. `ROOM CODE: A3KF`)
- **P2 join status:** "Waiting for Player 2…" → Player 2 name + "✓ Ready" (live via Colyseus state)
- Controls reference (brief key bindings)
- **No "Start Game" button** — Player 1 shoots the Start net to begin (see Shoot-to-Choose above)

### Player 2 View (Room Joiner)
- Game title
- Player 2 name entry field
- Room code entry field (4-char code from Player 1)
- **"Join Game" button** — P2 uses a button (they are joining a lobby, not making a gameplay choice); disabled until both fields filled
- Post-join: shows "Waiting for Player 1 to start…"

### Single Player
Same as Player 1 view. Room code still displayed (P2 can join any time). Player 1 shoots the Start net to begin.

### Player 1 Spawn on Title Screen
- **Normal load:** Player 1 spawns at centre ice (x=240, y=427) with full movement.
- **Incoming portal arrival** (`?ref=` in URL): Player 1 spawns at return portal net position via arrival animation (see Portal section).

### Background Animation (Post-Prototype — Deferred)
Looped silent animation of a Breakaway being triggered and scored, at reduced opacity behind the UI layer. **Defer until working gameplay prototype exists.**

---

## End Screen

### Trigger
`GAME_OVER` event → overlay appears on top of GameScene ice (ice remains visible beneath). Player 1 retains full movement on the ice.

### Score Calculation Sequence (skippable — any key/tap jumps to final score)
1. **"GAME OVER"** title with brief screen flash
2. Phase scores appear one at a time: Phase 1 total → Phase 2 total → Phase 3 total
3. **Multiplier application:** active multipliers visually applied to running total (count-up + Juice SFX)
4. **Final score** — large, centred, celebratory particle burst
5. Player name + final score shown as result card

### Post-Score Actions
No buttons. Player 1 shoots a net to choose (see Shoot-to-Choose above). End screen nets appear after the score sequence completes (or after skip).

---

## HUD — Score Flash Display

The running total score flashes into view whenever points are being added or multiplied. It is **hidden at all other times** — this means it will be visible for most of an active scoring chain and invisible during quiet periods.

### Position (changes per phase)
| Phase | Position | Notes |
|---|---|---|
| Phase 1 — Defense | x=240, y=228 | Just below the blue line (y=213), inside the defensive zone |
| Phase 2 — Attack | x=240, y=626 | Just above the blue line (y=641), inside the offensive zone |
| Phase 3 — Full Ice | x=240, y=412 | Just above the centre line (y=427) |

The position updates on each phase transition (same BitmapText object, repositioned).

### Behaviour
```typescript
const scoreDisplay = scene.add.bitmapText(240, 228, 'arcade', '0', 32)
  .setOrigin(0.5)
  .setAlpha(0)
  .setDepth(100); // above all game objects

let scoreHideTimer: Phaser.Time.TimerEvent | null = null;

function onScoreUpdate(newTotal: number): void {
  scoreDisplay.setText(newTotal.toLocaleString());
  scoreDisplay.setAlpha(1);

  // Pulse: scale 1 → 1.4 → 1 on each score event
  scene.tweens.add({
    targets:  scoreDisplay,
    scaleX:   1.4, scaleY: 1.4,
    duration: 80,
    yoyo:     true,
    ease:     'Quad.Out',
  });

  // Reset hide timer — score stays visible for SCORE_DISPLAY_LINGER after last event
  if (scoreHideTimer) scoreHideTimer.destroy();
  scoreHideTimer = scene.time.delayedCall(SCORE_DISPLAY_LINGER, () => {
    scene.tweens.add({ targets: scoreDisplay, alpha: 0, duration: SCORE_DISPLAY_FADE });
  });
}

// Call onScoreUpdate(total) from every score-awarding event
```

`SCORE_DISPLAY_LINGER = 1500 ms`, `SCORE_DISPLAY_FADE = 800 ms` — tunable.

---

## HUD — Goals Scoreboard

A persistent compact scoreboard always visible at the top-centre of the canvas. Shows goals scored for and against, incrementing in real time.

### Position
x=240, y=8 — top-centre, small and unobtrusive. Uses BitmapText at a smaller size than the score flash.

### Format
```
  YOU  2 — 1  OPP
```
Left value = `goalsFor` (goals scored by Player 1's team). Right value = `goalsAgainst` (goals scored by opposition — each one also costs a life in Phase 1 and Phase 3). In Phase 2 `goalsAgainst` does not increment (no opposition goal possible).

```typescript
const goalsBoard = scene.add.bitmapText(240, 8, 'arcade', 'YOU  0 — 0  OPP', 16)
  .setOrigin(0.5, 0)
  .setDepth(100);

function updateGoalsBoard(goalsFor: number, goalsAgainst: number): void {
  goalsBoard.setText(`YOU  ${goalsFor} — ${goalsAgainst}  OPP`);

  // Brief flash on the side that just scored
  scene.tweens.add({
    targets:  goalsBoard,
    alpha:    0.2,
    duration: 80,
    yoyo:     true,
    repeat:   2,
  });
}
```

`updateGoalsBoard` is called from:
- `GOAL_SCORED` event (Player 1's team) → `goalsFor++`
- `LIFE_LOST` event (opposition goal in Phase 1/3) → `goalsAgainst++`

The goals scoreboard persists across all three phases and the end screen (where it shows the final tally as part of the result card).

## Portal System (Vibeverse — Competition Optional Feature)

### Concept
Shooting a puck into the green portal net navigates Player 1's browser to `http://portal.pieter.com`.
This is a simple `window.location.href` redirect — no complex implementation required.

**Only Player 1 can trigger the portal.**
On trigger:
1. Server broadcasts `sessionTerminated`
2. Player 2's client returns to title screen
3. Player 1's browser navigates to portal URL

### Portal Net Placement
| Screen | Portal net position | Puck spawn |
|---|---|---|
| Title screen | Bottom of layout | Spawns automatically on scene load |
| End screen | On overlay | Spawns when overlay appears |
| Return portal (if `?ref=` present) | Second net on title screen | Second puck spawns automatically |

Portal puck rules:
- Standard Arcade Physics body
- Player 1 uses normal movement + X key to shoot
- If puck is shot wide or off-screen: respawns after **3 seconds**
- Net glows/pulses when puck is within aim range (visual hint)
- Portal pucks do NOT affect score, multipliers, or game state
- Single collision trigger on net mouth

### Outgoing Portal
```typescript
function triggerOutgoingPortal(playerName: string): void {
  const params = new URLSearchParams({
    username: playerName,
    color:    'white',                // Breakaway home team colour
    speed:    '10',                   // fixed non-zero value
    ref:      window.location.origin, // enables return portals at destination
  });
  window.location.href = `http://portal.pieter.com?${params.toString()}`;
}
```
3D-specific params (`speed_x/y/z`, `rotation_x/y/z`, `avatar_url`) are NOT sent.

### Incoming Portal Detection
Detect `?username` and `?ref` in URL on `TitleScene` create():

```typescript
const params   = new URLSearchParams(window.location.search);
const username = params.get('username');
const refUrl   = params.get('ref');

if (username) nameInput.value = username; // pre-fill name field

if (refUrl) {
  showReturnPortalNet(refUrl);   // render second portal net
  playPortalArrivalAnimation();  // spawn Player 1 from portal
} else {
  spawnPlayer1AtCentreIce();     // normal title screen load
}
```

### Portal Arrival Animation
Triggered when `?ref=` is present. Non-blocking — Player 1 has full input throughout.

| Step | Action | Duration |
|---|---|---|
| 1 | Green `Graphics` circle scales from 0 at return portal net position | 400 ms (`Back.Out` ease) |
| 2 | Player 1 spawns at circle centre at scale 0.2, tweens to scale 1 | 300 ms (`Quad.Out` ease) |
| 3 | Player 1 slides forward from net (`setVelocity(0, -PORTAL_ENTRY_SPEED)`) | — |
| 4 | Portal puck spawns at circle centre 300 ms after player, same velocity direction × 0.7 | delay 300 ms |
| 5 | Green circle fades alpha 1→0 then destroys | 400 ms |

```typescript
function playPortalArrivalAnimation(): void {
  const net    = getReturnPortalNetPosition(); // {x, y} of net mouth
  const circle = scene.add.graphics();
  circle.fillStyle(0x00ff88, 0.6);
  circle.fillCircle(net.x, net.y, 0);          // radius 0 start
  scene.tweens.add({
    targets: circle, scaleX: 60, scaleY: 60,   // tune scaleX/Y to net size
    duration: 400, ease: 'Back.Out',
    onComplete: () => {
      player1.setPosition(net.x, net.y).setScale(0.2);
      scene.tweens.add({ targets: player1, scale: 1, duration: 300, ease: 'Quad.Out' });
      player1.body.setVelocity(0, -PORTAL_ENTRY_SPEED);
      scene.time.delayedCall(300, () => {
        portalPuck.setPosition(net.x, net.y);
        portalPuck.body.setVelocity(0, -PORTAL_ENTRY_SPEED * 0.7);
      });
      scene.tweens.add({ targets: circle, alpha: 0, duration: 400,
        onComplete: () => circle.destroy() });
    },
  });
}
```

### Return Portal Net
If `?ref=` is present: show a second portal net labelled "Return to [ref hostname]".
Shooting the portal puck into it redirects to `refUrl` directly (not via portal.pieter.com), appending `ref=window.location.origin`.

### Params Reference
| Param | Value | Notes |
|---|---|---|
| `username` | Player 1's name | From title screen name field |
| `color` | `white` | Fixed — home team colour |
| `speed` | `10` | Fixed — arbitrary non-zero value |
| `ref` | `window.location.origin` | Enables destination game to add return portal |
