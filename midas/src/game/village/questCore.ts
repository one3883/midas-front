import { G } from '../core/state';
import { generalStore } from '../map/map';
import { addStoryItem, countItem } from '../player/inventory';
import { P } from '../player/player';
import { VILLAGE_CORE_PRICE } from '../rules/trade';
import { FOREST_KING_CORE } from '../units/forestKing';
import { splitPartyPay } from './questRewards';

/** 일반 진열대 거래. 이전 목록에서 누른 경우에도 현재 재고와 돈을 확인한다. */
export function buyPartyCores(qty: number): boolean {
  const state = G.partyCore;
  const cost = qty * VILLAGE_CORE_PRICE;
  if (!state || !Number.isSafeInteger(qty) || qty < 1 || qty > state.stocked || G.money < cost) return false;
  // 출처 기록이 없는 옛 핵은 지금까지처럼 직접 얻은 것으로 본다.
  state.playerSource ??= countItem(P.inv, FOREST_KING_CORE) ? 'hunted' : 'bought';
  addStoryItem(P.inv, FOREST_KING_CORE, qty);
  state.stocked -= qty;
  G.money -= cost;
  generalStore.money += cost - splitPartyPay(cost);
  return true;
}
