// 가게 거래 규칙: 잡화점이 파는 씨앗, 사들이는 값, 사고팔기.
// 화면과 대화는 village/shops.ts가 맡는다. 여기서는 가방과 지갑을 바꾸고 결과만 돌려준다.
//
// 값의 원본은 data/crops.json이다. 씨앗은 seedPrice에 팔고, 거둔 작물은 salePrice에 사들인다(장터와 같은 값).
// 씨앗을 되팔면 사는 값의 절반(1냥 아래로는 내리지 않는다)만 받는다.

import { G } from '../core/state';
import type { Player } from '../core/types';
import { CROP_IDS, CROPS, WHEAT_ID, inSeason, type Crop } from '../map/crops';
import { generalStore } from '../map/map';
import { ITEM_NAMES, RELIC_FIRST, addItem, countItem } from '../player/inventory';
import { GOODS } from '../village/goods';
import type { Season } from '../core/time';

function addStoreStock(map: Record<string, number>, key: string, delta: number) {
  const next = (map[key] ?? 0) + delta;
  if (next <= 0) delete map[key];
  else map[key] = next;
}

/** 잡화점 씨앗 진열대: 다섯 작물 씨앗을 철과 상관없이 판다. 하룻밤 씨앗은 무역주 상단만 들고 온다 */
export interface SeedWare { item: string; crop: Crop; price: number }
export const STORE_SEEDS: SeedWare[] = CROP_IDS.map((id) => ({ item: CROPS[id].seedItem, crop: CROPS[id], price: CROPS[id].seedPrice }));
export const isFreshSeed = (w: SeedWare, season: Season) => inSeason(w.crop, season);

/** 가게가 받지 않는 물건과 그 까닭. 농사 도구는 다시 살 곳이 없어 받지 않는다 */
const REFUSED: Record<string, string> = {
  hoe: '농사 도구는 받지 않는다',
  wateringCan: '농사 도구는 받지 않는다',
  sickle: '농사 도구는 받지 않는다',
};

const cropOf = (item: string) => (CROPS[item] ? CROPS[item] : undefined);
const seedOf = (item: string) =>
  item === 'overnightSeed' ? CROPS[WHEAT_ID].overnightSeedPrice : CROP_IDS.map((id) => CROPS[id]).find((c) => c.seedItem === item)?.seedPrice;

/** 이 물건 하나를 가게에 넘기면 받는 값. 받지 않으면 null */
export function sellPrice(item: string): number | null {
  if (REFUSED[item]) return null;
  const crop = cropOf(item);
  if (crop) return crop.salePrice;
  const good = GOODS[item];
  if (good) return Math.max(1, Math.floor(good.price / 2));
  const seed = seedOf(item);
  if (seed !== undefined) return Math.max(1, Math.floor(seed / 2));
  return null;
}
export const refusedWhy = (item: string) => REFUSED[item] ?? '값을 쳐줄 수 없는 물건이다';

/** 가게에 보여 줄 가방 물건 한 줄 */
export interface BagLine { item: string; name: string; n: number; unit: string; price: number | null; isCrop: boolean }
export function bagLines(actor: Player): BagLine[] {
  return actor.inv
    .filter((s) => s.n > 0)
    .map((s) => {
      const crop = cropOf(s.id);
      const unit = crop ? crop.unit : GOODS[s.id]?.unit ?? '개';
      return { item: s.id, name: ITEM_NAMES[s.id] ?? s.id, n: s.n, unit, price: sellPrice(s.id), isCrop: !!crop };
    });
}

export type TradeResult =
  | { ok: true; item: string; qty: number; money: number }
  | { ok: false; reason: string };

/** 씨앗 qty개를 산다. 지갑(G.money)이 모자라면 아무것도 바꾸지 않는다 */
export function buySeeds(actor: Player, w: SeedWare, qty: number): TradeResult {
  if (qty <= 0) return { ok: false, reason: '살 개수가 없다' };
  const cost = w.price * qty;
  if (G.money < cost) return { ok: false, reason: `돈이 모자란다 (${cost}냥 필요)` };
  G.money -= cost;
  generalStore.money += cost;
  generalStore.dailyEarned = (generalStore.dailyEarned ?? 0) + cost;
  addItem(actor.inv, w.item, qty);
  return { ok: true, item: w.item, qty, money: cost };
}

/**
 * 가방의 물건 qty개를 잡화점 자기 돈으로 사들인다.
 * 거둔 작물은 잡화점의 장터 매물(generalStore.forSale)에 올라 마을 주민이 장터에서 사 갈 수 있다.
 */
export function sellItem(actor: Player, item: string, qty: number): TradeResult {
  const price = sellPrice(item);
  if (price === null) return { ok: false, reason: refusedWhy(item) };
  const have = countItem(actor.inv, item);
  if (qty <= 0 || qty > have) return { ok: false, reason: `가진 것은 ${have}개뿐이다` };
  const total = price * qty;
  if (generalStore.money < total) return { ok: false, reason: `잡화점 금고가 모자란다 (보유 ${generalStore.money}냥)` };
  const idx = actor.inv.findIndex((s) => s.id === item);
  const stack = actor.inv[idx]!;
  stack.n -= qty;
  if (stack.n <= 0 && idx >= RELIC_FIRST) actor.inv.splice(idx, 1);
  generalStore.money -= total;
  generalStore.dailySpent = (generalStore.dailySpent ?? 0) + total;
  G.money += total;
  const crop = cropOf(item);
  if (crop) {
    generalStore.forSale ??= {};
    addStoreStock(generalStore.forSale, item, qty);
    generalStore.todayLog ??= [];
    generalStore.todayLog.push(`${crop.name} ${qty}${crop.unit} 매입 (-${total}냥, 장터 진열)`);
  } else if (seedOf(item) !== undefined) {
    generalStore.seeds ??= {};
    addStoreStock(generalStore.seeds, item, qty);
  } else if (GOODS[item]) {
    generalStore.goods ??= {};
    addStoreStock(generalStore.goods, item, qty);
  }
  return { ok: true, item, qty, money: total };
}

/** 지금 가진 돈으로 살 수 있는 최대 개수 */
export const affordable = (w: SeedWare) => Math.floor(G.money / w.price);
