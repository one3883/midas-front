// 전투용 칸 계산: 누가 어느 칸에 있는지, 어디까지 걸어갈 수 있는지, 사거리 안인지.

import { G } from '../core/state';
import type { Foe, Person } from '../core/types';
import { H, I, W, epass, moatCells, pass, tile } from '../map/map';
import { D8, cheb, clearLine } from '../map/path';
import { LAKE } from '../map/tiles';
import { P } from '../player/player';

type Spot = { x: number; y: number };

/** (x, y)에 서 있는 유닛 (except는 빼고) */
export function unitAt(x: number, y: number, except?: Person | Foe): Person | Foe | undefined {
  if (!P.gone && P !== except && P.x === x && P.y === y) return P;
  return G.foes.find((f) => f !== except && f.x === x && f.y === y) ?? G.npcs.find((n) => n !== except && n.x === x && n.y === y);
}

const isLake = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && tile[I(x, y)] === LAKE;

/**
 * 이 유닛이 걸어 들어갈 수 있는 땅인지 (짐승·뒤틀린 자는 건물에 못 들어간다).
 * 호수 생물은 호수 칸만, 주인공은 성 밖 호수에도 헤엄쳐 들어간다(성 안 물은 막는다). 마을 사람은 헤엄치지 않는다
 */
export const walkable = (ref: Person | Foe, x: number, y: number) =>
  'kind' in ref ? (ref.aquatic ? isLake(x, y) : epass(x, y)) : ref === P ? pass(x, y) || (isLake(x, y) && (!moatCells.has(I(x, y)) || isLake(P.x, P.y))) : pass(x, y);

export interface ReachInfo {
  cost: number; // 몇 걸음
  prev: number; // 어느 칸에서 왔는지 (-1 = 출발점)
}

/**
 * 이번 차례에 갈 수 있는 칸들 (8방향, 한 칸 = 1걸음, 다른 유닛이 선 칸은 못 지나간다).
 * 너비 우선 탐색이라 먼저 찾은 길이 가장 짧은 길이다.
 */
export function reachable(ref: Person | Foe, maxSteps: number): Map<number, ReachInfo> {
  const start = I(ref.x, ref.y);
  const out = new Map<number, ReachInfo>([[start, { cost: 0, prev: -1 }]]);
  const q = [start];
  while (q.length) {
    const c = q.shift()!;
    const cost = out.get(c)!.cost;
    if (cost >= maxSteps) continue;
    const cx = c % W;
    const cy = (c / W) | 0;
    for (const [dx, dy] of D8) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = I(nx, ny);
      if (out.has(ni)) continue;
      if (!walkable(ref, nx, ny) || unitAt(nx, ny, ref)) continue;
      out.set(ni, { cost: cost + 1, prev: c });
      q.push(ni);
    }
  }
  return out;
}

/** reachable 결과에서 target 칸까지 밟을 칸들 (출발 칸 제외) */
export function pathTo(reach: Map<number, ReachInfo>, target: number): number[] {
  const p: number[] = [];
  let c = target;
  while (reach.get(c)!.prev !== -1) {
    p.push(c);
    c = reach.get(c)!.prev;
  }
  return p.reverse();
}

/** from에서 to가 사거리 안인지. 붙어 있으면 언제나, 떨어져 있으면 벽에 막히지 않아야 한다 */
export function inRange(from: Spot, to: Spot, range: number): boolean {
  const d = cheb(from, to);
  if (d > range) return false;
  return d <= 1 || clearLine(from.x, from.y, to.x, to.y);
}
