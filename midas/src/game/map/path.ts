// 길찾기와 거리.

import { H, I, W, pass, tile, warpIn, warpOut } from './map';
import { isClosedDoorTile } from './doors';
import { DOOR, FLOOR, SOIL, WALL, WILD } from './tiles';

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
    const warpTo = warpIn.get(c) ?? warpOut.get(c);
    if (warpTo) {
      const [wx, wy] = warpTo;
      const wi = I(wx, wy);
      if ((wi === t || pf(wx, wy)) && prev[wi] === -1) {
        prev[wi] = c;
        q.push(wi);
      }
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

// ───────── 길 우선 가중치 탐색 (평소 이동용) ─────────
// bfs는 흙길과 빈 풀밭을 똑같이 1로 쳐서, 주민이 큰길·광장을 두고 건물 뒤 풀밭을 가로질렀다.
// 평소 일과 이동은 풀밭(SOIL·WILD)을 3, 나머지(흙길·광장 돌바닥·실내 바닥·문·밭 등)를 1로 쳐서 길을 따라가게 한다.
// 한 걸음 비용이 1~3뿐이라 우선순위 큐 대신 버킷 4개를 돌려 쓰는 Dial 방식으로 충분하다(비용 d인 칸은 버킷 d % 4).
// 비상 이동(도망·대피·추격·적)은 반응이 늦어지지 않게 그대로 bfs를 쓴다.

/** 칸에 들어갈 때 드는 비용 */
export const stepCost = (i: number) => (tile[i] === SOIL || tile[i] === WILD ? 3 : 1);

const N = W * H;
const dist = new Int32Array(N);
const prevC = new Int32Array(N);
const mark = new Int32Array(N); // 이번 탐색에서 dist가 유효한 칸 (회차 번호로 표시해 매번 지우지 않는다)
let round = 0;
const buckets: number[][] = [[], [], [], []];

/**
 * 가중치 최단 경로: (sx,sy) → (tx,ty). 돌려주는 값과 pf 규칙은 bfs와 같다.
 * 같은 입력이면 늘 같은 길이 나온다 (탐색 순서가 고정이라 난수가 없다).
 */
export function roadPath(sx: number, sy: number, tx: number, ty: number, pf = pass): number[] | null {
  pathSearches++;
  if (sx === tx && sy === ty) return [];
  round++;
  const s = I(sx, sy);
  const t = I(tx, ty);
  for (const b of buckets) b.length = 0;
  mark[s] = round;
  dist[s] = 0;
  prevC[s] = s;
  buckets[0].push(s);
  let cur = 0;
  let empty = 0;
  let found = false;
  while (empty < 4 && !found) {
    const b = buckets[cur & 3];
    if (!b.length) { empty++; cur++; continue; }
    empty = 0;
    // 비용이 1 이상이라 지금 버킷을 도는 동안 같은 버킷에 새 칸이 들어오지 않는다
    for (let k = 0; k < b.length; k++) {
      const c = b[k];
      if (dist[c] !== cur) continue; // 더 싼 길로 이미 다시 넣은 칸
      if (c === t) { found = true; break; }
      const cx = c % W;
      const cy = (c / W) | 0;
      for (const [dx, dy] of D4) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = I(nx, ny);
        const goal = ni === t;
        if (!goal && !pf(nx, ny)) continue;
        const nd = cur + (goal ? 1 : stepCost(ni));
        if (mark[ni] === round && dist[ni] <= nd) continue;
        mark[ni] = round;
        dist[ni] = nd;
        prevC[ni] = c;
        buckets[nd & 3].push(ni);
      }
      const warpTo = warpIn.get(c) ?? warpOut.get(c);
      if (warpTo) {
        const [wx, wy] = warpTo;
        const wi = I(wx, wy);
        const goal = wi === t;
        if (goal || pf(wx, wy)) {
          const nd = cur + 1;
          if (!(mark[wi] === round && dist[wi] <= nd)) {
            mark[wi] = round;
            dist[wi] = nd;
            prevC[wi] = c;
            buckets[nd & 3].push(wi);
          }
        }
      }
    }
    b.length = 0;
    cur++;
  }
  if (mark[t] !== round) return null;
  const p: number[] = [];
  for (let c = t; c !== s; c = prevC[c]) p.push(c);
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
