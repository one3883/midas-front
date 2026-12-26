// 땅 그림: Minifantasy 타일(8×8)과 소품.
//   groundImg(i)  칸 i의 바닥 한 장 (8×8)
//   propImg(i)    칸 i 위에 세우는 소품 (나무, 좌판, 무덤, 작물). 칸보다 클 수 있다
//   decalImg(k)   흔적 (핏자국, 들개 사체, 뒤틀린 자의 껍데기)
// 모두 처음 쓸 때 시트에서 잘라 만들고 캐시에 둔다. (시트는 loadWorldAssets가 미리 불러 둔다)

import type { RGB } from '../core/types';
import { G } from '../core/state';
import { dayOf, seasonOf, type Season } from '../core/time';
import { calmGround } from './seasonLook';
import { recolorSeason } from './seasons';
import { DOOR_MAX_HP } from '../map/doors';
import { B, H, I, W, bidA, tile, vari } from '../map/map';
import { floorStyle, rug, wallDecor } from '../map/furniture';
import { bigPlantOf, cropAt, growthFrame, isDead, isWilted, plantStage, ripeStageOf, type Crop } from '../map/crops';
import { crop, farmSoil, TILLED, WATERED } from '../map/traces';
import { BANK, CREMATORIUM, DOOR, FIELD, FLOOR, FIELD_ROCK, FIELD_STUMP, FIELD_WEEDS, GRAVE, HOME_FIELD, WELL, ROAD, ROCK, SOIL, STALL, STONE, TREE, WALL, WILD, fieldDebris } from '../map/tiles';
import { SHEET, type Rect, canvas, cut, darken, recolor, tint } from './world';

/** 8×8 타일 한 장의 시트 위치 */
const t8 = (x: number, y: number): Rect => [x, y, 8, 8];

// ───────── 타일 좌표 (시트, 조각들) ─────────
const SAND = [0, 1, 2, 3].map((k) => t8(8 + 8 * k, 24)); // 사막: 주황 모래
const CRACK = [0, 1].map((k) => t8(56 + 8 * k, 24)); // 사막: 갈라진 땅
const GRASS = [0, 1, 2, 3].map((k) => t8(8 + 8 * k, 8)); // 들판: 풀
const DIRT = [0, 1, 2].map((k) => t8(56 + 8 * k, 8)); // 들판: 흙
const MUD = t8(16, 8); // 마을: 검은 흙
const PLANK = [0, 1, 2, 3].map((k) => t8(8 + 8 * k, 80)); // 마을: 나무 바닥
const PEBBLES: Rect[] = [[8, 9, 8, 7], [8, 17, 8, 7], [9, 27, 7, 5]]; // 사막 소품: 작은 돌
const DOOR_R: Rect = [8, 216, 8, 8]; // 마을 소품: 나무 문 (아래쪽 8줄)

// 소품 (칸보다 클 수 있다)
const DEAD_TREE: Rect[] = [[123, 38, 12, 18], [139, 38, 10, 18]]; // 들판 소품: 마른 덩굴나무
const TOMB: Rect[] = [[67, 16, 11, 13], [82, 16, 11, 13]]; // 들판 소품: 비석
const STALL_R: Rect = [107, 90, 18, 13]; // 마을 소품: 물건 올린 좌판
const CROP: (Rect | null)[] = [null, [114, 44, 6, 4], [121, 39, 7, 9], [129, 36, 7, 12]]; // 작물 0~3단계

// ───────── 벽: 건물 팩의 실내 벽 그림(윗면 띠·바깥 테두리·앞면)으로 이웃에 맞춰 잇는다 ─────────
// Minifantasy 실내 벽은 8px 두께 윗면 띠 + 그 아래 2칸 높이 앞면이다. 게임 벽은 한 칸 두께라,
// 팩 그림에서 윗면 띠 결(5줄)·바깥 테두리 두 줄(검정·밤색)·앞면 윗부분(3줄)을 잘라 칸마다 다시 짠다.
type WallStyle = { sheet: string; tex: [number, number]; face: [number, number]; outer: string; edge: string };
const WALL_STYLES: WallStyle[] = [
  { sheet: 'cityWalls', tex: [24, 10], face: [24, 16], outer: '#000000', edge: '#8e533e' }, // 0 Medieval City 반목조 회벽
  { sheet: 'cityWalls', tex: [168, 10], face: [168, 16], outer: '#000000', edge: '#8e533e' }, // 1 Medieval City 돌벽
  { sheet: 'wizWalls', tex: [32, 34], face: [32, 41], outer: '#000000', edge: '#5f504f' }, // 2 Wizards Academy 사암 벽돌
];
/** 건물마다 바깥 그림과 같은 팩의 벽: 영주 성(마을 회관)은 돌벽, 마법사 저택은 사암 벽돌, 나머지는 반목조 회벽 */
const wallStyleOf = (bid: number) => {
  const n = bid >= 0 ? B[bid]?.name : undefined;
  return n === '마을 회관' ? 1 : n === '마법사 저택' ? 2 : 0;
};
const isWall = (x: number, y: number) => x < 0 || y < 0 || x >= W || y >= H || tile[I(x, y)] === WALL;
const wallCache: Record<string, HTMLCanvasElement> = {};
const WALL_FRAMES: Rect[] = [
  [10, 184, 12, 7],
  [31, 184, 9, 8],
  [48, 184, 8, 8],
  [64, 184, 8, 8],
  [80, 184, 8, 6],
];

/** mask 비트: 1 = 위가 벽, 2 = 오른쪽, 4 = 아래, 8 = 왼쪽 */
function wallTile(mask: number, decor = 0, style = 0): HTMLCanvasElement {
  const key = `${mask}|${decor}|${style}`;
  if (wallCache[key]) return wallCache[key];
  const [c, g] = canvas(8, 8);
  const st = WALL_STYLES[style] ?? WALL_STYLES[0];
  const sheet = SHEET[st.sheet];
  const up = mask & 1;
  const right = mask & 2;
  const down = mask & 4;
  const left = mask & 8;
  const rect = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  // 윗면 띠 결: 팩 윗면 띠의 가운데 5줄을 위아래로 이어 칸을 채운다
  if (sheet) {
    g.drawImage(sheet, st.tex[0], st.tex[1], 8, 5, 0, 0, 8, 5);
    g.drawImage(sheet, st.tex[0], st.tex[1], 8, 3, 0, 5, 8, 3);
  } else rect(0, 0, 8, 8, '#edcba8');
  // 아래가 트였으면 앞면(세로 벽) 윗부분 3줄이 보인다
  if (!down && sheet) g.drawImage(sheet, st.face[0], st.face[1], 8, 3, 0, 5, 8, 3);
  // 벽이 이어지지 않는 쪽: 팩처럼 바깥 검은 선 + 안쪽 밤색 선
  if (!up) { rect(0, 0, 8, 1, st.outer); rect(left ? 0 : 1, 1, (right ? 8 : 7) - (left ? 0 : 1), 1, st.edge); }
  if (!left) { rect(0, 0, 1, 8, st.outer); rect(1, up ? 0 : 1, 1, down ? 8 : 4, st.edge); }
  if (!right) { rect(7, 0, 1, 8, st.outer); rect(6, up ? 0 : 1, 1, down ? 8 : 4, st.edge); }
  if (!down) rect(0, 7, 8, 1, st.outer);
  if (!down && decor === 1 && SHEET.towns) {
    // 실내 북쪽 벽 창문
    g.drawImage(SHEET.towns, 488, 96, 8, 8, 0, 1, 8, 6);
  } else if (!down && decor >= 2 && SHEET.townsProps) {
    const r = WALL_FRAMES[(decor - 2) % WALL_FRAMES.length];
    const dw = Math.min(6, r[2]);
    const dh = Math.min(5, r[3]);
    g.drawImage(SHEET.townsProps, r[0], r[1], r[2], r[3], Math.floor((8 - dw) / 2), 2, dw, dh);
  }
  return (wallCache[key] = c);
}

/** 8×8 양탄자 조각을 바닥 위에 얹는다 (9-slice 4px 테두리) */
function paintRug(g: CanvasRenderingContext2D, rc: number, mask: number) {
  const sheet = SHEET.towns2Props;
  if (!sheet) return;
  const y0 = 4 + (rc - 1) * 24;
  g.drawImage(sheet, 144, y0 + 4, 8, 8, 0, 0, 8, 8);
  const up = mask & 1, right = mask & 2, down = mask & 4, left = mask & 8;
  if (!up) g.drawImage(sheet, 128, y0, 8, 4, 0, 0, 8, 4);
  if (!down) g.drawImage(sheet, 128, y0 + 12, 8, 4, 0, 4, 8, 4);
  if (!left) g.drawImage(sheet, 124, y0 + 4, 4, 8, 0, 0, 4, 8);
  if (!right) g.drawImage(sheet, 136, y0 + 4, 4, 8, 4, 0, 4, 8);
  if (!up && !left) g.drawImage(sheet, 124, y0, 4, 4, 0, 0, 4, 4);
  if (!up && !right) g.drawImage(sheet, 136, y0, 4, 4, 4, 0, 4, 4);
  if (!down && !left) g.drawImage(sheet, 124, y0 + 12, 4, 4, 0, 4, 4, 4);
  if (!down && !right) g.drawImage(sheet, 136, y0 + 12, 4, 4, 4, 4, 4, 4);
}

// ───────── 바닥 ─────────
const groundCache = new Map<string, HTMLCanvasElement>();
let cachedGroundSeason: Season | null = null;
const propCache = new Map<string, HTMLCanvasElement>();

function syncGroundSeason() {
  const s = seasonOf(dayOf());
  if (cachedGroundSeason === s) return s;
  cachedGroundSeason = s;
  groundCache.clear();
  propCache.clear();
  return s;
}

/** 바닥 타일 하나 (+ 그 위에 얹는 작은 것) */
/**
 * 간 흙과 물 준 흙을 한눈에 가르게 그린다.
 * 간 흙(TILLED): 마른 흙빛 그대로, 밝은 두둑과 옅은 고랑 그림자만. 물을 준 것처럼 보이면 안 된다.
 * 물 준 흙(WATERED): 흙 전체가 짙게 젖고, 고랑이 더 깊고, 물기가 반짝인다.
 */
function drawSoil(g: CanvasRenderingContext2D, soil: number) {
  if (soil === WATERED) {
    g.fillStyle = 'rgba(34,20,14,.6)';
    g.fillRect(0, 0, 8, 8);
    g.fillStyle = 'rgba(16,9,5,.6)';
    g.fillRect(0, 3, 8, 1);
    g.fillRect(0, 7, 8, 1);
    g.fillStyle = 'rgba(170,190,215,.35)';
    g.fillRect(1, 2, 2, 1);
    g.fillRect(5, 6, 2, 1);
  } else if (soil >= TILLED) {
    g.fillStyle = 'rgba(255,228,175,.3)';
    g.fillRect(0, 2, 8, 1);
    g.fillRect(0, 6, 8, 1);
    g.fillStyle = 'rgba(80,48,24,.4)';
    g.fillRect(0, 3, 8, 1);
    g.fillRect(0, 7, 8, 1);
  }
}

// ───────── 밭 (Minifantasy Farm 밭 타일) ─────────
// 흙 세 벌(48,40·48,48·48,56)과 가장자리가 울퉁불퉁한 3×3 테두리(64,104부터, 가운데 빈칸).
// 테두리 그림의 풀은 투명하게 빼서, 밭 가장자리 밖으로는 그 밑 성 안 계절 풀밭(지도 그림)이 보이게 한다.
// 가장자리 칸은 빠진 쪽 테두리 타일을 통째로 쓴다. 폭이나 높이가 한 칸인 밭만 반씩(4px) 양쪽 테두리를 붙인다
const FARM_SOIL_Y = [40, 48, 56];
let farmEdge: HTMLCanvasElement | null = null;
function farmEdgeSheet(): HTMLCanvasElement | null {
  if (farmEdge) return farmEdge;
  if (!SHEET.farmTiles) return null;
  farmEdge = cut('farmTiles', [64, 104, 24, 24]);
  // 풀 색(초록) 픽셀은 투명하게 지운다
  const g = farmEdge.getContext('2d')!;
  const d = g.getImageData(0, 0, 24, 24);
  for (let k = 0; k < d.data.length; k += 4) if (d.data[k + 1] > d.data[k] + 20 && d.data[k + 1] > d.data[k + 2] + 20) d.data[k + 3] = 0;
  g.putImageData(d, 0, 0);
  return farmEdge;
}
export const isFieldTile = (t: number) => t === FIELD || t === HOME_FIELD || !!fieldDebris[t];
/** 이웃 밭 칸 (1 위, 2 오른, 4 아래, 8 왼) */
function fieldMask(i: number): number {
  const x = i % W;
  const y = (i / W) | 0;
  return (y > 0 && isFieldTile(tile[i - W]) ? 1 : 0) | (x + 1 < W && isFieldTile(tile[i + 1]) ? 2 : 0)
    | (y + 1 < H && isFieldTile(tile[i + W]) ? 4 : 0) | (x > 0 && isFieldTile(tile[i - 1]) ? 8 : 0);
}
/** 밭 칸 그림: 가장자리 밖은 투명. look = 0 그냥 밭, 1 간 흙, 2 물 준 흙, 3 버려진 밭 */
function farmFieldImg(i: number, look: number): HTMLCanvasElement {
  syncGroundSeason(); // 계절이 바뀌면 그림 상자를 비운다
  const mask = fieldMask(i);
  const v = vari[i] % 3;
  const key = `farmField-${mask}-${v}-${look}`;
  let c = groundCache.get(key);
  if (c) return c;
  const [cv, g] = canvas(8, 8);
  const soil = SHEET.farmTiles;
  const edge = farmEdgeSheet();
  if (soil && edge) {
    const up = mask & 1, right = mask & 2, down = mask & 4, left = mask & 8;
    for (const [qx, qy] of [[0, 0], [4, 0], [0, 4], [4, 4]]) {
      const cx = !left && (qx === 0 || right) ? 0 : !right && (qx === 4 || left) ? 2 : 1;
      const cy = !up && (qy === 0 || down) ? 0 : !down && (qy === 4 || up) ? 2 : 1;
      if (cx === 1 && cy === 1) g.drawImage(soil, 48 + qx, FARM_SOIL_Y[v] + qy, 4, 4, qx, qy, 4, 4);
      else g.drawImage(edge, cx * 8 + qx, cy * 8 + qy, 4, 4, qx, qy, 4, 4);
    }
  }
  // 흙 위에만 덧칠한다 (투명한 풀 자리는 그대로)
  g.globalCompositeOperation = 'source-atop';
  if (look === 1 || look === 2) drawSoil(g, look === 2 ? WATERED : TILLED);
  else if (look === 3) {
    g.fillStyle = 'rgba(196,170,120,.22)'; // 오래 버려져 마른 흙
    g.fillRect(0, 0, 8, 8);
  }
  g.globalCompositeOperation = 'source-over';
  c = cv;
  groundCache.set(key, c);
  return c;
}

/**
 * 밭 칸 그림에서 흙이 칠해진 테두리 안쪽 여백 [왼, 위, 오른, 아래] (그림 픽셀, 칸은 8).
 * 가장자리 칸은 바깥쪽 몇 픽셀이 투명(풀)이라, 작물 그림을 이 안쪽에서만 보이게 자를 때 쓴다 (render.ts standFieldProp).
 * 그림이 아직 없으면 0을 돌려준다
 */
const fieldInsetCache = new Map<string, [number, number, number, number]>();
export function fieldInset(i: number): [number, number, number, number] {
  const key = `${fieldMask(i)}-${vari[i] % 3}`;
  const hit = fieldInsetCache.get(key);
  if (hit) return hit;
  if (!SHEET.farmTiles || !farmEdgeSheet()) return [0, 0, 0, 0];
  const data = farmFieldImg(i, 0).getContext('2d')!.getImageData(0, 0, 8, 8).data;
  const solid = (x: number, y: number) => data[(y * 8 + x) * 4 + 3] > 0;
  const col = (x: number) => [0, 1, 2, 3, 4, 5, 6, 7].some((y) => solid(x, y));
  const row = (y: number) => [0, 1, 2, 3, 4, 5, 6, 7].some((x) => solid(x, y));
  let l = 0, t = 0, r = 0, b = 0;
  while (l < 8 && !col(l)) l++;
  while (r < 8 && !col(7 - r)) r++;
  while (t < 8 && !row(t)) t++;
  while (b < 8 && !row(7 - b)) b++;
  const inset: [number, number, number, number] = l >= 8 ? [0, 0, 0, 0] : [l, t, r, b];
  fieldInsetCache.set(key, inset);
  return inset;
}

function base(key: string, sheet: string, r: Rect, extra?: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const season = syncGroundSeason();
  let c = groundCache.get(key);
  if (!c) {
    c = cut(sheet, r);
    if (sheet === 'plains') c = calmGround(recolorSeason(c, season, true), season);
    if (extra) extra(c.getContext('2d')!);
    groundCache.set(key, c);
  }
  return c;
}

/** 작은 소품을 8×8 칸 아래 가운데에 얹는다 */
const putSmall = (sheet: string, r: Rect, col?: RGB) => (g: CanvasRenderingContext2D) => {
  let p = cut(sheet, r);
  if (col) p = tint(p, col, false);
  g.drawImage(p, Math.floor((8 - r[2]) / 2), 8 - r[3]);
};

/** 칸 i의 바닥 그림 (8×8) */
export function groundImg(i: number): HTMLCanvasElement {
  const t = tile[i];
  const v = vari[i];
  switch (t) {
    case WALL: {
      const x = i % W;
      const y = (i / W) | 0;
      return wallTile(
        (isWall(x, y - 1) ? 1 : 0) | (isWall(x + 1, y) ? 2 : 0) | (isWall(x, y + 1) ? 4 : 0) | (isWall(x - 1, y) ? 8 : 0),
        wallDecor[i],
        wallStyleOf(bidA[i]),
      );
    }
    case WILD:
      return v < 2 ? base('crack' + v, 'desert', CRACK[v]) : base('sand' + v, 'desert', SAND[v % 4]);
    case ROCK:
      return base('rock' + (v % 3), 'desert', SAND[v % 4], putSmall('desertProps', PEBBLES[v % 3]));
    case TREE:
      return base('sand' + (v % 4 + 2), 'desert', SAND[(v + 2) % 4]);
    case SOIL:
      return base('grass' + (v % 4), 'plains', GRASS[v % 4]);
    case GRAVE:
      return base('grass' + (v % 4), 'plains', GRASS[v % 4]);
    case FIELD_ROCK:
    case FIELD_WEEDS:
    case FIELD_STUMP:
      return farmFieldImg(i, 3);
    case WELL:
      return base('well', 'plains', DIRT[0], (g) => {
        g.fillStyle = '#52483e';
        g.fillRect(0, 2, 8, 5);
        g.fillStyle = '#baa68a';
        g.fillRect(1, 1, 6, 5);
        g.fillStyle = '#385368';
        g.fillRect(2, 2, 4, 2);
        g.fillStyle = '#82acaf';
        g.fillRect(3, 3, 2, 1);
      });
    case CREMATORIUM:
      return base('crematorium', 'plains', DIRT[1], (g) => {
        g.fillStyle = 'rgba(34,28,24,.55)';
        g.fillRect(0, 0, 8, 8);
        g.fillStyle = '#4e4844';
        g.fillRect(1, 5, 6, 2);
      });
    case HOME_FIELD:
    case FIELD:
      // Minifantasy Farm 밭 (farmFieldImg). 간 흙·물 준 흙은 그 위에 두둑·물기를 얹는다
      return farmFieldImg(i, farmSoil[i] === WATERED ? 2 : farmSoil[i] >= TILLED ? 1 : 0);
    case ROAD:
    case STALL:
      return base('dirt' + (v % 3), 'plains', DIRT[v % 3]);
    case BANK:
      return base('mud', 'towns', MUD);
    case FLOOR: {
      const b = bidA[i];
      const fs = b >= 0 ? floorStyle[b] : 0;
      const rc = rug[i];
      const x = i % W;
      const y = (i / W) | 0;
      const rMask = rc
        ? ((y > 0 && rug[i - W] === rc ? 1 : 0) | (x + 1 < W && rug[i + 1] === rc ? 2 : 0) | (y + 1 < H && rug[i + W] === rc ? 4 : 0) | (x > 0 && rug[i - 1] === rc ? 8 : 0))
        : 0;
      const useWiz = fs === 3 && SHEET.wizFloor;
      const useCity = !useWiz && SHEET.cityFloor;
      const sheet = useWiz ? 'wizFloor' : useCity ? 'cityFloor' : 'towns';
      const rect: Rect = useWiz
        ? [216 + (v % 2) * 8, 192 + ((v >> 1) % 2) * 8, 8, 8]
        : useCity
          ? [fs === 2 ? 176 + (v % 2) * 8 : 24 + (v % 2) * 8, 48 + ((v >> 1) % 2) * 8, 8, 8]
          : PLANK[v % 4];
      return base(`floor-${fs}-${v % 4}-${rc}-${rMask}`, sheet, rect, rc ? (g) => paintRug(g, rc, rMask) : undefined);
    }
    case DOOR: {
      const dhp = G.doorHp[i] ?? DOOR_MAX_HP;
      if (dhp <= 0) {
        return base('door-broken', 'towns', PLANK[0], (g) => {
          g.fillStyle = '#4e3422';
          g.fillRect(0, 0, 2, 3);
          g.fillRect(6, 5, 2, 3);
          g.fillStyle = '#2d1c12';
          g.fillRect(2, 2, 1, 1);
          g.fillRect(5, 6, 1, 1);
        });
      }
      if (dhp < DOOR_MAX_HP) {
        return base('door-damaged', 'towns', PLANK[0], (g) => {
          putSmall('townsProps', DOOR_R)(g);
          g.fillStyle = 'rgba(40,16,8,.65)';
          g.fillRect(2, 2, 1, 4);
          g.fillRect(4, 3, 2, 1);
        });
      }
      return base('door', 'towns', PLANK[0], putSmall('townsProps', DOOR_R));
    }
    case STONE:
      // 보온석 더미: 낮의 볕을 머금은 붉은 돌
      return base('stone' + (v % 2), 'towns', PLANK[v % 4], putSmall('desertProps', PEBBLES[v % 2], [232, 96, 52]));
  }
  return base('sand0', 'desert', SAND[0]);
}

// ───────── 소품 ─────────
const prop = (key: string, sheet: string, r: Rect) => {
  const season = syncGroundSeason();
  let c = propCache.get(key);
  if (!c) {
    c = cut(sheet, r);
    if (sheet === 'plainsProps') c = recolorSeason(c, season, false);
    propCache.set(key, c);
  }
  return c;
};

/** 주인공 집 아래 큰 바위와 성 밖 돌 광맥 (desert_props 큰 바위 15×13). 뾰족한 장식 바위와 헷갈리지 않게 돌이 나오는 바위는 늘 이 둥근 그림이다. 깨진 뒤에는 작은 돌무더기 (render.ts가 그린다) */
export const boulderImg = (broken: boolean) => prop(broken ? 'boulderRubble' : 'boulder', 'desertProps', broken ? [8, 8, 8, 8] : [8, 59, 15, 13]);
/** 주인공 집 아래 풀 (plains_props 풀 포기 8×5, 계절 색). 뜯긴 자리는 작은 싹 */
export const grassImg = (picked: boolean) => prop(picked ? 'grassPicked' : 'grassTuft', 'plainsProps', picked ? [89, 52, 4, 4] : [80, 51, 8, 5]);

/** 칸 i 위에 세우는 소품 (없으면 null). 칸 아래 가운데에 맞춰 그린다 */
export function propImg(i: number): HTMLCanvasElement | null {
  const t = tile[i];
  const v = vari[i];
  if (t === FIELD_ROCK) return prop('fieldRock', 'desertProps', [8, 47, 15, 11]);
  if (t === FIELD_WEEDS) return prop('fieldWeeds', 'plainsProps', [96, 46, 16, 11]);
  if (t === FIELD_STUMP) return prop('fieldStump', 'plainsProps', [159, 21, 12, 7]);
  if (t === TREE) {
    // 덩굴나무를 마른 갈색으로 물들인다 (미다스 이전부터 서 있던 죽은 나무)
    const key = 'tree' + (v % 2);
    let c = propCache.get(key);
    if (!c) propCache.set(key, (c = tint(cut('plainsProps', DEAD_TREE[v % 2]), [150, 112, 76], false)));
    return c;
  }
  if (t === GRAVE) return prop('tomb' + (v % 2), 'plainsProps', TOMB[v % 2]);
  if (t === CREMATORIUM) {
    const lit = (G.crematorUntil ?? -1) > G.mins;
    const key = lit ? 'crematoriumLit' : 'crematoriumIdle';
    let c = propCache.get(key);
    if (!c) {
      c = darken(cut('townsProps', [35, 120, 18, 24]), 0.88);
      const g = c.getContext('2d')!;
      if (lit) {
        g.fillStyle = '#ff6d1f';
        g.fillRect(6, 17, 6, 4);
        g.fillStyle = '#ffd25a';
        g.fillRect(7, 18, 4, 2);
      } else {
        g.fillStyle = '#241e1b';
        g.fillRect(6, 17, 6, 4);
      }
      propCache.set(key, c);
    }
    return c;
  }
  if (t === STALL) return prop('stall', 'townsProps', STALL_R);
  const planted = t === HOME_FIELD || t === FIELD ? cropAt(i) : null;
  if (planted) {
    // 다 자란 하늘줄기는 구름까지 뻗은 긴 줄기로 그린다
    if (planted.sky && plantStage[i] >= ripeStageOf(planted)) return skyStalkImg(planted);
    // 한 몸이 된 큰 작물: 왼쪽 아래 칸에서 두 칸 너비로 한 번만 그린다 (render.ts가 반 칸 오른쪽으로 민다)
    const big = bigPlantOf(i);
    if (big >= 0) return i === big + W ? bigGourdImg() : null;
    // 하룻밤 씨앗(-1)은 막 뿌린 씨앗 그림으로 보인다
    const s = planted.sprite;
    // 그림 수가 자라는 날보다 적은 작물(한 계절 작물)은 성장도를 그림 수에 비율로 나눈다 (map/crops.ts growthFrame)
    const x = s.growthX[growthFrame(planted, plantStage[i])];
    const key = `plant${x},${s.y}`;
    // 시든 작물은 누렇게, 말라 죽은 작물은 갈색으로 물들인다
    const look = isDead(i) ? 'dead' : isWilted(i) ? 'wilt' : '';
    if (!look) return prop(key, s.sheet, [x, s.y, s.width, s.height]);
    let c = propCache.get(key + look);
    if (!c) propCache.set(key + look, (c = tint(cut(s.sheet, [x, s.y, s.width, s.height]), look === 'dead' ? [112, 80, 52] : [176, 150, 78], false)));
    return c;
  }
  if (t === FIELD) {
    const r = CROP[crop[i]];
    return r ? prop('crop' + crop[i], 'crops', r) : null;
  }
  return null;
}

/** 큰 한몸박 (16×16, 밭 2×2칸): 박 넷이 살을 맞대고 붙은 자국이 남아 있다 */
const BIG_GOURD = [
  '.......kk.......',
  '......kgGk......',
  '...kkkkggkkkk...',
  '..kaabbkkbaabk..',
  '.kaabbbckbaabbk.',
  'kaabbbbckbabbbck',
  'kabbbbcckbbbbbck',
  'kabbbbckkcbbbcck',
  'kcbbcckaakccccdk',
  'kkcckkaabbkkcckk',
  'kaakkaabbbckkbbk',
  'kabbkabbbbckbbck',
  'kbbbkabbbcckbbck',
  'kcbbckbbcckbbcdk',
  '.kcccckcckcccdk.',
  '..kkkkkkkkkkkk..',
];
const BIG_GOURD_COLOR: Record<string, string> = { k: '#2a2118', a: '#f7efcf', b: '#e3d39c', c: '#bfa568', d: '#94794a', g: '#3f7a35', G: '#69a84a' };
function bigGourdImg(): HTMLCanvasElement {
  const hit = propCache.get('bigGourd');
  if (hit) return hit;
  const [cv, g] = canvas(16, 16);
  BIG_GOURD.forEach((row, y) => [...row].forEach((p, x) => {
    if (p === '.') return;
    g.fillStyle = BIG_GOURD_COLOR[p];
    g.fillRect(x, y, 1, 1);
  }));
  propCache.set('bigGourd', cv);
  return cv;
}

/** 칸 i의 작물이 다 자란 하늘줄기인지 (구름까지 뻗어 밭 밖으로 넘쳐야 하는 그림) */
export function isSkyStalk(i: number): boolean {
  const c = cropAt(i);
  return !!c?.sky && plantStage[i] >= ripeStageOf(c);
}

/** 다 자란 하늘줄기: 맨 아래는 작물 그림, 그 위로 잎 달린 줄기가 위로 뻗고 꼭대기는 구름에 묻힌다 */
const SKY_STALK_H = 15; // 칸
function skyStalkImg(c: Crop): HTMLCanvasElement {
  const key = 'skyStalkTall';
  const img = propCache.get(key);
  if (img) return img;
  const s = c.sprite;
  const h = SKY_STALK_H * 8;
  const [cv, g] = canvas(16, h);
  g.drawImage(cut(s.sheet, [s.growthX[s.growthX.length - 1], s.y, s.width, s.height]), 4, h - 16);
  for (let y = h - 12; y >= 6; y--) {
    const sway = Math.round(Math.sin(y / 9) * 1.5);
    g.fillStyle = y % 5 === 0 ? '#3f8f86' : '#4fa79a';
    g.fillRect(7 + sway, y, 2, 1);
    if (y % 9 === 0) {
      // 잎: 양쪽으로 번갈아
      const left = (y / 9) % 2 === 0;
      g.fillStyle = '#6cc4a8';
      g.fillRect(left ? 4 + sway : 9 + sway, y - 1, 3, 1);
      g.fillRect(left ? 3 + sway : 11 + sway, y - 2, 2, 1);
    }
  }
  // 꼭대기 구름
  g.fillStyle = 'rgba(236,244,255,0.92)';
  for (const [x, y, w] of [[2, 4, 12], [0, 6, 16], [3, 2, 8], [1, 8, 14]] as const) g.fillRect(x, y, w, 2);
  propCache.set(key, cv);
  return cv;
}

// ───────── 흔적 ─────────
const decalCache: Record<string, HTMLCanvasElement> = {};

/** 핏자국: 8×8에 붉은 점 몇 개 (그림이 아니라 직접 찍는다) */
function blood(v: number): HTMLCanvasElement {
  const [c, g] = canvas(8, 8);
  const pts = [[2, 3], [3, 3], [4, 4], [5, 2], [3, 5], [6, 5], [1, 6], [4, 6]];
  pts.forEach(([x, y], k) => {
    if ((k + v) % 3 === 2) return;
    g.fillStyle = k % 2 ? '#781212' : '#600e0e';
    g.fillRect(x, y, 1, 1);
  });
  return c;
}

/** 시체를 태운 자리: 검게 그을린 땅과 흰 재 */
function ash(v: number): HTMLCanvasElement {
  const [c, g] = canvas(8, 8);
  for (let y = 1; y < 7; y++) {
    for (let x = 1; x < 7; x++) {
      const d = Math.hypot(x - 3.5, y - 3.5);
      if (d > 3 || (x * 7 + y * 3 + v) % 5 === 0) continue;
      g.fillStyle = d < 1.6 ? ((x + y + v) % 3 ? '#2a2622' : '#8a8680') : '#3c3630';
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

/** 소란 뒤 부서진 상자: 무너진 상자, 비스듬히 선 널빤지, 쏟아진 곡식 */
function brokenCrate(v: number): HTMLCanvasElement {
  const [c, g] = canvas(8, 8);
  g.fillStyle = '#6b4a2a';
  g.fillRect(1, 4, 4, 2);
  g.fillStyle = '#8a6438';
  g.fillRect(1, 4, 4, 1);
  g.fillRect(5 - v, 2, 1, 3);
  g.fillRect(6, 6, 2, 1);
  g.fillStyle = '#d8c48a';
  for (const [x, y] of [[2, 6], [4, 6], [5, 7], [3, 7], [6, 5]]) g.fillRect(x, y, 1, 1);
  return c;
}

/** 부서진 문을 덧댄 자국: 새 판자 두 장과 못, 떨어진 나뭇조각 */
function repairMark(): HTMLCanvasElement {
  const [c, g] = canvas(8, 8);
  g.fillStyle = '#c9a26a';
  g.fillRect(1, 2, 6, 1);
  g.fillRect(1, 5, 6, 1);
  g.fillStyle = '#9c7a48';
  g.fillRect(1, 3, 6, 1);
  g.fillRect(1, 6, 6, 1);
  g.fillStyle = '#3a3a40';
  for (const [x, y] of [[1, 2], [6, 2], [1, 5], [6, 5]]) g.fillRect(x, y, 1, 1);
  g.fillStyle = '#5a4630';
  g.fillRect(3, 7, 2, 1);
  return c;
}

/**
 * 흔적 그림. 핏자국은 8×8, 사체와 껍데기는 32×32 프레임 (짐승 그림과 같은 자리에 맞춘다).
 * frame = true면 32×32 프레임이다.
 */
export function decalImg(k: string, i: number): { img: HTMLCanvasElement; frame: boolean } {
  if (k === 'crate') {
    const key = 'crate' + (i % 2);
    return { img: decalCache[key] || (decalCache[key] = brokenCrate(i % 2)), frame: false };
  }
  if (k === 'repair') return { img: decalCache.repair || (decalCache.repair = repairMark()), frame: false };
  if (k === 'ash') {
    const key = 'ash' + (i % 2);
    return { img: decalCache[key] || (decalCache[key] = ash(i % 2)), frame: false };
  }
  if (k === 'blood') {
    const key = 'blood' + (i % 2);
    return { img: decalCache[key] || (decalCache[key] = blood(i % 2)), frame: false };
  }
  if (k === 'dog') {
    // 하이에나 쓰러지는 그림의 마지막 프레임
    if (!decalCache.dog) decalCache.dog = cut('hyena_die', [256, 0, 32, 32]);
    return { img: decalCache.dog, frame: true };
  }
  if (k === 'bear' || k === 'snake' || k === 'moose' || k === 'fox' || k === 'badger' || k === 'squirrel') {
    if (!decalCache[k]) {
      const sheet = SHEET[`${k}_die`];
      const lastX = sheet ? Math.max(0, sheet.width - 32) : 0;
      const frame = cut(`${k}_die`, [lastX, 0, 32, 32]);
      decalCache[k] = k === 'bear' ? tint(frame, [145, 95, 58]) : frame;
    }
    return { img: decalCache[k], frame: true };
  }
  // 뒤틀린 자의 껍데기: 기는 뒤틀린 자 그림을 잿빛으로 비운다
  if (!decalCache.shell) decalCache.shell = darken(recolor(cut('stalker_idle', [0, 0, 32, 32]), (r, g, b) => {
    const l = (r + g + b) / 3;
    return [l * 0.9 + 40, l * 0.9 + 38, l * 0.9 + 36];
  }), 0.75);
  return { img: decalCache.shell, frame: true };
}
