// 광장마을 tmx에서 종이 지도 그림을 만든다. 사용: node scripts/build-paper-map.mjs
// 게임 메뉴 [지도]가 이 그림을 쓴다(ui/townMap.ts). 타일 그림을 줄인 것이 아니라 길·건물·물·숲만 골라 손으로 그린 듯 칠한다.
// 지도(tmx)를 고친 뒤 다시 돌린다. 결과: 등잔주-Tiled/등잔주-광장마을-지도.png
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '..', '..', '등잔주-Tiled');
const src = readFileSync(join(dir, '등잔주-광장마을.tmx'), 'utf8');
const [, mw, mh] = src.match(/<map\b[^>]*\bwidth="(\d+)"[^>]*\bheight="(\d+)"/);
const W = Number(mw), H = Math.min(Number(mh), 240), S = 4; // 지도 한 칸 = 그림 4px (야외 0..239만 그린다)
const L = {};
for (const m of src.matchAll(/<layer id="[0-9]+" name="([^"]+)"[^>]*><data encoding="csv">([^]*?)<\/data>/g)) {
  L[m[1]] = m[2].trim().split(/[^0-9]+/).map(Number);
}
const gid = (name) => Number(src.match(new RegExp(`<tileset firstgid="([0-9]+)" name="${name}"`))[1]);
const PLAINS = gid('숲과 꽃밭'), PROPS = gid('Minifantasy_ForgottenPlainsProps');
const SMALL_TREE = new Set([19, 20, 21, 41, 42, 43, 63, 64, 65].map((t) => PROPS + t)); // 잎 부분만

// 칸 종류
const K = { GRASS: 0, WILD: 1, WATER: 2, ROAD: 3, COURT: 4, FIELD: 5, BUILDING: 6, PROP: 7, TREE: 8, ROCK: 9, CAVE: 10, HILL: 11, WASTE: 12, SWAMP: 13, POOL: 14 };
// 바깥 탐험 구역(scripts/build-outskirts.mjs)의 땅: 바위·동굴 바닥·언덕·갈라진 땅·늪
const setRange = (name) => {
  const m = src.match(new RegExp(`<tileset firstgid="([0-9]+)" name="${name}"[^>]*tilecount="([0-9]+)"`));
  return m ? [Number(m[1]), Number(m[1]) + Number(m[2])] : [0, 0];
};
const inRange = (g, [a, b]) => g >= a && g < b;
const DESERT = setRange('Minifantasy_DesolateDesertTiles'), SWAMPSET = setRange('늪');
const CAVE_FLOOR = new Set([77, 78, 79]); // 잊힌 평원 맨 흙 (동굴 바닥)
// 잊힌 평원 돌 절벽 판(열 24~30, 줄 15~21)
const isHill = (g) => g > 0 && g < 1588 && (g - 1) % 69 >= 24 && (g - 1) % 69 <= 30 && Math.floor((g - 1) / 69) >= 15;
const kind = new Uint8Array(W * H);
const isTree = (g) => {
  if (SMALL_TREE.has(g)) return true;
  const t = g - PLAINS;
  if (t < 0 || t >= 62 * 34) return false;
  const x = t % 62, y = Math.floor(t / 62);
  return y >= 15 && y <= 21 && x < 46; // 잎이 달린 윗부분만 숲으로 칠한다(뿌리·마른 가지 제외)
};
for (let i = 0; i < W * H; i++) {
  const x = i % W;
  const tree = ['숲 뒤줄', '숲 가운데줄', '숲 앞줄', '나무와 들꽃'].some((n) => isTree(L[n][i]));
  const ground = L['초지'][i], court = L['광장과 뜰'][i], blocked = L['충돌'][i] > 0 && !tree;
  kind[i] = L['미다스 강과 강기슭'][i] ? K.WATER
    : L['건물과 풍차'][i] ? K.BUILDING
    : L['울타리·우물·장터'][i] ? K.PROP
    : L['경작지'][i] ? K.FIELD
    : blocked && inRange(ground, SWAMPSET) ? K.POOL
    : blocked && court ? K.ROCK
    : CAVE_FLOOR.has(ground) ? K.CAVE
    : isHill(court) ? K.HILL
    : court ? K.COURT
    : L['흙길'][i] ? K.ROAD
    : tree ? K.TREE
    : inRange(ground, SWAMPSET) ? K.SWAMP
    : inRange(ground, DESERT) && x >= 8 ? K.WASTE
    : x < 8 ? K.WILD : K.GRASS;
}
const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : kind[y * W + x]);

// 숲은 칸 단위로 칠하면 네모나므로, 나무 칸마다 원을 찍어 둥근 덩어리로 만든다
const treeMask = new Uint8Array(W * S * H * S);
const R = S * 0.95;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (kind[y * W + x] !== K.TREE) continue;
  const cx = x * S + S / 2, cy = y * S + S / 2;
  for (let py = Math.floor(cy - R); py <= cy + R; py++) for (let px = Math.floor(cx - R); px <= cx + R; px++) {
    if (px < 0 || py < 0 || px >= W * S || py >= H * S) continue;
    if ((px + 0.5 - cx) ** 2 + (py + 0.5 - cy) ** 2 <= R * R) treeMask[py * W * S + px] = 1;
  }
}
const treeAt = (px, py) => px >= 0 && py >= 0 && px < W * S && py < H * S && treeMask[py * W * S + px] === 1;

// 고정된 잡음(같은 지도면 늘 같은 그림)
const noise = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const C = {
  paper: [233, 218, 178], ink: [74, 56, 38], grass: [214, 206, 156], wild: [196, 172, 132],
  water: [136, 166, 170], waterDeep: [112, 144, 152], road: [176, 128, 82], roadEdge: [128, 88, 54],
  court: [200, 186, 152], field: [190, 160, 104], fieldLine: [140, 104, 60], building: [150, 82, 62],
  roof: [176, 104, 76], prop: [120, 92, 64], tree: [118, 140, 86], treeDark: [84, 106, 62],
  rock: [92, 84, 78], cave: [150, 112, 78], hill: [176, 178, 140], waste: [214, 170, 112], swamp: [146, 160, 116], pool: [118, 126, 88],
};
const img = new PNG({ width: W * S, height: H * S });
const put = (px, py, c, a = 1) => {
  const o = (py * img.width + px) * 4;
  for (let k = 0; k < 3; k++) img.data[o + k] = Math.round(img.data[o + k] * (1 - a) + c[k] * a);
  img.data[o + 3] = 255;
};

for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const k = at(x, y);
  for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
    const px = x * S + sx, py = y * S + sy, n = noise(px, py);
    // 바탕은 늘 종이
    put(px, py, C.paper);
    const edgeL = sx === 0, edgeR = sx === S - 1, edgeT = sy === 0, edgeB = sy === S - 1;
    const border = (other) => (edgeL && at(x - 1, y) !== other) || (edgeR && at(x + 1, y) !== other)
      || (edgeT && at(x, y - 1) !== other) || (edgeB && at(x, y + 1) !== other);
    if (k === K.GRASS || k === K.TREE) {
      put(px, py, C.grass, 0.55 + n * 0.15);
      if (treeAt(px, py)) {
        const edge = !treeAt(px - 1, py) || !treeAt(px + 1, py) || !treeAt(px, py - 1) || !treeAt(px, py + 1);
        put(px, py, edge || n < 0.2 ? C.treeDark : C.tree, edge ? 1 : 0.85);
      }
    }
    else if (k === K.WILD) put(px, py, n < 0.1 ? C.ink : C.wild, n < 0.1 ? 0.35 : 0.8);
    else if (k === K.WATER) {
      put(px, py, (py + Math.floor(px / 6)) % 7 === 0 ? C.waterDeep : C.water, 0.9);
      if (border(K.WATER)) put(px, py, C.ink, 0.8);
    } else if (k === K.ROAD) {
      put(px, py, C.road, 0.85);
      if (border(K.ROAD) && at(x - (edgeL ? 1 : 0) + (edgeR ? 1 : 0), y - (edgeT ? 1 : 0) + (edgeB ? 1 : 0)) !== K.COURT) put(px, py, C.roadEdge, 0.9);
    } else if (k === K.COURT) {
      put(px, py, C.court, 0.9);
      if ((px + py) % 8 === 0) put(px, py, C.ink, 0.25);
      if (border(K.COURT) && border(K.ROAD)) put(px, py, C.ink, 0.6);
    } else if (k === K.FIELD) {
      put(px, py, (py % 3 === 0) ? C.fieldLine : C.field, 0.9);
      if (border(K.FIELD)) put(px, py, C.ink, 0.7);
    } else if (k === K.BUILDING) {
      put(px, py, (py % 4 === 0) ? C.building : C.roof, 1);
      if (border(K.BUILDING)) put(px, py, C.ink, 1);
    } else if (k === K.ROCK) {
      put(px, py, (px - py) % 3 === 0 ? C.ink : C.rock, 0.85);
      if (border(K.ROCK)) put(px, py, C.ink, 0.9);
    } else if (k === K.CAVE) {
      put(px, py, C.cave, 0.85);
    } else if (k === K.HILL) {
      put(px, py, C.hill, 0.8);
      if (border(K.HILL) && border(K.ROCK)) put(px, py, C.ink, 0.6);
    } else if (k === K.WASTE) {
      put(px, py, C.waste, 0.75);
      if (noise(px >> 1, py >> 1, 3) < 0.12) put(px, py, C.roadEdge, 0.6); // 갈라진 금
    } else if (k === K.SWAMP) {
      put(px, py, C.swamp, 0.8);
      if (n < 0.08) put(px, py, C.treeDark, 0.5);
    } else if (k === K.POOL) {
      put(px, py, (py + Math.floor(px / 5)) % 6 === 0 ? C.swamp : C.pool, 0.9);
      if (border(K.POOL)) put(px, py, C.ink, 0.7);
    } else if (k === K.PROP) {
      put(px, py, C.grass, 0.55);
      if (n < 0.5) put(px, py, C.prop, 0.8);
    }
  }
}

// 종이 결과 가장자리 그을음
for (let py = 0; py < img.height; py++) for (let px = 0; px < img.width; px++) {
  const dx = Math.min(px, img.width - 1 - px), dy = Math.min(py, img.height - 1 - py);
  const d = Math.min(dx, dy);
  if (d < 28) put(px, py, C.ink, (1 - d / 28) * 0.35);
  if (noise(px, py, 7) < 0.04) put(px, py, C.ink, 0.06);
}

const out = join(dir, '등잔주-광장마을-지도.png');
writeFileSync(out, PNG.sync.write(img));
console.log('저장했다:', out, `${img.width}×${img.height}`);
