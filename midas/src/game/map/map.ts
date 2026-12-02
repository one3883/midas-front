// 등잔주 지도.
//
// 이 파일을 처음 import하는 순간 지도가 한 번 만들어진다 (맨 위에서 바로 실행되는 코드).
// 씨앗 난수 rnd를 쓰므로, 다른 파일이 이보다 먼저 rnd를 쓰면 지도가 달라진다.

import { mulberry32, rnd } from '../core/random';
import type { Building, Pos } from '../core/types';
import { BANK, DOOR, FIELD, FIELD_ROCK, FIELD_STUMP, FIELD_WEEDS, fieldDebris, FLOOR, HOME_FIELD, WELL, RIVER, ROAD, ROCK, SOIL, STALL, STONE, TREE, WALL, WILD } from './tiles';

export const W = 64;
export const H = 60;

/** 칸마다 종류 (tiles.ts의 번호) */
export const tile = new Uint8Array(W * H);
/** 칸마다 그림 변형 번호 (같은 황무지라도 조금씩 다르게 그리려고) */
export const vari = new Uint8Array(W * H);
/** 칸마다 어느 건물에 속하는지 (B 배열 번호, -1이면 건물 아님) */
export const bidA = new Int8Array(W * H).fill(-1);

/** (x, y) → 칸 번호. 지도는 1차원 배열이라 y * 폭 + x로 찾는다 */
export const I = (x: number, y: number) => y * W + x;

/** y줄에서 강이 시작하는 x. 사인 곡선으로 강가를 구불구불하게 만든다 */
export const riverX = (y: number) => 57 + Math.round(Math.sin(y / 5) * 1.5 + Math.sin(y / 11));

/** 기둥의 흙이 깔린 초록 분지 안인지 (타원) */
const villageBasin = (x: number, y: number) => ((x - 30) / 21) ** 2 + ((y - 22) / 15) ** 2 <= 1;

const southBasin = (x: number, y: number) => ((x - 30) / 17) ** 2 + ((y - 44) / 12) ** 2 <= 1;
export const inBasin = (x: number, y: number) => villageBasin(x, y) || southBasin(x, y);

// 새 구역의 지형 난수는 기존 마을 사람을 뽑는 난수와 별도로 쓴다.
const southRandom = mulberry32(413);
// ───────── 1) 땅 깔기: 강, 강가, 분지(기름진 흙), 황무지 ─────────
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = I(x, y);
    const random = y < 44 ? rnd : southRandom;
    vari[i] = Math.floor(random() * 6);
    const rx = riverX(y);
    if (x >= rx) tile[i] = RIVER;
    else if (x === rx - 1) tile[i] = BANK;
    else if (villageBasin(x, y)) tile[i] = SOIL;
    else {
      const r = random();
      tile[i] = r < 0.05 ? ROCK : r < 0.07 ? TREE : WILD;
    }
  }
}

// ───────── 2) 밭, 길, 장터 ─────────
const FIELD_RECTS = [
  [22, 30, 29, 35],
  [33, 33, 43, 37],
  [9, 32, 20, 36],
  [37, 24, 50, 27],
  [44, 12, 51, 17],
  [20, 15, 24, 16],
];
for (const [x0, y0, x1, y1] of FIELD_RECTS) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (tile[I(x, y)] === SOIL) tile[I(x, y)] = FIELD;
}
// 기존 밭의 경계를 정한 뒤 남쪽 분지를 잇는다.
for (let y = 32; y < H; y++) {
  for (let x = 0; x < W; x++) {
    if (southBasin(x, y) && !villageBasin(x, y)) tile[I(x, y)] = SOIL;
  }
}
export const abandonedFields = new Map<number, number>();
const debrisKinds = [FIELD_ROCK, FIELD_WEEDS, FIELD_STUMP];
for (const [left, top, width] of [[24, 44, 6], [33, 47, 5]]) {
  for (let y = top; y < top + 4; y++) {
    for (let x = left; x < left + width; x++) {
      const i = I(x, y);
      const kind = debrisKinds[vari[i] % debrisKinds.length];
      tile[i] = kind;
      abandonedFields.set(i, kind);
    }
  }
}
for (let x = 0; x <= riverX(24) - 2; x++) tile[I(x, 24)] = ROAD; // 서쪽 길 ~ 강
for (let y = 6; y <= 51; y++) tile[I(31, y)] = ROAD; // 남북 길
for (let y = 10; y <= 15; y++) for (let x = 38; x <= 46; x++) tile[I(x, y)] = ROAD; // 장터 마당
for (const [x, y] of [[39, 11], [41, 11], [43, 11], [45, 11], [39, 14], [41, 14], [43, 14], [45, 14]]) tile[I(x, y)] = STALL;

export const marketT: Pos[] = [];
for (let y = 10; y <= 15; y++) for (let x = 38; x <= 46; x++) if (tile[I(x, y)] === ROAD) marketT.push([x, y]);

// ───────── 3) 건물 ─────────

/** 모든 건물. 건물 번호(id) = 이 배열의 번호 */
export const B: Building[] = [];

/** 건물 하나를 짓는다. (x, y)가 왼쪽 위, w×h 크기, 문은 (x+dx, y+dy) */
function bld(name: string, x: number, y: number, w: number, h: number, dx: number, dy: number): Building {
  const b: Building = { id: B.length, name, floors: [], door: [x + dx, y + dy], money: 0, hunger: 0 };
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const edge = xx === x || yy === y || xx === x + w - 1 || yy === y + h - 1;
      const i = I(xx, yy);
      tile[i] = edge ? WALL : FLOOR;
      bidA[i] = b.id;
      if (!edge) b.floors.push([xx, yy]);
    }
  }
  tile[I(x + dx, y + dy)] = DOOR;
  B.push(b);
  return b;
}

export const pillarH = bld('기둥의 집', 27, 16, 9, 6, 4, 5);
export const school = bld('학교', 13, 10, 9, 5, 4, 4);
export const depot = bld('보온석 창고', 14, 28, 6, 4, 2, 0);
export const guardH = bld('경비 초소', 44, 28, 5, 4, 2, 0);
/** 흙벽돌 집 10채. 순서대로 h1 ~ h10 (h6이 플레이어 집) */
export const houses = [[23, 9], [33, 8], [10, 17], [16, 17], [21, 26], [26, 27], [34, 27], [39, 19], [45, 19], [38, 32]].map(([x, y]) =>
  bld('흙벽돌 집', x, y, 4, 4, 1, 3),
);
// 집 문 앞 한 줄은 통로로 남긴다.
const [homeX, homeY] = houses[5].door;
for (let y = homeY + 2; y <= homeY + 4; y++) {
  for (let x = homeX - 1; x <= homeX + 2; x++) tile[I(x, y)] = HOME_FIELD;
}
tile[I(homeX + 3, homeY + 1)] = WELL;
/** 프롤로그 6장 숨을 곳: 남쪽 첫 버려진 밭 서쪽의 버려진 움막과, 그 앞의 버려진 우물 (prologue/ch6.ts) */
export const hideout = bld('버려진 움막', 19, 44, 4, 4, 1, 3);
tile[I(23, 48)] = WELL;
tile[I(15, 29)] = STONE;
tile[I(18, 30)] = STONE;
depot.floors = depot.floors.filter(([x, y]) => tile[I(x, y)] === FLOOR);

/** 장터에 묵는 외지인(상단, 사절, 기사 등)의 "집" */
export const VISIT: Building = { id: -1, name: '장터', floors: marketT, door: [42, 15], visitor: true, money: 0, hunger: 0 };

// ───────── 4) 지나갈 수 있는 칸 ─────────

/** 걸어서 들어갈 수 있는 칸인지 (벽, 강, 보온석 더미는 못 지나간다) */
export const pass = (x: number, y: number) =>
  x >= 0 && y >= 0 && x < W && y < H && tile[I(x, y)] !== WALL && tile[I(x, y)] !== RIVER && tile[I(x, y)] !== STONE && tile[I(x, y)] !== WELL && !fieldDebris[tile[I(x, y)]];

/** 건물 안인지 */
export const indoor = (x: number, y: number) => {
  const t = tile[I(x, y)];
  return t === FLOOR || t === DOOR;
};

/** 적(들개, 뒤틀린 자)이 다닐 수 있는 칸: 건물 안에는 안 들어온다 */
export const epass = (x: number, y: number) => pass(x, y) && !indoor(x, y);

// ───────── 5) 구역: 사람들이 일하러 가는 칸 목록 ─────────
export const fieldT: Pos[] = [];
export const wasteT: Pos[] = []; // 서쪽 황무지 (헌터가 뒤지는 곳)
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const t = tile[I(x, y)];
    if (t === FIELD) fieldT.push([x, y]);
    if (t === WILD && x < 7 && y > 14 && y < 34) wasteT.push([x, y]);
  }
}
export const gateT = ([[8, 23], [8, 24], [8, 25], [9, 24], [9, 23]] as Pos[]).filter(([x, y]) => pass(x, y));
export const patrolT = ([[9, 24], [31, 7], [31, 37], [52, 24], [46, 30], [20, 8], [48, 36]] as Pos[]).filter(([x, y]) => pass(x, y));
export const doorsOut: Pos[] = houses.map((h) => [h.door[0], h.door[1] + 1]);

const pd = pillarH.door;
/** 기둥이 아침마다 흙을 쏟는 밭 칸 (기둥 집 문에서 가장 가까운 밭) */
export const pillarField: Pos = fieldT
  .slice()
  .sort((a, b) => Math.abs(a[0] - pd[0]) + Math.abs(a[1] - pd[1]) - (Math.abs(b[0] - pd[0]) + Math.abs(b[1] - pd[1])))[0];
/** 흙꾼들이 흙을 기다리는 자리 */
export const pillarSide = fieldT.filter(([x, y]) => {
  const d = Math.abs(x - pillarField[0]) + Math.abs(y - pillarField[1]);
  return d >= 1 && d <= 3;
});
/** 심판 날 구경꾼이 서는 학교 앞 */
export const frontT: Pos[] = [];
for (let y = 15; y <= 21; y++) {
  for (let x = 11; x <= 24; x++) {
    if (pass(x, y) && !indoor(x, y) && !(y === 15 && (x === 16 || x === 18)) && Math.hypot(x - 17, y - 15) <= 6 && y >= 16) frontT.push([x, y]);
  }
}
export const bankT: Pos[] = [];
for (let y = 18; y <= 32; y++) {
  const x = riverX(y) - 1;
  if (tile[I(x, y)] === BANK) bankT.push([x, y]);
}
export const EXIT_W: Pos = [0, 24]; // 서쪽 길 끝 (무역주·중앙주 방향)
export const EXIT_E: Pos = [riverX(36) - 1, 36]; // 동쪽 강둑길 남쪽 끝 (도망자 탈출구)
export const porchArea: Pos[] = [];
for (let y = 22; y <= 24; y++) for (let x = 28; x <= 34; x++) if (pass(x, y)) porchArea.push([x, y]);
/** 심판받는 아이 넷이 서는 자리 */
export const STAGES: Pos[] = [[15, 15], [16, 15], [18, 15], [19, 15]];

/** list 중 (ax, ay)에서 맨해튼 거리 r 안의 칸들 */
export const near = (list: Pos[], ax: number, ay: number, r: number) => list.filter(([x, y]) => Math.abs(x - ax) + Math.abs(y - ay) <= r);

/** 건물 문 바로 바깥 칸 */
export function outsideOf(b: Building): Pos {
  const [dx, dy] = b.door;
  for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = dx + ox;
    const y = dy + oy;
    if (pass(x, y) && !indoor(x, y)) return [x, y];
  }
  return [dx, dy + 1];
}
