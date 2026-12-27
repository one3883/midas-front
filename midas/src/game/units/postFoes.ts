// 남서 구역을 지키는 적(Foe.post)의 한 턴 (구역은 postZones.ts). 우연(chance·rpick)을 쓰지 않는다.
import { G } from '../core/state';
import { hash01 } from '../core/random';
import type { Foe } from '../core/types';
import { foeAttack } from '../combat/fieldCombat';
import { I, W } from '../map/map';
import { bfs, cheb, clearLine } from '../map/path';
import { P } from '../player/player';
import { foeFightTurn, partyFights, wornBy } from './questFight';
import { inZone, postRoused, postSpec } from './postZones';

/** among = 자리를 비켜 줄 적들 (관전에서만 보이는 적은 G.foes에 없다: village/southwestPosts.ts watchFoes) */
export function postFoeStep(f: Foe, among: readonly Foe[] = G.foes) {
  if (partyFights(f)) { // 토벌대와 싸우는 동안 (units/questFight.ts)
    f.hp = Math.max(1, Math.round(f.max * wornBy(f)));
    return foeFightTurn(f, !!f.gate, (x, y) => inZone(f, x, y));
  }
  const free = (x: number, y: number) => inZone(f, x, y) && !(x === P.x && y === P.y) && !among.some((o) => o !== f && o.x === x && o.y === y);
  if (postRoused(f)) {
    f.facing = [Math.sign(P.x - f.x), Math.sign(P.y - f.y)];
    if (cheb(f, P) <= 1) return foeAttack(f, P);
    if (cheb(f, P) > f.sight || !clearLine(f.x, f.y, P.x, P.y)) return;
    const next = bfs(f.x, f.y, P.x, P.y, (x, y) => inZone(f, x, y))?.[0];
    if (next !== undefined && free(next % W, Math.floor(next / W))) [f.x, f.y] = [next % W, Math.floor(next / W)];
    return;
  }
  const spec = postSpec(f);
  if (!spec || f.gate || !f.aggr || hash01(G.tick, f.slot ?? 0, I(...(spec.at as [number, number]))) > 0.2) return; // 돌문 안의 것은 제자리를 지킨다
  // 제자리 둘레 세 칸을 서성인다
  const [dx, dy] = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)[Math.floor(hash01(G.tick, f.slot ?? 0, 41) * 4)];
  const [x, y] = [f.x + dx, f.y + dy];
  f.facing = [dx, dy];
  if (free(x, y) && Math.max(Math.abs(x - spec.at[0]), Math.abs(y - spec.at[1])) <= 3) [f.x, f.y] = [x, y];
}
