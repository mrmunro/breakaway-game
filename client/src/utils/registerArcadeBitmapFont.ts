import * as Phaser from 'phaser';

const CELL = 32;
const COLS = 16;

/**
 * Builds a monospace grid bitmap font + XML and registers it as `arcade`
 * (no external PNG — avoids bundling binary assets).
 */
export function registerArcadeBitmapFont(scene: Phaser.Scene): void {
  const first = 32;
  const last = 127;
  const count = last - first + 1;
  const rows = Math.ceil(count / COLS);
  const texW = COLS * CELL;
  const texH = rows * CELL;

  const tex = scene.textures.createCanvas('arcade-atlas', texW, texH);
  if (!tex) {
    throw new Error('registerArcadeBitmapFont: createCanvas failed');
  }
  const ctx = tex.getContext();
  ctx.fillStyle = '#222222';
  ctx.fillRect(0, 0, texW, texH);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px monospace';
  ctx.textBaseline = 'top';

  const charNodes: string[] = [];
  for (let i = 0; i < count; i++) {
    const code = first + i;
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const x = col * CELL;
    const y = row * CELL;
    const ch = String.fromCharCode(code);
    ctx.fillText(ch, x + 6, y + 4);
    charNodes.push(
      `<char id="${code}" x="${x}" y="${y}" width="${CELL}" height="${CELL}" xoffset="0" yoffset="0" xadvance="${CELL - 4}" page="0" chnl="15"/>`,
    );
  }
  tex.refresh();

  const xmlStr = `<?xml version="1.0"?>
<font>
  <info face="arcade" size="32" bold="0" italic="0" charset="" unicode="1" stretchH="100" smooth="1" aa="1" padding="0,0,0,0" spacing="1,1" outline="0"/>
  <common lineHeight="32" base="26" scaleW="${texW}" scaleH="${texH}" pages="1" packed="0" alphaChnl="0" redChnl="4" greenChnl="4" blueChnl="4"/>
  <pages>
    <page id="0" file="arcade-atlas.png"/>
  </pages>
  <chars count="${count}">
    ${charNodes.join('\n')}
  </chars>
</font>`;

  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlStr, 'text/xml');
  const frame = scene.textures.getFrame('arcade-atlas');
  const data = Phaser.GameObjects.BitmapText.ParseXMLBitmapFont(xml, frame, 0, 0);
  scene.cache.bitmapFont.add('arcade', { data, texture: 'arcade-atlas', frame: null });
}
