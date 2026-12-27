// 광장마을 tmx에서 종이 지도 그림을 만든다. 사용: node scripts/build-paper-map.mjs
// 게임 메뉴 [지도]가 이 그림을 쓴다(ui/townMap.ts). 타일 그림을 줄인 것이 아니라 길·건물·물·숲만 골라 손으로 그린 듯 칠한다.
// 지대(type district)마다 옅은 물감을 깔고 경계를 잉크 점선으로 긋는다. 채집 기호·범례·이름은 그림이 아니라 ui/townMap.ts가 얹는다.
// 지도(tmx)를 고친 뒤 다시 돌린다. 결과: 등잔주-Tiled/등잔주-광장마을-지도.png
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { PLAN_WALLS } from '../src/game/map/townPlan.ts';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '..', '..', '등잔주-Tiled');
const src = readFileSync(join(dir, '등잔주-광장마을.tmx'), 'utf8');
const [, mw, mh] = src.match(/<map\b[^>]*\bwidth="(\d+)"[^>]*\bheight="(\d+)"/);
const W = Number(mw), H = Math.min(Number(mh), 240), S = 4, T = 8; // 지도 한 칸 = 그림 4px (야외 0..239만 그린다), tmx 한 칸 = 8px
const L = {};
for (const m of src.matchAll(/<layer id="[0-9]+" name="([^"]+)"[^>]*><data encoding="csv">([^]*?)<\/data>/g)) {
  L[m[1]] = m[2].trim().split(/[^0-9]+/).map(Number);
}
const sets = [...src.matchAll(/<tileset firstgid="([0-9]+)" name="([^"]+)"/g)].map((m) => ({ first: Number(m[1]), name: m[2] }));
/** 이 그림 번호가 속한 타일셋 이름 */
const setOf = (g) => { const id = g & 0x1fffffff; let s = null; for (const t of sets) if (id >= t.first) s = t; return s?.name; };
const objects = [...src.matchAll(/<object\b([^>]*?)\/?>/g)].map((m) => {
  const a = {};
  for (const k of m[1].matchAll(/(\w+)="([^"]*)"/g)) a[k[1]] = k[2];
  return a;
});
const ofType = (t) => objects.filter((o) => o.type === t);
const gid = (name) => Number(src.match(new RegExp(`<tileset firstgid="([0-9]+)" name="${name}"`))[1]);
const PLAINS = gid('숲과 꽃밭'), PROPS = gid('Minifantasy_ForgottenPlainsProps');
const SMALL_TREE = new Set([19, 20, 21, 41, 42, 43, 63, 64, 65].map((t) => PROPS + t)); // 잎 부분만

// 지대: 성벽 마을이 먼저, 그다음 바깥 네 지대. 어느 네모에도 안 드는 틈은 가까운 쪽으로 붙인다
const districts = ofType('district').map((o) => ({ name: o.name, x: o.x / T, y: o.y / T, w: o.width / T, h: o.height / T }));
const TOWN = '성벽 마을';
const district = new Int8Array(W * H).fill(-1);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const order = [...districts.filter((d) => d.name === TOWN), ...districts.filter((d) => d.name !== TOWN)];
  let d = order.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  if (!d) {
    const outer = districts.filter((r) => r.name !== TOWN);
    const dist = (r) => Math.max(r.x - x, 0, x - (r.x + r.w - 1)) + Math.max(r.y - y, 0, y - (r.y + r.h - 1));
    d = outer.reduce((a, b) => (dist(b) < dist(a) ? b : a), outer[0]);
  }
  district[y * W + x] = districts.indexOf(d);
}
/** 지대 물감 (성벽 마을은 종이 그대로). 정하라고 맡긴 색: 바이킹 회청, 요정 청록·보라, 가을빛 주황, 고대 단풍 숲 짙은 초록 */
const TINT = { '바이킹 영지': [128, 150, 170], '요정의 심연': [126, 120, 176], '가을빛 구릉': [226, 150, 78], '고대 단풍 숲': [52, 100, 56] };
const tintOf = (i) => TINT[districts[district[i]]?.name];

// 칸 종류
const K = { GRASS: 0, WALL: 1, WATER: 2, ROAD: 3, COURT: 4, FIELD: 5, BUILDING: 6, PROP: 7, TREE: 8, ROCK: 9, CAVE: 10, HILL: 11, WASTE: 12, SWAMP: 13, POOL: 14 };
const setRange = (name) => {
  const m = src.match(new RegExp(`<tileset firstgid="([0-9]+)" name="${name}"[^>]*tilecount="([0-9]+)"`));
  return m ? [Number(m[1]), Number(m[1]) + Number(m[2])] : [0, 0];
};
const inRange = (g, [a, b]) => g >= a && g < b;
const DESERT = setRange('Minifantasy_DesolateDesertTiles'), SWAMPSET = setRange('늪');
const CAVE_FLOOR = new Set([77, 78, 79]); // 잊힌 평원 맨 흙 (동굴 바닥)
// 잊힌 평원 돌 절벽 판(열 24~30, 줄 15~21)
const isHill = (g) => g > 0 && g < 1588 && (g - 1) % 69 >= 24 && (g - 1) % 69 <= 30 && Math.floor((g - 1) / 69) >= 15;
const isTree = (g) => {
  if (SMALL_TREE.has(g)) return true;
  const t = g - PLAINS;
  if (t < 0 || t >= 62 * 34) return false;
  const x = t % 62, y = Math.floor(t / 62);
  return y >= 15 && y <= 21 && x < 46; // 잎이 달린 윗부분만 숲으로 칠한다(뿌리·마른 가지 제외)
};

/** 한 층에서 이어진 덩어리(상하좌우)마다 fn(칸 목록)을 부른다 */
function eachBlob(layer, fn) {
  const seen = new Uint8Array(W * H);
  for (let s = 0; s < W * H; s++) {
    if (!layer[s] || seen[s]) continue;
    const cells = [s];
    seen[s] = 1;
    for (let q = 0; q < cells.length; q++) {
      const cx = cells[q] % W, cy = Math.floor(cells[q] / W);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy, n = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[n] || !layer[n]) continue;
        seen[n] = 1;
        cells.push(n);
      }
    }
    fn(cells);
  }
}

// 건물 층: 문(type door)이 붙은 덩어리만 진짜 건물이다. 남동 숲의 큰 나무 수관도 이 층에 그려져 있어(계절 남동 숲 시트) 숲으로 칠하고,
// 문 없는 성벽·울타리·폐허는 돌담으로 칠한다
const doorNear = new Uint8Array(W * H);
for (const o of ofType('door')) {
  const dx = Math.floor(o.x / T), dy = Math.floor(o.y / T);
  for (let y = dy - 3; y <= dy + 3; y++) for (let x = dx - 3; x <= dx + 3; x++) if (x >= 0 && y >= 0 && x < W && y < H) doorNear[y * W + x] = 1;
}
// 성벽·울타리는 문 달린 건물과 한 덩어리로 붙어 있다. 그래서 덩어리를 깎아(5×5 열림) 두꺼운 몸통만 남기고,
// 그 몸통 가운데 문이 붙은 것만 건물로 친다. 깎여 나간 얇은 벽과 문 없는 몸통은 돌담이다
const struct = L['건물과 풍차'];
const has = (m, x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x] > 0;
const eroded = new Uint8Array(W * H), opened = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let all = true;
  for (let dy = -2; dy <= 2 && all; dy++) for (let dx = -2; dx <= 2 && all; dx++) all = has(struct, x + dx, y + dy);
  eroded[y * W + x] = all ? 1 : 0;
}
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!struct[y * W + x]) continue;
  let any = false;
  for (let dy = -2; dy <= 2 && !any; dy++) for (let dx = -2; dx <= 2 && !any; dx++) any = has(eroded, x + dx, y + dy);
  opened[y * W + x] = any ? 1 : 0;
}
const structKind = new Int8Array(W * H).fill(-1);
eachBlob(struct, (cells) => {
  const count = {};
  for (const c of cells) { const n = setOf(struct[c]); count[n] = (count[n] ?? 0) + 1; }
  const main = Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
  for (const c of cells) structKind[c] = main === '계절 남동 숲' ? K.TREE : K.WALL;
});
// 문(3칸 안)이 닿은 두꺼운 몸통은 건물. 몸통이 없을 만큼 작은 집(문이 붙은 작은 덩어리)도 통째로 건물
eachBlob(opened, (cells) => {
  if (cells.some((c) => doorNear[c])) for (const c of cells) structKind[c] = K.BUILDING;
});
eachBlob(struct, (cells) => {
  if (cells.length <= 120 && cells.some((c) => doorNear[c]) && !cells.some((c) => opened[c])) for (const c of cells) structKind[c] = K.BUILDING;
});
/** 새 성벽과 남문 (townPlan.ts). tmx에는 소품 층으로 적혀 있다 */
const onTownWall = (x, y) => PLAN_WALLS.some(([ax, ay, w, h]) => x >= ax && y >= ay && x < ax + w && y < ay + h);
// 소품 층: 성 밖의 뭉툭한 덩어리(요정 심연의 보라 나무, 남서 구릉의 덤불)는 숲이다. 가늘거나 작은 것(울타리·우물·통)은 소품
const propKind = new Int8Array(W * H).fill(-1);
// 성벽은 옆 숲과 한 덩어리로 묶이지 않게 먼저 뺀다
const loose = L['울타리·우물·장터'].map((g, i) => (onTownWall(i % W, Math.floor(i / W)) ? 0 : g));
eachBlob(loose, (cells) => {
  const xs = cells.map((c) => c % W), ys = cells.map((c) => Math.floor(c / W));
  const bw = Math.max(...xs) - Math.min(...xs) + 1, bh = Math.max(...ys) - Math.min(...ys) + 1;
  const inTown = cells.every((c) => districts[district[c]]?.name === TOWN);
  const k = !inTown && cells.length >= 6 && Math.min(bw, bh) >= 3 ? K.TREE : K.PROP;
  for (const c of cells) propKind[c] = k;
});
for (let i = 0; i < W * H; i++) if (onTownWall(i % W, Math.floor(i / W))) propKind[i] = K.WALL;
// 큰 나무(type bigTree, 게임이 따로 그리는 단풍나무·고목): 수관 네모를 숲으로 친다
const bigCanopy = new Uint8Array(W * H);
for (const o of ofType('bigTree')) {
  const x0 = Math.floor(o.x / T), y0 = Math.floor(o.y / T), x1 = Math.ceil((+o.x + +o.width) / T), y1 = Math.ceil((+o.y + +o.height) / T) - 1;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (x >= 0 && y >= 0 && x < W && y < H) bigCanopy[y * W + x] = 1;
}
// 동쪽 광산(type mine): 파헤친 바닥은 흙빛(CAVE), 둘레 바위와 광맥 칸은 바위(ROCK)로 칠해 숲 속 빈터와 구별한다
const mineCell = new Uint8Array(W * H);
for (const o of ofType('mine')) {
  const x0 = Math.floor(o.x / T), y0 = Math.floor(o.y / T), x1 = x0 + Math.round(o.width / T), y1 = y0 + Math.round(o.height / T);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (x >= 0 && y >= 0 && x < W && y < H) mineCell[y * W + x] = 1;
}

// 남서 지역의 숲은 게임이 따로 그린다. 칸 자료(southwest-cells.txt, 첫 줄 y=102)의 T가 나무다
const southwest = readFileSync(join(here, 'southwest-cells.txt'), 'utf8').split(/\r?\n/);
const kind = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) {
  const tree = ['숲 뒤줄', '숲 가운데줄', '숲 앞줄', '나무와 들꽃'].some((n) => isTree(L[n][i]));
  const ground = L['초지'][i], court = L['광장과 뜰'][i], blocked = L['충돌'][i] > 0 && !tree;
  kind[i] = L['미다스 강과 강기슭'][i] ? K.WATER
    : mineCell[i] ? (propKind[i] >= 0 || structKind[i] >= 0 || L['충돌'][i] > 0 ? K.ROCK : L['흙길'][i] ? K.ROAD : K.CAVE)
    : southwest[Math.floor(i / W) - 102]?.[i % W] === 'T' ? K.TREE
    : structKind[i] >= 0 ? structKind[i]
    : propKind[i] >= 0 ? propKind[i]
    : L['경작지'][i] ? K.FIELD
    : blocked && inRange(ground, SWAMPSET) ? K.POOL
    : blocked && court ? K.ROCK
    : CAVE_FLOOR.has(ground) ? K.CAVE
    : isHill(court) ? K.HILL
    : court ? K.COURT
    : L['흙길'][i] ? K.ROAD
    : tree || bigCanopy[i] ? K.TREE
    : inRange(ground, SWAMPSET) ? K.SWAMP
    : inRange(ground, DESERT) ? K.WASTE
    : K.GRASS;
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
  paper: [233, 218, 178], ink: [74, 56, 38], grass: [214, 206, 156],
  water: [98, 140, 182], waterDeep: [70, 110, 160], road: [176, 128, 82], roadEdge: [128, 88, 54],
  court: [200, 186, 152], field: [190, 160, 104], fieldLine: [140, 104, 60], building: [150, 82, 62],
  roof: [176, 104, 76], prop: [120, 92, 64], tree: [96, 136, 76], treeDark: [62, 98, 54],
  wall: [138, 130, 118], wallDark: [104, 96, 86],
  rock: [92, 84, 78], cave: [150, 112, 78], hill: [176, 178, 140], waste: [214, 170, 112], swamp: [146, 160, 116], pool: [118, 126, 88],
};
const img = new PNG({ width: W * S, height: H * S });
const put = (px, py, c, a = 1) => {
  const o = (py * img.width + px) * 4;
  for (let k = 0; k < 3; k++) img.data[o + k] = Math.round(img.data[o + k] * (1 - a) + c[k] * a);
  img.data[o + 3] = 255;
};

for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const k = at(x, y), tint = tintOf(y * W + x);
  for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
    const px = x * S + sx, py = y * S + sy, n = noise(px, py);
    // 바탕은 늘 종이, 그 위에 지대 물감
    put(px, py, C.paper);
    if (tint) put(px, py, tint, 0.3);
    const edgeL = sx === 0, edgeR = sx === S - 1, edgeT = sy === 0, edgeB = sy === S - 1;
    const border = (other) => (edgeL && at(x - 1, y) !== other) || (edgeR && at(x + 1, y) !== other)
      || (edgeT && at(x, y - 1) !== other) || (edgeB && at(x, y + 1) !== other);
    if (k === K.GRASS || k === K.TREE) {
      if (!tint) put(px, py, C.grass, 0.55 + n * 0.15);
      else if (n < 0.06) put(px, py, C.ink, 0.12);
      if (treeAt(px, py)) {
        const edge = !treeAt(px - 1, py) || !treeAt(px + 1, py) || !treeAt(px, py - 1) || !treeAt(px, py + 1);
        put(px, py, edge || n < 0.2 ? C.treeDark : C.tree, edge ? 1 : 0.85);
      }
    }
    else if (k === K.WATER) {
      put(px, py, (py + Math.floor(px / 6)) % 7 === 0 ? C.waterDeep : C.water, 0.95);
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
    } else if (k === K.WALL) {
      put(px, py, (px + py) % 4 === 0 ? C.wallDark : C.wall, 0.95);
      if (border(K.WALL)) put(px, py, C.ink, 0.9);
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
      if (!tint) put(px, py, C.grass, 0.55);
      if (n < 0.5) put(px, py, C.prop, 0.8);
    }
  }
}

// 바깥 지대끼리의 경계: 잉크 점선 (성벽 마을과는 성벽이 경계라 긋지 않는다)
const outer = (i) => districts[district[i]]?.name !== TOWN;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  if (!outer(i)) continue;
  if (x + 1 < W && outer(i + 1) && district[i + 1] !== district[i]) {
    for (let py = y * S; py < y * S + S; py++) if (py % 4 < 2) put(x * S + S - 1, py, C.ink, 0.55);
  }
  if (y + 1 < H && outer(i + W) && district[i + W] !== district[i]) {
    for (let px = x * S; px < x * S + S; px++) if (px % 4 < 2) put(px, y * S + S - 1, C.ink, 0.55);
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
