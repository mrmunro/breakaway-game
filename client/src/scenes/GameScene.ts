import * as Phaser from 'phaser';
import type { Room } from 'colyseus.js';
import { addFullRinkBackdrop, createRink, repositionGoals, repositionStraightBoards, type RinkHandles } from '../game/createRink';
import { getOppositionGoalGeometry, getPlayerGoalGeometry, type GoalGeometry } from '../game/rinkGeometry';
import { reflectInCorners } from '../game/cornerReflectPure';
import { getActiveCornerSpecs, getActiveRink, subscribeActiveRink } from '../game/activeRink';
import { getActiveTracks, subscribeActiveTracks } from '../game/activeTracks';
import { applyLevel, enableLevelAutoSave } from '../game/activeLevel';
import { loadSavedLevel } from '../game/levelPersistence';
import { initRinkEditorPanel, clearRinkEditorPanel } from '../utils/rinkEditorPanel';
import { initTrackEditorOverlay } from '../utils/trackEditorOverlay';
import { initLevelToolbar, clearLevelToolbar } from '../utils/levelToolbar';
import { FULL_RINK_TEXTURE_KEY, fullRinkBgUrl } from '../game/rinkBackgroundAsset';
import { computePuckShotVelocity, shotSpeedFromCharge01 } from '../game/shootPuck';
import { JuiceManager } from '../game/JuiceManager';
import {
  applyChainImpulse,
  applyLoosePuckSeparation,
  applyCheckImpulse,
  collectOppEligibility,
  DATA_OPP_ELIMINATED,
  DATA_OPP_LAST_PUCK_KILL_MS,
  DATA_OPP_LAST_RICOCHET_SCORE_MS,
  DATA_OPP_CHAIN_ELIM,
  DATA_OPP_NEXT_P1_CHECK_AT,
  DATA_OPP_STUN_FREEZE_UNTIL,
  DATA_P1_STUN_UNTIL,
  eliminateOpponentSprite,
  enterSpinPhysics,
  goalPieceFromCollider,
  goalSurfaceFromCollider,
  isOppEliminated,
  isOppSpinning,
  isPastEliminationBlueLine,
  markSpinning,
  restoreNormalOppPhysics,
} from '../game/phase1Checking';
import {
  createPhase1OppositionUmbrella,
  updatePhase1OppositionUmbrella,
  type Phase1OppositionUmbrellaHandles,
} from '../game/phase1OppositionUmbrella';
import {
  collectSkaterCentres,
  designateChaser,
} from '../game/phase1OppositionSteering';
import {
  PossessionState,
  createOppositionSharedState,
  type OppositionSharedState,
} from '../game/phase1OppositionTypes';
import {
  computeCheckTransferAlong,
  countActiveSpinningOpponentsPure,
  effectiveP1SkateSpeedPure,
  p1MeetsCheckThresholdPure,
  shouldRunP1CheckProcessPure,
} from '../game/phase1CheckingPure';
import { resolveP1ShotFirstContactPure } from '../game/phase1ShotFirstContactPure';
import {
  applyPhase1ScoreEvent,
  createPhase1ScoreState,
  type Phase1ScoreState,
} from '../game/phase1ScoreMultiplier';
import {
  createPhase1TrackPaths,
  createPhase1TrackTeammates,
  applyTracksToTeammates,
  tryP1Flipper,
  updateTrackAi,
  type Phase1TracksHandles,
} from '../game/phase1Tracks';
import {
  CAMERA_FOLLOW_SMOOTH,
  CAMERA_ZOOM,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CENTRE_X,
  DEPTH_HOCKEY_STICK,
  DEPTH_PLAYFIELD_ENTITIES,
  DEPTH_PLAYER_OFFSCREEN_POINTER,
  OPP_GOAL_MOUTH_Y,
  PHASE_1_P1_SPAWN_X,
  PHASE_1_P1_SPAWN_Y,
  PLAYER_OFFSCREEN_POINTER_COLOR,
  PLAYER_OFFSCREEN_POINTER_MARGIN_PX,
  PLAYER_OFFSCREEN_POINTER_SIZE_PX,
  OPP_BOUNCE,
  PLAYER_BOUNCE,
  PLAYER_DRAG,
  PLAYER_MAX_VELOCITY,
  PLAYER1_BODY_RADIUS,
  PUCK_BOUNCE,
  PUCK_CARRY_FACING_EPSILON,
  PUCK_CARRY_OFFSET_PX,
  PUCK_CHARGE_PER_SECOND,
  PUCK_DRAG,
  PUCK_MAX_VELOCITY,
  PUCK_BODY_DIAMETER,
  STICK_DEBUG_LINE_COLOR,
  STICK_DEBUG_LINE_WIDTH,
  STICK_LENGTH_PX,
  STICK_VISUAL_FILL_ALPHA,
  STICK_WIDTH_PX,
  THRUST,
  CHECK_INTENT_ACCEL_MIN,
  CHECK_PAIR_COOLDOWN_MS,
  CHECK_P1_SPEED_TRANSFER_FRAC,
  CHECK_STUN_DURATION,
  CHECK_THRESHOLD,
  CHECK_TRANSFER_SPEED_MIN,
  CHAIN_CHECK_COOLDOWN_MS,
  MAX_SPINNING_ENEMIES,
  P1_GOAL_FRAME_CONTACT_SEPARATION_PX,
  PLAYER_BOARD_COLLISION_SPEED_CAP,
  PUCK_GOAL_SCORE_DEBOUNCE_MS,
  PUCK_KILL_SPINNING_SPEED_SQ,
  SCORE_CHAIN_CHECK,
  SCORE_CHECK,
  SCORE_INTERCEPTION,
  SCORE_OPP_ELIMINATION,
  SCORE_OPP_ELIMINATION_CHAIN,
  SCORE_OPP_HITS_BOARDS,
  SCORE_PUCK_HITS_BACK_NET,
  SCORE_PUCK_HITS_POST,
  SCORE_RICOCHET,
  SCORE_SHOOT_SPINNING_OPP,
  SCORE_SPINNING_OPP_HITS_BACK_NET,
  SCORE_SPINNING_OPP_HITS_POST,
  SCORE_WAVE_CLEAR_BONUS_P1,
  SPIN_RICOCHET_SCORE_COOLDOWN_MS,
} from '../constants';
import {
  computeP1StickMovementAngleRad,
  drawStickDebugLine,
  getStickSegment,
  syncStickRectangle,
} from '../game/stickGeometry';
import { inputState } from '../inputState';
import { registerP1Keyboard } from '../input/p1Keyboard';
import { setNameInputVisible } from '../dom/nameInput';
import { attachScaleDebugOverlay } from '../utils/scaleDebugOverlay';
import {
  clearDevGameStatusPanel,
  makeDevGameStatusSnapshot,
  updateDevGameStatusPanel,
} from '../utils/devGameStatusPanel';

/** Local Arcade puck — multiplayer will use Colyseus server authority (docs/ARCHITECTURE.md). */
export class GameScene extends Phaser.Scene {
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private puck!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  /** Kept for future puck overlap / scoring on goal mouths. */
  private rinkHandles!: RinkHandles;
  colyseusRoom: Room | null = null;

  private puckCarried = false;
  private readonly puckCarryFacing = new Phaser.Math.Vector2(1, 0);
  private shootCharge01 = 0;
  private prevShootKeyHeld = false;
  /** Space key for flipper — `JustDown` is reliable vs raw keyboard events. */
  private flipperKey!: Phaser.Input.Keyboard.Key;
  /** Rising edge for `inputState.p1.flipperPressed` (touch / DOM flipper button). */
  private prevFlipperInput = false;
  private phase1Tracks!: Phase1TracksHandles;
  /** Phase 1 wave 0 — Umbrella outfield AI (hockey sense). */
  private phase1Opposition!: Phase1OppositionUmbrellaHandles;
  /** Shared across Phase 1 formations (Umbrella first). */
  private oppSharedState!: OppositionSharedState;
  /** Smoothed vertical camera centre; X fixed at CENTRE_X; follows puck Y. */
  private camSmoothY = (PHASE_1_P1_SPAWN_Y + (PHASE_1_P1_SPAWN_Y - 20)) / 2;
  /** World-space graphics: blue triangle at view edge when player is off-screen. */
  private playerOffscreenPointer!: Phaser.GameObjects.Graphics;
  private rinkModelDebugGfx?: Phaser.GameObjects.Graphics;
  private rinkDebugUnsub?: () => void;
  private trackEditorDispose?: () => void;
  private tracksUnsub?: () => void;
  private levelAutoSaveDispose?: () => void;
  private p1StickRect!: Phaser.GameObjects.Rectangle;
  private p1StickDebugGfx!: Phaser.GameObjects.Graphics;
  private juiceManager!: JuiceManager;
  private phase1Score!: Phase1ScoreState;
  private readonly chainPairCooldownMs = new Map<string, number>();
  /** Last scene time (ms) a puck goal-frame piece awarded score — avoids overlap spam. */
  private readonly puckGoalScoreLastMs = new Map<Phaser.GameObjects.GameObject, number>();
  /**
   * After a goal-post/crossbar stun, false until P1 no longer overlaps any stunnable goal piece —
   * prevents re-stun every `CHECK_STUN_DURATION` while still wedged on the same geometry.
   */
  private p1GoalStunArmed = true;
  private readonly p1GoalOverlapScratch = new Phaser.Geom.Rectangle();
  /**
   * Phase 1 only: after P1 releases a shot from carry, the next "first contact" resolves wave rule —
   * if an opposition skater is hit first they are eliminated; any other obstacle clears this flag only.
   */
  private phase1P1ShotAwaitingFirstContact = false;
  /** Edge-detect all outfielders eliminated for Phase 1 wave-clear bonus (docs/phase1.md). */
  private phase1PrevAllOpponentsEliminated = false;
  /**
   * Set true when opposition scores / `LIFE_LOST` (stub until goal wiring). Suppresses wave-clear bonus.
   */
  private phase1LifeLostThisWave = false;

  constructor() {
    super({ key: 'GameScene' });
  }

  preload(): void {
    if (!this.textures.exists(FULL_RINK_TEXTURE_KEY)) {
      this.load.image(FULL_RINK_TEXTURE_KEY, fullRinkBgUrl);
    }
  }

  init(data: { colyseusRoom?: Room | null }): void {
    this.colyseusRoom = data.colyseusRoom ?? null;
  }

  create(): void {
    setNameInputVisible(false);

    if (import.meta.env.DEV) {
      // Restore an edited level before geometry/skaters are built from the active holders.
      const saved = loadSavedLevel();
      if (saved) applyLevel(saved);
    }

    this.rinkHandles = createRink(this);

    this.player = this.physics.add.sprite(PHASE_1_P1_SPAWN_X, PHASE_1_P1_SPAWN_Y, 'player1');
    // Rounded rink uses straight boards + corner pegs — not the rectangular physics world edge.
    this.player.setCollideWorldBounds(false);
    const pBody = this.player.body as Phaser.Physics.Arcade.Body;
    pBody.setDrag(PLAYER_DRAG);
    pBody.setMaxVelocity(PLAYER_MAX_VELOCITY);
    pBody.setBounce(PLAYER_BOUNCE, PLAYER_BOUNCE);
    pBody.setCircle(PLAYER1_BODY_RADIUS);
    this.player.setData(DATA_P1_STUN_UNTIL, 0);

    this.p1StickRect = this.add.rectangle(
      PHASE_1_P1_SPAWN_X,
      PHASE_1_P1_SPAWN_Y,
      STICK_LENGTH_PX,
      STICK_WIDTH_PX,
      0x0088cc,
      STICK_VISUAL_FILL_ALPHA,
    );
    this.p1StickRect.setStrokeStyle(1, 0x003366, 0.7);
    this.p1StickRect.setDepth(DEPTH_HOCKEY_STICK);
    this.p1StickDebugGfx = this.add.graphics().setDepth(DEPTH_HOCKEY_STICK + 1);

    const puckY = PHASE_1_P1_SPAWN_Y - 20;
    this.puck = this.physics.add.sprite(PHASE_1_P1_SPAWN_X, puckY, 'puck');
    this.player.setDepth(DEPTH_PLAYFIELD_ENTITIES);
    this.puck.setDepth(DEPTH_PLAYFIELD_ENTITIES);
    this.puck.setCollideWorldBounds(false);
    const pkBody = this.puck.body as Phaser.Physics.Arcade.Body;
    pkBody.setDrag(PUCK_DRAG);
    pkBody.setMaxVelocity(PUCK_MAX_VELOCITY);
    pkBody.setBounce(PUCK_BOUNCE, PUCK_BOUNCE);
    pkBody.setCircle(PUCK_BODY_DIAMETER / 2);

    this.physics.add.collider(
      this.player,
      this.rinkHandles.boardStatics,
      () => this.handleP1BoardCollision(),
      undefined,
      this,
    );
    this.physics.add.collider(
      this.player,
      this.rinkHandles.goalStatics,
      (_p, piece) => this.handleP1GoalFrameCollision(piece as Phaser.GameObjects.GameObject),
      undefined,
      this,
    );

    this.physics.add.collider(this.puck, this.rinkHandles.boardStatics);
    this.physics.add.collider(
      this.puck,
      this.rinkHandles.goalStatics,
      (_pk, piece) => this.handlePuckGoalCollision(piece as Phaser.GameObjects.GameObject),
      undefined,
      this,
    );

    this.physics.add.overlap(this.player, this.puck, () => this.tryPickupPuck(), undefined, this);

    this.phase1Tracks = createPhase1TrackTeammates(this, createPhase1TrackPaths(getActiveTracks()));
    for (const tm of this.phase1Tracks.teammates) {
      this.physics.add.collider(this.player, tm.sprite);
      this.physics.add.collider(this.puck, tm.sprite, undefined, () => !this.puckCarried, this);
    }

    const teammateSprites = this.phase1Tracks.teammates.map((tm) => tm.sprite);
    this.oppSharedState = createOppositionSharedState();
    this.phase1Opposition = createPhase1OppositionUmbrella(
      this,
      this.rinkHandles,
      teammateSprites,
    );
    const oppSprites = this.phase1Opposition.group.getChildren() as Phaser.Physics.Arcade.Sprite[];
    designateChaser(
      collectSkaterCentres(oppSprites),
      { x: pkBody.center.x, y: pkBody.center.y },
      this.oppSharedState,
      collectOppEligibility(oppSprites),
    );
    this.juiceManager = new JuiceManager(this);
    this.phase1Score = createPhase1ScoreState();

    this.physics.add.collider(this.player, this.phase1Opposition.group);
    this.physics.add.collider(
      this.puck,
      this.phase1Opposition.group,
      undefined,
      (_puck, opp) => {
        if (this.puckCarried) return false;
        const children = this.phase1Opposition.group.getChildren() as Phaser.Physics.Arcade.Sprite[];
        const idx = children.indexOf(opp as Phaser.Physics.Arcade.Sprite);
        if (idx < 0) return true;
        if (children[idx]!.getData(DATA_OPP_ELIMINATED) === true) return false;
        if (this.oppSharedState.possession === PossessionState.OPP_CARRY) {
          return idx !== this.oppSharedState.carrierIndex;
        }
        if (this.oppSharedState.possession === PossessionState.LOOSE) {
          return idx !== this.oppSharedState.chaserIndex;
        }
        return true;
      },
      this,
    );
    this.physics.add.collider(this.phase1Opposition.group, this.phase1Opposition.group);

    this.physics.add.overlap(
      this.player,
      this.phase1Opposition.group,
      (_p1, o) => this.handleP1CheckOpp(o as Phaser.Physics.Arcade.Sprite),
      (_p1, o) => this.shouldProcessP1CheckOpp(o as Phaser.Physics.Arcade.Sprite),
      this,
    );

    this.physics.add.overlap(
      this.phase1Opposition.group,
      this.phase1Opposition.group,
      (a, b) => this.handleOppChainOverlap(a as Phaser.Physics.Arcade.Sprite, b as Phaser.Physics.Arcade.Sprite),
      (a, b) => a !== b,
      this,
    );

    this.physics.add.overlap(
      this.phase1Opposition.group,
      this.rinkHandles.boardStatics,
      (opp, _wall) => this.handleSpinningBoardHit(opp as Phaser.Physics.Arcade.Sprite),
      (opp, _wall) => isOppSpinning(opp as Phaser.Physics.Arcade.Sprite),
      this,
    );

    this.physics.add.overlap(
      this.phase1Opposition.group,
      this.rinkHandles.goalStatics,
      (opp, piece) => {
        const pieceGo =
          piece instanceof Phaser.GameObjects.GameObject
            ? piece
            : (piece as Phaser.Physics.Arcade.Body).gameObject;
        this.handleSpinningGoalHit(opp as Phaser.Physics.Arcade.Sprite, pieceGo);
      },
      (opp, _piece) => isOppSpinning(opp as Phaser.Physics.Arcade.Sprite),
      this,
    );

    for (const tm of this.phase1Tracks.teammates) {
      this.physics.add.overlap(
        this.phase1Opposition.group,
        tm.sprite,
        (opp, _tm) => this.handleSpinningRicochetVersusRodOrP1(opp as Phaser.Physics.Arcade.Sprite),
        (opp, _tm) => this.shouldCountSpinningRicochet(opp as Phaser.Physics.Arcade.Sprite),
        this,
      );
    }
    this.physics.add.overlap(
      this.phase1Opposition.group,
      this.player,
      (opp, _p) => this.handleSpinningRicochetVersusRodOrP1(opp as Phaser.Physics.Arcade.Sprite),
      (opp, _p) => this.shouldCountSpinningRicochet(opp as Phaser.Physics.Arcade.Sprite),
      this,
    );

    this.physics.add.overlap(
      this.puck,
      this.phase1Opposition.group,
      (_pk, o) => this.handlePuckVsSpinningOpp(o as Phaser.Physics.Arcade.Sprite),
      (_pk, o) =>
        !this.puckCarried &&
        !this.phase1P1ShotAwaitingFirstContact &&
        isOppSpinning(o as Phaser.Physics.Arcade.Sprite) &&
        !isOppEliminated(o as Phaser.Physics.Arcade.Sprite),
      this,
    );

    const cam = this.cameras.main;
    cam.setBounds(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    cam.setZoom(CAMERA_ZOOM);
    cam.roundPixels = true;
    // Defensive frame: bottom of world to centre line + CAMERA_ABOVE_CENTRE_PX; scroll when play crosses up.
    cam.centerOn(CENTRE_X, this.camSmoothY);

    this.playerOffscreenPointer = this.add.graphics().setDepth(DEPTH_PLAYER_OFFSCREEN_POINTER);

    registerP1Keyboard(this);
    this.flipperKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    attachScaleDebugOverlay(this);

    if (import.meta.env.DEV) {
      this.rinkModelDebugGfx = this.add.graphics().setDepth(DEPTH_PLAYER_OFFSCREEN_POINTER + 1);
      this.redrawRinkModelDebug();
      this.rinkDebugUnsub = subscribeActiveRink((model) => {
        this.redrawRinkModelDebug();
        repositionStraightBoards(this.rinkHandles.straightBoards, model);
        repositionGoals(this.rinkHandles, model);
      });
      initRinkEditorPanel();
      initLevelToolbar();
      this.trackEditorDispose = initTrackEditorOverlay(this);
      this.levelAutoSaveDispose = enableLevelAutoSave();
      this.tracksUnsub = subscribeActiveTracks((tracks) =>
        applyTracksToTeammates(this.phase1Tracks, tracks),
      );
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        clearDevGameStatusPanel();
        clearRinkEditorPanel();
        clearLevelToolbar();
        this.rinkDebugUnsub?.();
        this.rinkDebugUnsub = undefined;
        this.trackEditorDispose?.();
        this.trackEditorDispose = undefined;
        this.levelAutoSaveDispose?.();
        this.levelAutoSaveDispose = undefined;
        this.tracksUnsub?.();
        this.tracksUnsub = undefined;
      });
    }

    addFullRinkBackdrop(this);
  }

  /** Strokes the active rink model (rounded-rect bounds + corner dots + goals) for the editor. */
  private redrawRinkModelDebug(): void {
    const g = this.rinkModelDebugGfx;
    if (!g) return;
    const m = getActiveRink();
    const { left, top, right, bottom } = m.bounds;
    g.clear();
    g.lineStyle(2, 0x46e0ff, 0.9);
    g.strokeRoundedRect(left, top, right - left, bottom - top, m.cornerRadius);
    g.fillStyle(0xff5ca8, 0.9);
    for (const c of getActiveCornerSpecs()) g.fillCircle(c.cx, c.cy, 3);

    // Goals: yellow posts + mouth line, so the nets visibly track the end walls.
    const drawGoal = (goal: GoalGeometry): void => {
      g.lineStyle(2, 0xffd23f, 0.95);
      for (const post of [goal.leftPost, goal.rightPost]) {
        g.strokeRect(post.cx - post.w / 2, post.cy - post.h / 2, post.w, post.h);
      }
      const half = goal.mouthZone.w / 2;
      g.lineBetween(goal.mouthZone.cx - half, goal.mouthZone.cy, goal.mouthZone.cx + half, goal.mouthZone.cy);
    };
    drawGoal(getOppositionGoalGeometry(m));
    drawGoal(getPlayerGoalGeometry(m));
  }

  /**
   * Phase 1: P1 shot from carry — first AABB overlap with an opposition skater eliminates them;
   * first overlap with boards, goals, track teammates, or P1 clears the await flag only.
   * Runs at update start (after prior physics step) so it follows the doc ordering rule.
   */
  private resolvePhase1P1ShotFirstContact(): void {
    if (!this.phase1P1ShotAwaitingFirstContact || this.puckCarried) return;

    const puckRect = this.puck.getBounds();

    let overlapsOpp = false;
    let oppHit: Phaser.Physics.Arcade.Sprite | null = null;
    for (const spr of this.oppChildren()) {
      if (isOppEliminated(spr)) continue;
      const ob = spr.body as Phaser.Physics.Arcade.Body;
      if (!ob.enable) continue;
      if (Phaser.Geom.Intersects.RectangleToRectangle(puckRect, spr.getBounds())) {
        overlapsOpp = true;
        oppHit = spr;
        break;
      }
    }

    let overlapsNonOpp = false;
    if (!overlapsOpp) {
      const tmpRect = new Phaser.Geom.Rectangle();
      for (const c of this.rinkHandles.boardStatics.getChildren()) {
        const go = c as Phaser.GameObjects.GameObject;
        const b = go.body as Phaser.Physics.Arcade.StaticBody | Phaser.Physics.Arcade.Body | undefined;
        if (!go.active || !b) continue;
        b.getBounds(tmpRect);
        if (Phaser.Geom.Intersects.RectangleToRectangle(puckRect, tmpRect)) {
          overlapsNonOpp = true;
          break;
        }
      }
      if (!overlapsNonOpp) {
        for (const c of this.rinkHandles.goalStatics.getChildren()) {
          const go = c as Phaser.GameObjects.GameObject;
          const b = go.body as Phaser.Physics.Arcade.StaticBody | Phaser.Physics.Arcade.Body | undefined;
          if (!go.active || !b) continue;
          b.getBounds(tmpRect);
          if (Phaser.Geom.Intersects.RectangleToRectangle(puckRect, tmpRect)) {
            overlapsNonOpp = true;
            break;
          }
        }
      }
      if (!overlapsNonOpp) {
        for (const tm of this.phase1Tracks.teammates) {
          if (Phaser.Geom.Intersects.RectangleToRectangle(puckRect, tm.sprite.getBounds())) {
            overlapsNonOpp = true;
            break;
          }
        }
      }
      if (!overlapsNonOpp) {
        overlapsNonOpp = Phaser.Geom.Intersects.RectangleToRectangle(puckRect, this.player.getBounds());
      }
    }

    const res = resolveP1ShotFirstContactPure(overlapsOpp, overlapsNonOpp);
    if (res === 'none') return;

    if (res === 'eliminate_opp' && oppHit) {
      this.phase1P1ShotAwaitingFirstContact = false;
      this.eliminateSpinningOpponent(oppHit, true);
    } else if (res === 'clear_awaiting') {
      this.phase1P1ShotAwaitingFirstContact = false;
    }
  }

  private tryPickupPuck(): void {
    if (this.puckCarried) return;
    const interception =
      this.oppSharedState.possession === PossessionState.OPP_CARRY &&
      this.oppSharedState.carrierIndex >= 0 &&
      this.oppChildren()[this.oppSharedState.carrierIndex]!.getData(DATA_OPP_ELIMINATED) !== true;
    this.puckCarried = true;
    this.phase1P1ShotAwaitingFirstContact = false;
    this.shootCharge01 = 0;
    const mv = inputState.p1.moveVector;
    const eps = PUCK_CARRY_FACING_EPSILON;
    if (mv.lengthSq() > eps * eps) {
      this.puckCarryFacing.copy(mv).normalize();
    } else {
      this.puckCarryFacing.set(1, 0);
    }
    if (interception) {
      applyPhase1ScoreEvent(this.phase1Score, SCORE_INTERCEPTION, 'none');
    }
  }

  update(_time: number, delta: number): void {
    this.resolvePhase1P1ShotFirstContact();

    if (!this.p1OverlapsGoalPostOrCrossbar()) {
      this.p1GoalStunArmed = true;
    }

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const v = inputState.p1.moveVector;
    const p1StunUntil = this.player.getData(DATA_P1_STUN_UNTIL) as number | undefined;
    const p1Stunned = typeof p1StunUntil === 'number' && this.time.now < p1StunUntil;
    if (!p1Stunned) {
      body.setAcceleration(v.x * THRUST, v.y * THRUST);
    } else {
      body.setAcceleration(0, 0);
    }

    const puckBody = this.puck.body as Phaser.Physics.Arcade.Body;
    const shootHeld = inputState.p1.shootKeyHeld;
    const dt = delta / 1000;

    // Analytic corner confinement (replaces the corner peg statics) — correct any overshoot
    // from the previous physics step before AI/feel logic reads positions this frame.
    this.confineToCorners(body, PLAYER_BOUNCE);
    if (!this.puckCarried) this.confineToCorners(puckBody, PUCK_BOUNCE);

    if (this.puckCarried) {
      this.updateCarryFacing();
    }

    const p1Angle = computeP1StickMovementAngleRad(
      body.velocity.x,
      body.velocity.y,
      v.x,
      v.y,
      this.puckCarryFacing.x,
      this.puckCarryFacing.y,
    );
    syncStickRectangle(this.p1StickRect, body.center.x, body.center.y, p1Angle, PLAYER1_BODY_RADIUS);
    const p1Seg = getStickSegment(body.center.x, body.center.y, p1Angle, PLAYER1_BODY_RADIUS);
    this.p1StickDebugGfx.clear();
    drawStickDebugLine(this.p1StickDebugGfx, p1Seg, STICK_DEBUG_LINE_COLOR, STICK_DEBUG_LINE_WIDTH);

    updateTrackAi(this.phase1Tracks.teammates, puckBody.center.x, puckBody.center.y);

    if (this.puckCarried) {
      if (shootHeld) {
        this.shootCharge01 = Math.min(1, this.shootCharge01 + PUCK_CHARGE_PER_SECOND * dt);
      }
      const cx = body.center.x + Math.cos(p1Angle) * PUCK_CARRY_OFFSET_PX;
      const cy = body.center.y + Math.sin(p1Angle) * PUCK_CARRY_OFFSET_PX;
      this.puck.setPosition(cx, cy);
      puckBody.setVelocity(0, 0);

      if (this.prevShootKeyHeld && !shootHeld) {
        const shotSpeed = shotSpeedFromCharge01(this.shootCharge01);
        const shot = computePuckShotVelocity({
          playerVx: body.velocity.x,
          playerVy: body.velocity.y,
          playerCx: body.center.x,
          playerCy: body.center.y,
          goalX: CENTRE_X,
          goalY: OPP_GOAL_MOUTH_Y,
          duringBreakaway: false,
          shotSpeedPx: shotSpeed,
          moveInputX: inputState.p1.moveVector.x,
          moveInputY: inputState.p1.moveVector.y,
          shootFaceX: this.puckCarryFacing.x,
          shootFaceY: this.puckCarryFacing.y,
        });
        if (shot) {
          puckBody.setVelocity(shot.vx, shot.vy);
          this.phase1P1ShotAwaitingFirstContact = true;
        }
        this.puckCarried = false;
        this.shootCharge01 = 0;
      }
    }

    this.prevShootKeyHeld = shootHeld;

    const keyboardFlip = Phaser.Input.Keyboard.JustDown(this.flipperKey);
    const touchFlip = inputState.p1.flipperPressed && !this.prevFlipperInput;
    this.prevFlipperInput = inputState.p1.flipperPressed;
    const flipperEdge = keyboardFlip || touchFlip;
    tryP1Flipper(this, this.phase1Tracks.teammates, puckBody, this.puckCarried, flipperEdge);

    updatePhase1OppositionUmbrella(
      this.phase1Opposition,
      this.oppSharedState,
      body.center.x,
      body.center.y,
      puckBody.center.x,
      puckBody.center.y,
      puckBody,
      this.puck,
      this.phase1Tracks.teammates.map((tm) => ({
        x: (tm.sprite.body as Phaser.Physics.Arcade.Body).center.x,
        y: (tm.sprite.body as Phaser.Physics.Arcade.Body).center.y,
      })),
      this.puckCarried,
      this.time.now,
    );

    // Opposition skaters also confined to the corner arcs (pegs no longer exist). A spinning
    // skater that hits the arc still triggers the existing board-hit/ricochet handler.
    for (const opp of this.oppChildren()) {
      const oppBody = opp.body as Phaser.Physics.Arcade.Body;
      this.confineToCorners(
        oppBody,
        OPP_BOUNCE,
        isOppSpinning(opp) ? () => this.handleSpinningBoardHit(opp) : undefined,
      );
    }

    this.updateSpinningEliminations();
    this.updatePhase1WaveClearBonus();

    this.updateCameraFollow(delta);
    this.updatePlayerOffscreenPointer();

    if (import.meta.env.DEV) {
      updateDevGameStatusPanel(
        makeDevGameStatusSnapshot(
          body.velocity.x,
          body.velocity.y,
          body.center.x,
          body.center.y,
          p1Angle,
          puckBody.velocity.x,
          puckBody.velocity.y,
          puckBody.center.x,
          puckBody.center.y,
          this.phase1Score.totalScore,
          this.phase1Score.multiplier,
        ),
      );
    }
  }

  /** Vertical follow toward puck; clamp so the zoomed view stays inside the world. */
  private updateCameraFollow(delta: number): void {
    const cam = this.cameras.main;
    const targetY = this.puck.y;
    const k = 1 - Math.exp(-(CAMERA_FOLLOW_SMOOTH * delta) / 1000);
    this.camSmoothY = Phaser.Math.Linear(this.camSmoothY, targetY, k);
    const halfH = cam.displayHeight / 2;
    this.camSmoothY = Phaser.Math.Clamp(this.camSmoothY, halfH, CANVAS_HEIGHT - halfH);
    cam.centerOn(CENTRE_X, this.camSmoothY);
  }

  /**
   * When the player is outside the camera’s world view, draw a small blue triangle on the
   * inner side of the view edge, pointing toward the player (world-space; scrolls with camera).
   */
  private updatePlayerOffscreenPointer(): void {
    const cam = this.cameras.main;
    const pBody = this.player.body as Phaser.Physics.Arcade.Body;
    const px = pBody.center.x;
    const py = pBody.center.y;

    const wvLeft = cam.midPoint.x - cam.displayWidth / 2;
    const wvTop = cam.midPoint.y - cam.displayHeight / 2;
    const wvRight = wvLeft + cam.displayWidth;
    const wvBottom = wvTop + cam.displayHeight;

    const pad = PLAYER_OFFSCREEN_POINTER_MARGIN_PX;
    const inside =
      px >= wvLeft + pad &&
      px <= wvRight - pad &&
      py >= wvTop + pad &&
      py <= wvBottom - pad;

    const g = this.playerOffscreenPointer;
    if (inside) {
      g.clear();
      return;
    }

    const cx = cam.midPoint.x;
    const cy = cam.midPoint.y;
    const dx = px - cx;
    const dy = py - cy;
    const len = Math.hypot(dx, dy);
    if (len < 1) {
      g.clear();
      return;
    }
    const ux = dx / len;
    const uy = dy / len;

    const tExit = GameScene.rayExitWorldView(cx, cy, ux, uy, wvLeft, wvTop, wvRight, wvBottom);
    if (!Number.isFinite(tExit) || tExit <= 0) {
      g.clear();
      return;
    }

    const ex = cx + ux * tExit;
    const ey = cy + uy * tExit;
    const tipDist = PLAYER_OFFSCREEN_POINTER_SIZE_PX;
    const baseHalf = tipDist * 0.55;
    const perpX = -uy;
    const perpY = ux;

    const tipX = ex - ux * tipDist;
    const tipY = ey - uy * tipDist;
    const b1x = ex + perpX * baseHalf;
    const b1y = ey + perpY * baseHalf;
    const b2x = ex - perpX * baseHalf;
    const b2y = ey - perpY * baseHalf;

    g.clear();
    g.fillStyle(PLAYER_OFFSCREEN_POINTER_COLOR, 1);
    g.fillTriangle(tipX, tipY, b1x, b1y, b2x, b2y);
  }

  /** Smallest t > 0 where (cx,cy) + t*(ux,uy) hits the axis-aligned rect boundary. */
  private static rayExitWorldView(
    cx: number,
    cy: number,
    ux: number,
    uy: number,
    left: number,
    top: number,
    right: number,
    bottom: number,
  ): number {
    let tMin = Infinity;
    if (ux !== 0) {
      const tR = (right - cx) / ux;
      if (tR > 0) tMin = Math.min(tMin, tR);
      const tL = (left - cx) / ux;
      if (tL > 0) tMin = Math.min(tMin, tL);
    }
    if (uy !== 0) {
      const tB = (bottom - cy) / uy;
      if (tB > 0) tMin = Math.min(tMin, tB);
      const tT = (top - cy) / uy;
      if (tT > 0) tMin = Math.min(tMin, tT);
    }
    return tMin;
  }

  private updateCarryFacing(): void {
    const mv = inputState.p1.moveVector;
    const eps = PUCK_CARRY_FACING_EPSILON;
    if (mv.lengthSq() > eps * eps) {
      this.puckCarryFacing.copy(mv).normalize();
    }
  }

  private oppChildren(): Phaser.Physics.Arcade.Sprite[] {
    return this.phase1Opposition.group.getChildren() as Phaser.Physics.Arcade.Sprite[];
  }

  /** Authoritative cap for `MAX_SPINNING_ENEMIES` — avoids desync vs a manual counter after eliminations. */
  private activeSpinningOppositionCount(): number {
    return countActiveSpinningOpponentsPure(
      this.oppChildren().map((s) => ({
        eliminated: isOppEliminated(s),
        spinning: isOppSpinning(s),
      })),
    );
  }

  /** Effective skate speed for checks (body or full stick intent when collider-damped). */
  private effectiveP1SkateSpeedPx(): number {
    const p1b = this.player.body as Phaser.Physics.Arcade.Body;
    const mv = inputState.p1.moveVector;
    return effectiveP1SkateSpeedPure(
      p1b.velocity.x,
      p1b.velocity.y,
      mv.x,
      mv.y,
      PLAYER_MAX_VELOCITY,
    );
  }

  private p1MeetsCheckThreshold(): boolean {
    const p1b = this.player.body as Phaser.Physics.Arcade.Body;
    const mv = inputState.p1.moveVector;
    return p1MeetsCheckThresholdPure(
      Math.hypot(p1b.velocity.x, p1b.velocity.y),
      p1b.acceleration.x,
      p1b.acceleration.y,
      mv.x,
      mv.y,
      {
        checkThreshold: CHECK_THRESHOLD,
        thrust: THRUST,
        intentAccelMin: CHECK_INTENT_ACCEL_MIN,
      },
    );
  }

  /**
   * Keep speed/intent gating **out** of Phaser’s overlap `processCallback`.
   * If that callback returns false, the collide callback never runs — and with physics/update
   * ordering, P1 `acceleration` can be stale while overlapping, so checks would silently never fire.
   */
  private shouldProcessP1CheckOpp(opp: Phaser.Physics.Arcade.Sprite): boolean {
    const freezeUntil = opp.getData(DATA_OPP_STUN_FREEZE_UNTIL) as number | undefined;
    return shouldRunP1CheckProcessPure(
      isOppEliminated(opp),
      isOppSpinning(opp),
      freezeUntil,
      this.time.now,
    );
  }

  private handleP1CheckOpp(opp: Phaser.Physics.Arcade.Sprite): void {
    if (!this.p1MeetsCheckThreshold()) return;

    const nextAt = opp.getData(DATA_OPP_NEXT_P1_CHECK_AT) as number | undefined;
    if (typeof nextAt === 'number' && this.time.now < nextAt) return;
    opp.setData(DATA_OPP_NEXT_P1_CHECK_AT, this.time.now + CHECK_PAIR_COOLDOWN_MS);

    const p1b = this.player.body as Phaser.Physics.Arcade.Body;
    const ob = opp.body as Phaser.Physics.Arcade.Body;
    const puckBody = this.puck.body as Phaser.Physics.Arcade.Body;
    const children = this.oppChildren();
    const idx = children.indexOf(opp);

    if (this.activeSpinningOppositionCount() >= MAX_SPINNING_ENEMIES) {
      opp.setData(DATA_OPP_STUN_FREEZE_UNTIL, this.time.now + CHECK_STUN_DURATION);
      return;
    }

    if (this.oppSharedState.possession === PossessionState.OPP_CARRY && this.oppSharedState.carrierIndex === idx) {
      applyLoosePuckSeparation(puckBody, ob.center.x, ob.center.y);
      this.oppSharedState.possession = PossessionState.LOOSE;
      this.oppSharedState.carrierIndex = -1;
      designateChaser(
        collectSkaterCentres(children),
        { x: puckBody.center.x, y: puckBody.center.y },
        this.oppSharedState,
        collectOppEligibility(children),
      );
    }

    markSpinning(opp, true);
    enterSpinPhysics(ob);
    const transferAlong = computeCheckTransferAlong(
      this.effectiveP1SkateSpeedPx(),
      CHECK_TRANSFER_SPEED_MIN,
      CHECK_P1_SPEED_TRANSFER_FRAC,
    );
    applyCheckImpulse(ob, p1b, transferAlong);
    applyPhase1ScoreEvent(this.phase1Score, SCORE_CHECK, 'plus1');
    this.juiceManager.explodeCheckHit(ob.center.x, ob.center.y);
  }

  private handleOppChainOverlap(a: Phaser.Physics.Arcade.Sprite, b: Phaser.Physics.Arcade.Sprite): void {
    if (isOppEliminated(a) || isOppEliminated(b)) return;
    const ia = this.oppChildren().indexOf(a);
    const ib = this.oppChildren().indexOf(b);
    if (ia < 0 || ib < 0) return;
    const key = ia < ib ? `${ia}_${ib}` : `${ib}_${ia}`;
    const until = this.chainPairCooldownMs.get(key) ?? 0;
    if (this.time.now < until) return;
    this.chainPairCooldownMs.set(key, this.time.now + CHAIN_CHECK_COOLDOWN_MS);

    const spinA = isOppSpinning(a);
    const spinB = isOppSpinning(b);
    if (!spinA && !spinB) return;

    const ab = a.body as Phaser.Physics.Arcade.Body;
    const bb = b.body as Phaser.Physics.Arcade.Body;
    const midX = (ab.center.x + bb.center.x) / 2;
    const midY = (ab.center.y + bb.center.y) / 2;

    const puckBody = this.puck.body as Phaser.Physics.Arcade.Body;
    if (spinA && !spinB) {
      applyPhase1ScoreEvent(this.phase1Score, SCORE_CHAIN_CHECK, 'times2');
      this.juiceManager.explodeRicochet(midX, midY, 10);
      this.tryStartSpinFromChain(b, a, puckBody);
    } else if (!spinA && spinB) {
      applyPhase1ScoreEvent(this.phase1Score, SCORE_CHAIN_CHECK, 'times2');
      this.juiceManager.explodeRicochet(midX, midY, 10);
      this.tryStartSpinFromChain(a, b, puckBody);
    } else {
      applyPhase1ScoreEvent(this.phase1Score, SCORE_CHAIN_CHECK, 'times2');
      this.juiceManager.explodeRicochet(midX, midY, 14);
    }
  }

  private tryStartSpinFromChain(
    victim: Phaser.Physics.Arcade.Sprite,
    from: Phaser.Physics.Arcade.Sprite,
    puckBody: Phaser.Physics.Arcade.Body,
  ): void {
    if (isOppSpinning(victim) || isOppEliminated(victim)) return;
    const children = this.oppChildren();
    const vidx = children.indexOf(victim);
    if (vidx < 0) return;

    if (this.activeSpinningOppositionCount() >= MAX_SPINNING_ENEMIES) {
      victim.setData(DATA_OPP_STUN_FREEZE_UNTIL, this.time.now + CHECK_STUN_DURATION);
      return;
    }

    victim.setData(DATA_OPP_STUN_FREEZE_UNTIL, 0);

    if (this.oppSharedState.possession === PossessionState.OPP_CARRY && this.oppSharedState.carrierIndex === vidx) {
      const vb = victim.body as Phaser.Physics.Arcade.Body;
      applyLoosePuckSeparation(puckBody, vb.center.x, vb.center.y);
      this.oppSharedState.possession = PossessionState.LOOSE;
      this.oppSharedState.carrierIndex = -1;
      designateChaser(
        collectSkaterCentres(children),
        { x: puckBody.center.x, y: puckBody.center.y },
        this.oppSharedState,
        collectOppEligibility(children),
      );
    }

    markSpinning(victim, true);
    victim.setData(DATA_OPP_CHAIN_ELIM, true);
    const vBody = victim.body as Phaser.Physics.Arcade.Body;
    const fBody = from.body as Phaser.Physics.Arcade.Body;
    enterSpinPhysics(vBody);
    applyChainImpulse(vBody, fBody);
    this.juiceManager.explodeCheckHit(vBody.center.x, vBody.center.y);
  }

  private shouldCountSpinningRicochet(opp: Phaser.Physics.Arcade.Sprite): boolean {
    return isOppSpinning(opp) && !isOppEliminated(opp);
  }

  /**
   * Ricochet (docs/phase1.md): spinning skater hits Player 1 or a track rod — not boards/goal
   * (those use `SCORE_OPP_HITS_BOARDS` / spinning goal scores). Shares ricochet cooldown.
   */
  private handleSpinningRicochetVersusRodOrP1(opp: Phaser.Physics.Arcade.Sprite): void {
    const last = opp.getData(DATA_OPP_LAST_RICOCHET_SCORE_MS) as number | undefined;
    if (typeof last === 'number' && this.time.now - last < SPIN_RICOCHET_SCORE_COOLDOWN_MS) return;
    opp.setData(DATA_OPP_LAST_RICOCHET_SCORE_MS, this.time.now);
    const b = opp.body as Phaser.Physics.Arcade.Body;
    applyPhase1ScoreEvent(this.phase1Score, SCORE_RICOCHET, 'plus1');
    this.juiceManager.explodeRicochet(b.center.x, b.center.y, 6);
  }

  private handleSpinningBoardHit(opp: Phaser.Physics.Arcade.Sprite): void {
    const last = opp.getData(DATA_OPP_LAST_RICOCHET_SCORE_MS) as number | undefined;
    if (typeof last === 'number' && this.time.now - last < SPIN_RICOCHET_SCORE_COOLDOWN_MS) return;
    opp.setData(DATA_OPP_LAST_RICOCHET_SCORE_MS, this.time.now);
    const b = opp.body as Phaser.Physics.Arcade.Body;
    applyPhase1ScoreEvent(this.phase1Score, SCORE_OPP_HITS_BOARDS, 'plus1');
    this.juiceManager.explodeRicochet(b.center.x, b.center.y, 6);
  }

  /**
   * Analytic corner confinement for one Arcade body (replaces the peg ring in the curved
   * regions). Reads the body's centre + velocity, reflects radially off the corner arc, and
   * writes the corrected centre/velocity back. `onHit` fires when a reflection occurs (used to
   * route spinning opponents into the existing board-hit/ricochet handler).
   */
  private confineToCorners(
    body: Phaser.Physics.Arcade.Body,
    restitution: number,
    onHit?: () => void,
  ): void {
    const r = reflectInCorners(
      body.center.x,
      body.center.y,
      body.velocity.x,
      body.velocity.y,
      body.halfWidth, // circle body: halfWidth === radius
      restitution,
      getActiveCornerSpecs(),
    );
    if (!r.hit) return;
    body.position.set(r.x - body.halfWidth, r.y - body.halfHeight);
    body.velocity.x = r.vx;
    body.velocity.y = r.vy;
    onHit?.();
  }

  private handleP1BoardCollision(): void {
    const b = this.player.body as Phaser.Physics.Arcade.Body;
    const cap = PLAYER_BOARD_COLLISION_SPEED_CAP;
    const sp = Math.hypot(b.velocity.x, b.velocity.y);
    if (sp > cap) {
      const s = cap / sp;
      b.setVelocity(b.velocity.x * s, b.velocity.y * s);
    }
  }

  private handleP1GoalFrameCollision(pieceGo: Phaser.GameObjects.GameObject): void {
    if (!(pieceGo instanceof Phaser.GameObjects.Sprite)) return;
    const d = goalPieceFromCollider(pieceGo);
    if (!d || d.kind === 'back_net') return;
    this.nudgeP1OffGoalPiece(pieceGo);
    const until = this.player.getData(DATA_P1_STUN_UNTIL) as number | undefined;
    if (typeof until === 'number' && until > this.time.now) return;
    if (!this.p1GoalStunArmed) return;
    this.p1GoalStunArmed = false;
    this.player.setData(DATA_P1_STUN_UNTIL, this.time.now + CHECK_STUN_DURATION);
    this.juiceManager.playP1GoalFrameClank(this);
  }

  private p1OverlapsGoalPostOrCrossbar(): boolean {
    const pr = this.player.getBounds();
    const tmp = this.p1GoalOverlapScratch;
    for (const c of this.rinkHandles.goalStatics.getChildren()) {
      const spr = c as Phaser.GameObjects.Sprite;
      const d = goalPieceFromCollider(spr);
      if (!d || d.kind === 'back_net') continue;
      const b = spr.body as Phaser.Physics.Arcade.StaticBody | undefined;
      if (!b?.enable) continue;
      b.getBounds(tmp);
      if (Phaser.Geom.Intersects.RectangleToRectangle(pr, tmp)) return true;
    }
    return false;
  }

  private nudgeP1OffGoalPiece(piece: Phaser.GameObjects.Sprite): void {
    const pb = this.player.body as Phaser.Physics.Arcade.Body;
    const sb = piece.body as Phaser.Physics.Arcade.StaticBody;
    let dx = pb.center.x - sb.center.x;
    let dy = pb.center.y - sb.center.y;
    let len = Math.hypot(dx, dy);
    if (len < 1e-3) {
      dx = 1;
      dy = 0;
      len = 1;
    }
    dx /= len;
    dy /= len;
    const eps = P1_GOAL_FRAME_CONTACT_SEPARATION_PX;
    this.player.setPosition(this.player.x + dx * eps, this.player.y + dy * eps);
    pb.updateFromGameObject();
  }

  private handlePuckGoalCollision(pieceGo: Phaser.GameObjects.GameObject): void {
    if (this.puckCarried) return;
    if (!(pieceGo instanceof Phaser.GameObjects.Sprite)) return;
    const d = goalPieceFromCollider(pieceGo);
    if (!d) return;
    const last = this.puckGoalScoreLastMs.get(pieceGo) ?? 0;
    if (this.time.now - last < PUCK_GOAL_SCORE_DEBOUNCE_MS) return;
    this.puckGoalScoreLastMs.set(pieceGo, this.time.now);

    if (d.kind === 'back_net') {
      applyPhase1ScoreEvent(this.phase1Score, SCORE_PUCK_HITS_BACK_NET, 'none');
      this.juiceManager.playPuckBackNet(this, pieceGo);
    } else {
      applyPhase1ScoreEvent(this.phase1Score, SCORE_PUCK_HITS_POST, 'none');
      this.juiceManager.playPuckPostClang(this, pieceGo, d);
    }
  }

  private handleSpinningGoalHit(opp: Phaser.Physics.Arcade.Sprite, piece: Phaser.GameObjects.GameObject): void {
    const surf = goalSurfaceFromCollider(piece);
    if (!surf) return;
    const last = opp.getData(DATA_OPP_LAST_RICOCHET_SCORE_MS) as number | undefined;
    if (typeof last === 'number' && this.time.now - last < SPIN_RICOCHET_SCORE_COOLDOWN_MS) return;
    opp.setData(DATA_OPP_LAST_RICOCHET_SCORE_MS, this.time.now);
    const b = opp.body as Phaser.Physics.Arcade.Body;
    if (surf === 'back_net') {
      applyPhase1ScoreEvent(this.phase1Score, SCORE_SPINNING_OPP_HITS_BACK_NET, 'times2');
    } else {
      applyPhase1ScoreEvent(this.phase1Score, SCORE_SPINNING_OPP_HITS_POST, 'times2');
    }
    this.juiceManager.explodeRicochet(b.center.x, b.center.y, 6);
  }

  private handlePuckVsSpinningOpp(opp: Phaser.Physics.Arcade.Sprite): void {
    const pb = this.puck.body as Phaser.Physics.Arcade.Body;
    const spdSq = pb.velocity.x * pb.velocity.x + pb.velocity.y * pb.velocity.y;
    if (spdSq < PUCK_KILL_SPINNING_SPEED_SQ) return;
    const last = opp.getData(DATA_OPP_LAST_PUCK_KILL_MS) as number | undefined;
    if (typeof last === 'number' && this.time.now - last < 250) return;
    opp.setData(DATA_OPP_LAST_PUCK_KILL_MS, this.time.now);
    applyPhase1ScoreEvent(this.phase1Score, SCORE_SHOOT_SPINNING_OPP, 'plus1');
    this.eliminateSpinningOpponent(opp, false);
  }

  private endSpinningOpponent(opp: Phaser.Physics.Arcade.Sprite, restorePhysics: boolean): void {
    if (!isOppSpinning(opp)) return;
    markSpinning(opp, false);
    if (restorePhysics) {
      const body = opp.body as Phaser.Physics.Arcade.Body;
      if (body.enable) restoreNormalOppPhysics(body);
    }
  }

  private eliminateSpinningOpponent(opp: Phaser.Physics.Arcade.Sprite, applyEliminationScore: boolean): void {
    if (isOppEliminated(opp)) return;
    const children = this.oppChildren();
    const idx = children.indexOf(opp);
    if (idx < 0) return;

    const chainElimination = opp.getData(DATA_OPP_CHAIN_ELIM) === true;

    if (isOppSpinning(opp)) {
      this.endSpinningOpponent(opp, false);
    }

    if (applyEliminationScore) {
      if (chainElimination) {
        applyPhase1ScoreEvent(this.phase1Score, SCORE_OPP_ELIMINATION_CHAIN, 'plus2');
      } else {
        applyPhase1ScoreEvent(this.phase1Score, SCORE_OPP_ELIMINATION, 'none');
      }
    }

    const cx = (opp.body as Phaser.Physics.Arcade.Body).center.x;
    const cy = (opp.body as Phaser.Physics.Arcade.Body).center.y;
    eliminateOpponentSprite(opp, opp.body as Phaser.Physics.Arcade.Body);

    if (this.oppSharedState.chaserIndex === idx) {
      designateChaser(
        collectSkaterCentres(children),
        { x: this.puck.body.center.x, y: this.puck.body.center.y },
        this.oppSharedState,
        collectOppEligibility(children),
      );
    }
    if (this.oppSharedState.carrierIndex === idx) {
      this.oppSharedState.possession = PossessionState.LOOSE;
      this.oppSharedState.carrierIndex = -1;
      designateChaser(
        collectSkaterCentres(children),
        { x: this.puck.body.center.x, y: this.puck.body.center.y },
        this.oppSharedState,
        collectOppEligibility(children),
      );
    }

    this.juiceManager.explodeRicochet(cx, cy, 5);
  }

  private updateSpinningEliminations(): void {
    for (const spr of this.oppChildren()) {
      if (!isOppSpinning(spr) || isOppEliminated(spr)) continue;
      const cy = (spr.body as Phaser.Physics.Arcade.Body).center.y;
      if (isPastEliminationBlueLine(cy)) {
        this.eliminateSpinningOpponent(spr, true);
      }
    }
  }

  /**
   * Wave clear bonus: first frame where all outfielders are eliminated without a concession this wave
   * (`phase1LifeLostThisWave` — wire when `LIFE_LOST` / opposition goal exists).
   */
  private updatePhase1WaveClearBonus(): void {
    const ch = this.oppChildren();
    if (ch.length === 0) return;
    const allElim = ch.every(isOppEliminated);
    const risingEdge = allElim && !this.phase1PrevAllOpponentsEliminated;
    this.phase1PrevAllOpponentsEliminated = allElim;
    if (!risingEdge) return;
    if (this.phase1LifeLostThisWave) return;
    applyPhase1ScoreEvent(this.phase1Score, SCORE_WAVE_CLEAR_BONUS_P1, 'none');
  }
}
