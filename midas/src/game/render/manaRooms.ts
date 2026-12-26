// Mana Seed 살림집 실내 자료: 방마다 가구·창·벽걸이가 어디에 놓이는지. 순수 자료와 계산만 둔다.
// 벽·바닥·테두리는 방 크기만 보고 render/mana.ts가 깔고, 그 재료는 집 바깥과 같은 팩을 쓴다 (manaTown.ts MANA_HOUSES의 pack).
// 칸은 방 왼쪽 위에서 센다. 0·1줄은 벽, 2줄부터 바닥이고, 그림만 벽을 한 줄 위(-1)까지 올린다.
// 지킬 것: 서 있는 가구는 지도에서 원래 막힌 칸에만 놓고, 막힌 칸은 빠짐없이 덮는다 (scripts/test-gameplay.ts가 본다).
import type { Cut } from './manaPlace';

const COZY = 'Cozy Furnishings 2.3/cozy furnishings ';
const HEARTH = 'Half-Timber Home 4.2/extras/bonus fireplace';
/** 집 팩마다 실내 시트. 넷 모두 칸 배치가 같다 */
export const ROOM_SHEETS = {
  thatch: 'Thatch Roof Home 4.1/home interiors, thatch roof v1',
  timber: 'Timber Roof Home 4.2b/home interiors, timber roof',
  half: 'Half-Timber Home 4.2/home interiors, half-timber',
  stone: 'Stonework Home 3.2/home interiors, stonework',
} as const;
export type RoomPack = keyof typeof ROOM_SHEETS;

const cut = (size: string, x: number, y: number): Cut => {
  const [w, h] = size.split('x').map((n) => Number(n) / 16);
  return { file: COZY + size, at: [x, y, w, h] };
};
const PIECES: Record<string, Cut> = {
  // 침대: 머리판과 발치 두 조각을 위아래로 잇는다
  head2: cut('32x32', 12, 4), foot2: cut('32x32', 14, 4),
  headTeal: cut('48x32', 9, 4), footTeal: cut('48x32', 12, 4), headRed: cut('48x32', 9, 6), footRed: cut('48x32', 12, 6), headBlue: cut('48x32', 9, 10), footBlue: cut('48x32', 12, 10),
  // 키 큰 장 (세 칸 높이)
  slimPlain: cut('16x48', 1, 0), slimCups: cut('16x48', 2, 0), slimPlates: cut('16x48', 3, 0), clockOak: cut('16x48', 4, 6), clockRed: cut('16x48', 4, 9), mirror: cut('16x48', 3, 6),
  curio: { file: `${COZY}16x48`, at: [11, 0, 2, 3] }, oldBooks: { file: `${COZY}16x48`, at: [13, 0, 2, 3] },
  robeOak: { file: `${COZY}16x48`, at: [8, 6, 2, 3] }, dishOak: { file: `${COZY}16x48`, at: [10, 6, 2, 3] },
  robeRed: { file: `${COZY}16x48`, at: [8, 9, 2, 3] }, dishRed: { file: `${COZY}16x48`, at: [10, 9, 2, 3] }, bookRed: { file: `${COZY}16x48`, at: [12, 9, 2, 3] },
  // 낮은 탁자: 뒤의 자루와 궤짝이 가리지 않는다
  lowPlain: cut('32x32', 20, 4), lowOak: cut('32x32', 20, 6), lowRed: cut('32x32', 20, 8),
  // 식탁·의자
  tablePlain: cut('48x32', 0, 4), tableOak: cut('48x32', 0, 6), tableRed: cut('48x32', 0, 8), tableCloth: cut('48x32', 24, 6),
  chairPlain: cut('16x32', 4, 4), chairOak: cut('16x32', 4, 6), chairRed: cut('16x32', 4, 8),
  stoolPlain: cut('16x32', 0, 4), stoolOak: cut('16x32', 0, 6), stoolRed: cut('16x32', 0, 8),
  // 벽에 붙이는 긴 탁자·소파·일감
  bench3: cut('48x32', 21, 4), bench2: cut('32x32', 24, 6), drawers3: cut('48x32', 3, 6), drawers2: cut('32x32', 2, 4), shelf3: cut('48x32', 15, 0), shelfRed3: cut('48x32', 18, 0), shelf2: cut('32x32', 12, 2), desk3: cut('48x32', 12, 0), armchair: cut('48x32', 6, 0), chairLong: cut('32x32', 6, 6),
  // 자루·바구니·항아리
  basketOpen: cut('16x32', 2, 0), basketLid: cut('16x32', 3, 0), basketTall: cut('16x32', 6, 0), basketGrape: cut('16x32', 7, 0), basketApple: cut('16x32', 8, 0), basketGreen: cut('16x32', 9, 0),
  sackTied: cut('16x32', 10, 0), sackGrain: cut('16x32', 12, 0), sackNut: cut('16x32', 13, 0), jar: cut('16x32', 15, 0), armor: cut('16x32', 17, 0), chest: cut('32x32', 16, 6),
  // 탁자 위
  mug: cut('16x16', 1, 0), plate: cut('16x16', 5, 0), bowl: cut('16x16', 6, 0), bottle: cut('16x16', 7, 0), bread: cut('16x16', 9, 0), egg: cut('16x16', 10, 0), roast: cut('16x16', 11, 0), ham: cut('16x16', 12, 0), pouch: cut('16x16', 14, 0), book: cut('16x16', 18, 0), scroll: cut('16x16', 20, 0), flowers: cut('16x16', 22, 0),
  // 벽걸이
  pic0: cut('16x16', 0, 1), pic1: cut('16x16', 1, 1), pic2: cut('16x16', 2, 1), pic3: cut('16x16', 3, 1), pic4: cut('16x16', 4, 1), pic5: cut('16x16', 6, 1),
  ladles: cut('16x16', 8, 1), pans: cut('16x16', 9, 1), knives: cut('16x16', 10, 1), herbs: cut('16x16', 11, 1), garlic: cut('16x16', 12, 1), shield: cut('16x16', 13, 1),
  fish: cut('32x32', 2, 0), antlers: cut('32x32', 4, 0), sausages: cut('32x32', 8, 0), painting: cut('32x32', 10, 0), swords: cut('32x32', 16, 0), axes: cut('32x32', 18, 0),
  // 깔개
  rugBlue: { file: `${COZY}variable size`, at: [1, 0, 4, 4] }, rugRed: { file: `${COZY}variable size`, at: [5, 0, 4, 4] }, rugFine: { file: `${COZY}variable size`, at: [9, 0, 4, 4] },
  // 벽난로: 몸통 3×3칸, 불 네 장, 꺼진 장작
  hearth: { file: HEARTH, at: [1, 0, 3, 3] }, flames: { file: HEARTH, at: [0, 3, 4, 1] }, logs: { file: HEARTH, at: [0, 2, 1, 1] },
};
export type PieceName = string;
/** place.png에 함께 묶는 조각. 이름 앞에 in|를 붙인다. 시트마다 바닥 5×4, 벽 6×3, 안쪽 모서리 2×3, 창 6×3(어두운 창 2·밝은 창 2·좁은 어두운 창·좁은 밝은 창, 맨 아랫줄은 바닥에 든 볕) */
export const ROOM_CUTS: Readonly<Record<string, Cut>> = Object.fromEntries([
  ...Object.entries(PIECES).map(([name, c]) => [`in|${name}`, c] as const),
  ...Object.entries(ROOM_SHEETS).flatMap(([pack, file]): [string, Cut][] => [
    [`in|floor|${pack}`, { file, at: [0, 9, 5, 4] }], [`in|wall|${pack}`, { file, at: [17, 13, 6, 3] }], [`in|corner|${pack}`, { file, at: [6, 12, 2, 3] }], [`in|window|${pack}`, { file, at: [24, 1, 6, 3] }],
  ]),
  ['in|dark', { file: ROOM_SHEETS.timber, at: [6, 1, 3, 5] }],
]);

/**
 * 방에 놓는 것 하나. x·y = 맨 아랫줄 왼쪽 칸. flat = 사람이 겹쳐 서는 침대. z = 앞뒤를 가르는 줄(탁자 위 물건은 탁자의 줄). deep = 막는 줄 수(식탁은 2).
 */
export interface Item { n: PieceName; x: number; y: number; flat?: boolean; flip?: boolean; z?: number; deep?: number }
export interface RoomPlan {
  items: readonly Item[];
  /** 창 왼쪽 칸 (두 칸 너비). 좁은 창은 slits */
  windows: readonly number[];
  slits?: readonly number[];
  /** 벽걸이 [이름, x, 맨 아랫줄] (-1줄은 들보, 0줄은 벽) */
  wall?: readonly (readonly [PieceName, number, number])[];
  /** 깔개 [이름, x, y, 너비, 높이] */
  rug?: readonly [PieceName, number, number, number, number];
  /** 벽난로 왼쪽 칸 (세 칸 너비) */
  hearth?: number;
}

type Wood = 'Plain' | 'Oak' | 'Red';
const at = (n: PieceName, x: number, y: number): Item => ({ n, x, y });
/** 이불이 달린 발치 조각의 앞뒤 줄: 자는 칸(2줄)에 있는 사람은 덮고, 그 아랫줄 사람은 가리지 않는다 */
const QUILT = 2.7;
/** 두 사람 침대. 자는 칸(모든 집에서 방 왼쪽 위 두 칸)이 베개 아래에 온다 */
const bed = (color: 'Teal' | 'Red' | 'Blue'): Item[] => [{ n: `head${color}`, x: 1, y: 1, flat: true }, { n: `foot${color}`, x: 1, y: 3, flat: true, z: QUILT }];
/** 식탁 한 벌: 의자 – 세 칸 식탁 – 의자. y = 의자 줄, food = 식탁 위 왼쪽부터 */
const dining = (x: number, y: number, wood: Wood, food: readonly PieceName[], table: PieceName = `table${wood}`): Item[] => [
  at(`chair${wood}`, x, y), { n: `chair${wood}`, x: x + 4, y, flip: true }, { n: table, x: x + 1, y: y + 1, deep: 2 },
  ...food.map((n, k): Item => ({ n, x: x + 1 + (food.length === 1 ? 1 : (k * 2) / (food.length - 1)), y: y + 0.1 + (k % 2) * 0.15, z: y + 1 })),
];
/** 낮은 탁자와 그 위 물건 */
const low = (x: number, y: number, wood: Wood, ...on: PieceName[]): Item[] => [at(`low${wood}`, x, y), ...on.map((n, k): Item => ({ n, x: x + (on.length === 1 ? 0.5 : k), y: y - 0.45, z: y }))];

/** 살림집 방. 이름은 건물 이름 (map.ts B) */
export const MANA_ROOMS: Readonly<Record<string, RoomPlan>> = {
  // ── 10×8칸 ──
  '주인공 집': {
    items: [{ n: 'head2', x: 1, y: 1, flat: true }, { n: 'foot2', x: 1, y: 3, flat: true, z: QUILT }, at('stoolPlain', 1, 5), at('basketGrape', 3, 5), at('shelf3', 6, 5), at('stoolPlain', 8, 3)],
    windows: [4], wall: [['herbs', 3, 0], ['garlic', 6, 0], ['ladles', 7, 0]],
  },
  // ── 13×11칸 ──
  '약초꾼의 집': {
    items: [...bed('Teal'), at('slimCups', 4, 3), at('curio', 8, 3), ...low(10, 3, 'Plain', 'bottle', 'bowl'), ...dining(7, 5, 'Plain', ['bottle', 'scroll', 'bowl']), at('basketGreen', 1, 8), at('jar', 2, 8), at('basketLid', 3, 8)],
    windows: [5], slits: [10], wall: [['herbs', 7, 0], ['garlic', 11, 0]], rug: ['rugBlue', 7, 5, 5, 3],
  },
  '골목 동쪽 집': {
    items: [...bed('Red'), at('slimPlates', 4, 3), at('clockOak', 9, 2), at('stoolOak', 8, 3), ...dining(7, 5, 'Oak', ['plate', 'bread', 'mug']), at('drawers3', 1, 8), { n: 'flowers', x: 2, y: 7.1, z: 8 }],
    windows: [], slits: [8, 11], wall: [['pic2', 10, 0]], rug: ['rugRed', 7, 5, 5, 3], hearth: 5,
  },
  '골목 서쪽 집': {
    items: [...bed('Teal'), at('slimPlain', 4, 3), at('clockRed', 9, 2), at('stoolRed', 8, 3), ...dining(1, 5, 'Red', ['mug', 'egg']), at('shelf2', 9, 8)],
    windows: [], slits: [8, 11], wall: [['pic4', 10, 0]], rug: ['rugBlue', 1, 5, 5, 3], hearth: 5,
  },
  '강둑집': {
    items: [...bed('Blue'), at('slimPlain', 4, 3), at('slimCups', 9, 2), at('stoolPlain', 8, 3), ...dining(1, 5, 'Plain', ['bowl', 'bread']), at('drawers2', 9, 8)],
    windows: [], slits: [8, 11], wall: [['pic1', 10, 0]], rug: ['rugRed', 1, 5, 5, 3], hearth: 5,
  },
  '낚시꾼의 집': {
    items: [...bed('Teal'), at('slimPlain', 4, 3), at('robeOak', 8, 3), ...low(10, 3, 'Oak', 'bowl', 'pouch'), ...dining(1, 5, 'Plain', ['plate', 'mug']), at('basketOpen', 9, 8), at('basketLid', 10, 8)],
    windows: [5], slits: [11], wall: [['fish', 9, 0.5], ['knives', 7, 0]], rug: ['rugBlue', 1, 5, 5, 3],
  },
  '부모님 집': {
    items: [...bed('Red'), at('slimPlates', 4, 3), at('dishOak', 8, 3), at('robeOak', 10, 3), ...dining(1, 5, 'Oak', ['bread', 'flowers', 'mug']), at('armchair', 9, 8)],
    windows: [], slits: [4, 8], rug: ['rugFine', 1, 5, 5, 3], hearth: 5,
  },
  // ── 15×12칸 ──
  '수레 공방': {
    items: [...bed('Teal'), at('slimPlain', 4, 3), at('bench3', 9, 3), ...low(12, 3, 'Plain', 'pouch'), ...dining(1, 5, 'Plain', ['mug', 'scroll', 'plate']), at('stoolPlain', 2, 8), at('jar', 1, 9), at('desk3', 11, 9)],
    windows: [5, 12], slits: [8], wall: [['pic0', 7, 0]], rug: ['rugRed', 1, 5, 5, 3],
  },
  '목수의 집': {
    items: [...bed('Red'), at('slimPlates', 4, 3), at('bench3', 9, 3), at('stoolOak', 12, 3), at('clockOak', 13, 2), ...dining(1, 5, 'Oak', ['bread', 'mug']), at('basketTall', 2, 8), at('jar', 1, 9), at('drawers3', 11, 9)],
    windows: [6], slits: [8, 12], wall: [['pic3', 5, 0]], rug: ['rugBlue', 1, 5, 5, 3],
  },
  '농가': {
    items: [...bed('Red'), at('slimCups', 4, 3), at('dishOak', 9, 3), at('sackGrain', 11, 3), ...low(12, 3, 'Plain', 'bread'), ...dining(9, 5, 'Plain', ['bowl', 'roast', 'mug']), at('sackTied', 1, 9), at('sackGrain', 2, 9), at('sackNut', 3, 9), at('basketApple', 13, 9)],
    windows: [6], slits: [12], wall: [['garlic', 8, 0], ['sausages', 9, 0], ['herbs', 5, 0]], rug: ['rugBlue', 9, 5, 5, 3],
  },
  '남문 농가': {
    items: [{ n: 'head2', x: 1, y: 1, flat: true }, { n: 'foot2', x: 1, y: 3, flat: true, z: QUILT }, at('stoolPlain', 5, 3), ...low(9, 3, 'Plain', 'pouch', 'mug'), at('dishOak', 11, 3), ...dining(1, 5, 'Plain', ['bowl', 'bread']), at('basketGreen', 1, 9), at('basketApple', 2, 9), at('sackTied', 11, 9), at('sackNut', 12, 9), at('sackGrain', 13, 9)],
    windows: [3], slits: [9], wall: [['garlic', 5, 0], ['ladles', 10, 0], ['herbs', 13, 0]], rug: ['rugRed', 1, 5, 5, 3], hearth: 6,
  },
  '재봉사 집': {
    items: [...bed('Blue'), at('robeRed', 4, 3), ...low(9, 3, 'Red', 'pouch', 'scroll'), at('robeRed', 11, 3), ...dining(9, 5, 'Red', ['mug', 'flowers'], 'tableCloth'), at('armchair', 1, 9), at('mirror', 13, 9)],
    windows: [7], slits: [10], wall: [['pic5', 6, 0], ['pic2', 9, 0], ['pic0', 13, 0]], rug: ['rugFine', 9, 5, 5, 3],
  },
  '창고지기의 집': {
    items: [...bed('Teal'), at('slimPlain', 4, 3), ...low(9, 3, 'Plain', 'pouch', 'book'), at('oldBooks', 11, 3), ...dining(9, 5, 'Plain', ['scroll', 'mug']), at('shelf3', 1, 9), at('sackTied', 13, 9)],
    windows: [6], slits: [10], wall: [['shield', 8, 0], ['pic1', 13, 0]], rug: ['rugRed', 9, 5, 5, 3],
  },
  // ── 17×13칸 ──
  '과수원지기 집': {
    items: [...bed('Red'), at('robeOak', 4, 3), at('dishOak', 10, 3), at('basketApple', 12, 3), at('basketGrape', 13, 3), ...low(14, 3, 'Oak', 'bowl'), ...dining(2, 6, 'Oak', ['bread', 'flowers', 'plate']), at('basketApple', 2, 9), at('basketGreen', 1, 10), at('drawers2', 13, 10)],
    windows: [7, 14], slits: [12], wall: [['pic4', 6, 0], ['herbs', 9, 0], ['garlic', 13, 0]], rug: ['rugRed', 2, 6, 5, 3],
  },
  '남쪽 이층집': {
    items: [...bed('Blue'), at('robeRed', 4, 3), at('mirror', 6, 3), ...low(10, 3, 'Red', 'flowers'), at('bookRed', 12, 3), at('clockRed', 14, 3), ...dining(2, 6, 'Red', ['plate', 'ham', 'mug'], 'tableCloth'), at('jar', 2, 9), at('basketLid', 1, 10), at('shelfRed3', 13, 10)],
    windows: [8], slits: [11, 15], wall: [['pic3', 7, 0], ['pic1', 10, 0]], rug: ['rugFine', 2, 6, 5, 3],
  },
  '철의 기사 집': {
    items: [...bed('Blue'), at('slimPlain', 4, 3), at('armor', 6, 2), ...low(10, 3, 'Red', 'book', 'bottle'), at('armor', 12, 3), at('robeRed', 13, 3), ...dining(10, 6, 'Red', ['roast', 'bottle', 'plate']), at('shelfRed3', 1, 10), at('jar', 15, 10)],
    windows: [8], slits: [5, 12, 15], wall: [['swords', 6, 0], ['shield', 10, 0], ['pic5', 11, 0]], rug: ['rugFine', 10, 6, 5, 3],
  },
};
