import * as Phaser from 'phaser';
import { makeRect } from '../utils/placeholders';
import { registerArcadeBitmapFont } from '../utils/registerArcadeBitmapFont';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload(): void {
    // Silent — no progress UI (competition rule).
  }

  create(): void {
    makeRect(this, 'player1', 28, 28, 0x00aaff);
    makeRect(this, 'teammate', 24, 24, 0x00ff88);
    makeRect(this, 'opposition', 24, 24, 0xff4444);
    makeRect(this, 'netminder', 28, 28, 0xff8800);
    makeRect(this, 'puck', 14, 14, 0xffffff);
    makeRect(this, 'goal_post', 8, 30, 0xffffee);
    makeRect(this, 'goal_crossbar', 116, 8, 0xffffee);
    makeRect(this, 'goal_back_net', 100, 4, 0xdddddd);
    makeRect(this, 'corner_peg', 16, 16, 0xffffff);

    registerArcadeBitmapFont(this);

    this.scene.start('TitleScene');
  }
}
