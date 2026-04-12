---
name: GameScene rink and goals
overview: "Refactor [GameScene.ts](client/src/scenes/GameScene.ts) to match [docs/rink.md](docs/rink.md) and [docs/CONSTANTS.md](docs/CONSTANTS.md): correct goal geometry (100px mouth, posts, crossbar, back net, mouth zones), Arcade static colliders for scoring surfaces, visual crease arcs, and no magic numbers beyond existing constants."
todos:
  - id: preload-goal-textures
    content: Add goal part placeholders (or use physics rectangles) in PreloadScene / makeRect
    status: pending
  - id: rink-module
    content: "Implement createRink.ts: boards, markings, crease arcs, opposition + player goals with static bodies + mouth zones"
    status: pending
  - id: gamescene-wire
    content: Refactor GameScene to use module, collider(player, goalStatics), store mouth refs
    status: pending
isProject: false
---

# GameScene rink and goals (rink.md + CONSTANTS)

## Current gaps

- [GameScene.ts](client/src/scenes/GameScene.ts) draws goals as two **116×30** yellow `strokeRect`s and uses a local `GOAL_WIDTH = 116`. In [docs/rink.md](docs/rink.md), **116px is the crossbar span** (outer post faces); the **mouth opening is 100px** (`GOAL_MOUTH_WIDTH`). Mouth, posts, crossbar, and back net are **separate** pieces with distinct sizes and roles.
- Boards and blue/centre lines are broadly correct (16px boards, y=213 / 641 / 427, inner x 16–464) but goal **physics** is missing: rink specifies **static Arcade bodies** for posts, crossbar, and back net; **mouth zones** are overlap-only triggers (no `collider` with player/puck — only `overlap` later for scoring).
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) reinforces fixed goal Ys and “Arcade Physics only” — implementation stays on `Arcade.StaticBody` / `physics.add.existing(..., true)` patterns.

## Target behaviour (from rink.md § Goal Structure + Goal Bodies)

| Piece | Opp (mouth y=26) | Player (mouth y=828) | Physics |
|--------|------------------|-------------------------|---------|
| Left / right post | 8×30 at centres **x=182**, **x=298** (see table for vertical placement) | Mirror toward ice | **Static collider** |
| Crossbar | Centre (240, 56), **116×8** | Centre (240, 798), **116×8** | **Static collider** |
| Back net | Centre (240, 56), **100×4** rebound surface | Centre (240, 798), **100×4** | **Static collider** (bounce tuned later via `PUCK_BOUNCE` when puck exists) |
| Mouth zone | Centre (240, 26), **100×4** | Centre (240, 828), **100×4** | **No collider** — zone + overlap only (store refs for future `GOAL_SCORED` / `LIFE_LOST`) |

Derive positions and sizes **only** from existing exports in [client/src/constants.ts](client/src/constants.ts): `GOAL_MOUTH_WIDTH`, `GOAL_POST_WIDTH`, `GOAL_DEPTH`, `GOAL_CROSSBAR_HEIGHT`, `CENTRE_X`, `OPP_GOAL_MOUTH_Y`, `OPP_GOAL_BACK_Y`, `PLAYER_GOAL_MOUTH_Y`, `PLAYER_GOAL_BACK_Y`, `CREASE_RADIUS`, `BOARD_THICKNESS`, `CANVAS_*`, line Y constants.

**Note:** The “Goal Construction Helper” snippet in rink.md (lines 93–121) does **not** match the table above for post X (helper uses `cx - NET_W/2 - POST_W/2` → 186 vs table 182). Treat **lines 75–91** as authoritative; implement geometry from those numbers expressed via constants.

## Implementation steps

1. **Placeholder textures (Preload)**  
   In [PreloadScene.ts](client/src/scenes/PreloadScene.ts), add `makeRect` keys for goal parts (e.g. `goal_post` 8×30, `goal_crossbar` 116×8, `goal_back_net` 100×4) using neutral colours from ARCHITECTURE (yellow outline / white — match existing placeholder style). Keeps `staticSprite` + `setDisplaySize` optional if you prefer `Rectangle` + `physics.add.existing` without new textures (either approach is fine; rectangles reduce asset count).

2. **New module: goal + rink builders**  
   Add something like [client/src/game/createRink.ts](client/src/game/createRink.ts) (or `utils/rinkGoals.ts`) that:
   - **`createBoardStatics(scene)`** — keep current four full-width/full-height white board rectangles + static group (already correct vs rink § Canvas & Playing Area).
   - **`createOppositionGoal(scene)` / `createPlayerGoal(scene)`** — create visual + physics for posts, crossbar, back net; create **mouth** as `Phaser.GameObjects.Zone` (or thin transparent `Rectangle`) with static body **only if** you need `overlap` with a body; **do not** add `physics.add.collider` for mouth vs player. Return `{ staticGroup, mouthZone }` (or arrays) so `GameScene` can `collider(player, staticGroup)` once.
   - **`drawRinkMarkings(scene)`** — `Graphics` for blue lines (`OPP_BLUE_LINE_Y`, `PLAYER_BLUE_LINE_Y`), centre line (`CENTRE_ICE_Y`), spanning inner playing width (`BOARD_THICKNESS` to `CANVAS_WIDTH - BOARD_THICKNESS`). Optional: **crease semicircles** using `Graphics.arc` at opposition mouth (y=26) opening **down** and player mouth (y=828) opening **up**, radius `CREASE_RADIUS` — purely visual, no physics (rink § Goal Structure crease).

3. **Wire `GameScene`**  
   - Replace inline `drawRinkLines` / goal strokes with calls to the new module.  
   - `this.physics.add.collider(this.player, boardStatics)` and **`this.physics.add.collider(this.player, goalStatics)`** so P1 cannot pass through posts/crossbar/back net.  
   - Store `mouthZoneOpp` / `mouthZonePlayer` on the scene or a small `RinkModel` object for future puck overlap (not required to implement scoring in this task).

4. **Visual polish (minimal)**  
   - Ice: keep or slightly tune `cameras.main.setBackgroundColor` to a single “ice” tint; boards stay white.  
   - Goal **outline** can remain yellow `Graphics` strokes **around** the net assembly if helpful for readability, aligned to the same geometry (optional, not duplicate wrong 116×30 boxes).

## Out of scope (unless you want to expand)

- Puck, scoring, juice, particle `post_clang` ([rink.md](docs/rink.md) § Goalpost Collision Rules).  
- Track paths / Phase FSM ([rink.md](docs/rink.md) § Track Layout).  
- Shared package for `RoomState` / server.

## Verification

- Manually: P1 skates into posts and crossbar and **stops**; can pass through **mouth line** (no collider on mouth zone).  
- Coordinates: spot-check post centres **182 / 298**, mouth width **100**, crossbar width **116** vs constants.  
- `npm run build` (client) stays clean with strict TypeScript.
