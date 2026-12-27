// 여관 게시판의 심부름 두 가지 (village/questBoard.ts가 붙이고 맡긴다, 계획 docs/quest-board-party.md).
//
//   - 배달: 돈이 없어 끼니를 못 대는 집에, 먹을 것이 쌓인 집의 것을 나른다. 값은 영주 금고가 내고 물건은 그 집 저녁상에 오른다.
//   - 재료: 가게나 장인에게 정말 떨어진 물건을 구해 온다. 게시판에서 넘기면 물건은 그 집 곳간으로 간다.
//
// 지어낸 심부름은 없다. 자정마다 마을 곳간을 읽어 하나씩 고르고, 여럿이면 날짜로 정한다(hash01). 마을의 난수는 건드리지 않는다.
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf, seasonOf } from '../core/time';
import type { Building, Npc } from '../core/types';
import { CROPS, WHEAT_ID, inSeason } from '../map/crops';
import { B, generalStore, houses, innH, lordH, tailorShopH } from '../map/map';
import { ITEM_NAMES, countItem, removeItem } from '../player/inventory';
import { P } from '../player/player';
import { ARTISAN_MATERIALS, CARPENTER_BUYS, HERB_PRICES, JOB_MATERIALS, MATERIAL_GROUP_NAME, SMITH_BUYS, TAILOR_BUYS, materialTier, type MaterialGroup } from '../rules/gathering';
import { shortagePrice, shortageTierOf } from '../rules/trade';
import { isDowned } from '../units/body';
import { family } from '../units/people';
import { addBond } from '../units/relations';
import { addHouseLog, addStock, dailyMealsOf, ensureHouseFields, pantryMealsOf, relieveHouseHunger } from './farmEconomy';
import { GOODS } from './goods';

/** 배달 한 건. from·to = 건물 번호(B), cost = 내놓은 집에 줄 값 */
export interface FoodErrand { id: string; from: number; to: number; item: string; n: number; cost: number }
/** 재료 한 건. what = 물건 이름 또는 장인 재료 묶음, since = 붙은 날 */
export interface GoodsErrand { id: string; to: number; what: string; n: number; since: number; done?: true }
/** 저장에 남는 것: 오늘 붙은 심부름 */
export interface QuestErrands { food?: FoodErrand; goods?: GoodsErrand }

/** 임시값: 배달 품삯, 재료를 구해 온 수고값, 같은 재료 종이가 붙어 있는 날 */
export const FOOD_PAY = 6, GOODS_EXTRA = 5, GOODS_DAYS = 5;
/** 이만큼도 없는 집은 장터에서 끼니를 사지 못한다 (닢) */
const BROKE = 5;
const FOODS = ['egg', 'milk', 'bread'] as const;
/** 주인공이 구할 수 있는 가게 물건과 모아 오는 수 */
const WARES: Readonly<Record<string, number>> = { meat: 3, hide: 3, wool: 3, [WHEAT_ID]: 8 }, GROUP_N = 10;
const isGroup = (what: string): what is MaterialGroup => what in ARTISAN_MATERIALS;

// ───────── 배달 ─────────
/** 돈도 먹을 것도 없는 집인가 */
const starving = (h: Building) => pantryMealsOf(h) < dailyMealsOf(h) && h.money < BROKE;
/** 내놓을 수 있는 수: 제 식구의 이틀 몫은 남긴다 */
const spare = (h: Building, item: string) => (h.goods?.[item] ?? 0) - Math.ceil((dailyMealsOf(h) * 2) / GOODS[item].foodMeals);

function pickFood(d: number): FoodErrand | undefined {
  const to = houses.filter((h) => h !== P.home && h !== lordH && !h.visitor && family(h).some(canReceive) && starving(h))
    .sort((a, b) => (b.hunger ?? 0) - (a.hunger ?? 0) || pantryMealsOf(a) - pantryMealsOf(b) || hash01(d, B.indexOf(a), 9103) - hash01(d, B.indexOf(b), 9103))[0];
  if (!to) return undefined;
  const best = [...new Set([...houses, innH, generalStore])].filter((h) => h !== to && h !== P.home).flatMap((h) => FOODS.map((item) => ({ h, item, n: spare(h, item) }))).sort((a, b) => b.n - a.n)[0];
  // 이틀 끼니를 채울 만큼. 하루 몫도 안 되면 붙이지 않는다
  const day = Math.ceil(dailyMealsOf(to) / GOODS[best.item].foodMeals), n = Math.min(best.n, day * 2);
  return n < day ? undefined : { id: `food:${d}`, from: B.indexOf(best.h), to: B.indexOf(to), item: best.item, n, cost: n * GOODS[best.item].price };
}
/** 아직 나를 까닭이 있나: 받을 집이 여전히 굶고, 내놓은 것이 남아 있다 */
export const foodStands = (e: FoodErrand) => starving(B[e.to]) && (B[e.from].goods?.[e.item] ?? 0) >= e.n;
/** 맡을 때 꾸러미를 내놓은 집에서 빼 둔다 */
export const packFood = (e: FoodErrand) => addStock(B[e.from].goods!, e.item, -e.n);
/** 나르지 못한 꾸러미는 내놓은 집으로 돌아간다 */
export function returnFood(e: FoodErrand) {
  ensureHouseFields(B[e.from]);
  addStock(B[e.from].goods!, e.item, e.n);
}
/** 꾸러미를 받을 수 있는 사람 */
const canReceive = (n: Npc) => n.job !== '아이' && !isDowned(n.body) && !n.outsider && !n.fugitive;
/** 이 사람에게 건네면 되나 */
export const receivesFood = (e: FoodErrand, n: Npc) => B[e.to] === n.home && canReceive(n) && n.key !== 'sleep';
/** 건넨다: 먹을 것은 그 집에, 값은 내놓은 집에 들어간다 */
export function handFood(e: FoodErrand, n: Npc) {
  const to = B[e.to], from = B[e.from];
  ensureHouseFields(to);
  addStock(to.goods!, e.item, e.n);
  if ((to.hunger ?? 0) > 0) relieveHouseHunger(to);
  from.money += e.cost;
  from.dailyEarned = (from.dailyEarned ?? 0) + e.cost;
  addHouseLog(to, `${foodText(e)} 받음 (영주가 보냄)`);
  addHouseLog(from, `${foodText(e)} 내놓음 (+${e.cost}닢)`);
  addBond(n, 3);
}
export const foodText = (e: FoodErrand) => `${GOODS[e.item].name} ${e.n}${GOODS[e.item].unit}`;

// ───────── 재료 ─────────
const buys = (id: string) => SMITH_BUYS[id] ?? CARPENTER_BUYS[id] ?? HERB_PRICES[id] ?? TAILOR_BUYS[id];
/** 받아 주는 물건들. 싼 것부터 (주괴는 비싸서 받지 않는다) */
export const acceptedItems = (e: Pick<GoodsErrand, 'what'>): string[] =>
  (isGroup(e.what) ? ARTISAN_MATERIALS[e.what].filter((id) => !id.startsWith('ingot')).sort((a, b) => buys(a) - buys(b)) : [e.what]);
/** 지금 모자란 단계 (0이면 넉넉하다) */
const lack = (e: Pick<GoodsErrand, 'what' | 'to'>) => (isGroup(e.what) ? materialTier(B[e.to].goods, e.what) : shortageTierOf(e.what));
export const goodsStand = (e: GoodsErrand) => !e.done && lack(e) > 0;
export const goodsName = (e: Pick<GoodsErrand, 'what'>) => (isGroup(e.what) ? MATERIAL_GROUP_NAME[e.what] : ITEM_NAMES[e.what]);
const unitOf = (what: string) => (isGroup(what) ? '개' : GOODS[what]?.unit ?? CROPS[what]?.unit ?? '개');
export const goodsText = (e: GoodsErrand) => `${goodsName(e)} ${e.n}${unitOf(e.what)}`;
/** 품삯 = 직접 납품할 때보다 조금 나은 물건값 + 수고값 */
export function goodsPay(e: GoodsErrand): number {
  const one = isGroup(e.what) ? buys(acceptedItems(e)[0]) : GOODS[e.what]?.price ?? CROPS[e.what].salePrice;
  return shortagePrice(one, 2) * e.n + GOODS_EXTRA;
}

function pickGoods(d: number): GoodsErrand | undefined {
  const old = G.questErrands?.goods;
  if (old && goodsStand(old) && d - old.since < GOODS_DAYS) return old;
  const wants: { what: string; to: Building }[] = [
    { what: 'meat', to: innH }, { what: 'hide', to: tailorShopH }, { what: 'wool', to: tailorShopH },
    ...(inSeason(CROPS[WHEAT_ID], seasonOf(d)) ? [{ what: WHEAT_ID, to: generalStore }] : []),
    ...G.npcs.flatMap((n) => (n.outsider || n.home.visitor ? [] : (JOB_MATERIALS[n.job] ?? []).map((what) => ({ what, to: n.home })))),
  ];
  const short = wants.map(({ what, to }, i) => ({ what, to: B.indexOf(to), k: hash01(d, i, 9109) })).filter((w) => lack(w) > 0 && w.what !== old?.what);
  const pick = short.sort((a, b) => a.k - b.k)[0];
  return pick && { id: `goods:${d}`, to: pick.to, what: pick.what, n: WARES[pick.what] ?? GROUP_N, since: d };
}
/** 가방에 모은 수 */
export const goodsHeld = (e: GoodsErrand) => acceptedItems(e).reduce((sum, id) => sum + countItem(P.inv, id), 0);
/** 물건을 그 집 곳간에 넣는다. 싼 것부터 낸다 */
export function giveGoods(e: GoodsErrand): boolean {
  if (goodsHeld(e) < e.n) return false;
  const to = B[e.to];
  ensureHouseFields(to);
  let left = e.n;
  for (const id of acceptedItems(e)) {
    const n = Math.min(left, countItem(P.inv, id));
    if (!n) continue;
    removeItem(P.inv, id, n);
    addStock(CROPS[id] ? (to.forSale ??= {}) : to.goods!, id, n);
    left -= n;
  }
  e.done = true;
  addHouseLog(to, `${goodsText(e)} 들어옴 (영주가 삼)`);
  return true;
}

/** 자정 (village/questBoard.ts questMidnight): 오늘 붙일 심부름을 고른다 */
export function pinErrands(d = dayOf()) {
  G.questErrands = { food: pickFood(d), goods: pickGoods(d) };
}
