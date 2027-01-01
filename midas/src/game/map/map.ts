import { INN_BAR_SEATS, INN_SEATS, NEW_ROOMS, stairWays } from './roomPlan';
import { CREMATORY, FURNACE_MOUTH } from './cellarRooms';
import { DUNGEON_NAME, DUNGEON_PARTS, DUNGEON_WAY_UP } from './dungeonPlan';
import { PLAN_LIBRARY, PLAN_WALLS } from './townPlan';
import { TELLER_NOOK } from './townProps';
import { inSouthwest } from './southwestPlan';
import type { Building, Pos } from '../core/types';
import { BANK, DOOR, FIELD, FIELD_ROCK, FIELD_STUMP, FIELD_WEEDS, fieldDebris, FLOOR, HOME_FIELD, LAKE, WELL, RIVER, ROAD, SOIL, STALL, STONE, TREE, WALL, WILD } from './tiles';
import { POST_FIBERS, POST_FLOWERS, POST_HERBS, POST_ORES } from './southwestPosts';
import { CAVE_LINES, CAVE_ORES, CAVE_RECTS, caveRoomAt } from './caves';
import { ETERNAL_LINES, ETERNAL_RECTS, eternalAt } from './eternal';
import { W, H as FILE_H, layer, place, places, tilesets, tileSize } from './town';

export { W };
/** 지도 파일의 줄 수 + 남서 동굴 방을 놓는 줄 (map/caves.ts) + 이터널 던전을 놓는 줄 (map/eternal.ts) */
export const H = FILE_H + CAVE_LINES + ETERNAL_LINES;
export const OUTDOOR_H = Math.min(H, 240);
export const I = (x: number, y: number) => y * W + x;
export const tile = new Uint8Array(W * H);
export const vari = new Uint8Array(W * H);
export const bidA = new Int8Array(W * H).fill(-1);
/** 건물 외형 연결 컴포넌트(지붕·처마 포함) → 건물 ID (실내 진입 시 해당 건물 지붕을 숨기는 데 쓴다) */
export const structBid = new Int16Array(W * H).fill(-1);
/**
 * 워프 문 짝. 바깥 문 칸(I) → 실내 출구 칸(Pos), 실내 출구 칸(I) → 바깥 문 칸(Pos).
 * 문 칸에는 그대로 올라선다(캐릭터가 문 그림과 겹쳐 선다). 문 칸에 선 채 건물 쪽(바깥 문은 위, 실내 출구는 아래)으로 한 걸음 더 가면 짝 문 칸으로 넘어간다
 */
export const warpIn = new Map<number, Pos>();
export const warpOut = new Map<number, Pos>();
/** 옆으로 걸어 넘어가는 계단 칸과 그 방향들. 여기 없는 칸은 warpIn이면 위로, warpOut이면 아래로 걸어 넘어간다 (roomPlan.ts stairWays) */
export const stairWay = new Map<number, readonly (readonly [number, number])[]>();
export const EXIT_W = place('서쪽 교역로');
const grass = layer('초지'), water = layer('미다스 강과 강기슭'), dirt = layer('흙길'), court = layer('광장과 뜰');
const fields = layer('경작지'), structures = layer('건물과 풍차'), props = layer('울타리·우물·장터'), trunks = layer('충돌');
// '충돌' 레이어가 빠뜨린 나무도 막도록, 나무 그림의 줄기 칸(숲과 꽃밭·잊힌 평원 시트)을 직접 찾아 충돌로 친다.
// 시트 (열, 줄): 큰 나무 9~10×21~23, 중간 나무 23~24×21~23, 작은 나무 33~34×22, 가장 작은 나무 40×22.
// 마른 나무는 같은 자리에서 10줄 아래에 있다. 잊힌 평원 나무 줄기는 (20, 3)이다. 우듬지는 막지 않아 나무 뒤로 지나갈 수 있다.
const treeSheet = tilesets.find(t => t.name === '숲과 꽃밭');
const plainsPropSheet = tilesets.find(t => t.name === 'Minifantasy_ForgottenPlainsProps');
export const TRUNK_IDS = new Set<number>();
if (treeSheet) {
  const cells: [number, number][] = [
    [9, 21], [10, 21], [9, 22], [10, 22], [9, 23], [10, 23],
    [23, 21], [24, 21], [23, 22], [24, 22], [23, 23], [24, 23],
    [33, 22], [34, 22], [40, 22],
  ];
  for (const [c, r] of cells) for (const dr of [0, 10]) TRUNK_IDS.add(treeSheet.firstgid + (r + dr) * treeSheet.columns + c);
}
if (plainsPropSheet) {
  TRUNK_IDS.add(plainsPropSheet.firstgid + 3 * plainsPropSheet.columns + 20);
}
const treeLayers = ['나무와 들꽃', '숲 뒤줄', '숲 가운데줄', '숲 앞줄'].map(layer);
const trunkAt = (i: number) => trunks[i] > 0 || treeLayers.some(l => TRUNK_IDS.has(l[i] & 0x1fffffff));
/** 지도 오브젝트 사각형(칸 단위). 구역(district) 등에 쓴다 */
const rectOf = (p: Record<string, string>) => ({
  x: Math.floor(Number(p.x) / tileSize), y: Math.floor(Number(p.y) / tileSize),
  w: Math.round(Number(p.width ?? 0) / tileSize), h: Math.round(Number(p.height ?? 0) / tileSize),
});
export const district = (name: string) => {
  const p = places.find(o => o.type === 'district' && o.name === name);
  return p ? rectOf(p) : null;
};
// 호수: type 'lake' 오브젝트('호수' = 요정의 심연 호수, '해자' = 영주 성 해자)가 놓인 물 덩어리. 나머지 물은 모두 미다스 강이다.
// 호수와 해자는 같은 물로 다룬다(호수 생물·헤엄·낚시). 해자 칸은 moatCells에도 적어, 그림은 성 완성본의 해자 그대로 둔다.
const lakeCells = new Set<number>();
/** 영주 성 해자 칸 (호수 칸의 일부). 호수 바닥 타일로 다시 칠하지 않는다 (render/lakeTiles.ts) */
export const moatCells = new Set<number>();
for (const lakeObj of places.filter(p => p.type === 'lake')) {
  const lx = Math.floor(Number(lakeObj.x) / tileSize), ly = Math.floor(Number(lakeObj.y) / tileSize);
  const before = new Set(lakeCells);
  const q = water[I(lx, ly)] && !lakeCells.has(I(lx, ly)) ? [I(lx, ly)] : [];
  for (const c of q) lakeCells.add(c);
  for (let qi = 0; qi < q.length; qi++) {
    const cx = q[qi] % W, cy = (q[qi] / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = I(nx, ny);
      if (water[ni] && !lakeCells.has(ni)) { lakeCells.add(ni); q.push(ni); }
    }
  }
  if (lakeObj.name === '해자') for (const c of lakeCells) if (!before.has(c)) moatCells.add(c);
}
// 줄마다 강의 서쪽 기슭(처음 만나는 강물 칸, 야외 0..OUTDOOR_H 기준).
const shoreline = new Int32Array(H).fill(W);
for (let y = 0; y < OUTDOOR_H; y++) {
  shoreline[y] = -1;
  for (let x = 0; x < W; x++) if (water[I(x, y)] && !lakeCells.has(I(x, y))) { shoreline[y] = x; break; }
}
// 강물이 끊긴 줄(다리 밑)은 여섯 줄 안의 기슭을 잇는다. 이은 줄에서 다시 잇지 않는다: 강이 없는 마을 안까지 강가가 번진다
const banks = shoreline.slice();
for (let y = 0; y < OUTDOOR_H; y++) if (banks[y] < 0) {
  shoreline[y] = W;
  for (let d = 1; d <= 6; d++) {
    const near = [y - d, y + d].find((v) => v >= 0 && v < OUTDOOR_H && banks[v] >= 0);
    if (near !== undefined) { shoreline[y] = banks[near]; break; }
  }
}
// 서남 가을빛 구릉(분지 밖 황무지·구릉). 서쪽 교역로가 이 안으로 나 있다.
const desert = district('가을빛 구릉') ?? district('서쪽 폐허') ?? { x: 0, y: 112, w: 150, h: OUTDOOR_H - 112 };
const inDesert = (x: number, y: number) => y < OUTDOOR_H && x >= desert.x && x < desert.x + desert.w && y >= desert.y && y < desert.y + desert.h;
for (let y = 0; y < H; y++) {
  const bank = shoreline[y];
  for (let x = 0; x < W; x++) {
    const i = I(x, y);
    vari[i] = ((x * 37 + y * 11) % 7) % 6;
    if (y >= OUTDOOR_H) {
      tile[i] = WALL;
      continue;
    }
    tile[i] = water[i] ? (lakeCells.has(i) ? LAKE : RIVER) : structures[i] ? WALL : props[i] ? STALL : trunkAt(i) ? TREE
      : fields[i] ? FIELD : court[i] || dirt[i] ? ROAD : bank < W && x === bank - 1 ? BANK : inDesert(x, y) ? WILD : SOIL;
  }
}
// 생성기가 type walk 오브젝트로 적은 칸은 소품·구조물 그림이 걸쳐 있어도 지나갈 수 있다.
// 기둥·가로등·탁자처럼 서 있는 물건은 바닥에 닿는 맨 아랫줄(받침)만 막고, 그 위로 겹친 칸은 뒤로 지나간다
export const walkCells = new Set<number>();
for (const o of places) {
  if (o.type !== 'walk') continue;
  const r = rectOf(o);
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) walkCells.add(I(x, y));
}
// 지나갈 수는 있지만 건물 그림(지붕·성문 문루·덤불 기둥)에 덮인 칸. 사람은 그림 뒤에 가려진다.
// 축사·시신·흔적처럼 땅에 무엇을 놓는 일은 이 칸을 피한다
export const underArt = new Set<number>();
for (const i of walkCells) {
  if (i >= OUTDOOR_H * W) continue; // 워프 실내는 room()이 바닥을 이을 때 쓴다
  if (structures[i]) underArt.add(i);
  if (tile[i] === STALL || tile[i] === WALL) tile[i] = trunkAt(i) ? TREE : fields[i] ? FIELD : court[i] || dirt[i] ? ROAD : SOIL;
}
// 하늘섬 (player/skyIsland.ts): 다 자란 하늘줄기를 타고 오르면 닿는 빈 섬. 생성기가 적은 섬 땅(walk)만 걷고 나머지 하늘은 막는다
const skyObj = places.find((p) => p.type === 'sky');
export const SKY = skyObj ? rectOf(skyObj) : null;
export const SKY_LAND: Pos | null = places.some((p) => p.type === 'skyLand') ? place('하늘섬 도착') : null;
export const onSky = (x: number, y: number) => !!SKY && x >= SKY.x && x < SKY.x + SKY.w && y >= SKY.y && y < SKY.y + SKY.h;
if (SKY) for (let y = SKY.y; y < SKY.y + SKY.h; y++) for (let x = SKY.x; x < SKY.x + SKY.w; x++) tile[I(x, y)] = walkCells.has(I(x, y)) ? SOIL : WALL;
// 길가 팻말(Towns 소품 2×2)은 윗줄 판자만 걸치고 아랫줄 기둥만 막는다
{
  const townProps = tilesets.find((t) => t.name === 'Minifantasy_TownsProps');
  if (townProps) {
    const top = new Set([16 + 11 * 28, 17 + 11 * 28].map((t) => townProps.firstgid + t));
    for (let i = 0; i < OUTDOOR_H * W; i++) if (tile[i] === STALL && top.has(props[i] & 0x1fffffff)) tile[i] = court[i] || dirt[i] ? ROAD : SOIL;
  }
}
/** 두꺼운 성벽과 남문이 막는 네모. tmx에는 소품 층으로 적혀 있어(회관과 한 건물로 묶이지 않게) 여기서 벽으로 바꾼다 */
export const THICK_WALLS = PLAN_WALLS;
for (const [x0, y0, w, h] of THICK_WALLS) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) tile[I(x, y)] = WALL;
export const riverX = (y: number) => shoreline[y] ?? W;
// 분지: 성벽 마을과 남문 밖 밭. 그 밖(숲·구릉·강 건너)은 외곽이다.
const townArea = (() => {
  const w = district('성벽 마을');
  if (w) return { x0: w.x - 4, x1: w.x + w.w + 4, y0: w.y - 16, y1: Math.min(OUTDOOR_H, w.y + w.h + 40) };
  const a = [district('북서 구역'), district('북동 구역'), district('남문 밖 밭')].filter(Boolean) as { x: number; y: number; w: number; h: number }[];
  if (!a.length) return { x0: 84, x1: 218, y0: 50, y1: 224 };
  return { x0: Math.min(...a.map(r => r.x)) - 6, x1: Math.max(...a.map(r => r.x + r.w)) + 6, y0: Math.min(...a.map(r => r.y)) - 12, y1: OUTDOOR_H };
})();
export const inBasin = (x: number, y: number) => y < OUTDOOR_H && x >= townArea.x0 && x < townArea.x1 && y >= townArea.y0 && y < (townArea.y1 ?? OUTDOOR_H);
// 성벽 안: 성벽 마을 구역
const wallArea = (() => {
  const w = district('성벽 마을');
  if (w) return { x0: w.x, y0: w.y, x1: w.x + w.w, y1: w.y + w.h };
  const a = [district('북서 구역'), district('북동 구역'), district('중세 구역 서편'), district('중세 구역 동편')].filter(Boolean) as { x: number; y: number; w: number; h: number }[];
  if (!a.length) return { x0: 0, y0: 0, x1: 0, y1: 0 };
  return { x0: Math.min(...a.map(r => r.x)), y0: Math.min(...a.map(r => r.y)), x1: Math.max(...a.map(r => r.x + r.w)), y1: Math.max(...a.map(r => r.y + r.h)) };
})();
/** 성벽 안 칸인가 (성벽 마을 구역) */
export const inWalls = (x: number, y: number) =>
  x >= wallArea.x0 && x < wallArea.x1 && y >= wallArea.y0 && y < wallArea.y1;
/**
 * 남쪽 성벽 줄의 y. '성벽 마을' 구역은 실제 남쪽 성벽보다 몇 줄 짧게 그어져 있어서(구역 끝 y 167, 성벽 y 172),
 * 구역 끝 아래로 성벽 칸이 가로로 길게 늘어선 첫 줄을 찾는다
 */
const southWallY = (() => {
  const span = wallArea.x1 - wallArea.x0;
  for (let y = wallArea.y1; y < Math.min(OUTDOOR_H, wallArea.y1 + 12); y++) {
    let walls = 0;
    for (let x = wallArea.x0; x < wallArea.x1; x++) if (tile[I(x, y)] === WALL) walls++;
    if (walls >= span * 0.6) return y;
  }
  return wallArea.y1;
})();
/** 성벽 안 야외 칸인가 (inWalls에 남쪽 성벽 바로 안쪽 띠까지 더한 것). 싸우지 않는 주민이 성 밖으로 나가는지 가를 때 쓴다 */
export const insideTownWalls = (x: number, y: number) =>
  x >= wallArea.x0 && x < wallArea.x1 && y >= wallArea.y0 && y < southWallY;
/** 돌이 깔린 칸 ('광장과 뜰' 층). 흙길은 아니다 */
export const stoneAt = (x: number, y: number) => court[I(x, y)] > 0;
/** 성 안 포장도로(광장·돌길): 길(ROAD) 칸 가운데 '광장과 뜰' 그림이 깔린 성벽 안 칸. 성 밖 흙길은 아니다 */
export const pavedAt = (x: number, y: number) =>
  x >= wallArea.x0 && x < wallArea.x1 && y >= wallArea.y0 && y < wallArea.y1 && tile[I(x, y)] === ROAD && court[I(x, y)] > 0;
export const B: Building[] = [];
export function offset([x, y]: Pos, dx: number, dy: number): Pos { return [x + dx, y + dy]; }

// 건물과 풍차 레이어에서 건물 외형 연결 컴포넌트를 추출한다
const structComp = new Int16Array(W * H).fill(-1);
const structCells: Set<number>[] = [];
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const start = I(x, y);
    if (!structures[start] || structComp[start] >= 0) continue;
    const id = structCells.length;
    const set = new Set<number>([start]);
    const q = [start];
    structComp[start] = id;
    for (let qi = 0; qi < q.length; qi++) {
      const c = q[qi], cx = c % W, cy = (c / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = I(nx, ny);
        if (structures[ni] && structComp[ni] < 0) {
          structComp[ni] = id;
          set.add(ni);
          q.push(ni);
        }
      }
    }
    structCells.push(set);
  }
}

// 실제 건물 외형에 맞춰 실내를 만들거나(워프 실내 우선), 문 그림 칸을 DOOR로 연다.
const warpByName = new Map(places.filter((p) => p.type === 'warp').map((p) => [p.name, rectOf(p)]));
const warpExitByName = new Map(places.filter((p) => p.type === 'warpExit').map((p) => [p.name, [Math.floor(Number(p.x) / tileSize), Math.floor(Number(p.y) / tileSize)] as Pos]));

/** 워프 방 사각형 안에서 출구 바로 위 칸부터 걸어 닿는 바닥 칸 (그림 소품·벽은 막고, 생성기가 연 walk 칸은 지난다) */
function warpRoomFloors(warpR: { x: number; y: number; w: number; h: number }, ex: number, ey: number): Set<number> {
  const seen = new Set<number>();
  const inWarp = (cx: number, cy: number) => cx >= warpR.x && cx < warpR.x + warpR.w && cy >= warpR.y && cy < warpR.y + warpR.h;
  const open = (i: number) => grass[i] && ((!structures[i] && !props[i]) || walkCells.has(i));
  // 나가는 칸이 방 안 계단이면(2층·지하) 바로 위 칸은 난간이나 계단에 막혀 있어, 옆이나 아래 칸에서 시작한다
  const first = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([dx, dy]) => [ex + dx, ey + dy]).find(([x, y]) => inWarp(x, y) && open(I(x, y)));
  if (!first) return seen;
  const start = I(first[0], first[1]);
  seen.add(start);
  const q = [start];
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi], cx = c % W, cy = (c / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (!inWarp(nx, ny)) continue;
      const ni = I(nx, ny);
      if (seen.has(ni) || !open(ni) || (nx === ex && ny === ey)) continue;
      seen.add(ni);
      q.push(ni);
    }
  }
  return seen;
}

function room(name: string, fallbackW = 5, fallbackH = 5): Building {
  const rawDoor = place(name);
  let doorY = rawDoor[1];
  for (let dy = 0; dy <= 2; dy++) {
    if (structures[I(rawDoor[0], rawDoor[1] - dy)]) {
      doorY = rawDoor[1] - dy;
      break;
    }
  }
  const door: Pos = [rawDoor[0], doorY];
  // 워프 건물 문은 한 칸이다. 생성기가 그림 속 문짝 가운데를 문 칸에 맞춰 두었고(build-walled-town.mjs doorDelta),
  // 문 줄 양옆에 남은 빈틈(정면 벽 사이로 뚫린 칸)은 벽으로 막아 문 말고는 드나들 곳이 없게 한다
  const gapWalls: number[] = [];
  if (warpByName.has(name)) {
    for (let dx = -3; dx <= 3; dx++) {
      const x = door[0] + dx;
      if (!dx) continue;
      const wallSide = (dir: number) => [1, 2, 3].some((k) => structures[I(x + dir * k, doorY)]);
      if (!structures[I(x, doorY)] && structures[I(x, doorY - 1)] && structures[I(x, doorY - 2)] && wallSide(-1) && wallSide(1)) gapWalls.push(I(x, doorY));
    }
  }
  const b: Building = { id: B.length, name, door, floors: [], money: 0, hunger: 0 };
  const cid = structComp[I(...door)];
  const comp = cid >= 0 ? new Set(structCells[cid]) : null;
  const warpR = warpByName.get(name);
  const warpEx = warpExitByName.get(`${name} 출구`);

  if (warpR && warpEx) {
    // 워프 실내: 바깥 건물 외형은 WALL/지붕으로 유지하고, y >= OUTDOOR_H의 Premade_Interior 방을 실내로 연결한다
    if (comp) for (const c of comp) structBid[c] = b.id;
    const [ex, ey] = warpEx;
    const seen = warpRoomFloors(warpR, ex, ey);
    for (let cy = warpR.y; cy < warpR.y + warpR.h; cy++) {
      for (let cx = warpR.x; cx < warpR.x + warpR.w; cx++) {
        const i = I(cx, cy);
        bidA[i] = b.id;
        structBid[i] = b.id;
        if (seen.has(i)) {
          tile[i] = FLOOR;
          b.floors.push([cx, cy]);
        } else if (props[i]) {
          tile[i] = STALL;
        } else {
          tile[i] = WALL;
        }
      }
    }
    tile[I(ex, ey)] = DOOR;
    bidA[I(ex, ey)] = b.id;
    b.warp = { x: warpR.x, y: warpR.y, w: warpR.w, h: warpR.h, exit: [ex, ey] };
    warpIn.set(I(...door), [ex, ey]);
    warpOut.set(I(ex, ey), [door[0], door[1]]);
    // 지하·2층 방('이름 지하'/'이름 2층', 출구 '… 출구'): 아래층 방의 계단 칸('… 계단')과 짝 문으로 잇고 같은 건물로 친다.
    // 한 건물이 둘 다 가질 수 있다(대장간: 지하 공방 + 2층 살림방)
    for (const suffix of ['지하', '2층'] as const) {
      const sideR = warpByName.get(`${name} ${suffix}`);
      const sideEx = warpExitByName.get(`${name} ${suffix} 출구`);
      const stairs = warpExitByName.get(`${name} ${suffix} 계단`);
      if (!sideR || !sideEx || !stairs) continue;
      const cseen = warpRoomFloors(sideR, sideEx[0], sideEx[1]);
      const store = suffix === '지하' && name !== '대장간'; // 살림집 지하실은 일과·심부름이 가는 바닥에 넣지 않는다 (대장간 지하는 일터다)
      for (let cy = sideR.y; cy < sideR.y + sideR.h; cy++) {
        for (let cx = sideR.x; cx < sideR.x + sideR.w; cx++) {
          const i = I(cx, cy);
          bidA[i] = b.id;
          structBid[i] = b.id;
          if (cseen.has(i)) {
            tile[i] = FLOOR;
            if (!store) b.floors.push([cx, cy]);
          } else tile[i] = props[i] ? STALL : WALL;
        }
      }
      tile[I(...sideEx)] = DOOR;
      b[suffix === '지하' ? 'cellar' : 'upper'] = { ...sideR, exit: sideEx, stairs };
      warpIn.set(I(...stairs), sideEx);
      warpOut.set(I(...sideEx), stairs);
      for (const [n, r] of [[name, b.warp], [`${name} ${suffix}`, sideR]] as const) {
        const plan = NEW_ROOMS[n.replace('기둥의 집', '현자의 집')]; // 새로 짜지 않은 방(마법사 저택 지하)은 전처럼 위아래로 넘어간다
        if (plan) for (const [[x, y], ways] of stairWays(plan)) stairWay.set(I(r.x + x, r.y + y), ways);
      }
    }
  } else if (comp) {
    const cand = new Set<number>();
    for (const c of comp) {
      const cx = c % W, cy = (c / W) | 0;
      // 실내는 문 줄보다 위에만 둔다. 문 옆 칸이 실내면 문 앞길과 대각선으로 붙어 벽 틈이 생긴다
      if (cy < door[1] && comp.has(I(cx - 1, cy)) && comp.has(I(cx + 1, cy)) && comp.has(I(cx, cy - 1)) && comp.has(I(cx, cy + 1))) {
        cand.add(c);
      }
    }
    const entry = I(door[0], door[1] - 1);
    const seen = new Set<number>();
    if (cand.has(entry)) {
      const q = [entry];
      seen.add(entry);
      for (let qi = 0; qi < q.length; qi++) {
        const c = q[qi], cx = c % W, cy = (c / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ni = I(cx + dx, cy + dy);
          if (cand.has(ni) && !seen.has(ni)) {
            seen.add(ni);
            q.push(ni);
          }
        }
      }
    }
    for (const c of seen) {
      const cx = c % W, cy = (c / W) | 0;
      tile[c] = FLOOR;
      bidA[c] = b.id;
      b.floors.push([cx, cy]);
    }
    for (const c of comp) structBid[c] = b.id;
    // 실내 바닥·문과 맞닿은 건물 벽에만 건물 ID를 붙여 실내 진입 시 깔끔한 벽 테두리를 그린다
    for (const c of [...seen, I(...door)]) {
      const cx = c % W, cy = (c / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const ni = I(cx + dx, cy + dy);
        if (comp.has(ni) && !seen.has(ni) && tile[ni] === WALL) bidA[ni] = b.id;
      }
    }
  } else {
    for (let dy = 1 - fallbackH; dy <= 0; dy++) for (let col = 0; col < fallbackW; col++) {
      const pos = offset(door, col - Math.floor(fallbackW / 2), dy);
      const i = I(...pos);
      bidA[i] = b.id;
      structBid[i] = b.id;
      tile[i] = col === 0 || col === fallbackW - 1 || dy === 0 || dy === 1 - fallbackH ? WALL : FLOOR;
      if (tile[i] === FLOOR) b.floors.push(pos);
    }
  }

  // 모든 실내 바닥 칸의 8방향 이웃 중 실내(FLOOR)·문(DOOR)·강이 아닌 칸을 WALL로 봉합해 틈새 출입을 막는다 (워프 방 제외)
  if (!b.warp) {
    for (const [fx, fy] of b.floors) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = fx + dx, ny = fy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = I(nx, ny);
        if (tile[ni] !== FLOOR && tile[ni] !== DOOR && tile[ni] !== RIVER) {
          tile[ni] = WALL;
          bidA[ni] = b.id;
        }
      }
    }
  }

  bidA[I(...door)] = b.id;
  tile[I(...door)] = DOOR;
  for (const i of gapWalls) { tile[i] = WALL; structBid[i] = b.id; }
  // 문 바로 앞 바깥 칸이 장애물에 막히지 않도록 보장
  const frontI = I(door[0], door[1] + 1);
  if (tile[frontI] === WALL || tile[frontI] === STALL || tile[frontI] === TREE) tile[frontI] = ROAD;
  b.floors.sort((a, c) => a[1] - c[1] || a[0] - c[0]);
  B.push(b);
  return b;
}
export const pillarH = room('기둥의 집', 9, 6), school = room('무상 학교', 9, 5);
export const depot = room('보온석 창고', 7, 5), guardH = room('경비 초소');
export const houses = ['약초꾼의 집', '수레 공방', '목수의 집', '철의 기사 집', '농가', '주인공 집', '재봉사 집', '골목 동쪽 집', '골목 서쪽 집', '강둑집'].map(name => name === '철의 기사 집' ? room(name, 11, 10) : room(name));
export const familyHouse = houses[3];
/**
 * 없앤 건물의 빈자리. 저장은 사람의 집·축사를 건물 번호(B의 차례)로 적으므로, 번호가 당겨지지 않게 자리만 남긴다.
 * 바닥도 방도 없고 아무도 들어가지 못한다. 옛 저장에서 여기 살던 사람은 village/construction.ts rehomeFromGone이 옮긴다
 */
export function goneBuilding(name: string): Building {
  const b: Building = { id: B.length, name, door: [137, 189], floors: [], money: 0, hunger: 0, gone: true };
  B.push(b);
  return b;
}
/**
 * 헛간 자리에 새로 지은 빈집 둘 (2026-12-28). 같은 날 없앤 나무꾼 집과 고원 나무집(늘 맨 끝)의 번호를 이어받는다.
 * 그래서 건물 수가 그대로이고, 옛 저장에 적힌 다른 집·축사의 번호가 밀리지 않는다
 */
const [cartYard, brookside] = ['수레 마당 집', '개울가 집'];
room(cartYard);
for (const p of places) if (p.type === 'door' && p.name !== brookside && !B.some(b => b.name === p.name)) room(p.name);
room(brookside);
pillarH.name = '현자의 집'; // '기둥의 집' 중복 room() 생성을 막기 위해 루프 뒤에 표시 이름만 바꾼다
/** 부모님 집: 6장부터 주인공 부모가 옮겨 가 사는 성 안 서쪽 작은 집 (prologue/ch6.ts moveParentsOut). */
export const parentsH = B.find(b => b.name === '부모님 집')!;
// 16가구 추가 주거 6채는 기존 건물 ID(0..14) 순서를 지킨 뒤 houses에 편입한다
// 경비대장 식구는 경비 초소에 산다. 정거장 숙소는 집이 아니라 외지인·이주민이 방값을 내고 묵는 숙소다 (village/lodging.ts)
// 가게 넷(빵집·의원·방앗간·직물점)은 가게를 꾸리는 일가가 2층 살림방에 산다 (Building.upper)
for (const name of ['과수원지기 집', '남문 농가', '남쪽 이층집', '창고지기의 집', '마을 회관', '경비 초소', '빵집', '의원', '방앗간', '직물점']) {
  const b = B.find(x => x.name === name);
  if (b) houses.push(b);
}
/** 정거장 숙소: 무역주 상인·기사·징세관·외지 헌터와 집 없는 이주민이 하룻밤 방값을 내고 자는 곳 */
export const lodgeH = B.find(b => b.name === '정거장 숙소') ?? null;
export const lordH = B.find(b => b.name === '마을 회관')!;
export const millH = B.find(b => b.name === '방앗간')!;
export const smithyH = B.find(b => b.name === '대장간')!;
export const bakeryH = B.find(b => b.name === '빵집')!;
export const clinicH = B.find(b => b.name === '의원')!;
export const tailorShopH = B.find(b => b.name === '직물점')!;
export const innH = B.find(b => b.name === '중앙 여관')!;
/** 중앙 여관 홀 손님 의자 (자리는 roomPlan.ts INN_SEATS) */
export const INN_CHAIRS = INN_SEATS;
// 술청 걸상은 손님이 앉도록 바닥으로 연다. 탁자 의자처럼 여관 바닥에 든다
if (innH.warp) for (const [x, y] of INN_BAR_SEATS) { const i = I(innH.warp.x + x, innH.warp.y + y); if (tile[i] === STALL) { tile[i] = FLOOR; innH.floors.push([innH.warp.x + x, innH.warp.y + y]); } }
export const inBox = (r: { x: number; y: number; w: number; h: number } | undefined, [x, y]: Pos) => !!r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
// 여관 2층: 손님방과 복도는 여관이지만 모이는 홀이 아니라 innH.floors에서 뺀다
if (innH.upper) innH.floors = innH.floors.filter((p) => !inBox(innH.upper, p));
/** 식구가 사는 방: 2층 살림방 → 1층 */
export const homeRoom = (b: Building) => b.upper ?? b.warp;
const inBoxes = (b: Building, boxes: readonly (readonly [number, number, number, number])[]) => b.floors.filter((p) => boxes.some(([x, y, w, h]) => inBox({ x: b.warp!.x + x, y: b.warp!.y + y, w, h }, p)));
/** 남이 드나드는 칸: 회관은 홀과 집무실, 초소는 앞방, 숙소는 아래쪽 넓은 방 (roomPlan.ts open). 나누지 않은 건물은 바닥 전부 */
export const publicFloors = (b: Building): Pos[] => { const open = b.warp && NEW_ROOMS[b.name]?.open; return open ? inBoxes(b, open) : b.floors; };
/** 초소 유치장 칸 */
export const jailT: Pos[] = (() => { const jail = guardH.warp && NEW_ROOMS[guardH.name]?.jail; return jail ? inBoxes(guardH, [jail]) : []; })();
/** 잡힌 사람을 넣는 칸 */
export const jailSpot = (): Pos => jailT.find(([x, y]) => pass(x, y)) ?? firstOpenFloor(guardH);
/** 교실에서 가르치는 사람이 서는 칸 */
export const teachSpot: Pos = (() => { const t = school.warp && NEW_ROOMS[school.name]?.teach; return t ? [school.warp!.x + t[0], school.warp!.y + t[1]] : offset(school.door, 0, -3); })();
/** 집에서 쉬는 칸. 초소에 사는 식구는 유치장에 들어가지 않는다 */
export const homeFloors = (b: Building): Pos[] => (b === guardH && jailT.length ? b.floors.filter((p) => !jailT.includes(p)) : b.floors);

/** 번호 순서로 침대부터 쓰고, 넘치면 침대가 있는 층의 걸을 수 있는 바닥을 쓴다. */
export function homeSleepSpot(b: Building, rank: number): Pos | undefined {
  const beds = b.beds ?? [];
  if (rank < beds.length) return beds[rank];
  const first = beds[0];
  const bedroom = first ? roomSight(...first).rect : b.warp;
  const used = new Set(beds.map(([x, y]) => I(x, y)));
  return homeFloors(b).filter(([x, y]) =>
    pass(x, y) && !used.has(I(x, y)) && (!bedroom ||
      (x >= bedroom.x && y >= bedroom.y && x < bedroom.x + bedroom.w && y < bedroom.y + bedroom.h)),
  )[rank - beds.length];
}
/**
 * 살림집 식탁: 왼쪽 의자 칸(방 기준). 의자 – 세 칸 식탁 – 의자 순서라 오른쪽 의자는 x + 4다. up = 2층 살림방, hearth = 벽난로 왼쪽 칸(세 칸 너비).
 * 그림(render/manaRooms.ts dining·hearth)과 같은 자리이고 함께 고친다(테스트가 맞는지 본다). 쓰는 곳은 village/supper.ts.
 * 부모님 집은 21시 결산(houses)에 들지 않아 뺐다. 내려온 마법사의 집과 잡화점 2층도 같다
 */
export const HOME_TABLES: Readonly<Record<string, { at: Pos; up?: true; hearth?: number }>> = {
  // 새로 짠 방은 roomPlan.ts에 적은 자리를 쓴다
  ...Object.fromEntries(Object.entries(NEW_ROOMS).flatMap(([name, r]): [string, { at: Pos; up?: true; hearth?: number }][] => [
    ...(r.table ? [[name.replace(/ 2층$/, ''), { at: [r.table.at[0], r.table.at[1]], hearth: r.hearth, ...(name.endsWith(' 2층') ? { up: true as const } : {}) }] as [string, { at: Pos; up?: true; hearth?: number }]] : []),
  ])),
};
// 의자 칸은 가구라 막혀 있다. 식구가 앉도록 바닥으로 연다 (floors에는 넣지 않아 다른 일과가 이 칸을 고르지 않는다)
for (const [name, { at, up }] of Object.entries(HOME_TABLES)) {
  const h = B.find((b) => b.name === name), r = up ? h?.upper : h?.warp;
  if (r) for (const x of [at[0], at[0] + 4]) { const i = I(r.x + x, r.y + at[1]); if (tile[i] === STALL) tile[i] = FLOOR; }
}
/** 낚시꾼의 집 (성 안 주인공 집 남동쪽, 집 앞 우물 오른쪽. 낚시꾼은 해자에서 고기를 잡는다) */
export const fishHouse = B.find(b => b.name === '낚시꾼의 집')!;
if (fishHouse && !houses.includes(fishHouse)) houses.push(fishHouse);
/** 영주 저택 동쪽 보랏빛 첨탑의 마법사 저택. 마법사 가족이 산다 */
export const wizardH = B.find(b => b.name === '마법사 저택');
if (wizardH && !houses.includes(wizardH)) houses.push(wizardH);
/** 약초 온실 서쪽 의수상점. 수염 난 의수 장인이 가게 안쪽 침상에서 먹고 잔다 */
export const prostheticH = B.find(b => b.name === '의수상점');
if (prostheticH && !houses.includes(prostheticH)) houses.push(prostheticH);
// 대장장이 일가는 대장간 2층 살림방에 산다 (Building.upper). 옛 목수의 집은 영주 소유 빈집.
// 잡화점 식구 셋도 잡화점 2층에서 자지만, 잡화점은 가게 금고·장터 매물이 따로 도는 곳이라 houses(가구 살림)에 넣지 않는다 (잠자리는 map/furniture.ts)
{
  const b = B.find(x => x.name === '대장간');
  if (b && !houses.includes(b)) houses.push(b);
}
/** 건물에 딸린 방(지하·2층) */
export const sideRooms = (b: Building) => [b.cellar, b.upper].filter((r): r is NonNullable<typeof r> => !!r);
/** 가게·일터에서 일하는 칸: 2층 살림방을 뺀 바닥(1층 가게 방과 대장간 지하 공방). 일하는 시간에 살림방으로 올라가지 않게 한다 */
export const workFloors = (b: Building): Pos[] => (b.upper ? b.floors.filter((p) => !inBox(b.upper, p)) : b.floors);
/** 헛간 자리의 빈집 둘. 집 목록 맨 뒤에 둔다 (영주가 파는 차례가 그대로다) */
export const NEW_HOMES: readonly Building[] = [cartYard, brookside].map((n) => B.find((b) => b.name === n)!);
houses.push(...NEW_HOMES);
/** 초기 정적 건물·집 개수 (동적 신축 집은 이 뒤에 붙는다) */
export const BASE_B_COUNT = B.length;
export const BASE_HOUSES_COUNT = houses.length;

/** 벌목 나무 (지도의 type loggingTree 점, 이름이 나무 종류). 밑동 칸은 '충돌' 층이 TREE로 막고, 그림은 render/loggingTrees.ts가 계절 색으로 그린다 */
/** homeTree = 주인공 집 아래 나무(참나무 그림, 베면 잡목 '나무') */
export type LogTreeKind = 'oak' | 'hickory' | 'pine' | 'willow' | 'birch' | 'homeTree';
export const LOGGING_TREES: readonly { x: number; y: number; kind: LogTreeKind }[] =
  places.filter(p => p.type === 'loggingTree').map(p => ({
    x: Math.floor(Number(p.x) / tileSize),
    y: Math.floor(Number(p.y) / tileSize),
    kind: p.name as LogTreeKind,
  }));

/**
 * 광맥 (지도의 type oreNode 점, 이름이 광석). 지대마다 한 광석: 바이킹 철, 요정 주석, 남서 구리, 남동 석탄.
 * 돌 광맥(stone)은 네 지대에 여섯 곳씩 흩어져 있다. 그리고 성벽 동남쪽 모서리 옆 동쪽 광산(MINE)에 철·구리가 조금 있다. 칸은 '충돌' 층이 막는다 (rules/gathering.ts)
 */
export type OreKind = 'coal' | 'tin' | 'iron' | 'copper' | 'stone';
export const ORE_NODES: readonly { x: number; y: number; ore: OreKind }[] = [
  ...places.filter(p => p.type === 'oreNode').map(p => ({
    x: Math.floor(Number(p.x) / tileSize),
    y: Math.floor(Number(p.y) / tileSize),
    ore: p.name as OreKind,
  })),
  ...CAVE_ORES.map(([x, y]) => ({ x, y, ore: 'copper' as OreKind })), // 남서 구리 굴의 바위 (2×2칸의 왼쪽 위 칸)
  ...POST_ORES, // 남서에서 적이 지키는 자리 둘레 (map/southwestPosts.ts)
];

/** 동쪽 광산 (지도의 type mine 네모, 칸 단위). 노천 채석장이고 남문에서 동쪽 통로로 돌아 들어간다. 옛 지도에는 없어 null */
export const MINE: { name: string; x: number; y: number; w: number; h: number } | null = (() => {
  const p = places.find(o => o.type === 'mine');
  return p ? { name: p.name, ...rectOf(p) } : null;
})();
/** (x, y)가 동쪽 광산 안인가. pad칸만큼 둘레까지 친다 */
export const inMine = (x: number, y: number, pad = 0) =>
  !!MINE && x >= MINE.x - pad && x < MINE.x + MINE.w + pad && y >= MINE.y - pad && y < MINE.y + MINE.h + pad;

/** 약초 (지도의 type herbNode 점, 이름이 약초): 바이킹 사리풀, 요정 심연 버섯·벨라돈나, 남서 양귀비, 남동 만드라고라. 작은 풀이라 칸을 막지 않는다 */
export type HerbKind = 'henbane' | 'mushroom' | 'belladonna' | 'poppy' | 'mandrake';
export const HERB_NODES: readonly { x: number; y: number; herb: HerbKind }[] =
  places.filter(p => p.type === 'herbNode').map(p => ({
    x: Math.floor(Number(p.x) / tileSize),
    y: Math.floor(Number(p.y) / tileSize),
    herb: p.name as HerbKind,
  })).concat(POST_HERBS);

/** 산딸기 덤불 (지도의 type berryNode 점). 성 안 풀밭에만 있고 칸을 막지 않는다 */
export const BERRY_NODES: readonly { x: number; y: number }[] =
  places.filter(p => p.type === 'berryNode').map(p => ({ x: Math.floor(Number(p.x) / tileSize), y: Math.floor(Number(p.y) / tileSize) }));

/** 꽃 덤불 (지도의 type flowerNode 점, 이름이 꽃). 지역마다 하나: 바이킹 수레국화, 요정 심연 패랭이꽃, 남서 금잔화, 남동 들장미. 칸을 막지 않는다 */
export type FlowerKind = 'cornflower' | 'pink' | 'marigold' | 'briar';
export const FLOWER_NODES: readonly { x: number; y: number; flower: FlowerKind }[] =
  places.filter(p => p.type === 'flowerNode').map(p => ({
    x: Math.floor(Number(p.x) / tileSize),
    y: Math.floor(Number(p.y) / tileSize),
    flower: p.name as FlowerKind,
  })).concat(POST_FLOWERS);

/** 섬유 식물 (지도의 type fiberNode 점, 이름이 식물): 바이킹 아마·대마, 요정 심연 모시풀, 남서 목화, 남동 용설란. 칸을 막지 않는다 */
export type FiberKind = 'linen' | 'cotton' | 'hemp' | 'ramie' | 'agave';
export const FIBER_NODES: readonly { x: number; y: number; fiber: FiberKind }[] =
  places.filter(p => p.type === 'fiberNode').map(p => ({
    x: Math.floor(Number(p.x) / tileSize),
    y: Math.floor(Number(p.y) / tileSize),
    fiber: p.name as FiberKind,
  })).concat(POST_FIBERS);

/** 주인공 집 아래 큰 바위 (지도의 type boulder 점 = 왼쪽 칸). 오른쪽 칸까지 2칸을 '충돌' 층이 막는다. 곡괭이로만 깬다 (rules/gathering.ts) */
export const BOULDERS: readonly { x: number; y: number }[] =
  places.filter(p => p.type === 'boulder').map(p => ({ x: Math.floor(Number(p.x) / tileSize), y: Math.floor(Number(p.y) / tileSize) }));

/** 주인공 집 아래 풀 (지도의 type grassNode 점). 맨손이나 낫으로 뜯고 칸을 막지 않는다 */
export const GRASS_NODES: readonly { x: number; y: number }[] =
  places.filter(p => p.type === 'grassNode').map(p => ({ x: Math.floor(Number(p.x) / tileSize), y: Math.floor(Number(p.y) / tileSize) }));

/** 벨 수 있는 큰 나무: 남서 단풍나무(maple)·남동 고목(ancient)·마른 고목(deadwood). 생성기가 지도 그림에 굽지 않고 남긴다.
 *  px·py·w·h = 그림 자리(픽셀), sx = 계절 나무 시트(world/big_trees*.png)의 가로 자리, base = 밑동 칸을 감싼 네모(칸).
 *  밑동 칸은 지도 층이 막고(소품·구조물), 그늘 칸은 '나무 그늘' walk로 지나간다 */
export type BigTreeKind = 'maple' | 'ancient' | 'deadwood';
export const BIG_TREES: readonly { id: number; kind: BigTreeKind; sx: number; px: number; py: number; w: number; h: number; base: { x: number; y: number; w: number; h: number } | null }[] =
  places.filter(p => p.type === 'bigTree').map(p => {
    const [kind, sx, , id] = p.name.split(':');
    const b = places.find(q => q.type === 'bigTreeBase' && q.name === id); // 밑동이 가늘어 막은 칸이 없는 나무는 벨 수 없다(그림만)
    return { id: Number(id), kind: kind as BigTreeKind, sx: Number(sx), px: Number(p.x), py: Number(p.y), w: Number(p.width), h: Number(p.height), base: b ? rectOf(b) : null };
  });

/** 축사 터 (지도의 type barnLot 오브젝트). [0] = 주인공 집 왼쪽 '축사 터', [1] = 오른쪽 '오른쪽 축사 터'. 주인공 왼쪽 외양간은 [0], 오른쪽 외양간은 [1]에 선다 (village/homeWorks.ts).
 *  마을 축사는 어느 터에도 서지 않는다 (livestock.ts spotFitsBarn) */
export const BARN_LOTS: readonly { x: number; y: number; w: number; h: number }[] =
  places.filter(p => p.type === 'barnLot').map(rectOf);
/** 마을 축사가 먼저 서는 자리 (지도의 type villageBarn). 막혀 있으면 livestock.ts가 빈터를 찾는다 */
export const VILLAGE_BARN_SPOTS: readonly { x: number; y: number; w: number; h: number }[] = places.filter(p => p.type === 'villageBarn').map(rectOf);

/** 지도의 워프 방 자리와 나가는 칸 (칸 종류는 건드리지 않는다). 건물 표 B에 없는 방 그림이 쓴다 */
export const warpRoom = (name: string) => { const r = warpByName.get(name), exit = warpExitByName.get(`${name} 출구`); return r && exit ? { ...r, exit } : null; };
export type BarnRoom = { x: number; y: number; w: number; h: number; exit: Pos; floors: Pos[] };
/** 생성기가 만든 Farm 헛간 워프 방 하나(이름 name, 출구 'name 출구')를 읽어 바닥·벽 칸을 정한다 */
function barnRoom(name: string): BarnRoom | null {
  const r = warpByName.get(name);
  const ex = warpExitByName.get(name + ' 출구');
  if (!r || !ex) return null;
  const seen = warpRoomFloors(r, ex[0], ex[1]);
  const floors: Pos[] = [];
  for (let cy = r.y; cy < r.y + r.h; cy++) for (let cx = r.x; cx < r.x + r.w; cx++) {
    const i = I(cx, cy);
    if (seen.has(i)) { tile[i] = FLOOR; floors.push([cx, cy]); }
    else tile[i] = props[i] ? STALL : WALL;
  }
  tile[I(ex[0], ex[1])] = DOOR;
  return { ...r, exit: ex, floors };
}
/** 주인공 축사 실내 방. 바깥 축사는 없고, 목수가 축사 터에 지어 주면
 *  village/livestock.ts applyBarnBuilding이 축사 문과 이 방을 잇는다. 그 전에는 아무도 들어갈 수 없다 */
export const BARN_ROOM = barnRoom('주인공 축사');
/** 주인공 오른쪽 외양간 실내 방. 목수가 오른쪽 축사 터(BARN_LOTS[1])에 지어 주면 잇는다 (village/homeWorks.ts) */
export const BARN_ROOM_R = barnRoom('주인공 축사 오른쪽');
/** 마을 집 축사 몫 헛간 방(같은 그림 여분). 집 축사가 설 때 비어 있는 방 하나를 골라 잇는다 */
export const VILLAGE_BARN_ROOMS: BarnRoom[] = [1, 2, 3].map((k) => barnRoom(`마을 축사 ${k}`)).filter((r): r is BarnRoom => !!r);
/** 건물 번호 없이 문과 방만 있는 집: 바이킹 영지의 집 5채와 마을 도서관 (지도의 type cabinDoor 점 = 바깥 문, 같은 이름의 워프 방 = 실내). 아무도 살지 않는다.
 *  B에 넣지 않는다: 건물 번호가 늘면 옛 저장에서 새로 지은 집·축사의 번호가 밀리고, 주민이 대피·잠자리 후보로 센다 */
export const CABINS: readonly (BarnRoom & { name: string; door: Pos })[] = places.filter(p => p.type === 'cabinDoor').flatMap(p => {
  const r = barnRoom(p.name);
  if (!r) return [];
  const door: Pos = [Math.floor(Number(p.x) / tileSize), Math.floor(Number(p.y) / tileSize)];
  tile[I(...door)] = DOOR;
  warpIn.set(I(...door), r.exit);
  warpOut.set(I(...r.exit), door);
  return [{ ...r, name: p.name, door }];
});
/** 언덕 위 마을 도서관. 누구나 아무 때나 드나든다 */
export const LIBRARY = CABINS.find((c) => c.name === PLAN_LIBRARY.name)!;
export const VIKING_CABINS = CABINS.filter((c) => c !== LIBRARY);
/** (x, y)가 들어 있는 바이킹 집이나 도서관 실내 */
export const cabinAt = (x: number, y: number) => CABINS.find((c) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h);
/** 지도에 표시할 바깥 자리: 워프 실내에 있으면 그 건물 문, 아니면 선 자리 */
export const outdoorSpot = (x: number, y: number): Pos => {
  if (y < OUTDOOR_H) return [x, y];
  const b = bidA[I(x, y)], d = MANOR_DUNGEON;
  if (d && x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) return lordH.door;
  return b >= 0 ? B[b].door : (cabinAt(x, y) ?? caveRoomAt(x, y) ?? eternalAt(x, y))?.door ?? [x, y];
};
/** 성 안에 있나. 실내면 그 문이 선 자리로 본다(성 안 집·가게·축사·회관 던전은 성 안, 굴·이터널 던전·바이킹 집은 성 밖) */
export const inTown = (x: number, y: number): boolean =>
  [BARN_ROOM, BARN_ROOM_R, ...VILLAGE_BARN_ROOMS].some((r) => !!r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) || insideTownWalls(...outdoorSpot(x, y));
/** 마을 회관 비밀 벽 안쪽의 던전 (자료 dungeonPlan.ts). 소품 칸은 STALL로 막힌다.
 *  들어가는 길은 집무실 레버를 당겨야 열린다 (village/hallDungeon.ts). 나오는 길은 늘 회관으로 이어진다 */
export const MANOR_DUNGEON = barnRoom(DUNGEON_NAME);
/** 레버를 당기면 열리는 집무실 벽 바로 앞의 두 칸. 던전에서 나오면 왼쪽 칸에 선다 */
export const HALL_SECRET: readonly Pos[] = lordH.warp ? [[lordH.warp.x + 4, lordH.warp.y + 4], [lordH.warp.x + 5, lordH.warp.y + 4]] : [];
if (MANOR_DUNGEON && HALL_SECRET.length) {
  warpOut.set(I(...MANOR_DUNGEON.exit), HALL_SECRET[0]);
  for (const [x, y] of DUNGEON_WAY_UP) warpIn.set(I(MANOR_DUNGEON.x + x, MANOR_DUNGEON.y + y), HALL_SECRET[0]);
}
/**
 * 이 칸에 서서 보면 보이는 실내: bid는 건물 번호(바깥이면 -1), rect는 카메라를 묶을 방(1층·2층·지하, 하늘섬, 바이킹 집, 회관 던전, 남서 동굴, 이터널 던전).
 * 워프 건물의 바깥 문 칸에는 건물 번호가 붙어 있지만 아직 바깥이다. 워프가 아닌 건물은 rect 없이 지붕만 걷는다
 */
export function roomSight(x: number, y: number): { bid: number; rect?: { x: number; y: number; w: number; h: number } } {
  const inRect = (r?: { x: number; y: number; w: number; h: number } | null) => !!r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const bid = bidA[I(x, y)], b = bid >= 0 ? B[bid] : undefined;
  const rect = b && [b.warp, ...sideRooms(b)].find(inRect);
  if (rect) return { bid, rect };
  const loose = inRect(SKY) ? SKY! : inRect(MANOR_DUNGEON) ? MANOR_DUNGEON! : cabinAt(x, y) ?? caveRoomAt(x, y) ?? eternalAt(x, y);
  return { bid: b?.warp && !loose ? -1 : bid, rect: loose };
}
/** 남서 산의 동굴 방 (map/caves.ts): 바위는 벽, 물·턱·돌·구덩이는 가구처럼 막히고 시야는 가리지 않는다. 건물 번호는 없다 */
for (const o of POST_ORES) tile[I(o.x, o.y)] = TREE; // 남서 구역 둘레의 광맥. 다른 광맥처럼 칸을 막는다
for (const r of [...CAVE_RECTS, ...ETERNAL_RECTS]) r.cells.forEach((row, dy) => {
  for (let dx = 0; dx < r.w; dx++) tile[I(r.x + dx, r.y + dy)] = row[dx] === '#' ? WALL : row[dx] === '.' ? FLOOR : STALL;
});
/** 던전 방 열. 사각형은 그 방 바닥 칸을 감싼다(복도는 빠진다) */
export const DUNGEON_ROOMS: readonly { name: string; x: number; y: number; w: number; h: number }[] =
  MANOR_DUNGEON ? DUNGEON_PARTS.map(([name, [x, y, w, h]]) => ({ name, x: MANOR_DUNGEON.x + x, y: MANOR_DUNGEON.y + y, w, h })) : [];
/** 게임 중에 이은 워프 문 칸 (축사). 새 게임·불러오기 때 지운다 */
export const dynamicWarps = new Set<number>();

/** 게임 중에 세운 건물(축사 등)이 덮은 칸의 원래 땅 (칸 번호 → 칸 종류). 새 게임·불러오기 때 되돌린다 */
export const dynamicGround = new Map<number, number>();

/** 새 게임 초기화·저장 불러오기 전에 게임 중에 세운 건물(축사 등)을 비운다 */
export function resetDynamicBuildings() {
  B.length = BASE_B_COUNT;
  houses.length = BASE_HOUSES_COUNT;
  for (const [i, t] of dynamicGround) {
    tile[i] = t;
    bidA[i] = -1;
  }
  dynamicGround.clear();
  for (const i of dynamicWarps) { warpIn.delete(i); warpOut.delete(i); }
  dynamicWarps.clear();
  for (const r of [BARN_ROOM, BARN_ROOM_R, ...VILLAGE_BARN_ROOMS]) {
    if (r) for (let cy = r.y; cy < r.y + r.h; cy++) for (let cx = r.x; cx < r.x + r.w; cx++) bidA[I(cx, cy)] = -1;
  }
}
/** 여관 2층에 사는 서민 아홉의 살림집 (2026-12-31 사용자 결정). 여관 금고와 섞이지 않게 돈과 곳간만 따로 둔다 */
export const INN_LOFT = '중앙 여관 2층';
/**
 * 새 판(village/townRoles.ts)과, 그 뒤에 저장한 판을 불러올 때(save.ts) 축사보다 먼저 세운다. 그래야 번호가 늘 같다.
 * 방과 침대는 여관 2층 것을 그대로 쓰므로 칸의 건물 번호(bidA)는 여관이다. 집 안인지는 insideHome으로 본다
 */
export function addInnLoft(): Building {
  const old = houses.find((h) => h.name === INN_LOFT);
  if (old) return old;
  const { x, y, w, h } = innH.upper!, floors: Pos[] = [];
  for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) if (tile[I(cx, cy)] === FLOOR && bidA[I(cx, cy)] === innH.id) floors.push([cx, cy]);
  const loft: Building = { id: B.length, name: INN_LOFT, floors, door: innH.door, warp: innH.warp, upper: innH.upper, beds: innH.beds, money: 0, hunger: 0 };
  B.push(loft);
  houses.push(loft);
  return loft;
}
/** 이 집 방에 적힌 건물 번호 */
export const roomBid = (b: Building): number => (b.name === INN_LOFT ? innH.id : B.indexOf(b));
/** 그 칸이 이 집 안인가. 여관 2층 살림집은 2층만이다 */
export const insideHome = (b: Building, x: number, y: number): boolean => bidA[I(x, y)] === roomBid(b) && (b.name !== INN_LOFT || inBox(b.upper, [x, y]));
/** 그 칸에서 여는 궤짝과 곳간의 임자. 여관 2층은 거기 사는 품꾼들이다 */
export const homeAt = (x: number, y: number): Building | undefined => {
  const b = B[bidA[I(x, y)]];
  return b === innH && inBox(b.upper, [x, y]) ? houses.find((h) => h.name === INN_LOFT) ?? b : b;
};

/** 수레 공방 동쪽 잡화점. 주인 식구 셋이 살며 번갈아 계산대를 지킨다 (사고팔기는 아직 없다) */
export const generalStore = B.find(b => b.name === '잡화점')!;
/** 계산대 뒤 서는 칸: 문(또는 워프 출구)에서 안쪽으로 세 칸 */
export const shopCounter: Pos = (() => {
  const [dx, dy] = generalStore.warp ? generalStore.warp.exit : generalStore.door;
  return generalStore.floors.find(([x, y]) => x === dx && y === dy - 3)
    ?? generalStore.floors.find(([x, y]) => Math.abs(x - dx) <= 1 && y <= dy - 2)
    ?? generalStore.floors[0];
})();
const stoneSpots = depot.floors.filter(([, y]) => y <= (depot.warp ? depot.warp.exit[1] : depot.door[1]) - 3);
if (!NEW_ROOMS[depot.name]) for (const pos of [stoneSpots[0] ?? depot.floors[0], stoneSpots[1] ?? depot.floors[1]]) tile[I(...pos)] = STONE;
depot.floors = depot.floors.filter(p => tile[I(...p)] === FLOOR);

// 문과 길을 보존하면서 가까운 밭이나 빈터를 고른다 (야외 0..OUTDOOR_H 범위에서만 찾는다).
function nearestPlot(origin: Pos, width: number, height: number, terrain: number): Pos {
  let best: Pos | undefined;
  let distance = Infinity;
  for (let y = 0; y <= OUTDOOR_H - height; y++) for (let x = 0; x <= W - width; x++) {
    const d = Math.abs(x - origin[0]) + Math.abs(y - origin[1]);
    if (d >= distance || tile[I(x, y)] !== terrain) continue;
    let fits = true;
    for (let j = 0; j < height && fits; j++) for (let k = 0; k < width; k++) {
      if (tile[I(x+k, y+j)] !== terrain) { fits = false; break; }
    }
    if (fits) { best = [x, y]; distance = d; }
  }
  if (!best) throw new Error('농사 공간을 찾을 수 없다.');
  return best;
}
export const homePlot = nearestPlot(houses[5].door, 4, 3, FIELD);
/** 새 6장에서는 이 고랑도 잔해에 덮인다. 옛 저장과 관전은 원래 고랑 배치에서 시작한다. */
export const homePlotDebris = new Map<number, number>();
for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) {
  const i = I(...offset(homePlot, x, y));
  tile[i] = HOME_FIELD;
  homePlotDebris.set(i, [FIELD_ROCK, FIELD_WEEDS, FIELD_STUMP][vari[i] % 3]);
}
export const homeWell = offset(place('집 앞 우물'), 0, -1);
tile[I(...homeWell)] = WELL;
/** 마을 우물: 성 안 남서쪽 마을 밭 곁. 농부들과 주인공이 여기서도 물을 긷는다 (지도의 type 'well' 오브젝트 바로 위 칸) */
export const villageWells: Pos[] = places.filter(p => p.type === 'well' && p.name !== '집 앞 우물').map(p => offset(place(p.name), 0, -1));
for (const w of villageWells) tile[I(...w)] = WELL;
/** 보온석 창고 지하의 소각로 아궁이와 그 앞 칸 (cellarRooms.ts CREMATORY) */
export const crematorium: Pos = [NEW_ROOMS[CREMATORY].at[0] + FURNACE_MOUTH[0], NEW_ROOMS[CREMATORY].at[1] + FURNACE_MOUTH[1]];
export const crematoriumYard: Pos = [crematorium[0], crematorium[1] + 1];
/** 무덤을 파는 자리의 중심 (지도의 '무덤 터' 오브젝트) */
export const graveCenter: Pos = place('무덤 터');
export const crematoriumSpot = (): Pos => [crematoriumYard[0], crematoriumYard[1]];
export const abandonedFields = new Map<number, number>();
// 주인공 집 앞 밭: 일궈진 고랑(homePlot 4×3)과 이어진 밭 덩어리의 나머지는 돌·잡초·그루터기에 덮여 있다.
// 연장으로 하나씩 걷어내면 주인공 고랑(HOME_FIELD)이 된다 (rules/farming.ts applyFarm). 이웃 농가가 가져가지 않도록 FIELD로 두지 않는다
{
  const q = [I(...homePlot)];
  const seen = new Set(q);
  for (let k = 0; k < q.length; k++) {
    const x = q[k] % W, y = (q[k] / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = I(x + dx, y + dy);
      if (x + dx < 0 || x + dx >= W || y + dy < 0 || y + dy >= OUTDOOR_H || seen.has(n)) continue;
      if (tile[n] !== FIELD && tile[n] !== HOME_FIELD) continue;
      seen.add(n);
      q.push(n);
    }
  }
  for (const i of q) {
    if (tile[i] !== FIELD) continue;
    const kind = [FIELD_ROCK, FIELD_WEEDS, FIELD_STUMP][vari[i] % 3];
    abandonedFields.set(i, kind);
    tile[i] = kind;
  }
}
let solidFurnCheck: ((i: number) => boolean) | null = null;
/** 순환 참조를 피하기 위해 map/furniture.ts가 초기화 시 고형 가구 충돌 판정을 등록한다 */
export function registerSolidFurniture(fn: (i: number) => boolean) {
  solidFurnCheck = fn;
}

let placedBlock: ((i: number) => boolean) | null = null;
/** 주인공이 놓은 물건(나무 상자)이 칸을 막는지 player/placeables.ts가 등록한다 (순환 참조를 피한다) */
export function registerPlacedBlocker(fn: (i: number) => boolean) {
  placedBlock = fn;
}

/** 때에 따라 막히는 칸 (광장 짐수레, 말 우리의 말). 묶음마다 통째로 갈아 끼운다: village/wagon.ts·horses.ts */
const liveGroups = new Map<string, readonly Pos[]>();
let liveBlocks = new Set<number>();
export function setLiveBlock(key: string, cells: readonly Pos[]) {
  const old = liveGroups.get(key) ?? [];
  if (old.length === cells.length && old.every(([x, y], k) => x === cells[k][0] && y === cells[k][1])) return;
  liveGroups.set(key, cells);
  liveBlocks = new Set([...liveGroups.values()].flatMap((list) => list.map(([x, y]) => I(x, y))));
}
export const pass = (x: number, y: number) => {
  if (x<0 || x>=W || y<0 || y>=H) return false;
  const i = I(x, y);
  const t = tile[i];
  if (t === WALL || t === RIVER || t === LAKE || t === WELL || t === STONE || t === STALL || t === TREE || fieldDebris[t]) return false;
  if (t === FLOOR && solidFurnCheck?.(i)) return false;
  if (placedBlock?.(i) || liveBlocks.has(i)) return false;
  return true;
};

/** 건물 안에서 고형 가구에 막히지 않는 첫 실내 바닥 칸 */
export function firstOpenFloor(b: Building): Pos {
  return b.floors.find(([x, y]) => pass(x, y)) ?? (pass(b.door[0], b.door[1] - 1) ? [b.door[0], b.door[1] - 1] : b.door);
}
export const indoor = (x: number, y: number) => tile[I(x, y)] === FLOOR || tile[I(x, y)] === DOOR;
export const epass = (x: number, y: number) => pass(x, y) && !indoor(x, y);
export function area(pos: Pos, radius: number): Pos[] {
  const result: Pos[] = [];
  for (let dy=-radius;dy<=radius;dy++) for (let dx=-radius;dx<=radius;dx++) {
    const p = offset(pos, dx, dy);
    if (epass(...p)) result.push(p);
  }
  return result;
}
export const marketT = area(place('장터'), 5).filter(p => tile[I(...p)] === ROAD && !TELLER_NOOK.some(([x, y]) => x === p[0] && y === p[1]));
export const VISIT: Building = { id:-1, name:'장터', floors:marketT, door:place('장터'), visitor:true, money:0, hunger:0 };
/** 남서 지역에서 돌문·다리·동굴을 쓰지 않고 남문에서 걸어 닿는 칸 */
export const southwestOpen: ReadonlySet<number> = (() => {
  const seen = new Set<number>([I(137, 190)]);
  for (const i of seen) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = (i % W) + dx, y = Math.floor(i / W) + dy;
    if (inSouthwest(x, y) && epass(x, y)) seen.add(I(x, y));
  }
  return seen;
})();
export const fieldT: Pos[] = [], wasteT: Pos[] = [], bankT: Pos[] = [], forestT: Pos[] = [], wildT: Pos[] = [], lakeShoreT: Pos[] = [];
for (let y=0;y<OUTDOOR_H;y++) for (let x=0;x<W;x++) {
  const t = tile[I(x, y)];
  if (t===FIELD) fieldT.push([x, y]);
  if (t===BANK) bankT.push([x, y]);
  if (epass(x, y) && ((x>0 && tile[I(x-1,y)]===LAKE) || (x+1<W && tile[I(x+1,y)]===LAKE) || (y>0 && tile[I(x,y-1)]===LAKE) || (y+1<OUTDOOR_H && tile[I(x,y+1)]===LAKE))) {
    lakeShoreT.push([x, y]);
  }
  if (epass(x, y) && inSouthwest(x, y) && !southwestOpen.has(I(x, y))) continue; // 돌문 너머, 다리·동굴로만 닿는 산에는 떠도는 것을 두지 않는다
  if (t===WILD && epass(x, y)) {
    wildT.push([x, y]);
    if (Math.abs(y-EXIT_W[1])<10) wasteT.push([x, y]);
  }
  if ((t===SOIL || t===WILD) && epass(x, y) && !underArt.has(I(x, y))) {
    const hasWood = (nx: number, ny: number) =>
      tile[I(nx, ny)] === TREE || (!inBasin(nx, ny) && tile[I(nx, ny)] === STALL);
    const nearTree =
      (x > 0 && hasWood(x - 1, y)) ||
      (x + 1 < W && hasWood(x + 1, y)) ||
      (y > 0 && hasWood(x, y - 1)) ||
      (y + 1 < OUTDOOR_H && hasWood(x, y + 1));
    if (nearTree) forestT.push([x, y]);
  }
}
/** 남서 가을빛 구릉의 숲가 칸: 숲 사냥꾼이 혼자 사냥하러 나가는 곳 (성 밖은 위험해 다른 사람은 나가지 않는다) */
export const swHuntT: Pos[] = (() => {
  const d = district('가을빛 구릉');
  return d ? forestT.filter(([x, y]) => x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) : [];
})();
/** 낚시 잔교: 강 위로 난 나무 부두에서 강물에 닿은 칸 (지도의 type 'pier' 오브젝트 둘레) */
export const pierT: Pos[] = places.filter(p => p.type === 'pier').flatMap(p => area(place(p.name), 3)
  .filter(([x, y]) => tile[I(x, y)] === ROAD && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tile[I(x + dx, y + dy)] === RIVER)));
/** 해자 물가: 성 안에서 걸어서 닿는, 해자 물에 붙은 칸 */
export const moatShoreT: Pos[] = lakeShoreT.filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => moatCells.has(I(x + dx, y + dy))));
/** 낚시꾼이 고기 잡는 물가: 성 밖은 위험하므로 해자 물가가 먼저, 없으면 호숫가, 그것도 없으면 강의 낚시 잔교 */
export const fishingShoreT: Pos[] = moatShoreT.length ? moatShoreT : lakeShoreT.length ? lakeShoreT : pierT;
/** 동쪽 출구: 강 건너 철교 끝 (지도의 '동쪽 철교' 오브젝트) */
export const EXIT_E: Pos = place('동쪽 철교');
/** 성문 경비 자리: 하나뿐인 남문을 나선 길목 */
export const gateT = area([137, 190], 2);
export const patrolT = [gateT[0], school.door, place('심판과 축제 광장'), VISIT.door, guardH.door, EXIT_E];
/** 성 안 둘러보기 자리: 경비 순찰 자리에서 성 밖(서쪽 길목·동쪽 철교)을 뺀 것. 싸우지 않는 사람(운반꾼·영주·학자·떠도는 이주민)이 쓴다 */
export const townPatrolT: Pos[] = patrolT.filter(([x, y]) => inWalls(x, y));
/** 마을 허브: 심판과 축제 광장 한가운데 + 바로 남쪽 중앙 여관 앞마당의 길 칸. 쉬는 시간에 사람들이 모이는 자리 (units/leisure.ts 'square') */
export const squareT: Pos[] = [...area(place('심판과 축제 광장'), 9), ...area(offset(innH.door, 0, 3), 3)]
  .filter(p => tile[I(...p)] === ROAD);
/** 축제 날 심사대 자리 (village/festival.ts): 광장 한가운데. 심사하는 영주와 장인은 그 바로 북쪽에 선다 */
export const festivalSpot: Pos = place('심판과 축제 광장');
export const festivalJudgeT: Pos[] = area(offset(festivalSpot, 0, -2), 1).filter(p => tile[I(...p)] === ROAD);
export const doorsOut = houses.map(b => offset(b.door, 0, 1));
/** 셀린이 서성이는 회관 문 앞과, 잠깐 서는 경비 초소 몇 칸 앞 (units/schedule.ts '영주의 딸') */
export const hallFrontT = area(offset(lordH.door, 0, 4), 2);
export const guardFrontT = area(offset(guardH.door, 0, 5), 1);
export const porchArea = area(offset(pillarH.door, 0, 2), 2);
export const judgmentSpot = offset(school.door, 0, 2);
export const STAGES = [-2, -1, 1, 2].map(dx=>offset(judgmentSpot, dx, -1));
export const frontT = area(offset(judgmentSpot, 0, 4), 3);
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
