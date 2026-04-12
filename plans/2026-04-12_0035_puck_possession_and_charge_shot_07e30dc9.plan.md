---
name: Puck possession and charge shot
overview: Introduce puck possession (stick carry ahead of P1), variable shot power from X hold duration (charge 0–1 mapped to tunable min/max speeds), and restrict shooting to possession only. Extend inputState and keyboard for hold/release semantics without raw keys in update; add all tunables to constants.ts and sync docs.
todos:
  - id: constants-docs
    content: Add PUCK_* carry + charge + min/max shot constants; update CONSTANTS.md + controls.md
    status: completed
  - id: inputState-keyboard
    content: inputState.shootKeyHeld; p1Keyboard keydown/keyup X; remove shootPressed for game path
    status: completed
  - id: shootPuck-refactor
    content: computePuckShotVelocity(..., shotSpeedPx); update tests
    status: completed
  - id: gamescene-possession
    content: Overlap pickup, carry positioning, charge while held, release shot, loose physics
    status: completed
  - id: titlescene-align
    content: "TitleScene: carry/release or equivalent lobby behaviour without old shootPressed"
    status: completed
isProject: false
---

# Puck physics: possession, carry, and charge shot

## Goals (from your spec)

- **Possession:** When P1 **overlaps** the loose puck, the puck enters **carried** state: it sits **ahead** of the player in the **current movement / facing** direction, at low speed (not a fast slap shot).
- **Direction changes:** While carried, each frame the puck follows **ahead** of the player along the same direction as movement intent (`inputState.p1.moveVector` when non-zero; when stationary, use **last move direction** or default **toward opposition goal** per fixed Y-up play — e.g. fallback `Vector2(0, -1)`).
- **Shoot only with possession:** **X** only **charges / releases** a shot when the puck is **carried**. If the puck is loose elsewhere, **X** does nothing (no charge accumulation, no shot).
- **Variable power:** Shot speed is **not** a single constant; **hold X** increases charge; **release X** fires with speed interpolated between configurable **min** and **max** shot speeds. **Tap** (quick release) should still produce a **minimum** meaningful power via a configurable floor fraction.
- **No magic numbers:** New behaviour must use named constants in [`client/src/constants.ts`](client/src/constants.ts); update [`docs/CONSTANTS.md`](docs/CONSTANTS.md) (and adjust [`docs/controls.md`](docs/controls.md) shooting section to describe possession + charge, without contradicting [ARCHITECTURE.md](docs/ARCHITECTURE.md) multiplayer note — server puck authority remains a future step).

## Design

```mermaid
stateDiagram-v2
  direction LR
  loose: Puck_loose_Arcade
  carried: Puck_carried_manual
  loose --> carried: overlap_P1_puck
  carried --> loose: release_X_shot
```

- **Loose:** Normal Arcade body on the puck (existing drag/bounce/max velocity against boards/goals). **No** player–puck **collider** (would fight stick behaviour); use **`physics.add.overlap`** to detect pickup.
- **Carried:** Each `update`, **position** the puck at `playerCenter + facing * PUCK_CARRY_OFFSET_PX` (facing = normalized `moveVector`, or last stored direction, or default up-ice). Set puck velocity **0** (or clamp to a small **PUCK_CARRY_MAX_SPEED** if you prefer velocity sync — prefer **position** + zero velocity for predictable stick feel). Optionally **disable** puck-vs-boards briefly only if needed — usually not; puck is inside player silhouette.
- **Shot:** On **X release** (not keydown), if **carried** and charge ≥ minimum, apply velocity using **charged speed** and direction from existing `computePuckShotVelocity` logic (stationary fallback toward goal, else player velocity direction). Then set **carried = false** and restore normal puck physics.

**Charge model:** While `carried && inputState.p1.shootKeyHeld`, increase `charge01` by `PUCK_CHARGE_PER_SECOND * dtSeconds`, capped at `1`. On transition `shootKeyHeld: true → false` (release), if `carried`, compute `power = max(PUCK_CHARGE_MIN_FRACTION, charge01)` then `shotSpeed = lerp(PUCK_SHOOT_SPEED_MIN, PUCK_SHOOT_SPEED_MAX, power)`. Reset `charge01` after shot. **Do not** increase charge when not carried.

**Legacy constant:** Replace single-purpose `PUCK_SHOOT_SPEED` usage for gameplay shots with **min/max**; either keep `PUCK_SHOOT_SPEED` as **alias** for max in `constants.ts` for backward compatibility in docs, or rename table in CONSTANTS.md to `PUCK_SHOOT_SPEED_MAX` and migrate references.

## Input layer ([`client/src/inputState.ts`](client/src/inputState.ts), [`client/src/input/p1Keyboard.ts`](client/src/input/p1Keyboard.ts))

- Add **`shootKeyHeld: boolean`** (keydown X → true, keyup X → false). **Remove** or stop using **edge-only** `shootPressed` for **GameScene** (TitleScene can migrate to release-based shot too — see below).
- **`update()`** may read `shootKeyHeld` and `moveVector` only — **no** `Keyboard` API in scene `update()`.
- Track **previous-frame** `shootKeyHeld` inside **GameScene** (private field) to detect **release** edge for firing.
- **Space / flipper** unchanged.

## GameScene ([`client/src/scenes/GameScene.ts`](client/src/scenes/GameScene.ts))

- Fields: `puckCarried`, `puckCarryFacing` (`Phaser.Math.Vector2` or two numbers), `shootCharge01`, `prevShootKeyHeld`.
- **Overlap** `player` × `puck`: if `!puckCarried`, set `puckCarried = true`, init carry facing from `moveVector` or default.
- **`update`:** Player acceleration unchanged. If `puckCarried`: **place** puck ahead of player; if `shootKeyHeld`, **accumulate** charge (only when carried). If **released** (`prevShootKeyHeld && !shootKeyHeld`) and carried: **fire** if charge ≥ `PUCK_CHARGE_MIN_FRACTION` (or always fire with at least min fraction). Apply shot via refactored [`client/src/game/shootPuck.ts`](client/src/game/shootPuck.ts). If **not** carried, **do not** change charge on X.
- **Loose** puck: no manual position; overlap can re-acquire.
- **Optional:** When **not** carried, reset `shootCharge01` to `0` to avoid stale charge — or only accumulate when carried so stale charge is impossible.

## shootPuck helper ([`client/src/game/shootPuck.ts`](client/src/game/shootPuck.ts))

- Extend **`computePuckShotVelocity`** (or add `computePuckShotVelocityWithSpeed`) to take **`shotSpeedPx`** (or `power01` + min/max inside the function reading constants) instead of hardcoding `PUCK_SHOOT_SPEED`.
- Keep **Breakaway** and **MIN_SHOOT_SPEED** rules where they still apply; clarify interaction: **carried shot** may use **player velocity direction** with **charged** speed; stationary fallback toward goal still uses same **shot speed** from charge.

## TitleScene ([`client/src/scenes/TitleScene.ts`](client/src/scenes/TitleScene.ts))

- Align with **hold + release** for lobby puck (same charge constants, **min fraction** on tap) **or** treat lobby as **always “possession”** once puck is touched — simplest: **same** overlap → carried for title puck, **release** to shoot toward start net. Ensures one keyboard story and removes `shootPressed` one-shot if possible.

## Tests ([`client/src/game/shootPuck.test.ts`](client/src/game/shootPuck.test.ts))

- Add cases for **variable** `shotSpeedPx` output magnitude.
- Possession logic is scene/physics-heavy — keep unit tests on **pure** math only.

## Docs

- **[docs/CONSTANTS.md](docs/CONSTANTS.md):** New/updated rows: carry offset, carry max speed (if used), `PUCK_SHOOT_SPEED_MIN` / `PUCK_SHOOT_SPEED_MAX`, charge rate, min charge fraction, optional max charge time derived from rate.
- **[docs/controls.md](docs/controls.md):** Document **X hold = charge**, **release = shoot**, **only while carrying puck**; note touch parity later.

## Out of scope (unless you add)

- Colyseus replication of possession/charge (ARCHITECTURE.md: server authority for puck later).
- Touch DOM buttons for hold-to-charge (structure supports `shootKeyHeld` from DOM).
