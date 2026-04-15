import * as Phaser from 'phaser';
import { MAX_PARTICLES_PER_EMITTER } from '../constants';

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
}
