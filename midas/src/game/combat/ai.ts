// 컴퓨터가 움직이는 전투원(적, 함께 싸우는 NPC)의 한 차례.
//
// 생각 순서
//   1. 많이 다친 들개·도적·짐승은 가끔 달아난다
//   2. 갈 수 있는 모든 칸 × 가진 공격 × 상대를 따져 점수가 가장 높은 조합을 고른다
//      점수 = 예상 피해 (+ 약한 상대, 잠든 상대 보너스) − 걸음 수 조금
//      사거리 공격은 상대에게 붙지 않은 칸에서 쏘는 쪽을 좋아한다 → 번개 지팡이 도적은 거리를 둔다
//   3. 때릴 수 있는 조합이 없으면 가장 가까운 상대 쪽으로 다가간다
//   4. 한 칸씩 걸어가는 모습을 보여준 뒤 공격한다

import { J } from '../core/korean';
import { chance } from '../core/random';
import type { Foe } from '../core/types';
import { W } from '../map/map';
import { cheb } from '../map/path';
import { render } from '../render/render';
import { face } from '../units/awareness';
import { type Attack, attacksOf } from './attacks';
import { CB, type Fighter, blog, doAttack, endTurn, hpRatio, opponents } from './combat';
import { inRange, pathTo, reachable } from './grid';

/** 이 공격을 이 상대에게 쓸 때의 점수 (0 이하면 쓰지 않는다) */
function scoreAttack(a: Attack, o: Fighter): number {
  if (a.sleep) {
    // 이슬은 깨어 있는 뒤틀린 자에게만 아껴 쓴다
    return o.isFoe && (o.ref as Foe).kind === 'tw' && !o.status.sleep ? 8 : -1;
  }
  if (!a.dmg[1]) return 2; // 기절만 거는 공격
  const avg = (a.dmg[0] + a.dmg[1]) / 2 - (a.ignore ? 0 : o.armor);
  let s = (Math.max(0, avg) * a.acc) / 100;
  if (o.status.sleep) s *= 2;
  s += 1 - hpRatio(o); // 약한 상대를 노린다
  return s;
}

export function aiTurn(f: Fighter) {
  if (!CB || CB.ended || CB.turn !== f) return;
  const opp = opponents(f);
  if (!opp.length) return endTurn(0);

  // 1. 달아나기
  if (f.isFoe) {
    const r = f.ref as Foe;
    if (['dog', 'bandit', 'wandbandit', 'sixleg', 'beast'].includes(r.kind) && r.hp < r.max * 0.3 && chance(0.3)) {
      f.fled = true;
      r.fleeing = true;
      blog(`${J(f.name, '이', '가')} 꼬리를 말고 달아난다.`);
      return endTurn(400);
    }
  }

  // 2. 가장 좋은 (칸, 공격, 상대)
  const atks = attacksOf(f);
  const reach = reachable(f.ref, CB.movesLeft);
  let best: { tile: number; atk: Attack | null; tgt: Fighter | null; score: number } | null = null;
  for (const [ti, info] of reach) {
    const spot = { x: ti % W, y: (ti / W) | 0 };
    const nextToEnemy = opp.some((o) => cheb(o.ref, spot) <= 1);
    for (const a of atks) {
      for (const o of opp) {
        if (!inRange(spot, o.ref, a.range)) continue;
        let s = scoreAttack(a, o);
        if (s <= 0) continue;
        s -= info.cost * 0.1;
        if (a.range > 1 && !nextToEnemy) s += 1.5;
        if (!best || s > best.score) best = { tile: ti, atk: a, tgt: o, score: s };
      }
    }
  }

  // 3. 때릴 수 없으면 다가가기
  if (!best) {
    let bt = -1;
    let bd = Infinity;
    for (const [ti, info] of reach) {
      const spot = { x: ti % W, y: (ti / W) | 0 };
      const d = Math.min(...opp.map((o) => cheb(o.ref, spot)));
      if (d < bd || (d === bd && info.cost < reach.get(bt)!.cost)) {
        bd = d;
        bt = ti;
      }
    }
    best = { tile: bt, atk: null, tgt: null, score: 0 };
  }

  // 4. 걸어가서 친다
  const plan = best;
  walkPath(f, pathTo(reach, plan.tile), () => {
    if (plan.atk && plan.tgt && !plan.tgt.dead) doAttack(f, plan.atk, plan.tgt);
    else if (!plan.atk) blog(`${J(f.name, '이', '가')} 다가온다.`);
    endTurn();
  });
}

/** 한 칸씩 걸어가는 모습 (칸마다 0.11초) */
export function walkPath(f: Fighter, path: number[], done: () => void) {
  if (!CB) return;
  CB.busy = true;
  const stepOnce = () => {
    if (!CB || CB.ended) return;
    const c = path.shift();
    if (c === undefined) {
      CB.busy = false;
      setTimeout(done, 150);
      return;
    }
    const x = c % W;
    const y = (c / W) | 0;
    face(f.ref, x - f.ref.x, y - f.ref.y);
    f.ref.x = x;
    f.ref.y = y;
    CB.movesLeft--;
    render();
    setTimeout(stepOnce, 110);
  };
  stepOnce();
}
