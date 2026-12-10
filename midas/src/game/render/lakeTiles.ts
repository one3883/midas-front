// 서쪽 호수 바닥: Aquatic Adventures의 Forgotten Plains 물 타일로 다시 깐다.
//
// 지도(tmx)에는 호수가 밋밋한 물 두 장으로만 칠해져 있다. 그림만 바꾸고 칸의 성질(LAKE)은 그대로 둔다.
//   물가에 붙은 칸   → 풀·흙 기슭이 둘린 얕은 물 (기슭 타일)
//   물가에서 3칸 안쪽 → 얕은 물에서 중간 물로 넘어가는 타일
//   물가에서 5칸 안쪽 → 중간 물에서 깊은 물로 넘어가는 타일
// 세 가지 모두 시트에서 같은 모양으로 놓여 있다: 3×3 테두리 + 그 아래 2×2 안쪽 모서리.
// 물결은 두 장(오른쪽으로 6칸 떨어진 곳이 둘째 장)이라 시간이 지나면 번갈아 바꾼다.

import { H, I, W, moatCells, tile } from '../map/map';
import { LAKE } from '../map/tiles';

/** 시트 (public/assets/minifantasy/world/lake_plains.png, 200×416, 8×8 칸 25열) */
export const LAKE_SHEET = 'lake-plains';
export const LAKE_SHEET_URL = 'assets/minifantasy/world/lake_plains.png';
const COLS = 25;
const ROWS = 52;
const FRAME2 = 6; // 둘째 물결 장은 오른쪽으로 6칸

/** 블록 왼쪽 위 칸 (열, 줄) */
const SHORE: [number, number] = [4, 16]; // 풀밭 기슭 + 얕은 물
const SHALLOW_TO_MEDIUM: [number, number] = [4, 23];
const MEDIUM_TO_DEEP: [number, number] = [4, 37];

const lake = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && tile[I(x, y)] === LAKE;

/** 물가까지의 거리 (체비쇼프, 물가에 붙은 칸 = 1) */
function depthMap(): Uint8Array {
  const d = new Uint8Array(W * H);
  const q: number[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!lake(x, y)) continue;
      let edge = false;
      for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) if (!lake(x + dx, y + dy)) edge = true;
      if (edge) {
        d[I(x, y)] = 1;
        q.push(I(x, y));
      }
    }
  }
  for (let k = 0; k < q.length; k++) {
    const c = q[k];
    const cx = c % W;
    const cy = (c / W) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!lake(nx, ny) || d[I(nx, ny)]) continue;
        d[I(nx, ny)] = d[c] + 1;
        q.push(I(nx, ny));
      }
    }
  }
  return d;
}

/** 3×3 + 2×2 블록에서 이웃 모양에 맞는 칸 (열, 줄) */
function autotile(inside: (x: number, y: number) => boolean, x: number, y: number, [c0, r0]: [number, number]): [number, number] {
  const n = inside(x, y - 1);
  const s = inside(x, y + 1);
  const w = inside(x - 1, y);
  const e = inside(x + 1, y);
  if (!n && !w) return [c0, r0];
  if (!n && !e) return [c0 + 2, r0];
  if (!s && !w) return [c0, r0 + 2];
  if (!s && !e) return [c0 + 2, r0 + 2];
  if (!n) return [c0 + 1, r0];
  if (!s) return [c0 + 1, r0 + 2];
  if (!w) return [c0, r0 + 1];
  if (!e) return [c0 + 2, r0 + 1];
  if (!inside(x - 1, y - 1)) return [c0, r0 + 3];
  if (!inside(x + 1, y - 1)) return [c0 + 1, r0 + 3];
  if (!inside(x - 1, y + 1)) return [c0, r0 + 4];
  if (!inside(x + 1, y + 1)) return [c0 + 1, r0 + 4];
  return [c0 + 1, r0 + 1];
}

/** 호수 칸마다 시트 안 타일 번호(0부터, 첫째 물결 장). 호수가 아닌 칸은 -1 */
export function lakeTileIds(): Int32Array {
  const d = depthMap();
  const medium = (x: number, y: number) => lake(x, y) && d[I(x, y)] >= 3;
  const deep = (x: number, y: number) => lake(x, y) && d[I(x, y)] >= 5;
  const ids = new Int32Array(W * H).fill(-1);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!lake(x, y) || moatCells.has(I(x, y))) continue; // 해자는 성 완성본 그림 그대로
      const depth = d[I(x, y)];
      const [cx, cy] = depth >= 5 ? autotile(deep, x, y, MEDIUM_TO_DEEP) : depth >= 3 ? autotile(medium, x, y, SHALLOW_TO_MEDIUM) : autotile(lake, x, y, SHORE);
      ids[I(x, y)] = cy * COLS + cx;
    }
  }
  return ids;
}

/** 둘째 물결 장의 타일 번호 */
export const secondFrame = (id: number) => id + FRAME2;

/** Phaser 타일맵에 넣을 타일셋 정보 */
export function lakeTileset(firstgid: number) {
  return {
    name: LAKE_SHEET, firstgid, columns: COLS, tilecount: COLS * ROWS, tilewidth: 8, tileheight: 8, margin: 0, spacing: 0,
    image: LAKE_SHEET_URL, imagewidth: COLS * 8, imageheight: ROWS * 8,
  };
}
