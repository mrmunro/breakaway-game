import * as Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { TitleScene } from './scenes/TitleScene';
import { GameScene } from './scenes/GameScene';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './constants';
import { initDevGameStatusPanel } from './utils/devGameStatusPanel';

void new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-container',
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: true,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    expandParent: true,
  },
  scene: [BootScene, PreloadScene, TitleScene, GameScene],
});

initDevGameStatusPanel();
