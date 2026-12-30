// 집집마다 딸린 지하실 (2026-12-27). 형식과 쓰는 곳은 roomPlan.ts와 같고, roomPlan.ts NEW_ROOMS에 '○○ 지하'로 함께 실린다.
// 1층 바닥의 뚜껑 열린 문(HATCHES 칸)에서 위로 걸으면 내려가고, 지하에서는 비스듬한 계단의 첫 단(나가는 칸)에서 계단 쪽으로 걸으면 올라온다 (map.ts room()의 cellar·stairWay).
// 방은 두 칸이다: 살림을 쌓아 두는 큰 칸과, 벽 하나를 돌아 들어가는 구석방. 구석방 가운데 칸(hide)이 무언가를 숨기는 자리다 (cellars.ts hideSpot).
import { at, onTop, row, type Item, type NewRoom, type Spot } from './roomKit.ts';

const W = 16, H = 9;
type Thing = readonly [name: string, x: number, y: number, w?: number];
/** 쌓아 둔 살림. 큰 칸은 x 1~8, 구석방은 x 11~14, 바닥은 2~7줄이다. 큰 칸의 1~4칸 벽 앞은 올라가는 계단 자리라, 거기 적힌 것은 맨 아랫줄로 내려놓는다. 구석방 문(4줄)으로 가는 길은 비운다 */
const STORES = {
  food: [['sackGrain', 1, 2], ['sackTied', 2, 2], ['cask', 3, 2], ['jar', 6, 2], ['basketApple', 7, 2], ['basketGreen', 8, 2], ['crateLid', 7, 7], ['basketGrape', 8, 7], ['sackNut', 1, 7], ['crateBrace', 11, 2], ['jar', 14, 2], ['sackGrain', 14, 7]],
  wine: [['cask', 1, 2], ['cask', 2, 2], ['cask', 3, 2], ['caskOpen', 6, 2], ['cask', 7, 2], ['cask', 8, 2], ['cask', 1, 7], ['jar', 7, 7], ['crateLid', 8, 7], ['cask', 11, 2], ['cask', 14, 2], ['basketGrape', 11, 7]],
  work: [['lumber', 1, 2], ['lumber', 2, 2], ['crateNew', 3, 2], ['bench2', 6, 2, 2], ['crateOpen', 8, 2], ['crateBrace', 1, 7], ['cask', 8, 7], ['crateLid', 11, 2], ['crateBrace', 14, 2], ['lumber', 14, 7]],
  cloth: [['robeOak', 1, 2, 2], ['basketOpen', 3, 2], ['robeRed', 6, 2, 2], ['crateLid', 8, 2], ['basketLid', 1, 7], ['crateNew', 7, 7], ['basketOpen', 8, 7], ['crateBrace', 11, 2], ['mirror', 14, 2], ['basketTall', 11, 7]],
  book: [['oldBooks', 1, 2, 2], ['bookPile', 3, 2], ['curio', 6, 2, 2], ['jar', 8, 2], ['bookPile', 1, 7], ['crateLid', 8, 7], ['strongbox', 11, 2, 2], ['bookPile', 14, 2], ['crateBrace', 14, 7]],
  arms: [['polearms', 1, 2, 2], ['breastplate', 3, 2], ['mail', 6, 2], ['swordStand', 7, 2], ['cask', 8, 2], ['crateLid', 1, 7], ['crateBrace', 8, 7], ['strongbox', 11, 2, 2], ['armor', 14, 2], ['cask', 14, 7]],
  cure: [['curio', 1, 2, 2], ['jar', 3, 2], ['slimCups', 6, 2], ['jar', 7, 2], ['basketGreen', 8, 2], ['basketLid', 1, 7], ['crateLid', 7, 7], ['jar', 8, 7], ['jar', 11, 2], ['crateBrace', 14, 2], ['basketOpen', 14, 7]],
} as const satisfies Record<string, readonly Thing[]>;

/** flip = 구석방이 왼쪽에 온다. worn = 사는 사람이 없으면 낡은 모습 */
function cellar(at: Spot, stores: keyof typeof STORES, flip = false, worn?: true): NewRoom {
  const turn = (x: number, w = 1) => (flip ? W - x - w : x);
  return {
    at, w: W, h: H, exit: [turn(4), 3], stair: flip ? 'upRight' : 'up', pack: 'dungeon', stone: true, worn, hide: [turn(12), 3],
    floor: [[turn(1, 8), 2, 8, 6], [turn(9, 2), 4, 2, 1], [turn(11, 4), 2, 4, 6]], doors: [[turn(9, 2), 4, 2, 1]],
    items: (STORES[stores] as readonly Thing[]).map(([n, x, y, w]): Item => (y === 2 && x < 4 ? { n, x: turn(x + 1, w), y: 7 } : { n, x: turn(x, w), y })),
    glass: [], wall: [], rugs: [],
  };
}

/** 보온석 창고 지하: 연고 없는 시신을 태우는 소각로 방 (2026-12-27). 숨기는 구석방은 없다 */
export const CREMATORY = '보온석 창고 지하';
/** 소각로 아궁이 칸 (방 안에서 센 칸). 불은 태우는 동안에만 보인다 (render/mana.ts) */
export const FURNACE_MOUTH: Spot = [7, 2];
const crematoryRoom: NewRoom = {
  at: [222, 300], w: 14, h: 10, exit: [4, 3], stair: 'up', pack: 'dungeon', floor: [[1, 2, 12, 7]], doors: [], bake: FURNACE_MOUTH,
  items: [
    at('bakeOven', FURNACE_MOUTH[0] - 1, FURNACE_MOUTH[1]), ...row(2, ['standLow', 5], ['standLow', 9], ['cask', 11], ['caskOpen', 12]),
    { ...at('tablePlain', 9, 6), deep: 2 }, ...onTop(9, 6, 'candle'), ...row(8, ['lumber', 1], ['lumber', 2], ['lumber', 3], ['crateBrace', 4], ['crateLid', 11], ['cask', 12]),
  ],
  glass: [], wall: [['tongs', 10, 0], ['chimney', FURNACE_MOUTH[0], -1], ['chimney', FURNACE_MOUTH[0], -2]], rugs: [],
};

export const CELLAR_ROOMS: Readonly<Record<string, NewRoom>> = {
  '골목 동쪽 집 지하': cellar([84, 250], 'food'),
  '강둑집 지하': cellar([205, 250], 'work', true),
  '낚시꾼의 집 지하': cellar([301, 250], 'food', true),
  '부모님 집 지하': cellar([84, 262], 'food'),
  '약초꾼의 집 지하': cellar([205, 262], 'cure'),
  '골목 서쪽 집 지하': cellar([301, 262], 'food', true),
  '창고지기의 집 지하': cellar([84, 274], 'work'),
  '수레 공방 지하': cellar([46, 283], 'work'),
  '목수의 집 지하': cellar([63, 283], 'work', true),
  '농가 지하': cellar([118, 327], 'food', true),
  '남문 농가 지하': cellar([211, 329], 'food'),
  '재봉사 집 지하': cellar([228, 329], 'cloth', true),
  '과수원지기 집 지하': cellar([44, 330], 'wine'),
  '남쪽 이층집 지하': cellar([135, 330], 'book', true),
  '철의 기사 집 지하': cellar([152, 330], 'arms'),
  '현자의 집 지하': cellar([169, 330], 'book'),
  '의원 지하': cellar([186, 330], 'cure', true),
  '방앗간 지하': cellar([245, 334], 'food', true),
  '직물점 지하': cellar([262, 334], 'cloth'),
  '잡화점 지하': cellar([61, 335], 'wine', true),
  '빵집 지하': cellar([111, 339], 'food'),
  '의수상점 지하': cellar([203, 341], 'arms', true),
  '중앙 여관 지하': cellar([220, 341], 'wine'),
  '마법사 저택 지하': cellar([44, 342], 'book', true),
  [CREMATORY]: crematoryRoom,
};
/** 1층에서 지하실로 내려가는 바닥 문의 사다리 칸 (roomKit.ts hatch) */
export const HATCHES: Readonly<Record<string, Spot>> = {
  '골목 동쪽 집': [4, 5], 강둑집: [9, 8], '낚시꾼의 집': [19, 7], '부모님 집': [9, 5], '약초꾼의 집': [4, 5], '골목 서쪽 집': [20, 7], '창고지기의 집': [17, 6], '수레 공방': [10, 9], '목수의 집': [13, 8],
  농가: [21, 6], '남문 농가': [2, 7], '재봉사 집': [23, 8], '과수원지기 집': [10, 7], '남쪽 이층집': [21, 7], '철의 기사 집': [25, 12], '현자의 집': [2, 8],
  의원: [2, 8], 방앗간: [2, 8], 직물점: [2, 8], 잡화점: [18, 7], 빵집: [8, 5], 의수상점: [10, 9], 대장간: [2, 7], '중앙 여관': [28, 5], '마법사 저택': [16, 19], '보온석 창고': [4, 9],
};
