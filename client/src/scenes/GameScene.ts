import * as Phaser from 'phaser';
import type { Room } from 'colyseus.js';
import { createRink, type RinkHandles } from '../game/createRink';
import { computePuckShotVelocity, shotSpeedFromCharge01 } from '../game/shootPuck';
import {
  CAMERA_FOLLOW_SMOOTH,
  CAMERA_ZOOM,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CENTRE_X,
  OPP_GOAL_MOUTH_Y,
  PHASE_1_P1_SPAWN_X,
  PHASE_1_P1_SPAWN_Y,
  PLAYER_BOUNCE,
  PLAYER_DRAG,
  PLAYER_MAX_VELOCITY,
  PLAYER1_BODY_SIZE,
  PUCK_BOUNCE,
  PUCK_CARRY_FACING_EPSILON,
  PUCK_CARRY_OFFSET_PX,
  PUCK_CHARGE_PER_SECOND,
  PUCK_DRAG,
  PUCK_MAX_VELOCITY,
  PUCK_BODY_DIAMETER,
  THRUST,
} from '../constants';
import { inputState } from '../inputState';
import { registerP1Keyboard } from '../input/p1Keyboard';
import { setNameInputVisible } from '../dom/nameInput';
import { attachScaleDebugOverlay } from '../utils/scaleDebugOverlay';

/** Local Arcade puck — multiplayer will use Colyseus server authority (docs/ARCHITECTURE.md). */
export class GameScene extends Phaser.Scene {
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private puck!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  /** Kept for future puck overlap / scoring on goal mouths. */
  private rinkHandles!: RinkHandles;
  colyseusRoom: Room | null = null;

  private puckCarried = false;
  private readonly puckCarryFacing = new Phaser.Math.Vector2(0, -1);
  private shootCharge01 = 0;
  private prevShootKeyHeld = false;
  /** Invisible anchor for main camera follow (midpoint of player + puck). */
  private camFollowTarget!: Phaser.GameObjects.Rectangle;

  constructor() {
    super({ key: 'GameScene' });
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
    pBody.setSize(PLAYER1_BODY_SIZE, PLAYER1_BODY_SIZE);

    const puckY = PHASE_1_P1_SPAWN_Y - 20;
    this.puck = this.physics.add.sprite(PHASE_1_P1_SPAWN_X, puckY, 'puck');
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

    const puckSpawnY = PHASE_1_P1_SPAWN_Y - 20;
    this.camFollowTarget = this.add.rectangle(
      PHASE_1_P1_SPAWN_X,
      (PHASE_1_P1_SPAWN_Y + puckSpawnY) / 2,
      1,
      1,
      0x000000,
      0,
    );
    this.camFollowTarget.setVisible(false);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    cam.setZoom(CAMERA_ZOOM);
    cam.roundPixels = true;
    cam.startFollow(this.camFollowTarget, true, 0, 0);

    registerP1Keyboard(this);
    attachScaleDebugOverlay(this);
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
      this.puckCarryFacing.set(0, -1);
    }
  }

  update(_time: number, delta: number): void {
    this.updateCameraFollow(delta);

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const v = inputState.p1.moveVector;
    body.setAcceleration(v.x * THRUST, v.y * THRUST);

    const puckBody = this.puck.body as Phaser.Physics.Arcade.Body;
    const shootHeld = inputState.p1.shootKeyHeld;
    const dt = delta / 1000;

    if (this.puckCarried) {
      this.updateCarryFacing();
      if (shootHeld) {
        this.shootCharge01 = Math.min(1, this.shootCharge01 + PUCK_CHARGE_PER_SECOND * dt);
      }
      const cx = body.center.x + this.puckCarryFacing.x * PUCK_CARRY_OFFSET_PX;
      const cy = body.center.y + this.puckCarryFacing.y * PUCK_CARRY_OFFSET_PX;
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
        });
        if (shot) {
          puckBody.setVelocity(shot.vx, shot.vy);
        }
        this.puckCarried = false;
        this.shootCharge01 = 0;
      }
    }

    this.prevShootKeyHeld = shootHeld;
  }

  /** Smooth follow toward puck/player midpoint; world stays 480×854, camera scrolls (C1). */
  private updateCameraFollow(delta: number): void {
    const targetX = (this.player.x + this.puck.x) / 2;
    const targetY = (this.player.y + this.puck.y) / 2;
    const k = 1 - Math.exp(-(CAMERA_FOLLOW_SMOOTH * delta) / 1000);
    this.camFollowTarget.setPosition(
      Phaser.Math.Linear(this.camFollowTarget.x, targetX, k),
      Phaser.Math.Linear(this.camFollowTarget.y, targetY, k),
    );
  }

  private updateCarryFacing(): void {
    const mv = inputState.p1.moveVector;
    const eps = PUCK_CARRY_FACING_EPSILON;
    if (mv.lengthSq() > eps * eps) {
      this.puckCarryFacing.copy(mv).normalize();
    }
  }
}
