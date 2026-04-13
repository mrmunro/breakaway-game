import * as Phaser from 'phaser';
import {
  GOAL_BACK_NET_HEIGHT,
  GOAL_CROSSBAR_HEIGHT,
  GOAL_DEPTH,
  GOAL_MOUTH_WIDTH,
  GOAL_POST_WIDTH,
  PLAYER1_SPRITE_SIZE,
} from '../constants';
import { CROSSBAR_SPAN } from '../game/rinkGeometry';
import { FULL_RINK_TEXTURE_KEY, fullRinkBgUrl } from '../game/rinkBackgroundAsset';
import { makeRect } from '../utils/placeholders';
import { registerArcadeBitmapFont } from '../utils/registerArcadeBitmapFont';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload(): void {
    // Silent — no progress UI (competition rule).
    this.load.image(FULL_RINK_TEXTURE_KEY, fullRinkBgUrl);
  }

  create(): void {
    makeRect(this, 'player1', PLAYER1_SPRITE_SIZE, PLAYER1_SPRITE_SIZE, 0x00aaff);
    makeRect(this, 'teammate', 24, 24, 0x00ff88);
    makeRect(this, 'opposition', 24, 24, 0xff4444);
    makeRect(this, 'netminder', 28, 28, 0xff8800);
    makeRect(this, 'puck', 14, 14, 0xffffff);
    makeRect(this, 'goal_post', GOAL_POST_WIDTH, GOAL_DEPTH, 0xffffee);
    makeRect(this, 'goal_crossbar', CROSSBAR_SPAN, GOAL_CROSSBAR_HEIGHT, 0xffffee);
    makeRect(this, 'goal_back_net', GOAL_MOUTH_WIDTH, GOAL_BACK_NET_HEIGHT, 0xdddddd);
    makeRect(this, 'corner_peg', 16, 16, 0xffffff);

    registerArcadeBitmapFont(this);

    this.scene.start('TitleScene');
  }
}
