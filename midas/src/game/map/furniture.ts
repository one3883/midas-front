// 가구 배치와 실내 리모델링. 이 파일도 import되는 순간 한 번 실행된다.
// 침대 위치(beds)는 사람들이 잠자러 가는 자리이자 플레이어 시작 위치라서, 사람보다 먼저 놓아야 한다.

import type { Building, Pos, SideRoom } from '../core/types';
import { householdOf } from '../village/households';
import { B, H, I, SOUTH_BUILD_LOTS, W, bidA, depot, familyHouse, generalStore, offset, guardH, hideout, homeRoom, houses, innH, lodgeH, parentsH, pillarH, registerSolidFurniture, school, shopCounter, tile, wizardH } from './map';
import { NEW_ROOMS } from './roomPlan';
import { FLOOR, WALL } from './tiles';

/** 칸마다 가구 종류 (0 = 없음) */
export const furn = new Uint8Array(W * H);
/** 칸마다 양탄자 색 (0 = 없음, 1=갈색, 2=초록, 3=남색, 4=적갈색, 5=회색) */
export const rug = new Uint8Array(W * H);
/** 북쪽 내벽 장식 (0 = 없음, 1=창문, 2..6=액자) */
export const wallDecor = new Uint8Array(W * H);
/** 건물별 실내 바닥 스타일 (0=따뜻한 판자, 1=중세 나무, 2=석조 타일) */
export const floorStyle: number[] = new Array(B.length).fill(0);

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
export const F_BAR_COUNTER = 24;
export const F_BARREL = 25;
export const F_KITCHEN_STOVE = 26;
export const F_KITCHEN_PREP = 27;
export const F_LOOM = 28;
export const F_SPINNING = 29;
export const F_CARPENTER = 30;
export const F_ALCHEMY = 31;
export const F_QUENCH_TUB = 32;
export const F_ARMOR_STAND = 33;
/** 투구까지 갖춘 갑옷 한 벌을 세워 둔 갑옷 받침 (의수상점) */
export const F_ARMOR_SUIT = 34;
/** 톱니와 도면이 펼쳐진 의수 작업대 (의수상점) */
export const F_GEAR_BENCH = 35;
/** 피스톤이 달린 증기 기관 (의수상점) */
export const F_ENGINE = 36;

/** 침대·의자·소파·학교 책상처럼 NPC/주인공이 올라설 수 있는 가구를 제외한 고형(통과 불가) 가구 목록 */
const PASSABLE_FURNITURE = new Set([0, F_BED, F_DESK, F_BIGBED, F_COT, F_CHAIR, F_SOFA]);

/** 해당 가구 번호가 이동을 막는 고형 장애물인지 반환한다 */
export function isSolidFurniture(id: number): boolean {
  return id > 0 && !PASSABLE_FURNITURE.has(id);
}

/** 집마다 이불 색 */
const BLANKETS = [[150, 60, 50], [60, 90, 140], [90, 120, 60], [140, 110, 60], [110, 70, 120], [60, 110, 110], [150, 120, 90], [100, 100, 100], [130, 80, 60], [80, 60, 90]];

const D4_LOCAL = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const D8_LOCAL = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** 문 바로 안쪽에서 4방향으로 닿을 수 있는 실내 빈 바닥(비고형 가구 포함) 집합 */
function reachableOpenSet(b: Building, from?: Pos): Set<number> {
  const seen = new Set<number>();
  const ex = b.door[0];
  const ey = b.door[1] - 1;
  const start = from ? I(...from) : tile[I(ex, ey)] === FLOOR && bidA[I(ex, ey)] === b.id ? I(ex, ey) : b.floors[0] ? I(...b.floors[0]) : -1;
  if (start < 0 || isSolidFurniture(furn[start])) return seen;
  seen.add(start);
  const q = [start];
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    const cx = c % W;
    const cy = (c / W) | 0;
    for (const [dx, dy] of D4_LOCAL) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = I(nx, ny);
      if (seen.has(ni) || bidA[ni] !== b.id || tile[ni] !== FLOOR || isSolidFurniture(furn[ni])) continue;
      seen.add(ni);
      q.push(ni);
    }
  }
  return seen;
}

/** 해당 건물의 빈 바닥 칸에만 가구를 놓는다 (문 바로 위 통로와 동선·곳간 접근을 막는 배치는 피한다) */
/** room을 주면 그 방(2층 살림방처럼 워프로만 이어진 방) 안에서, 그 방 출구를 기준으로 길이 막히는지 본다 */
function putFurn(b: Building, pos: Pos | undefined, kind: number, allowNearDoor = false, room?: SideRoom): boolean {
  if (!pos) return false;
  const [x, y] = pos;
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  const i = I(x, y);
  if (tile[i] !== FLOOR || bidA[i] !== b.id || furn[i]) return false;
  if (!allowNearDoor && Math.abs(x - b.door[0]) <= 1 && y >= b.door[1] - 1) return false;
  if (!isSolidFurniture(kind)) {
    furn[i] = kind;
    return true;
  }
  const before = reachableOpenSet(b, room?.exit);
  furn[i] = kind;
  const after = reachableOpenSet(b, room?.exit);
  for (const openIdx of before) {
    if (openIdx !== i && !after.has(openIdx)) {
      furn[i] = 0;
      return false;
    }
  }
  for (const [fx, fy] of b.floors) {
    const fi = I(fx, fy);
    if (room && !(fx >= room.x && fx < room.x + room.w && fy >= room.y && fy < room.y + room.h)) continue;
    if (!isSolidFurniture(furn[fi])) continue;
    const hasAdj = D8_LOCAL.some(([ox, oy]) => {
      const ax = fx + ox;
      const ay = fy + oy;
      return ax >= 0 && ay >= 0 && ax < W && ay < H && after.has(I(ax, ay));
    });
    if (!hasAdj) {
      furn[i] = 0;
      return false;
    }
  }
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

/** 북쪽 내벽에 창문과 액자·선반 장식을 고르게 달아준다 */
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
    const below = furn[I(x, y + 1)];
    if (below === F_FIREPLACE || below === F_FORGE || below === F_KITCHEN_STOVE) return;
    if (idx % 3 === 1) wallDecor[i] = 1; // 창문
    else if (allowArt && idx % 3 === 2) wallDecor[i] = 2 + ((b.id + idx) % 5); // 액자·벽장식
  });
}

/** 건물 크기에 맞게 가장자리·구석·중앙·생활 구역을 고르게 채우는 범용 인테리어 배치기 */
function furnishRoom(b: Building, opts: {
  floor?: number;
  rugColor?: number;
  rugSize?: [number, number];
  topRow?: number[];
  sideItems?: number[];
  centerTable?: number;
  centerChairs?: boolean;
  extraTables?: { kind: number; chairs?: boolean }[];
  corners?: number[];
  extraBeds?: number;
  art?: boolean;
}) {
  floorStyle[b.id] = opts.floor ?? 0;
  const f = b.floors;
  if (!f.length) return;
  const minX = Math.min(...f.map((p) => p[0]));
  const maxX = Math.max(...f.map((p) => p[0]));
  const minY = Math.min(...f.map((p) => p[1]));
  const maxY = Math.max(...f.map((p) => p[1]));
  const roomW = maxX - minX + 1;

  // 지붕 돌출부(1~3칸 뾰족 지붕)에 걸리지 않도록 실제 본채 넓이의 최상단 줄을 찾는다
  const byY = new Map<number, Pos[]>();
  for (const p of f) {
    const arr = byY.get(p[1]) ?? [];
    arr.push(p);
    byY.set(p[1], arr);
  }
  for (const arr of byY.values()) arr.sort((a, c) => a[0] - c[0]);

  const rowsSorted = [...byY.keys()].sort((a, c) => a - c);
  const wideY = rowsSorted.find((y) => (byY.get(y)?.length ?? 0) >= Math.max(4, Math.floor(roomW * 0.6))) ?? minY;
  const top = byY.get(wideY) ?? f.filter(([, y]) => y === minY).sort((a, c) => a[0] - c[0]);
  const upper = byY.get(wideY + 1) ?? [];
  const midY = Math.round((wideY + maxY) / 2);
  const midRow = byY.get(midY) ?? upper;
  const lowerY = Math.max(wideY + 1, maxY - 1);
  const lowerRow = byY.get(lowerY) ?? [];

  if (opts.rugColor) {
    const [rw, rh] = opts.rugSize ?? [5, 4];
    layRug(b, opts.rugColor, rw, rh);
  }

  // 1. 손님·환자용 추가 침대 (여관·의원·대가족)
  if (opts.extraBeds) {
    const bedSpots = top.filter((p) => !furn[I(...p)]);
    for (let k = 0; k < opts.extraBeds; k++) {
      const idx = Math.min(bedSpots.length - 1, k * 2);
      if (idx >= 0 && bedSpots[idx]) putFurn(b, bedSpots[idx], F_COT);
    }
  }

  // 2. 본채 북쪽 벽 라인에 가구를 고르게 배치 (넓은 방이면 2칸 간격)
  if (opts.topRow?.length) {
    const freeTop = top.filter((p) => !furn[I(...p)]);
    const stride = Math.max(2, Math.floor(freeTop.length / Math.max(1, opts.topRow.length)));
    opts.topRow.forEach((kind, idx) => {
      const spot = freeTop[idx * stride] ?? freeTop.find((p) => !furn[I(...p)]);
      if (spot) putFurn(b, spot, kind);
    });
  }

  // 3. 실제 넓은 방 모서리 4곳에 화분·상자·자루 배치
  if (opts.corners?.length) {
    const botLeft = lowerRow.find(([x]) => x < b.door[0] - 1) ?? f.find(([x, y]) => y === maxY && x < b.door[0] - 1);
    const botRight = [...lowerRow].reverse().find(([x]) => x > b.door[0] + 1) ?? f.find(([x, y]) => y === maxY && x > b.door[0] + 1);
    const cands: (Pos | undefined)[] = [top[0], top[top.length - 1], botLeft, botRight];
    opts.corners.forEach((kind, i) => {
      const p = cands[i];
      if (!putFurn(b, p, kind) && p) {
        const alt = f.find(([ax, ay]) => Math.abs(ax - p[0]) + Math.abs(ay - p[1]) === 1 && !furn[I(ax, ay)]);
        putFurn(b, alt, kind);
      }
    });
  }

  // 4. 좌우 벽가 생활 가구·작업대·소파 배치
  if (opts.sideItems?.length) {
    const lefts = f.filter(([x, y]) => y > wideY && y < maxY && tile[I(x - 1, y)] === WALL && !furn[I(x, y)]);
    const rights = f.filter(([x, y]) => y > wideY && y < maxY && tile[I(x + 1, y)] === WALL && !furn[I(x, y)]);
    const sides: Pos[] = [];
    for (let k = 0; k < Math.max(lefts.length, rights.length); k += 2) {
      if (lefts[k]) sides.push(lefts[k]);
      if (rights[k]) sides.push(rights[k]);
    }
    opts.sideItems.forEach((kind, i) => {
      const spot = sides[i] ?? lefts.find((p) => !furn[I(...p)]) ?? rights.find((p) => !furn[I(...p)]);
      putFurn(b, spot, kind);
    });
  }

  // 5. 중앙 식탁 + 의자 (양옆·필요시 위아래)
  const placeTableSet = (spot: Pos | undefined, kind: number, withChairs = false) => {
    if (!spot || !putFurn(b, spot, kind)) return false;
    if (withChairs) {
      putFurn(b, [spot[0] - 1, spot[1]], F_CHAIR);
      putFurn(b, [spot[0] + 1, spot[1]], F_CHAIR);
    }
    return true;
  };
  if (opts.centerTable && midRow.length >= 3) {
    const mid = midRow[Math.floor(midRow.length / 2)];
    if (!placeTableSet(mid, opts.centerTable, opts.centerChairs)) {
      placeTableSet(upper[Math.floor(upper.length / 2)], opts.centerTable, opts.centerChairs);
    }
  }
  if (opts.extraTables?.length) {
    const midIdx = Math.floor(midRow.length / 2);
    const extraSpots: (Pos | undefined)[] = [
      midRow[Math.max(1, midIdx - 4)],
      midRow[Math.min(midRow.length - 2, midIdx + 4)],
      lowerRow[Math.max(1, Math.floor(lowerRow.length / 2) - 4)],
      lowerRow[Math.min(lowerRow.length - 2, Math.floor(lowerRow.length / 2) + 4)],
    ];
    opts.extraTables.forEach((t, i) => placeTableSet(extraSpots[i], t.kind, t.chairs));
  }

  decorateNorthWall(b, opts.art ?? true);
}

// ── 1. 주거용 16가구 집: 사는 사람들의 직업·형편에 맞춰 생활감 있게 꾸민다 ──
/** 새로 짠 방(roomPlan.ts)과 그 방의 자리: 2층 살림방이 있으면 그 방 */
function newRoomOf(b: Building) {
  // 여관 2층에 사는 빵집 일가: 침대·자루·궤짝을 살림방 자료에서 읽는다
  if (b.quarters && innH.upper) { const f = NEW_ROOMS['중앙 여관 2층'].family!; return { r: innH.upper, plan: { beds: f.beds, sack: f.sack, chest: f.chest } }; }
  const plan = NEW_ROOMS[b.upper ? `${b.name} 2층` : b.name], r = b.upper ?? b.warp;
  return plan && r ? { r, plan } : undefined;
}
const THEME_HOMES = new Set(['마을 회관', '정거장 숙소', '의수상점']);
/** 워프 실내 방(Premade_Interior)은 에셋 원화 자체가 가구를 포함하므로, 침대·책상 논리 좌표만 빈 바닥에서 잡는다 */
const pickBedSpots = (b: Building, count = 2): Pos[] => {
  const fresh = newRoomOf(b);
  if (fresh) {
    const spots = (fresh.plan.beds ?? []).map(([x, y]): Pos => [fresh.r.x + x, fresh.r.y + y]);
    return spots.length === 1 ? [spots[0], [spots[0][0] + 1, spots[0][1]]] : spots; // 침대가 하나뿐인 주인공 집은 두 칸 침대에 둘이 나란히 눕는다
  }
  // 2층 살림방(가게)·지하가 있으면 그 방 바닥에서 고른다
  const c = b.upper ?? b.cellar; // 2층 살림방(가게·대장간)이 먼저, 지하만 있으면 지하
  const inC = ([x, y]: Pos) => !!c && x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h;
  const f = b.floors.filter((p) => !c || inC(p)).sort((a, d) => a[1] - d[1] || a[0] - d[0]);
  const exitY = c ? c.exit[1] : b.warp ? b.warp.exit[1] : b.door[1];
  const away = f.filter(([, y]) => y < exitY - 2);
  const pool = away.length >= count ? away : f;
  return pool.slice(0, count);
};
// 잡화점 식구 셋(houses 밖)은 잡화점 2층 살림방에서 잔다
if (generalStore.upper) generalStore.beds = pickBedSpots(generalStore, 3);
houses.forEach((h, k) => {
  h.blanket = BLANKETS[k % BLANKETS.length];
  if (h.warp) {
    h.beds = pickBedSpots(h, 2);
    return;
  }
  if (THEME_HOMES.has(h.name)) return;
  const f = h.floors.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  h.beds = [f[0], f[1]];
  furn[I(...f[0])] = F_BED;
  furn[I(...f[1])] = F_BED;

  if (h === familyHouse) {
    // 철의 기사 집: 6인 좌석·침상 + 주방 화덕·조리대·책장·무기 거치대
    floorStyle[h.id] = 1;
    for (const dy of [-7, -4, -1]) {
      for (const dx of [-4, 1]) furn[I(...offset(familyHouse.door, dx, dy))] = F_COT;
    }
    for (const [x, y, item] of [
      [-2, -8, F_FEAST_TABLE], [0, -8, F_KITCHEN_STOVE], [2, -8, F_KITCHEN_PREP], [3, -8, F_FIREPLACE],
      [-2, -5, F_ROUND_TABLE], [3, -5, F_BOOKSHELF],
      [-2, -2, F_DESK], [3, -2, F_RACK],
    ] as const) {
      furn[I(...offset(familyHouse.door, x, y))] = item;
    }
    layRug(h, 4, 7, 6);
    putFurn(h, offset(familyHouse.door, -4, -8), F_PLANT);
    putFurn(h, offset(familyHouse.door, 4, -8), F_PLANT);
    putFurn(h, offset(familyHouse.door, -3, -5), F_CHAIR);
    putFurn(h, offset(familyHouse.door, 0, -5), F_CHAIR);
    decorateNorthWall(h, true);
    return;
  }

  const hh = householdOf(h);
  const jobs = new Set((hh?.adults ?? []).map((a) => a.job));
  const poor = hh?.tier === '하';
  const rich = hh?.tier === '상' || hh?.tier === '최상' || hh?.tier === '중상';

  // 집주인 직업별 대표 작업 코너 1~2개 선정
  const craftCorner: number = jobs.has('의원')
    ? F_ALCHEMY
    : jobs.has('재봉사')
      ? F_SPINNING
      : jobs.has('목수 겸 수레공')
        ? F_CARPENTER
        : jobs.has('대장장이')
          ? F_ANVIL
          : jobs.has('헌터') || jobs.has('경비병') || jobs.has('숲 사냥꾼')
            ? F_ARMOR_STAND
            : jobs.has('상인') || jobs.has('보온석 관리인')
              ? F_DESK
              : F_SACK;

  const sideStock: number = jobs.has('여관 주인') || jobs.has('조리사') || jobs.has('제빵사')
    ? F_BARREL
    : jobs.has('의원')
      ? F_FLOWERBOX
      : jobs.has('농부') || jobs.has('방앗간 주인') || jobs.has('흙꾼')
        ? F_SACK
        : F_BOOKSHELF;

  const topRow = poor
    ? [F_STOVE, F_KITCHEN_PREP, F_SACK]
    : rich
      ? [F_KITCHEN_STOVE, F_KITCHEN_PREP, F_FIREPLACE, F_WARDROBE, F_BOOKSHELF]
      : [F_KITCHEN_STOVE, F_KITCHEN_PREP, F_WARDROBE, F_SHELF];

  furnishRoom(h, {
    floor: h.floors.length >= 64 ? 1 : 0,
    rugColor: poor ? 0 : (k % 5) + 1,
    rugSize: h.floors.length >= 64 ? [7, 5] : [5, 3],
    extraBeds: (hh?.adults.length ?? 0) >= 3 && h.floors.length >= 45 ? 1 : 0,
    topRow,
    centerTable: poor ? F_TABLE : rich ? F_FEAST_TABLE : F_ROUND_TABLE,
    centerChairs: true,
    extraTables: h.floors.length >= 64 ? [{ kind: F_ROUND_TABLE, chairs: true }] : undefined,
    sideItems: poor ? [F_SACK, F_CHEST, F_TABLE] : [F_SOFA, craftCorner, sideStock, F_CHEST, F_WARDROBE],
    corners: poor ? [F_SACK, F_CHEST, F_SACK] : [F_PLANT, F_PLANT, F_CHEST, sideStock],
  });
});

// ── 2. 버려진 움막 (남문 밖. 아무도 살지 않아 떠도는 것들이 드나든다): 거적 둘 + 소박한 낡은 가구 ──
hideout.blanket = [90, 80, 60];
if (hideout.warp) {
  hideout.beds = pickBedSpots(hideout, 2);
} else {
  hideout.beds = [offset(hideout.door, 0, -2)];
  furn[I(...offset(hideout.door, 0, -2))] = F_COT;
  furnishRoom(hideout, {
    floor: 0,
    topRow: [F_STOVE, F_CHEST, F_SACK],
    centerTable: F_TABLE,
    centerChairs: true,
    sideItems: [F_SACK, F_BARREL],
    corners: [F_SACK, F_CHEST, F_SACK],
    art: false,
  });
}

// 부모님 집 (6장부터 주인공 부모가 사는 성 안 작은 집): 원화 가구 위에 침대 둘
if (parentsH !== hideout) {
  parentsH.blanket = [150, 110, 80];
  parentsH.beds = pickBedSpots(parentsH, 2);
}

// ── 3. 기둥의 집 ──
pillarH.blanket = [70, 140, 80];
if (pillarH.warp) {
  pillarH.beds = pickBedSpots(pillarH, 2);
} else {
  pillarH.beds = [offset(pillarH.door, -4, -6), offset(pillarH.door, -3, -6)];
  for (const [x, y] of pillarH.beds) furn[I(x, y)] = F_BIGBED;
  furnishRoom(pillarH, {
    floor: 2,
    rugColor: 4,
    rugSize: [7, 5],
    topRow: [F_FIREPLACE, F_KITCHEN_STOVE, F_BOOKSHELF, F_WARDROBE],
    centerTable: F_FEAST_TABLE,
    centerChairs: true,
    extraTables: [{ kind: F_ROUND_TABLE, chairs: true }],
    sideItems: [F_SOFA, F_BOOKSHELF, F_ALCHEMY, F_SHELF],
    corners: [F_PLANT, F_PLANT, F_CHEST, F_FLOWERBOX],
  });
}

// ── 4. 무상 학교 (ch3 책상 6개 + 교탁 유지 + 도서·난방 강당 가구) ──
school.desks = [];
const classroom = NEW_ROOMS[school.name];
if (school.warp && classroom?.desks) {
  const { x: x0, y: y0 } = school.warp;
  school.desks = classroom.desks.map(([x, y]): Pos => [x0 + x, y0 + y]);
} else if (school.warp) {
  const f = school.floors.slice().sort((a, c) => a[1] - c[1] || a[0] - c[0]);
  const mid = f.filter(([, y]) => y <= school.warp!.exit[1] - 2);
  const pool = mid.length >= 6 ? mid : f;
  const step = Math.max(1, Math.floor(pool.length / 6));
  for (let k = 0; k < 6 && k * step < pool.length; k++) school.desks.push(pool[k * step]!);
} else {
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
    rugSize: [9, 6],
    topRow: [F_BOOKSHELF, F_FIREPLACE, F_BOOKSHELF, F_FIREPLACE, F_BOOKSHELF, F_SHELF],
    sideItems: [F_BOOKSHELF, F_DESK, F_SOFA, F_BOOKSHELF, F_FLOWERBOX, F_PLANT],
    corners: [F_PLANT, F_PLANT, F_CHEST, F_PLANT],
  });
}

// ── 5. 경비 초소 ──
if (guardH.warp) {
  guardH.beds = pickBedSpots(guardH, 1);
} else {
  furn[I(...offset(guardH.door, -1, -3))] = F_ARMOR_STAND;
  furn[I(...offset(guardH.door, 1, -2))] = F_COT;
  guardH.beds = [offset(guardH.door, 1, -2)];
  furnishRoom(guardH, {
    floor: 2,
    rugColor: 5,
    topRow: [F_RACK, F_FIREPLACE, F_ARMOR_STAND, F_CHEST],
    centerTable: F_DESK,
    centerChairs: true,
    sideItems: [F_RACK, F_SHELF, F_BARREL],
    corners: [F_CHEST, F_SACK],
  });
}

// ── 6. 보온석 창고 ──
if (!depot.warp) {
  furnishRoom(depot, {
    floor: 1,
    topRow: [F_SHELF, F_CHEST, F_SACK, F_BARREL],
    sideItems: [F_SACK, F_CHEST, F_BARREL, F_SACK],
    corners: [F_CHEST, F_SACK, F_BARREL],
    art: false,
  });
}

// ── 7. 중앙 여관 (228칸 대홀) 및 나머지 모든 마을 건물 맞춤 인테리어 ──
const decorated = new Set<Building>([pillarH, school, guardH, depot, hideout, ...houses.filter((h) => !THEME_HOMES.has(h.name))]);
for (const b of B) {
  if (decorated.has(b) || b.warp) continue;
  const n = b.name;
  if (n === '중앙 여관') {
    // 마을 중심부 큰 2층 여관(19×12):
    // 북쪽 주점 카운터+부뚜막+조리대+벽난로 / 중앙 대규모 연회·음주 홀(탁자 5+의자+소파) / 동서 가장자리 4인 객실·술통 저장고
    floorStyle[b.id] = 1;
    const minX = Math.min(...b.floors.map((p) => p[0]));
    const maxX = Math.max(...b.floors.map((p) => p[0]));
    const minY = Math.min(...b.floors.map((p) => p[1]));
    const maxY = Math.max(...b.floors.map((p) => p[1]));

    // 홀 중앙 붉은 연회 양탄자
    for (let y = minY + 3; y <= maxY - 2; y++) {
      for (let x = minX + 3; x <= maxX - 3; x++) {
        const i = I(x, y);
        if (tile[i] === FLOOR && bidA[i] === b.id) rug[i] = 4;
      }
    }
    // 상단 좌우 객실 초록 양탄자
    for (let y = minY + 1; y <= minY + 3; y++) {
      for (const x of [minX + 1, minX + 2, maxX - 2, maxX - 1]) {
        const i = I(x, y);
        if (tile[i] === FLOOR && bidA[i] === b.id) rug[i] = 2;
      }
    }

    // 1) 북쪽 벽: 주점 바와 주방·대형 벽난로
    const topBar: [number, number][] = [
      [minX, F_BARREL],
      [minX + 2, F_SHELF],
      [minX + 4, F_KITCHEN_STOVE],
      [minX + 6, F_KITCHEN_PREP],
      [b.door[0] - 2, F_BAR_COUNTER],
      [b.door[0], F_FIREPLACE],
      [b.door[0] + 2, F_BAR_COUNTER],
      [maxX - 5, F_BARREL],
      [maxX - 3, F_SHELF],
      [maxX - 1, F_FIREPLACE],
    ];
    for (const [x, kind] of topBar) putFurn(b, [x, minY], kind);

    // 주점 바 앞쪽 2줄 Bar 스툴 + 술통
    putFurn(b, [b.door[0] - 2, minY + 1], F_CHAIR);
    putFurn(b, [b.door[0] + 2, minY + 1], F_CHAIR);
    putFurn(b, [minX + 5, minY + 1], F_BARREL);
    putFurn(b, [maxX - 4, minY + 1], F_BARREL);

    // 2) 좌우 객실 침대 4자리 & 옷장·상자
    for (const [bx, by] of [
      [minX, minY + 2], [minX + 2, minY + 2],
      [maxX, minY + 2], [maxX - 2, minY + 2],
    ]) putFurn(b, [bx, by], F_COT);
    putFurn(b, [minX, minY + 4], F_WARDROBE);
    putFurn(b, [maxX, minY + 4], F_WARDROBE);
    putFurn(b, [minX, minY + 6], F_CHEST);
    putFurn(b, [maxX, minY + 6], F_CHEST);

    // 3) 홀 좌·중·우 여관 식탁 5세트 + 의자 + 화로 앞 가죽 소파 2개
    const tables: [number, number, number][] = [
      [minX + 4, minY + 4, F_ROUND_TABLE],
      [b.door[0], minY + 4, F_FEAST_TABLE],
      [maxX - 4, minY + 4, F_ROUND_TABLE],
      [minX + 5, minY + 7, F_FEAST_TABLE],
      [maxX - 5, minY + 7, F_FEAST_TABLE],
    ];
    for (const [tx, ty, kind] of tables) {
      if (putFurn(b, [tx, ty], kind)) {
        putFurn(b, [tx - 1, ty], F_CHAIR);
        putFurn(b, [tx + 1, ty], F_CHAIR);
      }
    }
    putFurn(b, [b.door[0], minY + 7], F_SOFA);
    putFurn(b, [minX + 2, maxY - 2], F_SOFA);

    // 4) 입구 양옆·구석 화분 & 저장 술통·식재료 자루
    putFurn(b, [b.door[0] - 3, maxY], F_PLANT);
    putFurn(b, [b.door[0] + 3, maxY], F_PLANT);
    putFurn(b, [minX + 1, maxY], F_BARREL);
    putFurn(b, [maxX - 1, maxY], F_BARREL);
    putFurn(b, [minX, maxY], F_SACK);
    putFurn(b, [maxX, maxY], F_CHEST);
    decorateNorthWall(b, true);
  } else if (n === '낚시꾼의 집' || n.includes('여관') || n.includes('숙소')) {
    furnishRoom(b, {
      floor: 1,
      rugColor: n === '낚시꾼의 집' ? 3 : 4,
      rugSize: [6, 4],
      extraBeds: n === '낚시꾼의 집' ? 2 : 2,
      topRow: n === '낚시꾼의 집' ? [F_KITCHEN_STOVE, F_WORKBENCH, F_BAR_COUNTER, F_SHELF] : [F_FIREPLACE, F_KITCHEN_STOVE, F_BAR_COUNTER, F_SHELF],
      centerTable: F_ROUND_TABLE,
      centerChairs: true,
      extraTables: n === '낚시꾼의 집' ? [] : [{ kind: F_ROUND_TABLE, chairs: true }],
      sideItems: n === '낚시꾼의 집' ? [F_BARREL, F_BARREL, F_CHEST, F_WARDROBE] : [F_SOFA, F_BARREL, F_BOOKSHELF, F_WARDROBE],
      corners: [F_PLANT, F_PLANT, F_BARREL, F_CHEST],
    });
  } else if (n.includes('식당') || n.includes('찻집') || n.includes('빵집')) {
    furnishRoom(b, {
      floor: 0,
      rugColor: 1,
      rugSize: [7, 4],
      topRow: [F_KITCHEN_STOVE, F_KITCHEN_PREP, F_FIREPLACE, F_SHELF, F_SACK],
      centerTable: F_FEAST_TABLE,
      centerChairs: true,
      extraTables: [{ kind: F_ROUND_TABLE, chairs: true }, { kind: F_ROUND_TABLE, chairs: true }],
      sideItems: [F_BARREL, F_SACK, F_FEAST_TABLE, F_PLANT],
      corners: [F_SACK, F_PLANT, F_BARREL, F_CHEST],
    });
  } else if (n === '대장간') {
    furnishRoom(b, {
      floor: 2,
      topRow: [F_FORGE, F_QUENCH_TUB, F_ARMOR_STAND, F_SHELF],
      centerTable: F_ANVIL,
      sideItems: [F_RACK, F_WORKBENCH, F_CHEST, F_ARMOR_STAND],
      corners: [F_CHEST, F_BARREL, F_SACK, F_CHEST],
      art: false,
    });
  } else if (n === '직물점') {
    furnishRoom(b, {
      floor: 1,
      rugColor: 4,
      rugSize: [5, 3],
      topRow: [F_LOOM, F_SHELF, F_WARDROBE],
      centerTable: F_ROUND_TABLE,
      centerChairs: true,
      sideItems: [F_SPINNING, F_SACK, F_CHEST],
      corners: [F_PLANT, F_FLOWERBOX, F_SACK, F_CHEST],
    });
  } else if (n === '의수상점') {
    // 좁은 가게라 범용 배치기(furnishRoom) 대신 직접 놓는다.
    // 가운데 톱니·도면 작업대, 윗벽 양 끝에 증기 기관, 그리고 벽에 붙은 칸마다 갑옷 받침을 빽빽이 세운다.
    // putFurn이 문에서 모든 빈 바닥으로 가는 길을 막는 자리는 알아서 건너뛴다. 주인 침상은 아래 '침대 좌표 보장'이 빈 칸에 깐다
    floorStyle[b.id] = 2;
    const f = b.floors;
    const mx = f.reduce((a, p) => a + p[0], 0) / f.length;
    const my = f.reduce((a, p) => a + p[1], 0) / f.length;
    const byDist = f.slice().sort((p, q) => Math.hypot(p[0] - mx, p[1] - my) - Math.hypot(q[0] - mx, q[1] - my));
    byDist.some((p) => putFurn(b, p, F_GEAR_BENCH));
    const ys = [...new Set(f.map((p) => p[1]))].sort((a, c) => a - c);
    const topY = ys.find((y) => f.filter((p) => p[1] === y).length >= 4) ?? ys[0];
    const top = f.filter((p) => p[1] === topY).sort((p, q) => p[0] - q[0]);
    putFurn(b, top[0], F_ENGINE);
    putFurn(b, top[top.length - 1], F_ENGINE);
    const isWall = (x: number, y: number) => bidA[I(x, y)] !== b.id || tile[I(x, y)] !== FLOOR;
    const edge = f
      .filter(([x, y]) => D4_LOCAL.some(([dx, dy]) => isWall(x + dx, y + dy)))
      .sort((p, q) => p[1] - q[1] || p[0] - q[0]);
    edge.forEach((p, k) => putFurn(b, p, k === 3 ? F_ARMOR_STAND : F_ARMOR_SUIT));
  } else if (n.includes('공방')) {
    furnishRoom(b, {
      floor: 2,
      topRow: [F_CARPENTER, F_FORGE, F_RACK, F_SHELF],
      centerTable: F_WORKBENCH,
      sideItems: [F_WORKBENCH, F_CHEST, F_BARREL, F_ARMOR_STAND],
      corners: [F_CHEST, F_SACK, F_BARREL, F_CHEST],
      art: false,
    });
  } else if (n.includes('도서관') || n.includes('교실') || n.includes('회관')) {
    furnishRoom(b, {
      floor: 2,
      rugColor: 3,
      rugSize: [9, 6],
      topRow: [F_BOOKSHELF, F_FIREPLACE, F_BOOKSHELF, F_WARDROBE, F_BOOKSHELF],
      centerTable: F_FEAST_TABLE,
      centerChairs: true,
      extraTables: [{ kind: F_ROUND_TABLE, chairs: true }, { kind: F_DESK, chairs: true }],
      sideItems: [F_BOOKSHELF, F_DESK, F_SOFA, F_BOOKSHELF, F_SOFA, F_PLANT],
      corners: [F_PLANT, F_PLANT, F_PLANT, F_PLANT],
    });
  } else if (n.includes('목욕탕')) {
    furnishRoom(b, {
      floor: 2,
      rugColor: 3,
      rugSize: [7, 5],
      topRow: [F_TUB, F_FIREPLACE, F_TUB, F_SHELF],
      centerTable: F_ROUND_TABLE,
      sideItems: [F_TUB, F_PLANT, F_TUB, F_PLANT],
      corners: [F_PLANT, F_PLANT, F_FLOWERBOX, F_FLOWERBOX],
    });
  } else if (n.includes('의원')) {
    furnishRoom(b, {
      floor: 2,
      rugColor: 2,
      rugSize: [6, 5],
      extraBeds: 3,
      topRow: [F_ALCHEMY, F_BOOKSHELF, F_SHELF],
      centerTable: F_TABLE,
      centerChairs: true,
      sideItems: [F_FLOWERBOX, F_CHEST, F_PLANT, F_SHELF],
      corners: [F_PLANT, F_PLANT, F_FLOWERBOX, F_CHEST],
    });
  } else if (n.includes('꽃집') || n.includes('온실')) {
    furnishRoom(b, {
      floor: 0,
      rugColor: 2,
      rugSize: [5, 4],
      topRow: [F_FLOWERBOX, F_ALCHEMY, F_FLOWERBOX, F_SHELF],
      centerTable: F_ROUND_TABLE,
      centerChairs: true,
      sideItems: [F_PLANT, F_PLANT, F_FLOWERBOX, F_PLANT],
      corners: [F_PLANT, F_PLANT, F_FLOWERBOX, F_FLOWERBOX],
    });
  } else if (n === '잡화점') {
    // 벽마다 물건 선반·술통·자루. 계산대 탁자는 문과 계산대 칸(shopCounter) 사이에 놓는다
    furnishRoom(b, {
      floor: 1,
      rugColor: 1,
      topRow: [F_SHELF, F_SHELF, F_BARREL, F_SHELF],
      sideItems: [F_SACK, F_CHEST, F_SHELF, F_BARREL],
      corners: [F_CHEST, F_SACK, F_PLANT, F_BARREL],
    });
    putFurn(b, offset(shopCounter, 0, 1), F_TABLE, true);
  } else if (n.includes('방앗간') || n.includes('저장고') || n.includes('창고')) {
    furnishRoom(b, {
      floor: 1,
      topRow: [F_SACK, F_CHEST, F_SACK, F_BARREL],
      centerTable: F_TABLE,
      sideItems: [F_SACK, F_CHEST, F_SACK, F_BARREL],
      corners: [F_SACK, F_SACK, F_CHEST, F_BARREL],
      art: false,
    });
  } else {
    furnishRoom(b, {
      floor: 1,
      rugColor: 1,
      rugSize: [5, 4],
      topRow: [F_SHELF, F_KITCHEN_STOVE, F_WARDROBE, F_BARREL],
      centerTable: F_ROUND_TABLE,
      centerChairs: true,
      sideItems: [F_WORKBENCH, F_CHEST, F_PLANT, F_SACK],
      corners: [F_PLANT, F_SACK, F_PLANT, F_CHEST],
    });
  }
}

// 마법사 저택은 바깥 그림(Wizards Academy)과 같은 팩의 붉은 마루를 깐다 (워프 방이면 원화 그대로 사용)
if (wizardH && !wizardH.warp) {
  floorStyle[wizardH.id] = 3;
  // 넓은 방이 비지 않게 벽을 따라 책장을 잇고, 방 안쪽에 물약 솥과 약초 화분 무리를 둔다.
  // 그림은 render/sprites.ts WIZ_R가 Wizards Academy 소품으로 바꾼다. putFurn이 길 막힘을 막는다.
  const w = wizardH;
  const isFloor = (x: number, y: number) => bidA[I(x, y)] === w.id && tile[I(x, y)] === FLOOR;
  const byRow = w.floors.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  let n = 0;
  for (const [x, y] of byRow) {
    // 북쪽 벽에 붙은 칸: 책장 둘 뒤에 한 칸 비우기
    if (!isFloor(x, y - 1) && n++ % 3 !== 2) putFurn(w, [x, y], n % 2 ? F_SHELF : F_BOOKSHELF);
  }
  for (const [x, y] of byRow) {
    // 서쪽·동쪽 벽에 붙은 칸: 네 칸마다 책장 하나
    if ((!isFloor(x - 1, y) || !isFloor(x + 1, y)) && y % 4 === 0) putFurn(w, [x, y], F_BOOKSHELF);
  }
  const xs = w.floors.map(([x]) => x);
  const ys = w.floors.map(([, y]) => y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // 방을 3×3 구역으로 나눠 구역마다 솥 하나와 화분 둘 (가운데 줄은 문에서 들어오는 길이라 비운다)
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      if (gx === 1) continue;
      const cx = Math.round(x0 + ((x1 - x0) * (gx * 2 + 1)) / 6);
      const cy = Math.round(y0 + ((y1 - y0) * (gy * 2 + 1)) / 6);
      putFurn(w, [cx, cy], F_ALCHEMY);
      putFurn(w, [cx + 1, cy], F_PLANT);
      putFurn(w, [cx - 1, cy + 1], F_PLANT);
    }
  }
}

// 손님방 침대 (units/schedule.ts guestBeds)
for (const b of [lodgeH, innH]) if (b?.warp) b.beds = pickBedSpots(b);
// 여관·회관·숙소 등 테마 건물이 주거지로 쓰일 때도 잠잘 침대 좌표를 보장한다
for (const h of houses) {
  if (h.beds?.length) continue;
  if (h.warp) {
    h.beds = pickBedSpots(h, 2);
    continue;
  }
  const f = h.floors.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const cots = f.filter((p) => furn[I(...p)] === F_COT || furn[I(...p)] === F_BED);
  if (cots.length >= 2) h.beds = [cots[0], cots[1]];
  else {
    const free = f.filter((p) => !furn[I(...p)]);
    const picked = (free.length >= 2 ? free : f).slice(0, 2);
    h.beds = picked;
    for (const p of picked) if (!furn[I(...p)]) furn[I(...p)] = F_COT;
  }
}

// 집마다 곳간(곡식 자루)과 금고(궤짝)를 하나씩 놓는다 (village/storage.ts houseSpots가 이 가구 칸을 찾는다).
// 살림방 그림(scripts/build-walled-town.mjs homeTemplate)에는 자루·궤짝이 없어서, 예전엔 방 첫 바닥 칸이
// 보이지 않는 곳간·금고였다. 그림 속 가구 칸은 이미 막혀 있으므로 빈 바닥에만 놓고, 출구 둘레·침대 자리는 비운다.
// 사는 방(가게 일가는 2층 살림방)에서 출구에서 먼 칸부터 고르고, 벽에 붙은 칸을 먼저 쓴다
function placeStorage(h: Building) {
  const room = homeRoom(h);
  const inRoom = ([x, y]: Pos) => !room || (x >= room.x && x < room.x + room.w && y >= room.y && y < room.y + room.h);
  const has = (kinds: number[]) => h.floors.some((p) => inRoom(p) && kinds.includes(furn[I(...p)]));
  const exit = room?.exit ?? h.door;
  const beds = new Set((h.beds ?? []).flatMap(([x, y]) => [I(x, y), I(x + 1, y)])); // 침대는 두 칸 너비다
  const wallSide = ([x, y]: Pos) => D4_LOCAL.filter(([dx, dy]) => tile[I(x + dx, y + dy)] !== FLOOR || bidA[I(x + dx, y + dy)] !== h.id).length;
  const far = (p: Pos) => Math.max(Math.abs(p[0] - exit[0]), Math.abs(p[1] - exit[1]));
  const spots = h.floors
    .filter((p) => inRoom(p) && !beds.has(I(...p)) && far(p) >= 2)
    .sort((a, c) => far(c) - far(a) || wallSide(c) - wallSide(a) || a[1] - c[1] || a[0] - c[0]);
  // 곳간은 가장 먼 구석, 금고는 곳간과 붙지 않은 다음 칸 (둘이 한 덩어리로 길을 막지 않게)
  let sack: Pos | undefined;
  const put = (p: Pos, kind: number) => putFurn(h, p, kind, true, h.quarters ? { ...h.quarters, stairs: h.quarters.exit } : h.upper);
  const fresh = newRoomOf(h);
  if (fresh?.plan.sack && fresh.plan.chest) {
    const { r, plan: { sack, chest } } = fresh;
    for (const [[x, y], kind] of [[sack, F_SACK], [chest, F_CHEST]] as const) if (!put([r.x + x, r.y + y], kind)) throw new Error(`${h.name} 곳간·금고 자리 (${x}, ${y})가 막혀 있거나 길을 막는다`);
    return;
  }
  if (!has([F_SACK, F_BARREL])) sack = spots.find((p) => put(p, F_SACK));
  if (!has([F_CHEST, F_WARDROBE])) {
    const apart = spots.filter((p) => !sack || Math.max(Math.abs(p[0] - sack[0]), Math.abs(p[1] - sack[1])) >= 2);
    if (!apart.some((p) => put(p, F_CHEST))) spots.some((p) => put(p, F_CHEST));
  }
}
for (const h of houses) placeStorage(h);

// 문 칸과 문 바로 앞 실내 통로(1칸)에는 가구·양탄자가 남지 않게 보장
for (const b of B) {
  const di = I(...b.door);
  furn[di] = 0;
  rug[di] = 0;
  const entry = I(b.door[0], b.door[1] - 1);
  if (tile[entry] === FLOOR) furn[entry] = 0;
}

/** 남쪽 새터에 새로 지어진 집 내부에 침대·화덕·상자·가구를 놓는다 */
export function furnishNewHouse(b: Building) {
  floorStyle[b.id] = 0;
  b.blanket = BLANKETS[b.id % BLANKETS.length];
  const sorted = b.floors.slice().sort((a, c) => a[1] - c[1] || a[0] - c[0]);
  b.beds = [sorted[0], sorted[1]];
  furn[I(...sorted[0])] = F_BED;
  furn[I(...sorted[1])] = F_BED;
  const xs = sorted.map(([x]) => x);
  const ys = sorted.map(([, y]) => y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  putFurn(b, [maxX, minY], F_KITCHEN_STOVE);
  putFurn(b, [maxX - 1, minY], F_SHELF);
  putFurn(b, [minX, maxY], F_CHEST);
  putFurn(b, [maxX, maxY], F_SACK);
  putFurn(b, [b.door[0], minY + 1], F_ROUND_TABLE);
  putFurn(b, [b.door[0] - 1, minY + 1], F_CHAIR);
  decorateNorthWall(b, true);
  const di = I(...b.door);
  furn[di] = 0;
  rug[di] = 0;
  const entry = I(b.door[0], b.door[1] - 1);
  if (tile[entry] === FLOOR) furn[entry] = 0;
}

/** 남쪽 새터 동적 집의 가구·장식을 지운다 */
export function resetDynamicFurniture() {
  floorStyle.length = B.length;
  for (const lot of SOUTH_BUILD_LOTS) {
    for (let dy = 0; dy < lot.h; dy++) {
      for (let dx = 0; dx < lot.w; dx++) {
        const i = I(lot.x + dx, lot.y + dy);
        furn[i] = 0;
        rug[i] = 0;
        wallDecor[i] = 0;
      }
    }
  }
}

/** 가구를 눌렀을 때 설명 */
export const FURN_D: Record<number, string> = {
  1: '침대. 이 집 식구가 잠드는 자리.',
  2: '보온석 화로. 겨울밤마다 돌을 넣어 추위를 버틴다.',
  3: '식탁.',
  4: '학생 책상. 손끝 감각을 익히는 아이들이 앉는다.',
  5: '현자의 큰 침대.',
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
  24: '여관 주점 카운터. 술잔과 따뜻한 음식 그릇이 놓인다.',
  25: '여관 술통과 식재료 상자.',
  26: '따뜻한 스튜와 빵을 굽는 부뚜막 화덕.',
  27: '그릇과 식재료가 가지런히 놓인 조리대.',
  28: '실과 천을 짜는 커다란 베틀.',
  29: '양털과 실을 잣는 물레.',
  30: '대패와 끌이 놓인 목공 작업대.',
  31: '약병과 약초가 늘어서 있는 조제대.',
  32: '달군 쇠를 식히는 담금질 물통.',
  33: '방패와 장비를 걸어 둔 거치대.',
  34: '투구까지 갖춘 갑옷 한 벌이 받침에 서 있다. 소매 끝에 쇠 손이 달려 있다.',
  35: '톱니와 도면이 펼쳐진 작업대. 쇠 손가락 마디가 굴러다닌다.',
  36: '증기로 피스톤을 밀고 당기는 기관. 쇠 팔 관절을 시험할 때 돌린다.',
};

// 모든 건물(기존·신축)의 문 칸과 문 바로 안쪽 1칸은 가구 충돌에서 예외로 보호한다
registerSolidFurniture((i) => {
  const fu = furn[i];
  if (!isSolidFurniture(fu)) return false;
  const b = bidA[i] >= 0 ? B[bidA[i]] : undefined;
  if (b) {
    const x = i % W;
    const y = (i / W) | 0;
    if ((x === b.door[0] && y === b.door[1]) || (x === b.door[0] && y === b.door[1] - 1)) return false;
  }
  return true;
});
