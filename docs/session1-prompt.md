# Session 1 Cursor Prompt — Project Scaffold + Walking Skeleton

**Load these files:** `.cursorrules` (auto) + `ARCHITECTURE.md` + `CONSTANTS.md` + `controls.md` + `multiplayer.md` + `ui.md`

---

## Goal
Scaffold the full project and produce a walking skeleton: the game launches, a title screen appears with a moveable Player 1, a Colyseus server runs and the room code is visible. No enemies, no scoring, no touch controls. Physics and multiplayer plumbing must be wired correctly from the start — retrofitting these later causes cascading bugs.

---

## Deliverables

### 1. Monorepo structure
```
breakaway/
├── client/            Vite + vanilla-ts
│   ├── src/
│   │   ├── scenes/    BootScene.ts  PreloadScene.ts  TitleScene.ts  GameScene.ts
│   │   ├── config.ts  (SERVER_URL from env var)
│   │   ├── constants.ts
│   │   ├── inputState.ts
│   │   └── main.ts
│   ├── .env.local     VITE_SERVER_URL=ws://localhost:2567
│   └── vite.config.ts
├── server/
│   ├── src/
│   │   ├── rooms/     BreakawayRoom.ts  RoomState.ts
│   │   └── index.ts
│   └── tsconfig.json
└── package.json       (root workspace — scripts to run both)
```

### 2. Client packages
`phaser` (latest stable 3.x), `colyseus.js@^0.15`, `nipplejs`

### 3. Server packages
`@colyseus/core@^0.15`, `@colyseus/ws-transport@^0.15`, `ts-node`, `typescript`

### 4. `constants.ts`
Copy every constant from `CONSTANTS.md` verbatim. No values in game code — import from here.

### 5. `inputState.ts`
Implement the full `inputState` object with `P1Input` and `P2Input` interfaces exactly as defined in `controls.md`. The `P2Input` interface must include `moveVector` and `shootPressed` for Breakaway free-movement mode (even though that mode is not active yet).

### 6. Scene pipeline
`BootScene` (1 frame, no UI) → `PreloadScene` (load arcade font, generate placeholder textures) → `TitleScene` → `GameScene`.

**Placeholder textures** — generate in `PreloadScene.create()` using the `makeRect()` helper from `ARCHITECTURE.md`:
| Key | Size | Colour |
|---|---|---|
| `player1` | 28×28 | `0x00aaff` |
| `teammate` | 24×24 | `0x00ff88` |
| `opposition` | 24×24 | `0xff4444` |
| `netminder` | 28×28 | `0xff8800` |
| `puck` | 14×14 | `0xffffff` |

Arcade font: load from `assets/fonts/arcade.png` + `arcade.xml`.

**No loading screen visible.** `PreloadScene` completes silently; no progress bar, no text.

### 7. Phaser config
```typescript
// main.ts
{
  type:    Phaser.AUTO,
  width:   480,
  height:  854,
  physics: { default: 'arcade', arcade: { gravity: { y: 0 }, debug: true } },
  scale: {
    mode:       Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, PreloadScene, TitleScene, GameScene],
}
```
`debug: true` for now — makes physics bodies visible without any art.

### 8. TitleScene
- DOM text input for Player 1 name (id: `name-input`)
- BitmapText room code display at x=240, y=80 — reads from Colyseus `state.roomCode`
- "Waiting for Player 2…" BitmapText below room code — updates on `p2Joined` event
- Player 1 spawns at x=240, y=427 with full WASD + arrow movement (reads `inputState.p1.moveVector`)
- **Shoot-to-start stub:** place a white rectangle net at x=240, y=780, 100px wide. Spawn a puck in front of it (y=750). Wire X key to `shootPuck()`. On puck overlap with net: log `"startGame() triggered"` to console and call `this.scene.start('GameScene')`. Full implementation (name validation, portal nets) is deferred.

### 9. GameScene — rink only
Render the rink as `Graphics` objects (no art required):
- Boards: white rectangles, 16px thick, all four sides. Add static `Arcade.StaticBody` to each for collision.
- Opposition goal (top): yellow outline rectangle at y=26, centred x=240, 116px wide (posts at x=182 and x=298), 30px deep
- Player goal (bottom): same, at y=828
- Opposition blue line: blue horizontal line at y=213
- Player blue line: blue horizontal line at y=641
- Centre line: red horizontal line at y=427

Player 1 spawns at x=240, y=750 (`PHASE_1_P1_SPAWN_X/Y`). Movement via `setAcceleration` + `setDrag(400)`. Diagonal vector normalised before scaling. Board collider active.

No enemies. No puck in GameScene yet. No scoring.

### 10. Colyseus server
`BreakawayRoom` with the full `RoomState` schema from `ARCHITECTURE.md` (all fields including `goalsFor`, `goalsAgainst`, `score`, `p2FreeMovement`). Room created on TitleScene load. `generateShortCode()` returns first 4 chars of roomId uppercased.

Server listens on port 2567 via `@colyseus/ws-transport`.

---

## Key invariants (enforced by `.cursorrules` — do not violate)
- Arcade Physics ONLY. No Matter.js.
- Canvas is 480×854 logical pixels. Never reference `window.innerWidth`.
- `update()` reads ONLY from `inputState`. No raw key checks inside `update()`.
- Diagonal movement normalised before scaling: `if (accel.lengthSq() > 0) accel.normalize()`.
- `Phaser.Scale.FIT` + `autoCenter: CENTER_BOTH`. No other scale mode.

## Do NOT implement in this session
- Track teammates (Phase 1/2/3)
- Opposition players or netminder
- Puck physics on server
- Shooting (beyond the title screen stub)
- Touch / nipple.js controls
- End screen
- Portal system
- Any scoring or HUD
- Phase FSM transitions beyond `TitleScene → GameScene`
