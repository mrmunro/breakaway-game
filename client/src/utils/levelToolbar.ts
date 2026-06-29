/**
 * Dev-only level toolbar (Vite `npm run dev`). Buttons for the whole-level persistence actions that
 * complement the rink editor panel: export the current level (rink + tracks + spawns + waves) to a
 * JSON file, import a level from pasted JSON, and reset to the built-in default (clearing the save).
 *
 * Auto-save to localStorage happens continuously elsewhere (enableLevelAutoSave); this toolbar is for
 * explicit export/share/reset. Mirrors the rinkEditorPanel lifecycle (init/clear, DEV-only).
 */
import { applyLevel, getCurrentLevel } from '../game/activeLevel';
import { defaultLevel, deserializeLevel } from '../game/levelModel';
import { clearSavedLevel } from '../game/levelPersistence';

let panel: HTMLDivElement | null = null;

function mkButton(label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText =
    'flex:1;min-width:64px;padding:4px 6px;font:11px ui-monospace,monospace;color:#cfe8ff;background:#241c3a;border:1px solid #3a3a3a;border-radius:4px;cursor:pointer';
  b.addEventListener('click', onClick);
  return b;
}

export function initLevelToolbar(): void {
  if (!import.meta.env.DEV) return;
  if (panel) return;

  panel = document.createElement('div');
  panel.id = 'level-toolbar';
  panel.style.cssText = [
    'position:fixed',
    'bottom:12px',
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
  title.textContent = 'Level (auto-saved)';
  title.style.cssText = 'font-weight:700;color:#ff5ca8;margin-bottom:8px';
  panel.appendChild(title);

  const msg = document.createElement('div');
  msg.style.cssText = 'font-size:10px;min-height:12px;margin:6px 0;color:#7c7f99';

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
  row.appendChild(
    mkButton('Export', () => {
      const blob = new Blob([JSON.stringify(getCurrentLevel(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'breakaway-level.json';
      a.click();
      URL.revokeObjectURL(url);
    }),
  );
  row.appendChild(
    mkButton('Reset', () => {
      clearSavedLevel();
      applyLevel(defaultLevel);
      msg.textContent = 'reset to default ✓';
      msg.style.color = '#7CFFB2';
    }),
  );
  panel.appendChild(row);

  const ta = document.createElement('textarea');
  ta.placeholder = 'paste level JSON…';
  ta.rows = 3;
  ta.style.cssText =
    'width:100%;margin-top:6px;box-sizing:border-box;font:10px ui-monospace,monospace;color:#cfe8ff;background:#0b0814;border:1px solid #3a3a3a;border-radius:4px';
  const applyBtn = mkButton('Import level', () => {
    try {
      applyLevel(deserializeLevel(ta.value));
      msg.textContent = 'imported ✓';
      msg.style.color = '#7CFFB2';
    } catch (err) {
      msg.textContent = err instanceof Error ? err.message : 'invalid level JSON';
      msg.style.color = '#ff8a8a';
    }
  });
  applyBtn.style.marginTop = '6px';
  panel.appendChild(ta);
  panel.appendChild(applyBtn);
  panel.appendChild(msg);

  document.body.appendChild(panel);
}

export function clearLevelToolbar(): void {
  panel?.remove();
  panel = null;
}
