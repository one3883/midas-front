// 새로 짠 실내 방 (2026-12-27 실내 개편). 방 하나의 모양·가구·잠자리·식탁·곳간 자리를 여기 한 곳에 적는다.
// 지도 새기기(scripts/place-mana-town.mjs), 그림(render/manaRooms.ts), 잠자리와 곳간(map/furniture.ts), 저녁상(map/map.ts HOME_TABLES)이 모두 이 자료를 읽는다.
// 고치면 node scripts/place-mana-town.mjs를 다시 돌린다 (여러 번 돌려도 결과가 같다).
//
// 방 자료의 형식과 도구는 roomKit.ts, 살림집과 가게 2층은 homeRooms.ts, 공공건물은 publicRooms.ts에 있다.
// 칸은 방 왼쪽 위에서 센다. 바닥 바로 위 세 줄이 벽이고(맨 위 방은 그림만 방 밖 한 줄 위까지), 방과 방 사이 칸막이는 두 칸이다 (render/mana.ts roomGrid).
// 순수 자료만 둔다: 지도 새기기 스크립트가 게임 없이 읽는다.

import { at, free, guestRoom, idleTable, kitchen, onTop, row, stairCells, type BedSpot, type Item, type NewRoom, type Spot } from './roomKit.ts';
import { CELLAR_ROOMS, HATCHES } from './cellarRooms.ts';
import { DUNGEON_NAME, DUNGEON_ROOM } from './dungeonPlan.ts';
import { HOME_ROOMS } from './homeRooms.ts';
import { PUBLIC_ROOMS } from './publicRooms.ts';
export type { BedSpot, Box, Item, NewRoom } from './roomKit.ts';

/** 여관 의자 (방 기준): 앉는 칸, 바라볼 쪽, 건너편 의자까지의 칸 수 (둥근 탁자 3, 긴 탁자 4). map.ts INN_CHAIRS */
export type InnChair = readonly [x: number, y: number, dx: 1 | -1, gap: number];
const ROUND: readonly Spot[] = [[3, 5], [8, 5], [3, 9], [8, 9]], LONG: readonly Spot[] = [[12, 7], [18, 7]];
export const INN_SEATS: readonly InnChair[] = [
  ...ROUND.flatMap(([x, y]): InnChair[] => [[x - 1, y, 1, 3], [x + 2, y, -1, 3]]), ...LONG.flatMap(([x, y]): InnChair[] => [[x - 1, y - 1, 1, 4], [x + 3, y - 1, -1, 4]]),
];
/** 둥근 탁자 뒤 의자: 앉는 칸. 의자 그림은 오른쪽으로 반 칸 치우쳐 있다 */
export const INN_BACK_SEATS: readonly Spot[] = ROUND.map(([x, y]): Spot => [x, y - 1]);
/** 술청 걸상: 앉는 칸. 지도에서는 막힌 칸이라 map.ts가 바닥으로 연다 */
export const INN_BAR_SEATS: readonly Spot[] = [[2, 11], [4, 11], [6, 11]];

const BASE: Readonly<Record<string, NewRoom>> = {
  // 보통 살림집의 본보기: 부엌과 거실, 부부 침실, 아이들 침실
  '골목 동쪽 집': {
    at: [280, 339], w: 24, h: 15, exit: [6, 10],
    floor: [[1, 2, 11, 8], [12, 5, 2, 1], [14, 2, 9, 4], [12, 9, 2, 1], [14, 9, 9, 5]],
    doors: [[12, 5, 2, 1], [12, 9, 2, 1]],
    zones: [['floor|thatch', 1, 2, 4, 4]],
    items: [
      at('drawers2', 1, 2), ...onTop(1, 2, 'bowl', 'bottle'), at('sink', 3, 2), at('side1P', 4, 2), at('jar', 5, 2), at('dishOak', 10, 2), at('rocker', 10, 4),
      at('basketApple', 1, 6), at('basketGreen', 1, 7), at('shelf2', 1, 9), ...onTop(2, 9, 'book'), at('basketTall', 10, 9),
      at('stoolOak', 17, 2), at('robeOak', 19, 2), at('mirror', 22, 2),
      at('stoolOak', 17, 9), at('stoolOak', 20, 9), at('basketLid', 14, 13), at('table2', 21, 13), ...onTop(21, 13, 'book', 'scroll'),
    ],
    beds: [[14, 2, 'Red'], [15, 9, ''], [18, 9, ''], [21, 9, '']],
    table: { at: [5, 7], wood: 'Oak', back: true }, hearth: 6, sack: [1, 5], chest: [22, 5],
    glass: [[9, 2], [17, 2], [17, 9], [20, 9]],
    wall: [['garlic', 1, 0], ['knives', 2, 0], ['ladles', 4, 0], ['pans', 5, 0], ['pic4', 18, 0], ['pic1', 15, 7]],
    rugs: [['rugRed', 5, 6, 5, 3], ['rugBlue', 18, 3, 4, 3], ['rugFine', 16, 11, 5, 2]],
  },
  // ── 여관 ── 손님은 큰 벽난로 앞 탁자에 앉고, 음식은 그 벽난로에서 데운다 (village/innService.ts)
  '중앙 여관': {
    at: [147, 386], w: 37, h: 18, exit: [20, 11], pack: 'inn',
    floor: [[1, 2, 24, 9], [1, 11, 10, 6], [25, 6, 2, 2], [27, 2, 9, 8]],
    doors: [[25, 6, 2, 2]], climb: [21, 3], climbRight: true, fire: [5, 2], hearth: 29, oven: true,
    zones: [['floor|thatch', 1, 2, 10, 5], ['floor|thatch', 27, 2, 9, 8], ['floor|thatch', 19, 9, 4, 2]],
    items: [
      at('rocker', 1, 3), at('jar', 1, 6), at('drawers3', 8, 2),
      ...ROUND.flatMap(([x, y]) => [free('chairFrontOak', x + 0.5, y - 1), free('chairOak', x - 1, y), free('chairOak', x + 2, y, true), at('round2', x, y), { ...at('candle', x + 0.5, y - 0.9), z: y }]),
      ...LONG.flatMap(([x, y]) => [at('low3', x, y - 3), free('chairOak', x - 1, y - 1), free('chairOak', x + 3, y - 1, true), { ...at('tallOak', x, y), deep: 3 }, at('low3', x, y + 1), { ...at('candle', x + 1, y - 1.2), z: y }]),
      at('pillar', 11, 3), at('pillar', 16, 3), at('cask', 24, 10), at('potted', 18, 10), at('potted', 23, 10),
      // 술청
      ...[1, 3, 5, 7].map((x) => ({ ...at('barTop', x, 13), deep: 2 })), ...[['mug', 2], ['bottle', 4], ['mug', 6.5]].map(([n, x]) => ({ ...at(n as string, x as number, 12.4), z: 13 })),
      ...row(11, ['stoolOak', 2], ['stoolOak', 4], ['stoolOak', 6]), ...row(16, ['dishOak', 1], ['slimCups', 3], ['cask', 4], ['caskOpen', 5], ['cask', 6], ['basketTall', 9], ['basketGrape', 10]),
      // 부엌
      ...row(2, ['dishOak', 27], ['drawers2', 32], ['sink', 34], ['side1P', 35]), ...onTop(32, 2, 'bowl', 'bread'), ...onTop(35, 2, 'roast'),
      at('bakeTable', 30, 6), at('bakeDrawers', 32, 6), { ...at('dough', 30, 5.2), z: 6 }, ...onTop(32, 6, 'bowlFlour', 'ham'),
      at('sackGrain', 35, 5), at('sackTied', 35, 6), at('sackNut', 35, 7), ...row(9, ['jar', 27], ['cask', 28], ['basketGrape', 33], ['basketGreen', 34], ['basketApple', 35]),
    ],
    glass: [[13, 2], [17, 2]], wall: [['antlers', 2, 0], ['fish', 9, 0], ['painting', 14, 0], ['quest', 18, 0], ['ladles', 28, 0], ['pans', 32, 0], ['knives', 33, 0]],
    rugs: [['rugRed', 11, 4, 5, 5], ['rugRed', 17, 4, 5, 5]],
  },
  // 작은 손님방 셋(침대 여섯)과 안쪽 큰 손님방(침대 넷)
  '중앙 여관 2층': {
    at: [186, 386], w: 45, h: 16, exit: [3, 14], pack: 'innUp',
    floor: [[1, 2, 7, 4], [10, 2, 7, 4], [19, 2, 7, 4], [4, 6, 1, 4], [13, 6, 1, 4], [22, 6, 1, 4], [1, 10, 27, 3], [28, 11, 2, 1], [30, 2, 14, 11], [1, 13, 5, 2]], stair: 'down',
    doors: [[28, 11, 2, 1]], gates: [[4, 6, 1, 4], [13, 6, 1, 4], [22, 6, 1, 4]],
    items: [
      ...[1, 10, 19].flatMap(guestRoom), at('potted', 9, 10), at('potted', 18, 10), at('low3', 25, 10),
      ...row(2, ['robeOak', 33], ['slimPlain', 35], ['stoolOak', 38], ['stoolOak', 41]), at('desk3', 41, 7), ...onTop(41, 7, 'scroll', 'book', 'pouch'),
      ...idleTable(34, 10, 'Oak', 'mug', 'candle', 'plate'), at('dishOak', 30, 8), at('basketApple', 30, 12), at('armchair', 41, 12),
    ],
    beds: [...[1, 6, 10, 15, 19, 24].map((x): BedSpot => [x, 3, '']), [30, 3, 'Red'], [36, 3, ''], [39, 3, ''], [42, 3, '']], sack: [32, 8], chest: [43, 10], // 품꾼 아홉의 살림 (map.ts INN_LOFT)
    glass: [[5, 2], [14, 2], [21, 2], [33, 2], [38, 2]],
    wall: [['pic2', 2, 8], ['pic4', 7, 8], ['pic3', 11, 8], ['pic1', 16, 8], ['pic0', 20, 8], ['pic5', 25, 8], ['pic4', 41, 0]],
    rugs: [['rugBlue', 3, 4, 3, 2], ['rugBlue', 12, 4, 3, 2], ['rugBlue', 21, 4, 3, 2], ['rugFine', 33, 9, 7, 4]],
  },
  // 빵집과 여관을 꾸리는 일가의 살림방: 부엌 딸린 거실과 네 식구 침실
  '빵집 2층': {
    at: [87, 338], w: 23, h: 13, exit: [5, 11], stair: 'down', hearth: 5,
    floor: [[1, 2, 11, 8], [12, 5, 2, 1], [14, 2, 8, 8], [3, 10, 5, 2]], doors: [[12, 5, 2, 1]],
    items: [...kitchen(1, 'bowlFlour', 'bread'), at('jar', 4, 2), at('dishOak', 9, 2), at('slimCups', 11, 2), at('basketApple', 1, 9), at('sackGrain', 2, 9), at('basketLid', 11, 9), at('stoolOak', 17, 2), at('slimPlain', 21, 2)],
    beds: [[14, 2, 'Red'], [18, 2, ''], [15, 7, ''], [18, 7, '']], table: { at: [3, 6], wood: 'Oak', back: true }, sack: [1, 5], chest: [21, 5],
    glass: [[8, 2], [17, 2], [20, 2]], wall: [['ladles', 1, 0], ['pans', 2, 0], ['pic4', 14, 0]], rugs: [['rugRed', 3, 6, 5, 2]],
  },
  // ── 광장 가게 1층 ── 앞쪽은 손님을 받는 가게, 옆방은 일터나 창고
  잡화점: {
    at: [62, 353], w: 22, h: 13, exit: [10, 11], climb: [4, 3],
    floor: [[1, 2, 13, 9], [14, 5, 2, 1], [16, 2, 5, 9]], doors: [[14, 5, 2, 1]],
    items: [
      ...row(2, ['dishOak', 5], ['slimCups', 7], ['curio', 8], ['oldBooks', 10], ['slimPlates', 13]),
      // 계산대: 지키는 사람은 탁자 뒤(나가는 칸에서 안쪽으로 세 칸)에 선다 (map.ts shopCounter)
      at('drawers2', 9, 9), at('drawers2', 11, 9), ...onTop(9, 9, 'pouch', 'scroll', 'mug', 'candle'),
      at('bakeDrawers', 3, 6), at('bakeDrawers', 5, 6), ...onTop(3, 6, 'bread', 'bottle', 'egg', 'ham'), at('cloth2', 3, 9), at('cloth2', 5, 9), ...onTop(3, 9, 'scissors', 'book', 'flowers'),
      at('basketApple', 1, 7), at('basketGreen', 1, 8), at('basketGrape', 1, 9), at('halberd', 13, 6),
      ...row(2, ['crateLid', 16], ['crateBrace', 17], ['cask', 19], ['cask', 20]), ...row(10, ['sackGrain', 16], ['sackNut', 17], ['crateNew', 19], ['crateOpen', 20]), at('crateBrace', 20, 9), at('sackTied', 20, 6),
    ],
    glass: [[12, 2], [18, 2]], wall: [], rugs: [],
  },
  의원: {
    at: [86, 353], w: 22, h: 13, exit: [8, 11], climb: [4, 3],
    floor: [[1, 2, 13, 9], [14, 5, 2, 1], [16, 2, 5, 9]], doors: [[14, 5, 2, 1]],
    items: [
      ...row(2, ['slimCups', 5], ['slimPlain', 6], ['curio', 7], ['oldBooks', 9], ['jar', 13]),
      at('drawers2', 3, 6), at('drawers2', 5, 6), ...onTop(3, 6, 'book', 'potionRed', 'candle', 'potionGreen'), at('alchTable', 8, 5), at('still', 11, 6),
      at('drawers2', 12, 9), ...onTop(12, 9, 'mortar', 'vials'), at('shelf3', 1, 10), at('basketOpen', 4, 10),
      // 환자방
      ...[16, 19].flatMap((x): Item[] => [{ ...at('sickHead', x, 2), flat: true }, { ...at('sickFoot', x, 4), flat: true, z: 3.7 }]), at('stoolPlain', 18, 2), { ...at('candle', 18, 1.4), z: 2 }, at('basketLid', 16, 10), at('drawers2', 19, 10), ...onTop(19, 10, 'flask', 'potionAmber'),
    ],
    glass: [[12, 2], [18, 2]], wall: [['herbs', 11, 0], ['garlic', 13, 0], ['pic2', 16, 0]], rugs: [['rugBlue', 6, 8, 5, 3], ['rugBlue', 17, 6, 3, 3]],
  },
  // 오른쪽 앞방은 Mill & Bakery 팩 견본 그림과 칸까지 같다: 맷돌·깔때기·돌 화덕, 그 앞에 빵 판 셋과 세 칸 진열대
  빵집: {
    at: [128, 353], w: 19, h: 13, exit: [14, 11], climb: [4, 3], pack: 'innUp', bake: [16, 2],
    floor: [[1, 2, 8, 9], [9, 7, 2, 2], [11, 2, 7, 9]], doors: [[9, 7, 2, 2]],
    items: [
      { ...at('millstone', 11, 3), deep: 2 }, { ...at('hopperFull', 13, 3), deep: 2 },
      at('stoveLow', 14, 2), ...['stoveTop', 'panTwists'].map((n): Item => ({ n, x: 14, y: 1, z: 2 })), at('bakeOven', 15, 2), ...['panRolls', 'ovenArch'].map((n): Item => ({ n, x: 16, y: 1, z: 2 })),
      ...row(5, ['trayRolls', 11], ['trayLoaves', 12], ['trayTwists', 13], ['bakeLeft', 14], ['bakeMid', 15], ['bakeRight', 16]), ...['loaf', 'pieBlue', 'loafRound'].map((n, k): Item => ({ n, x: 14 + k, y: 4, z: 5 })),
      // 반죽하고 자루를 쌓아 두는 옆방
      ...row(2, ['dishOak', 6], ['sink', 8]), at('bakeTable', 3, 6), { n: 'dough', x: 3, y: 5.2, z: 6 }, at('bakeDrawers', 5, 6), ...onTop(5, 6, 'bowlFlour', 'egg'),
      ...row(10, ['sackGrain', 1], ['sackTied', 2], ['sackGrain', 3], ['jar', 6], ['basketLid', 7], ['basketApple', 8]), at('sackTied', 1, 9),
    ],
    glass: [[5, 2], [13.5, 2]], wall: [['chimney', 16, -1], ['chimney', 16, -2]], rugs: [],
  },
  방앗간: {
    at: [155, 353], w: 26, h: 13, exit: [8, 11], climb: [4, 3],
    floor: [[1, 2, 15, 9], [16, 5, 2, 1], [18, 2, 7, 9]], doors: [[16, 5, 2, 1]],
    items: [
      { ...at('millstone', 6, 3), deep: 2 }, { ...at('millstone', 8, 3), deep: 2 }, { ...at('hopperFull', 11, 3), deep: 2 }, { ...at('hopperHalf', 12, 3), deep: 2 }, { ...at('hopperDone', 13, 3), deep: 2 }, ...row(2, ['sackTied', 14], ['sackGrain', 15]),
      at('bakeTable', 3, 7), ...onTop(3, 7, 'meal', 'flour'), at('bakeDrawers', 10, 7), at('bakeDrawers', 12, 7), ...onTop(10, 7, 'bowlFlour', 'flour', 'bowlEmpty', 'scroll'), ...row(10, ['sackTied', 1], ['sackGrain', 2], ['basketLid', 3], ['sackNut', 15]),
      // 자루 창고
      ...row(2, ['sackTied', 18], ['sackTied', 19], ['sackGrain', 20], ['sackTied', 22], ['sackNut', 23], ['sackTied', 24]), ...row(6, ['sackTied', 21], ['sackGrain', 22]), ...row(10, ['crateLid', 18], ['crateBrace', 19], ['sackGrain', 23], ['sackTied', 24]), at('sackTied', 24, 9),
    ],
    glass: [[5, 2], [10, 2], [21, 2]], wall: [['knives', 19, 0]], rugs: [],
  },
  직물점: {
    at: [183, 353], w: 24, h: 13, exit: [7, 11], climb: [4, 3],
    floor: [[1, 2, 13, 9], [14, 5, 2, 1], [16, 2, 7, 9]], doors: [[14, 5, 2, 1]],
    items: [
      ...row(2, ['robeOak', 5], ['robeRed', 10], ['mirror', 12]), at('cloth2', 3, 6), at('cloth2', 5, 6), ...onTop(3, 6, 'scissors', 'pouch', 'candle', 'flowers'),
      at('drawersRed2', 9, 6), at('drawersRed2', 11, 6), ...onTop(9, 6, 'scroll', 'pouch', 'scissors', 'flowers'), at('shelfRed3', 11, 10), at('basketOpen', 1, 10),
      // 바느질 방
      at('bench2', 16, 2), at('bench2', 19, 2), at('robeOak', 21, 2), at('cloth2', 18, 6), ...onTop(18, 6, 'scissors', 'pouch'), at('stoolRed', 21, 6), ...row(10, ['basketOpen', 16], ['basketOpen', 17], ['cloth2', 21]), ...onTop(21, 10, 'pouch'),
    ],
    glass: [[8, 2], [18, 2]], wall: [['pic5', 7, 0], ['pic2', 9, 0], ['pic0', 20, 0]], rugs: [['rugFine', 5, 8, 5, 3], ['rugBlue', 17, 7, 5, 2]],
  },
  의수상점: {
    at: [209, 353], w: 26, h: 13, exit: [6, 11],
    floor: [[1, 2, 13, 9], [14, 6, 2, 1], [16, 2, 9, 9]], doors: [[14, 6, 2, 1]],
    items: [
      ...row(2, ['curio', 1], ['breastplate', 4], ['curio', 7], ['bench3', 11]), at('low3', 2, 6), { ...at('gauntlet', 2.2, 5.55), z: 6 }, { ...at('toolbox', 3.7, 5.55), z: 6 }, at('drawers2', 9, 6), at('drawers2', 11, 6), ...onTop(9, 6, 'scroll', 'gauntlet', 'helmet', 'ingots'),
      at('low3', 1, 10), { ...at('helmet', 1.2, 9.55), z: 10 }, { ...at('gauntlet', 2.7, 9.55), z: 10 }, at('bench2', 11, 10), at('cask', 13, 10),
      // 세 식구가 자는 안쪽 방
      ...row(2, ['stoolOak', 18], ['stoolOak', 21], ['slimPlain', 24]), at('shelf2', 16, 10), at('table2', 20, 9), ...onTop(20, 9, 'mug', 'book'), free('chairOak', 19, 9), free('chairOak', 22, 9, true),
    ],
    beds: [[16, 3, ''], [19, 3, ''], [22, 3, '']], sack: [23, 10], chest: [24, 6],
    glass: [[5, 2], [9, 2], [18, 2], [21, 2]], wall: [['hammers', 11, 0], ['tongs', 12, 0], ['pic1', 16, 0]], rugs: [['rugRed', 5, 8, 4, 3], ['rugBlue', 18, 7, 5, 3]],
  },
  대장간: {
    at: [233, 385], w: 27, h: 17, exit: [8, 14], climb: [4, 3],
    floor: [[1, 2, 16, 12], [17, 7, 2, 2], [19, 2, 7, 9]], doors: [[17, 7, 2, 2]],
    items: [
      { ...at('forge', 14, 9), deep: 6 }, at('caskOre', 16, 9), at('caskOpen', 13, 9), at('anvil', 11, 8), ...row(2, ['breastplate', 9], ['mail', 10], ['cask', 11]), at('grindstone', 10, 5),
      at('bench3', 2, 9), at('drawers3', 2, 12), ...onTop(2, 12, 'ingots', 'toolbox', 'candle'), ...row(13, ['crateBrace', 13], ['caskOre', 14], ['cask', 15], ['crateLid', 16]),
      // 무기 진열방
      ...row(2, ['breastplate', 19], ['mail', 20], ['polearms', 21], ['strongbox', 24]), at('drawers2', 21, 6), ...onTop(21, 6, 'helmet', 'gauntlet'), at('swordStand', 25, 6), ...row(10, ['crateLid', 19], ['armor', 21], ['armor', 23], ['crateOpen', 25]),
    ],
    glass: [[8, 2], [12, 2], [23, 2]], wall: [['tongs', 13, 0], ['hammers', 14, 0], ['shield', 10, 0], ['swords', 19, 0]], rugs: [['rugRed', 20, 7, 4, 2]],
  },
  '대장간 지하': {
    at: [237, 353], w: 17, h: 12, exit: [4, 3], stair: 'up', floor: [[1, 2, 15, 9]], doors: [], hearth: 7, oven: true,
    items: [
      ...row(2, ['crateBrace', 13], ['crateOpen', 14], ['crateLid', 15]), at('anvil', 5, 5), at('grindstone', 10, 5), at('bench3', 12, 7), at('drawers2', 2, 7), ...onTop(2, 7, 'ingots', 'toolbox'),
      ...row(10, ['caskOre', 1], ['strongbox', 2], ['cask', 4], ['caskOre', 5], ['caskOre', 6], ['cask', 14], ['cask', 15]),
    ],
    glass: [], wall: [['tongs', 5, 0], ['hammers', 11, 0]], rugs: [],
  },
  // ── 살림집과 가게 2층 ──
  ...HOME_ROOMS,
  // ── 공공건물 ──
  ...PUBLIC_ROOMS,
  // ── 집집마다 딸린 지하실과 회관 던전 ──
  ...CELLAR_ROOMS,
  [DUNGEON_NAME]: DUNGEON_ROOM,
};
/** 모든 방. 지하실이 딸린 집에는 지하실 문 칸을 붙인다 */
export const NEW_ROOMS: Readonly<Record<string, NewRoom>> = Object.fromEntries(Object.entries(BASE).map(([name, r]) => [name, HATCHES[name] ? { ...r, hatch: HATCHES[name] } : r]));
/** 식탁과 의자 */
export const tableItems = ({ table: t }: NewRoom): Item[] => {
  if (!t) return [];
  const [x, y] = t.at;
  return [
    at(`chair${t.wood}`, x, y), { ...at(`chair${t.wood}`, x + 4, y), flip: true }, { ...at(`table${t.wood}`, x + 1, y + 1), deep: 2 },
    ...(t.back ? [{ ...at(`chairFront${t.wood}`, x + 2, y - 1), free: true } as const] : []),
  ];
};
/** 이 방의 침대 모두 */
export const bedsIn = (r: NewRoom): readonly BedSpot[] => r.beds ?? [];
/** 옆으로 오르내리는 계단 칸과 그 위에서 넘어가는 쪽 [dx, dy] (map.ts stairWay). 나가는 칸이 계단이면 그 칸도 든다 */
export const stairWays = (r: NewRoom): (readonly [cell: Spot, ways: readonly Spot[]])[] => [
  ...(r.climb ? [[r.climb, [[r.climbRight ? 1 : -1, 0], [0, -1]]] as const] : []),
  ...(r.stair ? [[r.exit, [[r.stair === 'up' ? -1 : 1, 0]]] as const] : []),
];
/** 계단과 난간, 지하실 문, 큰 벽난로가 막는 칸 (밟는 계단 칸은 빼고) */
export function fixedCells(r: NewRoom): Spot[] {
  const [ex, ey] = r.exit;
  return [
    ...(r.climb ? stairCells(r.climb, r.climbRight ? 1 : -1) : []), ...(r.hatch ? [[r.hatch[0] - 1, r.hatch[1] - 1], [r.hatch[0], r.hatch[1] - 1], [r.hatch[0] - 1, r.hatch[1]]] as Spot[] : []),
    ...(r.stair === 'down' ? [[ex, ey - 1], [ex + 1, ey - 1], [ex + 2, ey - 1], [ex + 1, ey], [ex + 2, ey]] as Spot[] : r.stair ? stairCells(r.exit, r.stair === 'up' ? -1 : 1) : []),
    ...(r.fire ? [0, 1, 2].map((k): Spot => [r.fire![0] + k, r.fire![1]]) : []), ...(r.slope ? [1, 2, 3, 4, 5].map((k): Spot => [r.slope![0] + k, r.slope![1]]) : []),
  ];
}
/** 막는 칸 모두. widthOf = 조각의 너비(칸). 벽난로는 벽 안에 있어 막지 않는다 */
export function solidCells(room: NewRoom, widthOf: (name: string) => number): Spot[] {
  return [...fixedCells(room), ...[...room.items, ...tableItems(room)].filter((f) => !f.flat && !f.free && f.z === undefined)
    .flatMap((f) => { const left = Math.floor(f.x), w = Math.ceil(f.x + widthOf(f.n)) - left; return Array.from({ length: w * (f.deep ?? 1) }, (_, k): Spot => [left + (k % w), f.y - Math.floor(k / w)]); })];
}
