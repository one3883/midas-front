import { G } from '../core/state';
import type { Npc } from '../core/types';

export const livingParty = () => G.npcs.filter((n) => n.partyRole);

/** 숙소 식구가 있으면 집값을 먼저 모은다. 나누지 못한 돈은 낸 곳에서 정산한다. */
export function splitPartyPay(amount: number, record?: (n: Npc, share: number) => void): number {
  const all = livingParty();
  const lodgers = all.filter((n) => n.lodger);
  const takers = lodgers.length ? lodgers : all;
  if (!takers.length) return 0;
  const share = Math.floor(amount / takers.length);
  for (const n of takers) {
    if (n.lodger) n.purse = (n.purse ?? 0) + share;
    else {
      n.home.money += share;
      n.home.dailyEarned = (n.home.dailyEarned ?? 0) + share;
    }
    record?.(n, share);
  }
  return share * takers.length;
}
