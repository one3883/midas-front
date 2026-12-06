// 길찾기와 거리.

import { H, I, W, pass, tile } from './map';
import { isClosedDoorTile } from './doors';
import { DOOR, FLOOR, WALL } from './tiles';

/** 상하좌우 4방향 */
export const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** 대각선까지 8방향 */
export const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export let pathSearches = 0;

/**
 * 너비 우선 탐색(BFS)으로 (sx,sy) → (tx,ty) 최단 경로를 찾는다.
 * 돌려주는 값: 밟을 칸 번호 배열 (출발 칸 제외). 길이 없으면 null.
 * pf = 지나갈 수 있는 칸인지 판단하는 함수. 도착 칸은 못 지나가는 칸이어도 들어간다 (문, 사람 자리 등).
 */
export function bfs(sx: number, sy: number, tx: number, ty: number, pf = pass): number[] | null {
  pathSearches++;
  if (sx === tx && sy === ty) return [];
  const prev = new Int32Array(W * H).fill(-1); // 각 칸에 어디서 왔는지 기록
  const s = I(sx, sy);
  const t = I(tx, ty);
  const q = [s];
  prev[s] = s;
  let h = 0;
  while (h < q.length) {
    const c = q[h++];
    if (c === t) break;
    const cx = c % W;
    const cy = (c / W) | 0;
    for (const [dx, dy] of D4) {
      const nx = cx + dx;
      const ny = cy + dy;
      const ni = I(nx, ny);
      if (!(nx === tx && ny === ty) && !pf(nx, ny)) continue;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev[ni] !== -1) continue;
      prev[ni] = c;
      q.push(ni);
    }
  }
  if (prev[t] === -1) return null;
  // 도착 칸에서 거꾸로 따라가며 경로를 만든다
  const p: number[] = [];
  let c = t;
  while (c !== s) {
    p.push(c);
    c = prev[c];
  }
  return p.reverse();
}

/**
 * (x0,y0)에서 (x1,y1)까지 시선이 트였는지 (브레젠험 직선).
 * 사이에 벽이 있으면 막힌다. 양 끝 칸은 검사하지 않는다.
 */
export function clearLine(x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  while (!(x === x1 && y === y1)) {
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
    if (x === x1 && y === y1) break;
    if (tile[I(x, y)] === WALL || isClosedDoorTile(x, y)) return false;
  }
  return true;
}

/** 체비쇼프 거리: 대각선도 1칸으로 치는 거리 */
export const cheb = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** 한 걸음 이동 가능 여부: 대각선 이동 시 양옆 직교 칸 중 하나라도 막혀 있거나 문 없이 실내·실외를 건너뛰면 금지 */
export function canStep(fx: number, fy: number, tx: number, ty: number, pf: (x: number, y: number) => boolean = pass): boolean {
  if (tx < 0 || ty < 0 || tx >= W || ty >= H || !pf(tx, ty)) return false;
  const dx = tx - fx;
  const dy = ty - fy;
  if (dx !== 0 && dy !== 0) {
    if (!pf(fx + dx, fy) || !pf(fx, fy + dy)) return false;
  }
  const ft = tile[I(fx, fy)];
  const tt = tile[I(tx, ty)];
  if ((ft === FLOOR) !== (tt === FLOOR) && ft !== DOOR && tt !== DOOR) return false;
  return true;
}
