import * as Phaser from 'phaser';
import { inputState } from '../inputState';

/** Registers WASD + arrows → `inputState.p1.moveVector` (normalised); X keydown/keyup → `shootKeyHeld`; Space → `flipperPressed`. */
export function registerP1Keyboard(scene: Phaser.Scene): void {
  const kb = scene.input.keyboard;
  if (!kb) return;

  const cursors = kb.createCursorKeys();
  const wasd = kb.addKeys('W,S,A,D') as {
    W: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };

  const syncMove = (): void => {
    let x = 0;
    let y = 0;
    if (wasd.A.isDown || cursors.left.isDown) x -= 1;
    if (wasd.D.isDown || cursors.right.isDown) x += 1;
    if (wasd.W.isDown || cursors.up.isDown) y -= 1;
    if (wasd.S.isDown || cursors.down.isDown) y += 1;
    const v = inputState.p1.moveVector;
    v.set(x, y);
    if (v.lengthSq() > 0) v.normalize();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.code === 'KeyX') {
      inputState.p1.shootKeyHeld = true;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      inputState.p1.flipperPressed = true;
    }
    syncMove();
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    if (event.code === 'KeyX') {
      inputState.p1.shootKeyHeld = false;
    }
    if (event.code === 'Space') {
      inputState.p1.flipperPressed = false;
    }
    syncMove();
  };

  kb.on('keydown', onKeyDown);
  kb.on('keyup', onKeyUp);

  syncMove();

  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    kb.off('keydown', onKeyDown);
    kb.off('keyup', onKeyUp);
  });
}
