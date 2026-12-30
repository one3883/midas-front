// Mana Seed 실내 자료(축사, 우리 집 지하실. 나머지는 map/roomPlan.ts): 방마다 가구·창·벽걸이가 어디에 놓이는지. 순수 자료와 계산만 둔다.
// 벽·바닥·테두리는 방 크기만 보고 render/mana.ts가 깔고, 그 재료는 집 바깥과 같은 팩을 쓴다 (manaTown.ts MANA_HOUSES의 pack).
// 칸은 방 왼쪽 위에서 센다. 네모난 방은 0·1줄이 벽, 2줄부터 바닥이고, 그림만 벽을 한 줄 위(-1)까지 올린다. 들쭉날쭉한 방은 floor에 바닥 네모들을 적으면 벽이 그 위에 저절로 선다.
// 지킬 것: 서 있는 가구는 지도에서 원래 막힌 칸에만 놓고, 막힌 칸은 빠짐없이 덮는다 (scripts/test-gameplay.ts가 본다).
import { LAMP_CUTS, LAMP_KINDS } from './lampArt.ts';
import { bedsIn, NEW_ROOMS, tableItems, type Item, type NewRoom } from '../map/roomPlan.ts';
import type { Cut } from './manaPlace';

const COZY = 'Cozy Furnishings 2.3/cozy furnishings ';
const STAIRS = 'Timber Roof Home 4.2b/extras/bonus wooden stairs v1', ALCHEMY = 'Alchemy Gear 2.0/alchemy ', MILL = 'Mill & Bakery/mill and bakery', SMITH = 'Smithing Gear 2.0/blacksmithing sheets/blacksmithing ', CRATES = 'Village Accessories 2.3/village accessories 16x32', LIBRARY = 'Grand Library 2.2/grand library v01';
const FARM = 'Livestock Accessories/';
const RUINS = 'Iconic Homestead 2.1/iconic homestead ruins v1', DUNGEON = 'Castle Dungeon 1.4/castle dungeon v01';
const HEARTH = 'Half-Timber Home 4.2/extras/bonus fireplace';
/** 집 팩마다 실내 시트. 넷 모두 칸 배치가 같다 */
export const ROOM_SHEETS = {
  thatch: 'Thatch Roof Home 4.1/home interiors, thatch roof v1',
  timber: 'Timber Roof Home 4.2b/home interiors, timber roof',
  half: 'Half-Timber Home 4.2/home interiors, half-timber',
  stone: 'Stonework Home 3.2/home interiors, stonework',
} as const;
/** 성 실내 시트(마법사 저택과 우리 집 지하실)는 칸 배치가 달라 조각을 따로 적는다 */
const CASTLE = 'Iconic Castle 2.0/castle interiors', CANDLES = 'Animated Candles 4.1/animated candles anim ';
export type RoomPack = keyof typeof ROOM_SHEETS | 'castle' | 'inn' | 'innUp' | 'keep' | 'manor' | 'dungeon' | 'library';
/** 여관 시트: 벽이 네 줄이다 (inn = 1층 돌벽, innUp = 2층 회벽) */
const INN = 'Iconic Homestead 2.1/iconic interiors';
export const isInnPack = (p: RoomPack): p is 'inn' | 'innUp' => p === 'inn' || p === 'innUp';
/** 성채 시트(마을 회관): 벽이 여섯 줄이다 */
const KEEP = 'Fortified Keep 1.3/fortified keep, interior v01';
/** 벽이 몇 줄인가 */
export const wallRows = (p: RoomPack) => (p === 'keep' ? 6 : p === 'manor' ? 5 : isInnPack(p) || p === 'dungeon' || p === 'library' ? 4 : 3);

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
  // 2층 바닥의 계단 구멍(왼쪽에서 오른쪽으로 내려간다)과 그 앞을 막는 난간
  stairwell: { file: STAIRS, at: [4, 0, 4, 4] }, wellRail: { file: STAIRS, at: [4, 4, 4, 2] },
  // 벽을 타고 왼쪽 위로 오르는 계단과 앞쪽 난간. 여관은 돌벽까지 함께 그려진 오른쪽 위로 오르는 계단
  wallStairs: { file: STAIRS, at: [8, 9, 4, 6] }, wallRail: { file: STAIRS, at: [12, 10, 4, 5] }, innStairs: { file: 'Iconic Homestead 2.1/iconic interiors', at: [0, 20, 4, 6] },
  // 지하실로 내려가는 바닥 문: 뒤로 젖힌 뚜껑, 돌테 두른 구멍과 사다리
  trapdoor: { file: 'Iconic Homestead 2.1/iconic interiors', at: [15, 10, 2, 3] },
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
  bakeTable: { file: MILL, at: [6, 4, 2, 2] }, bakeDrawers: { file: MILL, at: [6, 6, 2, 2] }, millstone: { file: MILL, at: [8, 5, 2, 3] }, millstone1: { file: MILL, at: [10, 5, 2, 3] }, millstone2: { file: MILL, at: [12, 5, 2, 3] }, millstone3: { file: MILL, at: [14, 5, 2, 3] },
  // 빵집 화덕(팩 견본 그림대로): 세 칸 화덕 몸통과 굴뚝, 왼쪽 작은 아궁이, 구멍에 넣은 쇠판, 구멍 위 돌테. 진열대는 세 칸이다
  bakeOven: { file: HEARTH, at: [1, 0, 3, 3] }, chimney: { file: HEARTH, at: [2, 0, 1, 1] }, stoveTop: { file: HEARTH, at: [4, 1, 1, 1] }, stoveLow: { file: HEARTH, at: [5, 2, 1, 1] }, panRolls: { file: MILL, at: [2, 4, 1, 1] }, panTwists: { file: MILL, at: [4, 4, 1, 1] }, ovenArch: { file: MILL, at: [0, 4, 1, 1] },
  bakeLeft: { file: MILL, at: [6, 6, 1, 2] }, bakeMid: { file: MILL, at: [6.5, 6, 1, 2] }, bakeRight: { file: MILL, at: [7, 6, 1, 2] }, loaf: { file: MILL, at: [11, 0, 1, 1] }, loafRound: { file: MILL, at: [10, 0, 1, 1] }, pieBlue: { file: MILL, at: [15, 0, 1, 1] },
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
  round2: cut('32x32', 10, 6), candle: { file: `${CANDLES}16x16 v01`, at: [0, 2, 1, 1] }, // 자리와 크기만 쓴다. 그림은 방에 어울리는 등불로 바뀐다 (lampArt.ts)
  headGold2: cut('32x32', 12, 10), footGold2: { file: `${COZY}32x32`, at: [14, 11, 2, 1] },
  bannerLion: { file: 'Fortified Keep 1.3/fortified keep, interior v01', at: [7, 5, 1, 2] }, bannerCross: { file: 'Fortified Keep 1.3/fortified keep, interior v01', at: [7, 7, 1, 2] },
  // 마법사 저택: 금테 가구와 왕좌, 촛대, 수정과 독서대, 방마다 다른 바닥
  throne: { file: CASTLE, at: [17, 11, 2, 5] }, chairGold: { file: CASTLE, at: [19, 11, 1, 2] }, chairFrontGold: { file: CASTLE, at: [19, 9, 1, 2] }, stoolGold: { file: CASTLE, at: [20, 10, 1, 1] }, headCastle: { file: CASTLE, at: [24, 9, 3, 2] }, footCastle: { file: CASTLE, at: [24, 11, 3, 2] }, column: { file: CASTLE, at: [11, 0, 1, 5] }, moon: { file: LIBRARY, at: [13, 5, 3, 3] },
  feastL: { file: CASTLE, at: [19, 13, 1, 3] }, feastM: { file: CASTLE, at: [20, 13, 1, 3] }, feastR: { file: CASTLE, at: [21, 13, 1, 3] }, nightGold: { file: CASTLE, at: [27, 11, 1, 2] }, drawersGold: { file: CASTLE, at: [27, 9, 2, 2] }, robeGold: { file: CASTLE, at: [29, 10, 2, 3] }, clockGold: { file: CASTLE, at: [31, 10, 1, 3] }, doorCastle: { file: CASTLE, at: [15, 10, 2, 3] },
  // 등불(lampArt.ts)도 이름과 크기로 자리를 잡는다. 움직이는 그림은 lamp| 조각이다
  ...Object.fromEntries(Object.entries(LAMP_KINDS).map(([name, { sheet, row, h }]): [string, Cut] => [name, { file: `${CANDLES}${sheet} v01`, at: [0, row, 1, h] }])),
  bookWide: { file: LIBRARY, at: [0, 4, 4, 4] }, geode: { file: LIBRARY, at: [11, 6, 1, 2] }, crystal: { file: LIBRARY, at: [12, 6, 1, 2] }, lectern: { file: LIBRARY, at: [10, 12, 1, 2] }, lecternFlat: { file: LIBRARY, at: [11, 12, 1, 2] },
  floorWood: { file: LIBRARY, at: [11, 1, 1, 1] }, floorTile: { file: CASTLE, at: [26, 6, 1, 1] },
  // 축사: 건초 더미와 건초 시렁, 여물통과 물통, 둥지, 들통, 칸막이 울타리, 바닥에 흩은 짚
  hayPile: { file: `${FARM}hay pile 48x48`, at: [0, 0, 3, 3] }, hayRack: { file: `${FARM}livestock accessories`, at: [13, 0, 3, 2] }, feedTrough: { file: `${FARM}livestock accessories`, at: [10, 2, 3, 1] }, waterTrough: { file: `${FARM}livestock accessories`, at: [10, 5, 3, 1] },
  nestEggs: { file: `${FARM}livestock accessories`, at: [12, 0, 1, 1] }, pail: { file: `${FARM}livestock accessories`, at: [4, 2, 1, 1] }, pailFeed: { file: `${FARM}livestock accessories`, at: [4, 3, 1, 1] }, pailWater: { file: `${FARM}livestock accessories`, at: [5, 3, 1, 1] },
  straw: { file: `${FARM}livestock accessories`, at: [0, 2, 4, 3] }, stallFence: { file: 'Fences & Walls 3.1/plank fence 16x16', at: [3, 0, 1, 3] },
  // 새 살림집: 개수대, 한 칸 탁자, 흔들의자, 앞을 보는 의자. 문틀은 기둥(왼쪽 여섯 점)과 보(아래쪽 여섯 점)를 오려 쓴다
  sink: cut('16x48', 4, 0), side1P: cut('16x32', 6, 4), rocker: cut('32x32', 0, 2), chairFrontPlain: cut('16x32', 3, 4), chairFrontOak: cut('16x32', 3, 6), chairFrontRed: cut('16x32', 3, 8),
  doorPost: { file: 'Iconic Homestead 2.1/iconic interiors', at: [15, 7, 1, 2] }, doorBeam: { file: 'Iconic Homestead 2.1/iconic interiors', at: [12, 2, 3, 1] },
  // 던전과 지하실의 돌 마감: 벽이 끊기는 양 끝의 둥근 모서리, 벽이 한 칸뿐인 곳의 돌기둥, 한가운데 두 칸이 뚫린 돌 문틀(네 칸, 가운데 세 칸만 쓴다)
  stoneEndL: { file: DUNGEON, at: [22, 12, 1, 4] }, stoneEndR: { file: DUNGEON, at: [32, 12, 1, 4] }, stonePost: { file: DUNGEON, at: [28, 5, 2, 5] }, stoneDoor: { file: DUNGEON, at: [11, 7, 4, 4] },
  // 여관: 두 줄 긴 탁자, 술청 탁자, 벽 앞 기둥. 의원: 환자 침대(잠자리로 세지 않는다)
  tallOak: { file: `${COZY}variable size`, at: [3, 7, 3, 3] }, barTop: { file: `${COZY}variable size`, at: [4, 13, 2, 2] }, pillar: { file: INN, at: [2, 16, 1, 4] },
  sickHead: cut('32x32', 12, 4), sickFoot: cut('32x32', 14, 4),
  // 낡은 빈집: 텅 빈 장, 뚜껑이 부서진 궤짝, 장작더미, 짚만 남은 침대, 바닥에 흩어진 널빤지와 돌조각, 해진 깔개
  bareOak: cut('32x32', 22, 6), barePlain: cut('32x32', 22, 4), bareRed: cut('32x32', 22, 8), brokenCrate: { file: CRATES, at: [11, 2, 1, 2] }, lumber: { file: CRATES, at: [13, 2, 1, 2] }, bedStraw: { file: `${FARM}livestock accessories`, at: [1, 3, 2, 1] },
  plank0: { file: RUINS, at: [6, 0, 1, 1] }, plank1: { file: RUINS, at: [6, 1, 1, 1] }, rubble0: { file: DUNGEON, at: [27, 6, 1, 1] }, rubble1: { file: DUNGEON, at: [27, 7, 1, 1] }, rubble2: { file: DUNGEON, at: [27, 9, 1, 1] }, rugWorn: { file: DUNGEON, at: [20, 18, 4, 4] },
  // 마을 회관: 지붕 달린 큰 침대, 금빛 소파, 붉은 긴 탁자와 걸상, 갑옷 병정, 긴 깃발, 초상화, 붉은 길. 초소: 쇠창살
  headCanopy: { file: `${COZY}48x80`, at: [3, 0, 3, 3] }, footCanopy: { file: `${COZY}48x80`, at: [3, 3, 3, 2] }, sofaGold: cut('32x32', 6, 10), tallRed: { file: `${COZY}variable size`, at: [6, 7, 3, 3] }, benchRed: cut('32x32', 8, 8), halberdR: cut('16x48', 10, 0),
  bannerLong: { file: KEEP, at: [6, 5, 1, 4] }, lordHat: cut('32x32', 12, 0), lordLady: cut('32x32', 14, 0), carpet: { file: KEEP, at: [7, 10, 3, 3] }, bars: { file: DUNGEON, at: [27, 19, 1, 3] },
  // 던전에서 올라오는 돌계단, 회관의 레버와 비밀 벽 뒤의 굴
  stoneUp: { file: KEEP, at: [12, 14, 2, 2] }, leverUp: { file: KEEP, at: [8, 0, 1, 2] }, leverDown: { file: KEEP, at: [9, 0, 1, 2] }, secretWay: { file: KEEP, at: [10, 14, 2, 2] },
  // 마을 도서관: 네 칸 책장은 bookWide. 난간, 긴 의자, 안내 팻말, 접수대, 책 사다리, 흩어진 책, 겹쳐 만든 진열장 (scripts/library-art.mjs)
  railL: { file: LIBRARY, at: [3, 9, 1, 1] }, railM: { file: LIBRARY, at: [4, 9, 1, 1] }, railR: { file: LIBRARY, at: [5, 9, 1, 1] },
  benchPink: { file: LIBRARY, at: [7, 12, 3, 2] }, benchTall: { file: LIBRARY, at: [6, 12, 1, 3] }, bookStep: { file: LIBRARY, at: [14, 8, 2, 3] }, bookHeap: { file: LIBRARY, at: [12, 12, 2, 2] },
  bookTeal: { file: LIBRARY, at: [14, 11, 1, 1] }, bookSmall: { file: LIBRARY, at: [15, 11, 1, 1] }, openBook: { file: LIBRARY, at: [14, 15, 2, 1] }, mapSheet: { file: LIBRARY, at: [7, 6, 2, 1] },
  libDesk: { file: LIBRARY, at: [8, 10, 3, 2] }, libDrawers: { file: LIBRARY, at: [12, 10, 2, 2] }, stoolLib: { file: LIBRARY, at: [11, 11, 1, 1] }, doubleDoor: { file: LIBRARY, at: [6, 10, 2, 2] },
  caseGems: { file: '@libCaseGems', at: [0, 0, 3, 3] }, caseMap: { file: '@libCaseMap', at: [0, 0, 3, 3] }, caseTall: { file: '@libCaseTall', at: [0, 0, 1, 4] }, caseBlue: { file: '@libCaseBlue', at: [0, 0, 1, 3] }, caseGold: { file: '@libCaseGold', at: [0, 0, 1, 3] },
  slope: { file: '@libStair', at: [0, 0, 6, 7] }, rugLibrary: { file: LIBRARY, at: [13, 0, 3, 3] },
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
  ...Object.entries(LAMP_CUTS),
  ...Object.entries(ROOM_SHEETS).flatMap(([pack, file]): [string, Cut][] => [
    [`in|floor|${pack}`, { file, at: [0, 9, 5, 4] }], [`in|wall|${pack}`, { file, at: [17, 13, 6, 3] }], [`in|corner|${pack}`, { file, at: [6, 12, 2, 3] }], [`in|window|${pack}`, { file, at: [24, 1, 6, 3] }], [`in|door|${pack}`, { file, at: [19, 1, 2, 2] }],
  ]),
  // 성 벽: 벽돌 두 줄과 나무 굽, 벽 끝(왼쪽 0·오른쪽 2번 칸), 다섯 줄 높이 고딕 창(어두운 것 0·밝은 것 4번 칸)
  ['in|floor|castle', { file: CASTLE, at: [18, 5, 2, 2] }], ['in|wall|castle', { file: CASTLE, at: [12, 10, 3, 3] }], ['in|corner|castle', { file: CASTLE, at: [2, 4, 3, 4] }], ['in|window|castle', { file: CASTLE, at: [18, 0, 6, 5] }],
  ['in|floor|manor', { file: CASTLE, at: [18, 5, 2, 2] }], ['in|wall|manor', { file: CASTLE, at: [12, 10, 3, 3] }], ['in|corner|manor', { file: CASTLE, at: [2, 4, 3, 4] }], ['in|window|manor', { file: CASTLE, at: [18, 0, 6, 5] }],
  // 여관 벽: 가운데 한 줄, 네 칸마다 선 기둥, 벽 끝(왼쪽 0·오른쪽 3번 칸). 밝은 창은 아래 두 줄이 바닥에 든 볕이다
  ...([['inn', 6], ['innUp', 2]] as const).flatMap(([pack, top]): [string, Cut][] => [
    [`in|floor|${pack}`, { file: INN, at: [0, 12, 10, 3] }], [`in|wall|${pack}`, { file: INN, at: [2, top + 1, 1, 4] }], [`in|post|${pack}`, { file: INN, at: [15, top, 1, 4] }], [`in|corner|${pack}`, { file: INN, at: [5, top, 4, 4] }],
    [`in|window|${pack}`, { file: INN, at: [12, 8, 1, 4] }], [`in|windowDark|${pack}`, { file: INN, at: [12, 4, 1, 2] }],
  ]),
  ['in|floor|keep', { file: KEEP, at: [0, 11, 3, 4] }], ['in|wall|keep', { file: KEEP, at: [0, 2, 2, 6] }], ['in|corner|keep', { file: KEEP, at: [2, 2, 1, 6] }], ['in|window|keep', { file: KEEP, at: [5, 5, 1, 5] }], ['in|windowDark|keep', { file: KEEP, at: [3, 3, 1, 3] }],
  // 지하실과 던전: 갓돌 아래 벽돌 세 줄과 굽돌. 창은 없다(칸만 맞춘다)
  ['in|floor|dungeon', { file: DUNGEON, at: [1, 0, 3, 3] }], ['in|wall|dungeon', { file: DUNGEON, at: [7, 7, 2, 4] }], ['in|corner|dungeon', { file: DUNGEON, at: [7, 7, 1, 4] }], ['in|window|dungeon', { file: DUNGEON, at: [6, 8, 1, 2] }],
  // 도서관: 네 줄 판자벽(왼쪽 끝 0·가운데 1·오른쪽 끝 2번 칸)과 네 줄 높이 창. 밝은 창은 아래 두 줄이 바닥에 든 볕이다
  ['in|floor|library', { file: LIBRARY, at: [11, 1, 1, 1] }], ['in|wall|library', { file: LIBRARY, at: [1, 8, 1, 4] }], ['in|corner|library', { file: LIBRARY, at: [0, 8, 3, 4] }], ['in|window|library', { file: LIBRARY, at: [4, 2, 1, 6] }], ['in|windowDark|library', { file: LIBRARY, at: [5, 2, 1, 4] }],
  ['in|dark', { file: ROOM_SHEETS.timber, at: [6, 1, 3, 5] }],
]);

export type { Item } from '../map/roomPlan';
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
  /** 다섯 줄 높이 고딕 창 [왼쪽 칸, 맨 아랫줄] (두 칸 너비, 성 팩만) */
  gothic?: readonly (readonly [x: number, y: number])[];
  /** 바닥에 흩은 짚처럼 납작한 그림 [조각, x, 맨 윗줄] */
  litter?: readonly (readonly [PieceName, number, number])[];
  /** 바닥 재질이 다른 곳 [조각, x, y, 너비, 높이] */
  zones?: readonly (readonly [PieceName, number, number, number, number])[];
  /** 바닥에 서서 늘 타는 큰 벽난로 [왼쪽 칸, 맨 아랫줄] (세 칸 너비, 굴뚝까지 다섯 줄) */
  fireplace?: readonly [x: number, y: number];
  /** 빵 굽는 화덕의 불 칸 */
  bake?: readonly [x: number, y: number];
  /** 벽난로 왼쪽 칸 (세 칸 너비) */
  hearth?: number;
  /** 아래쪽 방의 벽에도 다는 한 칸 창 [왼쪽 칸, 창 아래 바닥의 첫 줄] */
  glass?: readonly (readonly [x: number, y: number])[];
  /** 옆방으로 가는 통로 [왼쪽 칸, 바닥 줄, 너비, 줄 수]: 나무 문틀을 단다 */
  doors?: readonly (readonly [number, number, number, number])[];
  /** 아래쪽 방으로 내려가는 세로 문 (map/roomPlan.ts gates) */
  gates?: readonly (readonly [number, number, number, number])[];
  /** 통로와 문을 돌로 마감한다 (map/roomKit.ts stone) */
  stone?: true;
  /** 비스듬한 계단의 맨 아래 칸 (map/roomKit.ts slope) */
  slope?: readonly [x: number, y: number];
  /** 집 바깥과 다른 재료를 쓰는 방 */
  pack?: RoomPack;
  /** 지하실로 내려가는 바닥 문의 사다리 칸 (map/roomKit.ts hatch) */
  hatch?: readonly [x: number, y: number];
  /** 사는 사람이 없으면 낡은 모습(wornLook)으로 그린다 */
  worn?: true;
  /** 거미줄이 걸리는 벽 모서리 [벽 끝의 바닥 칸 x, 바닥 첫 줄, 오른쪽 모서리인가] */
  webs?: readonly (readonly [number, number, boolean])[];
  /** 2층으로 오르는 계단의 첫 단과, 나가는 칸이 계단인 방 (map/roomKit.ts climb·stair) */
  climb?: readonly [x: number, y: number]; climbRight?: true;
  stair?: NewRoom['stair'];
}

const at = (n: PieceName, x: number, y: number): Item => ({ n, x, y });
/** 발치가 짧은 두 칸 침대: 아랫줄로 사람이 다니는 방에 쓴다. y = 자는 줄 */

/** 건물 그림이 집 팩이 아닌 곳(manaTown.ts BIGS)의 방 재료 */
export const ROOM_PACK: Readonly<Record<string, RoomPack>> = {
  잡화점: 'timber', '정거장 숙소': 'timber', '현자의 집': 'half', '중앙 여관': 'half', '마을 회관': 'stone', '마법사 저택': 'manor',
  강둑집: 'timber', '낚시꾼의 집': 'stone', '목수의 집': 'timber', '약초꾼의 집': 'timber', '창고지기의 집': 'timber', 방앗간: 'timber', '수레 공방': 'timber', '철의 기사 집': 'stone', '보온석 창고': 'stone',
  '골목 서쪽 집': 'half', '재봉사 집': 'half', '남쪽 이층집': 'half', '무상 학교': 'half', 직물점: 'half', 의수상점: 'half', 빵집: 'half',
  '수레 마당 집': 'half', '개울가 집': 'half',
};
/** 건물 표(map.ts B)에 없는 방: 자료 이름 → 재료와 지도의 워프 방 이름들. 축사 다섯은 같은 방이라 자료 하나를 함께 쓴다 */
export const LONE_ROOMS: Readonly<Record<string, { pack: RoomPack; at: readonly string[] }>> = {
  축사: { pack: 'timber', at: ['주인공 축사', '주인공 축사 오른쪽', '마을 축사 1', '마을 축사 2', '마을 축사 3'] },
  '우리 집 지하실': { pack: 'castle', at: ['우리 집 지하실'] },
  '마을 도서관': { pack: 'library', at: ['마을 도서관'] },
  '영주 저택 지하': { pack: 'dungeon', at: ['영주 저택 지하'] },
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
};
/** 새로 짠 방(map/roomPlan.ts)을 그리는 자료로 바꾼다: 침대는 머리판과 발치 두 조각이 된다 */
const drawn = (r: NewRoom): RoomPlan => ({
  floor: r.floor, doors: r.doors, gates: r.gates, stone: r.stone, zones: r.zones, glass: r.glass, gothic: r.gothic, wall: r.wall, rugs: r.rugs, hearth: r.hearth, forge: r.oven, fireplace: r.fire, bake: r.bake, pack: r.pack, climb: r.climb, climbRight: r.climbRight, stair: r.stair, worn: r.worn, hatch: r.hatch, slope: r.slope, windows: [],
  items: [
    ...bedsIn(r).flatMap(([x, y, color]): Item[] => [{ n: `head${color || 2}`, x, y: y - 1, flat: true }, { n: `foot${color || 2}`, x, y: color === 'Gold2' ? y : y + 1, flat: true, z: y + 0.7 }]),
    ...r.items, ...tableItems(r),
  ],
});
export const MANA_ROOMS: Readonly<Record<string, RoomPlan>> = Object.fromEntries([
  ...Object.entries(BASE_ROOMS),
  ...Object.entries(NEW_ROOMS).map(([name, room]) => [name, drawn(room)] as const),
]);

/** 낡은 집에서 바뀌는 세간: 너비가 같은 것끼리만 바꿔, 막힌 칸은 그대로 덮는다 */
const WORN: Readonly<Record<string, PieceName>> = {
  robeOak: 'bareOak', dishOak: 'bareOak', robeRed: 'bareRed', dishRed: 'bareRed', bookRed: 'bareRed', bookOak: 'bareOak', curio: 'barePlain', oldBooks: 'barePlain',
  slimCups: 'slimPlain', slimPlates: 'slimPlain', clockOak: 'slimPlain', clockRed: 'slimPlain', mirror: 'slimPlain', shelf3: 'low3', shelfRed3: 'low3', armchair: 'low3', alchTable: 'table2', cloth2: 'table2',
};
const JUNK = /^(basket|sack|jar|crate|cask|potted)/;
/** 아무도 살지 않는 집의 낡은 모습: 탁자 위와 벽에 걸린 것이 없고, 장은 비었고, 침대에는 짚만 남고, 바닥에 널빤지와 돌조각이 흩어져 있다. 칸은 그대로라 길은 바뀌지 않는다 */
export function wornLook(plan: RoomPlan): RoomPlan {
  const floor = plan.floor ?? [], rug = plan.rugs?.[0];
  const litter = floor.flatMap(([x, y, w, h]) => Array.from({ length: w * h }, (_, k) => [x + (k % w), y + Math.floor(k / w)] as const)).flatMap(([x, y]): [PieceName, number, number][] => {
    const n = (x * 37 + y * 101 + x * y * 13) % 97;
    return n < 9 ? [[['plank0', 'rubble0', 'plank1', 'rubble1', 'rubble2'][n % 5], x, y]] : [];
  });
  return {
    ...plan, litter, wall: [], rugs: rug && [['rugWorn', rug[1], rug[2], rug[3], rug[4]]],
    webs: floor.filter(([, , , h]) => h > 1).flatMap(([x, y, w]) => [[x, y, false], [x + w - 1, y, true]] as const),
    items: plan.items.flatMap((f): Item[] => {
      if (f.n.startsWith('head')) return [f, { n: 'bedStraw', x: f.x + (f.n === 'head2' ? 0 : 0.5), y: f.y + 1, flat: true }];
      if (f.n.startsWith('foot')) return [{ ...f, n: f.n === 'foot2' ? 'footShort2' : 'footShort' }];
      if (!Number.isInteger(f.y)) return []; // 탁자 위 물건
      return [{ ...f, n: JUNK.test(f.n) ? ((f.x + f.y) % 2 ? 'lumber' : 'brokenCrate') : (WORN[f.n] ?? f.n) }];
    }),
  };
}
