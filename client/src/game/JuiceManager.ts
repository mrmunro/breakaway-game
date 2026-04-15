import * as Phaser from 'phaser';
import {
  CAMERA_PUCK_POST_SHAKE_INTENSITY,
  CAMERA_PUCK_POST_SHAKE_MS,
  GOAL_POST_CLANG_FLASH_MS,
  MAX_PARTICLES_PER_EMITTER,
} from '../constants';
import type { GoalPieceDetail } from './phase1Checking';

/**
 * Four fixed emitters (docs/juice.md). Only `check_hit` and `ricochet` wired for Phase 1 checking MVP.
 */
export class JuiceManager {
  readonly puckImpact: Phaser.GameObjects.Particles.ParticleEmitter;
  readonly checkHit: Phaser.GameObjects.Particles.ParticleEmitter;
  readonly goalScore: Phaser.GameObjects.Particles.ParticleEmitter;
  readonly ricochet: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(scene: Phaser.Scene) {
    const mk = (
      tint: number,
      speedMin: number,
      speedMax: number,
      lifespan: number,
    ): Phaser.GameObjects.Particles.ParticleEmitter => {
      const em = scene.add.particles(0, 0, 'puck', {
        lifespan,
        speed: { min: speedMin, max: speedMax },
        scale: { start: 0.35, end: 0 },
        alpha: { start: 0.9, end: 0 },
        tint,
        emitting: false,
        blendMode: Phaser.BlendModes.ADD,
        quantity: MAX_PARTICLES_PER_EMITTER,
      });
      em.setDepth(600);
      return em;
    };

    this.puckImpact = mk(0xffffff, 40, 120, 280);
    this.checkHit = mk(0xffaa44, 80, 220, 320);
    this.goalScore = mk(0xffff66, 60, 180, 400);
    this.ricochet = mk(0x88ccff, 50, 160, 260);
  }

  explodeCheckHit(x: number, y: number, count = 10): void {
    this.checkHit.explode(Math.min(count, MAX_PARTICLES_PER_EMITTER), x, y);
  }

  explodeRicochet(x: number, y: number, count = 8): void {
    this.ricochet.explode(Math.min(count, MAX_PARTICLES_PER_EMITTER), x, y);
  }

  /**
   * Puck hits post or crossbar — clang, flash, particles, micro shake (docs/phase1.md).
   */
  playPuckPostClang(scene: Phaser.Scene, piece: Phaser.GameObjects.Sprite, detail: GoalPieceDetail): void {
    const b = piece.body as Phaser.Physics.Arcade.StaticBody | null;
    const cx = b ? b.center.x : piece.x;
    const cy = b ? b.center.y : piece.y;
    const burstDx =
      detail.kind === 'left_post' ? -5 : detail.kind === 'right_post' ? 5 : 0;
    this.proceduralClang(scene, 780, 0.055, 0.065);
    piece.setTint(0xff4444);
    scene.time.delayedCall(GOAL_POST_CLANG_FLASH_MS, () => {
      piece.clearTint();
    });
    this.ricochet.explode(Math.min(12, MAX_PARTICLES_PER_EMITTER), cx + burstDx, cy);
    scene.cameras.main.shake(CAMERA_PUCK_POST_SHAKE_MS, CAMERA_PUCK_POST_SHAKE_INTENSITY);
  }

  /** Puck enters back of net without scoring — short SFX + light particles. */
  playPuckBackNet(scene: Phaser.Scene, piece: Phaser.GameObjects.Sprite): void {
    const b = piece.body as Phaser.Physics.Arcade.StaticBody | null;
    const cx = b ? b.center.x : piece.x;
    const cy = b ? b.center.y : piece.y;
    this.proceduralClang(scene, 340, 0.09, 0.045);
    this.ricochet.explode(Math.min(8, MAX_PARTICLES_PER_EMITTER), cx, cy);
  }

  /** P1 hits post/crossbar — stun SFX only (no points). */
  playP1GoalFrameClank(scene: Phaser.Scene): void {
    this.proceduralClang(scene, 420, 0.07, 0.055);
  }

  private proceduralClang(scene: Phaser.Scene, hz: number, durSec: number, vol: number): void {
    const sound = scene.sound;
    if (!(sound instanceof Phaser.Sound.WebAudioSoundManager)) return;
    const ctx = sound.context;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = hz;
    gain.gain.value = vol;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const t0 = ctx.currentTime;
    osc.start(t0);
    osc.stop(t0 + durSec);
  }
}
