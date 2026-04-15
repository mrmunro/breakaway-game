# Breakaway — Juice, Feedback & Performance
# Use this file when implementing visual feedback, audio, particles, or performance mitigations.
# Also load: CONSTANTS.md (pool limits), ARCHITECTURE.md (performance budget)

## Juice System Overview
All visual/audio feedback is routed through a singleton `JuiceManager` class.
Never trigger screen shake, flashes, or particles directly from game logic — always call `JuiceManager`.

## Particle Emitters
Pre-create exactly **4 reusable emitters** at scene `create()`. Never create or destroy emitters at runtime.

| Emitter name | Trigger |
|---|---|
| `puck_impact` | Puck hits board or player |
| `check_hit` | Player 1 checks an opponent |
| `goal_score` | Goal scored |
| `ricochet` | Spinning enemy bounces |

Usage: `emitter.explode(count, x, y)` — no new emitter created per event.
Max particles per emitter: **30** (hard cap set at emitter creation).

## Score Popups
Use **BitmapText** (not Text objects). Pool of **50** BitmapText objects.
High-frequency feedback (checking chains, ricochets) can fire multiple popups per second — Text objects are too expensive.

## Screen Shake
`camera.shake(duration, intensity)` via `JuiceManager`. Do not call directly.

## Audio
- Detune variations on impact SFX prevent "machine gun" repetition effect on rapid scoring.
- Scoring count-up SFX on end screen matches the Juice system's audio style.

## Bullet-Time (Breakaway)
Arcade Physics has no `world.timeScale`. Use `delta` scaling inside `update()`:

```typescript
// In update(time, delta):
const scaledDelta = state.duringBreakaway ? delta * BREAKAWAY_DELTA_SCALE : delta;

// Pass scaledDelta to all physics velocity calculations during Breakaway
player1.body.setVelocity(
  player1.body.velocity.x,
  player1.body.velocity.y * scaledDelta  // example — apply to all movements
);

// Camera zoom
scene.cameras.main.zoomTo(BREAKAWAY_CAMERA_ZOOM, 300); // zoom in
// On Breakaway end:
scene.cameras.main.zoomTo(1, 300); // zoom out
```

`BREAKAWAY_DELTA_SCALE = 0.2` and `BREAKAWAY_CAMERA_ZOOM = 1.5` are tunable constants.

## Performance Mitigations

### 1. Spinning Enemy Cap
Max **3** spinning enemies **at the same time** (not a lifetime limit). Implementation derives the count each time: outfielders with `!eliminated && spinning` so it cannot drift after eliminations.

```typescript
function triggerCheck(p1: Body, opp: Body): void {
  const n = countActiveSpinningOpponents(); // live, excludes eliminated
  if (n >= MAX_SPINNING_ENEMIES) {
    triggerStunFreeze(opp, 1000); // 1-second freeze instead
    return;
  }
  startSpin(opp);
}
```

### 2. Spinning Enemies Use Tweens, Not Physics Bodies
Spinning enemies are driven by server-broadcast Tween positions — NOT Arcade Physics bodies. This removes them from the broadphase entirely.

```typescript
// On receiving server spin position update:
scene.tweens.add({
  targets: spinningEnemy,
  x: serverPos.x, y: serverPos.y,
  duration: 50, // match server broadcast interval
  ease: 'Linear',
});
```

### 3. Throttle Particles on High-Load Frames
`JuiceManager` monitors `activeBodyCount` each frame:

```typescript
// In JuiceManager update():
const activeBodyCount = scene.physics.world.bodies.size;
if (activeBodyCount > PARTICLE_THROTTLE_HIGH) {
  emitters.forEach(e => e.setQuantity(Math.floor(e.quantity * 0.5)));
} else if (activeBodyCount < PARTICLE_THROTTLE_LOW) {
  emitters.forEach(e => e.setQuantity(e.defaultQuantity));
}
```

### 4. Hard Pool Limits
| Resource | Limit | Enforcement |
|---|---|---|
| Pucks | 5 | `Phaser.Physics.Arcade.Group` with hard cap; reject new puck if at limit |
| Score popups (BitmapText) | 50 | Pool; recycle oldest if all in use |
| Particles per emitter | 30 | Set at emitter creation |
| Spinning enemies | 3 | Live count: non-eliminated + spinning (`MAX_SPINNING_ENEMIES`) |
| Track teammates | Exact count | Always active — never pooled |

### 5. Disable Physics on Pool Returns
```typescript
function returnPuckToPool(puck: Phaser.Physics.Arcade.Sprite): void {
  puck.body.setEnable(false); // explicit — do not rely on group auto-sleep
  puck.setActive(false).setVisible(false);
  puckPool.add(puck);
}
```

## Performance Budget (16 ms/frame target)
| System | Budget |
|---|---|
| Arcade Physics step | ≤ 3 ms |
| Rendering (sprites + particles) | ≤ 6 ms |
| Game logic (AI, FSM, state) | ≤ 3 ms |
| Colyseus state apply + interpolation | ≤ 2 ms |
| Headroom | ≥ 2 ms |
