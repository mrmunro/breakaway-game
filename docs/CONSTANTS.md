# Breakaway — Tunable Constants
# Single source of truth. All values go in a constants file — never inline in game logic.
# Reference: `src/constants.ts`

## Player 1 Physics
| Constant | Value | Notes |
|---|---|---|
| `THRUST` | `800` | Acceleration applied each frame |
| `PLAYER_DRAG` | `400` | `setDrag(400)` — produces ice-glide decay |
| `PLAYER_BOUNCE` | `0.2` | Bounce on board collision |
| `PLAYER_MAX_VELOCITY` | `400` | px/s |

## Puck Physics
| Constant | Value | Notes |
|---|---|---|
| `PUCK_SHOOT_SPEED_MAX` | `900` | px/s — max shot speed at full charge |
| `PUCK_SHOOT_SPEED_MIN` | `250` | px/s — min shot speed at tap / low charge |
| `PUCK_SHOOT_SPEED` | `900` | Deprecated alias for `PUCK_SHOOT_SPEED_MAX` |
| `MIN_SHOOT_SPEED` | `50` | px/s — below this, fallback aim toward goal activates |
| `PUCK_DRAG` | `20` | Near-zero — pucks slide freely |
| `PUCK_BOUNCE` | `0.9` | High bounce for ricochets |
| `PUCK_MAX_VELOCITY` | `1200` | px/s |
| `PUCK_RESPAWN_DELAY` | `3000` | ms — portal puck respawn if lost off-screen |
| `PUCK_CARRY_OFFSET_PX` | `22` | P1: offset from centre along blade while carrying (blade follows movement) |
| `PUCK_CHARGE_PER_SECOND` | `1.25` | Charge 0→1 per second while X held |
| `PUCK_CHARGE_MIN_FRACTION` | `0.12` | Floor on charge for tap shots |
| `PUCK_CARRY_FACING_EPSILON` | `0.001` | Treat move vector as zero below this |

## Opposition Physics
Opposition skaters share the same ice-glide model as Player 1 but with lower base stats. They sprint when chasing or evading (see phase1.md / phase3.md for trigger conditions).

| Constant | Value | Notes |
|---|---|---|
| `OPP_THRUST` | `600` | Acceleration — slightly lower than P1's 800 |
| `OPP_DRAG` | `400` | Same ice drag as Player 1 |
| `OPP_MAX_VELOCITY` | `300` | px/s normal — lower than P1's 400 |
| `OPP_SPRINT_VELOCITY` | `480` | px/s sprint — faster than P1; triggered by chase/evade |
| `OPP_SPRINT_RANGE` | `120` | px — distance to puck or P1 that triggers sprint |
| `OPP_BOUNCE` | `0.3` | Board bounce — slightly higher than P1 |
| `OPP_COUNT_OUTFIELD` | `5` | Outfield opposition players in all phases |
| `OPP_COUNT_NETMINDER` | `1` | Netminder present in Phases 2 and 3 only |

## Netminder
Lateral-only movement across goal mouth. Tracks puck X with a lag (reaction delay). Never leaves the crease area.

| Constant | Value | Notes |
|---|---|---|
| `NETMINDER_Y` | `(OPP_GOAL_MOUTH_Y + OPP_CREASE_Y) / 2` → `93` (with current tunables) | Fixed Y — between mouth and crease (mid-slot) |
| `NETMINDER_X_MIN` | `POST_LEFT_CX - 7` | Left limit — just outside left post (`POST_LEFT_CX`) |
| `NETMINDER_X_MAX` | `POST_RIGHT_CX + 7` | Right limit — just outside right post (`POST_RIGHT_CX`) |
| `NETMINDER_SPEED` | `220` | px/s lateral — slower than outfield; capped by X limits |
| `NETMINDER_REACTION_LERP` | `0.06` | Smooth tracking factor — creates natural reaction delay |

## Checking
| Constant | Value | Notes |
|---|---|---|
| `CHECK_THRESHOLD` | `250` | px/s — minimum Player 1 body speed to trigger a check |
| `CHECK_INTENT_ACCEL_MIN` | `THRUST × 0.72` (`576`) | px/s² — also counts as a check when overlapping but speed is damped by the P1–opp collider |
| `CHECK_STUN_DURATION` | `1000` | ms — stun-freeze duration when spin cap is exceeded (`CHECK_STUN_FROZEN`) |
| `MAX_SPINNING_ENEMIES` | `3` | Cap — excess checks become stun-freeze instead of spin |
| `CHECK_PAIR_COOLDOWN_MS` | `400` | ms — per P1–opp pair; avoids retrigger spam while overlapping |
| `CHECK_IMPULSE_SPEED` | `380` | px/s — legacy reference; spinning skaters use `PUCK_MAX_VELOCITY` / `PUCK_BOUNCE` / `PUCK_DRAG` |
| `CHECK_P1_SPEED_TRANSFER_FRAC` | `0.92` | Fraction of P1 effective skate speed along P1→opp given to the checked skater |
| `CHECK_TRANSFER_SPEED_MIN` | `220` | px/s — floor on that check transfer |
| `CHAIN_SPEED_TRANSFER_FRAC` | `0.9` | Fraction of a spinning skater’s speed passed into a chain-check victim |
| `CHAIN_TRANSFER_SPEED_MIN` | `260` | px/s — floor on chain transfer |
| *(spinning physics)* | — | Uses `PUCK_MAX_VELOCITY`, `PUCK_BOUNCE`, `PUCK_DRAG` (see Puck section) |
| `CHECK_ELIMINATION_BLUE_LINE_MARGIN_PX` | `12` | px inset — spinning elimination when `y < OPP_BLUE_LINE_Y − margin` |
| `PUCK_KILL_SPINNING_SPEED_SQ` | `6400` | px²/s² — loose puck must exceed √(this) speed to score puck-kill vs spinning opp |
| `CHECK_DROP_PUCK_SPEED` | `120` | px/s — separation speed when carrier drops puck on check |
| `SPIN_RICOCHET_SCORE_COOLDOWN_MS` | `280` | ms — min gap between ricochet score events per spinning skater |
| `CHAIN_CHECK_COOLDOWN_MS` | `350` | ms — min gap between spin-to-spin chain check scores per pair |

## Breakaway
| Constant | Value | Notes |
|---|---|---|
| `BREAKAWAY_BURST_SPEED` | `800` | px/s — 2× `PLAYER_MAX_VELOCITY`; upward impulse on cinematic end |
| `BREAKAWAY_DELTA_SCALE` | `0.2` | Bullet-time multiplier applied to delta in update() |
| `BREAKAWAY_CAMERA_ZOOM` | `1.5` | `camera.zoomTo(1.5)` during sequence |

## Flipper
| Constant | Value | Notes |
|---|---|---|
| `FLIPPER_SPEED` | `400` | px/s — = `PLAYER_MAX_VELOCITY`; impulse speed applied to puck |
| `FLIPPER_TWEEN_DURATION` | `80` | ms — stick visual swing animation |
| `FLIPPER_ANGLE_OFFSET` | `45` | degrees — stick swings +45° and back (yoyo) |
| `FLIPPER_TOUCH_SLACK_PX` | `16` | px — extra reach so Space flipper registers near track teammates |

## Hockey stick (visual + flipper segment)
| Constant | Value | Notes |
|---|---|---|
| `STICK_LENGTH_PX` | `20` | Blade length from inner hinge to tip |
| `STICK_WIDTH_PX` | `4` | Blade thickness (rectangle visual) |
| `STICK_HANDLE_INSET_PX` | `4` | Inner hinge inside body radius along stick |
| `P1_STICK_ANGLE_DEG` | `0` | P1 blade along world +X (screen-right) |
| `STICK_DEBUG_LINE_COLOR` | `0x00ffff` | Centreline / outline in debug `Graphics` |
| `STICK_DEBUG_LINE_WIDTH` | `2` | px |
| `STICK_VISUAL_FILL_ALPHA` | `0.85` | Stick rectangle fill |
| `OPP_STICK_VELOCITY_EPS_SQ` | `25` | px²/s² — carrier uses velocity for stick dir above this |
| `DEPTH_HOCKEY_STICK` | `505` | Just above `DEPTH_PLAYFIELD_ENTITIES` |

Arcade puck pickup and teammate **circle** colliders unchanged; flipper range uses distance from puck centre to the **stick segment** (track teammates). P1 blade angle: `computeP1StickMovementAngleRad` (velocity → input → carry-facing → `P1_STICK_ANGLE_DEG`).

## Penalty Kill
Opposition penalty kill: triggered when Player 1 activates a Power Play. The central defender is removed; remaining 4 switch to Collapsing Box.

| Constant | Value | Notes |
|---|---|---|
| `PENALTY_KILL_REMOVED_ROLE` | `'CENTRE'` | The centre defender (x=240, `FORM_CENTRE_Y`) is removed |
| `PENALTY_KILL_FORMATION` | `'COLLAPSING_BOX'` | 4-player Collapsing Box (LF, RF, LB, RB — no centre) |

## Office Hours
| Constant | Value | Notes |
|---|---|---|
| `OFFICE_HOURS_PUCK_COUNT` | `4` | Number of pucks fired |
| `OFFICE_HOURS_PUCK_INTERVAL` | `1000` | ms — one puck per second |

## Phase Timing
| Constant | Value | Notes |
|---|---|---|
| `PHASE_TRANSITION_FADE` | `300` | ms — fade to black + fade back in |
| `PHASE_3_DURATION` | `120000` | ms — 2-minute countdown |
| `PHASE_1_WAVES` | `5` | Number of attack waves |
| `PHASE_2_WAVES` | `5` | Number of attack waves |

## Phase 1 — Wave formations & Umbrella (attack AI)
| Constant | Value | Notes |
|---|---|---|
| `PHASE_1_FORMATIONS` | `['UMBRELLA','OVERLOAD','TRAP_131','UMBRELLA','OVERLOAD']` | Fixed order; type `Phase1FormationId` |
| `PHASE1_UMBRELLA_PERIM_INSET_PX` | `12` | Perimeter row inset **into** P1 defensive zone from `PLAYER_BLUE_LINE_Y` (+Y) |
| `PHASE1_UMBRELLA_PERIM_Y` | `PLAYER_BLUE_LINE_Y` + inset → **653** | Umbrella high row Y |
| `PHASE1_UMBRELLA_CREASE_Y_OFFSET_PX` | `0` | Tunable offset on crease pair |
| `PHASE1_UMBRELLA_CREASE_Y` | `PLAYER_CREASE_Y` + offset → **724** | Umbrella low row Y |
| `PHASE1_UMBRELLA_PUCK_CHASE_WEIGHT` | `0.62` | Blend toward puck vs formation anchor |

## Phase 1 — Player spawn
| Constant | Value | Notes |
|---|---|---|
| `PHASE_1_P1_SPAWN_X` | `CENTRE_X` | Horizontally centred |
| `PHASE_1_P1_SPAWN_Y` | `750` | Defensive zone start (see ARCHITECTURE.md) |

## HUD — Score Flash Display
| Constant | Value | Notes |
|---|---|---|
| `SCORE_DISPLAY_PHASE1_X` | `CENTRE_X` | Horizontally centred (`CANVAS_WIDTH` / 2) |
| `SCORE_DISPLAY_PHASE1_Y` | `OPP_BLUE_LINE_Y + 15` | Just below opposition blue line — inside defensive zone |
| `SCORE_DISPLAY_PHASE2_X` | `CENTRE_X` | Horizontally centred |
| `SCORE_DISPLAY_PHASE2_Y` | `PLAYER_BLUE_LINE_Y - 15` | Just above player blue line |
| `SCORE_DISPLAY_PHASE3_X` | `CENTRE_X` | Horizontally centred |
| `SCORE_DISPLAY_PHASE3_Y` | `CENTRE_ICE_Y - 15` | Just above centre line |
| `SCORE_DISPLAY_FONT_SIZE` | `32` | BitmapText size |
| `SCORE_DISPLAY_PULSE_SCALE` | `1.4` | Scale on each score event pulse |
| `SCORE_DISPLAY_PULSE_DURATION` | `80` | ms — pulse in/out |
| `SCORE_DISPLAY_LINGER` | `1500` | ms — stays visible after last score event |
| `SCORE_DISPLAY_FADE` | `800` | ms — fade out duration |

## HUD — Goals Scoreboard
| Constant | Value | Notes |
|---|---|---|
| `GOALS_BOARD_X` | `CENTRE_X` | Top-centre of canvas |
| `GOALS_BOARD_Y` | `8` | Top edge, always visible |
| `GOALS_BOARD_FONT_SIZE` | `16` | Smaller than score flash — unobtrusive |
| `GOALS_BOARD_FLASH_REPEAT` | `2` | Number of alpha flashes on goal scored |

## Title Screen — Shoot-to-Start Nets
| Constant | Value | Notes |
|---|---|---|
| `TITLE_START_NET_X` | `CENTRE_X` | Centre net — Start Game |
| `TITLE_START_NET_Y` | `780` | Near bottom of canvas |
| `TITLE_PORTAL_NET_X` | `CENTRE_X + 140` | Right net — Vibeverse portal |
| `TITLE_PORTAL_NET_Y` | `780` | |
| `TITLE_RETURN_NET_X` | `CENTRE_X - 140` | Left net — Return portal (only if ?ref= present) |
| `TITLE_RETURN_NET_Y` | `780` | |
| `TITLE_PUCK_SPAWN_Y` | `750` | Pucks spawn here in front of each net |
| `TITLE_P1_SPAWN_X` | `CENTRE_X` | Player 1 spawns at centre ice |
| `TITLE_P1_SPAWN_Y` | `CENTRE_ICE_Y` | Centre line (427) |

## End Screen — Shoot-to-Choose Nets
| Constant | Value | Notes |
|---|---|---|
| `END_RETURN_NET_X` | `CENTRE_X - 60` | Left net — Return to Title / Play Again |
| `END_RETURN_NET_Y` | `750` | |
| `END_PORTAL_NET_X` | `CENTRE_X + 100` | Right net — Vibeverse portal |
| `END_PORTAL_NET_Y` | `750` | |
| `END_PUCK_SPAWN_Y` | `720` | Pucks spawn here in front of end screen nets |

## Portal (Vibeverse)
| Constant | Value | Notes |
|---|---|---|
| `PORTAL_ENTRY_SPEED` | `200` | px/s — 0.5× `PLAYER_MAX_VELOCITY`; Player 1 slide speed on portal arrival |
| `PORTAL_CIRCLE_DURATION` | `400` | ms — portal circle scale-in animation |
| `PORTAL_PLAYER_SCALE_DURATION` | `300` | ms — player scale 0.2→1 tween |
| `PORTAL_PUCK_DELAY` | `300` | ms — puck spawns this long after player |
| `PORTAL_CIRCLE_FADE_DURATION` | `400` | ms — circle fade-out |
| `PORTAL_COLOR` | `0x00ff88` | Green, 0.6 alpha |
| `PORTAL_PARAMS_COLOR` | `'white'` | Fixed — sent as `color` query param |
| `PORTAL_PARAMS_SPEED` | `'10'` | Fixed — sent as `speed` query param |

## Session Management
| Constant | Value | Notes |
|---|---|---|
| `MAX_CLIENTS` | `2` | Colyseus `maxClients` |
| `ROOM_CODE_LENGTH` | `4` | Characters from roomId (uppercased) |
| `PUCK_BROADCAST_HZ` | `20` | Server broadcast rate for puck position |
| `RECONCILE_SNAP_THRESHOLD` | `8` | px — snap if delta exceeds this |
| `RECONCILE_LERP_FRAMES` | `3` | Frames to lerp if delta ≤ threshold |

## Lives
| Constant | Value | Notes |
|---|---|---|
| `STARTING_LIVES` | `3` | Shared team pool |

## Performance
| Constant | Value | Notes |
|---|---|---|
| `MAX_PUCKS` | `5` | Hard pool limit |
| `MAX_SPINNING_ENEMIES` | `3` | Hard cap — see checking rules |
| `SCORE_POPUP_POOL_SIZE` | `50` | BitmapText objects in pool |
| `MAX_PARTICLES_PER_EMITTER` | `30` | Per emitter hard cap |
| `PARTICLE_THROTTLE_HIGH` | `8` | Active body count above which particles reduce 50% |
| `PARTICLE_THROTTLE_LOW` | `6` | Active body count below which particles restore |

## Rink Dimensions
| Constant | Value | Notes |
|---|---|---|
| `RINK_WIDTH` | `480` | Inner ice layout width (rink coordinates 0..480) |
| `RINK_X_MARGIN_FRAC` | `0.03` | Horizontal padding factor for letterboxed view |
| `CANVAS_WIDTH` | (computed) | `Math.ceil(RINK_WIDTH × CAMERA_ZOOM × (1 + RINK_X_MARGIN_FRAC))` |
| `CANVAS_HEIGHT` | `854` | Logical pixels — 9:16 |
| `RINK_OFFSET_X` | `(CANVAS_WIDTH − RINK_WIDTH) / 2` | World **x** offset for rink-space coordinates |
| `RINK_ART_SIZE` | `{ w: 480, h: 854 }` | Rink-only background bitmap; place at (`RINK_OFFSET_X`, 0) |
| `GAME_CANVAS_SIZE` | `{ w: CANVAS_WIDTH, h: 854 }` | Full Phaser canvas — see `main.ts` |
| `BOARD_THICKNESS` | `16` | px each side |
| `WALL_TOP_INNER_Y` | `16` | `BOARD_THICKNESS` — inner top board |
| `WALL_BOTTOM_INNER_Y` | `838` | `CANVAS_HEIGHT - BOARD_THICKNESS` |
| `STRAIGHT_BOARD_COLLISION_INSET_PX` | `3` | Top/bottom straight colliders inset into board band vs `WALL_*_INNER_Y` — reduces snag; keep small |
| `BEHIND_NET_DEPTH_PX` | `40` | Tunable — ice between inner end board and **back** of goal frame (each end) |
| `PLAYING_WIDTH` | `448` | Inner width 16..464 |
| `CENTRE_X` | (computed) | World horizontal centre — `CANVAS_WIDTH / 2` |
| `CAMERA_ABOVE_CENTRE_PX` | `50` | With `CENTRE_ICE_Y` defines top of defensive camera window |
| `CAMERA_DEFENSIVE_VIEW_TOP_Y` | `CENTRE_ICE_Y + CAMERA_ABOVE_CENTRE_PX` → **477** | Top of zoomed defensive view |
| `CAMERA_DEFENSIVE_VIEW_HEIGHT` | `CANVAS_HEIGHT − CAMERA_DEFENSIVE_VIEW_TOP_Y` → **377** | Height of that window |
| `CAMERA_ZOOM` | `CANVAS_HEIGHT / CAMERA_DEFENSIVE_VIEW_HEIGHT` | Applied in `GameScene` camera |
| `CAMERA_FOLLOW_SMOOTH` | `10` | Vertical puck follow in `GameScene` |
| `OPP_GOAL_MOUTH_Y` | `56` | Open face toward ice — `WALL_TOP_INNER_Y + BEHIND_NET_DEPTH_PX` |
| `OPP_GOAL_BACK_Y` | `41` | `OPP_GOAL_MOUTH_Y - GOAL_DEPTH` — toward top boards |
| `OPP_CREASE_Y` | `130` | `OPP_GOAL_MOUTH_Y + CREASE_OFFSET_FROM_MOUTH_Y` |
| `OPP_BLUE_LINE_Y` | `213` | Opposition blue line (fixed) |
| `CENTRE_ICE_Y` | `427` | `(OPP_BLUE_LINE_Y + PLAYER_BLUE_LINE_Y) / 2` |
| `PLAYER_BLUE_LINE_Y` | `641` | Player blue line — visible near **bottom** of canvas in Phase 2 |
| `PLAYER_GOAL_MOUTH_Y` | `798` | `WALL_BOTTOM_INNER_Y - BEHIND_NET_DEPTH_PX` — scoring plane / open face |
| `PLAYER_GOAL_BACK_Y` | `813` | `PLAYER_GOAL_MOUTH_Y + GOAL_DEPTH` — deeper toward bottom boards |
| `PLAYER_CREASE_Y` | `724` | `PLAYER_GOAL_MOUTH_Y - CREASE_OFFSET_FROM_MOUTH_Y` |
| `PLAYER_GOAL_LINE_Y` | `798` | Same as `PLAYER_GOAL_MOUTH_Y` (scoring plane) |

## Rink Corners
| Constant | Value | Notes |
|---|---|---|
| `CORNER_RADIUS` | `100` | px — arc radius; ~22% of playing width (proportional to NHL rink) |
| `CORNER_OBSTACLE_RADIUS` | `8` | px — radius of each circular static body on the arc |
| `CORNER_PEG_RADIAL_INSET_PX` | `-11` | Peg arc radius = `CORNER_RADIUS` − this (pegs sit slightly outside inner ice arc) |
| `CORNER_PEG_ARC_RADIUS` | `111` | `CORNER_RADIUS - CORNER_PEG_RADIAL_INSET_PX` |
| `CORNER_PEGS_PER_QUARTER` | `15` | Circular statics per quarter-arc, evenly spaced including endpoints |
| `CORNER_TL_X` | `116 + RINK_OFFSET_X` | Top-left arc centre X (world) |
| `CORNER_TL_Y` | `116` | Top-left arc centre Y |
| `CORNER_TR_X` | `364 + RINK_OFFSET_X` | Top-right arc centre X (world) |
| `CORNER_TR_Y` | `116` | Top-right arc centre Y |
| `CORNER_BL_X` | `116 + RINK_OFFSET_X` | Bottom-left arc centre X (world) |
| `CORNER_BL_Y` | `738` | Bottom-left arc centre Y (= 854 - BOARD_THICKNESS - CORNER_RADIUS) |
| `CORNER_BR_X` | `364 + RINK_OFFSET_X` | Bottom-right arc centre X (world) |
| `CORNER_BR_Y` | `738` | Bottom-right arc centre Y |
| `WALL_TOP_START_X` | `116 + RINK_OFFSET_X` | Top straight wall begins here (world) |
| `WALL_TOP_END_X` | `364 + RINK_OFFSET_X` | Top straight wall ends here (world) |
| `WALL_BOTTOM_START_X` | `116 + RINK_OFFSET_X` | Bottom straight wall begins here (world) |
| `WALL_BOTTOM_END_X` | `364 + RINK_OFFSET_X` | Bottom straight wall ends here (world) |
| `WALL_LEFT_INNER_X` | `16 + RINK_OFFSET_X` | Inner face of left straight board (world) |
| `WALL_RIGHT_INNER_X` | `464 + RINK_OFFSET_X` | Inner face of right straight board (world) |
| `WALL_SIDE_START_Y` | `116` | Side walls (left + right) begin here |
| `WALL_SIDE_END_Y` | `738` | Side walls end here |

## Goal Structure
| Constant | Value | Notes |
|---|---|---|
| `GOAL_MOUTH_WIDTH` | `46` | px — opening between inner post faces (tuned vs crease art) |
| `GOAL_MOUTH_ZONE_HEIGHT` | `4` | px — mouth overlap strip (scoring / overlap) |
| `GOAL_BACK_NET_HEIGHT` | `4` | px — back-of-net rebound surface |
| `GOAL_DEPTH` | `15` | px — back of frame to mouth (open face) |
| `POST_LEFT_CX` | (computed) | `CENTRE_X - GOAL_MOUTH_WIDTH/2 - GOAL_POST_WIDTH` — rink-centred |
| `POST_RIGHT_CX` | (computed) | `CENTRE_X + GOAL_MOUTH_WIDTH/2 + GOAL_POST_WIDTH` |
| `GOAL_POST_WIDTH` | `8` | px |
| `GOAL_CROSSBAR_HEIGHT` | `8` | px |
| `CREASE_OFFSET_FROM_MOUTH_Y` | `74` | px — mouth to crease apex along ice axis |
| `CREASE_RADIUS` | `54` | px — semicircle radius from goal mouth |

**Top-down semantics (2D):** Mouth = overlap strip for scoring only. Posts = side colliders along full `GOAL_DEPTH`. Crossbar + back net = **back** Y only (`*_GOAL_BACK_Y`) — they must not block the mouth. See `docs/rink.md` § Goal Structure → Top-down interpretation.

## Track Layout — Phase 1

### Track 1 — Right Defender (straight)
Rink-space X/Y below; world X = rink X + `RINK_OFFSET_X` where noted in `constants.ts`.
| Constant | Value | Notes |
|---|---|---|
| `TRACK1_X` | `352 + RINK_OFFSET_X` | Fixed X — one-third from right goalpost toward right board |
| `TRACK1_START_Y` | `846` | Behind goal line |
| `TRACK1_END_Y` | `648` | Just before player blue line (y=641) |

### Track 2 — Left Defender (curved)
| Constant | Value | Notes |
|---|---|---|
| `TRACK2_BASE_X` | `128 + RINK_OFFSET_X` | Base X — one-third from left goalpost toward left board |
| `TRACK2_START_Y` | `846` | Behind goal line |
| `TRACK2_CURVE_START_Y` | `720` | Y where straight section ends and curve begins |
| `TRACK2_CTRL_X` | `128 + RINK_OFFSET_X` | Bezier control point X |
| `TRACK2_CTRL_Y` | `670` | Bezier control point Y |
| `TRACK2_END_X` | `175 + RINK_OFFSET_X` | End X — shifted right toward goal centre |
| `TRACK2_END_Y` | `648` | Just before player blue line (y=641) |

### P1 netminder — horizontal (Phase 1)
| Constant | Value | Notes |
|---|---|---|
| `P1_NETMINDER_TRACK_POST_EXTEND_PX` | `10` | Track extends this far past each goal **post centre** (`POST_LEFT_CX` / `POST_RIGHT_CX`) |
| `P1_NETMINDER_GOAL_LINE_INSET_PX` | `8` | Track Y is `PLAYER_GOAL_MOUTH_Y` minus this (toward centre ice) |
| `P1_NETMINDER_TRACK_Y` | derived | Fixed Y for horizontal path |
| `P1_NETMINDER_TRACK_X_MIN` | `POST_LEFT_CX − P1_NETMINDER_TRACK_POST_EXTEND_PX` | Left end of rod |
| `P1_NETMINDER_TRACK_X_MAX` | `POST_RIGHT_CX + P1_NETMINDER_TRACK_POST_EXTEND_PX` | Right end of rod |

### Track Movement
| Constant | Value | Notes |
|---|---|---|
| `TRACK_MAX_T_SPEED` | `0.0015` | Max t/ms under P2 human control — full traversal ≈ 0.67 s at top speed |
| `TRACK_ACCEL` | `0.003` | t/ms² — key held: reaches max speed in ~0.5 s |
| `TRACK_DECEL` | `0.008` | t/ms² — key released: stops in ~0.2 s (crisp, like releasing the rod) |
| `TRACK_AI_LERP` | `0.05` | Smoothing factor for AI seek — bypasses velocity model |

## Track Layout — Phase 2

### Track 3 — Left Winger (Office Hours track)
| Constant | Value | Notes |
|---|---|---|
| `TRACK3_START_X` | `128 + RINK_OFFSET_X` | Same left-channel position as Phase 1 Track 2 |
| `TRACK3_START_Y` | `220` | Just below opposition blue line (y=213) |
| `TRACK3_CURVE_START_Y` | `OPP_GOAL_MOUTH_Y` | Where straight section ends — at goal mouth level |
| `TRACK3_CP_X` | `POST_LEFT_CX` | Bezier control point X — left goalpost (pulls curve around post) |
| `TRACK3_CP_Y` | `OPP_GOAL_MOUTH_Y` | Bezier control point Y — at goal mouth |
| `TRACK3_END_X` | `CENTRE_X` | Behind goal, centred — **Office Hours position** |
| `TRACK3_END_Y` | `12` | Behind goal, between top board inner (y=16) and goal mouth |
| `TRACK3_OFFICE_HOURS_T` | `0.98` | t threshold at which Office Hours triggers |

### Track 4 — Centre Forward
| Constant | Value | Notes |
|---|---|---|
| `TRACK4_X` | `CENTRE_X` | Goal centre line — the slot |
| `TRACK4_START_Y` | `OPP_BLUE_LINE_Y` | At opposition blue line |
| `TRACK4_END_Y` | `OPP_CREASE_Y + 15` → **145** | Just outside opposition crease |

### Track 5 — Right Winger
| Constant | Value | Notes |
|---|---|---|
| `TRACK5_BASE_X` | `352 + RINK_OFFSET_X` | Same right-channel position as Phase 1 Track 1 |
| `TRACK5_START_Y` | `220` | Just below opposition blue line |
| `TRACK5_CURVE_START_Y` | `OPP_GOAL_MOUTH_Y + 24` | Where straight section ends — right corner approaching goal |
| `TRACK5_CP_X` | `352 + RINK_OFFSET_X` | Bezier control point X — keeps curve hugging right side |
| `TRACK5_CP_Y` | `12` | Bezier control point Y |
| `TRACK5_END_X` | `330 + RINK_OFFSET_X` | Slight leftward drift — right corner behind goal |
| `TRACK5_END_Y` | `12` | Behind goal — aligned in Y with Track 3 end |

## Track Layout — Phase 3

Phase 3 uses Tracks 1, 2, 3, 5. **Track 4 is removed — Player 1 is the centre forward.**

### Track 1 (Phase 3) — unchanged from Phase 1
*(see Phase 1 Track 1 constants above)*

### Track 2 (Phase 3) — Left Defender Extended
| Constant | Value | Notes |
|---|---|---|
| `TRACK2_P3_EXT_END_X` | `215 + RINK_OFFSET_X` | End X — neutral zone, drifted right past centre |
| `TRACK2_P3_EXT_END_Y` | `320` | End Y — midpoint between centre y=427 and opp blue line y=213 |
| `TRACK2_P3_EXT_CP_X` | `175 + RINK_OFFSET_X` | Extension Bezier control X |
| `TRACK2_P3_EXT_CP_Y` | `400` | Extension Bezier control Y |

### Track 3 (Phase 3) — unchanged from Phase 2
*(see Phase 2 Track 3 constants above)*

### Track 5 (Phase 3) — Right Winger Extended
| Constant | Value | Notes |
|---|---|---|
| `TRACK5_P3_START_Y` | `641` | Player blue line — new start point for Phase 3 |
| `TRACK5_P3_END_X` | `330 + RINK_OFFSET_X` | Same end as Phase 2 Track 5 |
| `TRACK5_P3_END_Y` | `12` | Same end as Phase 2 Track 5 |

### activeEnemyMode maxT Clamps (starting values — tune after playtesting)
| Constant | Value | Notes |
|---|---|---|
| `T1_MAX_ATTACK` | `1.0` | Track 1 full range in ATTACK |
| `T1_MAX_CHASE` | `1.0` | Track 1 full range in CHASE |
| `T1_MAX_DEFEND` | `0.3` | Track 1 retracted near player net in DEFEND |
| `T2_MAX_ATTACK` | `0.70` | Track 2 held below centre line in ATTACK |
| `T2_MAX_CHASE` | `0.70` | Track 2 held below centre line in CHASE |
| `T2_MAX_DEFEND` | `1.0` | Track 2 full neutral zone reach in DEFEND |
| `T3_MAX_ATTACK` | `0.0` | Track 3 held at start (y=220) in ATTACK |
| `T3_MAX_CHASE` | `0.3` | Track 3 partial in CHASE |
| `T3_MAX_DEFEND` | `1.0` | Track 3 full offensive range in DEFEND |
| `T5_MAX_ATTACK` | `0.33` | Track 5 held near centre in ATTACK |
| `T5_MAX_CHASE` | `0.50` | Track 5 at mid-rink in CHASE |
| `T5_MAX_DEFEND` | `1.0` | Track 5 full offensive range in DEFEND |

## Phase 2 / Phase 3 Defensive Formations

### Shared Formation Geometry (all 3 formations)
| Constant | Value | Notes |
|---|---|---|
| `FORM_LEFT_X` | `155 + RINK_OFFSET_X` | Left front/back defender X — just outside left goalpost (world) |
| `FORM_RIGHT_X` | `325 + RINK_OFFSET_X` | Right front/back defender X — just outside right goalpost (world) |
| `FORM_FRONT_Y` | `OPP_CREASE_Y` | Front pair Y — at crease edge |
| `FORM_CENTRE_Y` | `OPP_CREASE_Y + 15` | Fifth player Y — just ahead of crease |
| `FORM_BACK_Y` | `OPP_BLUE_LINE_Y - 32` | Back pair Y — inside zone below blue line |
| `PRESS_RADIUS` | `80` | px — distance at which a defender breaks to press puck carrier |

### Formation 1 — Collapsing Box
| Constant | Value | Notes |
|---|---|---|
| `BOX_COLLAPSE_TARGET_LF` | `{x:POST_LEFT_CX, y:OPP_GOAL_MOUTH_Y+54}` | Left front collapsed position (onto left post) |
| `BOX_COLLAPSE_TARGET_RF` | `{x:POST_RIGHT_CX, y:OPP_GOAL_MOUTH_Y+54}` | Right front collapsed position (onto right post) |
| `BOX_COLLAPSE_TARGET_LB` | `{x:POST_LEFT_CX, y:OPP_CREASE_Y}` | Left back collapsed position (crease line) |
| `BOX_COLLAPSE_TARGET_RB` | `{x:POST_RIGHT_CX, y:OPP_CREASE_Y}` | Right back collapsed position (crease line) |
| `BOX_CENTRE_Y_OFFSET` | `20` | px ahead of puck; clamped between crease and back line Y |

### Formation 2 — 2 Lines
| Constant | Value | Notes |
|---|---|---|
| `LINES_FRONT_MIN_Y` | `OPP_CREASE_Y` | Front line cannot advance past crease |
| `LINES_BACK_MIN_Y` | `OPP_CREASE_Y` | Back line cannot advance past front line start |
| `LINES_BACK_MAX_Y` | `213` | Back line cannot retreat past blue line |
| `LINES_BACK_CENTRE_MIN_X` | `130 + RINK_OFFSET_X` | Back line lateral left limit (world) |
| `LINES_BACK_CENTRE_MAX_X` | `350 + RINK_OFFSET_X` | Back line lateral right limit (world) |
| `LINES_BACK_SPREAD` | `85` | px — half-width between back line players |
| `LINES_FRONT_Y_OFFSET` | `10` | px behind puck for front line target |
| `LINES_BACK_Y_OFFSET` | `40` | px behind puck for back line target |
| `LINES_FRONT_LERP` | `0.05` | Front line Y smooth-follow factor |
| `LINES_BACK_Y_LERP` | `0.04` | Back line Y smooth-follow factor |
| `LINES_BACK_X_LERP` | `0.03` | Back line X smooth-follow factor |

### Formation 3 — Zones
| Constant | Value | Notes |
|---|---|---|
| `ZONE_RADIUS_FRONT` | `80` | px — left/right front defender zone radius |
| `ZONE_RADIUS_CENTRE` | `65` | px — centre defender zone radius |
| `ZONE_RADIUS_BACK` | `100` | px — back defender zone radius (larger to cover corners) |
| `ZONE_CHASE_SPEED` | `200` | px/s — speed when chasing puck inside zone |
| `ZONE_RETURN_SPEED` | `80` | px/s — speed when drifting back to zone centre |
| `OFFICE_EXCLUSION_X` | `CENTRE_X` | Office exclusion zone centre X |
| `OFFICE_EXCLUSION_Y` | `12` | Office exclusion zone centre Y |
| `OFFICE_EXCLUSION_RADIUS` | `55` | px — no defender may enter this radius around the office |

## Scoring & Multiplier System

The multiplier is a per-phase running value. It starts at ×1 when each phase begins and **never resets mid-phase** — multiplier gains from wave 1 carry into wave 2. Every score event applies the current multiplier to its base score, then the multiplier updates.

- **+1 effect** — multiplier increments by 1 (e.g. ×3 → ×4)
- **×2 effect** — multiplier doubles (e.g. ×3 → ×6)
- **×3 effect** — multiplier triples (Breakaway goal only — one-shot payoff)
- **−1 effect** — multiplier decrements by 1, floor ×1
- **Phase boundary** — multiplier resets to ×1 at each phase transition

`actual_score = base_score × current_multiplier_BEFORE_update`; then multiplier updates.

| Constant | Value | Notes |
|---|---|---|
| `MULTIPLIER_START` | `1` | Multiplier at phase start and after reset |
| `MULTIPLIER_FLOOR` | `1` | Minimum — deductions cannot go below this |
| `MULTIPLIER_CAP` | `99` | Ceiling — prevents integer overflow on long chains |

## Scoring — Checks, Ricochets & Collisions (all phases)
These apply wherever checking occurs (Phase 1 defense; Phase 2 and 3 when opposition is checked).

| Constant | Base Score | Multiplier Effect | Trigger |
|---|---|---|---|
| `SCORE_CHECK` | `250` | +1 | Player 1 checks an opponent |
| `SCORE_RICOCHET` | `150` | +1 | Checked opp rebounds off any surface |
| `SCORE_OPP_HITS_BOARDS` | `100` | +1 | Spinning opp contacts boards |
| `SCORE_OPP_HITS_POST` | `200` | +1 | Spinning opp contacts goalpost |
| `SCORE_SHOOT_SPINNING_OPP` | `400` | +1 | Puck directly hits a spinning opp |
| `SCORE_SPINNING_OPP_HITS_POST` | `300` | ×2 | Spinning opp hits goalpost — chain opportunity |
| `SCORE_SPINNING_OPP_HITS_BACK_NET` | `350` | ×2 | Spinning opp hits back of net — peak chain |
| `SCORE_CHAIN_CHECK` | `400` | ×2 | Spinning opp hits another opp — both spin |
| `SCORE_OPP_ELIMINATION` | `600` | — | Any opponent eliminated |
| `SCORE_OPP_ELIMINATION_CHAIN` | `600` | +2 | Elimination caused by chain check |
| `SCORE_SHOOT_OPP` | `300` | — | Puck hits stationary opponent |
| `SCORE_INTERCEPTION` | `100` | — | Player 1 wins puck from opposition |

## Scoring — Puck Collisions (all phases)
| Constant | Base Score | Multiplier Effect | Trigger |
|---|---|---|---|
| `SCORE_PUCK_HITS_POST` | `50` | — | Puck rebounds off goalpost |
| `SCORE_PUCK_HITS_BACK_NET` | `25` | — | Puck hits back of net, rebounds out (no goal) |

## Scoring — Goals & Bonuses (Phase 2 and 3 DEFEND)
| Constant | Base Score | Multiplier Effect | Trigger |
|---|---|---|---|
| `SCORE_GOAL` | `1000` | +1 | Normal goal by Player 1 |
| `SCORE_GOAL_OFFICE_ASSIST` | `1500` | +1 | Goal from an Office Hours pass |
| `SCORE_GOAL_OFFICE_AUTO` | `800` | — | Office Hours auto-goal (no Player 1 assist) |
| `SCORE_GOAL_POWER_PLAY` | `1000` | ×2 | Goal scored with power play puck active |
| `SCORE_GOAL_BREAKAWAY` | `3000` | ×3 | Breakaway sequence goal — maximum single reward |
| `SCORE_ZONE_CLEAR_DEDUCTION` | `-500` | −1 | Opposition clears puck from zone |
| `SCORE_WAVE_CLEAR_BONUS_P1` | `500 × mult` | — | Phase 1 wave ended without conceding a goal |
| `SCORE_WAVE_CLEAR_BONUS_P2` | `750 × mult` | — | Phase 2 wave ended without a zone clear |

## Player & Puck Sizes
| Constant | Value | Notes |
|---|---|---|
| `PLAYER1_SPRITE_SIZE` | `24` | px square |
| `PLAYER1_BODY_SIZE` | `20` | px — `PLAYER1_BODY_RADIUS` = 10; **`body.setCircle(10)`** |
| `OPP_SPRITE_SIZE` | `24` | px square |
| `OPP_BODY_SIZE` | `20` | px — outfield uses **`body.setCircle(10)`** |
| `PUCK_SPRITE_DIAMETER` | `14` | px |
| `PUCK_BODY_DIAMETER` | `12` | px — **`body.setCircle(6)`** |

## Entity Physics Summary
| Entity | Drag | Bounce | MaxVelocity |
|---|---|---|---|
| Player 1 | 400 | 0.2 | 400 |
| Puck | 20 | 0.9 | 1200 |
| Boards | N/A | — | N/A (static rectangles + corner pegs) |
| Stick (active) | N/A | N/A | N/A (static — impulse applied to puck only) |
| Spinning enemy | 600 | 0.7 | 800 |
