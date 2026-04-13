---
name: Phaser rink background fix
overview: "The most likely reason the baked rink still does not show is that the manual 2D canvas path reads the texture before it is drawable in WebGL mode, or `getSourceImage()` is not a valid `CanvasImageSource` at bake time—so `ensureFullBleedRinkCanvasTexture` exits early or uploads an empty/navy-only texture. The “rink feels smaller” symptom often follows: without the art, only the player/puck provide scale cues. The fix is to defer baking until Phaser confirms the texture is ready and to build the aligned texture using Phaser’s own render path (RenderTexture or documented texture APIs) instead of ad‑hoc `document.createElement('canvas')` + `drawImage`."
todos:
  - id: texture-ready
    content: Defer fullsize_rink bake until source dimensions > 0 / image complete; add dev error if bake never runs
    status: completed
  - id: render-texture-bake
    content: Replace DOM canvas + addCanvas with Phaser RenderTexture draw/saveTexture for fullsize_rink_aligned
    status: completed
  - id: verify-depth-zoom
    content: Verify background Image/RT fills 0..CANVAS_*; document or align RinkTest zoom vs GameScene after art is visible
    status: completed
isProject: false
---

# Phaser-first plan: reliable full-bleed rink background

## What’s going wrong (most likely)

1. **Silent failure or empty bake in [`ensureFullBleedRinkCanvasTexture`](client/src/game/createRink.ts)**  
   The function **returns without creating** `fullsize_rink_aligned` when `srcW`/`srcH` are `0`, or when `getContext('2d')` fails ([lines 243–249](client/src/game/createRink.ts)). In WebGL (`Phaser.AUTO`), `Texture.getSourceImage()` may not be a ready **`HTMLImageElement`** at the **first** `create()` frame even though the loader finished—decoding can lag. Drawing nothing (or navy fill only) yields **no visible art** on the `Image`.

2. **Manual `drawImage` bypasses Phaser’s texture pipeline**  
   Baking with a raw DOM canvas + `textures.addCanvas` can work, but it is fragile across **WebGL vs Canvas** renderer and **texture source types**. Phaser’s **`RenderTexture`** / **`draw`** APIs are the intended way to composite textures into a target that is guaranteed to register as a game texture.

3. **“Rink dimensions look much smaller”**  
   [`RinkTestScene`](client/src/scenes/RinkTestScene.ts) uses **`RINK_TEST_CAMERA_ZOOM = 1`** ([line 40](client/src/scenes/RinkTestScene.ts)) so the **entire** logical world (`CANVAS_WIDTH × CANVAS_HEIGHT` from [`constants.ts`](client/src/constants.ts)) fits the view. [`GameScene`](client/src/scenes/GameScene.ts) uses **`CAMERA_ZOOM > 1`**, which **zooms in** and makes the **same** physics rink feel **larger** on screen. If the **background is missing**, there is **no visual frame** for the ice, which also makes scale feel wrong.

```mermaid
flowchart LR
  subgraph risk [Current bake risk]
    A[create RinkTestScene]
    B[getSourceImage width 0 or not drawable]
    C[early return OR navy-only canvas]
    D[addFullBleedRinkBackground uses missing or empty texture]
  end
  A --> B --> C --> D
```

## Recommended fix (Phaser-native, ordered)

### Step A — Make texture readiness explicit (must-do)

- After `fullsize_rink` is in the cache, **do not bake synchronously** on the first line of `create()` if dimensions are `0`.
- Use one of these **Phaser-supported** patterns (pick one):
  - **`scene.textures.get(sourceKey).once('add' | Phaser.Textures.Events.*)`** if applicable to your Phaser version, **or**
  - **`scene.load.once(Phaser.Loader.Events.COMPLETE, ...)`** is already past for PreloadScene—but the **image decode** may still need **`scene.time.delayedCall(0, bake)`** or **`scene.events.once(Phaser.Scenes.Events.POST_UPDATE, bake)`** once, **or**
  - Poll **`(img as HTMLImageElement).complete && img.naturalWidth > 0`** in a short `update` guard, then bake once and remove the listener.

- **Fail loud in dev**: if bake cannot run (still 0×0 after a frame or two), **`console.error`** with `sourceKey` and dimensions—**never** silently skip `addCanvas`.

### Step B — Replace DOM canvas bake with Phaser `RenderTexture` (preferred)

- Create a **`Phaser.GameObjects.RenderTexture`** sized **`CANVAS_WIDTH × CANVAS_HEIGHT`** (same as [`GAME_CANVAS_SIZE`](client/src/constants.ts)).
- **Clear** it (optional tint to match ice `0x1a2a3a`).
- **Draw** the `fullsize_rink` frame with a **transform** that applies **90° rotation** and **cover scale** (same math you already use: `scale = max(CANVAS_WIDTH/srcH, CANVAS_HEIGHT/srcW)` for landscape sources per [`rink-art-assets.md`](docs/rink-art-assets.md)).
- **Save** to the texture manager: either **`renderTexture.saveTexture(destKey)`** or keep the **RenderTexture** as the background object (Phaser docs pattern for full-scene composites).

This keeps **all pixel work** inside Phaser’s render/texture system and avoids **`drawImage` on a possibly non-CPU source** in WebGL.

### Step C — One `Image` (or `RenderTexture` GameObject) filling world space

- Keep **world-aligned** background: **`(0, 0)`**, **`setOrigin(0, 0)`**, **`setDisplaySize(CANVAS_WIDTH, CANVAS_HEIGHT)`** **only if** the saved texture frame size already matches; otherwise rely on the **RenderTexture** intrinsic size.
- **Depth**: keep background **below** colliders and player (current pattern: bg `1`, physics placeholders `10`, player `20` in [`RinkTestScene`](client/src/scenes/RinkTestScene.ts))—no change required unless you introduce layers.

### Step D — Clarify “smaller rink” after the art works

- **Confirm** you are comparing **apples to apples**: `RinkTestScene` **zoom 1** shows **full** logical rink; `GameScene` **zoomed** shows a **crop** that feels “bigger.”
- If you want **RinkTest** to **match GameScene’s on-screen magnification** while still showing art, **reuse `CAMERA_ZOOM`** from [`constants.ts`](client/src/constants.ts) in `RinkTestScene` **after** the background is proven visible—not before.

## Files to touch

| File | Change |
|------|--------|
| [`client/src/game/createRink.ts`](client/src/game/createRink.ts) | Replace DOM canvas path with **deferred + RenderTexture** bake; remove silent early returns or add dev assertions. |
| [`client/src/scenes/RinkTestScene.ts`](client/src/scenes/RinkTestScene.ts) | Trigger bake after readiness; optionally align zoom with `GameScene` only after verification. |

## Verification checklist

- **`this.textures.exists('fullsize_rink_aligned')`** is `true` before adding the background `Image`.
- **Temporary**: tint or overlay text confirming **frame width/height** matches `CANVAS_WIDTH × CANVAS_HEIGHT` (remove after validation).
- **Visual**: full-bleed art visible; player skates within **existing** board/goal physics (unchanged coordinates per [`rink.md`](docs/rink.md)).

## Optional fallback (if RenderTexture is blocked)

- **Authoring fix**: export **`GAME_CANVAS_SIZE`** PNG **already rotated** to portrait with **vertical guides** at `RINK_OFFSET_X` / `RINK_OFFSET_X + 480` ([`rink-art-assets.md`](docs/rink-art-assets.md)), then use a **single `load.image` + `Image` with no rotation**—simplest Phaser path, zero runtime bake.
