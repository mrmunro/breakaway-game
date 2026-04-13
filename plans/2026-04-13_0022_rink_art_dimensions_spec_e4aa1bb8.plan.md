---
name: Rink art dimensions spec
overview: Specify pixel dimensions and coordinate alignment for a full-rink background and separate goal/net overlays, based on [client/src/constants.ts](client/src/constants.ts) and current goal geometry — accounting for the fact that the Phaser game width is **not** 480 px.
todos:
  - id: spec-handoff
    content: "Hand designer: 480×854 OR CANVAS_WIDTH×854 + RINK_OFFSET_X guides; net piece sizes 116×8, 8×30×2, 100×4 or 116×38 combined"
    status: pending
  - id: optional-constants-doc
    content: "Optional: add RINK_ART_SIZE / fix rink.md ‘480’ vs CANVAS_WIDTH wording to match main.ts"
    status: pending
isProject: false
---

# Rink background and net asset dimensions (for designers / AI)

## Critical: two different “widths”

- **Ice layout width** is fixed at **`RINK_WIDTH` = 480** px in logical “rink” space ([`constants.ts`](client/src/constants.ts)). All documented **x** positions in [`docs/rink.md`](docs/rink.md) (0–480, boards at 16/464, goals centred at 240) refer to this **rink** coordinate system **before** horizontal offset.
- The **Phaser game canvas** uses **`CANVAS_WIDTH` × `CANVAS_HEIGHT`**, where **`CANVAS_HEIGHT` = 854** (fixed) and **`CANVAS_WIDTH`** is **computed** as `ceil(RINK_WIDTH * CAMERA_ZOOM * (1 + RINK_X_MARGIN_FRAC))` so the defensive camera zoom still shows the full rink width. That yields roughly **~1120 × 854** world pixels (exact value changes only if `CAMERA_*` or `RINK_X_MARGIN_FRAC` tunables change).

**Alignment rule:** In world space, the 480 px–wide rink is **horizontally centred**: it starts at **`RINK_OFFSET_X = (CANVAS_WIDTH - RINK_WIDTH) / 2`** and spans **`RINK_OFFSET_X` … `RINK_OFFSET_X + 480`**. Any art drawn in “rink space” (0–480) should be placed at **x + RINK_OFFSET_X** when used as a full-canvas layer.

```mermaid
flowchart LR
  subgraph canvas [Phaser canvas CANVAS_WIDTH x 854]
    subgraph padL [Side padding]
    end
    subgraph rink [Rink 480 wide]
      ice[Ice and boards]
    end
    subgraph padR [Side padding]
    end
  end
```

---

## Option A — Recommended: background at **480 × 854** (rink space)

**Deliverable:** One image **480 px wide × 854 px tall** (same aspect as the logical 9:16 slice).

- **Horizontal:** x = **0** = left **outer** edge of the logical canvas in rink docs; **x = 480** = right outer edge. Inner boards at **16** and **464**, playing width **448**, goal centre **x = 240** — per [`docs/rink.md`](docs/rink.md) tables.
- **Vertical:** y = **0** top, **854** bottom; use the **Full Ice Y-Coordinates** table in [`docs/rink.md`](docs/rink.md) for blue lines, centre line, goal mouths/backs (current tunables: e.g. opposition mouth **y = 86**, player mouth **y = 768** — verify against `constants.ts` when exporting).

**In-game:** Add the sprite at position **`(RINK_OFFSET_X, 0)`** and size **480 × 854** so it lines up with physics/graphics. Side padding outside the 480 strip can stay solid letterbox colour or be extended in a separate full-width asset (Option B).

---

## Option B — Full-bleed background: **`CANVAS_WIDTH` × 854**

**Deliverable:** One image **exactly** the current **`CANVAS_WIDTH` × 854`** (read **`CANVAS_WIDTH`** from [`client/src/constants.ts`](client/src/constants.ts) at build time, or log it once in dev).

- Place **vertical guides** at **x = RINK_OFFSET_X** and **x = RINK_OFFSET_X + 480** so the **480 px** ice column matches Option A.
- Art **outside** those guides is **padding** only (not gameplay).

---

## Goals / nets as separate assets (overlay)

Physics and placeholders use sizes from [`PreloadScene.ts`](client/src/scenes/PreloadScene.ts) and geometry from [`rinkGeometry.ts`](client/src/game/rinkGeometry.ts):

| Piece | Logical size (px) | Notes |
|--------|---------------------|--------|
| **Crossbar** (full span) | **116 × 8** | `CROSSBAR_SPAN` × `GOAL_CROSSBAR_HEIGHT` |
| **Each post** | **8 × 30** | `GOAL_POST_WIDTH` × `GOAL_DEPTH` |
| **Back net** (rebound strip) | **100 × 4** | `GOAL_MOUTH_WIDTH` × `GOAL_BACK_NET_HEIGHT` |
| **Mouth zone** (scoring overlap, optional art) | **100 × 4** | `GOAL_MOUTH_WIDTH` × `GOAL_MOUTH_ZONE_HEIGHT` |

**Combined “one texture” net (optional):** A single **116 × 38** px bitmap can stack **30 px** goal depth + **8 px** crossbar height (top-down frame); **anchor** at **centre-x = 240** in rink space (world: **240 + RINK_OFFSET_X**), and align **back edge** to **`OPP_GOAL_BACK_Y` / `PLAYER_GOAL_BACK_Y`** per goal — matching [`getOppositionGoalGeometry` / `getPlayerGoalGeometry`](client/src/game/rinkGeometry.ts).

**Two variants:** Opposition (mouth toward **+y**) vs player (mouth toward **−y**) can share one asset with **vertical flip**, if the art is symmetric.

**HiDPI:** If you author at **@2x**, double each dimension (e.g. **232 × 76** for the combined frame); scale down in Phaser with `setDisplaySize` to the logical sizes above.

**Crease:** Drawn as **Graphics** today (semicircle, **`CREASE_RADIUS` = 54**). Optional separate overlay: semicircle **radius 54** in rink space (diameter **108** width at crease depth) — only if you replace vector crease with art.

---

## What to hand to a designer / prompt (short checklist)

1. **Background (choose one):** **480 × 854** (rink-only, positioned with `RINK_OFFSET_X`) **or** full **CANVAS_WIDTH × 854** with guides at rink edges.
2. **Coordinate reference:** [`docs/rink.md`](docs/rink.md) — **Canvas & Playing Area**, **Straight wall extents**, **Full Ice Y-Coordinates**, **Goal Structure**.
3. **Nets:** Minimum logical sizes **116×8**, **8×30** (×2), **100×4**; or one **116×38** overlay aligned to back/mouth **Y** from constants.
4. **Do not** embed nets in the background if you want them as separate sprites — leave those regions as ice/boards only, or paint **under** where colliders sit so z-order stays: **background → net art → puck/player**.

---

## Optional follow-up (codebase)

- Add a one-line **`export const RINK_ART_SIZE = { w: RINK_WIDTH, h: CANVAS_HEIGHT }`** (and/or log **`CANVAS_WIDTH`**) so designers can read dimensions without mental math — not required for your question but reduces drift from [`docs/rink.md`](docs/rink.md) (which still says “logical canvas width 480” while the game width is larger).
