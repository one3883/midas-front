// 가게 거래 규칙: 잡화점이 파는 씨앗, 사들이는 값, 사고팔기.
// 화면과 대화는 village/shops.ts가 맡는다. 여기서는 가방과 지갑을 바꾸고 결과만 돌려준다.
//
// 값의 원본은 data/crops.json이다. 씨앗은 seedPrice에 팔고, 거둔 작물은 salePrice에 사들인다(장터와 같은 값).
// 씨앗을 되팔면 사는 값의 절반(1닢 아래로는 내리지 않는다)만 받는다.

import { G } from '../core/state';
import type { Building, Player, SupplyCrisis, SupplyCrisisKind } from '../core/types';
import { CROP_IDS, CROPS, WHEAT_ID, inSeason, type Crop } from '../map/crops';
import { generalStore, houses, innH } from '../map/map';
import { BAG_FIRST, BAG_FULL_MSG, ITEM_NAMES, addItem, countItem, hasRoom } from '../player/inventory';
import { GOODS } from '../village/goods';
import type { Season } from '../core/time';

export const TRACKED_SUPPLY_IDS = ['wheat', 'meat', 'hide', 'flour', 'bread', 'stew', 'egg', 'milk', 'wool', 'cloth', 'tool'] as const;
const STAPLE_SUPPLY_IDS = new Set<string>(['wheat', 'meat', 'flour', 'bread', 'stew', 'egg', 'milk']);

function addStoreStock(map: Record<string, number>, key: string, delta: number) {
  const next = (map[key] ?? 0) + delta;
  if (next <= 0) delete map[key];
  else map[key] = next;
}

/** 잡화점 씨앗 진열대: 다섯 작물 씨앗을 철과 상관없이 판다. 하룻밤 씨앗은 무역주 상단만 들고 온다.
 *  버려진 실패작 씨앗(special)은 팔지 않는다. 몬스터에게서만 나온다 (rules/seedDrops.ts) */
export interface SeedWare { item: string; crop: Crop; price: number }
export const STORE_SEEDS: SeedWare[] = CROP_IDS.filter((id) => !CROPS[id].special).map((id) => ({ item: CROPS[id].seedItem, crop: CROPS[id], price: CROPS[id].seedPrice }));
export interface SupplyWare { item: string; name: string; desc: string; price: number }
export const STORE_SUPPLIES: SupplyWare[] = [
  { item: 'torch', name: '횃불', desc: '야생동물 위협 추방용', price: 12 },
];

export const isFreshSeed = (w: SeedWare, season: Season) => inSeason(w.crop, season);

/** 가게가 받지 않는 물건과 그 까닭. 농사 도구는 다시 살 곳이 없어 받지 않는다 */
const REFUSED: Record<string, string> = {
  hoe: '농사 도구는 받지 않는다',
  wateringCan: '농사 도구는 받지 않는다',
  sickle: '농사 도구는 받지 않는다',
  axe: '농사 도구는 받지 않는다',
  pickaxe: '농사 도구는 받지 않는다',
};

const cropOf = (item: string) => (CROPS[item] ? CROPS[item] : undefined);
const seedOf = (item: string) =>
  item === 'overnightSeed' ? CROPS[WHEAT_ID].overnightSeedPrice : CROP_IDS.map((id) => CROPS[id]).find((c) => c.seedItem === item)?.seedPrice;

/** 마을(모든 가구 + 잡화점 + 여관)에 실제로 돌고 있는 품목 총 재고 */
export function villageSupplyCount(id: string): number {
  const seen = new Set<Building>();
  let total = 0;
  for (const b of [...houses, generalStore, innH]) {
    if (seen.has(b)) continue;
    seen.add(b);
    total += (b.goods?.[id] ?? 0) + (b.forSale?.[id] ?? 0) + (b.pantry?.[id] ?? 0);
  }
  return total;
}

/** 품목의 현재 품귀 단계 (0=보통, 1=부족 +50%, 2=극심 ×2) */
export function computeShortageTier(id: string): 0 | 1 | 2 {
  const total = villageSupplyCount(id);
  const inCrisis = !!G.crisis?.goods.includes(id);
  if (STAPLE_SUPPLY_IDS.has(id)) {
    if (total <= 0) return 2;
    if (total <= 2 || (inCrisis && total <= 5)) return 1;
    return 0;
  }
  if (total <= 0) return 2;
  if (total <= 1 || (inCrisis && total <= 3)) return 1;
  return 0;
}

/** 마을 전체 실물 재고를 집계해 G.shortage 품귀 시세표를 갱신한다 */
export function refreshVillageShortages(): Record<string, number> {
  const next: Record<string, number> = {};
  for (const id of TRACKED_SUPPLY_IDS) {
    const tier = computeShortageTier(id);
    if (tier > 0) next[id] = tier;
  }
  // 위기 품목은 재고가 잠시 있어도 최소 1단계 시세를 유지한다
  if (G.crisis) {
    for (const id of G.crisis.goods) {
      next[id] = Math.max(next[id] ?? 0, computeShortageTier(id), 1);
    }
  }
  G.shortage = next;
  return G.shortage;
}

/** 현재 item의 품귀 단계. 잡화점/상점 매입·납품 시세에 쓴다 */
export function shortageTierOf(item: string): 0 | 1 | 2 {
  if (!cropOf(item) && !GOODS[item]) return 0;
  const cached = G.shortage[item];
  if (cached !== undefined) return (cached >= 2 ? 2 : cached >= 1 ? 1 : 0);
  return computeShortageTier(item);
}

/** 품귀 없는 기본 매입가 */
export const VILLAGE_CORE_PRICE = 150;

export function baseSellPrice(item: string): number | null {
  if (REFUSED[item]) return null;
  const crop = cropOf(item);
  if (crop) return crop.salePrice;
  const good = GOODS[item];
  if (good) return Math.max(1, Math.floor(good.price / 2));
  if (item === 'bow') return 17;
  if (item === 'torch') return 6;
  const seed = seedOf(item);
  if (seed !== undefined) return Math.max(1, Math.floor(seed / 2));
  return null;
}

/** 품귀 단계에 따른 매입가: 품귀 +50%, 급구 ×2. 할증이 붙으면 적어도 1닢은 더 준다 (장인 재료 매입도 같은 공식) */
export function shortagePrice(base: number, tier: 0 | 1 | 2): number {
  if (tier === 2) return Math.max(base + 1, Math.round(base * 2));
  if (tier === 1) return Math.max(base + 1, Math.round(base * 1.5));
  return base;
}

/** 이 물건 하나를 가게에 넘기면 받는 값 (마을 품귀 시 할증). 받지 않으면 null */
export function sellPrice(item: string): number | null {
  const base = baseSellPrice(item);
  if (base === null) return null;
  return shortagePrice(base, shortageTierOf(item));
}

/** UI·대화에 띄울 품귀 시세 꼬리표 */
export function sellPriceTag(item: string): string | null {
  const tier = shortageTierOf(item);
  return tier === 2 ? '급구 ×2' : tier === 1 ? '품귀 +50%' : null;
}

/** 수요처(여관·공방 등) 직접 납품 시 1단위당 받는 값 (중간 마진 없이 정가 + 품귀 할증) */
export function directDeliveryPrice(goodId: string): number {
  const good = GOODS[goodId];
  if (!good) return 0;
  const tier = shortageTierOf(goodId);
  if (tier === 2) return Math.round(good.price * 1.8);
  if (tier === 1) return Math.round(good.price * 1.5);
  return good.price;
}

export const refusedWhy = (item: string) => REFUSED[item] ?? '값을 쳐줄 수 없는 물건이다';

/** 가게에 보여 줄 가방 물건 한 줄 */
export interface BagLine { item: string; name: string; n: number; unit: string; price: number | null; basePrice: number | null; tag: string | null; isCrop: boolean }
export function bagLines(actor: Player): BagLine[] {
  return actor.inv
    .filter((s) => s.n > 0)
    .map((s) => {
      const crop = cropOf(s.id);
      const unit = crop ? crop.unit : GOODS[s.id]?.unit ?? '개';
      return {
        item: s.id,
        name: ITEM_NAMES[s.id] ?? s.id,
        n: s.n,
        unit,
        price: sellPrice(s.id),
        basePrice: baseSellPrice(s.id),
        tag: sellPriceTag(s.id),
        isCrop: !!crop,
      };
    });
}

export type TradeResult =
  | { ok: true; item: string; qty: number; money: number }
  | { ok: false; reason: string };

/** 씨앗 qty개를 산다. 지갑(G.money)이 모자라면 아무것도 바꾸지 않는다 */
export function buySeeds(actor: Player, w: SeedWare, qty: number, unitPrice = w.price, toGeneralStore = true): TradeResult {
  if (qty <= 0) return { ok: false, reason: '살 개수가 없다' };
  const cost = unitPrice * qty;
  if (G.money < cost) return { ok: false, reason: `돈이 모자란다 (${cost}닢 필요)` };
  if (!hasRoom(actor.inv, w.item)) return { ok: false, reason: BAG_FULL_MSG };
  G.money -= cost;
  if (toGeneralStore) {
    generalStore.money += cost;
    generalStore.dailyEarned = (generalStore.dailyEarned ?? 0) + cost;
  }
  addItem(actor.inv, w.item, qty);
  return { ok: true, item: w.item, qty, money: cost };
}

/** 잡화점에서 일반 소모품·도구 qty개를 산다 */
export function buySupply(actor: Player, w: SupplyWare, qty: number, unitPrice = w.price, toGeneralStore = true): TradeResult {
  if (qty <= 0) return { ok: false, reason: '살 개수가 없다' };
  const cost = unitPrice * qty;
  if (G.money < cost) return { ok: false, reason: `돈이 모자란다 (${cost}닢 필요)` };
  if (!hasRoom(actor.inv, w.item)) return { ok: false, reason: BAG_FULL_MSG };
  G.money -= cost;
  if (toGeneralStore) {
    generalStore.money += cost;
    generalStore.dailyEarned = (generalStore.dailyEarned ?? 0) + cost;
  }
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
  if (generalStore.money < total) return { ok: false, reason: `잡화점 금고가 모자란다 (보유 ${generalStore.money}닢)` };
  const idx = actor.inv.findIndex((s) => s.id === item);
  const stack = actor.inv[idx]!;
  stack.n -= qty;
  if (stack.n <= 0 && idx >= BAG_FIRST) actor.inv.splice(idx, 1);
  generalStore.money -= total;
  generalStore.dailySpent = (generalStore.dailySpent ?? 0) + total;
  G.money += total;
  const crop = cropOf(item);
  if (crop) {
    generalStore.forSale ??= {};
    addStoreStock(generalStore.forSale, item, qty);
    generalStore.todayLog ??= [];
    generalStore.todayLog.push(`${crop.name} ${qty}${crop.unit} 매입 (-${total}닢, 장터 진열)`);
  } else if (seedOf(item) !== undefined) {
    generalStore.seeds ??= {};
    addStoreStock(generalStore.seeds, item, qty);
  } else if (GOODS[item]) {
    generalStore.goods ??= {};
    addStoreStock(generalStore.goods, item, qty);
  }
  refreshVillageShortages();
  return { ok: true, item, qty, money: total };
}

/**
 * 여관·대장간·재봉점 등 수요처에 물품(GOODS)을 직접 납품한다.
 * 가게 금고에서 직접 납품가(directDeliveryPrice)를 지급하고 그 집 goods에 입고한다.
 */
export function deliverGoodToHouse(actor: Player, target: Building, goodId: string, qty: number): TradeResult {
  const good = GOODS[goodId];
  if (!good) return { ok: false, reason: '납품할 수 없는 품목이다' };
  const have = countItem(actor.inv, goodId);
  if (qty <= 0 || qty > have) return { ok: false, reason: `가진 것은 ${have}${good.unit}뿐이다` };
  const unitPrice = directDeliveryPrice(goodId);
  const total = unitPrice * qty;
  if (target.money < total) return { ok: false, reason: `상대 금고가 모자란다 (보유 ${target.money}닢)` };
  const idx = actor.inv.findIndex((s) => s.id === goodId);
  const stack = actor.inv[idx]!;
  stack.n -= qty;
  if (stack.n <= 0 && idx >= BAG_FIRST) actor.inv.splice(idx, 1);
  target.money -= total;
  target.dailySpent = (target.dailySpent ?? 0) + total;
  G.money += total;
  target.goods ??= {};
  addStoreStock(target.goods, goodId, qty);
  target.todayLog ??= [];
  target.todayLog.push(`${good.name} ${qty}${good.unit} 직거래 납품 (-${total}닢)`);
  G.econStats.tradedGoods += qty;
  refreshVillageShortages();
  return { ok: true, item: goodId, qty, money: total };
}

/**
 * 진행 중인 공급 위기(kind)를 해소하고 시세표를 새로 고친다.
 * 해당 위기가 실제로 진행 중이었으면 그 위기 정보를 반환해 호출자가 소문/로그를 낼 수 있게 한다.
 */
export function resolveSupplyCrisis(kind: SupplyCrisisKind): SupplyCrisis | null {
  if (!G.crisis || G.crisis.kind !== kind) return null;
  const resolved = G.crisis;
  G.crisis = null;
  refreshVillageShortages();
  return resolved;
}

/** 지금 가진 돈으로 살 수 있는 최대 개수 */
export const affordable = (w: SeedWare) => Math.floor(G.money / w.price);
