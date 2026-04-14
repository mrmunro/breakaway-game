import * as Phaser from 'phaser';
import { Client, Room } from 'colyseus.js';
import { SERVER_URL } from '../config';
import { computePuckShotVelocity, shotSpeedFromCharge01 } from '../game/shootPuck';
import {
  CENTRE_X,
  DEPTH_HOCKEY_STICK,
  GOAL_MOUTH_WIDTH,
  PLAYER1_BODY_RADIUS,
  PLAYER_DRAG,
  PLAYER_MAX_VELOCITY,
  PLAYER_BOUNCE,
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
  TITLE_P1_SPAWN_X,
  TITLE_P1_SPAWN_Y,
  TITLE_START_NET_X,
  TITLE_START_NET_Y,
  TITLE_PUCK_SPAWN_Y,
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

export class TitleScene extends Phaser.Scene {
  private colyseusRoom: Room | null = null;
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private puck!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private startNetZone!: Phaser.GameObjects.Rectangle;
  private roomCodeText!: Phaser.GameObjects.BitmapText;
  private p2StatusText!: Phaser.GameObjects.BitmapText;
  private startTriggered = false;

  private puckCarried = false;
  private readonly puckCarryFacing = new Phaser.Math.Vector2(1, 0);
  private shootCharge01 = 0;
  private prevShootKeyHeld = false;
  private p1StickRect!: Phaser.GameObjects.Rectangle;
  private p1StickDebugGfx!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'TitleScene' });
  }

  create(): void {
    this.startTriggered = false;
    this.puckCarried = false;
    this.shootCharge01 = 0;
    this.prevShootKeyHeld = false;
    setNameInputVisible(true);
    this.cameras.main.setBackgroundColor(0x1a1a2e);

    this.roomCodeText = this.add
      .bitmapText(CENTRE_X, 80, 'arcade', 'ROOM: …', 20)
      .setOrigin(0.5)
      .setTint(0xffffff);

    this.p2StatusText = this.add
      .bitmapText(CENTRE_X, 120, 'arcade', 'Waiting for Player 2…', 14)
      .setOrigin(0.5)
      .setTint(0xaaaaaa);

    this.player = this.physics.add.sprite(TITLE_P1_SPAWN_X, TITLE_P1_SPAWN_Y, 'player1');
    this.player.setCollideWorldBounds(true);
    const pBody = this.player.body as Phaser.Physics.Arcade.Body;
    pBody.setDrag(PLAYER_DRAG);
    pBody.setMaxVelocity(PLAYER_MAX_VELOCITY);
    pBody.setBounce(PLAYER_BOUNCE, PLAYER_BOUNCE);
    pBody.setCircle(PLAYER1_BODY_RADIUS);

    this.p1StickRect = this.add.rectangle(
      TITLE_P1_SPAWN_X,
      TITLE_P1_SPAWN_Y,
      STICK_LENGTH_PX,
      STICK_WIDTH_PX,
      0x0088cc,
      STICK_VISUAL_FILL_ALPHA,
    );
    this.p1StickRect.setStrokeStyle(1, 0x003366, 0.7);
    this.p1StickRect.setDepth(DEPTH_HOCKEY_STICK);
    this.p1StickDebugGfx = this.add.graphics().setDepth(DEPTH_HOCKEY_STICK + 1);

    this.puck = this.physics.add.sprite(TITLE_START_NET_X, TITLE_PUCK_SPAWN_Y, 'puck');
    const pkBody = this.puck.body as Phaser.Physics.Arcade.Body;
    pkBody.setCollideWorldBounds(true);
    pkBody.setBounce(PUCK_BOUNCE, PUCK_BOUNCE);
    pkBody.setDrag(PUCK_DRAG);
    pkBody.setMaxVelocity(PUCK_MAX_VELOCITY);
    pkBody.setCircle(PUCK_BODY_DIAMETER / 2);

    const netH = 24;
    this.add.rectangle(TITLE_START_NET_X, TITLE_START_NET_Y, GOAL_MOUTH_WIDTH, netH, 0xffffff, 0.9);
    this.startNetZone = this.add.rectangle(TITLE_START_NET_X, TITLE_START_NET_Y, GOAL_MOUTH_WIDTH, netH, 0xffffff, 0);
    this.physics.add.existing(this.startNetZone, true);

    this.physics.add.overlap(this.player, this.puck, () => this.tryPickupPuck(), undefined, this);

    registerP1Keyboard(this);
    attachScaleDebugOverlay(this);

    this.physics.add.overlap(
      this.puck,
      this.startNetZone,
      () => {
        if (this.startTriggered) return;
        this.startTriggered = true;
        console.log('startGame() triggered');
        this.scene.start('GameScene', { colyseusRoom: this.colyseusRoom });
      },
      undefined,
      this,
    );

    void this.connectColyseus();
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

  private async connectColyseus(): Promise<void> {
    const client = new Client(SERVER_URL);
    try {
      this.colyseusRoom = await client.joinOrCreate('breakaway');
    } catch (e) {
      console.error('Colyseus join failed — is the server running?', e);
      this.roomCodeText.setText('ROOM: offline');
      return;
    }

    const refreshRoomUi = (): void => {
      const code = this.colyseusRoom?.state?.roomCode ?? '';
      this.roomCodeText.setText(`ROOM: ${code || '----'}`);
      const p2 = this.colyseusRoom?.state?.p2Present;
      const name = this.colyseusRoom?.state?.p2Name ?? '';
      if (p2 && name) {
        this.p2StatusText.setText(`${name}  Ready`);
        this.p2StatusText.setTint(0x88ff88);
      } else {
        this.p2StatusText.setText('Waiting for Player 2…');
        this.p2StatusText.setTint(0xaaaaaa);
      }
    };

    refreshRoomUi();
    this.colyseusRoom.onStateChange(() => {
      refreshRoomUi();
    });

    this.colyseusRoom.onMessage('p2Joined', (msg: { name?: string }) => {
      const n = msg?.name ?? '';
      this.p2StatusText.setText(n ? `${n}  Ready` : 'Player 2 joined');
      this.p2StatusText.setTint(0x88ff88);
    });

    this.colyseusRoom.onMessage('p2Left', () => {
      this.p2StatusText.setText('Waiting for Player 2…');
      this.p2StatusText.setTint(0xaaaaaa);
    });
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
          goalX: TITLE_START_NET_X,
          goalY: TITLE_START_NET_Y,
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
  }

  private updateCarryFacing(): void {
    const mv = inputState.p1.moveVector;
    const eps = PUCK_CARRY_FACING_EPSILON;
    if (mv.lengthSq() > eps * eps) {
      this.puckCarryFacing.copy(mv).normalize();
    }
  }
}
