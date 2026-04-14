import * as Phaser from 'phaser';
import type { Room } from 'colyseus.js';
import { addFullRinkBackdrop, createRink, type RinkHandles } from '../game/createRink';
import { FULL_RINK_TEXTURE_KEY, fullRinkBgUrl } from '../game/rinkBackgroundAsset';
import { computePuckShotVelocity, shotSpeedFromCharge01 } from '../game/shootPuck';
import {
  createPhase1OppositionUmbrella,
  updatePhase1OppositionUmbrella,
  type Phase1OppositionUmbrellaHandles,
} from '../game/phase1OppositionUmbrella';
import { collectSkaterCentres, designateChaser } from '../game/phase1OppositionSteering';
import {
  PossessionState,
  createOppositionSharedState,
  type OppositionSharedState,
} from '../game/phase1OppositionTypes';
import {
  createPhase1TrackPaths,
  createPhase1TrackTeammates,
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
  private p1StickRect!: Phaser.GameObjects.Rectangle;
  private p1StickDebugGfx!: Phaser.GameObjects.Graphics;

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
    this.rinkHandles = createRink(this);

    this.player = this.physics.add.sprite(PHASE_1_P1_SPAWN_X, PHASE_1_P1_SPAWN_Y, 'player1');
    // Rounded rink uses straight boards + corner pegs — not the rectangular physics world edge.
    this.player.setCollideWorldBounds(false);
    const pBody = this.player.body as Phaser.Physics.Arcade.Body;
    pBody.setDrag(PLAYER_DRAG);
    pBody.setMaxVelocity(PLAYER_MAX_VELOCITY);
    pBody.setBounce(PLAYER_BOUNCE, PLAYER_BOUNCE);
    pBody.setCircle(PLAYER1_BODY_RADIUS);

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

    this.physics.add.collider(this.player, this.rinkHandles.boardStatics);
    this.physics.add.collider(this.player, this.rinkHandles.goalStatics);

    this.physics.add.collider(this.puck, this.rinkHandles.boardStatics);
    this.physics.add.collider(this.puck, this.rinkHandles.goalStatics);

    this.physics.add.overlap(this.player, this.puck, () => this.tryPickupPuck(), undefined, this);

    this.phase1Tracks = createPhase1TrackTeammates(this, createPhase1TrackPaths());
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
    designateChaser(
      collectSkaterCentres(this.phase1Opposition.group.getChildren() as Phaser.Physics.Arcade.Sprite[]),
      { x: pkBody.center.x, y: pkBody.center.y },
      this.oppSharedState,
    );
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
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => clearDevGameStatusPanel());
    }

    addFullRinkBackdrop(this);
  }

  private tryPickupPuck(): void {
    if (this.puckCarried) return;
    this.puckCarried = true;
    this.shootCharge01 = 0;
    const mv = inputState.p1.moveVector;
    const eps = PUCK_CARRY_FACING_EPSILON;
    if (mv.lengthSq() > eps * eps) {
      this.puckCarryFacing.copy(mv).normalize();
    } else {
      this.puckCarryFacing.set(1, 0);
    }
  }

  update(_time: number, delta: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const v = inputState.p1.moveVector;
    body.setAcceleration(v.x * THRUST, v.y * THRUST);

    const puckBody = this.puck.body as Phaser.Physics.Arcade.Body;
    const shootHeld = inputState.p1.shootKeyHeld;
    const dt = delta / 1000;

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
    );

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
}
