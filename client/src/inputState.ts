import * as Phaser from 'phaser';

/** Normalised −1..1 per axis; written by input handlers, read in `update()`. */
export interface P1Input {
  moveVector: Phaser.Math.Vector2;
  /** True while X (or touch shoot) is held — charge + release shot semantics. */
  shootKeyHeld: boolean;
  flipperPressed: boolean;
}

export interface P2Input {
  trackSelectDelta: number;
  trackMoveDelta: number;
  flipperPressed: boolean;
  moveVector: Phaser.Math.Vector2;
  shootPressed: boolean;
}

export const inputState: { p1: P1Input; p2: P2Input } = {
  p1: {
    moveVector: new Phaser.Math.Vector2(),
    shootKeyHeld: false,
    flipperPressed: false,
  },
  p2: {
    trackSelectDelta: 0,
    trackMoveDelta: 0,
    flipperPressed: false,
    moveVector: new Phaser.Math.Vector2(),
    shootPressed: false,
  },
};
