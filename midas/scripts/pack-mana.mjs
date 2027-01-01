// 산 Mana Seed 팩에서 쓰는 칸만 골라 작은 시트로 묶는다: npm run mana
// 사람은 midas/mana-seed/people/, 땅·집·소품은 midas/mana-seed/place/ (조각표 render/manaPlace.ts).
// 원본(1024×1024 수십 장)을 그대로 불러오면 폰에 무겁다. 자르고 옮기고 겹치기만 한다 (꽃잎 두 가지만 색을 바꾼다).
// 필요한 것: midas/mana-seed/packs/에 푼 유료 팩들 (깃에 없다). 갑옷은 Farmer Armor 폴더에 푼다.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import pngjs from 'pngjs';
import { ATLAS, ATLAS_H, ATLAS_W, CUTS, WEATHER_ART, WEATHER_SIZE } from '../src/game/render/manaPlace.ts';
import { BARN_ART, BARN_WIDTHS, bigFile, BIGS, HOUSE_PACKS, housePlan, MANA_HOUSES, SAMPLES, WHEEL, WILD_HOUSES } from '../src/game/render/manaTown.ts';
import { FOAL_CELLS, FOAL_COL, HORSE_CELL, HORSE_COATS, HORSE_ROWS, HORSE_SHEET, SHADE_COL } from '../src/game/render/manaHorse.ts';
import { LAKE_CUTS, LAKE_SHEET } from '../src/game/render/manaLake.ts';
import { HEN_CUTS, HEN_SHEET } from '../src/game/render/manaHens.ts';
import { BEAST_CUTS, BEAST_SHEET } from '../src/game/render/manaBeast.ts';
import { FONT_CELL, FONT_ERASE, FONT_FILES, ICONS, ICON_AT, ICON_COLS, ICON_SHEET_H, UI_AT, UI_CUTS, UI_SHEET_H, UI_SHEET_W } from '../src/game/ui/manaUi.ts';
import { pixelFont } from './ttf-pixels.mjs';
import { manaSamples } from './mana-samples.mjs';
import { townArt } from './town-props-art.mjs';
import { libraryArt } from './library-art.mjs';
import { BOX, CELLS, cellHigh, FOLK, FOLK_ACT_COLS, FOLK_ACT_LIST, FOLK_ACTS, FOLK_COLS, FOLK_LIST, FX, FX_CELL, PACK_COLS, PARTS, RAMPS } from '../src/game/render/manaCells.ts';

const { PNG } = pngjs;
const SEED = join(resolve(import.meta.dirname, '..'), 'mana-seed');
const FARMER = join(SEED, 'packs', 'Mana Seed Farmer Sprite System v1.81');
const OUT = join(SEED, 'people');
const read = (file) => PNG.sync.read(readFileSync(file));
const save = (name, png, dir = OUT) => writeFileSync(join(dir, `${name}.png`), PNG.sync.write(png));
const blank = (width, height) => { const p = new PNG({ width, height }); p.data.fill(0); return p; };
/** 한 점 옮기기. 빈 점은 건너뛴다 */
const dot = (from, fx, fy, to, tx, ty) => {
  const a = (fy * from.width + fx) * 4;
  if (!from.data[a + 3]) return;
  if (tx < 0 || ty < 0 || tx >= to.width || ty >= to.height) throw new Error(`그림이 칸 밖으로 나간다: ${tx},${ty}`);
  from.data.copy(to.data, (ty * to.width + tx) * 4, a, a + 4);
};
mkdirSync(OUT, { recursive: true });

for (const [name, { file, armor, dir }] of Object.entries(PARTS)) {
  const src = read(join(dir ? join(SEED, 'packs', dir) : armor ? join(SEED, 'packs', 'Farmer Armor') : join(FARMER, 'farmer_base_sheets'), `${file}.png`));
  const high = cellHigh(name), out = blank(PACK_COLS * BOX.w, Math.ceil(CELLS.length / PACK_COLS) * high);
  CELLS.forEach((cell, k) => {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const sx = (cell % 16) * 64 + x, sy = (cell >> 4) * 64 + y;
      const inBox = x >= BOX.x && y >= BOX.y && x < BOX.x + BOX.w && y < BOX.y + high;
      if (inBox) dot(src, sx, sy, out, (k % PACK_COLS) * BOX.w + x - BOX.x, Math.floor(k / PACK_COLS) * high + y - BOX.y);
      else if (src.data[(sy * src.width + sx) * 4 + 3]) throw new Error(`${name} ${cell}번 칸이 BOX 밖(${x},${y})에도 그려져 있다`);
    }
  });
  save(name, out);
}
for (const [name, file] of Object.entries(RAMPS)) writeFileSync(join(OUT, `ramp-${name}.png`), readFileSync(join(FARMER, '_supporting files', 'palettes', `${file}.png`)));

const tools = new Map();
const fxOut = blank(FX_CELL.cols * FX_CELL.w, Math.ceil(FX.length / FX_CELL.cols) * FX_CELL.h);
/** 낚싯대만 옮기고, 대 끝에서 찌까지 줄을 긋는다. 줄 색은 같은 시트의 것이고, 찌와 물결은 Fishing Gear 팩의 네 장이다 */
const bobber = read(join(SEED, 'packs', 'Fishing Gear 2.0', 'fishing anim 32x32.png'));
const castLine = (src, [sx, sy, w, h], x, y, { bare, float: [fx, fy], sag, wave }, ox, oy) => {
  const has = (a, b) => a >= 0 && b >= 0 && a < w && b < h && src.data[((sy + b) * src.width + sx + a) * 4 + 3] > 0;
  const rod = (a, b) => a >= 0 && b >= 0 && a < w && b < h && src.data[((sy + bare[1] + b) * src.width + sx + bare[0] + a) * 4 + 3] > 0;
  let tip = null;
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
    if (rod(a, b)) dot(src, sx + bare[0] + a, sy + bare[1] + b, fxOut, ox + x + a, oy + y + b);
    else if (!tip && has(a, b) && [-1, 0, 1].some((v) => [-1, 0, 1].some((u) => rod(a + u, b + v)))) tip = [x + a, y + b];
  }
  if (!tip) throw new Error('낚싯대 끝을 못 찾았다');
  // 찌와 물결: 32점 칸의 (16, 15)가 찌 한가운데다. 줄은 찌에 꽂힌 막대 끝(맨 위 점)에 묶인다
  const at = (a, b) => ((b * bobber.width) + wave * 32 + a) * 4 + 3, top = Array.from({ length: 1024 }, (_, n) => [n % 32, n >> 5]).find(([a, b]) => bobber.data[at(a, b)]);
  const [ex, ey] = [fx - 16 + top[0], fy - 15 + top[1]];
  const steps = Math.max(Math.abs(ex - tip[0]), Math.abs(ey - tip[1])) * 2;
  for (let n = 0; n <= steps; n++) {
    const t = n / steps, i = ((oy + Math.round(tip[1] + (ey - tip[1]) * t + sag * 4 * t * (1 - t))) * fxOut.width + ox + Math.round(tip[0] + (ex - tip[0]) * t)) * 4;
    fxOut.data.set(t < 0.75 ? [255, 255, 255, 255] : [0xad, 0xa2, 0xc1, 255], i);
  }
  for (let b = 0; b < 32; b++) for (let a = 0; a < 32; a++) dot(bobber, wave * 32 + a, b, fxOut, ox + fx - 16 + a, oy + fy - 15 + b);
};
const stampFx = ({ sheet, at: [sx, sy, w, h], x, y, flip, rot = 0, line, under }, k) => {
  if (under) stampFx(under, k);
  if (!tools.has(sheet)) tools.set(sheet, read(join(FARMER, 'farmer_base_effects', `${sheet}.png`)));
  if (line) return castLine(tools.get(sheet), [sx, sy, w, h], x, y, line, (k % FX_CELL.cols) * FX_CELL.w + FX_CELL.ox, Math.floor(k / FX_CELL.cols) * FX_CELL.h + FX_CELL.oy);
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
    let u = flip ? w - 1 - a : a, v = b;
    for (let r = 0; r < rot; r++) [u, v] = [h - 1 - v, u];
    dot(tools.get(sheet), sx + a, sy + b, fxOut, (k % FX_CELL.cols) * FX_CELL.w + FX_CELL.ox + x + u, Math.floor(k / FX_CELL.cols) * FX_CELL.h + FX_CELL.oy + y + v);
  }
};
FX.forEach(stampFx);
save('fx', fxOut);

const folk = blank(FOLK_COLS * 128, Math.ceil(FOLK_LIST.length / FOLK_COLS) * 128);
const folkSheet = ({ name, v }) => read(join(SEED, 'packs', `${FOLK[name].file} v${String(v).padStart(2, '0')}.png`));
FOLK_LIST.forEach((who, k) => {
  const src = folkSheet(who);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) dot(src, x, y, folk, (k % FOLK_COLS) * 128 + x, Math.floor(k / FOLK_COLS) * 128 + y);
});
save('folk', folk);
const folkAct = blank(FOLK_ACT_COLS * 32, FOLK_ACT_LIST.length * 32);
FOLK_ACT_LIST.forEach((who, row) => {
  const src = folkSheet(who);
  FOLK_ACTS[who.name].at.forEach(([sx, sy], k) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) dot(src, sx + x, sy + y, folkAct, k * 32 + x, row * 32 + y); });
});
save('folk-act', folkAct);
// 이모티콘: 꼬리가 오른쪽 아래로 난 B판에서 그림이 있는 줄만 (차례는 render/feelings.ts EMOJI)
{
  const src = read(join(SEED, 'packs', 'Emoji Pack 2.3', 'mana seed emojis B 16x16.png')), out = blank(128, 160);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) dot(src, x, y, out, x, y);
  save('emoji', out);
}
// 검은 고양이: NPC Pack #2의 npc cat v01을 검게 물들여 폭발(메이브) 옆에 세운다 (render/blackCat.ts)
{
  const src = read(join(SEED, 'packs', 'NPC Pack #2 1.2b', 'npc cat v01.png')), out = blank(src.width, src.height);
  for (let i = 0; i < src.data.length; i += 4) {
    const a = src.data[i + 3];
    if (!a) continue;
    const [r, g, b] = [src.data[i], src.data[i + 1], src.data[i + 2]];
    // 노란 눈과 분홍 귀 안쪽은 그대로 두고, 회색 털만 검게 물들인다
    const yellowEye = r > 170 && g > 130 && b < 110;
    const pinkEar = r > b + 20 && r > g + 10;
    if (yellowEye || pinkEar || (r < 32 && g < 32 && b < 32)) {
      out.data.set([r, g, b, a], i);
    } else {
      const lum = (r + g + b) / 3;
      const k = Math.max(22, Math.round(lum * 0.28));
      out.data.set([k, k, Math.min(255, k + 5), a], i);
    }
  }
  save('black-cat', out);
}
// ───────── 땅·집·소품 ─────────
const PLACE = join(SEED, 'place');
mkdirSync(PLACE, { recursive: true });
const T = 16;
// 이름이 @로 시작하는 시트는 견본에서 오려 낸 완성본이다 (mana-samples.mjs)
const sheets = manaSamples(join(SEED, 'packs'));
for (const [name, { size }] of Object.entries(SAMPLES)) { const p = sheets.get(`@${name}`) ?? sheets.get(`@${name}v1`); if (p.width !== size[0] || p.height !== size[1]) throw new Error(`${name} 견본 크기가 manaTown.ts SAMPLES와 다르다: ${p.width}×${p.height}`); }
const pack = (file) => sheets.get(file) ?? sheets.set(file, read(join(SEED, 'packs', `${file}.png`))).get(file);
townArt(sheets, pack);
/** 눈 그림이 없는 팩: 지붕(푸르거나 붉은 기와)과 볕 받는 밝은 돌 윗면만 하얗게 덮는다. rows = 지붕이 있는 줄까지만 (0 = 전부).
 *  노란 지붕(견본 v4)은 색으로 벽과 가릴 수 없어, 점마다 자리가 같은 파란 지붕 그림(guide)을 보고 눈 자리를 정한다 */
const snowy = (src, rows, guide = src) => {
  const out = blank(src.width, src.height);
  src.data.copy(out.data);
  for (let y = 0; y < (rows ? rows * T : src.height); y++) for (let x = 0; x < src.width; x++) {
    const i = (y * src.width + x) * 4, [r, g, b, a] = guide.data.subarray(i, i + 4), lum = (r + g + b) / 3;
    if (!a) continue;
    const tile = rows ? b > r + 12 || r > b + 45 && r > g + 45 : b > r + 6, lit = !rows && lum > 185, leaf = g > r + 12 && g > b + 12 && lum > 75;
    if (lum < 60 || !(tile || lit || leaf)) continue;
    const k = Math.min(255, 150 + lum * 0.55);
    out.data.set([Math.round(k * 0.93), Math.round(k * 0.97), Math.round(k)], i);
  }
  return out;
};
sheets.set('@coopSnow', snowy(sheets.get('@coopS'), 4));
libraryArt(sheets, pack);
const copy = (src, [sx, sy, w, h], to, dx, dy) => { for (let y = 0; y < h * T; y++) for (let x = 0; x < w * T; x++) dot(src, sx * T + x, sy * T + y, to, dx * T + x, dy * T + y); };
const place = blank(ATLAS_W * T, ATLAS_H * T);
for (const [name, { file, at, dye, blue }] of Object.entries(CUTS)) {
  const [ax, ay, w, h] = ATLAS[name];
  copy(pack(file), at, place, ax, ay);
  if (blue) { // 기슭의 풀과 흙은 그대로 두고, 파란 물인 점만 옮긴다. 물로만 된 가운데 칸은 통째로 옮긴다
    const from = pack(blue);
    for (let y = 0; y < h * T; y++) for (let x = 0; x < w * T; x++) {
      const i = ((at[1] * T + y) * from.width + at[0] * T + x) * 4, [r, g, b] = from.data.subarray(i, i + 3);
      if (b > r + 12 && b > g) dot(from, at[0] * T + x, at[1] * T + y, place, ax * T + x, ay * T + y);
    }
  }
  if (!dye) continue;
  for (let y = ay * T; y < (ay + h) * T; y++) for (let x = ax * T; x < (ax + w) * T; x++) {
    const i = (y * place.width + x) * 4, [r, g, b] = place.data.subarray(i, i + 3);
    if (dye === 'midas') { // 물만 밝은 잿빛으로 남긴다. 무지개빛은 게임이 자리에 맞춰 입힌다 (render/mana.ts)
      const full = x >= (ax + 1) * T && x < (ax + 2) * T && y >= (ay + 1) * T && y < (ay + 2) * T, water = full || (b >= g - 12 && b > r + 8) || (r < 70 && g > r + 25 && b > 60), lum = Math.min(255, Math.round(150 + (r + g + b) * 0.22));
      place.data.set(water ? [lum, lum, lum, 255] : [0, 0, 0, 0], i);
      continue;
    }
    if (dye === 'pine' || dye === 'willow') { // 잎만: 소나무는 검푸르게, 버드나무는 연하게
      if (g > r + 6 && g > b + 6) place.data.set(dye === 'pine' ? [Math.round(r * 0.45), Math.round(g * 0.62), Math.round(b * 0.7 + g * 0.18)] : [Math.round(r * 0.8 + g * 0.12), Math.min(255, Math.round(g * 1.02)), Math.round(b * 0.7 + g * 0.35)], i);
      continue;
    }
    if (r <= g + 20 || b < g - 40) continue; // 분홍 꽃잎만 (잎과 노란 꽃술은 그대로)
    place.data.set(dye === 'gold' ? [Math.min(255, r + 15), Math.min(255, Math.round(r * 0.45 + g * 0.6)), Math.round(g * 0.35)] : [r, g, b].map((c) => Math.round(c * 0.4 + 255 * 0.55)), i);
  }
}
save('place', place, PLACE);
/** 조각을 1/16칸까지 맞춰 그림에 겹친다. own = 파일 이름이 빈 조각이 쓰는 시트 */
const paste = (out, parts, own) => {
  for (const [file, sx, sy, pw, ph, dx, dy, flip] of parts) {
    const src = file ? pack(file) : own, [px, py, qx, qy] = [sx, sy, dx, dy].map((v) => Math.round(v * T));
    for (let y = 0; y < Math.round(ph * T); y++) for (let x = 0; x < Math.round(pw * T); x++) if (qx + x >= 0 && qy + y >= 0 && qx + x < out.width && qy + y < out.height && px + x < src.width && py + y < src.height) dot(src, px + (flip ? Math.round(pw * T) - 1 - x : x), py + y, out, qx + x, qy + y);
  }
};
/** 눈 덮인 지붕은 눈밭과 색이 같아 묻힌다. 바깥과 닿은 흰 점을 그늘색으로 눌러 테두리를 낸다 */
const edge = (png) => {
  const { width: w, height: h, data } = png, bare = (x, y) => x < 0 || y < 0 || x >= w || y >= h || !data[(y * w + x) * 4 + 3], rim = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (data[i + 3] && Math.min(data[i], data[i + 1], data[i + 2]) > 150 && (bare(x - 1, y) || bare(x + 1, y) || bare(x, y - 1))) rim.push(i);
  }
  for (const i of rim) data.set([112, 128, 140], i);
};
/** 집 한 채를 평소·눈 두 장으로 */
const buildHouse = (h, name) => HOUSE_PACKS[h.pack].forEach((file, snow) => {
  const { rows, parts } = housePlan(h), out = blank((h.w + 1) * T, rows * T);
  paste(out, parts, pack(file + h.v));
  if (snow) edge(out);
  save(`${name}${snow ? '-snow' : ''}`, out, PLACE);
});
MANA_HOUSES.forEach((h, k) => buildHouse(h, `house${k}`));
WILD_HOUSES.forEach((h, k) => buildHouse(h, `wild${k}`));
for (const w of BARN_WIDTHS) { const coop = sheets.get(`@${BARN_ART[w]}`); save(`barn${w}`, coop, PLACE); save(`barn${w}-snow`, snowy(coop, Math.ceil(coop.height / T), sheets.get(`@${BARN_ART[w].replace('v4', 'v1')}`)), PLACE); }
for (const b of BIGS) {
  const { name, w, h, parts, snowRows = 0 } = b;
  const out = blank(w * T, h * T);
  paste(out, parts);
  // 왕실 정원 팩의 형광 연두 생울타리는 마을 풀빛에 맞춰 가라앉힌다
  if (name === 'garden') for (let i = 0; i < out.data.length; i += 4) {
    const [r, g, b] = out.data.subarray(i, i + 3);
    if (g > r + 20 && g > b + 20) out.data.set([Math.round(r * 0.55 + g * 0.12), Math.round(g * 0.66), Math.round(b * 0.6 + g * 0.1)], i);
  }
  save(bigFile(b), out, PLACE);
  let guide = out;
  if (/^h\dv4$/.test(b.art ?? '')) paste(guide = blank(w * T, h * T), parts.map(([sheet, ...at]) => [sheet.replace('v4', 'v1'), ...at]));
  save(`${bigFile(b)}-snow`, snowy(out, snowRows, guide), PLACE);
}
// 방앗간 물레바퀴: 네 장을 가로로 늘어놓는다
{
  const { size: n, frames, sheet: [file, sx, sy] } = WHEEL, out = blank(n * T * frames, n * T);
  copy(pack(file), [sx, sy, n * frames, n], out, 0, 0);
  save('wheel', out, PLACE);
}
// 말: 털빛마다 몸통 줄과 머리 줄, 그림자와 망아지 (render/manaHorse.ts)
{
  const C = HORSE_CELL, out = blank(HORSE_SHEET.w, HORSE_SHEET.h), rows = HORSE_ROWS.length;
  const put = (file, sx, sy, n, col, row, dx = 0, dy = 0) => { const src = pack(file); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) dot(src, sx + x, sy + y, out, col * C + dx + x, row * C + dy + y); };
  HORSE_COATS.forEach((v, k) => ['bottom', 'top'].forEach((part, layer) => HORSE_ROWS.forEach((cells, r) => cells.forEach((cell, col) => put(`Hardy Horse 1.1/hardy horse ${part} v${String(v).padStart(2, '0')}`, (cell % 16) * C, (cell >> 4) * C, C, col, (k * 2 + layer) * rows + r)))));
  for (let k = 0; k < 4; k++) put('Hardy Horse 1.1/hardy horse extras 32x32', k * 32, 0, 32, SHADE_COL + k, 3, 16, 32);
  FOAL_CELLS.forEach((cell, k) => put('Friendly Foal 1.1/foal v01', cell * C, 0, C, FOAL_COL + k, 3));
  save('horses', out, PLACE);
}
// 호수의 생물: Time Fantasy Animals 1·2 (render/manaLake.ts)
{
  const out = blank(LAKE_SHEET.w, LAKE_SHEET.h);
  for (const [file, [sx, sy, w, h], [dx, dy]] of LAKE_CUTS) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dot(pack(file), sx + x, sy + y, out, dx + x, dy + y);
  save('lake', out, PLACE);
}
// 학교 닭장의 닭과 병아리 (render/manaHens.ts)
{
  const out = blank(HEN_SHEET.w, HEN_SHEET.h);
  for (const [file, [sx, sy, w, h], [dx, dy]] of HEN_CUTS) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dot(pack(file), sx + x, sy + y, out, dx + x, dy + y);
  save('hens', out, PLACE);
}
// 가축·들짐승·뒤틀린 자: Time Fantasy Animals·Monsters·Wolfpack (render/manaBeast.ts)
{
  const out = blank(BEAST_SHEET.w, BEAST_SHEET.h);
  for (const [file, [sx, sy, w, h], [dx, dy]] of BEAST_CUTS) {
    const src = pack(file);
    if (sx + w > src.width || sy + h > src.height) throw new Error(`${file}: 조각이 원본 밖이다`);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dot(src, sx + x, sy + y, out, dx + x, dy + y);
  }
  save('beasts', out, PLACE);
}
// 날씨: 비·눈·번개·튀는 물방울은 Weather Effects, 날리는 낱잎은 가을·봄 숲 팩 (render/weather.ts)
{
  const out = blank(WEATHER_SIZE.w, WEATHER_SIZE.h);
  const put = (file, [sx, sy, w, h], [dx, dy]) => { const src = pack(file); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dot(src, sx + x, sy + y, out, dx + x, dy + y); };
  const FX_PACK = 'Weather Effects 2.0/weather effects,';
  for (const [name, file, w, h] of [
    ['rainLight', 'rain light anim 32x128', 256, 128], ['rainHeavy', 'rain heavy anim 32x128', 256, 128], ['snowLight', 'snow light anim 32x128', 256, 128], ['snowHeavy', 'snow heavy anim 32x128', 256, 128],
    ['bolt', 'lightning full 32x128', 64, 128], ['boltRepeat', 'lightning repeatable 32x80', 64, 80], ['splash', 'rain impact anim 16x16', 128, 16],
  ]) put(`${FX_PACK} ${file}`, [0, 0, w, h], WEATHER_ART[name]);
  const [lx, ly] = WEATHER_ART.leaves;
  ['Autumn Forest 4.3a/autumn sheets/autumn forest (leaves)', 'Spring Forest 4.3a/spring sheets/spring forest'].forEach((file, k) => [4, 9, 12].forEach((col, n) => {
    // 칸 안에서 치우친 잎을 한가운데로 옮긴다 (제자리에서 돌게)
    const src = pack(file), xs = [], ys = [];
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (src.data[((16 * T + y) * src.width + col * T + x) * 4 + 3]) { xs.push(x); ys.push(y); }
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)], [w, h] = [Math.max(...xs) - x0 + 1, Math.max(...ys) - y0 + 1];
    put(file, [col * T + x0, 16 * T + y0, w, h], [lx + (k * 3 + n) * T + ((T - w) >> 1), ly + ((T - h) >> 1)]);
  }));
  save('weather', out, PLACE);
}
// 화면 창틀·버튼·막대, 16점 아이콘, 영문·숫자 글꼴 (ui/manaUi.ts)
{
  const out = blank(UI_SHEET_W, UI_SHEET_H);
  for (const [name, { file, at: [sx, sy, w, h] }] of Object.entries(UI_CUTS)) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dot(pack(file), sx + x, sy + y, out, UI_AT[name][0] + x, UI_AT[name][1] + y);
  save('ui', out, PLACE);
  const icons = blank(ICON_COLS * T, ICON_SHEET_H), beasts = read(join(PLACE, 'beasts.png'));
  for (const [id, src] of Object.entries(ICONS)) {
    const [from, sx, sy] = src[0] === '@' ? [place, ATLAS[src[1]][0] * T, ATLAS[src[1]][1] * T] : src[0] === '@beasts' ? [beasts, src[1], src[2]] : [pack(src[0]), src[1] * T, src[2] * T];
    if (sx + T > from.width || sy + T > from.height) throw new Error(`${id} 아이콘이 원본 밖이다`);
    let dots = 0;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { dots += from.data[((sy + y) * from.width + sx + x) * 4 + 3] ? 1 : 0; dot(from, sx + x, sy + y, icons, ICON_AT[id][0] + x, ICON_AT[id][1] + y); }
    if (!dots) throw new Error(`${id} 아이콘 칸이 비었다`);
    const { tint, over } = (src[0][0] !== '@' && src[3]) || {}, [ax, ay] = ICON_AT[id];
    if (tint) for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const k = ((ay + y) * icons.width + ax + x) * 4, [r, g, b] = icons.data.subarray(k, k + 3), light = (r * 0.3 + g * 0.59 + b * 0.11) / 150;
      tint.forEach((v, c) => { icons.data[k + c] = Math.min(255, Math.round(v * light)); });
    }
    if (over) {
      const [file, ox, oy, dx, dy] = over, top = pack(file);
      for (let y = 0; y < T - dy; y++) for (let x = 0; x < T - dx; x++) dot(top, ox * T + x, oy * T + y, icons, ax + dx + x, ay + dy + y);
    }
  }
  save('icons', icons, PLACE);
  const { w, h, base, from, to } = FONT_CELL, font = blank((to - from + 1) * w, FONT_FILES.length * h);
  FONT_FILES.forEach((file, row) => {
    const glyph = pixelFont(join(SEED, 'packs', `${file}.ttf`));
    const on = (cp, x, y) => font.data.fill(255, ((row * h + y) * font.width + (cp - from) * w + x) * 4, ((row * h + y) * font.width + (cp - from) * w + x) * 4 + 4);
    for (let cp = from; cp <= to; cp++) {
      const g = glyph(cp);
      if (!g) continue; // 글꼴에 없는 글자는 갈무리로 쓴다
      if (g.xo < 0 || g.xo + g.w > w || g.dw > w || base - g.top < 1 || base - g.top + g.h > h) throw new Error(`${file}: '${String.fromCodePoint(cp)}'가 칸보다 크다`);
      for (let x = 0; x < g.dw; x++) on(cp, x, 0);
      const erased = FONT_ERASE[row][String.fromCodePoint(cp)] ?? [];
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.on(x, y) && !erased.some(([a, b]) => a === x && b === y)) on(cp, g.xo + x, base - g.top + y);
    }
  });
  save('font', font, PLACE);
}
console.log(`땅·소품 조각 ${Object.keys(CUTS).length}개, 집 ${MANA_HOUSES.length + WILD_HOUSES.length}채와 축사 × 2, 큰 건물 ${BIGS.length}개 × 2 → mana-seed/place/`);
console.log(`사람 조각 ${Object.keys(PARTS).length}장, 동작 칸 ${CELLS.length}개, 도구·효과 ${FX.length}개, NPC ${FOLK_LIST.length}벌 → mana-seed/people/`);
