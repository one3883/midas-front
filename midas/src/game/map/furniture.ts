// 가구 배치와 실내 리모델링. 이 파일도 import되는 순간 한 번 실행된다.
// 침대 위치(beds)는 사람들이 잠자러 가는 자리이자 플레이어 시작 위치라서, 사람보다 먼저 놓아야 한다.

import type { Building, Pos } from '../core/types';
import { B, H, I, W, bidA, depot, familyHouse, offset, guardH, hideout, houses, pillarH, school, shopCounter, tile } from './map';
import { DOOR, FLOOR, WALL } from './tiles';

/** 칸마다 가구 종류 (0 = 없음) */
export const furn = new Uint8Array(W * H);
/** 칸마다 양탄자 색 (0 = 없음, 1=갈색, 2=초록, 3=남색, 4=적갈색, 5=회색) */
export const rug = new Uint8Array(W * H);
/** 북쪽 내벽 장식 (0 = 없음, 1=창문, 2..6=액자) */
export const wallDecor = new Uint8Array(W * H);
/** 건물별 실내 바닥 스타일 (0=따뜻한 판자, 1=중세 나무, 2=석조 타일) */
export const floorStyle = new Uint8Array(B.length);

export const F_BED = 1;
export const F_STOVE = 2;
export const F_TABLE = 3;
export const F_DESK = 4;
export const F_BIGBED = 5;
export const F_RACK = 6;
export const F_COT = 7;
export const F_SHELF = 8;
export const F_CHAIR = 9;
export const F_PLANT = 10;
export const F_SOFA = 11;
export const F_WARDROBE = 12;
export const F_ROUND_TABLE = 13;
export const F_FEAST_TABLE = 14;
export const F_FORGE = 15;
export const F_ANVIL = 16;
export const F_SACK = 17;
export const F_TUB = 18;
export const F_FIREPLACE = 19;
export const F_BOOKSHELF = 20;
export const F_CHEST = 21;
export const F_WORKBENCH = 22;
export const F_FLOWERBOX = 23;

/** 집마다 이불 색 */
const BLANKETS = [[150, 60, 50], [60, 90, 140], [90, 120, 60], [140, 110, 60], [110, 70, 120], [60, 110, 110], [150, 120, 90], [100, 100, 100], [130, 80, 60], [80, 60, 90]];

/** 해당 건물의 빈 바닥 칸에만 가구를 놓는다 (문 바로 위 통로는 피한다) */
function putFurn(b: Building, pos: Pos | undefined, kind: number, allowNearDoor = false): boolean {
  if (!pos) return false;
  const [x, y] = pos;
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  const i = I(x, y);
  if (tile[i] !== FLOOR || bidA[i] !== b.id || furn[i]) return false;
  if (!allowNearDoor && Math.abs(x - b.door[0]) <= 1 && y >= b.door[1] - 1) return false;
  furn[i] = kind;
  return true;
}

/** 건물 중앙부에 직사각형 양탄자를 깐다 */
function layRug(b: Building, color: number, maxW = 5, maxH = 4) {
  if (!color || b.floors.length < 12) return;
  let minX = W, maxX = 0, minY = H, maxY = 0;
  for (const [x, y] of b.floors) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const cx = Math.round((minX + maxX) / 2);
  const cy = Math.round((minY + maxY + 1) / 2);
  const hw = Math.min(Math.floor(maxW / 2), Math.max(1, Math.floor((maxX - minX - 2) / 2)));
  const hh = Math.min(Math.floor(maxH / 2), Math.max(1, Math.floor((maxY - minY - 2) / 2)));
  for (let y = cy - hh; y <= cy + hh; y++) {
    for (let x = cx - hw; x <= cx + hw; x++) {
      const i = I(x, y);
      if (tile[i] === FLOOR && bidA[i] === b.id && y < b.door[1] - 1) rug[i] = color;
    }
  }
}

/** 북쪽 내벽에 창문과 액자 장식을 달아준다 */
function decorateNorthWall(b: Building, allowArt = true) {
  const seen: Pos[] = [];
  for (const [x, y] of b.floors) {
    const wy = y - 1;
    if (wy < 0) continue;
    const wi = I(x, wy);
    if (tile[wi] === WALL && bidA[wi] === b.id) seen.push([x, wy]);
  }
  seen.sort((a, c) => a[1] - c[1] || a[0] - c[0]);
  seen.forEach(([x, y], idx) => {
    const i = I(x, y);
    if (furn[I(x, y + 1)] === F_FIREPLACE || furn[I(x, y + 1)] === F_FORGE) return;
    if (idx % 3 === 1) wallDecor[i] = 1; // 창문
    else if (allowArt && idx % 5 === 2) wallDecor[i] = 2 + ((b.id + idx) % 5); // 액자
  });
}

/** 건물 크기에 맞게 가장자리·구석·중앙 자리를 골라 테마별 가구를 배치 */
function furnishRoom(b: Building, opts: {
  floor?: number;
  rugColor?: number;
  topRow?: number[];
  sideItems?: number[];
  centerTable?: number;
  centerChairs?: boolean;
  corners?: number[];
  extraBeds?: number;
  art?: boolean;
}) {
  floorStyle[b.id] = opts.floor ?? 0;
  const f = b.floors;
  if (!f.length) return;
  const minY = Math.min(...f.map(([, y]) => y));
  const maxY = Math.max(...f.map(([, y]) => y));
  const top = f.filter(([, y]) => y === minY).sort((a, c) => a[0] - c[0]);
  const upper = f.filter(([, y]) => y === minY + 1).sort((a, c) => a[0] - c[0]);
  const midY = Math.round((minY + maxY) / 2);
  const midRow = f.filter(([, y]) => y === midY).sort((a, c) => a[0] - c[0]);

  if (opts.rugColor) layRug(b, opts.rugColor);

  // 손님·환자용 추가 침대 (여관·의원)
  if (opts.extraBeds) {
    const bedSpots = top.filter((p) => !furn[I(...p)]);
    for (let k = 0; k < opts.extraBeds && k * 2 < bedSpots.length; k++) {
      putFurn(b, bedSpots[k * 2], F_COT);
    }
  }

  // 북쪽 벽 아래 줄에 주요 가구 배치 (큰 가구가 서로 겹치지 않도록 2칸 이상 간격)
  if (opts.topRow?.length) {
    const freeTop = top.filter((p) => !furn[I(...p)]);
    const step = Math.max(2, Math.floor(freeTop.length / opts.topRow.length));
    opts.topRow.forEach((kind, idx) => {
      const spot = freeTop[idx * step];
      if (spot) putFurn(b, spot, kind);
    });
  }

  // 구석 화분·상자
  if (opts.corners?.length) {
    const cands = [top[0], top[top.length - 1], f.find(([x, y]) => y === maxY && x < b.door[0] - 1), f.find(([x, y]) => y === maxY && x > b.door[0] + 1)];
    opts.corners.forEach((kind, i) => putFurn(b, cands[i], kind));
  }

  // 좌우 벽가 소품
  if (opts.sideItems?.length) {
    const lefts = f.filter(([x, y]) => y > minY && y < maxY && tile[I(x - 1, y)] === WALL);
    const rights = f.filter(([x, y]) => y > minY && y < maxY && tile[I(x + 1, y)] === WALL);
    const sides = [...lefts.slice(0, 2), ...rights.slice(0, 2)];
    opts.sideItems.forEach((kind, i) => putFurn(b, sides[i], kind));
  }

  // 중앙 식탁/작업대 + 의자
  if (opts.centerTable && midRow.length >= 3) {
    const mid = midRow[Math.floor(midRow.length / 2)];
    const placed = putFurn(b, mid, opts.centerTable) || putFurn(b, upper[Math.floor(upper.length / 2)], opts.centerTable);
    if (placed && opts.centerChairs) {
      const [tx, ty] = furn[I(...mid)] === opts.centerTable ? mid : upper[Math.floor(upper.length / 2)];
      putFurn(b, [tx - 1, ty], F_CHAIR);
      putFurn(b, [tx + 1, ty], F_CHAIR);
    }
  }

  decorateNorthWall(b, opts.art ?? true);
}

// ── 1. 주거용 집 10채 + 추가 주택 3채: 침대 2칸 유지 + 넓은 실내 리모델링 ──
const THEME_HOMES = new Set(['주택가 여관', '마을 회관', '정거장 숙소']);
houses.forEach((h, k) => {
  h.blanket = BLANKETS[k % BLANKETS.length];
  if (THEME_HOMES.has(h.name)) return; // 여관·회관·숙소는 아래 7번 테마 장식을 유지하고 침대만 연결한다
  const f = h.floors.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  h.beds = [f[0], f[1]];
  furn[I(...f[0])] = F_BED;
  furn[I(...f[1])] = F_BED;
  if (h === familyHouse) {
    // 철의 기사 집: plazaFamily(6명) 좌석과 기존 작업대·책상·식탁·잠자리 유지 + 양탄자·화분 보강
    floorStyle[h.id] = 1;
    for (const dy of [-7, -4, -1]) {
      for (const dx of [-4, 1]) furn[I(...offset(familyHouse.door, dx, dy))] = F_COT;
    }
    for (const [x, y, item] of [[-2, -8, F_TABLE], [3, -8, F_STOVE], [-2, -5, F_TABLE], [3, -5, F_SHELF], [-2, -2, F_DESK], [3, -2, F_DESK]] as const) {
      furn[I(...offset(familyHouse.door, x, y))] = item;
    }
    layRug(h, 4, 5, 5);
    putFurn(h, offset(familyHouse.door, -4, -8), F_PLANT);
    putFurn(h, offset(familyHouse.door, 4, -8), F_PLANT);
    decorateNorthWall(h, true);
    return;
  }
  furnishRoom(h, {
    floor: k % 2,
    rugColor: (k % 5) + 1,
    topRow: [F_WARDROBE, F_STOVE, F_SHELF],
    centerTable: k % 3 === 0 ? F_ROUND_TABLE : F_FEAST_TABLE,
    centerChairs: true,
    sideItems: [F_SOFA, F_CHEST],
    corners: [F_PLANT, F_PLANT, F_PLANT, F_SACK],
  });
});

// ── 2. 버려진 움막 (프롤로그 6장 숨을 곳): 거적 하나 + 소박한 낡은 가구 ──
hideout.beds = [offset(hideout.door, 0, -2)];
furn[I(...offset(hideout.door, 0, -2))] = F_COT;
hideout.blanket = [90, 80, 60];
furnishRoom(hideout, {
  floor: 0,
  topRow: [F_CHEST, F_SACK],
  centerTable: F_TABLE,
  centerChairs: true,
  corners: [F_SACK, F_CHEST],
  art: false,
});

// ── 3. 기둥의 집 ──
pillarH.beds = [offset(pillarH.door, -3, -4), offset(pillarH.door, -2, -4)];
for (const [x, y] of pillarH.beds) furn[I(x, y)] = F_BIGBED;
pillarH.blanket = [70, 140, 80];
furnishRoom(pillarH, {
  floor: 2,
  rugColor: 4,
  topRow: [F_FIREPLACE, F_BOOKSHELF, F_WARDROBE],
  centerTable: F_ROUND_TABLE,
  centerChairs: true,
  sideItems: [F_SOFA, F_SHELF, F_PLANT, F_PLANT],
  corners: [F_PLANT, F_PLANT, F_CHEST, F_PLANT],
});

// ── 4. 무상 학교 (ch3 책상 6개 + 교탁 유지 + 넓은 강당 가구) ──
school.desks = [];
for (const dy of [-2, -1]) {
  for (const dx of [-2, 0, 2]) {
    const pos = offset(school.door, dx, dy);
    furn[I(...pos)] = F_DESK;
    school.desks.push(pos);
  }
}
furn[I(...offset(school.door, 0, -3))] = F_TABLE;
furn[I(...offset(school.door, 3, -3))] = F_SHELF;
furnishRoom(school, {
  floor: 2,
  rugColor: 3,
  topRow: [F_BOOKSHELF, F_FIREPLACE, F_BOOKSHELF, F_SHELF],
  sideItems: [F_BOOKSHELF, F_PLANT, F_BOOKSHELF, F_PLANT],
  corners: [F_PLANT, F_PLANT, F_CHEST, F_PLANT],
});

// ── 5. 경비 초소 ──
furn[I(...offset(guardH.door, -1, -3))] = F_RACK;
furn[I(...offset(guardH.door, 1, -2))] = F_COT;
guardH.beds = [offset(guardH.door, 1, -2)];
furnishRoom(guardH, {
  floor: 2,
  rugColor: 5,
  topRow: [F_RACK, F_FIREPLACE, F_CHEST],
  centerTable: F_DESK,
  centerChairs: true,
  sideItems: [F_RACK, F_SHELF],
});

// ── 6. 보온석 창고 ──
furnishRoom(depot, {
  floor: 1,
  topRow: [F_SHELF, F_CHEST, F_SACK],
  sideItems: [F_SACK, F_CHEST],
  art: false,
});

// ── 7. 나머지 모든 마을 건물(28개) 테마별 리모델링 ──
const decorated = new Set<Building>([pillarH, school, guardH, depot, hideout, ...houses.filter((h) => !THEME_HOMES.has(h.name))]);
for (const b of B) {
  if (decorated.has(b)) continue;
  const n = b.name;
  if (n.includes('여관') || n.includes('숙소')) {
    furnishRoom(b, { floor: 1, rugColor: 4, extraBeds: 2, topRow: [F_FIREPLACE, F_SHELF], centerTable: F_ROUND_TABLE, centerChairs: true, sideItems: [F_SOFA, F_FEAST_TABLE, F_PLANT], corners: [F_PLANT, F_PLANT, F_WARDROBE, F_CHEST] });
  } else if (n.includes('식당') || n.includes('찻집') || n.includes('빵집')) {
    furnishRoom(b, { floor: 0, rugColor: 1, topRow: [F_FIREPLACE, F_SHELF, F_SACK], centerTable: F_FEAST_TABLE, centerChairs: true, sideItems: [F_ROUND_TABLE, F_FEAST_TABLE, F_PLANT], corners: [F_SACK, F_PLANT, F_PLANT, F_CHEST] });
  } else if (n.includes('대장간') || n.includes('공방')) {
    furnishRoom(b, { floor: 2, topRow: [F_FORGE, F_RACK, F_SHELF], centerTable: F_ANVIL, sideItems: [F_WORKBENCH, F_CHEST, F_RACK], corners: [F_CHEST, F_SACK], art: false });
  } else if (n.includes('도서관') || n.includes('교실') || n.includes('회관')) {
    furnishRoom(b, { floor: 2, rugColor: 3, topRow: [F_BOOKSHELF, F_FIREPLACE, F_BOOKSHELF, F_BOOKSHELF], centerTable: F_ROUND_TABLE, centerChairs: true, sideItems: [F_BOOKSHELF, F_DESK, F_SOFA, F_BOOKSHELF], corners: [F_PLANT, F_PLANT, F_PLANT, F_PLANT] });
  } else if (n.includes('목욕탕')) {
    furnishRoom(b, { floor: 2, rugColor: 3, topRow: [F_TUB, F_FIREPLACE, F_TUB], centerTable: F_SHELF, sideItems: [F_TUB, F_PLANT, F_TUB, F_PLANT], corners: [F_PLANT, F_PLANT, F_FLOWERBOX, F_FLOWERBOX] });
  } else if (n.includes('의원')) {
    furnishRoom(b, { floor: 2, rugColor: 2, extraBeds: 3, topRow: [F_SHELF, F_WORKBENCH], centerTable: F_TABLE, centerChairs: true, sideItems: [F_PLANT, F_CHEST], corners: [F_PLANT, F_PLANT] });
  } else if (n.includes('꽃집') || n.includes('온실')) {
    furnishRoom(b, { floor: 0, rugColor: 2, topRow: [F_FLOWERBOX, F_WORKBENCH, F_FLOWERBOX], centerTable: F_ROUND_TABLE, centerChairs: true, sideItems: [F_PLANT, F_PLANT, F_FLOWERBOX, F_PLANT], corners: [F_PLANT, F_PLANT, F_FLOWERBOX, F_FLOWERBOX] });
  } else if (n === '잡화점') {
    // 벽마다 물건 선반과 자루. 계산대 탁자는 문과 계산대 칸(shopCounter) 사이에 놓는다
    furnishRoom(b, { floor: 1, rugColor: 1, topRow: [F_SHELF, F_SHELF, F_SACK, F_SHELF], sideItems: [F_SACK, F_CHEST, F_SHELF, F_SACK], corners: [F_CHEST, F_SACK] });
    putFurn(b, offset(shopCounter, 0, 1), F_TABLE, true);
  } else if (n.includes('방앗간') || n.includes('저장고') || n.includes('창고')) {
    furnishRoom(b, { floor: 1, topRow: [F_SACK, F_CHEST, F_SACK, F_SHELF], centerTable: F_TABLE, sideItems: [F_SACK, F_CHEST, F_SACK], corners: [F_SACK, F_SACK, F_CHEST, F_CHEST], art: false });
  } else {
    furnishRoom(b, { floor: 1, rugColor: 1, topRow: [F_SHELF, F_STOVE, F_WARDROBE], centerTable: F_ROUND_TABLE, centerChairs: true, sideItems: [F_WORKBENCH, F_CHEST, F_PLANT], corners: [F_PLANT, F_SACK, F_PLANT] });
  }
}

// 여관·회관·숙소 등 테마 건물이 주거지로 쓰일 때도 잠잘 침대 좌표를 보장한다
for (const h of houses) {
  if (h.beds?.length) continue;
  const f = h.floors.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const cots = f.filter((p) => furn[I(...p)] === F_COT);
  if (cots.length >= 2) h.beds = [cots[0], cots[1]];
  else {
    const free = f.filter((p) => !furn[I(...p)]);
    const picked = (free.length >= 2 ? free : f).slice(0, 2);
    h.beds = picked;
    for (const p of picked) if (!furn[I(...p)]) furn[I(...p)] = F_COT;
  }
}

// 문 칸에는 가구·양탄자가 남지 않게 보장
for (let i = 0; i < tile.length; i++) {
  if (tile[i] === DOOR) {
    furn[i] = 0;
    rug[i] = 0;
  }
}

/** 가구를 눌렀을 때 설명 */
export const FURN_D: Record<number, string> = {
  1: '침대. 이 집 식구가 잠드는 자리.',
  2: '보온석 화로. 겨울밤마다 돌을 넣어 추위를 버틴다.',
  3: '식탁.',
  4: '학생 책상. 손끝 감각을 익히는 아이들이 앉는다.',
  5: '기둥의 큰 침대.',
  6: '경비대 무기 걸이.',
  7: '간이 침상.',
  8: '선반과 찬장.',
  9: '나무 의자.',
  10: '실내를 밝히는 화분.',
  11: '푹신한 가죽 소파.',
  12: '나무 옷장.',
  13: '둥근 탁자.',
  14: '음식이 차려진 식탁.',
  15: '불을 피우는 용광로.',
  16: '쇠를 두드리는 모루.',
  17: '곡식과 가루가 든 자루.',
  18: '따뜻한 물을 담는 욕조.',
  19: '온기가 남아 있는 석조 벽난로.',
  20: '책이 꽂힌 책장.',
  21: '물건을 넣어 둔 나무 상자.',
  22: '도구와 병이 놓인 작업대.',
  23: '꽃이 핀 나무 상자.',
};
