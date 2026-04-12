/** DOM overlay from index.html — not a Phaser GameObject. */

export function setNameInputVisible(visible: boolean): void {
  const el = document.getElementById('name-input');
  if (!el) return;
  el.style.display = visible ? '' : 'none';
}
