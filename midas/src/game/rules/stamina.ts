import type { Player } from '../core/types';
import { dayOf } from '../core/time';
import { lostParts } from '../units/body';

/** 손일이 얼마나 더 드는지: 잃었거나 굳은 팔 하나마다 1.5배 */
export function handCost(actor: Player, n: number): number {
  const lost = lostParts(actor.body);
  let bad = 0;
  for (const arm of ['왼팔', '오른팔'] as const) if (lost.includes(arm) || actor.body.trans[arm]) bad++;
  return Math.round(n * (bad === 0 ? 1 : bad === 1 ? 1.5 : 2.25));
}

export function trySpendStamina(actor: Player, n: number, what: string) {
  const cost = handCost(actor, n);
  if (actor.stamina < cost) {
    if (actor.tiredLogDay !== dayOf()) {
      actor.tiredLogDay = dayOf();
      return { ok: false, message: `기력이 바닥났다. 더는 ${what}을 할 수 없다. 집에 가서 자야 한다.` };
    }
    return { ok: false, message: '' };
  }
  actor.stamina -= cost;
  if (actor.stamina <= 20 && actor.stamina + cost > 20) return { ok: true, message: '팔다리가 무겁다. 기력이 얼마 남지 않았다.' };
  return { ok: true, message: '' };
}
