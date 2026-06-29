# Breakaway — Rink Dimensions & Coordinate Map
# Feed this file when building GameScene, creating goals, placing blue lines, or positioning entities.
# Also load: ARCHITECTURE.md (coordinate system invariants)
# Background / net art sizes: [rink-art-assets.md](rink-art-assets.md)

## Canvas & Playing Area
| Dimension | Value | Notes |
|---|---|---|
| Rink layout width (`RINK_WIDTH`) | 480 px | Ice/board **x** coordinates in this doc use **0..480** (fixed). |
| Phaser game width (`CANVAS_WIDTH`) | (computed) | `ceil(RINK_WIDTH × CAMERA_ZOOM × (1 + RINK_X_MARGIN_FRAC))` — wider than 480 for defensive zoom + margin. See `constants.ts`. |
| Game height (`CANVAS_HEIGHT`) | 854 px | 9:16; **y** is always **0..854** in logical space. |
| Rink horizontal offset (`RINK_OFFSET_X`) | `(CANVAS_WIDTH − 480) / 2` | World **x** = rink **x** + this when placing the 480 px-wide slice. |
| Board thickness | 16 px | Each side — left board x=0..16, right board x=464..480 |
| Playing width | 448 px | x=16 to x=464 |
| Centre x (rink space) | 240 px | Goals and crease centred here in **rink** coordinates |
| World centre (`CENTRE_X`) | `CANVAS_WIDTH / 2` | Horizontal centre in Phaser world space (≠ 240 when `CANVAS_WIDTH` > 480) |
| Corner radius | 100 px | Arc radius — ~22% of playing width, proportional to NHL rink |
| Phaser scale mode | `Phaser.Scale.FIT` | Letterboxes on large screens; identical game coords on all devices |

## Rink Corner Geometry

The rink has curved corners, matching the proportions of a real hockey rink. Each corner is a quarter-circle arc of radius **100 px**.

### Straight wall extents (inner board faces)
| Wall | Start | End | Y or X |
|---|---|---|---|
| Top | x=116 | x=364 | y=16 |
| Bottom | x=116 | x=364 | y=838 |
| Left | y=116 | y=738 | x=16 |
| Right | y=116 | y=738 | x=464 |

The straight section of the top/bottom wall spans 248 px. Goals are centred at rink x=240; post **centres** are `POST_LEFT_CX` / `POST_RIGHT_CX` (≈209 / 271 in rink space with `GOAL_MOUTH_WIDTH` = 46 — see `constants.ts`).

### Arc centres
| Corner | Arc centre | Arc spans |
|---|---|---|
| Top-left | (116, 116) | (16, 116) → (116, 16) |
| Top-right | (364, 116) | (364, 16) → (464, 116) |
| Bottom-left | (116, 738) | (16, 738) → (116, 838) |
| Bottom-right | (364, 738) | (364, 838) → (464, 738) |

### Phase visibility
The background art for each phase shows only the relevant corners. **Physics is active for all 4 corners in every phase** — pucks can reach any corner.

| Phase | Background art | Corners in art |
|---|---|---|
| Phase 1 — Defense | Defensive end only | Bottom-left, bottom-right |
| Phase 2 — Attack | Offensive end only | Top-left, top-right |
| Phase 3 — Full Ice | Full rink | All four |

### Corner collision — analytic radial reflection

Arcade Physics static bodies are always axis-aligned rectangles — diagonal/angled bodies do not collide correctly. Rather than approximate each curved corner with a ring of small circular "peg" statics, corners are resolved **analytically** in `GameScene.update()`.

**Implementation (`client/src/game/cornerReflectPure.ts`, wired in `scenes/GameScene.ts`):**
- Each corner is a quarter-arc of radius `CORNER_RADIUS` (**100** px) centred at `(innerLeft + r, innerTop + r)` etc. — derived from the rink model (`rinkModel.ts`, `cornerReflectorsFromModel`).
- A circular body (puck, player, skater) inside a corner's quadrant may not exceed `CORNER_RADIUS − bodyRadius` from that arc centre. If it does, its centre is clamped back onto the boundary circle and the **outward** velocity component is reflected (with the body's board restitution). Tangential motion is preserved → clean sliding, no snagging.
- Both puck and player **must** still use circular bodies (`setCircle`) so `body.halfWidth` equals the radius used in the reflection.
- The legacy peg ring (`CORNER_PEGS_PER_QUARTER`, `getCornerObstaclePositions`, `createCornerObstacles`) is retained but **gated off** by `USE_ANALYTIC_CORNERS = true`. Flip to `false` only to A/B the old behaviour; do not re-enable it as the default.

`corner_peg` is a placeholder texture (16×16 px). In production it can be invisible — the visual arc is drawn separately by `Graphics`.

### Visual rendering of corners

Draw the arc visually with `Graphics.arc()` to match the physics:

```typescript
function drawRinkCorners(g: Phaser.GameObjects.Graphics): void {
  g.lineStyle(16, 0xffffff, 1); // same thickness as boards
  CORNER_CENTRES.forEach((centre, i) => {
    const startAngle = CORNER_START_ANGLES[i];
    g.beginPath();
    g.arc(centre.x, centre.y, CORNER_RADIUS, startAngle, startAngle + Math.PI / 2);
    g.strokePath();
  });
}
```

The straight board sections are then **shortened** to run only between the arc endpoints (see straight wall extents table above) rather than the full canvas edge.

## Screen Scaling Strategy
```typescript
// Phaser game config — client/src/main.ts uses CANVAS_WIDTH × CANVAS_HEIGHT from constants.ts
scale: {
  mode:       Phaser.Scale.FIT,
  autoCenter: Phaser.Scale.CENTER_BOTH,
  width:      CANVAS_WIDTH,
  height:     CANVAS_HEIGHT,
}
```
- All game coordinates are in logical pixels. Phaser handles device scaling transparently.
- On a 1440×900 laptop: canvas renders at ~506×900 px, centred, with ~467 px letterbox each side.
- Use letterbox area for a static scoreboard/HUD panel — not dead space.
- P1 on mobile and P2 on laptop see **identical game coordinates** — no cross-device fairness issue.

## End zone / behind the net (top-down Y)

Ice between the **inner end board** and the **back** of the goal frame is the “behind the net” strip. Its depth is **`BEHIND_NET_DEPTH_PX`** (**40** px). In `constants.ts` the **mouth** (open face toward centre ice) and **back** (toward boards) follow the top-down layout:

- **`OPP_GOAL_MOUTH_Y`** = `WALL_TOP_INNER_Y` + `BEHIND_NET_DEPTH_PX` → **56** (mouth plane)
- **`OPP_GOAL_BACK_Y`** = `OPP_GOAL_MOUTH_Y` − `GOAL_DEPTH` → **41** (back of frame toward top boards)
- **`PLAYER_GOAL_MOUTH_Y`** = `WALL_BOTTOM_INNER_Y` − `BEHIND_NET_DEPTH_PX` → **798** (mouth plane)
- **`PLAYER_GOAL_BACK_Y`** = `PLAYER_GOAL_MOUTH_Y` + `GOAL_DEPTH` → **813** (back toward bottom boards)

Blue lines (`OPP_BLUE_LINE_Y` **213**, `PLAYER_BLUE_LINE_Y` **641**) and `CENTRE_ICE_Y` (**427**) stay fixed for layout continuity; crease apex Y uses `CREASE_OFFSET_FROM_MOUTH_Y` (**74**) from each mouth.

## Full Ice Y-Coordinates (Phase 3 reference — authoritative)
All Y positions are fixed canvas coordinates. Backgrounds are drawn to match these positions.

```
y =   0  ── Top board (outer edge)
y =  16  ── Top board (inner edge / playing area starts)
y =  41  ── Opposition goal back / crossbar strip (OPP_GOAL_BACK_Y — toward top boards)
y =  56  ── Opposition goal mouth — open face toward ice (OPP_GOAL_MOUTH_Y)
y = 130  ── Opposition crease apex (OPP_CREASE_Y — semicircle uses CREASE_RADIUS 54 from mouth)
y = 213  ── Opposition blue line (OPP_BLUE_LINE_Y)
y = 427  ── Centre ice (CENTRE_ICE_Y)
y = 641  ── Player blue line (PLAYER_BLUE_LINE_Y)
y = 724  ── Player crease apex (PLAYER_CREASE_Y)
y = 798  ── Player goal mouth (PLAYER_GOAL_MOUTH_Y) — scoring plane
y = 813  ── Player goal back (PLAYER_GOAL_BACK_Y — toward bottom boards)
y = 838  ── Bottom inner board (WALL_BOTTOM_INNER_Y)
y = 854  ── Bottom board (outer edge)
```

## Phase Viewport Summary
The same Y coordinates apply in all phases. Only the **background image** changes.

| Phase | Background image | Opposition goal mouth | Blue line(s) | Player goal mouth |
|---|---|---|---|---|
| Phase 1 — Defense | Defensive zone only (fills canvas) | y=56 (`OPP_GOAL_MOUTH_Y`) | y=213 (`OPP_BLUE_LINE_Y`) | y=798 (`PLAYER_GOAL_MOUTH_Y`) |
| Phase 2 — Attack | Offensive zone only (fills canvas) | y=56 | y=641 (`PLAYER_BLUE_LINE_Y`) — **near bottom** | Off-screen below (y&gt;838) |
| Phase 3 — Full Ice | Full rink (fills canvas) | y=56 | y=213 and y=641 | y=798 |

**Phase 2 blue line is near the bottom of the screen.** Player 1 always plays bottom-to-top; in Phase 2 they enter the offensive zone by crossing y=641 from below. The blue line at y=641 is the last thing they pass before attacking.

## Goal Structure
Both goals are identical in size. The **mouth** (open face) faces **toward centre ice**; the **back** of the frame (crossbar, back net) faces **toward the end boards**. Opposition: mouth has **larger** Y than back; player: mouth has **smaller** Y than back.

```
Goal mouth width:     46 px    (GOAL_MOUTH_WIDTH — opening between inner faces of posts)
Goal depth:           15 px    (GOAL_DEPTH — back of frame to mouth)
Post width:            8 px
Crossbar height:       8 px
Crossbar span:        62 px    (GOAL_MOUTH_WIDTH + 2×GOAL_POST_WIDTH — CROSSBAR_SPAN in rinkGeometry.ts)
Goal centred at rink x=240; world X uses CENTRE_X for Phaser bodies
Crease radius:        54 px    (semicircle from goal mouth)
GOAL_MOUTH_ZONE_HEIGHT / GOAL_BACK_NET_HEIGHT: 4 px (mouth overlap strip & back-net rebound)
```

### Top-down interpretation (2D)

The game is **strictly top-down** — there is no separate vertical “height” axis for the puck. In plan view:

- **Mouth** — The **scoring line**: a thin strip (`GOAL_MOUTH_ZONE_HEIGHT`) at the open face. Overlap-only (no solid collider); puck crosses here for `GOAL_SCORED` / `LIFE_LOST`.
- **Posts** — **Side** boundaries of the opening (full `GOAL_DEPTH` along Y between mouth and back). They deflect the puck laterally; they do not sit on the mouth line blocking the crease.
- **Crossbar** — The **back** boundary of the frame in Y (parallel to the mouth line), at **back-of-net** Y. Colliders and yellow markings sit at `OPP_GOAL_BACK_Y` / `PLAYER_GOAL_BACK_Y` only — they must **not** block the mouth strip.
- **Back net** — Rebound surface at the same Y as the crossbar, **inside** the frame.
- **Interior** — The rectangle along Y between **back** (boards) and **mouth** (ice) where the puck may settle after entry.

**Arcade audit:** Crossbar and back-net bodies use **thin** height at **back** Y only. If angled shots “snag” on posts, tune `GOAL_POST_WIDTH` or (advanced) shorten post physics height toward the mouth — see `getOppositionGoalGeometry` in `rinkGeometry.ts`.

### Opposition Goal Bodies (static Arcade Physics)
Authoritative rectangles come from **`getOppositionGoalGeometry()`** in `client/src/game/rinkGeometry.ts` (uses `CENTRE_X`, `POST_LEFT_CX` / `POST_RIGHT_CX`, `GOAL_DEPTH`, `CROSSBAR_SPAN`). Rink-space illustration (x in 0..480; add `RINK_OFFSET_X` for world X):

```
Post centre X: 209 and 271 (POST_LEFT_CX / POST_RIGHT_CX in rink space when CENTRE_X aligns to 240)
Post cy:        (OPP_GOAL_BACK_Y + OPP_GOAL_MOUTH_Y) / 2  → 48.5
Post w×h:       8 × 15 (GOAL_POST_WIDTH × GOAL_DEPTH)
Crossbar:       cy = OPP_GOAL_BACK_Y (41), w = CROSSBAR_SPAN (62), h = GOAL_CROSSBAR_HEIGHT
Back net:       cy = OPP_GOAL_BACK_Y, w = GOAL_MOUTH_WIDTH (46), h = GOAL_BACK_NET_HEIGHT (4)
Mouth zone:     cy = OPP_GOAL_MOUTH_Y (56), w = GOAL_MOUTH_WIDTH, h = GOAL_MOUTH_ZONE_HEIGHT (4) — overlap only
```

The mouth zone has no solid physics blocking the slot; scoring uses overlap. Pucks pass through the mouth strip; callbacks fire `GOAL_SCORED` / `LIFE_LOST` when implemented.

### Player Goal Bodies (static Arcade Physics)
Mirror via **`getPlayerGoalGeometry()`** — post cy = `(PLAYER_GOAL_BACK_Y + PLAYER_GOAL_MOUTH_Y) / 2`, crossbar/back at `PLAYER_GOAL_BACK_Y` (**813**), mouth zone at `PLAYER_GOAL_MOUTH_Y` (**798**).

### Goal Construction Helper
```typescript
interface GoalConfig {
  centreX:   number;
  mouthY:    number;   // Y of the open face
  facingDown: boolean; // true = opposition goal (opens downward); false = player goal (opens upward)
}

function createGoal(scene: Phaser.Scene, cfg: GoalConfig): GoalBodies {
  const { centreX: cx, mouthY: my, facingDown: fd } = cfg;
  const NET_W   = 100, POST_W = 8, POST_H = 30, CROSS_H = 8;
  // Opposition: mouth is south of back (toward ice). Player: mouth is north of back.
  const backY   = fd ? my - POST_H : my + POST_H;
  const dir     = fd ? 1 : -1;

  const leftPost  = scene.physics.add.staticSprite(cx - NET_W/2 - POST_W/2, (my + backY) / 2, 'post');
  const rightPost = scene.physics.add.staticSprite(cx + NET_W/2 + POST_W/2, (my + backY) / 2, 'post');
  const crossbar  = scene.physics.add.staticSprite(cx, backY, 'crossbar');
  const backNet   = scene.physics.add.staticSprite(cx, backY, 'back_net');

  const mouthZone = scene.add.zone(cx, my, NET_W, 4);
  scene.physics.world.enable(mouthZone, Phaser.Physics.Arcade.STATIC_BODY);

  leftPost.setSize(POST_W, POST_H);
  rightPost.setSize(POST_W, POST_H);
  crossbar.setSize(NET_W + POST_W * 2, CROSS_H);
  backNet.setSize(NET_W, 4);

  return { leftPost, rightPost, crossbar, backNet, mouthZone };
}
```

## Goalpost Collision Rules & Scoring

Every collision generates points — goalposts are scoring opportunities, not just obstacles.

| Collision | Points | Juice |
|---|---|---|
| Puck hits goalpost | 50 | Post flashes red/white; "clang" SFX; micro screen-shake |
| Puck hits back of net (no goal) | 25 | Puck rebounds back out; short SFX |
| Spinning opposition hits goalpost | 300 | ×2 multiplier; spin continues after impact |
| Spinning opposition hits back of net | 350 | Rare — maximum reward |
| Player 1 hits goalpost | 0 | 1s stun + SFX; no self-score |
| Player 1 hits boards | 0 | Speed clamp; no stun |
| Opposition hits boards during spin | 100 | Spin continues |

**Goalpost "clang" Juice:** distinct SFX separate from `puck_impact`; post sprite briefly tints red (100 ms) then returns to white. Add a 5th particle emitter `post_clang` if post collisions are frequent enough to warrant it — otherwise reuse `ricochet`.

**Puck rebound from back of net:** puck does not score, does not end the wave. It rebounds at the same angle (bounce = 0.9 on the back net body). This creates the scenario where a misdirected shot comes back out into play — keep going.

## Player & Puck Sizes
| Entity | Visual size | Physics body | Notes |
|---|---|---|---|
| Player 1 | 24×24 px (`PLAYER1_SPRITE_SIZE`) | Circle r=10 (`PLAYER1_BODY_RADIUS`) | `setCircle` — see `constants.ts` |
| Opposition player | 24×24 px | Circle r=10 (`OPP_BODY_SIZE` / 2) | Phase 1 Umbrella uses `setCircle` |
| Track teammate | 24×24 px | Circle r=10 (track module) | Immovable on path |
| Puck | 14 px diameter | 12 px diameter — **`body.setCircle(6)`** | Required for corner peg deflection |

## Track Layout — Phase 1 (Defensive Zone)

Phase 1 has **3 tracks**: two modelled on the Stiga Playoff Hockey defensive configuration (vertical rods from behind the player's goal line upward to just before the player blue line, y=641), plus a **horizontal P1 netminder** track just in front of the player goal mouth.

**Geometry reference (rink space 0..480; paths in code add `RINK_OFFSET_X` to X):**
- Post centres: `POST_LEFT_CX` / `POST_RIGHT_CX` (see `GOAL_MOUTH_WIDTH` = 46, `GOAL_POST_WIDTH` = 8)
- Board inner faces: x=16 / x=464 (`WALL_LEFT_INNER_X` / `WALL_RIGHT_INNER_X` minus offset in world)
- Track X values match `TRACK1_X`, `TRACK2_BASE_X`, etc. in `constants.ts`

---

### Track 1 — Right Defender

| Property | Value |
|---|---|
| Fixed X | `352` px rink + `RINK_OFFSET_X` — right channel (see `TRACK1_X`) |
| Start Y | `846` (just behind goal line — between goal line y=838 and bottom board y=854) |
| End Y | `648` (just before player blue line y=641) |
| Shape | **Straight** — purely vertical, X never changes |
| Path length | ~198 px |

This track covers the right channel from behind the net to the edge of the defensive zone. Teammate on this track can deflect cross-ice passes and block the right side of the goal mouth when positioned low.

```typescript
const track1 = new Phaser.Curves.Path(TRACK1_X, TRACK1_START_Y);
track1.lineTo(TRACK1_X, TRACK1_END_Y);
```

---

### Track 2 — Left Defender (curved)

| Property | Value |
|---|---|
| Base X | `128` px rink + `RINK_OFFSET_X` — left channel (see `TRACK2_BASE_X`) |
| Start Y | `846` (just behind goal line) |
| End Y | `648` (just before player blue line y=641) |
| Shape | **Curved** — straight from start to y=720, then curves rightward, ending at x=175 by y=648 |
| Curve direction | Left (x=128) → right (x=175) as the track approaches the blue line |
| Curve pivot | Approximately in front of goal-mouth centre (around y=700–720) |
| Path length | ~210 px (slightly longer than Track 1 due to curve) |

The curve puts the Track 2 teammate closer to the front of the net at full extension, improving their ability to deflect shots aimed across the crease and to reach passes coming from the centre lane.

```typescript
const track2 = new Phaser.Curves.Path(TRACK2_BASE_X, TRACK2_START_Y);
track2.lineTo(TRACK2_BASE_X, TRACK2_CURVE_START_Y);
track2.quadraticBezierTo(TRACK2_END_X, TRACK2_END_Y, TRACK2_CTRL_X, TRACK2_CTRL_Y);
```

---

### P1 netminder — horizontal track

| Property | Value |
|---|---|
| Fixed Y | `P1_NETMINDER_TRACK_Y` — slightly toward centre ice from `PLAYER_GOAL_MOUTH_Y` (see `P1_NETMINDER_GOAL_LINE_INSET_PX` in `constants.ts`) |
| Start X | `P1_NETMINDER_TRACK_X_MIN` — `POST_LEFT_CX` − 10 px (world space) |
| End X | `P1_NETMINDER_TRACK_X_MAX` — `POST_RIGHT_CX` + 10 px |
| Shape | **Straight horizontal** — skates left/right only |
| AI | Lerp-smoothed `t` from 0 (left) to 1 (right) tracking **puck X** (same `TRACK_AI_LERP` as other Phase 1 track AI) |

```typescript
const p1Netminder = new Phaser.Curves.Path(P1_NETMINDER_TRACK_X_MIN, P1_NETMINDER_TRACK_Y);
p1Netminder.lineTo(P1_NETMINDER_TRACK_X_MAX, P1_NETMINDER_TRACK_Y);
```

Uses the `netminder` placeholder sprite (28×28); physics matches other track rods (circle body, immovable).

---

### Track Movement: Path-Following with Player Input

Because Track 2 is curved, both tracks must use path-following rather than simple Y-axis clamping. A `t` value (0.0 = start/behind goal, 1.0 = end/near blue line) represents the teammate's position along the path. Input adjusts `t`; world position is derived from the path each frame.

```typescript
interface TrackState {
  path:      Phaser.Curves.Path;
  t:         number;    // 0 = behind goal, 1 = near blue line
  tVelocity: number;    // t-units/ms — velocity along path (P2 input only; AI sets t directly)
  minT:      number;    // 0.0 — behind goal line
  maxT:      number;    // 1.0 — just before blue line (overridden by activeEnemyMode clamps in Phase 3)
}

// In update() — called for both AI and P2 human input
function updateTrackTeammate(track: TrackState, sprite: Phaser.GameObjects.Sprite, delta: number): void {
  // t is updated externally by input or AI before this call
  track.t = Phaser.Math.Clamp(track.t, track.minT, track.maxT);
  const pos = track.path.getPoint(track.t);
  sprite.setPosition(pos.x, pos.y);
  // Rotate sprite to face along the path tangent
  const tangent = track.path.getTangent(track.t);
  sprite.setRotation(Math.atan2(tangent.y, tangent.x) - Math.PI / 2);
}

// P2 human input — velocity model (Stiga push/pull: hold = faster, release = quick stop)
if (inputState.p2.trackMoveDelta > 0) {
  track.tVelocity = Math.min(track.tVelocity + TRACK_ACCEL * delta, TRACK_MAX_T_SPEED);
} else if (inputState.p2.trackMoveDelta < 0) {
  track.tVelocity = Math.max(track.tVelocity - TRACK_ACCEL * delta, -TRACK_MAX_T_SPEED);
} else {
  // Key released — quick deceleration (TRACK_DECEL > TRACK_ACCEL for snappy stop)
  if (track.tVelocity > 0) track.tVelocity = Math.max(0, track.tVelocity - TRACK_DECEL * delta);
  else                      track.tVelocity = Math.min(0, track.tVelocity + TRACK_DECEL * delta);
}
track.t += track.tVelocity * delta;

// AI input — seek t directly toward puck's Y (bypasses velocity model):
const targetT = Phaser.Math.Clamp(
  (puck.y - track.path.startPoint.y) / track.path.getLength(),
  0, 1
);
track.t = Phaser.Math.Linear(track.t, targetT, TRACK_AI_LERP);
```

- `TRACK_MAX_T_SPEED` — maximum t/ms under human control. Quick taps produce a short burst; sustained holds reach full speed.
- `TRACK_ACCEL` — rate of t-velocity increase per ms. `max_speed / TRACK_ACCEL` = time to reach full speed.
- `TRACK_DECEL` — rate of t-velocity decay on release. Set higher than `TRACK_ACCEL` for a crisp stop.
- See `CONSTANTS.md` for tuned starting values.

---

### Track Visual
Each track is drawn as a `Phaser.GameObjects.Graphics` line at scene creation:

```typescript
function drawTrack(scene: Phaser.Scene, path: Phaser.Curves.Path): void {
  const g = scene.add.graphics();
  g.lineStyle(4, 0xffffff, 0.6);  // white, slightly transparent
  path.draw(g, 32);               // 32 divisions for smooth curve rendering
}
```

---

---

## Track Layout — Phase 2 (Offensive Zone)

Phase 2 has **3 tracks**: left winger, centre forward, right winger. With Player 1 on the ice this gives 4 attackers. All three tracks operate in the offensive zone between **`OPP_GOAL_MOUTH_Y` (56)** and **`OPP_BLUE_LINE_Y` (213)**. Track numbering continues from Phase 1 (Phase 1 = tracks 1–2; Phase 2 = tracks 3–5) for consistent P2 key bindings.

**P2 key bindings in Phase 2:** keys 1/2/3 select Track 3/Track 4/Track 5 respectively (remapped from Phase 1 layout).

---

### Track 3 — Left Winger (Office Hours track)

| Property | Value |
|---|---|
| Base X | `128` px (same left-channel position as Phase 1 Track 2) |
| Start | `(128, 220)` — just below opposition blue line (y=213) |
| Straight section | `(128, 220)` → `(128, 56)` — runs the full left channel to **OPP_GOAL_MOUTH_Y** |
| Curve section | `(128, 56)` → `(CENTRE_X, 12)` — sweeps rightward around the left post, ending behind the goal |
| End | `(240, 12)` — **directly behind the goal, centred** — this is the **Office Hours position** |
| Shape | Straight then rightward curve around left post |

The curve goes around the left goalpost (see `POST_LEFT_CX`, `OPP_GOAL_MOUTH_Y`) and ends between the back of the net and the top board, centred behind the goal mouth. When `t=1.0` the teammate is in the "office" position and Office Hours triggers automatically.

```typescript
// World X on tracks uses RINK_OFFSET_X — see constants.ts TRACK3_*
const track3 = new Phaser.Curves.Path(128 + RINK_OFFSET_X, 220);
track3.lineTo(128 + RINK_OFFSET_X, OPP_GOAL_MOUTH_Y);
track3.quadraticBezierTo(CENTRE_X, 12, POST_LEFT_CX, OPP_GOAL_MOUTH_Y);
```

**Office Hours trigger:** when `track3.t >= 0.98` (teammate is effectively at `t=1`), `bonusActive` flag is checked and Office Hours fires if clear.

---

### Track 4 — Centre Forward

| Property | Value |
|---|---|
| Fixed X | `240` px (goal centre line) |
| Start | `(CENTRE_X, 213)` — at opposition blue line |
| End | `(CENTRE_X, OPP_CREASE_Y + 15)` — just outside the opposition crease |
| Shape | **Straight** — purely vertical down the slot |

The slot is the highest-percentage scoring position. The centre forward disrupts defensive formations and deflects cross-ice passes. They do not go behind the goal — stopping in front of the crease maximises deflection and rebound opportunities.

```typescript
const track4 = new Phaser.Curves.Path(CENTRE_X, OPP_BLUE_LINE_Y);
track4.lineTo(CENTRE_X, OPP_CREASE_Y + 15);
```

---

### Track 5 — Right Winger

| Property | Value |
|---|---|
| Base X | `352` px (same right-channel position as Phase 1 Track 1) |
| Start | `(352, 220)` — just below opposition blue line |
| Straight section | `(352, 220)` → `(352, 50)` — mostly straight in the right corner |
| Curve section | `(352, 50)` → `(330, 12)` — slight leftward curve past the goal line |
| End | `(330, 12)` — right corner behind the goal, **aligned in Y with Track 3 end** |
| Shape | Straight then slight leftward curve near goal line — stays mostly in the corner |

The curve is intentionally subtle — the track stays in the right corner to create passing lanes to the centre forward. At `t=1` the right winger is behind the goal on the right side, mirroring the left winger position but not crossing to centre. This alignment allows wrap-around pass plays between the two wingers.

```typescript
const track5 = new Phaser.Curves.Path(352, 220);
track5.lineTo(352, 50);                          // straight in right channel
track5.quadraticBezierTo(330, 12, 352, 12);     // slight leftward curve past goal line
// Control point at (352, 12) — keeps the curve hugging the right side until the very end
```

---

### Phase 2 Track Summary

| Track | Role | Start | End | Office Hours? |
|---|---|---|---|---|
| Track 3 | Left Winger | (128, 220) | (240, 12) | **Yes** — t=1 is behind goal, centre |
| Track 4 | Centre Forward | (240, 213) | (240, 175) | No — stops in front of crease |
| Track 5 | Right Winger | (352, 220) | (330, 12) | No — right corner behind goal |

**Passing lanes created by this layout:**
- Track 3 (left, behind goal) → Track 4 (slot): cross-crease pass for deflection
- Track 5 (right corner) → Track 4 (slot): diagonal pass for one-timer
- Track 3 → Track 5 (both behind goal): wrap-around set-up
- Any track → Player 1 (free-moving): supported by all three positions

---

---

## Track Layout — Phase 3 (Full Ice)

Phase 3 has **4 tracks**. Track 4 (Centre Forward) is **removed** — Player 1 becomes the free-roaming centre forward. The remaining tracks combine and extend the Phase 1 and Phase 2 layouts to span the full rink.

| Track | Role | Change from Phase 1/2 |
|---|---|---|
| Track 1 | Right Defender | **Unchanged** from Phase 1 |
| Track 2 | Left Defender → Neutral Zone | **Extended** past centre line with rightward curve |
| Track 3 | Left Winger / Office Hours | **Unchanged** from Phase 2 |
| Track 5 | Right Winger (full rink) | **Extended** — starts at player blue line, then follows Phase 2 path |
| ~~Track 4~~ | ~~Centre Forward~~ | **Removed** — Player 1 fills this role |

---

### Track 1 — Right Defender (Phase 3)

Identical to Phase 1. No changes.

```typescript
const track1_p3 = new Phaser.Curves.Path(352, 846);
track1_p3.lineTo(352, 648);  // straight, right channel, defensive zone only
```

---

### Track 2 — Left Defender, Extended (Phase 3)

Extends the Phase 1 Track 2 path past the player blue line, through the neutral zone, ending midway between the centre line (y=427) and the opposition blue line (y=213). Midpoint = y=320. The track curves gradually rightward as it crosses the centre line, ending at x=215.

| Property | Phase 1 Track 2 | Phase 3 Track 2 |
|---|---|---|
| Start | (128, 846) | (128, 846) — same |
| Phase 1 section | → curve to (175, 648) | same Phase 1 path |
| Extension | ends at (175, 648) | continues to (215, 320) |
| End | (175, 648) | (215, 320) — neutral zone, past centre |

```typescript
const track2_p3 = new Phaser.Curves.Path(128, 846);
track2_p3.lineTo(128, 720);                          // Phase 1: straight behind player net
track2_p3.quadraticBezierTo(175, 648, 128, 670);    // Phase 1: curve toward player blue line
// Phase 3 extension — continues from (175, 648) past centre line, curving right:
track2_p3.quadraticBezierTo(215, 320, 175, 400);    // extension: gentle rightward sweep through neutral zone
// quadraticBezierTo(endX, endY, cpX, cpY)
// Control at (175, 400) — keeps the curve mostly upward, drifting right near the end
```

**Extension behaviour:** The teammate stays in the left channel until approaching centre ice (y≈450), then drifts rightward to x=215 by the time they reach y=320. This positions them in the neutral zone to intercept passes and support a quick counter-attack transition.

---

### Track 3 — Left Winger / Office Hours (Phase 3)

Identical to Phase 2. No changes.

```typescript
const track3_p3 = new Phaser.Curves.Path(128, 220);
track3_p3.lineTo(128, 86);
track3_p3.quadraticBezierTo(240, 12, 182, 86);  // curve around left post to office position
```

---

### Track 5 — Right Winger, Extended (Phase 3)

Extends the Phase 2 Track 5 start point downward to the player blue line (y=641). From there it runs straight up the right channel to join the Phase 2 path, which curves slightly left and ends behind the goal.

| Property | Phase 2 Track 5 | Phase 3 Track 5 |
|---|---|---|
| Start | (352, 220) — opp blue line | (352, 641) — **player blue line** |
| Path through | straight → curve | same, with longer straight section |
| End | (330, 12) | (330, 12) — same |

```typescript
const track5_p3 = new Phaser.Curves.Path(352, 641);
track5_p3.lineTo(352, 50);                           // straight from player blue line through right channel to near goal
track5_p3.quadraticBezierTo(330, 12, 352, 12);      // slight leftward curve behind goal line — same as Phase 2
```

The two Phase 2 `lineTo` segments collapse into one because both run at x=352 — the extended start at y=641 simply prepends to the existing straight section.

---

### Phase 3 Track Summary

| Track | Start | End | Full path description |
|---|---|---|---|
| Track 1 | (352, 846) | (352, 648) | Straight, right channel, defensive zone |
| Track 2 | (128, 846) | (215, 320) | Left channel → blue line curve → neutral zone rightward sweep |
| Track 3 | (128, 220) | (240, 12) | Left channel → goal mouth → curve behind goal (Office Hours) |
| Track 5 | (352, 641) | (330, 12) | Right channel full length → slight curve behind goal |

**Player 1 role in Phase 3:** free-moving centre forward. Covers the slot (y≈`OPP_CREASE_Y`–213, x≈190–290) and the neutral zone transitions that Track 4 previously handled.

---

### activeEnemyMode Track Clamps (Phase 3)

When `puck.y` changes zone, update per-track `maxT` to restrict how far teammates can advance. Values are starting estimates — calibrate during playtesting.

| Track | `ATTACK` mode (defend) | `CHASE` mode (neutral) | `DEFEND` mode (attack) |
|---|---|---|---|
| Track 1 | t: 0.0 → 1.0 (full defensive range) | t: 0.0 → 1.0 | t: 0.0 → 0.3 (retracted near player net) |
| Track 2 | t: 0.0 → 0.70 (≈ y=430, stays below centre) | t: 0.0 → 0.70 | t: 0.0 → 1.0 (full neutral zone reach) |
| Track 3 | t: 0.0 → 0.0 (held at start: y=220) | t: 0.0 → 0.3 | t: 0.0 → 1.0 (full offensive range) |
| Track 5 | t: 0.0 → 0.33 (≈ y=430, holds near centre) | t: 0.0 → 0.50 | t: 0.0 → 1.0 (full offensive range) |

```typescript
// In phase3.ts — called when activeEnemyMode changes
function applyTrackClamps(mode: EnemyMode, tracks: TrackState[]): void {
  const [t1, t2, t3, t5] = tracks;
  switch (mode) {
    case EnemyMode.ATTACK:
      t1.maxT = 1.0;  t2.maxT = 0.70; t3.maxT = 0.0;  t5.maxT = 0.33; break;
    case EnemyMode.CHASE:
      t1.maxT = 1.0;  t2.maxT = 0.70; t3.maxT = 0.30; t5.maxT = 0.50; break;
    case EnemyMode.DEFEND:
      t1.maxT = 0.30; t2.maxT = 1.0;  t3.maxT = 1.0;  t5.maxT = 1.0;  break;
  }
  // minT is always 0.0 for all tracks in all modes
}

### Track Selection (P2 Multiplayer)
P2 selects tracks by number key (1 = Track 1 right, 2 = Track 2 left) or ←/→ arrow keys. Only one track is "selected" (highlighted) at a time. The unselected track continues under AI control.

---

## Player 1 Spawn Positions (per phase)
| Phase | Spawn position | Notes |
|---|---|---|
| Phase 1 | x=240, y=750 | Just in front of player's crease, ready to defend |
| Phase 2 | x=240, y=680 | Just inside offensive zone, below blue line at y=641 |
| Phase 3 | x=240, y=750 | Same as Phase 1 |
| Title screen (normal) | x=240, y=427 | Centre ice |
| Title screen (portal arrival) | At return portal net mouth | See ui.md for arrival animation |
