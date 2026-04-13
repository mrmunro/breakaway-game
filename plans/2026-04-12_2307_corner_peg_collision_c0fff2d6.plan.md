---
name: Corner peg collision
overview: Address corner snagging by tightening the faceted arc (peg count and/or overlap) before resorting to 40–50 pegs per quarter, and document why the player’s rectangular Arcade body amplifies the issue.
todos:
  - id: geom-min-n
    content: Compute or pick CORNER_PEGS_PER_QUARTER so adjacent peg chords touch/overlap (start ~11–15, tune by playtest)
    status: completed
  - id: optional-inset
    content: If needed, add radial inset for peg centers only (tunable constant) in getCornerObstaclePositions
    status: completed
  - id: tests-update
    content: Update rinkGeometry tests for new count and on-arc invariants
    status: completed
  - id: playtest-profile
    content: Playtest corner slides (puck parallel to boards) and watch frame cost if peg count rises
    status: completed
isProject: false
---

# Corner peg collision and smoother corner sliding

## What the code actually does

- Corner obstacles are **circular** static bodies: [`createCornerObstacles`](client/src/game/createRink.ts) uses `setCircle(CORNER_OBSTACLE_RADIUS)` and `refreshBody()` — not square peg AABBs. The 16×16 display size is visual only.
- Positions come from [`getCornerObstaclePositions()`](client/src/game/rinkGeometry.ts): `CORNER_PEGS_PER_QUARTER` pegs per corner, evenly spaced in angle from each quarter’s `startAngle` to `startAngle + π/2` (see `k / (n - 1) * span`).
- **Player** uses a **square** Arcade body (`setSize(PLAYER1_BODY_SIZE)` in [`GameScene.ts`](client/src/scenes/GameScene.ts)). **Puck** uses `setCircle`. A rect sliding along a **chain of circles** naturally **catches** in the **valleys** between adjacent circles when chord spacing exceeds **2× peg radius**.

## Why “stuck” happens (and why 9 pegs can be too few)

With `CORNER_RADIUS = 100`, `CORNER_OBSTACLE_RADIUS = 8`, and **n = 9** pegs over 90°, the angular step is `(π/2) / 8`. The **chord** between consecutive peg centers is roughly `2·R·sin(Δθ/2) ≈ 19.5` px, while **touching** circles need center distance ≤ **16** px. So there are **small gaps** between pegs — enough for a **24×24** AABB to wedge or chatter. Increasing to **40–50** pegs per quarter would **massively** overlap adjacent circles and add **~160–200** static bodies total — likely **overkill** for broadphase and hard to justify without measuring.

## Recommended direction (better than jumping to 40–50)

1. **Derive a minimum peg count (or a small cap)** from geometry so adjacent peg circles **touch or slightly overlap** along the inner arc:
   - Treat peg centers on the circle of radius `CORNER_RADIUS` (current behavior).
   - Require chord between neighbors ≤ `2 * CORNER_OBSTACLE_RADIUS - ε` (e.g. ε = 0.5–1 px) to eliminate faceting gaps, **or** equivalently solve for minimum integer `n` per quarter.
   - Back-of-envelope: for `R=100`, `r=8`, **n ≈ 11** is already in the “touching / nearly touching” range — far below 40. **Tune with playtest** in the **11–20** range before considering higher counts.

2. **Optional overlap placement (if still snagging):** Add a constant such as `CORNER_PEG_RADIAL_INSET_PX` (or scale `CORNER_RADIUS` **only for peg placement**) so peg centers sit **slightly inside** the visual arc, making circle–circle coverage overlap intentionally. That smooths the effective contact without doubling body count. Keep puck/player rules in mind: puck must still **deflect** sensibly off corners ([`.cursorrules`](.cursorrules) / [`docs/rink.md`](docs/rink.md)).

3. **Only if still insufficient:** Increase `CORNER_PEGS_PER_QUARTER` in steps (e.g. 15 → 20) and profile; **40–50** per quarter only if profiling shows no issue and playtest still demands it.

4. **Larger gameplay change (optional, separate decision):** Using a **circular** player body (`body.setCircle`) would reduce corner chatter globally but changes **all** collisions — out of scope unless you explicitly want that tradeoff.

## Implementation touchpoints (when you implement)

- [`client/src/constants.ts`](client/src/constants.ts): `CORNER_PEGS_PER_QUARTER` (and any new inset/overlap tunable).
- [`client/src/game/rinkGeometry.ts`](client/src/game/rinkGeometry.ts): `getCornerObstaclePositions()` if radial inset is added (still **pure geometry**, easy to unit test).
- [`client/src/game/rinkGeometry.test.ts`](client/src/game/rinkGeometry.test.ts): update expected peg count / on-arc assertions.
- **Docs:** [`docs/CONSTANTS.md`](docs/CONSTANTS.md) / [`docs/rink.md`](docs/rink.md) only if you want docs aligned — per project habit, only if you ask.

## Out of scope (given Arcade-only rules)

- Rotated rectangular statics for a “true” arc (Arcade ignores rotation on AABB collision).
- Matter.js or custom non-Arcade physics engines (forbidden by project rules).

```mermaid
flowchart LR
  subgraph cause [Snag mechanics]
    rectPlayer[Player AABB 24x24]
    circlePegs[Faceted circle chain]
    gaps[Gaps between pegs]
    rectPlayer --> gaps
    circlePegs --> gaps
  end
  subgraph fix [Preferred fixes]
    denser[Tighter peg spacing or overlap]
    optionalInset[Optional radial inset]
  end
  gaps --> denser
  denser --> optionalInset
```
