// 남서 구역을 지키는 적(Foe.post)의 한 턴 (구역은 postZones.ts). 우연(chance·rpick)을 쓰지 않는다.
import { G } from '../core/state';
import { hash01 } from '../core/random';
import type { Foe } from '../core/types';
import { foeAttack } from '../combat/fieldCombat';
import { I, W } from '../map/map';
import { bfs, cheb, clearLine } from '../map/path';
import { roadPackById, type RoadPack } from '../map/southwestRoadPacks';
import { P, pMonster } from '../player/player';
import { face, roadParty } from './awareness';
import { foeFightTurn, partyFights } from './questFight';
import { inZone, postRoused, postSpec, roadCalm } from './postZones';

const roadMove = new WeakMap<Foe, 'chase' | 'return'>();

function roadPackStep(f: Foe, pack: RoadPack, among: readonly Foe[]) {
  const [x, y] = pack.foes[pack.visible].at, home = { x, y };
  const state = roadMove.get(f);
  const free = (nx: number, ny: number) => inZone(f, nx, ny) &&
    !(nx === P.x && ny === P.y) && !among.some((o) => o !== f && o.x === nx && o.y === ny);
  const walk = (to: { x: number; y: number }) => {
    const cell = bfs(f.x, f.y, to.x, to.y, free)?.[0];
    if (cell === undefined) return;
    const nx = cell % W, ny = Math.floor(cell / W);
    if (free(nx, ny)) { face(f, nx - f.x, ny - f.y); [f.x, f.y] = [nx, ny]; }
  };
  const targets = !P.spectator && !P.gone && !P.onDeck && !pMonster() && inZone(f, P.x, P.y) ?
    roadParty().filter((m) => inZone(f, m.x, m.y)).sort((a, b) => cheb(f, a) - cheb(f, b)) : [];
  const target = state === 'chase' ? targets[0] : targets.find((m) =>
    cheb(f, m) <= f.sight && clearLine(f.x, f.y, m.x, m.y));
  if (state !== 'return' && target) {
    roadMove.set(f, 'chase');
    if (cheb(f, target) > 1 || !clearLine(f.x, f.y, target.x, target.y)) walk(target);
  } else if (state || cheb(f, home) > 3) {
    if (cheb(f, home) === 0) roadMove.delete(f);
    else { roadMove.set(f, 'return'); walk(home); }
  } else wander(f, home, free);
}

function wander(f: Foe, home: { x: number; y: number }, free: (x: number, y: number) => boolean) {
  if (hash01(G.tick, f.slot ?? 0, I(home.x, home.y)) > 0.2) return;
  const [dx, dy] = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)[Math.floor(hash01(G.tick, f.slot ?? 0, 41) * 4)];
  const [x, y] = [f.x + dx, f.y + dy];
  f.facing = [dx, dy];
  if (free(x, y) && cheb({ x, y }, home) <= 3) [f.x, f.y] = [x, y];
}

/** among = 자리를 비켜 줄 적들 (관전에서만 보이는 적은 G.foes에 없다: village/southwestPosts.ts watchFoes) */
export function postFoeStep(f: Foe, among: readonly Foe[] = G.foes) {
  const road = roadPackById(f.post);
  if (road && roadCalm(f)) return;
  if (road) return roadPackStep(f, road, among);
  if (partyFights(f)) { // 토벌대와 싸우는 동안 (units/questFight.ts)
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
  if (!spec || f.gate || !f.aggr) return; // 돌문 안의 것은 제자리를 지킨다
  // 제자리 둘레 세 칸을 서성인다
  wander(f, { x: spec.at[0], y: spec.at[1] }, free);
}
