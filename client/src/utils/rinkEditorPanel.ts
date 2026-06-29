/**
 * Dev-only rink editor (Vite `npm run dev` only). A DOM control panel — no canvas widgets —
 * that edits the active `RinkModel` live. Dragging a slider writes a fresh model via
 * `setActiveRink`, which both updates corner physics (read through `getActiveCornerSpecs`)
 * and triggers the scene's model-debug overlay to redraw.
 *
 * This is the editor SHELL: it proves the read-from-model path end to end for the geometry
 * that is already data-driven (the rink bounds + corner radius → corner arcs). The painted
 * background art and straight board statics are not yet model-driven, so they stay put when
 * you drag — that is expected until those systems are pulled into the model too.
 *
 * Pattern mirrors devGameStatusPanel.ts: a fixed-position panel appended to <body>, built
 * only under import.meta.env.DEV and torn down on scene shutdown.
 */
import {
  getActiveRink,
  resetActiveRink,
  setActiveRink,
  subscribeActiveRink,
} from '../game/activeRink';
import {
  deserializeRink,
  serializeRink,
  type RinkModel,
} from '../game/rinkModel';

type FieldKey = 'cornerRadius' | 'boardThickness' | 'left' | 'right' | 'top' | 'bottom';

interface SliderSpec {
  key: FieldKey;
  label: string;
  min: number;
  max: number;
  note?: string;
}

const SLIDERS: readonly SliderSpec[] = [
  { key: 'cornerRadius', label: 'cornerRadius', min: 10, max: 220, note: 'drives corner physics' },
  { key: 'left', label: 'bounds.left', min: 0, max: 400 },
  { key: 'right', label: 'bounds.right', min: 100, max: 900 },
  { key: 'top', label: 'bounds.top', min: 0, max: 400 },
  { key: 'bottom', label: 'bounds.bottom', min: 200, max: 1000 },
  { key: 'boardThickness', label: 'boardThickness', min: 2, max: 48, note: 'model only — boards not yet data-driven' },
];

let panel: HTMLDivElement | null = null;
let unsubscribe: (() => void) | null = null;

function readField(m: RinkModel, key: FieldKey): number {
  switch (key) {
    case 'cornerRadius':
      return m.cornerRadius;
    case 'boardThickness':
      return m.boardThickness;
    default:
      return m.bounds[key];
  }
}

function withField(m: RinkModel, key: FieldKey, value: number): RinkModel {
  if (key === 'cornerRadius') return { ...m, cornerRadius: value };
  if (key === 'boardThickness') return { ...m, boardThickness: value };
  return { ...m, bounds: { ...m.bounds, [key]: value } };
}

export function initRinkEditorPanel(): void {
  if (!import.meta.env.DEV) return;
  if (panel) return;

  panel = document.createElement('div');
  panel.id = 'rink-editor';
  panel.style.cssText = [
    'position:fixed',
    'top:12px',
    'right:8px',
    'z-index:100',
    'box-sizing:border-box',
    'width:248px',
    'padding:10px 12px',
    'font:11px/1.4 ui-monospace,monospace',
    'color:#cfe8ff',
    'background:rgba(0,0,0,0.66)',
    'border:1px solid #3a3a3a',
    'border-radius:6px',
    'pointer-events:auto',
  ].join(';');

  const title = document.createElement('div');
  title.textContent = 'Rink Editor (dev)';
  title.style.cssText = 'font-weight:700;color:#ff5ca8;margin-bottom:8px';
  panel.appendChild(title);

  // Sliders.
  const valueEls = new Map<FieldKey, HTMLSpanElement>();
  const inputEls = new Map<FieldKey, HTMLInputElement>();
  for (const s of SLIDERS) {
    const row = document.createElement('label');
    row.style.cssText = 'display:block;margin:6px 0';

    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;gap:6px';
    const name = document.createElement('span');
    name.textContent = s.label;
    const val = document.createElement('span');
    val.style.color = '#46e0ff';
    head.appendChild(name);
    head.appendChild(val);
    valueEls.set(s.key, val);

    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(s.min);
    input.max = String(s.max);
    input.step = '1';
    input.style.cssText = 'width:100%;margin-top:2px';
    input.addEventListener('input', () => {
      const next = withField(getActiveRink(), s.key, Number(input.value));
      setActiveRink(next);
    });
    inputEls.set(s.key, input);

    row.appendChild(head);
    row.appendChild(input);
    if (s.note) {
      const note = document.createElement('div');
      note.textContent = s.note;
      note.style.cssText = 'color:#7c7f99;font-size:10px;margin-top:1px';
      row.appendChild(note);
    }
    panel.appendChild(row);
  }

  // JSON readout.
  const json = document.createElement('pre');
  json.style.cssText =
    'margin:8px 0 6px;padding:6px;background:#0b0814;border-radius:4px;white-space:pre-wrap;word-break:break-word;max-height:120px;overflow:auto;color:#a8d4ff';
  panel.appendChild(json);

  // Buttons row.
  const btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
  const mkBtn = (text: string, onClick: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText =
      'flex:1;min-width:64px;padding:4px 6px;font:11px ui-monospace,monospace;color:#cfe8ff;background:#241c3a;border:1px solid #3a3a3a;border-radius:4px;cursor:pointer';
    b.addEventListener('click', onClick);
    return b;
  };
  btnRow.appendChild(
    mkBtn('Copy', () => {
      void navigator.clipboard?.writeText(serializeRink(getActiveRink()));
    }),
  );
  btnRow.appendChild(
    mkBtn('Download', () => {
      const blob = new Blob([JSON.stringify(getActiveRink(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'rink.json';
      a.click();
      URL.revokeObjectURL(url);
    }),
  );
  btnRow.appendChild(mkBtn('Reset', () => resetActiveRink()));
  panel.appendChild(btnRow);

  // Import.
  const ta = document.createElement('textarea');
  ta.placeholder = 'paste rink JSON…';
  ta.rows = 2;
  ta.style.cssText =
    'width:100%;margin-top:6px;box-sizing:border-box;font:10px ui-monospace,monospace;color:#cfe8ff;background:#0b0814;border:1px solid #3a3a3a;border-radius:4px';
  const importMsg = document.createElement('div');
  importMsg.style.cssText = 'font-size:10px;min-height:12px;margin-top:2px;color:#7c7f99';
  const applyBtn = mkBtn('Apply JSON', () => {
    try {
      setActiveRink(deserializeRink(ta.value));
      importMsg.textContent = 'applied ✓';
      importMsg.style.color = '#7CFFB2';
    } catch (err) {
      importMsg.textContent = err instanceof Error ? err.message : 'invalid JSON';
      importMsg.style.color = '#ff8a8a';
    }
  });
  applyBtn.style.flex = '0 0 auto';
  panel.appendChild(ta);
  panel.appendChild(applyBtn);
  panel.appendChild(importMsg);

  document.body.appendChild(panel);

  // Keep controls + JSON in sync with the active rink (covers Reset/Apply too).
  const render = (m: RinkModel): void => {
    for (const s of SLIDERS) {
      const v = readField(m, s.key);
      inputEls.get(s.key)!.value = String(v);
      valueEls.get(s.key)!.textContent = String(Math.round(v));
    }
    json.textContent = JSON.stringify(m, null, 2);
  };
  render(getActiveRink());
  unsubscribe = subscribeActiveRink(render);
}

export function clearRinkEditorPanel(): void {
  unsubscribe?.();
  unsubscribe = null;
  panel?.remove();
  panel = null;
}
