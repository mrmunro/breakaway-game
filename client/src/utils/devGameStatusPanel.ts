/**
 * Dev-only HUD in the viewport left gutter (letterbox beside #game-container).
 * Built only when `import.meta.env.DEV` (Vite `npm run dev`); stripped from production bundles.
 */

const STATIONARY_SPEED_EPS = 0.5;

let panel: HTMLDivElement | null = null;
let layoutHandler: (() => void) | null = null;

function radToNormDeg(rad: number): number {
  let d = (rad * 180) / Math.PI;
  d = ((d % 360) + 360) % 360;
  return Math.round(d * 10) / 10;
}

function layoutPanel(): void {
  if (!panel) return;
  const gc = document.getElementById('game-container');
  if (!gc) return;
  const leftGutter = gc.getBoundingClientRect().left;
  panel.style.maxWidth = `${Math.max(96, leftGutter - 12)}px`;
}

export interface DevGameStatusSnapshot {
  p1Speed: number;
  p1OrientationDeg: number;
  p1x: number;
  p1y: number;
  puckSpeed: number;
  puckDirectionDeg: number | null;
  puckx: number;
  pucky: number;
  /** Phase 1 arcade score (`phase1ScoreMultiplier` / GameScene). */
  phase1TotalScore: number;
  phase1Multiplier: number;
}

export function initDevGameStatusPanel(): void {
  if (!import.meta.env.DEV) return;
  if (panel) return;

  panel = document.createElement('div');
  panel.id = 'dev-game-status';
  panel.setAttribute('aria-hidden', 'true');
  panel.style.cssText = [
    'position:fixed',
    'top:12px',
    'left:8px',
    'z-index:100',
    'box-sizing:border-box',
    'padding:8px 10px',
    'font:11px/1.35 ui-monospace,monospace',
    'color:#a8d4ff',
    'background:rgba(0,0,0,0.58)',
    'border:1px solid #3a3a3a',
    'border-radius:4px',
    'pointer-events:none',
    'white-space:pre-wrap',
    'word-break:break-word',
    'display:none',
  ].join(';');

  document.body.appendChild(panel);

  layoutHandler = () => layoutPanel();
  layoutHandler();
  window.addEventListener('resize', layoutHandler);
}

export function updateDevGameStatusPanel(s: DevGameStatusSnapshot): void {
  if (!import.meta.env.DEV || !panel) return;
  panel.style.display = 'block';
  layoutPanel();

  const puckDir =
    s.puckDirectionDeg === null ? '—' : `${s.puckDirectionDeg.toFixed(1)}°`;

  panel.textContent = [
    'Dev · game status',
    `Score: ${s.phase1TotalScore}  (×${s.phase1Multiplier})`,
    `P1 speed: ${s.p1Speed.toFixed(1)} px/s`,
    `P1 orient: ${s.p1OrientationDeg.toFixed(1)}° (stick/facing)`,
    `P1 pos: ${s.p1x.toFixed(1)}, ${s.p1y.toFixed(1)}`,
    `Puck speed: ${s.puckSpeed.toFixed(1)} px/s`,
    `Puck dir: ${puckDir} (+X=0°, +Y=90°)`,
    `Puck pos: ${s.puckx.toFixed(1)}, ${s.pucky.toFixed(1)}`,
  ].join('\n');
}

export function clearDevGameStatusPanel(): void {
  if (!import.meta.env.DEV || !panel) return;
  panel.textContent = '';
  panel.style.display = 'none';
}

/** Pure snapshot for GameScene (logical px / canvas; +X right, +Y down). */
export function makeDevGameStatusSnapshot(
  p1Vx: number,
  p1Vy: number,
  p1Cx: number,
  p1Cy: number,
  p1FacingRad: number,
  puckVx: number,
  puckVy: number,
  puckCx: number,
  puckCy: number,
  phase1TotalScore: number,
  phase1Multiplier: number,
): DevGameStatusSnapshot {
  const puckSpeed = Math.hypot(puckVx, puckVy);
  return {
    p1Speed: Math.hypot(p1Vx, p1Vy),
    p1OrientationDeg: radToNormDeg(p1FacingRad),
    p1x: p1Cx,
    p1y: p1Cy,
    puckSpeed,
    puckDirectionDeg:
      puckSpeed < STATIONARY_SPEED_EPS ? null : radToNormDeg(Math.atan2(puckVy, puckVx)),
    puckx: puckCx,
    pucky: puckCy,
    phase1TotalScore,
    phase1Multiplier,
  };
}

export function destroyDevGameStatusPanel(): void {
  if (!import.meta.env.DEV) return;
  if (layoutHandler) {
    window.removeEventListener('resize', layoutHandler);
    layoutHandler = null;
  }
  panel?.remove();
  panel = null;
}
