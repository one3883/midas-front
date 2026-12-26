// 상단이 온 날 광장에 서는 짐수레와 물건 양탄자 (2026-12-27). 상단은 visitors.ts caravan()이 부른다.
// 무역주 상인이 제 자리에 닿으면 수레가 서고(Npc.wagon), 떠나는 길에 오르거나 상인이 사라지면 없어진다.
// 수레가 선 동안만 그 칸이 막힌다. 난수를 쓰지 않는다. 그림은 render/mana.ts.

import { G } from '../core/state';
import type { Npc, Pos } from '../core/types';
import { I, setLiveBlock } from '../map/map';
import { P } from '../player/player';

/** 막는 네모 (분수 남서쪽 광장, 초안 22의 '상인 마차') */
export const WAGON = { x: 141, y: 128, w: 5, h: 3 } as const;
/** 물건을 늘어놓는 양탄자. 막지 않는다 */
export const WARES = { x: 146, y: 127, w: 5, h: 5 } as const;
/** 상인이 양탄자 위에서 파는 자리와 호위가 서는 자리 */
export const SELL_SPOT: Pos = [148, 129];
export const ESCORT_SPOTS: Pos[] = [[141, 131], [145, 131], [146, 132], [151, 131]];

const CELLS: Pos[] = Array.from({ length: WAGON.w * WAGON.h }, (_, k) => [WAGON.x + (k % WAGON.w), WAGON.y + Math.floor(k / WAGON.w)]);
const trader = (n: Npc) => n.job === '무역주 상인' && !!n.outsider && !n.roadRole;

export const wagonHere = () => G.npcs.some((n) => n.wagon);

/** 매 턴 (world.ts) */
export function wagonTurn() {
  for (const n of G.npcs) {
    if (!trader(n)) continue;
    if (n.key === 'exitW') delete n.wagon;
    else if (!n.wagon && n.key?.startsWith('cv') && !wagonHere() && Math.abs(n.x - SELL_SPOT[0]) + Math.abs(n.y - SELL_SPOT[1]) <= 1) {
      // 선 사람을 깔지 않게, 자리가 빌 때까지 기다린다
      const cells = new Set(CELLS.map(([x, y]) => I(x, y)));
      if (![P, ...G.npcs, ...G.foes].some((u) => cells.has(I(u.x, u.y)))) n.wagon = true;
    }
  }
  setLiveBlock('wagon', wagonHere() ? CELLS : []);
}
