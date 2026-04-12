import * as Phaser from 'phaser';
import { DEBUG_SCALE_OVERLAY } from '../constants';

/**
 * Temporary on-screen metrics for verifying FIT scaling (ARCHITECTURE.md / rink.md).
 * Toggle via DEBUG_SCALE_OVERLAY in constants.ts.
 */
export function attachScaleDebugOverlay(scene: Phaser.Scene): void {
  if (!DEBUG_SCALE_OVERLAY) return;

  const txt = scene.add
    .bitmapText(6, 6, 'arcade', '', 11)
    .setOrigin(0, 0)
    .setTint(0xffff88)
    .setDepth(10001)
    .setScrollFactor(0);

  const refresh = (): void => {
    const s = scene.scale;
    const canvas = s.canvas;
    const gs = s.gameSize;
    const ds = s.displaySize;
    const ps = s.parentSize;
    const cw = canvas?.width ?? 0;
    const ch = canvas?.height ?? 0;
    const ccw = canvas?.clientWidth ?? 0;
    const cch = canvas?.clientHeight ?? 0;
    txt.setText(
      [
        `gameSize: ${Math.round(gs.width)}x${Math.round(gs.height)}`,
        `display: ${Math.round(ds.width)}x${Math.round(ds.height)}`,
        `parent: ${Math.round(ps.width)}x${Math.round(ps.height)}`,
        `canvas buf: ${cw}x${ch}`,
        `canvas CSS: ${ccw}x${cch}`,
        `window: ${window.innerWidth}x${window.innerHeight}`,
        `displayScale: ${s.displayScale.x.toFixed(4)} x ${s.displayScale.y.toFixed(4)}`,
      ].join('\n'),
    );
  };

  refresh();
  scene.scale.on('resize', refresh);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.scale.off('resize', refresh);
  });
}
