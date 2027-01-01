// 새로 짠 공공건물 다섯과 마법사 저택 (2026-12-27 실내 개편 5·6단계). 형식과 쓰는 곳은 roomPlan.ts와 같고, roomPlan.ts NEW_ROOMS에 함께 실린다.
// open = 남이 드나드는 곳(일과와 심부름은 여기로만 간다), jail = 유치장, desks·teach = 교실 자리 (map.ts publicFloors, jailT, furniture.ts)
import { at, free, guestRoom, idleTable, kitchen, onTop, row, slopeFloor, type BedSpot, type Item, type NewRoom, type Spot } from './roomKit.ts';

/** 교실 책상: 두 사람이 앉는 책상의 왼쪽 칸과 줄. 앉는 칸은 책상 아랫줄이다 */
const DESK_X = [2, 5, 12, 15], DESK_Y = [7, 10, 13];
const SEATS: readonly Spot[] = DESK_Y.flatMap((y) => DESK_X.flatMap((x): Spot[] => [[x, y + 1], [x + 1, y + 1]]));
/** 이야기(prologue/ch3.ts)가 차례로 쓴다: 0·1·2·5 = 앞줄, 3·4 = 뒷줄 왼쪽의 나란한 두 자리 */
const NAMED: readonly Spot[] = [[2, 8], [5, 8], [12, 8], [2, 14], [3, 14], [15, 8]];
/** 유치장 쇠창살: 가운데 한 칸이 문 자리로 비어 있다 */
const bars = (y: number, ...xs: number[]): Item[] => xs.map((x) => at('bars', x, y));
/** 난간: x부터 w칸. 위층 바닥 맨 아랫줄(5줄)을 막는다 */
const rail = (x: number, w: number): Item[] => range(x, x + w - 1).map((k) => at(k === x ? 'railL' : k === x + w - 1 ? 'railR' : 'railM', k, 5));
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, k) => from + k);

export const PUBLIC_ROOMS: Readonly<Record<string, NewRoom>> = {
  // 왼쪽부터 집무실, 큰 홀, 영주 식구 침실. 벽이 여섯 줄이라 바닥은 4줄부터다
  '마을 회관': {
    at: [2, 331], w: 41, h: 20, exit: [20, 18], pack: 'keep',
    floor: [[1, 4, 9, 8], [10, 9, 2, 1], [12, 4, 17, 14], [29, 9, 2, 1], [31, 4, 9, 8]], doors: [[10, 9, 2, 1], [29, 9, 2, 1]], open: [[1, 4, 9, 8], [12, 4, 17, 14]],
    items: [
      // 집무실. 책장 사이 빈 벽(x 3)에 레버가 있고, 그 옆 두 칸(x 4·5)이 열리는 벽이다 (village/hallDungeon.ts)
      ...row(4, ['bookRed', 1], ['bookRed', 6], ['strongbox', 8]), free('chairFrontRed', 5, 7), at('drawersGold', 4, 8), at('drawersGold', 6, 8), ...onTop(4, 8, 'scroll', 'book', 'candle', 'pouch'),
      at('globe', 1, 7), at('bookPile', 1, 8), at('drawersRed2', 1, 11), at('drawersRed2', 3, 11), ...onTop(1, 11, 'scroll', 'ingots', 'pouch', 'book'), at('potted', 9, 11),
      // 큰 홀: 왕좌 앞으로 붉은 길, 양옆에 긴 탁자와 걸상
      at('throne', 19.5, 5), at('halberd', 17, 5), at('halberdR', 23, 5), at('brazierTall', 12, 5), at('brazierTall', 28, 5),
      ...[13, 25].flatMap((x) => [free('chairRed', x - 1, 7), free('chairRed', x + 3, 7, true), { ...at('tallRed', x, 8), deep: 3 }, ...['scroll', 'candle', 'book'].map((n, k): Item => ({ n, x: x + k, y: 6.8, z: 8 }))]),
      ...[11, 13, 15].flatMap((y) => [13, 15, 24, 26].map((x) => at('benchRed', x, y))), at('potted', 17, 17), at('potted', 23, 17), at('halberd', 12, 17), at('halberdR', 28, 17),
      // 침실
      ...row(4, ['nightGold', 34], ['nightGold', 37]), ...row(11, ['sofaGold', 31], ['drawersGold', 35], ['robeGold', 38]), ...onTop(35, 11, 'candle', 'flowers'),
    ],
    beds: [[31, 6, 'Canopy'], [35, 4, 'Gold2'], [38, 4, 'Gold2'], [38, 7, 'Gold2'], [35, 7, 'Gold2']], sack: [31, 10], chest: [33, 11],
    glass: [[14, 4], [26, 4], [34, 4], [37, 4]],
    wall: [['lordHat', 2, 0], ['pic4', 7, 0], ['bannerLong', 16, 1], ['bannerLong', 24, 1], ['axes', 19.5, 0], ['bannerLion', 31, 0], ['lordLady', 35, 0]],
    rugs: [['rugFine', 3, 6, 6, 4], ['carpet', 18, 6, 5, 12], ['rugFine', 33, 7, 5, 3]],
  },
  // 앞을 보는 교실과 책방. 교단은 책상 뒤 한가운데다
  '무상 학교': {
    at: [118, 251], w: 31, h: 17, exit: [9, 15], hearth: 12,
    floor: [[1, 2, 17, 13], [18, 5, 2, 1], [20, 2, 10, 9]], doors: [[18, 5, 2, 1]],
    desks: [...NAMED, ...SEATS.filter(([x, y]) => !NAMED.some(([a, b]) => a === x && b === y))], teach: [9, 3],
    items: [
      ...row(2, ['bookOak', 1], ['oldBooks', 3], ['globe', 16], ['bookPile', 17]), at('desk3', 8, 4), ...onTop(8, 4, 'book', 'scroll', 'candle'), at('potted', 1, 4), at('lectern', 6, 4),
      ...DESK_Y.flatMap((y, r) => DESK_X.flatMap((x, k) => [at('table2', x, y), ...onTop(x + ((r + k) % 2), y, ['book', 'scroll', 'book'][(r + k) % 3]), free('stoolPlain', x, y + 1), free('stoolPlain', x + 1, y + 1)])),
      // 책방
      ...row(2, ['bookOak', 20], ['oldBooks', 22], ['bookOak', 25], ['curio', 28]), ...idleTable(22, 6, 'Oak', 'book', 'candle', 'scroll'), at('globe', 29, 6), at('shelf3', 20, 10), ...onTop(20, 10, 'mortar', 'vials', 'flask'), at('bookPile', 24, 10), at('armchair', 27, 10),
    ],
    glass: [[6, 2], [10, 2], [15, 2], [24, 2], [27, 2]], wall: [['painting', 8, 0], ['pic1', 11, 0], ['pic4', 21, 0]], rugs: [['rugBlue', 22, 6, 5, 3]],
  },
  // 언덕 위 도서관 (Grand Library 팩): 왼쪽은 위층 서가 복도와 비스듬한 계단, 아래층 서가. 오른쪽은 진열장과 달돌이 있는 전시실. 벽이 네 줄이다. 누구의 집도 아니다 (map.ts LIBRARY)
  '마을 도서관': {
    at: [148, 406], w: 48, h: 25, exit: [12, 23], pack: 'library', slope: [11, 10],
    floor: [[1, 2, 24, 4], ...slopeFloor([11, 10]), [1, 10, 24, 5], [10, 15, 6, 5], [1, 20, 24, 3], [25, 12, 2, 2], [27, 6, 20, 16]], doors: [[25, 12, 2, 2]],
    items: [
      // 위층 복도: 벽 가득한 책장과 가운데 창, 아래가 내려다보이는 난간
      ...row(2, ['bookWide', 1], ['bookWide', 5], ['benchPink', 10], ['bookWide', 13], ['bookWide', 17], ['bookWide', 21]), ...rail(1, 14), ...rail(16, 9), at('bookPile', 24, 4),
      // 아래층: 계단 양옆 책장, 책 사다리, 흩어진 책
      ...row(10, ['bookWide', 1], ['bookWide', 5], ['potted', 9], ['bookWide', 17], ['bookWide', 21]), at('bookStep', 2, 12), at('bookHeap', 7, 13), at('bookPile', 1, 14), at('lectern', 20, 13), at('benchPink', 21, 14),
      // 출구로 내려가는 복도와 양옆 책장 칸
      { ...at('benchTall', 10, 17), deep: 2 }, { ...at('benchTall', 15, 17), deep: 2 },
      ...row(20, ['bookWide', 1], ['bookWide', 5], ['bookWide', 17], ['bookWide', 21]), at('bookHeap', 1, 22), at('bookTeal', 6, 22), at('bookStep', 19, 22), at('bookPile', 24, 22),
      // 전시실: 창과 두 짝 문이 난 벽 앞에 진열장, 한가운데 붉은 길, 왼쪽에 푸른 수정이 선 달돌, 오른쪽 아래 접수대
      ...row(6, ['bookWide', 27], ['bookWide', 43]), { ...at('caseGems', 31, 9), deep: 2 }, { ...at('caseMap', 40, 9), deep: 2 }, at('lectern', 34, 9), at('lecternFlat', 39, 9),
      { ...at('caseTall', 27, 11), deep: 2 }, { ...at('moon', 31, 14), deep: 2 }, { n: 'crystal', x: 32, y: 13, z: 14 }, at('globe', 32, 16),
      { ...at('caseBlue', 41, 13), deep: 2 }, { ...at('caseGold', 44, 13), deep: 2 }, at('lecternFlat', 42.5, 13),
      at('benchPink', 29, 18), at('benchPink', 29, 21), at('potted', 27, 21), at('bookPile', 34, 21),
      at('libDesk', 40, 18), at('libDrawers', 43, 18), { n: 'openBook', x: 40.5, y: 17.3, z: 18 }, { n: 'candle', x: 43, y: 17.3, z: 18 }, { n: 'bookSmall', x: 44, y: 17.3, z: 18 }, free('stoolLib', 42, 19), at('bookHeap', 45, 21), at('geode', 46, 9),
    ],
    glass: [[9, 2], [10, 2], [12, 2], [32, 6], [34, 6], [39, 6], [41, 6]], wall: [['doubleDoor', 36, 5]], rugs: [['rugLibrary', 35, 7, 4, 14], ['rugLibrary', 28, 17, 6, 5], ['rugLibrary', 18, 11, 6, 3]],
  },
  // 앞방은 초소, 오른쪽 위는 경비대장 식구 침실, 오른쪽 아래는 쇠창살 친 유치장
  '경비 초소': {
    at: [75, 297], w: 30, h: 16, exit: [7, 11], hearth: 5,
    floor: [[1, 2, 13, 9], [14, 5, 2, 1], [16, 2, 13, 4], [14, 9, 2, 1], [16, 9, 13, 6]], doors: [[14, 5, 2, 1], [14, 9, 2, 1]], open: [[1, 2, 13, 9]], jail: [16, 13, 13, 2],
    items: [
      ...row(2, ['polearms', 1], ['swordStand', 3], ['mail', 4]), ...kitchen(8, 'bowl', 'bread'), at('dishOak', 11, 2), at('breastplate', 13, 2),
      ...idleTable(2, 7, 'Plain', 'plate', 'mug', 'mug'), free('chairFrontPlain', 10, 6), at('desk3', 9, 7), ...onTop(9, 7, 'scroll', 'book', 'candle'), at('halberd', 1, 10), at('crateLid', 13, 10), at('cask', 12, 10),
      ...row(2, ['stoolPlain', 19], ['stoolPlain', 22], ['stoolPlain', 25], ['slimPlain', 28]),
      ...row(9, ['strongbox', 18], ['drawers2', 21]), ...onTop(21, 9, 'scroll', 'pouch'), at('stoolPlain', 28, 9),
      ...bars(12, ...range(16, 20), ...range(22, 28)), { ...at('bedStraw', 17, 13), flat: true }, { ...at('bedStraw', 25, 13), flat: true }, at('stoolPlain', 16, 14), at('pail', 28, 14),
    ],
    beds: [[16, 2, 'Blue'], [20, 2, ''], [23, 2, ''], [26, 2, '']], sack: [1, 5], chest: [28, 5],
    glass: [[4, 2], [10, 2], [19, 2], [22, 2]], wall: [['swords', 2, 0], ['shield', 12, 0], ['pic2', 16, 0], ['shield', 24, 7]], rugs: [['rugRed', 2, 7, 5, 2], ['rugBlue', 20, 4, 5, 2]],
  },
  // 손님방 셋(침대 여섯)과 아래쪽 넓은 방. 누구의 집도 아니다 (village/lodging.ts)
  '정거장 숙소': {
    at: [2, 251], w: 27, h: 18, exit: [13, 16], hearth: 8,
    floor: [[1, 2, 7, 4], [10, 2, 7, 4], [19, 2, 7, 4], [4, 6, 1, 3], [13, 6, 1, 3], [22, 6, 1, 3], [1, 9, 25, 7]], doors: [], gates: [[4, 6, 1, 3], [13, 6, 1, 3], [22, 6, 1, 3]], open: [[1, 9, 25, 7]],
    items: [
      ...[1, 10, 19].flatMap(guestRoom), at('jar', 1, 9), at('dishOak', 16, 9), at('slimCups', 18, 9), at('cask', 25, 9),
      ...idleTable(2, 12, 'Plain', 'mug', 'bread', 'mug'), at('armchair', 9, 12), at('drawers3', 18, 13), at('drawers2', 21, 13), ...onTop(18, 13, 'book', 'pouch', 'candle', 'scroll'), free('stoolPlain', 20, 11),
      ...row(15, ['crateLid', 1], ['basketLid', 2], ['potted', 11], ['potted', 15], ['crateBrace', 24], ['basketTall', 25]),
    ],
    beds: [1, 6, 10, 15, 19, 24].map((x): BedSpot => [x, 3, '']),
    glass: [[5, 2], [14, 2], [23, 2], [6, 9], [20, 9]], wall: [['pic2', 2, 7], ['pic4', 15, 7], ['antlers', 23, 7]], rugs: [['rugBlue', 3, 4, 3, 2], ['rugBlue', 12, 4, 3, 2], ['rugBlue', 21, 4, 3, 2], ['rugRed', 2, 12, 5, 3]],
  },
  // 앞방에서 보온석에 볕을 먹이고, 안쪽 곳간에 쌓아 둔다
  '보온석 창고': {
    at: [212, 315], w: 24, h: 12, exit: [6, 10],
    floor: [[1, 2, 12, 8], [13, 5, 2, 1], [15, 2, 8, 8]], doors: [[13, 5, 2, 1]],
    items: [
      ...row(2, ['caskOre', 2], ['caskOre', 4], ['caskOre', 6], ['caskOre', 8], ['slimPlain', 12]), free('chairFrontPlain', 9, 5), at('drawers3', 8, 6), ...onTop(8, 6, 'scroll', 'book', 'pouch'), at('drawers2', 2, 6), ...onTop(2, 6, 'ingots', 'ingots'),
      ...row(9, ['crateBrace', 1], ['crateLid', 2], ['caskOpen', 11], ['cask', 12]),
      ...row(2, ['strongbox', 15], ['caskOre', 18], ['caskOre', 19], ['caskOre', 21], ['caskOre', 22]), ...row(6, ['caskOre', 18], ['caskOre', 19], ['caskOre', 20]), ...row(9, ['shelf3', 15], ['crateBrace', 20], ['crateNew', 21], ['crateOpen', 22]), at('crateLid', 22, 8),
    ],
    glass: [[3, 2], [5, 2], [7, 2], [10, 2], [20, 2]], wall: [['shield', 11, 0], ['tongs', 15, 0], ['hammers', 16, 0]], rugs: [],
  },
  // 위 줄은 부부 침실·연회장·제자와 아이 방, 아래 줄은 교실·서재 홀·마법 연구실. 벽이 다섯 줄이라 바닥은 3줄부터고, 아래 줄 방은 위 방 바닥 끝에서 다섯 줄 띄운다
  '마법사 저택': {
    at: [33, 251], w: 50, h: 30, exit: [24, 28], pack: 'manor',
    floor: [[1, 3, 12, 8], [13, 6, 2, 2], [15, 3, 20, 8], [35, 6, 2, 2], [37, 3, 12, 8], [24, 11, 2, 5], [1, 16, 12, 10], [13, 20, 2, 2], [15, 16, 20, 12], [35, 20, 2, 2], [37, 16, 12, 10]],
    doors: [[13, 6, 2, 2], [35, 6, 2, 2], [13, 20, 2, 2], [35, 20, 2, 2]], gates: [[24, 11, 2, 5]],
    zones: [['floorWood', 1, 3, 12, 8], ['floorTile', 15, 3, 20, 8], ['floorWood', 37, 3, 12, 8], ['floorWood', 1, 16, 12, 10]],
    items: [
      // 부부 침실
      ...row(3, ['nightGold', 4], ['nightGold', 7], ['robeGold', 11]), at('sofaGold', 5, 7), at('lowRed', 5, 9), ...onTop(5, 9, 'flowers', 'book'), at('candelabra', 1, 7), ...row(10, ['drawersGold', 1], ['globe', 10], ['potted', 12]), ...onTop(1, 10, 'candle', 'scroll'),
      // 연회장: 왕좌 앞에 열 칸짜리 붉은 식탁
      ...row(3, ['dishRed', 16], ['brazier', 21], ['halberd', 23], ['throne', 24], ['halberdR', 26], ['brazier', 28], ['dishRed', 32]),
      ...Array.from({ length: 10 }, (_, k): Item => ({ ...at(k === 0 ? 'feastL' : k === 9 ? 'feastR' : 'feastM', 20 + k, 8), deep: 3 })),
      ...['plate', 'roast', 'bottle', 'plate', 'candlestick', 'ham', 'plate', 'bread', 'mug', 'plate'].map((n, k): Item => ({ n, x: 20 + k, y: 6.2 + (k % 2) * 0.35, z: 8 })),
      ...[21, 23, 26, 28].flatMap((x) => [free('chairFrontGold', x, 5), free('stoolGold', x, 9)]), free('chairGold', 19, 7), free('chairGold', 30, 7, true),
      // 제자와 아이 방
      ...row(3, ['nightGold', 40], ['nightGold', 44], ['globe', 48]), at('table2', 42, 7), ...onTop(42, 7, 'book', 'candle'), free('chairRed', 41, 7), free('chairRed', 44, 7, true), ...row(10, ['shelfRed3', 38], ['bookPile', 42], ['robeGold', 47]),
      // 교실
      ...row(16, ['bookRed', 1], ['bookOak', 8], ['alchTable', 11]), free('chairFrontRed', 6, 18), at('drawersRed2', 5, 19), at('drawersRed2', 7, 19), ...onTop(5, 19, 'book', 'scroll', 'candle', 'vials'), at('lectern', 3, 19), at('globe', 10, 19),
      ...[2, 8].flatMap((x) => [at('tableOak', x, 23), ...onTop(x, 23, 'book', 'candle', 'scroll'), free('stoolOak', x, 24), free('stoolOak', x + 2, 24)]), at('bookPile', 1, 25), at('potted', 12, 25),
      // 서재 홀: 문에서 연회장까지 붉은 길, 양옆에 돌기둥과 벽 가득한 책장
      ...row(16, ['bookWide', 15], ['bookWide', 19], ['candelabra', 23], ['candelabra', 26], ['bookWide', 27], ['bookWide', 31]), ...[21, 26].flatMap((y) => [at('column', 22, y), at('column', 27, y)]),
      ...[17, 30].flatMap((x) => [{ ...at('tallRed', x, 22), deep: 3 }, free('chairRed', x - 1, 21), free('chairRed', x + 3, 21, true), ...['book', 'candle', 'scroll'].map((n, k): Item => ({ n, x: x + k, y: 20.8, z: 22 }))]),
      ...row(27, ['potted', 15], ['armchair', 17], ['halberd', 21], ['halberdR', 28], ['armchair', 30], ['potted', 34]),
      // 마법 연구실: 한가운데 달 모양 돌과 그것을 두른 수정
      ...row(16, ['low3', 37], ['still', 40], ['bookOak', 45], ['geode', 48]), ...onTop(37, 16, 'potionRed', 'potionGreen', 'potionAmber'), { ...at('moon', 42, 22), deep: 2 }, ...[19, 24].flatMap((y) => [at('crystal', 40, y), at('crystal', 46, y)]),
      ...row(25, ['alchTable', 37], ['lectern', 43], ['bookPile', 47], ['candelabra', 48]),
    ],
    beds: [[1, 3, 'Castle'], [8, 3, 'Castle'], [38, 3, 'Gold2'], [41, 3, 'Gold2'], [42, 16, 'Castle'], [45, 3, 'Gold2']], sack: [15, 10], chest: [34, 10],
    glass: [], gothic: [[5, 2], [18, 2], [30, 2], [42, 2], [5, 15], [42, 15]],
    wall: [['painting', 10, 0], ['bannerLion', 22, 0], ['bannerCross', 27, 0], ['pic1', 47, 1], ['shield', 3, 13], ['pic5', 7, 13], ['bannerCross', 48, 13]],
    rugs: [['rugBlue', 3, 5, 6, 5], ['rugRed', 18, 5, 14, 5], ['rugBlue', 40, 5, 6, 4], ['carpet', 23, 16, 4, 12], ['rugFine', 39, 18, 9, 7]],
  },
};
