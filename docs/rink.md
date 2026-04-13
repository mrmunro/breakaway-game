# Breakaway — Rink Dimensions & Coordinate Map
# Feed this file when building GameScene, creating goals, placing blue lines, or positioning entities.
# Also load: ARCHITECTURE.md (coordinate system invariants)
# Background / net art sizes: [rink-art-assets.md](rink-art-assets.md)

## Canvas & Playing Area
| Dimension | Value | Notes |
|---|---|---|
| Rink layout width (`RINK_WIDTH`) | 480 px | Ice/board **x** coordinates in this doc use **0..480** (fixed). |
| Phaser game width (`CANVAS_WIDTH`) | (computed) | **Wider** than 480 — horizontal padding for defensive `CAMERA_ZOOM`. See `GAME_CANVAS_SIZE` in `constants.ts`. |
| Game height (`CANVAS_HEIGHT`) | 854 px | 9:16; **y** is always **0..854** in logical space. |
| Rink horizontal offset (`RINK_OFFSET_X`) | `(CANVAS_WIDTH − 480) / 2` | World **x** = rink **x** + this when placing the 480 px-wide slice. |
| Board thickness | 16 px | Each side — left board x=0..16, right board x=464..480 |
| Playing width | 448 px | x=16 to x=464 |
| Centre x | 240 px | Goals and crease centred here |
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

The straight section of the top/bottom wall spans 248 px. Goals (centred at x=240, posts at x=182 and x=298) sit **66 px clear** of either corner transition — no conflict.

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

### Corner collision — Arcade Physics implementation

Arcade Physics static bodies are always axis-aligned rectangles — diagonal/angled bodies do not collide correctly. The solution is **3 small circular static bodies per corner** placed along the arc, combined with a **circular puck body** (`setCircle`). Circle-vs-circle gives natural deflection angles without Matter.js.

Each corner obstacle: radius = 8 px, positioned on the arc surface (100 px from arc centre).

**Obstacle positions (all 12):**
| Corner | Obstacle 1 | Obstacle 2 | Obstacle 3 |
|---|---|---|---|
| Top-left | (78, 24) | (45, 45) | (24, 78) |
| Top-right | (402, 24) | (435, 45) | (456, 78) |
| Bottom-left | (78, 830) | (45, 809) | (24, 776) |
| Bottom-right | (402, 830) | (435, 809) | (456, 776) |

```typescript
// CORNER_RADIUS = 100; CORNER_OBSTACLE_RADIUS = 8; CORNER_OBSTACLE_COUNT = 3
const CORNER_CENTRES = [
  { x: 116, y: 116 }, // top-left
  { x: 364, y: 116 }, // top-right
  { x: 116, y: 738 }, // bottom-left
  { x: 364, y: 738 }, // bottom-right
];

// Starting angles (radians from positive-x axis) for each corner's arc
const CORNER_START_ANGLES = [Math.PI, 1.5 * Math.PI, 0.5 * Math.PI, 0];

function createCornerObstacles(scene: Phaser.Scene): void {
  CORNER_CENTRES.forEach((centre, i) => {
    const startAngle = CORNER_START_ANGLES[i];
    for (let step = 1; step <= 3; step++) {
      const angle = startAngle + (step / 4) * (Math.PI / 2); // 22.5°, 45°, 67.5° into the arc
      const x = centre.x + CORNER_RADIUS * Math.cos(angle);
      const y = centre.y + CORNER_RADIUS * Math.sin(angle);
      const body = scene.physics.add.staticImage(x, y, 'corner_peg');
      body.setCircle(CORNER_OBSTACLE_RADIUS);
      body.refreshBody();
    }
  });
}
```

`corner_peg` is a placeholder texture (small white dot, 16×16 px). In production it can be invisible — the visual arc is drawn separately by `Graphics`.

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
// Phaser game config
scale: {
  mode:       Phaser.Scale.FIT,
  autoCenter: Phaser.Scale.CENTER_BOTH,
  width:      480,
  height:     854,
}
```
- All game coordinates are in logical pixels. Phaser handles device scaling transparently.
- On a 1440×900 laptop: canvas renders at ~506×900 px, centred, with ~467 px letterbox each side.
- Use letterbox area for a static scoreboard/HUD panel — not dead space.
- P1 on mobile and P2 on laptop see **identical game coordinates** — no cross-device fairness issue.

## End zone / behind the net (top-down Y)

Ice between the **inner end board** and the **back** of the goal frame is the “behind the net” strip (attacking from below, this is above the opposition goal). Its depth is **`BEHIND_NET_DEPTH_PX`** in `constants.ts` (default **40 px**). The **mouth** (open face toward centre ice) is **past** the net depth from the back:

- `OPP_GOAL_BACK_Y` = `WALL_TOP_INNER_Y` + `BEHIND_NET_DEPTH_PX` (16 + 40 → **56**)
- `OPP_GOAL_MOUTH_Y` = `OPP_GOAL_BACK_Y` + `GOAL_DEPTH` (**86**)
- `PLAYER_GOAL_BACK_Y` = `WALL_BOTTOM_INNER_Y` − `BEHIND_NET_DEPTH_PX` (**798**)
- `PLAYER_GOAL_MOUTH_Y` = `PLAYER_GOAL_BACK_Y` − `GOAL_DEPTH` (**768**)

Blue lines (`OPP_BLUE_LINE_Y`, `PLAYER_BLUE_LINE_Y`) and `CENTRE_ICE_Y` stay fixed for layout continuity; crease apex Y uses `CREASE_OFFSET_FROM_MOUTH_Y` from each mouth.

## Full Ice Y-Coordinates (Phase 3 reference — authoritative)
All Y positions are fixed canvas coordinates. Backgrounds are drawn to match these positions.

```
y =   0  ── Top board (outer edge)
y =  16  ── Top board (inner edge / playing area starts)
y =  56  ── Back of opposition net / crossbar (toward boards)
y =  86  ── Opposition goal mouth — open face toward ice (puck crosses here = goal)
y = 160  ── Opposition crease edge (semicircle, radius 54 px from mouth y=86)
y = 213  ── Opposition blue line
y = 427  ── Centre ice / red line
y = 641  ── Player blue line
y = 694  ── Player crease edge (semicircle, radius 54 px from mouth y=768)
y = 768  ── Player goal mouth — open face toward ice (puck crosses here = goal)
y = 798  ── Back of player net / crossbar (toward boards)
y = 838  ── Bottom inner board (goal line / boards)
y = 854  ── Bottom board (outer edge)
```

## Phase Viewport Summary
The same Y coordinates apply in all phases. Only the **background image** changes.

| Phase | Background image | Opposition goal | Blue line(s) | Player goal |
|---|---|---|---|---|
| Phase 1 — Defense | Defensive zone only (fills canvas) | Off-screen above (y&lt;0) | y=213 — near top of canvas | y=768 — near bottom |
| Phase 2 — Attack | Offensive zone only (fills canvas) | y=86 — near top of canvas | y=641 — **near bottom of canvas** | Off-screen below (y&gt;838) |
| Phase 3 — Full Ice | Full rink (fills canvas) | y=86 | y=213 and y=641 | y=768 |

**Phase 2 blue line is near the bottom of the screen.** Player 1 always plays bottom-to-top; in Phase 2 they enter the offensive zone by crossing y=641 from below. The blue line at y=641 is the last thing they pass before attacking.

## Goal Structure
Both goals are identical in size. The **mouth** (open face) faces **toward centre ice**; the **back** of the frame (crossbar, back net) faces **toward the end boards**. Opposition: mouth has **larger** Y than back; player: mouth has **smaller** Y than back.

```
Goal mouth width:    100 px    (opening between inner faces of posts)
Goal depth:           30 px    (net depth, from back of frame to mouth)
Post width:            8 px
Post depth:           30 px    (same as goal depth)
Crossbar height:       8 px
Goal centred at:     x=240
Crease radius:        54 px    (semicircle in front of goal mouth)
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
```
Left post:   x=182, cy=71,  w=8,   h=30   (centre Y; spans back y=56 to mouth y=86)
Right post:  x=298, cy=71,  w=8,   h=30   (outer right face at x=302)
Crossbar:    x=240, y=56,  w=116, h=8    (spans outer faces of both posts, at back of net)
Back net:    x=240, y=56,  w=100, h=4    (puck rebound surface — inside the net)
Mouth zone:  x=240, y=86,  w=100, h=4    (overlap trigger only — no physics body)
```
The mouth zone has no physics collider. Pucks pass through freely; the overlap callback fires `GOAL_SCORED`.

### Player Goal Bodies (static Arcade Physics)
Mirror of opposition goal, reflected vertically:
```
Left post:   x=182, cy=783, w=8,   h=30   (centre Y; spans mouth y=768 to back y=798)
Right post:  x=298, cy=783, w=8,   h=30
Crossbar:    x=240, y=798, w=116, h=8    (at back of net, toward bottom boards)
Back net:    x=240, y=798, w=100, h=4
Mouth zone:  x=240, y=768, w=100, h=4    (overlap trigger — opposition goal = LIFE_LOST)
```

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
| Opposition hits goalpost after check | 200 | Spin continues after impact |
| Spinning opposition hits goalpost | 300 | Chain bonus — extra reward for cascades |
| Spinning opposition hits back of net | 350 | Rare — maximum reward |
| Player 1 hits goalpost | 0 | 1s stun + SFX; no self-score |
| Player 1 hits boards | 0 | Speed clamp; no stun |
| Opposition hits boards during spin | 100 | Spin continues |

**Goalpost "clang" Juice:** distinct SFX separate from `puck_impact`; post sprite briefly tints red (100 ms) then returns to white. Add a 5th particle emitter `post_clang` if post collisions are frequent enough to warrant it — otherwise reuse `ricochet`.

**Puck rebound from back of net:** puck does not score, does not end the wave. It rebounds at the same angle (bounce = 0.9 on the back net body). This creates the scenario where a misdirected shot comes back out into play — keep going.

## Player & Puck Sizes
| Entity | Visual size | Physics body | Notes |
|---|---|---|---|
| Player 1 | 28×28 px | 24×24 px | Body slightly smaller than sprite |
| Opposition player | 24×24 px | 20×20 px | |
| Track teammate | 24×24 px | 20×24 px | Taller body — spans track width |
| Puck | 14 px diameter | 12 px diameter circle — **must use `body.setCircle(6)`** | Circular body required for correct corner deflection |

## Track Layout — Phase 1 (Defensive Zone)

Phase 1 has **2 tracks**, modelled on the Stiga Playoff Hockey defensive configuration. Both tracks run vertically (along the Y axis) in our portrait canvas, from behind the player's goal line upward to just before the player blue line (y=641).

**Geometry reference:**
- Left goalpost outer face: x=182
- Right goalpost outer face: x=298
- Left board inner face: x=16
- Right board inner face: x=464
- Distance from goalpost to board (each side): 166 px
- One-third of that distance: ~55 px

---

### Track 1 — Right Defender

| Property | Value |
|---|---|
| Fixed X | `352` px (298 + 55 = one-third from right goalpost to right board) |
| Start Y | `846` (just behind goal line — between goal line y=838 and bottom board y=854) |
| End Y | `648` (just before player blue line y=641) |
| Shape | **Straight** — purely vertical, X never changes |
| Path length | ~198 px |

This track covers the right channel from behind the net to the edge of the defensive zone. Teammate on this track can deflect cross-ice passes and block the right side of the goal mouth when positioned low.

```typescript
const track1 = new Phaser.Curves.Path(352, 846);
track1.lineTo(352, 648);
```

---

### Track 2 — Left Defender (curved)

| Property | Value |
|---|---|
| Base X | `128` px (182 - 55 = one-third from left goalpost to left board) |
| Start Y | `846` (just behind goal line) |
| End Y | `648` (just before player blue line y=641) |
| Shape | **Curved** — straight from start to y=720, then curves rightward, ending at x=175 by y=648 |
| Curve direction | Left (x=128) → right (x=175) as the track approaches the blue line |
| Curve pivot | Approximately in front of goal-mouth centre (around y=700–720) |
| Path length | ~210 px (slightly longer than Track 1 due to curve) |

The curve puts the Track 2 teammate closer to the front of the net at full extension, improving their ability to deflect shots aimed across the crease and to reach passes coming from the centre lane.

```typescript
const track2 = new Phaser.Curves.Path(128, 846);
track2.lineTo(128, 720);                              // straight section behind net
track2.quadraticBezierTo(175, 648, 128, 670);         // curve in front of net center
// quadraticBezierTo(endX, endY, cpX, cpY)
```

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

Phase 2 has **3 tracks**: left winger, centre forward, right winger. With Player 1 on the ice this gives 4 attackers. All three tracks operate in the offensive zone (y=`OPP_GOAL_MOUTH_Y`–y=`OPP_BLUE_LINE_Y`, currently **86–213**). Track numbering continues from Phase 1 (Phase 1 = tracks 1–2; Phase 2 = tracks 3–5) for consistent P2 key bindings.

**P2 key bindings in Phase 2:** keys 1/2/3 select Track 3/Track 4/Track 5 respectively (remapped from Phase 1 layout).

---

### Track 3 — Left Winger (Office Hours track)

| Property | Value |
|---|---|
| Base X | `128` px (same left-channel position as Phase 1 Track 2) |
| Start | `(128, 220)` — just below opposition blue line (y=213) |
| Straight section | `(128, 220)` → `(128, 86)` — runs the full left channel to goal mouth level |
| Curve section | `(128, 86)` → `(240, 12)` — sweeps rightward around the left post, ending behind the goal |
| End | `(240, 12)` — **directly behind the goal, centred** — this is the **Office Hours position** |
| Shape | Straight then rightward curve around left post |

The curve goes around the left goalpost (outer face x=182, y=`OPP_GOAL_MOUTH_Y`) and ends between the back of the net and the top board, centred behind the goal mouth. When `t=1.0` the teammate is in the "office" position and Office Hours triggers automatically.

```typescript
const track3 = new Phaser.Curves.Path(128, 220);
track3.lineTo(128, 86);                          // straight down left channel to goal line
track3.quadraticBezierTo(240, 12, 182, 86);     // curve around left post to behind goal
// quadraticBezierTo(endX, endY, cpX, cpY)
// Control point at the left post (182, OPP_GOAL_MOUTH_Y) — pulls curve around the post
```

**Office Hours trigger:** when `track3.t >= 0.98` (teammate is effectively at `t=1`), `bonusActive` flag is checked and Office Hours fires if clear.

---

### Track 4 — Centre Forward

| Property | Value |
|---|---|
| Fixed X | `240` px (goal centre line) |
| Start | `(240, 213)` — at opposition blue line |
| End | `(240, 175)` — just outside the opposition crease (`OPP_CREASE_Y` + 15 px) |
| Shape | **Straight** — purely vertical down the slot |

The slot is the highest-percentage scoring position. The centre forward disrupts defensive formations and deflects cross-ice passes. They do not go behind the goal — stopping in front of the crease maximises deflection and rebound opportunities.

```typescript
const track4 = new Phaser.Curves.Path(240, 213);
track4.lineTo(240, 175);  // straight down the slot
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
