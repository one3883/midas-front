// 새로 짠 살림집과 가게 2층 살림방 (2026-12-27 실내 개편 4단계). 형식과 쓰는 곳은 roomPlan.ts와 같고, roomPlan.ts NEW_ROOMS에 함께 실린다.
// 침대 수는 그 집 식구 수에 맞춘다(사람마다 하나). 식탁은 21시 결산에 드는 집만 table로 적고(map.ts HOME_TABLES가 된다), 나머지는 idleTable로 세운다.
import { at, free, idleTable, kitchen, onTop, row, type NewRoom } from './roomKit.ts';

export const HOME_ROOMS: Readonly<Record<string, NewRoom>> = {
  // ── 작은 집: 거실과 침실 하나 ──
  강둑집: {
    at: [275, 293], w: 22, h: 13, exit: [5, 10], hearth: 5,
    floor: [[1, 2, 10, 8], [11, 5, 2, 1], [13, 2, 8, 9]], doors: [[11, 5, 2, 1]],
    items: [at('slimPlain', 1, 2), ...kitchen(2, 'bowl'), at('slimCups', 9, 2), at('jar', 10, 2), at('shelf2', 1, 9), at('basketOpen', 10, 9), at('stoolPlain', 16, 2), at('slimPlain', 20, 2), at('stoolPlain', 16, 7), at('crateLid', 20, 10)],
    beds: [[13, 2, 'Blue'], [17, 2, ''], [14, 7, ''], [17, 7, '']], table: { at: [3, 6], wood: 'Plain' }, sack: [1, 5], chest: [20, 5],
    glass: [[10, 2], [16, 2]], wall: [['pic1', 13, 0], ['ladles', 2, 0]], rugs: [['rugRed', 3, 6, 5, 3]], zones: [['floor|thatch', 1, 2, 4, 3]],
  },
  '낚시꾼의 집': {
    at: [95, 318], w: 22, h: 12, exit: [15, 10], hearth: 13,
    floor: [[1, 2, 7, 8], [8, 5, 2, 1], [10, 2, 11, 8]], doors: [[8, 5, 2, 1]],
    items: [at('stoolPlain', 4, 2), at('drawers2', 4, 9), at('dishOak', 10, 2), at('jar', 12, 2), ...kitchen(17, 'bowl', 'ham'), at('basketOpen', 20, 9), at('basketLid', 19, 9), at('cask', 10, 9), at('low3', 11, 9), { ...at('pouch', 12, 8.55), z: 9 }],
    beds: [[1, 2, 'Teal'], [5, 2, ''], [1, 7, '']], table: { at: [12, 6], wood: 'Plain' }, sack: [20, 5], chest: [7, 7],
    glass: [[4, 2], [16, 2]], wall: [['fish', 17, 0], ['knives', 12, 0], ['pic2', 1, 0]], rugs: [['rugBlue', 12, 6, 5, 3], ['rugBlue', 3, 5, 4, 2]],
  },
  '부모님 집': {
    at: [247, 320], w: 22, h: 12, exit: [6, 10], hearth: 5,
    floor: [[1, 2, 11, 8], [12, 5, 2, 1], [14, 2, 7, 8]], doors: [[12, 5, 2, 1]],
    items: [...kitchen(1, 'bowl', 'bread'), at('jar', 4, 2), at('dishOak', 9, 2), at('slimPlates', 11, 2), at('sackGrain', 1, 5), at('basketGreen', 1, 6), at('basketApple', 1, 7), ...idleTable(4, 6, 'Oak', 'bread', 'flowers', 'mug'), at('armchair', 9, 9), at('shelf2', 1, 9), ...onTop(1, 9, 'book', 'candle'), at('stoolOak', 17, 2), at('drawers2', 14, 9), at('rocker', 17, 7), at('shelf2', 19, 9)],
    beds: [[14, 2, 'Red'], [18, 2, '']],
    glass: [[4, 2], [17, 2]], wall: [['ladles', 1, 0], ['pans', 2, 0], ['pic4', 14, 0], ['pic3', 20, 0]], rugs: [['rugRed', 4, 6, 5, 3], ['rugFine', 15, 5, 5, 3]],
  },
  '약초꾼의 집': {
    at: [2, 311], w: 23, h: 13, exit: [7, 10], hearth: 7,
    floor: [[1, 2, 11, 8], [12, 5, 2, 1], [14, 2, 8, 9]], doors: [[12, 5, 2, 1]],
    items: [at('curio', 2, 2), at('drawers2', 4, 2), ...onTop(4, 2, 'mortar', 'vials'), at('sink', 6, 2), at('dishOak', 10, 2), at('alchTable', 1, 6), ...row(9, ['basketGreen', 1], ['jar', 2], ['basketLid', 3]), at('stoolPlain', 17, 2), at('slimPlain', 21, 2), at('stoolPlain', 17, 7), at('oldBooks', 20, 10)],
    beds: [[14, 2, 'Teal'], [18, 2, ''], [15, 7, ''], [18, 7, '']], table: { at: [5, 6], wood: 'Plain' }, sack: [11, 9], chest: [21, 5],
    glass: [[17, 2], [20, 2]], wall: [['herbs', 4, 0], ['garlic', 5, 0], ['herbs', 14, 0]], rugs: [['rugBlue', 5, 6, 5, 3]],
  },
  '골목 서쪽 집': {
    at: [122, 312], w: 23, h: 13, exit: [16, 10], hearth: 14,
    floor: [[1, 2, 8, 9], [9, 5, 2, 1], [11, 2, 11, 8]], doors: [[9, 5, 2, 1]],
    items: [at('stoolRed', 4, 2), at('stoolRed', 3, 7), at('shelf2', 7, 10), at('clockRed', 11, 2), at('dishRed', 12, 2), ...kitchen(17, 'bowl'), at('bookRed', 20, 2), at('jar', 21, 9), at('basketLid', 20, 9), at('stoolRed', 11, 9)],
    beds: [[1, 2, 'Teal'], [5, 2, ''], [1, 7, ''], [4, 7, '']], table: { at: [13, 6], wood: 'Red' }, sack: [21, 5], chest: [8, 7],
    glass: [[4, 2], [7, 2]], wall: [['pic4', 1, 0], ['pans', 17, 0], ['ladles', 18, 0]], rugs: [['rugBlue', 13, 6, 5, 3]],
  },
  '창고지기의 집': {
    at: [183, 257], w: 21, h: 12, exit: [5, 10], hearth: 5,
    floor: [[1, 2, 10, 8], [11, 5, 2, 1], [13, 2, 7, 8]], doors: [[11, 5, 2, 1]],
    items: [at('slimPlain', 1, 2), ...kitchen(2, 'bowl'), at('oldBooks', 9, 2), at('crateLid', 1, 9), at('crateBrace', 2, 9), at('shelf3', 8, 9), ...onTop(8, 9, 'scroll', 'book'), at('stoolPlain', 16, 2), at('low3', 17, 9)],
    beds: [[13, 2, 'Teal'], [17, 2, ''], [13, 7, '']], table: { at: [3, 6], wood: 'Plain' }, sack: [1, 5], chest: [19, 6],
    glass: [[3, 2], [16, 2]], wall: [['shield', 13, 0], ['pic1', 19, 0]], rugs: [], zones: [['floor|thatch', 1, 2, 4, 3]],
  },
  // 주인공 집: 작은 단칸방에 부엌만 붙였다. 오른쪽 위(12, 2)는 나중에 지하실로 내려갈 계단 자리, 오른쪽 아래는 상자와 작업대를 놓을 빈 바닥이다
  '주인공 집': {
    at: [101, 254], w: 15, h: 11, exit: [6, 9], hearth: 4,
    floor: [[1, 2, 13, 7]], doors: [],
    items: [at('stoolPlain', 3, 2), ...kitchen(7, 'bowl', 'bottle'), at('table2', 5, 6), ...onTop(5, 6, 'mug', 'candle'), free('chairPlain', 4, 6), free('chairPlain', 7, 6, true), at('basketGrape', 1, 7)],
    beds: [[1, 2, '']], sack: [1, 6], chest: [1, 8],
    glass: [[3, 2], [10, 2]], wall: [['herbs', 1, 0], ['ladles', 7, 0], ['garlic', 8, 0]], rugs: [], zones: [],
  },
  // ── 보통 집: 거실과 침실 둘 ──
  '수레 공방': {
    at: [156, 251], w: 25, h: 15, exit: [6, 11], hearth: 6,
    floor: [[1, 2, 12, 9], [13, 5, 2, 1], [15, 2, 9, 4], [13, 9, 2, 1], [15, 9, 9, 5]], doors: [[13, 5, 2, 1], [13, 9, 2, 1]],
    items: [at('slimPlain', 1, 2), ...kitchen(2, 'bowl', 'bread'), at('jar', 5, 2), at('dishOak', 10, 2), at('slimCups', 12, 2), at('desk3', 9, 6), ...onTop(9, 6, 'scroll', 'pouch', 'book'), ...row(10, ['crateLid', 1], ['crateBrace', 2], ['crateNew', 3], ['basketLid', 12]), at('stoolPlain', 18, 2), at('robeOak', 22, 2), at('stoolOak', 19, 9), ...row(13, ['crateNew', 15], ['crateOpen', 16]), at('table2', 22, 13), ...onTop(22, 13, 'scroll', 'pouch')],
    beds: [[15, 2, 'Teal'], [19, 2, ''], [17, 9, ''], [20, 9, '']], table: { at: [2, 7], wood: 'Plain', back: true }, sack: [1, 5], chest: [23, 5],
    glass: [[9, 2], [18, 2], [19, 9]], wall: [['pans', 3, 0], ['pic0', 15, 0], ['pic3', 16, 7]], rugs: [['rugRed', 2, 6, 5, 3], ['rugBlue', 18, 4, 4, 2], ['rugBlue', 18, 11, 4, 3]],
  },
  // 앞쪽은 나무를 켜는 일터, 안쪽은 세 식구가 사는 방
  '목수의 집': {
    at: [36, 315], w: 30, h: 13, exit: [7, 11], hearth: 19,
    floor: [[1, 2, 13, 9], [14, 5, 2, 1], [16, 2, 13, 9]], doors: [[14, 5, 2, 1]],
    items: [at('bench3', 1, 2), at('bench3', 5, 2), ...row(2, ['lumber', 9], ['lumber', 10], ['crateNew', 12], ['crateOpen', 13]), at('drawers3', 4, 7), ...onTop(4, 7, 'toolbox', 'scroll', 'book'), at('low3', 9, 7), { ...at('toolbox', 9.4, 6.55), z: 7 }, at('grindstone', 1, 6), ...row(10, ['lumber', 1], ['lumber', 2], ['crateBrace', 3], ['cask', 12], ['lumber', 13]),
      ...kitchen(16, 'bowl'), at('dishOak', 22, 2), at('stoolOak', 27, 7), at('shelf2', 16, 10), at('basketTall', 18, 10), at('drawers2', 22, 10)],
    beds: [[24, 2, 'Red'], [27, 2, ''], [25, 7, '']], table: { at: [17, 7], wood: 'Oak' }, sack: [16, 7], chest: [28, 9],
    glass: [[4, 2], [11, 2]], wall: [['hammers', 2, 0], ['tongs', 6, 0], ['ladles', 16, 0], ['pic3', 25, 0]], rugs: [['rugBlue', 17, 7, 5, 3]],
  },
  농가: {
    at: [228, 251], w: 25, h: 15, exit: [17, 11], hearth: 16,
    floor: [[1, 2, 9, 4], [1, 9, 9, 5], [10, 5, 2, 1], [10, 9, 2, 1], [12, 2, 12, 9]], doors: [[10, 5, 2, 1], [10, 9, 2, 1]],
    items: [at('stoolPlain', 4, 2), at('slimPlain', 9, 2), at('stoolPlain', 3, 9), at('basketLid', 1, 13), at('shelf2', 7, 13), ...kitchen(12, 'bowl', 'bread'), at('jar', 15, 2), at('dishOak', 19, 2), at('slimCups', 21, 2), at('basketGreen', 23, 2), at('rocker', 22, 5), ...row(10, ['basketApple', 12], ['basketGrape', 13], ['sackTied', 21], ['sackGrain', 22], ['sackNut', 23])],
    beds: [[1, 2, 'Red'], [5, 2, ''], [1, 9, ''], [4, 9, '']], table: { at: [14, 7], wood: 'Plain', back: true }, sack: [23, 8], chest: [9, 11],
    glass: [[4, 2], [8, 2], [3, 9], [7, 9]], wall: [['garlic', 12, 0], ['herbs', 13, 0], ['sausages', 22, 0], ['pic1', 1, 0]], rugs: [['rugBlue', 14, 6, 5, 3], ['rugRed', 3, 11, 4, 2]],
  },
  '남문 농가': {
    at: [276, 251], w: 24, h: 15, exit: [6, 10], hearth: 6,
    floor: [[1, 2, 11, 8], [12, 5, 2, 1], [14, 2, 9, 4], [12, 9, 2, 1], [14, 9, 9, 5]], doors: [[12, 5, 2, 1], [12, 9, 2, 1]],
    items: [...kitchen(1, 'bowl', 'egg'), at('jar', 4, 2), at('dishOak', 9, 2), ...row(9, ['basketGreen', 1], ['basketApple', 2]), at('sackGrain', 11, 2), at('sackTied', 11, 3), at('stoolPlain', 17, 2), at('robeOak', 21, 2), at('stoolPlain', 18, 9), ...row(13, ['sackNut', 14], ['sackGrain', 15]), at('shelf2', 21, 13)],
    beds: [[14, 2, 'Teal'], [18, 2, ''], [16, 9, ''], [19, 9, '']], table: { at: [4, 6], wood: 'Plain' }, sack: [1, 5], chest: [22, 11],
    glass: [[5, 2], [17, 2], [18, 9]], wall: [['ladles', 1, 0], ['garlic', 2, 0], ['herbs', 11, 0], ['pic2', 15, 7]], rugs: [['rugRed', 4, 6, 5, 3]],
  },
  '재봉사 집': {
    at: [147, 315], w: 25, h: 13, exit: [6, 11], hearth: 5,
    floor: [[1, 2, 12, 9], [13, 5, 2, 1], [15, 2, 9, 9]], doors: [[13, 5, 2, 1]],
    items: [...kitchen(1, 'bowl'), at('drawersRed2', 8, 2), ...onTop(8, 2, 'pouch', 'scroll'), at('robeRed', 10, 2), at('mirror', 12, 2), at('cloth2', 9, 7), ...onTop(9, 7, 'scissors', 'pouch'), at('stoolRed', 8, 7), at('armchair', 10, 10), at('basketOpen', 1, 10), at('stoolRed', 18, 2), at('robeRed', 21, 2), at('stoolRed', 18, 8), at('shelfRed3', 21, 10)],
    beds: [[15, 2, 'Blue'], [19, 2, ''], [16, 8, ''], [19, 8, '']], table: { at: [2, 7], wood: 'Red' }, sack: [1, 5], chest: [23, 5],
    glass: [[4, 2], [18, 2]], wall: [['pic5', 8, 0], ['pic2', 9, 0], ['pic0', 15, 0]], rugs: [['rugFine', 2, 7, 5, 3], ['rugBlue', 18, 4, 4, 2]],
  },
  // 헛간 자리에 새로 지은 빈집 둘 (2026-12-28)
  '수레 마당 집': {
    at: [2, 353], w: 23, h: 13, exit: [16, 10], hearth: 14,
    floor: [[1, 2, 8, 9], [9, 5, 2, 1], [11, 2, 11, 8]], doors: [[9, 5, 2, 1]],
    items: [at('stoolOak', 4, 2), at('stoolOak', 3, 7), at('shelf2', 7, 10), at('slimPlain', 11, 2), at('dishOak', 12, 2), ...kitchen(17, 'bowl'), at('jar', 20, 2), at('basketTall', 21, 9), at('crateLid', 11, 9), at('crateBrace', 12, 9)],
    beds: [[1, 2, ''], [5, 2, ''], [1, 7, ''], [4, 7, '']], table: { at: [13, 6], wood: 'Oak' }, sack: [21, 5], chest: [8, 7],
    glass: [[4, 2], [20, 2]], wall: [['pic1', 1, 0], ['pans', 17, 0], ['ladles', 18, 0]], rugs: [['rugRed', 13, 6, 5, 3], ['rugBlue', 3, 5, 4, 2]],
  },
  '개울가 집': {
    at: [28, 375], w: 25, h: 13, exit: [6, 11], hearth: 5,
    floor: [[1, 2, 12, 9], [13, 5, 2, 1], [15, 2, 9, 9]], doors: [[13, 5, 2, 1]],
    items: [...kitchen(1, 'bowl'), at('jar', 4, 2), at('dishRed', 9, 2), at('slimCups', 11, 2), at('armchair', 10, 7), at('basketOpen', 1, 10), at('basketLid', 12, 10), at('stoolRed', 18, 2), at('robeRed', 21, 2), at('stoolRed', 18, 8), at('shelfRed3', 21, 10)],
    beds: [[15, 2, 'Teal'], [19, 2, ''], [16, 8, ''], [19, 8, '']], table: { at: [3, 7], wood: 'Red' }, sack: [1, 5], chest: [23, 5],
    glass: [[4, 2], [18, 2]], wall: [['ladles', 1, 0], ['pans', 2, 0], ['pic3', 15, 0]], rugs: [['rugFine', 3, 7, 5, 3], ['rugBlue', 18, 4, 4, 2]],
  },
  // ── 큰 집 ──
  '과수원지기 집': {
    at: [247, 292], w: 26, h: 15, exit: [7, 11], hearth: 7,
    floor: [[1, 2, 13, 9], [14, 5, 2, 1], [16, 2, 9, 4], [14, 9, 2, 1], [16, 9, 9, 5]], doors: [[14, 5, 2, 1], [14, 9, 2, 1]],
    items: [...kitchen(1, 'bowl', 'pie'), at('side1P', 4, 2), at('jar', 5, 2), at('dishOak', 11, 2), at('slimCups', 13, 2), at('rocker', 11, 6), ...row(10, ['basketApple', 1], ['basketGrape', 2], ['basketGreen', 3], ['basketApple', 11], ['basketApple', 12]), at('stoolOak', 19, 2), at('robeOak', 23, 2), at('stoolOak', 20, 9), at('basketTall', 16, 13), at('table2', 23, 13), ...onTop(23, 13, 'flowers')],
    beds: [[16, 2, 'Red'], [20, 2, ''], [18, 9, ''], [21, 9, '']], table: { at: [3, 7], wood: 'Oak', back: true }, sack: [1, 5], chest: [24, 5],
    glass: [[6, 2], [10, 2], [19, 2], [20, 9]], wall: [['ladles', 1, 0], ['pans', 2, 0], ['herbs', 3, 0], ['pic4', 16, 0], ['pic1', 17, 7]], rugs: [['rugRed', 3, 6, 5, 3], ['rugBlue', 19, 4, 4, 2], ['rugFine', 19, 11, 4, 3]],
  },
  '남쪽 이층집': {
    at: [2, 293], w: 26, h: 15, exit: [18, 11], hearth: 18,
    floor: [[1, 2, 9, 4], [1, 9, 9, 5], [10, 5, 2, 1], [10, 9, 2, 1], [12, 2, 13, 9]], doors: [[10, 5, 2, 1], [10, 9, 2, 1]],
    items: [at('stoolRed', 4, 2), at('robeRed', 8, 2), at('stoolRed', 3, 9), at('shelfRed3', 7, 13), at('mirror', 1, 13), at('clockRed', 12, 2), ...kitchen(13, 'bowl', 'bread'), at('jar', 16, 2), at('dishRed', 21, 2), at('bookRed', 23, 2), at('armchair', 22, 6), at('basketLid', 12, 10), at('potted', 24, 10)],
    beds: [[1, 2, 'Blue'], [5, 2, ''], [1, 9, ''], [4, 9, '']], table: { at: [14, 7], wood: 'Red', back: true }, sack: [24, 8], chest: [9, 11],
    glass: [[4, 2], [7, 2], [3, 9], [17, 2]], wall: [['pans', 13, 0], ['pic3', 1, 0], ['pic1', 7, 7]], rugs: [['rugFine', 14, 6, 5, 3], ['rugBlue', 3, 11, 4, 2]],
  },
  // 교사와 헌터가 사는 집: 아래 방은 서재
  '철의 기사 집': {
    at: [121, 294], w: 30, h: 15, exit: [7, 11], hearth: 6,
    floor: [[1, 2, 13, 9], [14, 5, 2, 1], [16, 2, 13, 4], [14, 9, 2, 1], [16, 9, 13, 5]], doors: [[14, 5, 2, 1], [14, 9, 2, 1]],
    items: [...kitchen(1, 'bowl', 'bottle'), at('slimCups', 4, 2), at('jar', 5, 2), at('dishRed', 10, 2), at('armor', 12, 2), at('armor', 13, 2), at('armchair', 10, 7), at('polearms', 1, 10), at('jar', 13, 10), at('stoolRed', 19, 2), at('stoolRed', 22, 2), at('stoolRed', 25, 2), at('slimPlain', 28, 2),
      at('bookRed', 18, 9), at('oldBooks', 20, 9), at('bookRed', 24, 9), at('desk3', 20, 12), ...onTop(20, 12, 'book', 'scroll', 'candle'), at('globe', 28, 9), at('bookPile', 16, 13), at('strongbox', 26, 13)],
    beds: [[16, 2, 'Blue'], [20, 2, ''], [23, 2, ''], [26, 2, '']], table: { at: [3, 6], wood: 'Red', back: true }, sack: [1, 5], chest: [28, 5],
    glass: [[9, 2], [19, 2], [22, 2], [22, 9]], wall: [['shield', 10, 0], ['swords', 12, 0], ['pic5', 16, 0], ['pic2', 27, 7]], rugs: [['rugFine', 3, 5, 5, 4], ['rugBlue', 20, 4, 5, 2], ['rugRed', 19, 11, 5, 3]],
  },
  '현자의 집': {
    at: [45, 297], w: 28, h: 15, exit: [7, 11], hearth: 6,
    floor: [[1, 2, 13, 9], [14, 5, 2, 1], [16, 2, 11, 4], [14, 9, 2, 1], [16, 9, 11, 5]], doors: [[14, 5, 2, 1], [14, 9, 2, 1]],
    items: [...kitchen(1, 'bowl', 'bottle'), at('slimPlates', 4, 2), at('jar', 5, 2), at('dishRed', 10, 2), at('clockRed', 13, 2), at('armchair', 10, 7), ...row(10, ['potted', 1], ['potted', 13]), ...idleTable(3, 7, 'Red', 'bottle', 'flowers', 'book'), at('stoolRed', 19, 2), at('stoolRed', 22, 2), at('robeRed', 25, 2),
      at('bookRed', 18, 9), at('oldBooks', 21, 9), at('bookRed', 24, 9), at('desk3', 20, 12), ...onTop(20, 12, 'scroll', 'candle', 'book'), at('globe', 26, 12), at('bookPile', 16, 13), at('bookPile', 17, 13)],
    beds: [[16, 2, 'Blue'], [20, 2, ''], [23, 2, '']],
    glass: [[9, 2], [19, 2], [22, 2], [20, 9], [23, 9]], wall: [['painting', 11, 0], ['pic5', 16, 0], ['pic4', 26, 7]], rugs: [['rugFine', 3, 7, 5, 3], ['rugRed', 19, 11, 5, 3]],
  },
  // ── 가게 2층 살림방 ── 아래로 두 줄 튀어나온 자리에 1층으로 내려가는 난간 두른 계단 구멍이 있다 (stair)
  '의원 2층': {
    at: [187, 315], w: 23, h: 13, exit: [3, 11], stair: 'down', hearth: 5,
    floor: [[1, 2, 11, 8], [12, 5, 2, 1], [14, 2, 8, 8], [1, 10, 5, 2]], doors: [[12, 5, 2, 1]],
    items: [at('slimCups', 1, 2), ...kitchen(2, 'bowl'), at('oldBooks', 8, 2), at('curio', 10, 2), at('shelf3', 9, 9), ...onTop(9, 9, 'book', 'flask'), at('stoolPlain', 17, 2), at('slimPlain', 21, 2), at('alchTable', 19, 9)],
    beds: [[14, 2, 'Teal'], [18, 2, ''], [14, 7, '']], table: { at: [3, 6], wood: 'Plain' }, sack: [1, 5], chest: [21, 5],
    glass: [[17, 2], [20, 2]], wall: [['herbs', 14, 0], ['garlic', 3, 0]], rugs: [['rugFine', 3, 6, 5, 2]],
  },
  '방앗간 2층': {
    at: [278, 317], w: 23, h: 13, exit: [14, 11], stair: 'down', hearth: 14,
    floor: [[1, 2, 8, 8], [9, 5, 2, 1], [11, 2, 11, 8], [12, 10, 5, 2]], doors: [[9, 5, 2, 1]],
    items: [at('stoolOak', 4, 2), at('slimPlain', 8, 2), at('shelf2', 5, 9), at('dishOak', 11, 2), at('jar', 13, 2), ...kitchen(17, 'bowlFlour', 'bread'), at('clockOak', 21, 2), ...row(9, ['sackGrain', 20], ['sackNut', 21], ['stoolOak', 11])],
    beds: [[1, 2, 'Red'], [5, 2, ''], [1, 7, '']], table: { at: [13, 6], wood: 'Oak' }, sack: [21, 8], chest: [8, 7],
    glass: [[4, 2], [7, 2], [20, 2]], wall: [['garlic', 17, 0], ['ladles', 18, 0], ['pic3', 1, 0]], rugs: [['rugBlue', 13, 6, 5, 2]],
  },
  '대장간 2층': {
    at: [153, 298], w: 25, h: 14, exit: [5, 12], stair: 'down', hearth: 6,
    floor: [[1, 2, 12, 9], [13, 5, 2, 1], [15, 2, 9, 9], [3, 11, 5, 2]], doors: [[13, 5, 2, 1]],
    items: [...kitchen(1, 'bowl', 'mug'), at('jar', 4, 2), at('dishRed', 9, 2), at('armor', 12, 2), at('basketLid', 1, 10), at('shelfRed3', 10, 10), at('stoolRed', 18, 2), at('robeRed', 21, 2), at('stoolRed', 18, 8), at('cask', 23, 10)],
    beds: [[15, 2, 'Blue'], [19, 2, ''], [16, 8, ''], [19, 8, '']], table: { at: [3, 7], wood: 'Red', back: true }, sack: [1, 5], chest: [23, 5],
    glass: [[5, 2], [11, 2], [18, 2]], wall: [['shield', 12, 0], ['pans', 2, 0], ['swords', 15, 0]], rugs: [['rugRed', 3, 6, 5, 3], ['rugBlue', 18, 4, 4, 2]],
  },
  '직물점 2층': {
    at: [195, 298], w: 25, h: 14, exit: [16, 12], stair: 'down', hearth: 17,
    floor: [[1, 2, 9, 9], [10, 5, 2, 1], [12, 2, 12, 9], [14, 11, 5, 2]], doors: [[10, 5, 2, 1]],
    items: [at('stoolRed', 4, 2), at('robeRed', 8, 2), at('stoolRed', 3, 8), at('drawers2', 8, 10), ...onTop(8, 10, 'scissors', 'pouch'), at('slimPlates', 12, 2), ...kitchen(13, 'bowl'), at('jar', 16, 2), at('dishRed', 21, 2), at('mirror', 23, 2), at('cloth2', 12, 8), ...onTop(12, 8, 'pouch', 'scissors'), at('potted', 23, 10)],
    beds: [[1, 2, 'Blue'], [5, 2, ''], [1, 8, ''], [4, 8, '']], table: { at: [17, 6], wood: 'Red', back: true }, sack: [23, 5], chest: [9, 7],
    glass: [[4, 2], [7, 2], [20, 2]], wall: [['pic5', 1, 0], ['pic2', 22, 0], ['pans', 13, 0]], rugs: [['rugFine', 17, 5, 5, 3], ['rugBlue', 4, 4, 4, 2]],
  },
  '잡화점 2층': {
    at: [68, 320], w: 23, h: 13, exit: [5, 11], stair: 'down', hearth: 6,
    floor: [[1, 2, 12, 8], [13, 5, 2, 1], [15, 2, 7, 8], [3, 10, 5, 2]], doors: [[13, 5, 2, 1]],
    items: [...kitchen(1, 'bowl', 'bread'), at('slimCups', 4, 2), at('jar', 5, 2), at('dishOak', 9, 2), at('curio', 11, 2), ...idleTable(2, 6, 'Oak', 'plate', 'candle', 'mug'), at('basketApple', 1, 9), at('basketLid', 2, 9), at('shelf3', 10, 9), ...onTop(10, 9, 'book'), at('stoolOak', 18, 2), at('drawers2', 18, 9), at('sackGrain', 1, 5)],
    beds: [[15, 2, 'Red'], [19, 2, ''], [15, 7, '']],
    glass: [[18, 2], [21, 2]], wall: [['pic0', 15, 0], ['ladles', 1, 0]], rugs: [['rugRed', 2, 6, 5, 2]],
  },
};
