import * as Phaser from 'phaser';

/** Solid-colour placeholder texture (see docs/ARCHITECTURE.md). */
export function makeRect(scene: Phaser.Scene, key: string, w: number, h: number, color: number): void {
  const g = scene.add.graphics();
  g.fillStyle(color, 1);
  g.fillRect(0, 0, w, h);
  g.generateTexture(key, w, h);
  g.destroy();
}
