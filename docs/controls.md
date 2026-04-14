# Breakaway — Controls & Input
# Use this file when implementing input handlers, touch controls, or anything that reads player input.

## Core Principle: InputState Abstraction
All input handlers write to a single shared `inputState` object.
The game loop (`update()`) reads ONLY from `inputState`.
No platform-specific code ever appears inside `update()`.

```typescript
interface P1Input {
  moveVector:     Phaser.Math.Vector2; // normalised -1..1 on each axis
  shootKeyHeld:   boolean; // X / touch shoot — hold to charge, release to shoot (while carrying puck)
  flipperPressed: boolean;
}

interface P2Input {
  trackSelectDelta: number;              // -1 = left, 0 = none, +1 = right (track switching)
  trackMoveDelta:   number;              // -1 = back, 0 = none, +1 = forward (drives tVelocity — see Track Movement)
  flipperPressed:   boolean;
  // Breakaway free-movement mode (active only when p2FreeMovement = true)
  moveVector:       Phaser.Math.Vector2; // normalised -1..1; same semantics as P1
  shootPressed:     boolean;
}

// client/src/inputState.ts — initial values
const inputState = {
  p1: { moveVector: new Phaser.Math.Vector2(), shootKeyHeld: false, flipperPressed: false },
  p2: {
    trackSelectDelta: 0,
    trackMoveDelta: 0,
    flipperPressed: false,
    moveVector: new Phaser.Math.Vector2(),
    shootPressed: false,
  },
};
```

## Player 1 Keyboard Controls
| Action | Primary | Alternative |
|---|---|---|
| Move up | W | ↑ Arrow |
| Move down | S | ↓ Arrow |
| Move left | A | ← Arrow |
| Move right | D | → Arrow |
| Shoot puck (hold / release while carrying) | X | X |
| Activate flipper (single player) | Space | Space |

## Player 2 Keyboard Controls
| Action | Keys |
|---|---|
| Select track left | ← Arrow |
| Select track right | → Arrow |
| Move teammate forward on track | ↑ Arrow (hold = faster; release = quick stop) |
| Move teammate backward on track | ↓ Arrow (hold = faster; release = quick stop) |
| Select track by number | 1, 2, 3, 4 (left to right per phase — see table below) |
| Activate flipper | Space |

### Breakaway Free Movement (P2 only — active when `p2FreeMovement = true`)
During a Breakaway, all track teammates are removed and Player 2 becomes a second free-moving skater alongside Player 1.
| Action | Keys |
|---|---|
| Move (all directions) | ← → ↑ ↓ Arrow keys |
| Shoot puck | Space |

P2 uses the same acceleration + drag movement model as Player 1 (see Movement Implementation below). Track control is suspended for the Breakaway duration. On Breakaway end, P2 returns to track control with the track layout for the current phase.

### P2 Track Number Mapping Per Phase
Track numbers are absolute (match the `rink.md` path definitions). P2 key 1 always maps to the leftmost active track.

| Phase | Key 1 | Key 2 | Key 3 | Key 4 | Notes |
|---|---|---|---|---|---|
| Phase 1 | Track 1 (right defender) | Track 2 (left defender) | — | — | ←/→ cycles between 2 tracks |
| Phase 2 | Track 3 (left winger) | Track 4 (centre) | Track 5 (right winger) | — | ←/→ cycles between 3 tracks |
| Phase 3 | Track 1 (right defender) | Track 2 (left/neutral) | Track 3 (left winger) | Track 5 (right winger) | ←/→ cycles between 4 tracks; key 4 maps to Track 5 |

Phase transitions reset the selected track to key 1. The ←/→ cycling wraps around.

## Movement Implementation (Player 1)

```typescript
// In update() — movement with diagonal normalisation
const THRUST = 800;
const accel = new Phaser.Math.Vector2(0, 0);

if (wasd.A.isDown || cursors.left.isDown)  accel.x = -1;
if (wasd.D.isDown || cursors.right.isDown) accel.x =  1;
if (wasd.W.isDown || cursors.up.isDown)    accel.y = -1;
if (wasd.S.isDown || cursors.down.isDown)  accel.y =  1;

// Normalise BEFORE scaling — prevents ~41% diagonal speed boost
if (accel.lengthSq() > 0) accel.normalize();
accel.scale(THRUST);
player.body.setAcceleration(accel.x, accel.y);
// setDrag(400) is set once at player creation — no need to call each frame
```

## Shooting Implementation (Player 1)

**Possession:** When the player **overlaps** the loose puck, the puck is **carried** ahead of the skater (stick). While carried, the puck follows the movement/facing direction at low speed (positioned ahead, not a fast shot).

**Charge shot:** **Hold X** to build charge (0→1). **Release X** to shoot — only while **carrying** the puck. Shot **speed** interpolates between `PUCK_SHOOT_SPEED_MIN` and `PUCK_SHOOT_SPEED_MAX` from charge (with a configurable minimum fraction on tap). If the puck is **loose** (not carried), **X** does not charge or shoot.

Direction uses **player speed** first: if `|velocity| ≥ MIN_SHOOT_SPEED` (50 px/s), the shot matches the glide direction. **Otherwise** (slow or stopped): use **normalized movement input** if present, else **non-zero glide velocity**, else **last carry-facing** (`puckCarryFacing`, preserved after the player stops), else aim at the **nearest goal**. Own-goal shots are allowed when input, glide, or facing points that way.

Implementation: `computePuckShotVelocity` in `client/src/game/shootPuck.ts` (pass `moveInputX` / `moveInputY` from `inputState.p1.moveVector`).

```typescript
const PUCK_SHOOT_SPEED_MAX = 900;
const PUCK_SHOOT_SPEED_MIN = 250;
const MIN_SHOOT_SPEED  = 50; // px/s — see priority above
```
Note: `MIN_SHOOT_SPEED` fallback is suppressed during Breakaway (`duringBreakaway = true`). The player must be moving to shoot during a Breakaway.

Touch: map shoot button to hold/release so `shootKeyHeld` matches keyboard semantics (see mobile section).

## Checking (Auto-trigger — no button)

```typescript
const CHECK_THRESHOLD = 250; // px/s — tunable

scene.physics.add.overlap(player1, oppositionGroup, (p1, opp) => {
  const spd = Math.hypot(p1.body.velocity.x, p1.body.velocity.y);
  if (spd >= CHECK_THRESHOLD) triggerCheck(p1, opp);
  // Below threshold: passive bump — do nothing
});
```

## Mobile Touch Controls (nipple.js)

Touch controls initialise only on touch-capable devices:
```typescript
if (this.sys.game.device.input.touch) {
  initP1TouchControls();
  if (isP2Session) initP2TouchControls();
}
```

### Player 1 Touch Layout
| Zone | Control | Element |
|---|---|---|
| Left 40% of screen | Movement | nipple.js static joystick |
| Bottom-right | Shoot | DOM button → `inputState.p1.shootKeyHeld` (touchstart/up) |
| Top-right | Flipper (single player) | DOM button → `inputState.p1.flipperPressed` |

```typescript
import nipplejs from 'nipplejs';

function initP1TouchControls(): void {
  const joystick = nipplejs.create({
    zone:     document.getElementById('touch-zone-left')!,
    mode:     'static',            // fixed position — not dynamic
    position: { left: '20%', bottom: '20%' },
    color:    'rgba(255,255,255,0.4)',
    size:     120,
  });

  joystick.on('move', (_evt, data) => {
    // CRITICAL: nipple.js vector.y is positive-up; Phaser Y is positive-down.
    // -data.vector.y is MANDATORY or vertical movement is inverted.
    inputState.p1.moveVector.set(data.vector.x, -data.vector.y);
  });

  joystick.on('end', () => {
    inputState.p1.moveVector.set(0, 0);
  });

  bindButton('btn-shoot',   'p1', 'shootKeyHeld');
  bindButton('btn-flipper', 'p1', 'flipperPressed');
}
```

### Player 2 Touch Layout (D-pad)
| Button | Action | `inputState` field |
|---|---|---|
| D-pad ← | Select track left | `p2.trackSelectDelta = -1` |
| D-pad → | Select track right | `p2.trackSelectDelta = +1` |
| D-pad ↑ | Move forward on track | `p2.trackMoveDelta = +1` |
| D-pad ↓ | Move backward on track | `p2.trackMoveDelta = -1` |
| Flipper button | Activate stick | `p2.flipperPressed = true` |

```typescript
function initP2TouchControls(): void {
  bindDpad('dpad-left',  'trackSelectDelta', -1);
  bindDpad('dpad-right', 'trackSelectDelta', +1);
  bindDpad('dpad-up',    'trackMoveDelta',   +1);
  bindDpad('dpad-down',  'trackMoveDelta',   -1);
  bindButton('btn-p2-flipper', 'p2', 'flipperPressed');
}

function bindDpad(id: string, field: 'trackSelectDelta' | 'trackMoveDelta', value: number): void {
  const el = document.getElementById(id)!;
  el.addEventListener('touchstart', (e) => { e.preventDefault(); inputState.p2[field] = value; });
  el.addEventListener('touchend',   (e) => { e.preventDefault(); inputState.p2[field] = 0; });
}

function bindButton(id: string, player: 'p1' | 'p2', field: string): void {
  const el = document.getElementById(id)!;
  el.addEventListener('touchstart', (e) => { e.preventDefault(); (inputState[player] as any)[field] = true;  });
  el.addEventListener('touchend',   (e) => { e.preventDefault(); (inputState[player] as any)[field] = false; });
}
```

### Touch UI Rules (mandatory)
1. All touch elements are **DOM overlays** (`position: absolute`) over the Phaser canvas. Not Phaser GameObjects.
2. `touch-action: none` on all touch zones — prevents browser scroll/pinch-zoom intercepting inputs.
3. `e.preventDefault()` on all touch handlers — prevents ghost mouse events.
4. nipple.js `mode: 'static'` only — `mode: 'dynamic'` is unreliable for fast re-engagement.
5. Single-device two-player: P1 left half, P2 right half. Viable on tablets; phones prefer networked two-device.
