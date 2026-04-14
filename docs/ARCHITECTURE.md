# Breakaway — Architecture Overview
# Feed this file alongside any phase or feature file for context on invariants.

## Stack
| Layer | Technology | Notes |
|---|---|---|
| Game engine | Phaser 3.60+ | Arcade Physics only — never Matter.js |
| Multiplayer | Colyseus v0.15 | Authoritative server, binary state sync |
| Language | TypeScript (strict) | `"strict": true` in tsconfig |
| Build tool | Vite (latest stable — avoid beta) | Client: `npm create vite@latest client -- --template vanilla-ts` |
| Touch input | nipple.js | Virtual joystick for P1 mobile movement |
| Structure | Client-server monorepo | Packages: `client/`, `server/` |
| Node | Latest stable LTS | |
| Key deps | `phaser`, `colyseus.js`, `nipplejs` | |

## Server Connection
Client connects via env var — never hardcode:
```typescript
// client/src/config.ts
const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'ws://localhost:2567';
```
Set `VITE_SERVER_URL` in `.env.local` for local dev; override in production deploy.

## Placeholder Assets (prototype phase)
**Do not block on art.** All sprites start as solid-colour rectangles generated at scene `create()`. Replace with real assets when gameplay is proven.

```typescript
// src/utils/placeholders.ts
export function makeRect(scene: Phaser.Scene, w: number, h: number, color: number): Phaser.GameObjects.RenderTexture {
  const rt = scene.add.renderTexture(0, 0, w, h);
  rt.fill(color);
  rt.saveTexture(`placeholder_${color}_${w}x${h}`);
  return rt;
}
```

| Entity | Shape | Colour |
|---|---|---|
| Player 1 | 24×24 square (`PLAYER1_SPRITE_SIZE`) | `0x00aaff` (blue) |
| Track teammate / P2 | 24×24 square | `0x00ff88` (green) |
| Opposition outfield | 24×24 square | `0xff4444` (red) |
| Netminder | 28×28 square | `0xff8800` (orange) |
| Puck | 14×14 square | `0xffffff` (white) |
| Goal net | Rectangle outline | `0xffff00` (yellow) |

BitmapText uses Phaser's built-in `'arcade'` bitmap font — load it in PreloadScene:
```typescript
this.load.bitmapFont('arcade', 'assets/fonts/arcade.png', 'assets/fonts/arcade.xml');
```
Download from: [Phaser Labs bitmap fonts](https://labs.phaser.io/assets/fonts/bitmap/).

## Scene Order
```
BootScene (1 frame, no UI)
  → PreloadScene (silent asset load, no UI — competition rule: no loading screen)
    → TitleScene (first visible screen, multiplayer lobby)
      → GameScene (runs continuously across all 3 phases — no scene restart)
        → EndScreen (overlay on top of GameScene ice)
```

## Phase FSM
```
PHASE_1 → PHASE_2 → PHASE_3 → GAME_OVER   (normal)
                    lives = 0 → GAME_OVER  (any phase, lives exhausted)
```
- Implement the FSM before any wave or scoring logic.
- Phase 1→2 and 2→3: guarded by wave count (5 waves each).
- Phase 3: guarded by 2-minute timer expiry OR lives = 0.

## Coordinate System — NEVER CHANGES
Player 1 ALWAYS plays bottom-to-top. W/↑ = "toward opposition goal" in every phase.

| Phase | Background | Player's goal | Opposition goal | Blue line(s) visible | Blue line Y |
|---|---|---|---|---|---|
| Phase 1 — Defense | Defensive zone only | `PLAYER_GOAL_MOUTH_Y` (798) | `OPP_GOAL_MOUTH_Y` (56) | 1 — near top of canvas | `OPP_BLUE_LINE_Y` 213 |
| Phase 2 — Attack | Offensive zone only | Off-screen below | `OPP_GOAL_MOUTH_Y` (56) | 1 — **near bottom of canvas** | `PLAYER_BLUE_LINE_Y` 641 |
| Phase 3 — Full Ice | Full rink | `PLAYER_GOAL_MOUTH_Y` (798) | `OPP_GOAL_MOUTH_Y` (56) | 2 | 213 and 641 |

**Phase 2 blue line is near the bottom of the screen.** Player 1 enters from below crossing y=641 and attacks upward. This is consistent with the fixed coordinate system — y=641 is always the player-side blue line regardless of phase.

**Key invariant:** Goal positions and blue line Y coordinates never change between phases. Only the background image changes. See `rink.md` for full coordinate map.

**Phase transitions (1→2, 2→3):**
1. Fade to black (300 ms)
2. Background layer swaps to new phase image
3. Enemies cleared; new formation spawns
4. Player 1 repositioned to phase start spawn (see `rink.md`)
5. Fade back in (300 ms)

No `scene.restart`. The same `GameScene` runs throughout.

**Player 1 spawn positions** (`PHASE_1_P1_SPAWN_*` in `client/src/constants.ts` — horizontal centre is `CENTRE_X`, not a fixed rink x=240, because `CANVAS_WIDTH` > `RINK_WIDTH`):
- Phase 1: `PHASE_1_P1_SPAWN_X` = `CENTRE_X`, `PHASE_1_P1_SPAWN_Y` = 750 — just in front of player crease
- Phase 2: (planned) centre X, y=680 — just inside offensive zone, below `PLAYER_BLUE_LINE_Y` (641)
- Phase 3: same as Phase 1 spawn Y when used

## Screen Scaling
Phaser game size uses **`CANVAS_WIDTH`** × **`CANVAS_HEIGHT`** from `constants.ts` (`CANVAS_HEIGHT` = 854; `CANVAS_WIDTH` is computed from `RINK_WIDTH`, `CAMERA_ZOOM`, and `RINK_X_MARGIN_FRAC` so the zoomed defensive view fits the full rink width). Example:
```typescript
scale: {
  mode:         Phaser.Scale.FIT,
  autoCenter:   Phaser.Scale.CENTER_BOTH,
  width:        CANVAS_WIDTH,
  height:       CANVAS_HEIGHT,
  expandParent: true,
}
```
`Phaser.Scale.FIT` letterboxes on large screens. All game coordinates are logical pixels — identical on all devices. P1 on mobile and P2 on laptop see the same game area; no cross-device fairness issue. See `rink.md` for canvas and letterbox dimensions.

## Physics Architecture
- **Arcade Physics only.** `drag` replaces `frictionAir`; `bounce` replaces `restitution`; no `friction`.
- `setAcceleration` + `setDrag(400)` for Player 1 movement — produces ice-glide on key release.
- Diagonal input normalised before scaling to prevent speed boost on diagonals.

### Stick Flipper (no Matter.js required)
Stick physics body is static at all times. On activation, impulse calculated from stick angle to puck, applied directly to puck:

```typescript
function activateFlipper(stick: Phaser.GameObjects.Sprite, puck: Phaser.Physics.Arcade.Body): void {
  const angleRad = Phaser.Math.Angle.Between(stick.x, stick.y, puck.center.x, puck.center.y);
  const angleDeg = Phaser.Math.RadToDeg(angleRad) - 90;
  const impulse  = scene.physics.velocityFromAngle(angleDeg, FLIPPER_SPEED);
  (puck.gameObject.body as Phaser.Physics.Arcade.Body).setVelocity(impulse.x, impulse.y);
  scene.tweens.add({ targets: stick, angle: stick.angle + 45, duration: 80, yoyo: true });
}
```

## Multiplayer Physics Authority
| Entity | Authority | Client strategy |
|---|---|---|
| Puck(s) | Server only | Server runs Arcade Physics; broadcasts at 20 hz; client interpolates |
| Player 1 | Client-predicted | Client simulates locally; server reconciles on mismatch |
| Remote players | Server | Client interpolates from server state |
| Spinning enemies | Server only | Server runs tween; broadcasts position at 20 hz |
| Track teammates | Client (P2 input) | Direct relay; server clamps to valid track bounds |

**Reconciliation:** If interpolated puck position differs from server by > 8 px, snap. ≤ 8 px, lerp over 3 frames.

**Why 20 hz:** At 1200 px/s max, puck travels ≤ 60 px between 50 ms updates. Interpolation makes this imperceptible. 20 hz = 66% bandwidth reduction vs 60 hz.

## Colyseus Room State Schema
See `multiplayer.md` for the canonical schema definition. Summary of fields:

```typescript
class RoomState extends Schema {
  @type('string')  phase:              string  = 'WAITING'; // WAITING | IN_PROGRESS | GAME_OVER
  @type('string')  roomCode:           string  = '';
  @type('boolean') p2Present:          boolean = false;
  @type('string')  p2Name:             string  = '';
  @type('number')  lives:              number  = 3;
  @type('number')  phaseTimeRemaining: number  = 0;
  @type('boolean') bonusActive:        boolean = false;
  @type('number')  goalsFor:           number  = 0;
  @type('number')  goalsAgainst:       number  = 0;
  @type('number')  score:              number  = 0;
  @type('boolean') p2FreeMovement:     boolean = false;
  // + puck positions, player positions — see multiplayer.md
}
```

## Object Pooling
- Use `Phaser.Physics.Arcade.Group` — the correct Arcade Physics pool API.
- On pool return: `body.setEnable(false)` explicitly. Do not rely on group auto-sleep.
- Hard limits: 5 pucks, 50 BitmapText popups, 30 particles/emitter.
- 4 pre-created reusable emitters: `puck_impact`, `check_hit`, `goal_score`, `ricochet`. Never create/destroy at runtime — use `emitter.explode(count, x, y)`.

## Performance Budget (16 ms/frame target)
| System | Budget |
|---|---|
| Arcade Physics step | ≤ 3 ms |
| Rendering (sprites + particles) | ≤ 6 ms |
| Game logic (AI, FSM, state) | ≤ 3 ms |
| Colyseus state apply + interpolation | ≤ 2 ms |
| Headroom | ≥ 2 ms |

**Key mitigations:**
- Spinning enemies use Tweens from server positions — NOT physics bodies (removes from broadphase).
- Cap spinning enemies at 3; excess → stun-freeze.
- `JuiceManager` monitors `activeBodyCount` each frame; reduces particle quantity 50% when > 8, restores when < 6.
- When `activeBodyCount > 8`: reduce all particle emitter `quantity` by 50%. Restore when count drops below 6.

## Bonus Mutual Exclusion
`bonusActive: boolean` in Colyseus schema. Check before triggering Breakaway or Office Hours. They cannot be simultaneously active.
