// Mana Seed 실내 자료(살림집, 가게와 일터, 2층 살림방, 대장간 지하, 여관과 마을 회관, 마법사 저택, 축사, 우리 집 지하실): 방마다 가구·창·벽걸이가 어디에 놓이는지. 순수 자료와 계산만 둔다.
// 벽·바닥·테두리는 방 크기만 보고 render/mana.ts가 깔고, 그 재료는 집 바깥과 같은 팩을 쓴다 (manaTown.ts MANA_HOUSES의 pack).
// 칸은 방 왼쪽 위에서 센다. 네모난 방은 0·1줄이 벽, 2줄부터 바닥이고, 오른쪽에 붙은 침실은 map/homePlan.ts가 정하며(withWing), 그림만 벽을 한 줄 위(-1)까지 올린다. 들쭉날쭉한 방은 floor에 바닥 네모들을 적으면 벽이 그 위에 저절로 선다.
// 지킬 것: 서 있는 가구는 지도에서 원래 막힌 칸에만 놓고, 막힌 칸은 빠짐없이 덮는다 (scripts/test-gameplay.ts가 본다).
import { HOME_WINGS, MANOR_BEDROOM, wingBeds, wingFloor, wingItems, wingX } from '../map/homePlan.ts';
import type { Cut } from './manaPlace';

const COZY = 'Cozy Furnishings 2.3/cozy furnishings ';
const STAIRS = 'Timber Roof Home 4.2b/extras/bonus wooden stairs v1', ALCHEMY = 'Alchemy Gear 2.0/alchemy ', MILL = 'Mill & Bakery/mill and bakery', SMITH = 'Smithing Gear 2.0/blacksmithing sheets/blacksmithing ', CRATES = 'Village Accessories 2.3/village accessories 16x32', LIBRARY = 'Grand Library 2.2/grand library v01';
const FARM = 'Livestock Accessories/';
const HEARTH = 'Half-Timber Home 4.2/extras/bonus fireplace';
/** 집 팩마다 실내 시트. 넷 모두 칸 배치가 같다 */
export const ROOM_SHEETS = {
  thatch: 'Thatch Roof Home 4.1/home interiors, thatch roof v1',
  timber: 'Timber Roof Home 4.2b/home interiors, timber roof',
  half: 'Half-Timber Home 4.2/home interiors, half-timber',
  stone: 'Stonework Home 3.2/home interiors, stonework',
} as const;
/** 성 실내 시트(마법사 저택)는 칸 배치가 달라 조각을 따로 적는다 */
const CASTLE = 'Iconic Castle 2.0/castle interiors', CANDLES = 'Animated Candles 4.1/animated candles anim ';
export type RoomPack = keyof typeof ROOM_SHEETS | 'castle';

const cut = (size: string, x: number, y: number): Cut => {
  const [w, h] = size.split('x').map((n) => Number(n) / 16);
  return { file: COZY + size, at: [x, y, w, h] };
};
const PIECES: Record<string, Cut> = {
  // 침대: 머리판과 발치 두 조각을 위아래로 잇는다
  head2: cut('32x32', 12, 4), foot2: cut('32x32', 14, 4),
  headTeal: cut('48x32', 9, 4), footTeal: cut('48x32', 12, 4), headRed: cut('48x32', 9, 6), footRed: cut('48x32', 12, 6), headBlue: cut('48x32', 9, 10), footBlue: cut('48x32', 12, 10),
  // 짧은 침대의 발치: 침대 아랫줄로 사람이 지나다니는 방(잡화점 2층)에 쓴다
  footShort: { file: `${COZY}48x32`, at: [12, 7, 3, 1] }, footShort2: { file: `${COZY}32x32`, at: [14, 5, 2, 1] },
  // 2층에서 내려가는 계단: 디딤판 두 칸, 양옆에 세우는 난간 기둥(왼쪽 여섯 점만 쓴다)
  stairsDown: { file: STAIRS, at: [1, 6, 2, 3] }, railing: { file: STAIRS, at: [4, 4, 1, 2] },
  // 올라가는 계단과 양옆 난간. 오르는 계단은 두 칸 너비 그림의 가운데 한 칸만, 위쪽으로 내려가는 계단은 난간까지 세 칸을 쓴다
  stairsUp: { file: STAIRS, at: [0, 10, 4, 5] },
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
  // 가게: 서랍 탁자, 천 덮은 탁자, 약제 기구
  drawersRed2: cut('32x32', 2, 8), cloth2: cut('32x32', 26, 8),
  alchTable: { file: `${ALCHEMY}gear 32x32`, at: [0, 0, 2, 2] }, still: { file: `${ALCHEMY}gear 32x32`, at: [2, 0, 2, 2] },
  vials: { file: `${ALCHEMY}gear 16x16`, at: [2, 0, 1, 1] }, flask: { file: `${ALCHEMY}gear 16x16`, at: [3, 0, 1, 1] }, mortar: { file: `${ALCHEMY}gear 16x16`, at: [4, 0, 1, 1] }, scissors: { file: `${ALCHEMY}gear 16x16`, at: [5, 0, 1, 1] },
  potionRed: { file: `${ALCHEMY}potions 16x16`, at: [0, 3, 1, 1] }, potionGreen: { file: `${ALCHEMY}potions 16x16`, at: [3, 12, 1, 1] }, potionAmber: { file: `${ALCHEMY}potions 16x16`, at: [11, 21, 1, 1] },
  // 빵 진열대(한 칸씩 이어 붙인다), 반죽 탁자, 맷돌, 가루 받는 깔때기
  trayRolls: { file: MILL, at: [2, 2, 1, 2] }, trayLoaves: { file: MILL, at: [3, 2, 1, 2] }, trayTwists: { file: MILL, at: [4, 2, 1, 2] }, trayEmpty: { file: MILL, at: [5, 2, 1, 2] },
  bakeTable: { file: MILL, at: [6, 4, 2, 2] }, bakeDrawers: { file: MILL, at: [6, 6, 2, 2] }, millstone: { file: MILL, at: [8, 5, 2, 3] },
  hopperFull: { file: MILL, at: [1, 5, 1, 3] }, hopperHalf: { file: MILL, at: [3, 5, 1, 3] }, hopperDone: { file: MILL, at: [4, 5, 1, 3] },
  bowlEmpty: { file: MILL, at: [6, 0, 1, 1] }, bowlFlour: { file: MILL, at: [6, 2, 1, 1] }, dough: { file: MILL, at: [6, 3, 2, 1] }, flour: { file: MILL, at: [8, 4, 1, 1] }, meal: { file: MILL, at: [9, 4, 1, 1] },
  baguette: { file: MILL, at: [8, 0, 1, 1] }, bun: { file: MILL, at: [10, 1, 1, 1] }, pie: { file: MILL, at: [14, 0, 1, 1] },
  // 일터: 대장간 도구, 무기와 갑옷, 나무 궤짝과 통, 학교 물건
  forge: { file: 'Smithing Gear 2.0/blacksmithing objects/blacksmithing forge', at: [0, 0, 2, 6] },
  anvil: { file: `${SMITH}32x16`, at: [0, 0, 2, 1] }, grindstone: { file: `${SMITH}32x16`, at: [0, 1, 2, 1] }, toolbox: { file: `${SMITH}16x16`, at: [3, 0, 1, 1] }, ingots: { file: `${SMITH}16x16`, at: [2, 0, 1, 1] }, gauntlet: { file: `${SMITH}16x16`, at: [6, 0, 1, 1] }, helmet: { file: `${SMITH}16x16`, at: [4, 0, 1, 1] },
  tongs: { file: `${SMITH}16x16`, at: [0, 0, 1, 1] }, hammers: { file: `${SMITH}16x16`, at: [1, 0, 1, 1] },
  breastplate: { file: `${SMITH}16x32`, at: [1, 0, 1, 2] }, mail: { file: `${SMITH}16x32`, at: [2, 0, 1, 2] }, swordStand: { file: `${SMITH}16x32`, at: [3, 0, 1, 2] }, cask: { file: `${SMITH}16x32`, at: [5, 0, 1, 2] }, caskOre: { file: `${SMITH}16x32`, at: [6, 0, 1, 2] }, caskOpen: { file: `${SMITH}16x32`, at: [7, 0, 1, 2] },
  polearms: { file: `${SMITH}32x48`, at: [10, 0, 2, 3] }, strongbox: { file: `${SMITH}32x48`, at: [0, 0, 2, 3] }, halberd: cut('16x48', 9, 0),
  crateLid: { file: CRATES, at: [6, 2, 1, 2] }, crateOpen: { file: CRATES, at: [5, 2, 1, 2] }, crateBrace: { file: CRATES, at: [8, 2, 1, 2] }, crateNew: { file: CRATES, at: [10, 2, 1, 2] }, potted: { file: CRATES, at: [2, 2, 1, 2] },
  globe: { file: LIBRARY, at: [5, 6, 1, 2] }, bookPile: { file: LIBRARY, at: [14, 12, 1, 2] }, table2: cut('32x32', 0, 4), bookOak: { file: `${COZY}16x48`, at: [12, 6, 2, 3] }, low3: cut('48x32', 15, 6),
  // 여관과 마을 회관: 큰 벽난로(굴뚝과 불 네 장), 둥근 탁자, 촛불, 금빛 침대, 문장 깃발
  innChimney: { file: 'Iconic Homestead 2.1/iconic interiors', at: [18, 3, 3, 3] }, innFire: { file: 'Iconic Homestead 2.1/iconic interiors', at: [18, 8, 3, 8] },
  round2: cut('32x32', 10, 6), candle: { file: 'Animated Candles 4.1/animated candles anim 16x16 v01', at: [2, 0, 1, 1] },
  headGold2: cut('32x32', 12, 10), footGold2: { file: `${COZY}32x32`, at: [14, 11, 2, 1] },
  bannerLion: { file: 'Fortified Keep 1.3/fortified keep, interior v01', at: [7, 5, 1, 2] }, bannerCross: { file: 'Fortified Keep 1.3/fortified keep, interior v01', at: [7, 7, 1, 2] },
  // 마법사 저택: 금테 가구와 왕좌, 촛대, 수정과 독서대, 방마다 다른 바닥
  throne: { file: CASTLE, at: [17, 11, 2, 5] }, chairGold: { file: CASTLE, at: [19, 11, 1, 2] }, nightGold: { file: CASTLE, at: [27, 11, 1, 2] }, drawersGold: { file: CASTLE, at: [27, 9, 2, 2] }, robeGold: { file: CASTLE, at: [29, 10, 2, 3] }, clockGold: { file: CASTLE, at: [31, 10, 1, 3] }, doorCastle: { file: CASTLE, at: [15, 10, 2, 3] },
  candleStand: { file: `${CANDLES}16x48 v04`, at: [2, 0, 1, 3] }, candelabra: { file: `${CANDLES}16x32 v04`, at: [2, 4, 1, 2] }, brazier: { file: `${CANDLES}16x32 v04`, at: [2, 10, 1, 2] },
  bookWide: { file: LIBRARY, at: [0, 4, 4, 4] }, geode: { file: LIBRARY, at: [11, 6, 1, 2] }, crystal: { file: LIBRARY, at: [12, 6, 1, 2] }, lectern: { file: LIBRARY, at: [10, 12, 1, 2] }, lecternFlat: { file: LIBRARY, at: [11, 12, 1, 2] },
  floorWood: { file: LIBRARY, at: [11, 1, 1, 1] }, floorTile: { file: CASTLE, at: [26, 6, 1, 1] },
  // 축사: 건초 더미와 건초 시렁, 여물통과 물통, 둥지, 들통, 칸막이 울타리, 바닥에 흩은 짚
  hayPile: { file: `${FARM}hay pile 48x48`, at: [0, 0, 3, 3] }, hayRack: { file: `${FARM}livestock accessories`, at: [13, 0, 3, 2] }, feedTrough: { file: `${FARM}livestock accessories`, at: [10, 2, 3, 1] }, waterTrough: { file: `${FARM}livestock accessories`, at: [10, 5, 3, 1] },
  nestEggs: { file: `${FARM}livestock accessories`, at: [12, 0, 1, 1] }, pail: { file: `${FARM}livestock accessories`, at: [4, 2, 1, 1] }, pailFeed: { file: `${FARM}livestock accessories`, at: [4, 3, 1, 1] }, pailWater: { file: `${FARM}livestock accessories`, at: [5, 3, 1, 1] },
  straw: { file: `${FARM}livestock accessories`, at: [0, 2, 4, 3] }, stallFence: { file: 'Fences & Walls 3.1/plank fence 16x16', at: [3, 0, 1, 3] },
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
    [`in|floor|${pack}`, { file, at: [0, 9, 5, 4] }], [`in|wall|${pack}`, { file, at: [17, 13, 6, 3] }], [`in|corner|${pack}`, { file, at: [6, 12, 2, 3] }], [`in|window|${pack}`, { file, at: [24, 1, 6, 3] }], [`in|door|${pack}`, { file, at: [19, 1, 2, 2] }],
  ]),
  // 성 벽: 벽돌 두 줄과 나무 굽, 벽 끝(왼쪽 0·오른쪽 2번 칸), 다섯 줄 높이 고딕 창(어두운 것 0·밝은 것 4번 칸)
  ['in|floor|castle', { file: CASTLE, at: [18, 5, 2, 2] }], ['in|wall|castle', { file: CASTLE, at: [12, 10, 3, 3] }], ['in|corner|castle', { file: CASTLE, at: [2, 4, 3, 4] }], ['in|window|castle', { file: CASTLE, at: [18, 0, 6, 5] }],
  ['in|dark', { file: ROOM_SHEETS.timber, at: [6, 1, 3, 5] }],
]);

/**
 * 방에 놓는 것 하나. x·y = 맨 아랫줄 왼쪽 칸. flat = 사람이 겹쳐 서는 침대. z = 앞뒤를 가르는 줄(탁자 위 물건은 탁자의 줄). deep = 막는 줄 수(식탁은 2). free = 걸어서 지나갈 수 있는 칸에 세운 가구(여관 탁자와 의자. 옛 그림도 그랬다).
 */
export interface Item { n: PieceName; x: number; y: number; flat?: boolean; flip?: boolean; z?: number; deep?: number; free?: true }
export interface RoomPlan {
  /** 바닥 네모들 [x, y, 너비, 높이] (나가는 칸은 빼고 적는다). 없으면 방 전체가 네모 하나다. 걸을 수 있는 칸은 모두 들어가야 한다 */
  floor?: readonly (readonly [x: number, y: number, w: number, h: number])[];
  /** 벽난로를 낮에도 땐다 (대장간 화덕) */
  forge?: true;
  items: readonly Item[];
  /** 창 왼쪽 칸 (두 칸 너비). 좁은 창은 slits */
  windows: readonly number[];
  slits?: readonly number[];
  /** 벽걸이 [이름, x, 맨 아랫줄] (-1줄은 들보, 0줄은 벽). door = 집 팩의 닫힌 문 */
  wall?: readonly (readonly [PieceName, number, number])[];
  /** 깔개 [이름, x, y, 너비, 높이] */
  rug?: readonly [PieceName, number, number, number, number];
  /** 깔개가 여럿인 큰 방 */
  rugs?: readonly (readonly [PieceName, number, number, number, number])[];
  /** 이 줄까지에서 시작하는 바닥의 뒷벽은 다섯 줄 높이다 (성 팩만. 나머지 벽은 세 줄) */
  tall?: number;
  /** 다섯 줄 높이 고딕 창 [왼쪽 칸, 맨 아랫줄] (두 칸 너비, 성 팩만) */
  gothic?: readonly (readonly [x: number, y: number])[];
  /** 바닥에 흩은 짚처럼 납작한 그림 [조각, x, 맨 윗줄] */
  litter?: readonly (readonly [PieceName, number, number])[];
  /** 바닥 재질이 다른 곳 [조각, x, y, 너비, 높이] */
  zones?: readonly (readonly [PieceName, number, number, number, number])[];
  /** 바닥에 서서 늘 타는 큰 벽난로 [왼쪽 칸, 맨 아랫줄] (세 칸 너비, 굴뚝까지 다섯 줄) */
  fireplace?: readonly [x: number, y: number];
  /** 벽난로 왼쪽 칸 (세 칸 너비) */
  hearth?: number;
}

type Wood = 'Plain' | 'Oak' | 'Red';
const at = (n: PieceName, x: number, y: number): Item => ({ n, x, y });
/** 이불이 달린 발치 조각의 앞뒤 줄: 자는 칸(2줄)에 있는 사람은 덮고, 그 아랫줄 사람은 가리지 않는다 */
const QUILT = 2.7;
/** 두 사람 침대. 자는 칸(모든 집에서 방 왼쪽 위 두 칸)이 베개 아래에 온다 */
const bed = (color: 'Teal' | 'Red' | 'Blue'): Item[] => [{ n: `head${color}`, x: 1, y: 1, flat: true }, { n: `foot${color}`, x: 1, y: 3, flat: true, z: QUILT }];
/** 발치가 짧은 두 칸 침대: 아랫줄로 사람이 다니는 방에 쓴다. y = 자는 줄 */
const shortBed = (x: number, y: number): Item[] => [{ n: 'head2', x, y: y - 1, flat: true }, { n: 'footShort2', x, y, flat: true, z: y + 0.7 }];
/** 여관 손님 자리: 마주 보는 의자 둘 (의자 칸은 map.ts INN_CHAIRS) */
const seats = (x: number, y: number): Item[] => [{ ...at('chairOak', x, y), free: true }, { ...at('chairOak', x + 3, y), flip: true, free: true }];
/** 식탁 한 벌: 의자 – 세 칸 식탁 – 의자. y = 의자 줄, food = 식탁 위 왼쪽부터. 살림집 식탁에는 음식을 적지 않는다: 진짜로 차린 저녁상만 render/render.ts가 그린다 (자리는 map.ts HOME_TABLES, village/supper.ts) */
const dining = (x: number, y: number, wood: Wood, food: readonly PieceName[], table: PieceName = `table${wood}`): Item[] => [
  at(`chair${wood}`, x, y), { n: `chair${wood}`, x: x + 4, y, flip: true }, { n: table, x: x + 1, y: y + 1, deep: 2 },
  ...food.map((n, k): Item => ({ n, x: x + 1 + (food.length === 1 ? 1 : (k * 2) / (food.length - 1)), y: y + 0.1 + (k % 2) * 0.15, z: y + 1 })),
];
/** 낮은 탁자와 그 위 물건 */
const low = (x: number, y: number, wood: Wood, ...on: PieceName[]): Item[] => [at(`low${wood}`, x, y), ...on.map((n, k): Item => ({ n, x: x + (on.length === 1 ? 0.5 : k), y: y - 0.45, z: y }))];

/** 가게 탁자 위에 늘어놓는 물건. x = 첫 물건의 칸 */
const onTop = (x: number, y: number, ...on: PieceName[]): Item[] => on.map((n, k): Item => ({ n, x: x + k, y: y - 0.7, z: y }));

/** 건물 그림이 집 팩이 아닌 곳(manaTown.ts BIGS)의 방 재료 */
export const ROOM_PACK: Readonly<Record<string, RoomPack>> = {
  잡화점: 'timber', '정거장 숙소': 'timber', '현자의 집': 'half', '중앙 여관': 'half', '마을 회관': 'stone', '마법사 저택': 'castle',
  강둑집: 'timber', '낚시꾼의 집': 'stone', '목수의 집': 'timber', '약초꾼의 집': 'timber', '창고지기의 집': 'timber', 방앗간: 'timber', '수레 공방': 'timber', '철의 기사 집': 'stone', '보온석 창고': 'stone',
  '골목 서쪽 집': 'half', '재봉사 집': 'half', '남쪽 이층집': 'half', '무상 학교': 'half', 직물점: 'half', 의수상점: 'half', 빵집: 'half',
};
/** 건물 표(map.ts B)에 없는 방: 자료 이름 → 재료와 지도의 워프 방 이름들. 축사 다섯은 같은 방이라 자료 하나를 함께 쓴다 */
export const LONE_ROOMS: Readonly<Record<string, { pack: RoomPack; at: readonly string[] }>> = {
  축사: { pack: 'timber', at: ['주인공 축사', '주인공 축사 오른쪽', '마을 축사 1', '마을 축사 2', '마을 축사 3'] },
  '우리 집 지하실': { pack: 'castle', at: ['우리 집 지하실'] },
};
/** 살림집과 가게 방. 이름은 건물 이름 (map.ts B)이고, 2층 방은 뒤에 ' 2층'을 붙인다 (Building.upper). 건물이 아닌 방은 LONE_ROOMS */
const BASE_ROOMS: Readonly<Record<string, RoomPlan>> = {
  // ── 축사 28×13칸 ──
  '축사': {
    floor: [[3, 4, 20, 6], [14, 10, 1, 1]],
    items: [
      { ...at('hayRack', 3, 5), deep: 2 }, { ...at('hayPile', 3, 8), deep: 3 }, at('pail', 3, 9),
      at('crateLid', 7, 4), at('crateOpen', 7, 5), { ...at('stallFence', 9, 8), deep: 3 },
      at('crateBrace', 21, 4), at('crateNew', 22, 4), at('sackGrain', 21, 5), at('sackTied', 22, 5), { ...at('hayRack', 20, 7), deep: 2 }, at('waterTrough', 20, 8), at('pailWater', 21, 9), at('pailFeed', 22, 9),
    ],
    windows: [10, 17], slits: [6], wall: [['herbs', 13, 2], ['garlic', 14, 2], ['knives', 20, 2]],
    litter: [['straw', 10, 6], ['straw', 5, 6], ['straw', 16, 5]],
  },
  // ── 우리 집 지하실 30×18칸 ── 게임에는 아직 들어가는 길이 없다 (docs/homestead-upgrade-request.md 6장)
  '우리 집 지하실': {
    items: [at('hearth', 3, 2), { n: 'logs', x: 4, y: 2, z: 2 }],
    windows: [], wall: [['tongs', 7, 0], ['hammers', 8, 0]], zones: [['floor|thatch', 1, 2, 28, 15]],
  },
  // ── 10×8칸 ──
  '주인공 집': {
    items: [{ n: 'head2', x: 1, y: 1, flat: true }, { n: 'foot2', x: 1, y: 3, flat: true, z: QUILT }, at('stoolPlain', 1, 5), at('basketGrape', 3, 5), at('shelf3', 6, 5), at('stoolPlain', 8, 3)],
    windows: [4], wall: [['herbs', 3, 0], ['garlic', 6, 0], ['ladles', 7, 0]],
  },
  // ── 13×11칸 ──
  '약초꾼의 집': {
    items: [...bed('Teal'), at('slimCups', 4, 3), at('curio', 8, 3), ...low(10, 3, 'Plain', 'bottle', 'bowl'), ...dining(7, 5, 'Plain', ['bottle']), at('basketGreen', 1, 8), at('jar', 2, 8), at('basketLid', 3, 8)],
    windows: [5], slits: [10], wall: [['herbs', 7, 0], ['garlic', 11, 0]], rug: ['rugBlue', 7, 5, 5, 3],
  },
  '골목 동쪽 집': {
    items: [...bed('Red'), at('slimPlates', 4, 3), at('clockOak', 9, 2), at('stoolOak', 8, 3), ...dining(7, 5, 'Oak', ['mug']), at('drawers3', 1, 8), { n: 'flowers', x: 2, y: 7.1, z: 8 }],
    windows: [], slits: [8, 11], wall: [['pic2', 10, 0]], rug: ['rugRed', 7, 5, 5, 3], hearth: 5,
  },
  '골목 서쪽 집': {
    items: [...bed('Teal'), at('slimPlain', 4, 3), at('clockRed', 9, 2), at('stoolRed', 8, 3), ...dining(1, 5, 'Red', ['mug']), at('shelf2', 9, 8)],
    windows: [], slits: [8, 11], wall: [['pic4', 10, 0]], rug: ['rugBlue', 1, 5, 5, 3], hearth: 5,
  },
  '강둑집': {
    items: [...bed('Blue'), at('slimPlain', 4, 3), at('slimCups', 9, 2), at('stoolPlain', 8, 3), ...dining(1, 5, 'Plain', []), at('drawers2', 9, 8)],
    windows: [], slits: [8, 11], wall: [['pic1', 10, 0]], rug: ['rugRed', 1, 5, 5, 3], hearth: 5,
  },
  '낚시꾼의 집': {
    items: [...bed('Teal'), at('slimPlain', 4, 3), at('robeOak', 8, 3), ...low(10, 3, 'Oak', 'bowl', 'pouch'), ...dining(1, 5, 'Plain', ['mug']), at('basketOpen', 9, 8), at('basketLid', 10, 8)],
    windows: [5], slits: [11], wall: [['fish', 9, 0.5], ['knives', 7, 0]], rug: ['rugBlue', 1, 5, 5, 3],
  },
  '부모님 집': {
    items: [...bed('Red'), at('slimPlates', 4, 3), at('dishOak', 8, 3), at('robeOak', 10, 3), ...dining(1, 5, 'Oak', ['bread', 'flowers', 'mug']), at('armchair', 9, 8)],
    windows: [], slits: [4, 8], rug: ['rugFine', 1, 5, 5, 3], hearth: 5,
  },
  // ── 15×12칸 ──
  '수레 공방': {
    items: [...bed('Teal'), at('slimPlain', 4, 3), at('bench3', 9, 3), ...low(12, 3, 'Plain', 'pouch'), ...dining(1, 5, 'Plain', ['scroll']), at('stoolPlain', 2, 8), at('jar', 1, 9), at('desk3', 11, 9)],
    windows: [5, 12], slits: [8], wall: [['pic0', 7, 0]], rug: ['rugRed', 1, 5, 5, 3],
  },
  '목수의 집': {
    items: [...bed('Red'), at('slimPlates', 4, 3), at('bench3', 9, 3), at('stoolOak', 12, 3), at('clockOak', 13, 2), ...dining(1, 5, 'Oak', ['mug']), at('basketTall', 2, 8), at('jar', 1, 9), at('drawers3', 11, 9)],
    windows: [6], slits: [8, 12], wall: [['pic3', 5, 0]], rug: ['rugBlue', 1, 5, 5, 3],
  },
  '농가': {
    items: [...bed('Red'), at('slimCups', 4, 3), at('dishOak', 9, 3), at('sackGrain', 11, 3), ...low(12, 3, 'Plain', 'bread'), ...dining(9, 5, 'Plain', ['mug']), at('sackTied', 1, 9), at('sackGrain', 2, 9), at('sackNut', 3, 9), at('basketApple', 13, 9)],
    windows: [6], slits: [12], wall: [['garlic', 8, 0], ['sausages', 9, 0], ['herbs', 5, 0]], rug: ['rugBlue', 9, 5, 5, 3],
  },
  '남문 농가': {
    items: [{ n: 'head2', x: 1, y: 1, flat: true }, { n: 'foot2', x: 1, y: 3, flat: true, z: QUILT }, at('stoolPlain', 5, 3), ...low(9, 3, 'Plain', 'pouch', 'mug'), at('dishOak', 11, 3), ...dining(1, 5, 'Plain', []), at('basketGreen', 1, 9), at('basketApple', 2, 9), at('sackTied', 11, 9), at('sackNut', 12, 9), at('sackGrain', 13, 9)],
    windows: [3], slits: [9], wall: [['garlic', 5, 0], ['ladles', 10, 0], ['herbs', 13, 0]], rug: ['rugRed', 1, 5, 5, 3], hearth: 6,
  },
  '재봉사 집': {
    items: [...bed('Blue'), at('robeRed', 4, 3), ...low(9, 3, 'Red', 'pouch', 'scroll'), at('robeRed', 11, 3), ...dining(9, 5, 'Red', ['flowers'], 'tableCloth'), at('armchair', 1, 9), at('mirror', 13, 9)],
    windows: [7], slits: [10], wall: [['pic5', 6, 0], ['pic2', 9, 0], ['pic0', 13, 0]], rug: ['rugFine', 9, 5, 5, 3],
  },
  '창고지기의 집': {
    items: [...bed('Teal'), at('slimPlain', 4, 3), ...low(9, 3, 'Plain', 'pouch', 'book'), at('oldBooks', 11, 3), ...dining(9, 5, 'Plain', ['scroll']), at('shelf3', 1, 9), at('sackTied', 13, 9)],
    windows: [6], slits: [10], wall: [['shield', 8, 0], ['pic1', 13, 0]], rug: ['rugRed', 9, 5, 5, 3],
  },
  // ── 17×13칸 ──
  '과수원지기 집': {
    items: [...bed('Red'), at('robeOak', 4, 3), at('dishOak', 10, 3), at('basketApple', 12, 3), at('basketGrape', 13, 3), ...low(14, 3, 'Oak', 'bowl'), ...dining(2, 6, 'Oak', ['flowers']), at('basketApple', 2, 9), at('basketGreen', 1, 10), at('drawers2', 13, 10)],
    windows: [7, 14], slits: [12], wall: [['pic4', 6, 0], ['herbs', 9, 0], ['garlic', 13, 0]], rug: ['rugRed', 2, 6, 5, 3],
  },
  '남쪽 이층집': {
    items: [...bed('Blue'), at('robeRed', 4, 3), at('mirror', 6, 3), ...low(10, 3, 'Red', 'flowers'), at('bookRed', 12, 3), at('clockRed', 14, 3), ...dining(2, 6, 'Red', ['mug'], 'tableCloth'), at('jar', 2, 9), at('basketLid', 1, 10), at('shelfRed3', 13, 10)],
    windows: [8], slits: [11, 15], wall: [['pic3', 7, 0], ['pic1', 10, 0]], rug: ['rugFine', 2, 6, 5, 3],
  },
  '철의 기사 집': {
    items: [...bed('Blue'), at('slimPlain', 4, 3), at('armor', 6, 2), ...low(10, 3, 'Red', 'book', 'bottle'), at('armor', 12, 3), at('robeRed', 13, 3), ...dining(10, 6, 'Red', ['bottle']), at('shelfRed3', 1, 10), at('jar', 15, 10)],
    windows: [8], slits: [5, 12, 15], wall: [['swords', 6, 0], ['shield', 10, 0], ['pic5', 11, 0]], rug: ['rugFine', 10, 6, 5, 3],
  },
  // ── 가게 1층 (왼쪽 벽에 2층으로 오르는 계단이 있다. 벽에 붙는 장은 1줄에 세운다) ──
  '의원': {
    items: [
      at('slimCups', 2, 1), at('slimPlain', 3, 1), at('curio', 9, 1), at('oldBooks', 11, 1), at('jar', 11, 3),
      at('drawers2', 2, 5), at('drawers2', 4, 5), ...onTop(2, 5, 'book', 'potionRed', 'scroll', 'potionGreen'),
      at('alchTable', 9, 5), at('still', 12, 5), at('drawers2', 9, 8), ...onTop(9, 8, 'mortar', 'vials'), at('drawers2', 12, 8), ...onTop(12, 8, 'flask', 'potionAmber'), at('shelf3', 1, 9),
    ],
    windows: [6], slits: [13], wall: [['herbs', 4, 0], ['herbs', 5, 0], ['pic2', 8, 0]], rug: ['rugBlue', 6, 7, 3, 3],
  },
  '빵집': {
    items: [
      at('dishOak', 9, 1), at('sackGrain', 11, 3), at('trayRolls', 2, 5), at('trayLoaves', 3, 5), at('trayTwists', 4, 5), at('trayEmpty', 5, 5),
      at('bakeTable', 9, 5), { n: 'dough', x: 9, y: 4.2, z: 5 }, at('bakeDrawers', 12, 5), ...onTop(12, 5, 'bowlFlour', 'bowlEmpty'),
      at('bakeDrawers', 9, 8), ...onTop(9, 8, 'baguette', 'bun'), at('bakeTable', 12, 8), ...onTop(12, 8, 'pie', 'bread'),
      at('sackTied', 1, 9), at('sackGrain', 2, 9), at('basketApple', 3, 9), at('basketLid', 4, 9),
    ],
    windows: [6], slits: [12], wall: [['ladles', 8, 0], ['pans', 11, 0]], hearth: 3,
  },
  '직물점': {
    items: [
      at('robeRed', 2, 1), at('robeOak', 4, 1), at('robeRed', 9, 1), at('basketOpen', 3, 3),
      at('bench2', 1, 5), at('cloth2', 4, 5), ...onTop(4.5, 5, 'scissors'), at('cloth2', 1, 8), ...onTop(1.5, 8, 'pouch'), at('bench2', 4, 8),
      at('drawersRed2', 9, 5), at('drawersRed2', 11, 5), ...onTop(9, 5, 'scroll', 'pouch', 'scissors', 'flowers'), at('shelfRed3', 11, 9),
    ],
    windows: [7, 12], slits: [], wall: [['pic5', 6, 0], ['pic2', 11, 0]], rug: ['rugFine', 6, 7, 3, 3],
  },
  '방앗간': {
    items: [
      at('millstone', 2, 3), at('millstone', 4, 3), at('sackGrain', 6, 3), at('hopperFull', 10, 3), at('hopperHalf', 11, 3), at('hopperDone', 12, 3), at('sackTied', 13, 3), at('sackGrain', 14, 3),
      at('bakeTable', 1, 6), ...onTop(1, 6, 'meal', 'flour'), at('sackGrain', 4, 6), at('sackNut', 5, 6), at('bakeDrawers', 10, 6), at('bakeDrawers', 12, 6), ...onTop(10, 6, 'bowlFlour', 'flour', 'bowlEmpty', 'scroll'),
      at('sackTied', 1, 9), at('sackTied', 2, 9), at('bakeTable', 4, 9), ...onTop(4, 9, 'flour', 'bowlFlour'), at('sackTied', 12, 10), at('sackGrain', 13, 10), at('sackTied', 14, 10), at('basketLid', 15, 10),
    ],
    windows: [8], slits: [6, 14], wall: [['pic3', 7, 0]],
  },
  // ── 벽이 들쭉날쭉한 가게와 일터 ──
  '잡화점': {
    floor: [[2, 4, 8, 5], [4, 9, 4, 2], [4, 11, 3, 1]],
    items: [at('curio', 2, 3), at('dishOak', 4, 3), at('slimCups', 6, 3), at('sackGrain', 7, 4), at('drawers2', 3, 6), at('drawers2', 5, 6), ...onTop(3, 6, 'bread', 'bottle', 'pouch', 'egg'), at('basketApple', 9, 6)],
    windows: [], slits: [9], wall: [['ladles', 7, 2]],
  },
  '의수상점': {
    floor: [[2, 4, 8, 5], [2, 9, 4, 2]],
    items: [...shortBed(2, 4), at('curio', 6, 3), at('low3', 5, 5), { n: 'gauntlet', x: 5.2, y: 4.55, z: 5 }, { n: 'toolbox', x: 6.7, y: 4.55, z: 5 }, at('drawers2', 2, 6), ...onTop(2, 6, 'scroll', 'gauntlet'), at('breastplate', 8, 6)],
    windows: [4], slits: [9], wall: [['hammers', 8, 2]],
  },
  // 객실 문 셋이 달린 복도. 방은 문 너머에 있다
  '정거장 숙소': {
    floor: [[2, 5, 8, 5], [4, 10, 4, 2]], items: [], windows: [],
    wall: [['door', 2, 4], ['pic2', 4, 3], ['door', 5, 4], ['pic4', 7, 3], ['door', 8, 4]], rug: ['rugRed', 3, 6, 6, 3],
  },
  '경비 초소': {
    floor: [[2, 4, 8, 5], [3, 9, 4, 2]],
    items: [...shortBed(2, 4), at('halberd', 5, 4), at('polearms', 7, 3), at('breastplate', 9, 3), at('desk3', 2, 6), ...onTop(2, 6, 'scroll', 'book', 'mug'), at('tableOak', 7, 7), ...onTop(7, 7, 'plate', 'bread', 'mug')],
    windows: [4], wall: [['shield', 6, 2]],
  },
  '무상 학교': {
    floor: [[4, 3, 16, 10], [11, 1, 2, 2], [4, 13, 2, 2], [9, 13, 5, 2], [18, 13, 2, 2], [9, 15, 3, 2]],
    items: [
      at('bookOak', 4, 2), at('oldBooks', 8, 2), at('oldBooks', 14, 2), at('bookOak', 18, 2),
      at('drawers3', 4, 5), at('drawers2', 7, 5), ...onTop(4, 5, 'book', 'scroll'), at('globe', 11, 5), at('bookPile', 12, 5), at('drawers3', 15, 5), at('drawers2', 18, 5), ...onTop(15, 5, 'mortar', 'vials', 'flask'),
      at('table2', 6, 10), ...onTop(6, 10, 'book'), at('table2', 10, 10), at('table2', 12, 10), ...onTop(12, 10, 'scroll', 'book'), at('table2', 15, 10), at('table2', 17, 10), ...onTop(16, 10, 'book'),
      at('tablePlain', 6, 12), ...onTop(7, 12, 'scroll'), at('table2', 10, 12), ...onTop(10, 12, 'book'), at('tablePlain', 15, 12), ...onTop(15, 12, 'book', 'scroll'),
      at('potted', 5, 13), at('stoolPlain', 12, 13), at('stoolPlain', 13, 13), at('potted', 18, 13),
    ],
    windows: [6, 16], slits: [10, 13], wall: [['door', 11, 0]],
  },
  '보온석 창고': {
    floor: [[2, 3, 10, 8], [5, 11, 4, 2]],
    items: [
      at('strongbox', 7, 2), at('caskOre', 2, 3), at('caskOre', 3, 3), at('slimPlain', 5, 3), at('crateLid', 10, 3), at('cask', 6, 4), at('caskOre', 9, 4), at('drawers3', 4, 7), ...onTop(4, 7, 'scroll', 'book', 'pouch'), at('drawers3', 9, 7), ...onTop(9, 7, 'ingots', 'mug'), at('drawers2', 7, 8),
      at('shelf3', 2, 10), at('crateBrace', 5, 10), at('crateLid', 6, 10), at('crateBrace', 9, 10), at('crateOpen', 10, 10),
    ],
    windows: [], slits: [4, 11], wall: [['shield', 6, 1]],
  },
  '대장간': {
    floor: [[6, 4, 10, 10], [16, 5, 1, 9], [17, 7, 1, 5], [1, 8, 5, 4], [2, 12, 4, 2], [1, 7, 2, 1], [2, 5, 1, 2], [3, 14, 4, 1], [8, 14, 3, 5], [12, 14, 4, 1]],
    items: [
      { ...at('forge', 13, 13), deep: 6 }, { ...at('crateBrace', 15, 9), deep: 2 }, { ...at('caskOre', 15, 11), deep: 2 }, { ...at('caskOpen', 15, 13), deep: 2 },
      at('breastplate', 12, 4), at('grindstone', 13, 5), at('swordStand', 15, 6), at('caskOpen', 6, 8), at('bench3', 3, 13), at('cask', 17, 10), at('polearms', 12, 3),
    ],
    windows: [6], slits: [15], wall: [['tongs', 11, 2], ['hammers', 14, 2], ['shield', 4, 6]],
  },
  '대장간 지하': {
    floor: [[1, 4, 3, 5], [7, 4, 3, 5], [4, 7, 3, 2], [2, 9, 1, 1], [8, 9, 1, 1], [4, 9, 3, 5]],
    items: [at('cask', 1, 4), at('caskOre', 3, 4), at('crateBrace', 7, 4), at('crateOpen', 9, 4)],
    windows: [], wall: [['tongs', 2, 2], ['hammers', 8, 2]], hearth: 4, forge: true,
  },
  '현자의 집': {
    items: [...bed('Blue'), at('robeRed', 4, 3), at('oldBooks', 10, 3), ...low(12, 3, 'Red', 'scroll', 'book'), ...dining(10, 6, 'Red', ['bottle', 'flowers', 'book'], 'tableCloth'), at('armchair', 1, 10), at('clockRed', 15, 10)],
    windows: [12], slits: [9, 15], wall: [['pic5', 14, 0]], rug: ['rugFine', 10, 6, 5, 3], hearth: 6,
  },
  // ── 큰 방 ──
  // 여관 탁자 위의 음식은 여기 적지 않는다. 진짜로 차려진 것만 render/render.ts가 그린다 (village/dishes.ts)
  '중앙 여관': {
    floor: [[2, 4, 13, 9], [7, 13, 3, 2]],
    items: [
      at('dishOak', 2, 3), at('cask', 2, 4), at('caskOpen', 6, 4), { ...at('drawers2', 3, 6), free: true }, at('stoolOak', 5, 6),
      at('chairOak', 11, 6), { ...at('chairOak', 14, 6), flip: true }, { ...at('table2', 12, 6), free: true }, ...onTop(12.5, 6, 'flowers'),
      ...seats(2, 8), { ...at('round2', 3, 8), free: true }, ...onTop(3.5, 8, 'candle'), ...seats(11, 8), { ...at('round2', 12, 8), free: true }, ...onTop(12.5, 8, 'candle'),
      ...seats(2, 11), at('table2', 3, 12), at('stoolOak', 2, 12), at('stoolOak', 5, 12),
      ...seats(11, 11), at('table2', 12, 12), at('stoolOak', 11, 12), at('stoolOak', 14, 12),
    ],
    windows: [4, 11], wall: [['shield', 10, 2], ['antlers', 13, 2.5]], rug: ['rugRed', 6, 8, 5, 3], fireplace: [7, 5],
  },
  '마을 회관': {
    floor: [[2, 9, 9, 5], [5, 14, 4, 3]],
    items: [
      { n: 'headGold2', x: 2, y: 8, flat: true }, { n: 'footGold2', x: 2, y: 9, flat: true, z: 9.7 }, at('bookRed', 6, 8), at('halberd', 9, 8),
      at('tableRed', 4, 12), at('drawersRed2', 7, 12), ...onTop(4, 12, 'candle', 'scroll', 'book', 'pouch', 'candle'), at('globe', 2, 13), at('bookPile', 3, 13), at('potted', 10, 13),
    ],
    windows: [], slits: [4, 10], wall: [['bannerLion', 5, 8], ['bannerCross', 8, 8]], rug: ['rugRed', 3, 10, 7, 2],
  },
  // 방 여러 개가 이어진 저택: 왼쪽 위 침실, 가운데 위 연회장, 가로 복도, 왼쪽 아래 교실, 가운데 서재, 오른쪽 아래 마법 연구실, 맨 아래 현관. 오른쪽 위 식당은 지도에서 통째로 막혀 있어 닫힌 문만 둔다
  '마법사 저택': {
    floor: [[4, 7, 15, 5], [21, 7, 25, 6], [4, 12, 2, 1], [8, 12, 7, 1], [17, 12, 2, 1], [8, 13, 1, 1], [14, 13, 1, 1], [21, 13, 10, 1], [36, 13, 10, 1], [9, 14, 6, 2], [25, 14, 2, 2], [32, 14, 4, 2], [41, 14, 2, 3], [54, 14, 4, 2], [10, 16, 3, 1], [25, 16, 1, 1], [32, 16, 3, 1], [54, 16, 3, 1], [4, 17, 59, 1], [4, 18, 59, 2], [10, 20, 4, 2], [21, 20, 3, 17], [31, 20, 6, 2], [43, 20, 3, 17], [53, 20, 6, 2], ...MANOR_BEDROOM.floor, [10, 22, 3, 1], [32, 22, 3, 1], [54, 22, 4, 1], [4, 23, 15, 10], [30, 23, 7, 1], [49, 23, 13, 1], [31, 24, 6, 3], [48, 24, 15, 9], [28, 27, 11, 3], [32, 30, 4, 5], [4, 33, 1, 2], [10, 33, 3, 2], [18, 33, 1, 2], [48, 33, 1, 2], [54, 33, 3, 2], [62, 33, 1, 2], [21, 37, 25, 1], [25, 38, 17, 2], [30, 40, 7, 1], [32, 41, 4, 3], [32, 44, 1, 1], [34, 44, 2, 1]],
    tall: 10, gothic: [[13, 6], [17, 6], [27, 6], [38, 6]],
    zones: [['floorWood', 4, 7, 15, 9], ['floorTile', 21, 7, 25, 7], ['floorWood', 4, 23, 15, 12], ['floorWood', 28, 20, 11, 15]],
    items: [
      // 침실
      { n: 'headGold2', x: 4, y: 6, flat: true }, { n: 'footGold2', x: 4, y: 7, flat: true, z: 7.7 }, at('nightGold', 6, 7), at('shelfRed3', 10, 7), at('robeGold', 15, 7),
      at('globe', 7, 10), at('drawersGold', 10, 10), ...onTop(10, 10, 'scroll', 'candle'), at('geode', 16, 10), at('stoolRed', 12, 11), at('lectern', 15, 11), at('candleStand', 9, 12), at('candleStand', 13, 12),
      // 식구 침실
      ...MANOR_BEDROOM.beds.flatMap(([x, y]): Item[] => [{ n: 'headGold2', x, y: y - 1, flat: true }, { n: 'footGold2', x, y, flat: true, z: y + 0.7 }]), ...MANOR_BEDROOM.items.map(([n, x, y]) => at(n, x, y)),
      // 연회장
      at('bookWide', 22, 6), at('bookWide', 41, 6), at('halberd', 31, 6), at('throne', 32.5, 6), { ...at('halberd', 35, 6), flip: true },
      at('drawersGold', 30, 8), at('tableRed', 32, 8), at('drawersGold', 35, 8), ...onTop(30, 8, 'candle', 'bottle', 'plate', 'roast', 'plate', 'bread', 'candle'),
      at('tableRed', 21, 12), at('drawersGold', 24, 12), at('tableRed', 26, 12), ...onTop(21, 12, 'plate', 'ham', 'bowl', 'candle', 'bottle', 'plate', 'bread', 'plate'),
      at('tableRed', 38, 12), at('drawersGold', 41, 12), at('tableRed', 43, 12), ...onTop(38, 12, 'plate', 'roast', 'plate', 'bottle', 'candle', 'bowl', 'bread', 'plate'),
      // 복도
      { ...at('drawersRed2', 6, 19), deep: 2 }, ...onTop(6, 19, 'candle', 'bookPile'), at('brazier', 9, 19), { ...at('drawersRed2', 15, 19), deep: 2 }, ...onTop(15, 19, 'flowers', 'candle'),
      { ...at('drawersRed2', 50, 19), deep: 2 }, ...onTop(50, 19, 'candle', 'flowers'), { ...at('drawersRed2', 59, 19), deep: 2 }, ...onTop(59, 19, 'scroll', 'candle'),
      // 교실
      at('bookRed', 5, 22), at('bookOak', 15, 22), at('drawersRed2', 4, 25), at('drawersRed2', 6, 25), ...onTop(4, 25, 'book', 'scroll', 'candle', 'book'), at('low3', 10, 25), ...onTop(10, 25, 'vials', 'flask', 'mortar'), at('alchTable', 15, 25), at('still', 17, 25),
      at('tableOak', 6, 30), at('table2', 9, 30), at('tableOak', 11, 30), at('table2', 14, 30), at('tableOak', 16, 30), ...onTop(6, 30, 'book', 'candle', 'scroll'), ...onTop(11, 30, 'scroll', 'book', 'candle'), ...onTop(16, 30, 'candle', 'scroll', 'book'),
      at('bench3', 6, 32), at('bench3', 14, 32), at('globe', 10, 33), at('bookPile', 11, 33),
      // 서재
      at('bookRed', 28, 26), at('bookOak', 37, 26), at('candelabra', 28, 28), at('chairRed', 32, 28), { ...at('chairRed', 34, 28), flip: true }, at('candelabra', 38, 28), at('table2', 30, 29), ...onTop(30, 29, 'book', 'scroll'), at('table2', 35, 29), ...onTop(35, 29, 'scroll', 'book'),
      // 마법 연구실
      at('bookRed', 50, 22), at('bookOak', 59, 22), at('low3', 50, 24), ...onTop(50, 24, 'potionRed', 'potionGreen', 'potionAmber'), at('still', 59, 24),
      at('crystal', 51, 29), at('geode', 58, 30), at('lectern', 52, 31), at('bookPile', 53, 31), at('crystal', 57, 31), at('candelabra', 49, 32), at('globe', 55, 32), at('candelabra', 61, 32), at('lecternFlat', 54, 34), at('lectern', 56, 34),
      // 현관
      at('potted', 31, 40),
    ],
    windows: [],
    wall: [
      ['painting', 7, 4], ['bannerLion', 26, 4], ['bannerCross', 30, 5], ['bannerLion', 36, 5], ['bannerCross', 40, 4],
      ['pic2', 5, 15], ['pic4', 7, 15], ['painting', 17, 15.5], ['bannerLion', 21, 15.5], ['pic1', 23, 15], ['bannerCross', 28, 15.5], ['pic5', 30, 15], ['pic3', 37, 15], ['bannerCross', 39, 15.5], ['painting', 44, 15.5], ['shield', 47, 15], ['bannerLion', 49, 15.5], ['pic0', 59, 15], ['pic2', 61, 15],
      ['pic1', 17, 21], ['pic3', 8, 21], ['pic0', 25, 35], ['bannerLion', 27, 35.5], ['painting', 29, 35.5], ['painting', 37, 35.5], ['bannerLion', 40, 35.5], ['pic4', 42, 35],
    ],
    rugs: [['rugBlue', 8, 8, 7, 4], ['rugBlue', 53, 9, 6, 3], ['rugRed', 28, 9, 11, 3], ['rugFine', 31, 23, 6, 4], ['rugFine', 52, 25, 7, 5], ['rugRed', 32, 37, 4, 7]],
  },
  // ── 2층 살림방 (맨 아래 바닥줄 가운데가 내려가는 계단 구멍이다) ──
  '의원 2층': {
    items: [...bed('Teal'), at('slimCups', 4, 3), at('oldBooks', 8, 3), ...low(10, 3, 'Plain', 'bottle', 'scroll'), ...dining(7, 5, 'Plain', ['flowers']), at('shelf3', 1, 8)],
    windows: [5], slits: [10], wall: [['herbs', 7, 0], ['pic2', 11, 0]], rug: ['rugFine', 7, 5, 5, 3],
  },
  '방앗간 2층': {
    items: [...bed('Red'), at('slimPlain', 4, 3), at('clockOak', 11, 2), ...dining(7, 5, 'Oak', ['mug']), at('sackGrain', 1, 8), at('sackNut', 2, 8), at('sackTied', 3, 8)],
    windows: [7], slits: [5], wall: [['garlic', 9, 0], ['pic3', 10, 0]], rug: ['rugBlue', 7, 5, 5, 3],
  },
  '대장간 2층': {
    items: [...bed('Blue'), at('robeRed', 4, 3), at('dishRed', 9, 3), at('armor', 11, 3), ...low(12, 3, 'Red', 'mug'), ...dining(1, 5, 'Red', []), at('stoolRed', 2, 8), at('jar', 1, 9), at('shelfRed3', 11, 9)],
    windows: [6], slits: [12], wall: [['shield', 8, 0], ['swords', 10, 0]], rug: ['rugRed', 1, 5, 5, 3],
  },
  '직물점 2층': {
    items: [...bed('Blue'), at('slimPlates', 4, 3), ...low(9, 3, 'Red', 'pouch', 'scroll'), at('robeRed', 11, 3), ...dining(9, 5, 'Red', ['flowers'], 'tableCloth'), at('drawers3', 1, 9), at('mirror', 13, 9)],
    windows: [6], slits: [13], wall: [['pic5', 8, 0], ['pic2', 10, 0]], rug: ['rugFine', 9, 5, 5, 3],
  },
  // 세 식구가 한 줄로 자고, 침대 아랫줄은 왼쪽 칸만 막혀 있다
  '잡화점 2층': {
    items: [{ n: 'headRed', x: 1, y: 1, flat: true }, { n: 'footShort', x: 1, y: 2, flat: true, z: QUILT }, at('stoolOak', 1, 3), at('robeOak', 9, 3), at('curio', 11, 3), ...dining(1, 5, 'Oak', ['plate', 'bread', 'mug']), at('basketApple', 2, 8), at('basketLid', 1, 9), at('shelf3', 11, 9)],
    windows: [5], slits: [8, 13], wall: [['pic0', 7, 0], ['pic4', 4, 0]], rug: ['rugRed', 1, 5, 5, 3],
  },
  '빵집 2층': {
    items: [...bed('Red'), at('robeOak', 4, 3), at('slimCups', 9, 3), ...low(10, 3, 'Oak', 'bread', 'egg'), ...dining(9, 5, 'Oak', ['flowers']), at('desk3', 1, 9), at('basketApple', 13, 9)],
    windows: [6], slits: [13], wall: [['ladles', 8, 0], ['pans', 10, 0], ['garlic', 12, 0]], rug: ['rugBlue', 9, 5, 5, 3],
  },
};
/** 침실이 딸린 방: 본채 그림에 침실 바닥·침대·가구·창을 더한다 (map/homePlan.ts) */
function withWing(name: string, plan: RoomPlan): RoomPlan {
  const w = HOME_WINGS[name];
  if (!w) return plan;
  const x = wingX(w), beds = wingBeds(w);
  return {
    ...plan,
    floor: [...(plan.floor ?? [[1, w.top, w.edge, w.rows]]), ...wingFloor(w)],
    items: [
      ...plan.items,
      ...beds.flatMap(([bx, by]): Item[] => [{ n: 'head2', x: bx, y: by - 1, flat: true }, { n: 'foot2', x: bx, y: by + 1, flat: true, z: by + 0.7 }]),
      ...wingItems(w).map(([n, ix, iy]) => at(n, ix, iy)),
    ],
    slits: [...(plan.slits ?? []), x + 2],
    wall: [...(plan.wall ?? []), [`pic${name.length % 6}`, x, w.top - 2], [`pic${(name.length + 3) % 6}`, x + 4, w.top - 2]],
  };
}
export const MANA_ROOMS: Readonly<Record<string, RoomPlan>> = Object.fromEntries(Object.entries(BASE_ROOMS).map(([name, plan]) => [name, withWing(name, plan)]));
