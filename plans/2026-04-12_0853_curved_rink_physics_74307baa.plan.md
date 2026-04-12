---
name: Curved rink physics
overview: "Replace rectangular full-edge boards with the documented rounded-rink layout: four shortened straight board segments, twelve circular corner pegs (radius 8 px) on 100 px quarter-arc centres, matching puck `setCircle(6)`, plus Graphics arcs for visuals. Centralize new dimensions in `constants.ts` and pure geometry in `rinkGeometry.ts` per CONSTANTS.md / rink.md."
todos:
  - id: constants-corners
    content: Add Rink Corners + wall extent constants to client/src/constants.ts (per CONSTANTS.md)
    status: completed
  - id: rink-geometry-helpers
    content: Add CORNER_START_ANGLES, getCornerObstaclePositions(), getStraightBoardRects() to rinkGeometry.ts
    status: completed
  - id: create-rink-boards-pegs
    content: Refactor createBoardStatics + add corner pegs + drawRinkCorners in createRink.ts; wire into RinkHandles/colliders
    status: completed
  - id: preload-corner-peg
    content: Add corner_peg placeholder texture in PreloadScene.ts
    status: completed
  - id: tests-geometry
    content: Extend rinkGeometry.test.ts for 12 pegs on-arc and straight board metrics
    status: completed
  - id: world-bounds
    content: Validate puck/player containment; disable setCollideWorldBounds if rectangular corners conflict with rounded rink
    status: completed
isProject: false
---

# Curved rink: boards, corner pegs, and physics alignment

## Current vs documented behavior

- [`client/src/game/createRink.ts`](client/src/game/createRink.ts) `createBoardStatics` builds **four full-edge** rectangles (full width top/bottom, full height left/right). That matches a **rectangular** ice sheet, **not** the curved-corner rink in [docs/rink.md](docs/rink.md) (straight inner faces only between arc endpoints; corners handled by arcs + circular pegs).
- **Puck** already uses a **circular** body: [`GameScene.ts`](client/src/scenes/GameScene.ts) line 68 `pkBody.setCircle(PUCK_BODY_DIAMETER / 2)` → radius **6**, matching [.cursorrules](.cursorrules) and [docs/CONSTANTS.md](docs/CONSTANTS.md) (`PUCK_BODY_DIAMETER = 12`). No change required unless you want an explicit `PUCK_BODY_RADIUS = 6` alias for grepability.
- **Server** ([`server/src/rooms/BreakawayRoom.ts`](server/src/rooms/BreakawayRoom.ts)) does not simulate rink physics yet; scope stays **client-only**.

## Authoritative geometry (implement from docs)

Use [docs/rink.md](docs/rink.md) § Rink Corner Geometry + § Corner collision, and the **Rink Corners** table in [docs/CONSTANTS.md](docs/CONSTANTS.md) (lines 191–210):

- **Arc centres** (four corners): `(116,116)`, `(364,116)`, `(116,738)`, `(364,738)`; **`CORNER_RADIUS` = 100**.
- **Straight inner wall extents**: top/bottom at `y=16` / `y=838` from `x=116` → `x=364`; left/right at `x=16` / `x=464` from `y=116` → `y=738`.
- **Corner obstacles**: **`CORNER_OBSTACLE_RADIUS` = 8**, **`CORNER_OBSTACLE_COUNT` = 3** per corner; place with the **code formula** in rink.md ( `CORNER_START_ANGLES`, `startAngle + (step / 4) * (Math.PI / 2)` ), then `setCircle(CORNER_OBSTACLE_RADIUS)` + `refreshBody()`. Prefer **computed** positions over hand-copying the markdown table so angles stay consistent with `CORNER_START_ANGLES` (the table’s coordinate order for “Obstacle 1” is easy to misread vs the snippet).
- **Visual**: `Graphics.arc()` per corner with **line width 16** (same as board thickness), as in rink.md § Visual rendering.

```mermaid
flowchart LR
  subgraph rink [Rink collision]
    Straight[Four axis_aligned board rects]
    Pegs[Twelve circle statics on arcs]
    Puck[Circle puck setCircle 6]
  end
  Straight --> Arcade[Arcade overlap]
  Pegs --> Arcade
  Puck --> Arcade
```

## Code changes

### 1. Constants — [`client/src/constants.ts`](client/src/constants.ts)

Add the **Rink Corners** block from CONSTANTS.md: `CORNER_RADIUS`, `CORNER_OBSTACLE_RADIUS`, `CORNER_OBSTACLE_COUNT`, arc centre X/Y pairs (or a small tuple array), and wall extent constants (`WALL_TOP_START_X`, `WALL_TOP_END_X`, `WALL_SIDE_START_Y`, etc.). This keeps tunables out of game logic per project rules.

### 2. Pure geometry — [`client/src/game/rinkGeometry.ts`](client/src/game/rinkGeometry.ts)

- Export **`CORNER_START_ANGLES`** (same four values as rink.md snippet).
- Add **`getCornerObstaclePositions()`** returning 12 `{ x, y }` using the documented loop (single source for `createRink` + tests).
- Add **`getStraightBoardRects()`** returning four **`AxisRect`** (centre + size) for the **outer** board bands that correspond to the shortened straight segments (top/bottom: height `BOARD_THICKNESS`, width `WALL_TOP_END_X - WALL_TOP_START_X`; left/right: width `BOARD_THICKNESS`, height `WALL_SIDE_END_Y - WALL_SIDE_START_Y`). Centres derived from those extents so [`addStaticSprite`](client/src/game/createRink.ts) / `physics.add.existing` stay consistent.

### 3. Rink build + draw — [`client/src/game/createRink.ts`](client/src/game/createRink.ts)

- **Replace** `createBoardStatics` implementation: clear **full-edge** rects; build **only** the four straight pieces from `getStraightBoardRects()` (same pattern as today: `rectangle` + `physics.add.existing` + `staticGroup`, or sprites if you keep one code path).
- Add **`createCornerObstacles(scene, group)`**: for each of 12 positions, `staticImage` / sprite with texture `corner_peg`, `body.setCircle(CORNER_OBSTACLE_RADIUS)`, `refreshBody()`, add to a **StaticGroup** (either the existing `boardStatics` or a dedicated group — see below).
- **`drawRinkMarkings`** (or a sibling helper): call **`drawRinkCorners`** from rink.md — iterate arc centres + `CORNER_START_ANGLES`, `g.arc(..., CORNER_RADIUS, startAngle, startAngle + Math.PI/2)`.
- **`RinkHandles`**: Either extend with `cornerStatics` **or** add corner bodies into `boardStatics` so existing colliders in [`GameScene.ts`](client/src/scenes/GameScene.ts) (`collider(puck, boardStatics)`, `collider(player, boardStatics)`) still cover everything **without** extra `collider` lines. Simplest: **one** `boardStatics` group containing straight + corner pegs.

### 4. Assets — [`client/src/scenes/PreloadScene.ts`](client/src/scenes/PreloadScene.ts)

Register **`corner_peg`** via [`makeRect`](client/src/utils/placeholders.ts) **16×16** (rink.md), e.g. white dot — can be invisible in practice; physics uses the circle body.

### 5. Tests — [`client/src/game/rinkGeometry.test.ts`](client/src/game/rinkGeometry.test.ts)

- **12** obstacle positions; each within **ε** of distance **`CORNER_RADIUS`** from its arc centre (on-arc invariant).
- Straight board rects: **inner** edges align with documented `116` / `364` / `116` / `738` (assert centres/sizes derived from constants).
- Optional: **four** arc centre coordinates match CONSTANTS.md.

### 6. World bounds follow-up (implementation note)

[`GameScene.ts`](client/src/scenes/GameScene.ts) uses `setCollideWorldBounds(true)` on player and puck. The **physics world** is the full **480×854** rectangle, while the **playable** boundary is a **rounded** rect. After switching boards, **rectangular** world corners can still “catch” bodies before the **arc** does. **Plan step after** rink bodies exist: try **`setCollideWorldBounds(false)`** for puck (and likely player) and rely on straight + corner statics for containment; if anything escapes, add a targeted fix (do **not** reintroduce full-edge boards). Document the outcome in a short comment if you disable bounds.

### 7. [.cursorrules](.cursorrules)

Already states **3× circular pegs per corner (r=8)** and **puck `setCircle(6)`**. No edit **required** unless you want the file to cite constant **names** (`CORNER_OBSTACLE_RADIUS`, etc.) — optional polish.

## Out of scope (unless you ask)

- Increasing peg count or overlap to reduce **tunneling** between pegs (worth a **playtest** pass after this lands).
- Server-side rink collision (not present today).
