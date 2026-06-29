/**
 * Tunable constants — single source of truth (see docs/CONSTANTS.md).
 * Phase 1 player spawn (ARCHITECTURE.md): x=CENTRE_X, y=750.
 */
export const THRUST = 800;
/** Ice friction: +10% drag vs legacy (faster coast-down). */
export const PLAYER_DRAG = 440;
export const PLAYER_BOUNCE = 0.2;
/** Ice friction: caps −10% vs legacy. */
export const PLAYER_MAX_VELOCITY = 360;

/** Max shot speed (full charge). Legacy alias used across docs. */
export const PUCK_SHOOT_SPEED_MAX = 810;
/** Min shot speed (tap / low charge). */
export const PUCK_SHOOT_SPEED_MIN = 225;
/** @deprecated Prefer PUCK_SHOOT_SPEED_MAX — kept for existing references. */
export const PUCK_SHOOT_SPEED = PUCK_SHOOT_SPEED_MAX;
export const MIN_SHOOT_SPEED = 45;
export const PUCK_DRAG = 22;
export const PUCK_BOUNCE = 0.9;
export const PUCK_MAX_VELOCITY = 1080;
export const PUCK_RESPAWN_DELAY = 3000;
/**
 * Distance from player centre to puck centre while carrying (along P1 blade).
 * Blade direction: `computeP1StickMovementAngleRad` — see `STICK_*` and `stickGeometry.ts`.
 */
export const PUCK_CARRY_OFFSET_PX = 22;
/** Charge fill rate while X held and puck is carried (0–1 per second). */
export const PUCK_CHARGE_PER_SECOND = 1.25;
/** Floor on charge fraction so a tap still produces a weak shot (0–1). */
export const PUCK_CHARGE_MIN_FRACTION = 0.12;
/** If |moveVector| below this after normalise, treat as stationary for carry facing. */
export const PUCK_CARRY_FACING_EPSILON = 0.001;

export const OPP_THRUST = 600;
export const OPP_DRAG = 440;
export const OPP_MAX_VELOCITY = 270;
export const OPP_SPRINT_VELOCITY = 432;
export const OPP_SPRINT_RANGE = 120;
export const OPP_BOUNCE = 0.3;
export const OPP_COUNT_OUTFIELD = 5;
export const OPP_COUNT_NETMINDER = 1;
/** px/s — opposition shot/pass release speed (see docs/hockey-sense.md). */
export const OPP_SHOOT_SPEED = 585;
/**
 * Distance from opposition carrier centre to puck centre while carrying (along stick / skate intent).
 * Direction: velocity if moving, else toward player goal mouth.
 */
export const OPP_PUCK_CARRY_OFFSET_PX = 18;
/** 0–1 — IN_FORMATION skaters drift toward a vacated chaser lane (Umbrella). */
export const OPP_GAP_COVER_FRAC = 0.25;
/** Loose-puck pickup distance (carrier overlap), px. */
export const OPP_PUCK_PICKUP_RADIUS_PX = 22;
/** P1 carry — two nearest outfielders pressure the puck carrier. */
export const OPP_P1_PRESSURE_COUNT = 2;

export const CHECK_THRESHOLD = 250;
/**
 * Min P1 acceleration magnitude (px/s²) that counts as check intent when body speed is damped by contact.
 * Must be below `THRUST` so diagonal input (normalised ~0.707 per axis) still clears after `setAcceleration`.
 */
export const CHECK_INTENT_ACCEL_MIN = THRUST * 0.72;
export const CHECK_STUN_DURATION = 1000;
export const MAX_SPINNING_ENEMIES = 3;
/** Min ms between P1 check triggers vs the same opponent (overlap spam guard). */
export const CHECK_PAIR_COOLDOWN_MS = 400;
/** Legacy floor — minimum along-check speed when transferring from P1 (px/s). */
export const CHECK_IMPULSE_SPEED = 380;
/** Fraction of P1 effective skate speed transferred along P1→opp into the checked skater. */
export const CHECK_P1_SPEED_TRANSFER_FRAC = 0.92;
/** Floor on that transfer so checks still move the opp if P1 speed resolves low (px/s). */
export const CHECK_TRANSFER_SPEED_MIN = 220;
/** Fraction of a spinning skater’s speed transferred into a chain-check victim. */
export const CHAIN_SPEED_TRANSFER_FRAC = 0.9;
/** Floor for chain transfer when the striker is slow (px/s). */
export const CHAIN_TRANSFER_SPEED_MIN = 260;
/** Eliminate spinning opp when centre passes this far above opposition blue line (toward top). */
export const CHECK_ELIMINATION_BLUE_LINE_MARGIN_PX = 12;
/** Min puck speed² to register a kill vs spinning opponent. */
export const PUCK_KILL_SPINNING_SPEED_SQ = 6400;
/** Loose puck separation velocity when check releases carrier (px/s). */
export const CHECK_DROP_PUCK_SPEED = 120;
/** Min ms between ricochet score events per skater (boards vs goals). */
export const SPIN_RICOCHET_SCORE_COOLDOWN_MS = 280;
/** Min ms between opp–opp chain check processing for a pair. */
export const CHAIN_CHECK_COOLDOWN_MS = 350;

export const BREAKAWAY_BURST_SPEED = 720;
export const BREAKAWAY_DELTA_SCALE = 0.2;
export const BREAKAWAY_CAMERA_ZOOM = 1.5;

export const FLIPPER_SPEED = 360;
export const FLIPPER_TWEEN_DURATION = 80;
export const FLIPPER_ANGLE_OFFSET = 45;
/** Extra reach for Space flipper vs loose puck (px) — avoids missed taps at circle contact. */
export const FLIPPER_TOUCH_SLACK_PX = 16;

/** Blade length from inner hinge to tip (px). */
export const STICK_LENGTH_PX = 20;
/** Blade thickness for rectangle visual / debug (px). */
export const STICK_WIDTH_PX = 4;
/**
 * Inner hinge sits this far inside the skater body radius along the stick (px).
 * Larger = stick emerges closer to centre.
 */
export const STICK_HANDLE_INSET_PX = 4;
/** P1 stick fixed along world +X (degrees). 0 = screen-right in top-down. */
export const P1_STICK_ANGLE_DEG = 0;
/** Debug outline / centreline for stick `Graphics` (cyan). */
export const STICK_DEBUG_LINE_COLOR = 0x00ffff;
export const STICK_DEBUG_LINE_WIDTH = 2;
/** Fill alpha for stick blade rectangle (0–1). */
export const STICK_VISUAL_FILL_ALPHA = 0.85;
/** Opposition carrier: min speed² to use velocity for stick/carry direction vs goal vector. */
export const OPP_STICK_VELOCITY_EPS_SQ = 25;

export const PENALTY_KILL_REMOVED_ROLE = 'CENTRE' as const;
export const PENALTY_KILL_FORMATION = 'COLLAPSING_BOX' as const;

export const OFFICE_HOURS_PUCK_COUNT = 4;
export const OFFICE_HOURS_PUCK_INTERVAL = 1000;

export const PHASE_TRANSITION_FADE = 300;
export const PHASE_3_DURATION = 120000;
export const PHASE_1_WAVES = 5;
export const PHASE_2_WAVES = 5;

/** Fixed wave order — see docs/phase1.md. */
export const PHASE_1_FORMATIONS = [
  'UMBRELLA',
  'OVERLOAD',
  'TRAP_131',
  'UMBRELLA',
  'OVERLOAD',
] as const;
export type Phase1FormationId = (typeof PHASE_1_FORMATIONS)[number];

/** Logical world height (9:16). */
export const CANVAS_HEIGHT = 854;
export const BOARD_THICKNESS = 16;
/** Inner face of top straight board — playing area starts here. */
export const WALL_TOP_INNER_Y = BOARD_THICKNESS;
/** Inner face of bottom straight board. */
export const WALL_BOTTOM_INNER_Y = CANVAS_HEIGHT - BOARD_THICKNESS;

/**
 * Straight top/bottom board colliders: shift inner faces this many px **into the board band**
 * (away from centre ice) vs `WALL_*_INNER_Y`. Eases Arcade circle-vs-AABB snag on the exact
 * art line; keep small so skaters cannot slip through (10+ px risks escape gaps).
 */
export const STRAIGHT_BOARD_COLLISION_INSET_PX = 3;

/**
 * Playable ice between inner end boards and **back** of the goal frame (each end), px.
 * Tunable — `OPP_GOAL_BACK_Y` / `PLAYER_GOAL_BACK_Y` sit against this strip; mouth is **toward** centre ice.
 */
export const BEHIND_NET_DEPTH_PX = 40;

/** Fixed blue lines — neutral zone split (unchanged from legacy layout). */
export const OPP_BLUE_LINE_Y = 213;
export const PLAYER_BLUE_LINE_Y = 641;
export const CENTRE_ICE_Y = (OPP_BLUE_LINE_Y + PLAYER_BLUE_LINE_Y) / 2;

/** Net depth along Y from back (boards) to mouth (open face toward ice). Tuned vs rink art. */
export const GOAL_DEPTH = 15;
/** Distance from goal mouth Y to crease apex Y (along ice axis). */
export const CREASE_OFFSET_FROM_MOUTH_Y = 74;

/**
 * Top goal: mouth plane sits on the former back-of-frame line (aligns with art); back is deeper into
 * the end boards. Bottom goal: same (mouth at old back Y, back toward bottom boards).
 */
export const OPP_GOAL_MOUTH_Y = WALL_TOP_INNER_Y + BEHIND_NET_DEPTH_PX;
export const OPP_GOAL_BACK_Y = OPP_GOAL_MOUTH_Y - GOAL_DEPTH;
export const PLAYER_GOAL_MOUTH_Y = WALL_BOTTOM_INNER_Y - BEHIND_NET_DEPTH_PX;
export const PLAYER_GOAL_BACK_Y = PLAYER_GOAL_MOUTH_Y + GOAL_DEPTH;
export const OPP_CREASE_Y = OPP_GOAL_MOUTH_Y + CREASE_OFFSET_FROM_MOUTH_Y;
export const PLAYER_CREASE_Y = PLAYER_GOAL_MOUTH_Y - CREASE_OFFSET_FROM_MOUTH_Y;
/** Scoring plane at player end — same as mouth Y (top-down). */
export const PLAYER_GOAL_LINE_Y = PLAYER_GOAL_MOUTH_Y;

export const CAMERA_ABOVE_CENTRE_PX = 50;
export const CAMERA_DEFENSIVE_VIEW_TOP_Y = CENTRE_ICE_Y + CAMERA_ABOVE_CENTRE_PX;
export const CAMERA_DEFENSIVE_VIEW_HEIGHT = CANVAS_HEIGHT - CAMERA_DEFENSIVE_VIEW_TOP_Y;
export const CAMERA_ZOOM = CANVAS_HEIGHT / CAMERA_DEFENSIVE_VIEW_HEIGHT;
/** Ice/board layout width (inner coordinate span 0..RINK_WIDTH before RINK_OFFSET_X). */
export const RINK_WIDTH = 480;
/** Horizontal padding: visible world width ≥ RINK_WIDTH × (1 + this) at CAMERA_ZOOM. */
export const RINK_X_MARGIN_FRAC = 0.03;
export const CANVAS_WIDTH = Math.ceil(RINK_WIDTH * CAMERA_ZOOM * (1 + RINK_X_MARGIN_FRAC));
export const RINK_OFFSET_X = (CANVAS_WIDTH - RINK_WIDTH) / 2;

/**
 * Rink-space background art: same pixel size as the ice layout slice (x 0..`RINK_WIDTH` in rink docs).
 * Place at world (`RINK_OFFSET_X`, 0) so it aligns with physics. See docs/rink-art-assets.md.
 */
export const RINK_ART_SIZE = { w: RINK_WIDTH, h: CANVAS_HEIGHT } as const;

/**
 * Full Phaser game canvas (`main.ts` width × height). Wider than `RINK_ART_SIZE.w` due to camera zoom padding.
 */
export const GAME_CANVAS_SIZE = { w: CANVAS_WIDTH, h: CANVAS_HEIGHT } as const;

/**
 * Display order (world space): physics + hidden colliders default depth 0 → rink bitmap →
 * off-screen pointer → player / puck. Keeps the rink image above vector overlays if any.
 */
export const DEPTH_RINK_ART = 100;
export const DEPTH_PLAYER_OFFSCREEN_POINTER = 450;
export const DEPTH_PLAYFIELD_ENTITIES = 500;
/** Stick rectangles/lines sit just above skater sprites. */
export const DEPTH_HOCKEY_STICK = 505;

/** Horizontal centre of world and centred rink. */
export const CENTRE_X = CANVAS_WIDTH / 2;
export const CAMERA_DEFENSIVE_VIEW_CENTER_Y =
  (CAMERA_DEFENSIVE_VIEW_TOP_Y + CANVAS_HEIGHT) / 2;
export const CAMERA_FOLLOW_SMOOTH = 10;
/** Off-screen player pointer (world-space triangle at view edge). Depth: `DEPTH_PLAYER_OFFSCREEN_POINTER`. */
export const PLAYER_OFFSCREEN_POINTER_SIZE_PX = 12;
export const PLAYER_OFFSCREEN_POINTER_COLOR = 0x4488ff;
export const PLAYER_OFFSCREEN_POINTER_MARGIN_PX = 8;

/** Fixed Y — between opposition mouth and crease (see NETMINDER tuning in docs/CONSTANTS.md). */
export const NETMINDER_Y = (OPP_GOAL_MOUTH_Y + OPP_CREASE_Y) / 2;
export const NETMINDER_SPEED = 198;
export const NETMINDER_REACTION_LERP = 0.06;

export const SCORE_DISPLAY_PHASE1_X = CENTRE_X;
export const SCORE_DISPLAY_PHASE1_Y = OPP_BLUE_LINE_Y + 15;
export const SCORE_DISPLAY_PHASE2_X = CENTRE_X;
export const SCORE_DISPLAY_PHASE2_Y = PLAYER_BLUE_LINE_Y - 15;
export const SCORE_DISPLAY_PHASE3_X = CENTRE_X;
export const SCORE_DISPLAY_PHASE3_Y = CENTRE_ICE_Y - 15;
export const SCORE_DISPLAY_FONT_SIZE = 32;
export const SCORE_DISPLAY_PULSE_SCALE = 1.4;
export const SCORE_DISPLAY_PULSE_DURATION = 80;
export const SCORE_DISPLAY_LINGER = 1500;
export const SCORE_DISPLAY_FADE = 800;

export const GOALS_BOARD_X = CENTRE_X;
export const GOALS_BOARD_Y = 8;
export const GOALS_BOARD_FONT_SIZE = 16;
export const GOALS_BOARD_FLASH_REPEAT = 2;

export const TITLE_START_NET_X = CENTRE_X;
export const TITLE_START_NET_Y = 780;
export const TITLE_PORTAL_NET_X = CENTRE_X + 140;
export const TITLE_PORTAL_NET_Y = 780;
export const TITLE_RETURN_NET_X = CENTRE_X - 140;
export const TITLE_RETURN_NET_Y = 780;
export const TITLE_PUCK_SPAWN_Y = 750;
export const TITLE_P1_SPAWN_X = CENTRE_X;
export const TITLE_P1_SPAWN_Y = CENTRE_ICE_Y;

export const END_RETURN_NET_X = CENTRE_X - 60;
export const END_RETURN_NET_Y = 750;
export const END_PORTAL_NET_X = CENTRE_X + 100;
export const END_PORTAL_NET_Y = 750;
export const END_PUCK_SPAWN_Y = 720;

export const PORTAL_ENTRY_SPEED = 180;
export const PORTAL_CIRCLE_DURATION = 400;
export const PORTAL_PLAYER_SCALE_DURATION = 300;
export const PORTAL_PUCK_DELAY = 300;
export const PORTAL_CIRCLE_FADE_DURATION = 400;
export const PORTAL_COLOR = 0x00ff88;
export const PORTAL_PARAMS_COLOR = 'white' as const;
export const PORTAL_PARAMS_SPEED = '10' as const;

export const MAX_CLIENTS = 2;
export const ROOM_CODE_LENGTH = 4;
export const PUCK_BROADCAST_HZ = 20;
export const RECONCILE_SNAP_THRESHOLD = 8;
export const RECONCILE_LERP_FRAMES = 3;

export const STARTING_LIVES = 3;

export const MAX_PUCKS = 5;
export const SCORE_POPUP_POOL_SIZE = 50;
export const MAX_PARTICLES_PER_EMITTER = 30;
export const PARTICLE_THROTTLE_HIGH = 8;
export const PARTICLE_THROTTLE_LOW = 6;

/** Temporary: show logical vs displayed canvas metrics (scale debug overlay). Set false to hide. */
export const DEBUG_SCALE_OVERLAY = true;
export const PLAYING_WIDTH = 448;

/** Tunable vs rink art — further −10% from 51 px (crease alignment). */
export const GOAL_MOUTH_WIDTH = 46;
/** Lateral half-width for AI shot-lane check: `GOAL_MOUTH_WIDTH/2 + clearance`. */
export const OPP_SHOT_LANE_HALF_WIDTH = GOAL_MOUTH_WIDTH / 2 + 12;
export const GOAL_POST_WIDTH = 8;
export const GOAL_CROSSBAR_HEIGHT = 8;
/** Mouth overlap strip height (docs/rink.md). */
export const GOAL_MOUTH_ZONE_HEIGHT = 4;
/** Back-of-net rebound surface height (docs/rink.md). */
export const GOAL_BACK_NET_HEIGHT = 4;

/** Post centres: rink centre 240 + `RINK_OFFSET_X` → `CENTRE_X` (docs/rink.md spacing). */
export const POST_LEFT_CX = CENTRE_X - GOAL_MOUTH_WIDTH / 2 - GOAL_POST_WIDTH;
export const POST_RIGHT_CX = CENTRE_X + GOAL_MOUTH_WIDTH / 2 + GOAL_POST_WIDTH;

/** Lateral limits — just inside post faces (see NETMINDER tuning in docs/CONSTANTS.md). */
export const NETMINDER_X_MIN = POST_LEFT_CX - 7;
export const NETMINDER_X_MAX = POST_RIGHT_CX + 7;

export const CREASE_RADIUS = 54;

/** Rink corners — docs/rink.md, docs/CONSTANTS.md (Rink Corners). */
export const CORNER_RADIUS = 100;
/**
 * When true, corners are handled by analytic radial reflection in GameScene.update()
 * (see cornerReflectPure.ts) and the legacy circular "peg" statics are NOT created.
 * Set false to fall back to the peg ring (CORNER_PEGS_PER_QUARTER) for A/B comparison.
 */
export const USE_ANALYTIC_CORNERS = true;
export const CORNER_OBSTACLE_RADIUS = 8;
/**
 * Peg centres sit on CORNER_RADIUS minus this value (negative = peg arc **outside** inner ice arc).
 */
export const CORNER_PEG_RADIAL_INSET_PX = -11;
/** Radius from arc centre to each peg centre (CORNER_RADIUS − CORNER_PEG_RADIAL_INSET_PX). */
export const CORNER_PEG_ARC_RADIUS = CORNER_RADIUS - CORNER_PEG_RADIAL_INSET_PX;

/**
 * Circular statics per quarter-arc (evenly spaced, including arc endpoints).
 * Denser faceting than the minimum touching chain — reduces sticking vs boards/corners.
 */
export const CORNER_PEGS_PER_QUARTER = 15;
export const CORNER_TL_X = 116 + RINK_OFFSET_X;
export const CORNER_TL_Y = 116;
export const CORNER_TR_X = 364 + RINK_OFFSET_X;
export const CORNER_TR_Y = 116;
export const CORNER_BL_X = 116 + RINK_OFFSET_X;
export const CORNER_BL_Y = 738;
export const CORNER_BR_X = 364 + RINK_OFFSET_X;
export const CORNER_BR_Y = 738;
/** Straight inner top/bottom wall X extents (between corner arcs). */
export const WALL_TOP_START_X = 116 + RINK_OFFSET_X;
export const WALL_TOP_END_X = 364 + RINK_OFFSET_X;
export const WALL_BOTTOM_START_X = 116 + RINK_OFFSET_X;
export const WALL_BOTTOM_END_X = 364 + RINK_OFFSET_X;
/** Straight inner left/right wall Y extents (`WALL_TOP_INNER_Y` / `WALL_BOTTOM_INNER_Y` at file top). */
export const WALL_SIDE_START_Y = 116;
export const WALL_SIDE_END_Y = 738;
/** Inner face X of left / right straight boards. */
export const WALL_LEFT_INNER_X = 16 + RINK_OFFSET_X;
export const WALL_RIGHT_INNER_X = 464 + RINK_OFFSET_X;

export const TRACK1_X = 352 + RINK_OFFSET_X;
export const TRACK1_START_Y = 846;
export const TRACK1_END_Y = 648;

export const TRACK2_BASE_X = 128 + RINK_OFFSET_X;
export const TRACK2_START_Y = 846;
export const TRACK2_CURVE_START_Y = 720;
export const TRACK2_CTRL_X = 128 + RINK_OFFSET_X;
export const TRACK2_CTRL_Y = 670;
export const TRACK2_END_X = 175 + RINK_OFFSET_X;
export const TRACK2_END_Y = 648;

/** Phase 1 — P1 netminder: horizontal rod just in front of player goal mouth (see docs/rink.md). */
export const P1_NETMINDER_TRACK_POST_EXTEND_PX = 10;
/** Inset from `PLAYER_GOAL_MOUTH_Y` toward centre ice (smaller Y). */
export const P1_NETMINDER_GOAL_LINE_INSET_PX = 8;
export const P1_NETMINDER_TRACK_Y = PLAYER_GOAL_MOUTH_Y - P1_NETMINDER_GOAL_LINE_INSET_PX;
export const P1_NETMINDER_TRACK_X_MIN = POST_LEFT_CX - P1_NETMINDER_TRACK_POST_EXTEND_PX;
export const P1_NETMINDER_TRACK_X_MAX = POST_RIGHT_CX + P1_NETMINDER_TRACK_POST_EXTEND_PX;

export const TRACK_MAX_T_SPEED = 0.0015;
export const TRACK_ACCEL = 0.003;
export const TRACK_DECEL = 0.008;
export const TRACK_AI_LERP = 0.05;

export const TRACK3_START_X = 128 + RINK_OFFSET_X;
export const TRACK3_START_Y = 220;
export const TRACK3_CURVE_START_Y = OPP_GOAL_MOUTH_Y;
export const TRACK3_CP_X = POST_LEFT_CX;
export const TRACK3_CP_Y = OPP_GOAL_MOUTH_Y;
export const TRACK3_END_X = CENTRE_X;
export const TRACK3_END_Y = 12;
export const TRACK3_OFFICE_HOURS_T = 0.98;

export const TRACK4_X = CENTRE_X;
export const TRACK4_START_Y = OPP_BLUE_LINE_Y;
export const TRACK4_END_Y = OPP_CREASE_Y + 15;

export const TRACK5_BASE_X = 352 + RINK_OFFSET_X;
export const TRACK5_START_Y = 220;
export const TRACK5_CURVE_START_Y = OPP_GOAL_MOUTH_Y + 24;
export const TRACK5_CP_X = 352 + RINK_OFFSET_X;
export const TRACK5_CP_Y = 12;
export const TRACK5_END_X = 330 + RINK_OFFSET_X;
export const TRACK5_END_Y = 12;

export const TRACK2_P3_EXT_END_X = 215 + RINK_OFFSET_X;
export const TRACK2_P3_EXT_END_Y = 320;
export const TRACK2_P3_EXT_CP_X = 175 + RINK_OFFSET_X;
export const TRACK2_P3_EXT_CP_Y = 400;

export const TRACK5_P3_START_Y = 641;
export const TRACK5_P3_END_X = 330 + RINK_OFFSET_X;
export const TRACK5_P3_END_Y = 12;

export const T1_MAX_ATTACK = 1.0;
export const T1_MAX_CHASE = 1.0;
export const T1_MAX_DEFEND = 0.3;
export const T2_MAX_ATTACK = 0.7;
export const T2_MAX_CHASE = 0.7;
export const T2_MAX_DEFEND = 1.0;
export const T3_MAX_ATTACK = 0.0;
export const T3_MAX_CHASE = 0.3;
export const T3_MAX_DEFEND = 1.0;
export const T5_MAX_ATTACK = 0.33;
export const T5_MAX_CHASE = 0.5;
export const T5_MAX_DEFEND = 1.0;

export const FORM_LEFT_X = 155 + RINK_OFFSET_X;
export const FORM_RIGHT_X = 325 + RINK_OFFSET_X;
export const FORM_FRONT_Y = OPP_CREASE_Y;
export const FORM_CENTRE_Y = OPP_CREASE_Y + 15;
export const FORM_BACK_Y = OPP_BLUE_LINE_Y - 32;
export const PRESS_RADIUS = 80;

export const BOX_COLLAPSE_TARGET_LF = { x: POST_LEFT_CX, y: OPP_GOAL_MOUTH_Y + 54 } as const;
export const BOX_COLLAPSE_TARGET_RF = { x: POST_RIGHT_CX, y: OPP_GOAL_MOUTH_Y + 54 } as const;
export const BOX_COLLAPSE_TARGET_LB = { x: POST_LEFT_CX, y: OPP_CREASE_Y } as const;
export const BOX_COLLAPSE_TARGET_RB = { x: POST_RIGHT_CX, y: OPP_CREASE_Y } as const;
export const BOX_CENTRE_Y_OFFSET = 20;

export const LINES_FRONT_MIN_Y = OPP_CREASE_Y;
export const LINES_BACK_MIN_Y = OPP_CREASE_Y;
export const LINES_BACK_MAX_Y = 213;
export const LINES_BACK_CENTRE_MIN_X = 130 + RINK_OFFSET_X;
export const LINES_BACK_CENTRE_MAX_X = 350 + RINK_OFFSET_X;
export const LINES_BACK_SPREAD = 85;
export const LINES_FRONT_Y_OFFSET = 10;
export const LINES_BACK_Y_OFFSET = 40;
export const LINES_FRONT_LERP = 0.05;
export const LINES_BACK_Y_LERP = 0.04;
export const LINES_BACK_X_LERP = 0.03;

export const ZONE_RADIUS_FRONT = 80;
export const ZONE_RADIUS_CENTRE = 65;
export const ZONE_RADIUS_BACK = 100;
export const ZONE_CHASE_SPEED = 180;
export const ZONE_RETURN_SPEED = 72;
export const OFFICE_EXCLUSION_X = CENTRE_X;
export const OFFICE_EXCLUSION_Y = 12;
export const OFFICE_EXCLUSION_RADIUS = 55;

export const MULTIPLIER_START = 1;
export const MULTIPLIER_FLOOR = 1;
export const MULTIPLIER_CAP = 99;

export const SCORE_CHECK = 250;
export const SCORE_RICOCHET = 150;
export const SCORE_OPP_HITS_BOARDS = 100;
export const SCORE_SHOOT_SPINNING_OPP = 400;
export const SCORE_SPINNING_OPP_HITS_POST = 300;
export const SCORE_SPINNING_OPP_HITS_BACK_NET = 350;
export const SCORE_CHAIN_CHECK = 400;
export const SCORE_OPP_ELIMINATION = 600;
export const SCORE_OPP_ELIMINATION_CHAIN = 600;
export const SCORE_SHOOT_OPP = 300;
export const SCORE_INTERCEPTION = 100;

export const SCORE_PUCK_HITS_POST = 50;
export const SCORE_PUCK_HITS_BACK_NET = 25;

/** Goalpost “clang” visual flash (docs/phase1.md). */
export const GOAL_POST_CLANG_FLASH_MS = 100;
/** Min gap between puck goal-frame score events vs the same static piece (Arcade fires while overlapping). */
export const PUCK_GOAL_SCORE_DEBOUNCE_MS = 260;
/** After P1 hits boards, clamp skate speed to this (px/s); no stun (docs/phase1.md). */
export const PLAYER_BOARD_COLLISION_SPEED_CAP = 220;
/** Micro camera shake on puck post hit. */
export const CAMERA_PUCK_POST_SHAKE_MS = 100;
export const CAMERA_PUCK_POST_SHAKE_INTENSITY = 0.004;
/**
 * Per collider callback while P1 touches post/crossbar: nudge position along outward normal so
 * circle-vs-thin-static does not wedge (Arcade +1s stun made escape impossible).
 */
export const P1_GOAL_FRAME_CONTACT_SEPARATION_PX = 1.25;

export const SCORE_GOAL = 1000;
export const SCORE_GOAL_OFFICE_ASSIST = 1500;
export const SCORE_GOAL_OFFICE_AUTO = 800;
export const SCORE_GOAL_POWER_PLAY = 1000;
export const SCORE_GOAL_BREAKAWAY = 3000;
export const SCORE_ZONE_CLEAR_DEDUCTION = -500;
export const SCORE_WAVE_CLEAR_BONUS_P1 = 500;
export const SCORE_WAVE_CLEAR_BONUS_P2 = 750;

export const PLAYER1_SPRITE_SIZE = 24;
export const PLAYER1_BODY_SIZE = 20;
/** Arcade circle body radius — matches puck style; diameter = PLAYER1_BODY_SIZE. */
export const PLAYER1_BODY_RADIUS = PLAYER1_BODY_SIZE / 2;
export const OPP_SPRITE_SIZE = 24;
export const OPP_BODY_SIZE = 20;
export const PUCK_SPRITE_DIAMETER = 14;
export const PUCK_BODY_DIAMETER = 12;

/** Phase 1 — defensive zone start (ARCHITECTURE.md). */
export const PHASE_1_P1_SPAWN_X = CENTRE_X;
export const PHASE_1_P1_SPAWN_Y = 750;

/**
 * Phase 1 wave 0 — Umbrella (attack toward P1 goal).
 * Perimeter row: along **P1’s defensive-zone blue line** (`PLAYER_BLUE_LINE_Y`), inset **into** the zone (+Y).
 */
export const PHASE1_UMBRELLA_PERIM_INSET_PX = 12;
export const PHASE1_UMBRELLA_PERIM_Y = PLAYER_BLUE_LINE_Y + PHASE1_UMBRELLA_PERIM_INSET_PX;
/** Crease pair Y — `PLAYER_CREASE_Y` plus offset toward goal line (+Y). */
export const PHASE1_UMBRELLA_CREASE_Y_OFFSET_PX = 0;
export const PHASE1_UMBRELLA_CREASE_Y =
  PLAYER_CREASE_Y + PHASE1_UMBRELLA_CREASE_Y_OFFSET_PX;
/**
 * Legacy blend weight — superseded by hockey-sense state machine (`phase1OppositionUmbrella.ts`).
 * Kept for docs / future tuning reference.
 */
export const PHASE1_UMBRELLA_PUCK_CHASE_WEIGHT = 0.62;
