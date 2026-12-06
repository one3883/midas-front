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
import { CB, type Fighter, beginCharge, blog, devoteBlast, doAttack, endTurn, hpRatio, needsCharge, opponents } from './combat';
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

  // 0. 모아 둔 변환을 터뜨릴 차례
  //    전신 헌신은 그 자리에서 터진다. 나머지는 걸어가서라도 노리던 상대(없으면 아무나)를 친다
  if (f.charge?.due && f.charge.atk?.devote) {
    devoteBlast(f);
    return endTurn(600);
  }
  if (f.charge?.due && f.charge.atk) return releaseCharge(f, f.charge.atk, opp);

  // 0-1. 헌신하라는 외침 (불·폭약 같은 재질이 있는 쪽이 지고 있으면)
  if (f.isFoe && !f.charge && heedDevotion(f)) return endTurn(600);

  // 0-2. 궁지에 몰린 우두머리: 팔 하나를 새로 바꾸는 필살기 (서툴러서 한 차례 전부터 팔 전체가 빛난다)
  if (f.isFoe && !f.charge) {
    const r = f.ref as Foe;
    if (r.finisher && hpRatio(f) < 0.5) {
      const tgt = opp.slice().sort((a, b) => cheb(a.ref, f.ref) - cheb(b.ref, f.ref))[0];
      beginCharge(f, { atk: r.finisher, tgt });
      blog(`${J(f.name, '이', '가')} 팔 하나를 통째로 내놓는다. 어깨부터 손끝까지 빛이 번진다. 다음 차례에 온다.`);
      return endTurn(600);
    }
  }

  // 1. 달아나기
  if (f.isFoe) {
    const r = f.ref as Foe;
    if (['dog', 'bandit', 'wandbandit', 'sixleg', 'beast', 'snake', 'moose', 'fox', 'badger', 'squirrel'].includes(r.kind) && r.hp < r.max * 0.3 && chance(0.3)) {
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
    if (plan.atk && plan.tgt && !plan.tgt.dead) {
      // 서툰 자의 변환: 이번엔 빛만 켠다 (상대는 그 빛을 보고 대비할 수 있다)
      if (needsCharge(f, plan.atk)) beginCharge(f, { atk: plan.atk, tgt: plan.tgt });
      else doAttack(f, plan.atk, plan.tgt);
    } else if (!plan.atk) blog(`${J(f.name, '이', '가')} 다가온다.`);
    endTurn();
  });
}

/**
 * 모아 둔 변환을 터뜨린다.
 * 이번 차례에 걸을 수 있는 칸 가운데, 노리던 상대를 칠 수 있는 가장 가까운 칸으로 가서 친다.
 * 노리던 상대가 쓰러졌거나 닿지 않으면 다른 상대라도. 아무도 닿지 않으면 빛이 흩어진다 (endTurn)
 */
function releaseCharge(f: Fighter, atk: Attack, opp: Fighter[]) {
  if (!CB) return;
  const reach = reachable(f.ref, CB.movesLeft);
  const want = f.charge?.tgt && !f.charge.tgt.dead && !f.charge.tgt.fled ? [f.charge.tgt, ...opp] : opp;
  for (const o of want) {
    let bt = -1;
    let bc = Infinity;
    for (const [ti, info] of reach) {
      const spot = { x: ti % W, y: (ti / W) | 0 };
      if (inRange(spot, o.ref, atk.range) && info.cost < bc) {
        bc = info.cost;
        bt = ti;
      }
    }
    if (bt >= 0) {
      walkPath(f, pathTo(reach, bt), () => {
        if (!o.dead) doAttack(f, atk, o);
        // 팔 내리치기가 끝나면 그 팔은 평생 굳은 무기 팔이 된다
        if (atk.finisher && f.isFoe) {
          const r = f.ref as Foe;
          r.finisher = undefined;
          if (r.weaponArm) r.attacks = [r.weaponArm, ...(r.attacks ?? [])];
        }
        endTurn();
      });
      return;
    }
  }
  endTurn(); // 닿는 상대가 없다: 빛이 흩어진다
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

/** 전신 헌신 (반경 2칸 모두, 쓴 자는 죽는다). 숙련자도 전신은 한 차례 걸린다 */
const DEVOTE: Attack = { n: '온몸 바꾸기', range: 0, dmg: [15, 25], acc: 100, ignore: true, devote: true };

/**
 * 헌신하라는 외침 (docs/combat.md 4번).
 * 헌신할 수 있는 재질의 적이 있는 쪽이 절반 넘게 쓰러지면, 남은 동료가 외친다.
 * 따르면 온몸이 빛나기 시작하고(다음 차례에 터진다), 거부하면 빛을 거두고 달아난다.
 * 이번 차례를 썼으면 true
 */
function heedDevotion(f: Fighter): boolean {
  if (!CB) return false;
  const r = f.ref as Foe;
  if (!r.devote || r.shouted) return false;
  const mine = CB.fighters.filter((o) => o.side === f.side);
  const down = mine.filter((o) => o.dead || o.fled).length;
  if (down * 2 < mine.length) return false; // 아직 지고 있지 않다
  r.shouted = true;
  const caller = mine.find((o) => o !== f && !o.dead && !o.fled);
  blog(caller ? `${J(caller.name, '이', '가')} 외친다. “${f.name}, 지금이다. 헌신해!”` : `${J(f.name, '이', '가')} 혼자 남았다. 이를 악문다.`);
  if (chance(r.loyal ?? 0.5)) {
    beginCharge(f, { atk: DEVOTE });
    blog(`${f.name}의 온몸이 빛나기 시작한다. 다음 차례에 터진다. 2칸 밖으로 달아나거나, 그 전에 쓰러뜨려라.`);
  } else {
    f.fled = true;
    r.fleeing = true;
    blog(`${J(f.name, '이', '가')} 고개를 젓는다. 손끝의 빛이 꺼진다. 등을 돌려 달아난다.`);
  }
  return true;
}
