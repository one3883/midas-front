// 광장마을 지도에서 서로 겹친 나무를 지운다. 사용: node scripts/remove-overlapping-trees.mjs [--dry]
//
// 나무 하나 = 타일셋의 나무 그림 한 벌을 지도 한 자리에 찍은 것이다. 지도 칸 (x, y)에 타일셋 칸 (tx, ty)가
// 있으면 (x - tx, y - ty)가 그 나무를 찍은 자리이므로, 같은 자리를 가진 칸을 한 나무로 묶는다.
// 두 나무의 그림이 한 픽셀이라도 겹치면 큰 나무를 남기고 작은 나무를 지운다.
// 지운 나무의 그림자(`나무 그림자`)와 밑동 충돌(`충돌`)도 함께 지운다. 남은 나무의 밑동은 건드리지 않는다.
// 지운 뒤에는 종이 지도 그림을 다시 뽑는다: node scripts/build-paper-map.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const TMX = join(repo, '등잔주-Tiled', '등잔주-광장마을.tmx');
const ART = join(repo, 'Minifantasy-as');
const dry = process.argv.includes('--dry');
const [W, H] = readFileSync(TMX, 'utf8').match(/<map\b[^>]*\bwidth="(\d+)"[^>]*\bheight="(\d+)"/).slice(1).map(Number);

let src = readFileSync(TMX, 'utf8');
const L = {};
for (const m of src.matchAll(/<layer id="[0-9]+" name="([^"]+)"[^>]*><data encoding="csv">([^]*?)<\/data>/g)) {
  L[m[1]] = m[2].trim().split(/[^0-9]+/).map(Number);
}
const firstgid = (name) => Number(src.match(new RegExp(`<tileset firstgid="([0-9]+)" name="${name}"`))[1]);

const png = (p) => PNG.sync.read(readFileSync(join(ART, p)));
const plains = png('Minifantasy_Plants_&_Foliage_v1.0/Minifantasy_Plants_&_Foliage_Assets/Plains_And_Forests/Forgotten_Plains.png');
const shadowImg = png('Minifantasy_Plants_&_Foliage_v1.0/Minifantasy_Plants_&_Foliage_Assets/Plains_And_Forests/_Shadow.png');
const props = png('Minifantasy_ForgottenPlains_v3.6_Commercial_Version/Minifantasy_ForgottenPlains_Assets/props/Minifantasy_ForgottenPlainsProps.png');

const alpha = (img, cols, tile, px, py) =>
  img.data[(((Math.floor(tile / cols) * 8 + py) * img.width) + (tile % cols) * 8 + px) * 4 + 3] > 0;
const filled = (img, cols, tile) => {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (alpha(img, cols, tile, x, y)) return true;
  return false;
};

// 나무 그림 틀. F: 숲과 꽃밭 타일셋(62칸 너비)의 큰 나무 네 크기 × 잎/마른 가지, P: 들판 소품의 작은 나무.
// trunk는 밑동 충돌 칸(틀 안 좌표와 gid)이다.
const FG = firstgid('숲과 꽃밭'), PG = firstgid('Minifantasy_ForgottenPlainsProps'), SG = firstgid('나무 그림자');
const TEMPLATES = [];
const XR = [[0, 17], [18, 29], [30, 37], [38, 45]];
const TRUNKS = [[[9, 23, 210]], [[23, 21, 209], [24, 21, 209], [23, 22, 209], [24, 22, 209]], [[33, 22, 209], [34, 22, 209]], [[40, 22, 209]]];
for (const [r0, r1] of [[15, 25], [26, 33]]) XR.forEach(([x0, x1], k) => {
  const tiles = [];
  for (let y = r0; y <= r1; y++) for (let x = x0; x <= x1; x++) if (filled(plains, 62, y * 62 + x)) tiles.push(y * 62 + x);
  TEMPLATES.push({ img: plains, cols: 62, first: FG, tiles, trunk: r0 === 15 ? TRUNKS[k] : [], shadow: true });
});
TEMPLATES.push({ img: props, cols: 22, first: PG, tiles: [19, 20, 21, 41, 42, 43, 63, 64, 65, 86, 87], trunk: [[20, 3, 210]], shadow: false });
const owner = new Map();
TEMPLATES.forEach((t, i) => t.tiles.forEach((tile) => owner.set(t.first + tile, i)));

// 나무 찾기
const LAYERS = ['숲 뒤줄', '숲 가운데줄', '숲 앞줄', '나무와 들꽃'];
const trees = [], byKey = new Map();
for (const layer of LAYERS) L[layer].forEach((g, cell) => {
  const ti = owner.get(g);
  if (ti === undefined) return;
  const t = TEMPLATES[ti], tile = g - t.first;
  const ox = (cell % W) - (tile % t.cols), oy = Math.floor(cell / W) - Math.floor(tile / t.cols);
  const key = `${layer}|${ti}|${ox},${oy}`;
  if (!byKey.has(key)) { byKey.set(key, trees.length); trees.push({ layer, ti, ox, oy }); }
});
const at = (tr, tx, ty) => {
  const x = tr.ox + tx, y = tr.oy + ty;
  return x < 0 || x >= W || y < 0 || y >= H ? -1 : y * W + x;
};
const size = (tr) => TEMPLATES[tr.ti].tiles.length;

// 픽셀 겹침
const occ = new Map();
trees.forEach((tr, j) => {
  const t = TEMPLATES[tr.ti];
  for (const tile of t.tiles) {
    const c = at(tr, tile % t.cols, Math.floor(tile / t.cols));
    if (c < 0) continue;
    if (!occ.has(c)) occ.set(c, []);
    occ.get(c).push([j, tile]);
  }
});
const nb = trees.map(() => new Set());
for (const list of occ.values()) for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
  const [ja, ta] = list[a], [jb, tb] = list[b];
  const A = TEMPLATES[trees[ja].ti], B = TEMPLATES[trees[jb].ti];
  let hit = false;
  for (let y = 0; y < 8 && !hit; y++) for (let x = 0; x < 8; x++) {
    if (alpha(A.img, A.cols, ta, x, y) && alpha(B.img, B.cols, tb, x, y)) { hit = true; break; }
  }
  if (hit) { nb[ja].add(jb); nb[jb].add(ja); }
}

// 큰 나무부터 남긴다
const keep = new Set(), drop = new Set();
trees.map((_, j) => j).sort((a, b) => size(trees[b]) - size(trees[a]) || a - b)
  .forEach((j) => ([...nb[j]].some((k) => keep.has(k)) ? drop : keep).add(j));
console.log(`나무 ${trees.length}그루, 겹친 나무 ${nb.filter((s) => s.size).length}그루, 지울 나무 ${drop.size}그루`);
if (dry || drop.size === 0) process.exit(0);

const keptTrunk = new Set();
for (const j of keep) for (const [x, y] of TEMPLATES[trees[j].ti].trunk) keptTrunk.add(at(trees[j], x, y));
const cleared = new Set(), shadowCleared = new Set();
for (const j of drop) {
  const tr = trees[j], t = TEMPLATES[tr.ti], lay = L[tr.layer];
  for (const tile of t.tiles) {
    const c = at(tr, tile % t.cols, Math.floor(tile / t.cols));
    if (c >= 0 && lay[c] === t.first + tile) { lay[c] = 0; cleared.add(`${tr.layer}|${c}`); }
    if (t.shadow && c >= 0 && L['나무 그림자'][c] === SG + tile) { L['나무 그림자'][c] = 0; shadowCleared.add(c); }
  }
  for (const [x, y, g] of t.trunk) {
    const c = at(tr, x, y);
    if (c >= 0 && L['충돌'][c] === g && !keptTrunk.has(c)) L['충돌'][c] = 0;
  }
}
// 지운 나무에 가려 덮어쓰였던 남은 나무의 칸과 그림자를 되살린다
for (const j of keep) {
  const tr = trees[j], t = TEMPLATES[tr.ti];
  for (const tile of t.tiles) {
    const c = at(tr, tile % t.cols, Math.floor(tile / t.cols));
    if (c < 0) continue;
    if (cleared.has(`${tr.layer}|${c}`) && L[tr.layer][c] === 0) L[tr.layer][c] = t.first + tile;
    if (t.shadow && shadowCleared.has(c) && L['나무 그림자'][c] === 0 && filled(shadowImg, 62, tile)) L['나무 그림자'][c] = SG + tile;
  }
}

for (const name of [...LAYERS, '나무 그림자', '충돌']) {
  const re = new RegExp(`(<layer id="[0-9]+" name="${name}"[^>]*><data encoding="csv">)([^]*?)(</data>)`);
  src = src.replace(re, (_, open, body, close) => {
    let i = 0;
    return open + body.replace(/[0-9]+/g, () => String(L[name][i++])) + close;
  });
}
writeFileSync(TMX, src);
console.log('저장했다. 전체 지도 그림을 다시 뽑는다.');
