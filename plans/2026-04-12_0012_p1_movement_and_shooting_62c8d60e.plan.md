---
name: P1 movement and shooting
overview: Harden Player 1 movement per CONSTANTS (bounce, body size), extract and test `shootPuck` from controls.md, add a local Arcade puck in GameScene with collisions and X-to-shoot wired through `inputState`. Defer Colyseus server puck authority to a follow-up (ARCHITECTURE.md).
todos:
  - id: shoot-helper-tests
    content: Add shootPuck.ts + shootPuck.test.ts (Vitest) per controls.md
    status: pending
  - id: gamescene-puck
    content: "GameScene: puck sprite, PUCK_* physics, colliders vs boards/goals"
    status: pending
  - id: gamescene-shoot-wire
    content: "GameScene update: consume shootPressed, nearest goal CENTRE_X/OPP_GOAL_MOUTH_Y"
    status: pending
  - id: movement-polish
    content: "Player body: PLAYER_BOUNCE, optional setSize(PLAYER1_BODY_SIZE)"
    status: pending
  - id: title-refactor-flipper
    content: TitleScene use shared shootPuck; p1Keyboard Space for flipperPressed
    status: pending
isProject: false
---

# Player movement and shooting (docs-aligned)

## Current state

- **[client/src/scenes/GameScene.ts](client/src/scenes/GameScene.ts)** — Movement already follows [controls.md](docs/controls.md): `update()` reads only `inputState.p1.moveVector`, applies `THRUST`, `setDrag(PLAYER_DRAG)` set once at spawn. Matches `.cursorrules` (no raw keys in `update()`).
- **[client/src/input/p1Keyboard.ts](client/src/input/p1Keyboard.ts)** — WASD + arrows update normalized `moveVector`; **X** sets `shootPressed` (consumed by scene).
- **Gap:** GameScene has **no puck** and never handles `shootPressed`. TitleScene duplicates ad-hoc `shootPuck` logic aimed at the **start net** ([TitleScene.ts](client/src/scenes/TitleScene.ts) ~135–149), not the shared helper from controls.md.

## Architecture note (multiplayer)

[ARCHITECTURE.md](docs/ARCHITECTURE.md) states **pucks are server-authoritative** in multiplayer. This plan implements **local Arcade Physics** for the puck so gameplay matches [controls.md](docs/controls.md) in single-player / offline dev. A later task should replace or reconcile with Colyseus (broadcast at `PUCK_BROADCAST_HZ`, client interpolation per `RECONCILE_*` constants). Call that out in code with a short comment on the puck setup if useful.

```mermaid
flowchart LR
  subgraph input [Input]
    KB[registerP1Keyboard]
    IS[inputState.p1]
  end
  subgraph scene [GameScene update]
    MV[moveVector times THRUST]
    SH[shootPressed then shootPuck]
  end
  KB --> IS
  IS --> MV
  IS --> SH
```

## 1. Shared `shootPuck` (pure, testable)

- Add **[client/src/game/shootPuck.ts](client/src/game/shootPuck.ts)** implementing the algorithm from [controls.md](docs/controls.md) “Shooting Implementation (Player 1)”:
  - Inputs: player velocity `(vx, vy)`, player centre `(px, py)`, goal target `(gx, gy)`, flags `duringBreakaway`.
  - Uses **`PUCK_SHOOT_SPEED`**, **`MIN_SHOOT_SPEED`** from [constants.ts](client/src/constants.ts) only (no literals).
  - Returns **result velocity** `(outVx, outVy)` for the puck (or a small `{ x, y }` object) so Phaser bodies only call `setVelocity` in the scene.
  - Behaviour: if `speed < MIN_SHOOT_SPEED` and `!duringBreakaway`, direction = normalize(`goal - playerCentre`) × `PUCK_SHOOT_SPEED`; else normalize player velocity × `PUCK_SHOOT_SPEED`. Suppress fallback when `duringBreakaway` (player must be moving to shoot — if speed &lt; threshold and breakaway, either no shot or zero change; match doc: no fallback).

- Add **[client/src/game/shootPuck.test.ts](client/src/game/shootPuck.test.ts)** (Vitest, already in client):
  - Stationary player → shot direction toward goal (e.g. from `(240, 750)` toward `(240, 26)` gives negative `y`).
  - Fast diagonal velocity → output magnitude ≈ `PUCK_SHOOT_SPEED` (within float tolerance).
  - `duringBreakaway` + low speed → no auto-aim (assert behaviour you encode).

## 2. Movement polish (CONSTANTS.md / ARCHITECTURE)

In **GameScene** player creation (same file):

- **`body.setBounce(PLAYER_BOUNCE)`** vs boards (already in constants).
- Optional: **`body.setSize(PLAYER1_BODY_SIZE, PLAYER1_BODY_SIZE)`** (physics slightly smaller than 28×28 sprite per [CONSTANTS.md](docs/CONSTANTS.md) `PLAYER1_BODY_SIZE`).

No change to the `update()` acceleration pattern unless you discover a bug.

## 3. Puck in GameScene

- Create **one** puck sprite (`textureKey: 'puck'` from PreloadScene) at a sensible start (e.g. slightly in front of P1 toward opposition goal, or at player centre for v1 — pick one constant-backed offset if needed).
- Configure body: **`PUCK_DRAG`**, **`PUCK_BOUNCE`**, **`PUCK_MAX_VELOCITY`**, `setCollideWorldBounds(true)` as appropriate.
- **Colliders:** puck vs `boardStatics`, `goalStatics` (same as player). **Do not** add `collider` between puck and **mouth zones** (overlap-only for future goals).
- **Optional v1:** skip puck–player collider so the carrier does not get stuck (tune later).

## 4. Wire shooting in GameScene

- In `update()`, after movement, if `inputState.p1.shootPressed`: set false, call `shootPuck` with:
  - `nearestGoalPos` = **`(CENTRE_X, OPP_GOAL_MOUTH_Y)`** for Phase 1 attack toward top (fixed per [rink.md](docs/rink.md) / ARCHITECTURE).
  - `duringBreakaway = false`.
- Apply returned velocity to the puck body.

## 5. TitleScene refactor (optional but recommended)

- Replace inline `shootPuck` body in [TitleScene.ts](client/src/scenes/TitleScene.ts) with the same helper, passing **`(TITLE_START_NET_X, TITLE_START_NET_Y)`** (or mouth centre) as the “goal” for the lobby net so behaviour stays consistent.

## 6. Keyboard completeness (controls.md)

- In [p1Keyboard.ts](client/src/input/p1Keyboard.ts), on **Space**, set `inputState.p1.flipperPressed = true` on keydown and `false` on keyup (or consume in scene). GameScene does not need flipper mechanics yet unless you want to scope it in; wiring the flag satisfies the doc for future stick code.

## Out of scope (unless you expand scope)

- nipple.js / touch UI (only when `device.input.touch` per controls.md).
- Server-side puck physics / Colyseus sync.
- Pooling up to `MAX_PUCKS` (can follow after single puck works).
