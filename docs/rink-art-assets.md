# Rink art — dimensions for designers & AI generators

Use this with [`docs/rink.md`](rink.md) (coordinate map) and [`client/src/constants.ts`](../client/src/constants.ts) (exact numbers).

## Two widths

- **`RINK_WIDTH`** (480 px): All **rink-space** **x** values in `rink.md` use **0** (left) to **480** (right). Goals are centred at **x = 240**.
- **`CANVAS_WIDTH`**: The Phaser game canvas is **wider** than 480 so the defensive camera can zoom and still show the full rink. The 480 px rink column is **centred**: world **x** = rink **x** + **`RINK_OFFSET_X`**.

Export names in code: **`RINK_ART_SIZE`**, **`GAME_CANVAS_SIZE`**, **`RINK_OFFSET_X`**.

## Option A — Rink-only background (recommended)

| Deliverable | Size |
|-------------|------|
| Single PNG (or equivalent) | **`RINK_ART_SIZE.w` × `RINK_ART_SIZE.h`** = **480 × 854** px |

- Draw **x = 0** at the **left outer** edge of the logical rink; **x = 480** at the right.
- Draw **y = 0** at the **top** of the screen; **y = 854** at the bottom.
- In-game: place the image at world position **`(RINK_OFFSET_X, 0)`** with display size **480 × 854** so it lines up with boards, lines, and goals.

Side regions of the wider canvas (outside this 480 px strip) are padding only — solid colour or separate full-width art (Option B).

## Option B — Full-bleed background

| Deliverable | Size |
|-------------|------|
| Full canvas | **`GAME_CANVAS_SIZE.w` × `GAME_CANVAS_SIZE.h`** (see `constants.ts`; height is always **854**) |

Add **vertical guides** at **x = RINK_OFFSET_X** and **x = RINK_OFFSET_X + 480** so the **480 px** gameplay column matches Option A. Art outside those guides is **not** gameplay ice.

## Goal / net overlays (separate from background)

Keep nets **out** of the background if they are sprites on top. Match placeholder sizes in [`client/src/scenes/PreloadScene.ts`](../client/src/scenes/PreloadScene.ts) and geometry in [`client/src/game/rinkGeometry.ts`](../client/src/game/rinkGeometry.ts) (`CROSSBAR_SPAN` = mouth + two post widths).

| Asset | Logical size (px) | Constants |
|-------|-------------------|-----------|
| Crossbar (full span) | **116 × 8** | `GOAL_MOUTH_WIDTH` + 2×`GOAL_POST_WIDTH` by `GOAL_CROSSBAR_HEIGHT` |
| Left / right post (each) | **8 × 30** | `GOAL_POST_WIDTH` × `GOAL_DEPTH` |
| Back net (rebound strip) | **100 × 4** | `GOAL_MOUTH_WIDTH` × `GOAL_BACK_NET_HEIGHT` |
| Mouth overlap (optional art) | **100 × 4** | `GOAL_MOUTH_WIDTH` × `GOAL_MOUTH_ZONE_HEIGHT` |

**Single combined frame (optional):** **116 × 38** px stacks **30** (depth) + **8** (crossbar) for a top-down frame bitmap; anchor at goal **centre x** = **240** in rink space (world: **240 + RINK_OFFSET_X**), align **back** edge to **`OPP_GOAL_BACK_Y`** / **`PLAYER_GOAL_BACK_Y`**.

Opposition vs player goal can share one texture with a **vertical flip** if symmetric.

**HiDPI:** Double dimensions for @2x source art; scale with `setDisplaySize` to the logical sizes above.

**Crease:** Currently drawn with `Graphics` (`CREASE_RADIUS` = 54). Optional overlay: semicircle radius **54** px in rink space.

## Z-order

Background → net art → puck / players (see [`ARCHITECTURE.md`](ARCHITECTURE.md)).

## Checklist for handoff

1. Choose **Option A** (480 × 854) or **Option B** (full `GAME_CANVAS_SIZE` with guides).
2. Align vertical features using **Full Ice Y-Coordinates** in [`docs/rink.md`](rink.md).
3. Provide nets as **116×8**, **8×30** (×2), **100×4** — or one **116×38** combined asset per end.
4. Re-read **`RINK_OFFSET_X`** and goal **Y**s from `constants.ts` after any camera tunable change.
