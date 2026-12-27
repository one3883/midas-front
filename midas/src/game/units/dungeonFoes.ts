// 회관 던전에 도사린 뒤틀린 자의 한 턴. 닫힌 실내에서는 적이 움직이지 않는 것이 보통 규칙(map/doors.ts foePass)이라 여기만 따로 둔다.
import { G } from '../core/state';
import type { Foe } from '../core/types';
import { foeAttack } from '../combat/fieldCombat';
import { W, pass } from '../map/map';
import { bfs, cheb, clearLine } from '../map/path';
import { inDungeon } from '../map/secretWall';
import { P, pMonster } from '../player/player';

/** 보이면 다가와 치고, 안 보이면 제자리에 서 있다. 우연을 쓰지 않는다 */
export function dungeonFoeStep(f: Foe) {
  if (P.gone || pMonster() || (f.calmUntil ?? 0) > G.mins) return;
  const far = cheb(f, P);
  if (far > f.sight || !clearLine(f.x, f.y, P.x, P.y)) return;
  f.facing = [Math.sign(P.x - f.x), Math.sign(P.y - f.y)];
  if (far <= 1) return foeAttack(f, P);
  const next = bfs(f.x, f.y, P.x, P.y, pass)?.[0];
  if (next === undefined) return;
  const [nx, ny] = [next % W, Math.floor(next / W)];
  if ((nx === P.x && ny === P.y) || !inDungeon(nx, ny) || G.foes.some((o) => o !== f && o.x === nx && o.y === ny)) return;
  [f.x, f.y] = [nx, ny];
}
