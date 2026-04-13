---
name: Rink proportions goals camera
overview: "Three independent work tracks: (1) document and optionally expand behind-the-net / end-zone proportions per hockey layout; (2) clarify top-down net semantics and align goal visuals/colliders so the puck can enter the net opening; (3) define a camera/zoom/scroll strategy for a larger on-screen ice feel, with an explicit decision on whether logical canvas size stays fixed."
todos:
  - id: task-a-endzone
    content: "Task A: Add behind-net / end-zone dimensions to rink.md + CONSTANTS; re-anchor Y ladder and migrate rinkGeometry, markings, dependent spawns/HUD"
    status: pending
  - id: task-b-nets
    content: "Task B: Document top-down net semantics; audit goal colliders/visuals so mouth entry and crossbar-at-back read correctly"
    status: pending
  - id: task-c-camera
    content: "Task C: Decide C1 vs C2; implement camera zoom (~70% fill), bounds, smooth follow/scroll; fix HUD scroll factor"
    status: pending
isProject: false
---

# Rink improvements — three separate implementation tracks

Each section is **self-contained** so you can ask to build **Task A**, **Task B**, or **Task C** separately.

---

## Context from your docs (answers Q1)

[`docs/rink.md`](docs/rink.md) **does** specify **goal depth** (30 px mouth → back), **mouth Y**, **back-of-net Y**, **goal line**, and **crease** — see “Full Ice Y-Coordinates” and “Goal Structure” (lines ~123–184). It does **not** currently define a **named** dimension for **NHL-style “space behind the net”** (the trapezoidal / end-zone strip where play continues behind the goal). In the current map, the **inner top board** is at **y=16** and the **opposition goal mouth** at **y=26**, so only **10 px** of ice lies between the end boards and the goal mouth along Y — that reads as **very tight** compared to a real rink’s behind-the-net area.

So: **partially documented** (goal geometry), **not** explicitly documented as a **proportional behind-net zone** you can tune for “hockey feel.”

---

## Task A — End-zone proportions and “behind the net”

**Goal:** Make the rink feel closer to ice hockey by giving **clear doc + constants** for end-zone layout, including **playable space behind / around the net** (within your top-down 2D model).

**Suggested approach**

1. **Design pass (docs first)**  
   - Add a short subsection to [`docs/rink.md`](docs/rink.md): *End zone / behind the net (top-down)* — define what “behind the net” means in **Y** (for top goal: between **back of net** and **end boards**; for bottom goal: symmetric).  
   - Optionally reference **scaled ratios** from real IIHF/NHL geometry (neutral zone vs attacking zone vs behind-net depth) **without** claiming 1:1 pixel mapping — e.g. “target ratio R of defensive-zone height to total ice height.”

2. **Constants**  
   - Add tunables in [`docs/CONSTANTS.md`](docs/CONSTANTS.md) and [`client/src/constants.ts`](client/src/constants.ts): e.g. `END_BOARD_TO_GOAL_LINE_PX`, `BEHIND_NET_DEPTH_PX` (or whatever names match the diagram), then **derive or re-anchor** existing Ys (`OPP_GOAL_MOUTH_Y`, `OPP_GOAL_BACK_Y`, blue lines, crease, spawns) from a **single coordinate ladder** so proportions stay editable.

3. **Code + art implications**  
   - Update [`client/src/game/rinkGeometry.ts`](client/src/game/rinkGeometry.ts) goal helpers and [`client/src/game/createRink.ts`](client/src/game/createRink.ts) markings; adjust any hardcoded HUD Ys in constants that key off blue lines / zones.  
   - **Ripple:** [`docs/rink.md`](docs/rink.md) tracks, formations, spawns — anything keyed to fixed Y (see [`docs/phase1.md`](docs/phase1.md) etc.).

**Deliverable:** Documented proportions + migrated constants; gameplay area **larger** in the **vertical** sense at the ends (if you increase behind-net space), without mixing in Tasks B/C unless you want one PR.

---

## Task B — Top-down nets: mouth, posts, crossbar, scoring

**Goal:** Treat the game as **strictly 2D top-down** (no vertical “height” dimension). The **crossbar** is **visible** as the **back edge** of the goal frame; the **puck** must **enter through the mouth** (between posts, “under” the crossbar in the **plan** view — i.e. not blocked by the wrong collider).

**Current implementation (baseline)**  
[`client/src/game/rinkGeometry.ts`](client/src/game/rinkGeometry.ts) places **posts** as tall **Y-spanning** bodies between mouth and back; **crossbar** and **back net** sit at **back Y** (`OPP_GOAL_BACK_Y` / `PLAYER_GOAL_BACK_Y`); **mouth zone** is a thin overlap strip at the mouth ([`docs/rink.md`](docs/rink.md) goal tables). That is already *mostly* “opening at mouth, frame at back.”

**Gaps to close (typical fixes)**

1. **Documentation**  
   - In [`docs/rink.md`](docs/rink.md), add a **Top-down interpretation** bullet list: mouth = scoring line crossing; posts = **side** boundaries of the opening; crossbar = **back** boundary of the frame (visual + optional thin collision); interior = where puck may settle after overlap.

2. **Physics vs feel**  
   - Audit **Arcade** colliders: ensure **nothing** treats the **crossbar** as blocking the **mouth strip** (it should sit at **back** Y only — already true in geometry).  
   - If **posts** are too “thick” along Y for entry at an angle, tune **post** body size or use **only** the **mouth-adjacent** segment of each post for **blocking** (advanced; only if playtests show snagging).

3. **Visuals**  
   - Placeholder art: draw **crossbar** as a **line across the back** of the frame; **mouth** as **open** (no fill blocking the crease side). Bottom goal: same **top-down** language (crossbar “over” goal line = **back** edge of frame in Y).

**Deliverable:** Doc clarity + small constant/geometry tweaks + visual pass; **no** requirement to change canvas size or camera (that’s Task C).

---

## Task C — “70% screen” ice, zoom, smooth scrolling

**Goal:** The **playable ice** should **feel** larger and use ~**70%** of the **visible screen**; for **full-rink** phases, the **camera** should **follow** puck/player and **scroll** smoothly when they move off-center.

**Invariant conflict to resolve explicitly**  
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`.cursorrules`](.cursorrules) state **logical canvas 480×854** fixed. Task C must choose:

| Option | Effect |
|--------|--------|
| **C1 — Fixed world, camera only** | Keep **480×854** world; use **Phaser camera** `zoom` + `setBounds` + `startFollow` / **lerp** so the **view** shows a **subset** of the world at higher zoom — **scroll** when puck/P1 move. HUD may need **`setScrollFactor(0)`** or a **DOM overlay** so scoreboard stays screen-fixed. |
| **C2 — Larger logical world** | **Increase** `CANVAS_WIDTH` / `CANVAS_HEIGHT` (or world size separate from game config) and **update all docs/rules** — large migration. |

**Recommended default for a first slice:** **C1** — no change to logical coordinate contract until you explicitly approve **C2**.

**Implementation sketch (C1)**

- [`client/src/main.ts`](client/src/main.ts) / [`client/src/scenes/GameScene.ts`](client/src/scenes/GameScene.ts): main camera **bounds** = full rink; **zoom** chosen so **visible height** (or **visible area**) ≈ **70%** of the **scaled game canvas** (may require reading display size vs **logical** size carefully — see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) “letterbox” note).  
- **Follow target:** weighted blend of **puck** and **player** (or puck-only in fast play).  
- **Smoothing:** `camera.lerp` or **manual** `scrollX/Y` lerp in `update()`.  
- **TitleScene / non-game:** may stay **unscrolled** / zoom 1.

**Deliverable:** Camera subsystem + tuning constants (`CAMERA_ZOOM`, `CAMERA_LERP`, follow weights); optional follow-up: **C2** world expansion as a **separate** project decision.

---

## Dependency graph

```mermaid
flowchart LR
  A[TaskA_EndZoneDims]
  B[TaskB_NetTopDown]
  C[TaskC_CameraScroll]
```

No **hard** dependency: B can ship before A. A and C interact only if you **change world size** (A with C2) or **move goals** (A may shift follow bounds). Prefer order: **B** (net clarity) → **A** (proportions) → **C** (camera), or **C** alone if only “feel bigger” matters first.
