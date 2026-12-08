import type { Player } from '../core/types';
import { dayOf } from '../core/time';
import { lostParts } from '../units/body';

export const FULL_PER_STAMINA = 0.2; // 손일로 기력 1을 쓸 때마다 더 줄어드는 배부름 양

/** 배부름이 낮을수록 손일에 기력이 더 든다 (배고픔 ×1.2, 몹시 배고픔·굶주림 ×1.4) */
export function hungerCostMul(full: number): number {
  if (full < 10) return 1.4;
  if (full < 30) return 1.2;
  return 1;
}

/** 손일이 얼마나 더 드는지: 잃었거나 굳은 팔 하나마다 1.5배, 배고프면 더 든다 */
export function handCost(actor: Player, n: number): number {
  const lost = lostParts(actor.body);
  let bad = 0;
  for (const arm of ['왼팔', '오른팔'] as const) if (lost.includes(arm) || actor.body.trans[arm]) bad++;
  return Math.round(n * (bad === 0 ? 1 : bad === 1 ? 1.5 : 2.25) * hungerCostMul(actor.full));
}

/** 기력을 쓰지 않고, 이 손일을 할 만큼 남아 있는지만 본다 (밭일을 시작하기 전 확인용) */
export function canSpendStamina(actor: Player, n: number): boolean {
  return actor.stamina >= handCost(actor, n);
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
  actor.full = Math.max(0, actor.full - cost * FULL_PER_STAMINA);
  if (actor.stamina <= 20 && actor.stamina + cost > 20) return { ok: true, message: '팔다리가 무겁다. 기력이 얼마 남지 않았다.' };
  return { ok: true, message: '' };
}
