// 땅에 놓인 굳은 몸 (그리기: render/render.ts, 누르기: ui/input.ts, [말 걸기]: player/actions.ts).
//
//   온몸을 바꾼 이의 몸     집에 있거나, 가게에 놓여 가공을 기다린다 (FamilyRelic.state 'body')
//   주인공이 두고 온 몸     player/bodyCarry.ts. 창에서 들 수 있다
//   주민이 내려놓은 몸      옮기던 주민이 싸우거나 누워 있는 동안 발치에 있다 (village/bodyHaul.ts)
//
// 누르면 누구였고 어쩌다 이렇게 됐는지 나온다. 내력은 상점·대장간 설명과 같은 글이다(rules/relicOrigin.ts).
// 주워 갈 사람을 기다리는 뒤틀린 이웃의 시신은 여기가 아니라 map/corpses.ts corpseMenu가 맡는다.
import { G } from '../core/state';
import type { BodyGrade, FamilyRelic, RelicWhy, StoreRelic } from '../core/types';
import { cheb } from '../map/path';
import { bodyGrade, bodyName, ladenWith, liftBody, lyingBodies } from '../player/bodyCarry';
import { P, pMonster } from '../player/player';
import { rawOrigin } from '../rules/relicOrigin';
import { choose } from '../ui/choice';
import { bodyWith, inArms } from './bodyHaul';

export interface LaidBody {
  x: number;
  y: number;
  /** 웅크린 몸인가, 뒤틀린 자의 누운 몸인가 */
  kind: 'devoted' | 'twisted';
  grade: BodyGrade;
  /** 내력을 읽을 곳 */
  from: FamilyRelic | { why?: RelicWhy };
  /** 주인공 것이면 그 몸. 들 수 있다 */
  mine?: FamilyRelic | StoreRelic;
}

export function laidBodies(): LaidBody[] {
  const out: LaidBody[] = [];
  for (const r of G.familyRelics) {
    if (r.state.kind === 'body' && !G.npcs.some((n) => n.haul?.held && n.haul.relic === r.origin.id)) out.push({ x: r.state.x, y: r.state.y, kind: 'devoted', grade: bodyGrade(r)!, from: r });
  }
  for (const { r, x, y } of lyingBodies()) out.push({ x, y, kind: 'origin' in r ? 'devoted' : 'twisted', grade: bodyGrade(r)!, from: r, mine: r });
  for (const n of G.npcs) {
    const kind = bodyWith(n);
    if (!kind || inArms(n)) continue;
    const id = n.haul?.held ? n.haul.relic : undefined;
    const r = id === undefined ? undefined : G.familyRelics.find((f) => f.origin.id === id) ?? G.storeRelics?.find((s) => s.key === id);
    out.push({ x: n.x, y: n.y, kind, grade: (r && bodyGrade(r)) ?? n.bodies?.[0] ?? '희귀', from: r ?? { why: n.bodyWhy } });
  }
  return out;
}

export const laidAt = (x: number, y: number) => laidBodies().filter((b) => b.x === x && b.y === y);

/** 주인공 곁(1칸)에 놓인 몸들. 바라보는 칸이 먼저이고, 한 칸에 겹친 몸은 함께 */
export function laidNearP(): LaidBody[] {
  const near = laidBodies().filter((b) => cheb(b, P) <= 1);
  const at = near.find((b) => b.x === P.x + (P.facing?.[0] ?? 0) && b.y === P.y + (P.facing?.[1] ?? 0)) ?? near[0];
  return at ? near.filter((b) => b.x === at.x && b.y === at.y) : [];
}

/** 곁에서 들여다본다. 가게에는 여러 구가 한 칸에 놓이기도 해서 모두 적는다 */
export function inspectBodies(bodies: LaidBody[]) {
  if (!bodies.length) return;
  const mine = bodies.find((b) => b.mine)?.mine;
  choose(bodies.map((b) => `${bodyName(b.grade)}\n${rawOrigin(b.from)}`).join('\n'), [
    ...(mine && !ladenWith() && !pMonster() ? [{ label: '굳은 몸을 든다', fn: () => { if (lyingBodies().some((b) => b.r === mine)) liftBody(mine); } }] : []),
    { label: '물러선다', fn: () => {} },
  ], '나레이션');
}
