# Breakaway — Session Handoff: Level Editor → Wave Spawning

**Purpose.** Resume a multi-session effort that turned Breakaway's hardcoded geometry into a
data-driven, editable, persistent level model. Everything below the rink is now data you can drag
and save. **The next task is wave spawning** — making `LevelModel.waves` actually drive the enemy
swarm. This doc is the pick-up point.

---

## Resume in 5 minutes

1. **Get the code to this state.** All of this work lives in the cumulative patch
   `breakaway-corners-and-rink-editor.patch` (27 files, ~2100 insertions). If it isn't committed to
   the repo yet: `git apply --3way breakaway-corners-and-rink-editor.patch`, then commit. (It was
   produced against a clean checkout of `mrmunro/breakaway-game`.)
2. **Verify** (from `client/`): `npx tsc --noEmit` (clean), `npx vitest run` (112 passing, 14 files),
   `npx vite build` (clean). All three were green at handoff.
3. **See the editor.** `npm run dev` → drag rink sliders (top-right), drag rail handles (on the ice),
   export/import/reset the level (bottom-right). Edits auto-save and survive reload.
4. **Next task.** Jump to **"Next task: wave spawning"** below.

---

## Project context

Breakaway is a Phaser 3 + TypeScript arcade hockey game (npm workspaces: `client/` Phaser game,
`server/` lightweight Colyseus session/score sync). The vibe is **hockey + STIGA table-hockey +
pinball**: fast, overwhelming, waves of enemies, multiball, big combat text. The player defends a net
at the near (bottom) end with skaters on **rails** (STIGA rods); enemies swarm from the far (top) end.

**The look** (reference screenshot, treated as a guide not a spec) is a 16-bit pixel-art rink drawn in
**perspective** (a trapezoid). Key architectural decision made this session:

> The perspective is a **rendering** concern, not a simulation one. The sim runs on a **flat 2D
> plane** (Arcade physics, axis-aligned bodies, flat corner arcs/walls/goals); a future projection
> layer maps flat rink-space → screen trapezoid for display. **The flat data model is the right
> substrate and is NOT invalidated by the perspective look.** All editor/model coordinates are flat
> rink-space; the projection is a separate, later "view" track.

The original problem that kicked this off: development had tunnelled into rink-corner physics
(approximating curved corners with ~60 circular "peg" colliders) and lost the fast/overwhelming
essence. The fix was **feel before fidelity** + making geometry data-driven.

---

## What's been done (the arc)

Each step was a disciplined, behaviour-preserving slice (see "How we work"):

1. **Analytic corner reflection** — replaced the 60 peg colliders with a radial reflection off each
   corner arc in `update()` (`cornerReflectPure.ts`). Killed the rabbit hole; corners became one data
   field. Legacy pegs gated off by `USE_ANALYTIC_CORNERS = true`.
2. **Rink as data** — `RinkModel` (`rinkModel.ts`): rounded-rect `bounds` + `cornerRadius` +
   `boardThickness`. Corners derive from it.
3. **Rink editor** — DOM slider panel (`rinkEditorPanel.ts`) + a live model overlay; `activeRink.ts`
   holder the game reads each frame.
4. **Straight boards as data** — `getStraightBoardRects(model)` derives the wall colliders; live
   reposition on edit.
5. **Goals as data** — `getOppositionGoalGeometry(model)` / `getPlayerGoalGeometry(model)`; nets track
   the end walls; live reposition + overlay.
6. **Level content model** — `LevelModel` (`levelModel.ts`) = rink + `enemySpawns` + `waves` (+ tracks,
   added next). Spawns/waves are flat-space, projection-independent.
7. **Tracks as data** — `TrackDef` (`trackModel.ts`): rails as `start` + `segments`
   (`line` | `quadraticBezier`). `createPhase1TrackPaths` derives from `defaultTracks`.
8. **Track editor** — draggable control-point handles on the canvas (`trackEditorOverlay.ts`);
   `activeTracks.ts` holder; `applyTracksToTeammates` rebuilds paths + re-seats skaters live.
9. **Persistence** — auto-save the whole `LevelModel` to `localStorage` (debounced), restore on boot,
   export/import/reset toolbar (`levelToolbar.ts`, `levelPersistence.ts`, `activeLevel.ts`).

Net: rink, walls, corners, goals, and rails are all data-driven, drag-editable, and persistent.

---

## Architecture (layers)

**Data models (pure, no Phaser, unit-tested)** — `client/src/game/`
- `rinkModel.ts` — `RinkModel`, `defaultRink`, `cornerSpecsFromModel`, `serializeRink`/`deserializeRink`.
- `trackModel.ts` — `TrackDef`/`TrackSegment`, `defaultTracks`, `listTrackHandles`, `moveTrackHandle`,
  `cloneTrackDef`, `isTrackDef`.
- `levelModel.ts` — `LevelModel`, `defaultLevel`, `topEndSpawnRow`, `totalEnemies`, `peakPuckCount`,
  `spawnForIndex`, `serializeLevel`/`deserializeLevel`.
- `cornerReflectPure.ts` — `reflectInCorners`, `CORNER_REFLECTORS` (derived from `defaultRink`).

**Live holders (pure, mutable, subscribe-able)** — the game reads these each frame
- `activeRink.ts` — `getActiveRink`/`setActiveRink`/`subscribeActiveRink`/`resetActiveRink`,
  `getActiveCornerSpecs`.
- `activeTracks.ts` — `getActiveTracks`/`setActiveTracks`/`subscribeActiveTracks`/`resetActiveTracks`.
- `activeLevel.ts` — bridge: `getCurrentLevel()` (assembles a `LevelModel` from the holders),
  `applyLevel(level)` (pushes onto holders), `enableLevelAutoSave()`.

**Persistence** — `levelPersistence.ts`: injectable `LevelStore` core (`writeLevelTo`/`readLevelFrom`/
`clearLevelIn`, tested with a fake store) + browser wrappers (`saveLevel`/`loadSavedLevel`/
`clearSavedLevel`) that no-op safely when `localStorage` is unavailable. Key: `breakaway.level.v1`.

**Runtime adapters (Phaser; derive engine objects from the models)** — `client/src/game/`
- `createRink.ts` — builds boards/corners/goals from `getActiveRink()`; `repositionStraightBoards`,
  `repositionGoals` for live edits; `RinkHandles` now carries `straightBoards` + `goalSprites`.
- `rinkGeometry.ts` — `getStraightBoardRects(model)`, goal geometry from model, `getCornerObstacle…`
  (legacy pegs).
- `phase1Tracks.ts` — `pathFromTrackDef`, `createPhase1TrackPaths(tracks)`, `applyTracksToTeammates`.

**Editor / dev UI (dev-only, `import.meta.env.DEV`)** — `client/src/utils/`
- `rinkEditorPanel.ts` (DOM sliders), `trackEditorOverlay.ts` (canvas drag handles),
  `levelToolbar.ts` (export/import/reset).

**Wiring** — `client/src/scenes/GameScene.ts`
- `create()`: (dev) `loadSavedLevel()` → `applyLevel()` **before** building rink/skaters; builds rink
  from active rink, skaters from `getActiveTracks()`; mounts editors; subscribes to rink/track changes
  to live-reposition boards/goals/corners and re-seat skaters; `enableLevelAutoSave()`; disposes all on
  `SHUTDOWN`.

**Docs / config** — `docs/rink.md` and `.cursorrules` updated to describe analytic corners and warn
against re-adding pegs. `USE_ANALYTIC_CORNERS` flag in `constants.ts`.

---

## Data model reference

```ts
// rinkModel.ts
interface RinkModel { schemaVersion: number; bounds: { left; right; top; bottom };
                      cornerRadius: number; boardThickness: number; }

// trackModel.ts
type TrackSegment = { type: 'line'; to: {x;y} }
                  | { type: 'quadraticBezier'; to: {x;y}; control: {x;y} };
interface TrackDef { id: string; start: {x;y}; segments: TrackSegment[]; }

// levelModel.ts
type FormationKind = 'umbrella' | 'swarm';
interface SpawnPoint { id: string; x: number; y: number; }
interface WaveDef { id: string; enemyCount: number; puckCount: number;
                    spawnIntervalMs: number; formation: FormationKind; }
interface LevelModel { schemaVersion: number; name: string; rink: RinkModel;
                       enemySpawns: SpawnPoint[]; waves: WaveDef[]; tracks: TrackDef[]; }
```

`defaultLevel` ships 5 far-end spawn anchors and an escalating ramp:
`wave_1` 4 enemies / 1 puck / 900ms, `wave_2` 6 / 2 / 700ms, `wave_3` 9 / 3 / 500ms.
All flat rink-space px, origin top-left. Coordinate space matches bounds/corners/goals.

---

## How we work (keep this discipline)

Every change is a **small, verified slice**:
1. **Model the thing as data** (pure module, no Phaser).
2. **Derive the runtime from it**, defaulting to the existing constants so it's **behaviour-preserving**.
3. **Prove it** — unit-test the data against the old constants/expected values (Phaser can't import in
   vitest — it touches `window` — so test the pure data + adapters are 1:1 structural mappings).
4. **Editor + live update** — read from the active holder; reposition/rebuild on change.
5. **Persistence** rides along automatically (it's the whole `LevelModel`).

Conventions: `noUnusedLocals`/`noUnusedParameters` are **on** — prune imports when refactoring.
Dev-only tooling gated by `import.meta.env.DEV`. After each slice, verify with
`tsc --noEmit` + `vitest run` + `vite build`, then regenerate the cumulative patch and call out honest
carry-over limitations.

Verify commands (from `client/`):
```
npx tsc --noEmit
npx vitest run
npx vite build
```

---

## NEXT TASK: wave spawning

**Goal.** Make `LevelModel.waves` + `enemySpawns` actually drive the enemy swarm — spawn
`wave.enemyCount` opponents over time (`spawnIntervalMs`) at the far-end spawn anchors, advance to the
next wave when the current one is cleared. This is the screenshot's swarm and the biggest visible
payoff so far.

**Data already in place (consume these):**
- `defaultLevel.waves: WaveDef[]` — counts, cadence, formation, puckCount per wave.
- `defaultLevel.enemySpawns: SpawnPoint[]` — far-end anchors (from `topEndSpawnRow(rink, 5)`).
- `spawnForIndex(level, n)` — round-robins an anchor for the nth skater.
- `totalEnemies(level)`, `peakPuckCount(level)` — helpers.

**Current state to refactor (the integration surface):**
- `phase1OppositionUmbrella.ts` → `createPhase1OppositionUmbrella(...)` currently creates
  **`OPP_COUNT_OUTFIELD` opponents all at once** at **fixed formation anchors** (`FORM_LEFT_X`,
  `FORM_RIGHT_X`, `PHASE1_UMBRELLA_PERIM_Y`). It does **not** use `enemySpawns`, `WaveDef`, or timed
  entry. The pool `maxSize` is `OPP_COUNT_OUTFIELD`.
- `GameScene.ts`: holds `this.phase1Opposition` (umbrella handles) and `this.oppSharedState`. Wave
  notions exist but are **stubbed**: `phase1LifeLostThisWave` (stub "until goal wiring"),
  `updatePhase1WaveClearBonus()` (fires the first frame all outfielders are eliminated without a
  concession). There is **no** multi-wave progression or timed spawning yet.
- `updatePhase1OppositionUmbrella(...)` runs the AI each frame (the "umbrella" defensive formation).
  Note the documented failure mode in `docs/hockey-sense.md`: all skaters blend ~62/38 toward the
  puck and jam the crease — relevant to making a *swarm* read as intense-but-legible.

**Recommended first slice (data-driven + testable):**
1. **Pure `WaveRunner`** (`waveRunner.ts`, no Phaser): a small state machine/timeline. Given
   `level.waves`, it tracks current wave index, a spawn timer, and how many of the current wave remain
   to spawn / are alive. Expose pure transitions: `tick(state, dtMs) → { state, spawnRequests: n }`,
   `onEnemyEliminated(state) → state`, `isWaveCleared(state)`, `advanceWave(state)`. Unit-test the
   cadence (spawns at `spawnIntervalMs`), the per-wave counts, and wave advance on clear.
2. **Phaser glue in GameScene**: drive enemy entry from the runner — spawn each enemy at
   `spawnForIndex(level, globalIndex)` (far end), then let it move into/with the umbrella AI. Size the
   opposition pool to `max(enemyCount)` across waves (`Math.max(...waves.map(w => w.enemyCount))`)
   instead of the fixed `OPP_COUNT_OUTFIELD`. Replace the wave-clear stub with the runner's
   `isWaveCleared`, advancing to the next wave (with a short intermission) and keeping the existing
   wave-clear bonus.
3. **Formation**: keep `formation: 'umbrella'` mapped to the current AI for now; `'swarm'` (looser,
   more enemies pressing) is a later AI variant.

**Gotchas / decisions to make:**
- **`puckCount` needs multiball**, which doesn't exist yet (sim is single-puck). Either (a) implement
  multiball first as its own slice (spawn/own/score N pucks), or (b) ship wave spawning with
  `puckCount` ignored (documented) and add multiball after. Recommend (b) then (a).
- **Spawn vs formation anchors**: enemies should *enter* at `enemySpawns` (far end) but the umbrella AI
  expects formation anchors (`FORM_*`). Decide: spawn at anchor → lerp into formation, or re-derive
  formation slots from the model. Simplest first: spawn at `enemySpawns`, hand to existing AI.
- **Live editability**: spawns/waves aren't editable in-app yet, but they're already in the saved
  payload and the drag-handle system (`listTrackHandles`/`moveTrackHandle` pattern) is the template for
  adding spawn-point handles later.
- **Eliminations**: wire `onEnemyEliminated` to the existing elimination path (spinning/checked enemies
  are removed via the spinning-ricochet flow; see `activeSpinningOppositionCount`, `shouldCountSpinningRicochet`).

---

## Design note: puck chaos vs. controllability (playtest finding)

**Observation (playtest).** The fast, near-chaotic pinball puck feel — the thing we *want* — is in
tension with players' (human **and** CPU) ability to collect and control the puck. In practice it
reads as chasing the puck and frequently missing it / passing it by. The **checking** mechanic has a
milder version of the same problem (fast relative motion → whiffed contact).

**Core principle.** Decouple *chaos-as-spectacle* from *puck-as-a-controllable-object*. Pinball fun is
visual/audio overwhelm (bouncy boards, multiball, fast caroms); hockey fun is control and timing. Keep
global chaos while making the **one puck being contested** feel catchable via *local* forgiveness. The
frustrating failure mode is when chaos and control are **coupled** — every puck equally fast and
equally un-catchable. They can be separated.

**Diagnose first.** Is the whiff a *physics-resolution* problem (the puck tunnels past the catch zone
between frames) or a *speed* problem (puck genuinely faster than a player can position for)? Almost
certainly both. The first is a correctness fix; the second is tuning/assist. Today: `PUCK_BOUNCE = 0.9`,
`PUCK_MAX_VELOCITY = 1080`, small body (`PUCK_BODY_DIAMETER = 12`), little/no ice friction → loose pucks
stay fast indefinitely, and collection likely tests single-frame overlap.

Options, grouped (favour making each a tunable **editor/config knob** — this *is* the "feel dial"):

### 1. Collection forgiveness (catch without slowing the puck)
- **Swept collection** — *highest impact, correctness fix.* Test the puck's *path segment this frame*
  against the player's catch radius (swept circle / capsule), not a single-frame overlap. Fixes the
  literal "fast puck tunnels past" whiff — the puck really did cross the catch zone, just between
  frames. Contained, not a cheat.
- **First-touch trap / damping** — on a contact that isn't a clean collect, bleed a fraction of the
  puck's speed (a cushioning "trap") so a near-miss becomes a *slow loose puck next to you* instead of
  a violent carom. STIGA/hockey-authentic; preserves global chaos, creates local control.
- **Conditional magnetism** — a larger "catch" radius that gently attracts the puck only when the
  closing angle/speed is favourable (or a button is held). Tune carefully; too much reads as sticky and
  removes skill.

### 2. Puck energy shaping (keep peak chaos, kill the un-catchable steady state)
- **Loose-puck speed decay** — add ice friction / per-bounce energy loss so the puck is explosive right
  after a hit but **settles into a controllable band** over ~0.5–1s. Keeps big moments, removes
  perpetual un-catchable drift. Simplest global lever.
- **Restitution by context** — high bounce off boards/bumpers (pinball); lower restitution/damping off
  *players* and in the defensive zone so the puck doesn't carom away from a collection attempt.
- **Two speed caps** — higher for freshly-shot pucks, lower for "loose" pucks.

### 3. Player reach & agency (close the chase gap — adds skill, not slowness)
- **Stick-reach collection** — collect at the swept *stick blade* segment (reach already modelled in
  `stickGeometry` / `getStickSegment`), not the body. Turns "I was close" into "I got it."
- **Intercept-aim (lead the puck)** — move/aim toward the puck's *predicted intercept point*, not its
  current position. For CPU, just better targeting; for the human, a soft movement assist. Directly
  attacks "chasing and missing."
- **Dash/lunge** — a short burst toward a nearby loose puck; agency to close the last gap.

### 4. Checking (same root cause)
- Apply **swept** contact to the check hitbox + a small **forgiveness window**, so a check lands when
  the swept stick/body segment crosses the target's path this frame.
- Optional slight **check magnetism** toward a valid target (NHL-style) so committed checks connect.

### 5. Perception / framing (make chaos feel intentional, not random)
- **Telegraph collectability** — highlight/trail or brief slow-mo when a catchable puck is near, so the
  player can position. Perception, not physics (ties into `JuiceManager`).
- **Multiball control vs. spectacle** — when several pucks are live, consider only *one* being the
  scoreable/"live" puck (highlighted) while the rest are spectacle, so the player isn't asked to track
  N fast pucks for *control*.

### Recommended starting combination
Cheapest high-impact set, in order: **(a) swept collection** (removes the literal whiff) → **(b)
loose-puck speed decay** (loose pucks catchable; shots/bounces stay explosive) → **(c) first-touch trap
damping** (near-misses become local loose pucks). Re-test; if still chasing, add **stick-reach
collection** + **intercept-aim**. Layer **restitution-by-context** and **conditional magnetism** only if
needed — they're the easiest to over-tune into stickiness.

### Notes
- Make these **config knobs** (puck friction, loose vs. shot cap, board-vs-player restitution, catch
  radius, trap-damping factor, magnetism strength). This is the concrete form of the "fast +
  overwhelming vs. controllable" feel dial flagged at project start, and it fits the data-driven
  direction — a `FeelConfig` alongside the level model (and a candidate for the editor).
- Keep every assist **conditional** (favourable angle/speed, or button/timing) so it adds skill
  expression rather than auto-collecting.
- **Sequencing:** a *feel-tuning* track that can run in parallel with wave spawning, **but multiball
  multiplies the controllability problem** — land collection forgiveness *before* multiball.

---

## Open threads / backlog (not blockers)

- **Perspective renderer** — flat sim only; the rink-space → trapezoid projection is unbuilt. This is
  the "view" track. The flat editor is the correct authoring surface for it (author flat, preview
  projected).
- **Painted art not data-driven** — board/goal/corner colliders are invisible (`alpha:0`); the visible
  rink is the bitmap (`full_rink_bg`) which does NOT move when you edit. Pixel-art sprites + projected
  rink art + ad boards are future (Spriterrific pipeline feeds this).
- **Multiball** — single-puck sim; `WaveDef.puckCount` is declared but unconsumed.
- **Spawns/waves not editable in-app** — round-trip through save/load/export, but no handles yet.
- **Goal/track dimensions still constants** — only positions are model-driven (depth, mouth width, post
  width, etc. remain constants).
- **AI tracks vs model** — netminder/track AI still reads `POST_*_CX` / `*_GOAL_*_Y` constants, so under
  heavy live editing they lag the model. Identical at defaults; reconcile when AI meets the model.
- **`createPhase1TrackPaths` assumes 3 rails** (fixed teammate setup indexed by position). Adding/removing
  rails needs this generalised.
- **Persistence is dev-only, single-slot, last-write-wins** (`breakaway.level.v1`). No named saves / level
  library yet. To drive a *shipped* level from a save, run `applyLevel(loadSavedLevel())` outside the DEV
  guard.

---

## Editor quick reference (`npm run dev`)

- **Rink Editor** (top-right DOM panel): sliders for `cornerRadius`, `bounds.{left,right,top,bottom}`,
  `boardThickness`; live JSON; Copy / Download / Reset / Apply (rink-scoped).
- **Track handles** (on the ice): cyan dots = anchors, pink = bezier control (with tether). Drag to
  reshape rails; skaters re-seat live.
- **Level toolbar** (bottom-right): Export (full level JSON), Import (paste → apply), Reset (clear save
  + defaults). Auto-save is continuous; reload to confirm persistence.

---

## Status at handoff

- Tests: **112 passing across 14 files**; `tsc --noEmit` clean; `vite build` clean.
- Cumulative work: `breakaway-corners-and-rink-editor.patch` (27 files changed).
- Everything additive/behaviour-preserving — no gameplay changes vs the pre-editor build at default
  settings.
