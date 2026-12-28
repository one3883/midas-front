import { G } from '../core/state';
import type { Npc } from '../core/types';
import { B, lordH } from '../map/map';
import { P } from '../player/player';

/** 의뢰 품삯 한 몫을 건넨다: 숙소에 묵으면 제 지갑, 아니면 집 금고. 숙소 사람이 죽었으면 영주 금고로 돌아간다 */
export function payShare(id: number, homeIdx: number, coins: number) {
  const n = G.npcs.find((m) => m.id === id), home = n?.home ?? B[homeIdx];
  if (n?.lodger) n.purse = (n.purse ?? 0) + coins;
  else if (!home || home.visitor) lordH.money += coins;
  else if (home === P.home) G.money += coins;
  else {
    home.money += coins;
    home.dailyEarned = (home.dailyEarned ?? 0) + coins;
    if (n) n.dailyPay = (n.dailyPay ?? 0) + coins;
  }
}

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
