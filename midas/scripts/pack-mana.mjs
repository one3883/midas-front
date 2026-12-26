// 산 Mana Seed 팩에서 사람 그림에 쓰는 칸만 골라 midas/mana-seed/people/에 작은 시트로 묶는다: npm run mana
// 원본(1024×1024 수십 장)을 그대로 불러오면 폰에 무겁다. 그림을 고치지는 않고 자르고 옮기기만 한다.
// 필요한 것: midas/mana-seed/packs/에 푼 Farmer Sprite System, NPC Pack #1, #2 (모두 유료라 깃에 없다).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import pngjs from 'pngjs';
import { BOX, CELLS, FOLK, FOLK_COLS, FOLK_LIST, FX, FX_CELL, PACK_COLS, PARTS, RAMPS } from '../src/game/render/manaCells.ts';

const { PNG } = pngjs;
const SEED = join(resolve(import.meta.dirname, '..'), 'mana-seed');
const FARMER = join(SEED, 'packs', 'Mana Seed Farmer Sprite System v1.81');
const OUT = join(SEED, 'people');
const read = (file) => PNG.sync.read(readFileSync(file));
const save = (name, png) => writeFileSync(join(OUT, `${name}.png`), PNG.sync.write(png));
const blank = (width, height) => { const p = new PNG({ width, height }); p.data.fill(0); return p; };
/** 한 점 옮기기. 빈 점은 건너뛴다 */
const dot = (from, fx, fy, to, tx, ty) => {
  const a = (fy * from.width + fx) * 4;
  if (!from.data[a + 3]) return;
  if (tx < 0 || ty < 0 || tx >= to.width || ty >= to.height) throw new Error(`그림이 칸 밖으로 나간다: ${tx},${ty}`);
  from.data.copy(to.data, (ty * to.width + tx) * 4, a, a + 4);
};
mkdirSync(OUT, { recursive: true });

for (const [name, { file }] of Object.entries(PARTS)) {
  const src = read(join(FARMER, 'farmer_base_sheets', `${file}.png`));
  const out = blank(PACK_COLS * BOX.w, Math.ceil(CELLS.length / PACK_COLS) * BOX.h);
  CELLS.forEach((cell, k) => {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const sx = (cell % 16) * 64 + x, sy = (cell >> 4) * 64 + y;
      const inBox = x >= BOX.x && y >= BOX.y && x < BOX.x + BOX.w && y < BOX.y + BOX.h;
      if (inBox) dot(src, sx, sy, out, (k % PACK_COLS) * BOX.w + x - BOX.x, Math.floor(k / PACK_COLS) * BOX.h + y - BOX.y);
      else if (src.data[(sy * src.width + sx) * 4 + 3]) throw new Error(`${name} ${cell}번 칸이 BOX 밖(${x},${y})에도 그려져 있다`);
    }
  });
  save(name, out);
}
for (const [name, file] of Object.entries(RAMPS)) writeFileSync(join(OUT, `ramp-${name}.png`), readFileSync(join(FARMER, '_supporting files', 'palettes', `${file}.png`)));

const tools = new Map();
const fxOut = blank(FX_CELL.cols * FX_CELL.w, Math.ceil(FX.length / FX_CELL.cols) * FX_CELL.h);
FX.forEach(({ sheet, at: [sx, sy, w, h], x, y, flip, rot = 0 }, k) => {
  if (!tools.has(sheet)) tools.set(sheet, read(join(FARMER, 'farmer_base_effects', `${sheet}.png`)));
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
    let u = flip ? w - 1 - a : a, v = b;
    for (let r = 0; r < rot; r++) [u, v] = [h - 1 - v, u];
    dot(tools.get(sheet), sx + a, sy + b, fxOut, (k % FX_CELL.cols) * FX_CELL.w + FX_CELL.ox + x + u, Math.floor(k / FX_CELL.cols) * FX_CELL.h + FX_CELL.oy + y + v);
  }
});
save('fx', fxOut);

const folk = blank(FOLK_COLS * 128, Math.ceil(FOLK_LIST.length / FOLK_COLS) * 128);
FOLK_LIST.forEach(({ name, v }, k) => {
  const src = read(join(SEED, 'packs', `${FOLK[name].file} v${String(v).padStart(2, '0')}.png`));
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) dot(src, x, y, folk, (k % FOLK_COLS) * 128 + x, Math.floor(k / FOLK_COLS) * 128 + y);
});
save('folk', folk);
console.log(`사람 조각 ${Object.keys(PARTS).length}장, 동작 칸 ${CELLS.length}개, 도구·효과 ${FX.length}개, NPC ${FOLK_LIST.length}벌 → mana-seed/people/`);
