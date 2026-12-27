// 상차림: 여관에서 내는 음식 하나하나. 음식은 늘 한 곳에만 있다: 여관 재고(innH.goods) → 나르는 사람의 손 → 손님 앞.
// 재고에서 하나를 뺄 때만 손에 생기고(takeDish), 못 나르면 재고로 돌아가고(putBack), 다 먹으면 사라진다.
// 여기는 자료와 셈만 있다. 누가 나르고 돈을 치르는지는 innService.ts, 그림은 render/render.ts가 G.dishes를 읽기만 한다.
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Building, Dish, Npc, Plan } from '../core/types';
import { B, I, bidA, innH } from '../map/map';

/** 여관이 내는 음식. 앞의 것부터 권한다 */
export const INN_MENU = ['stew', 'bread'] as const;
/** 이때부터는 남은 음식을 모두 낸다. 그 전에는 저녁 몫을 남긴다 */
const EVENING = 16;
/** 어른 한 사람이 하루에 먹는 끼니 (farmEconomy.ts dailyMealsOf의 어른 몫과 같다) */
const ADULT_MEALS = 2;

/** 저녁 손님상에 올리려고 남겨 두는 그릇 수 (여관 의자 여덟 개) */
export const SUPPER_KEEP = 8;

/** 음식을 나르는 사람 */
export const SERVERS = ['조리사', '여관 주인'];
export const inInn = (n: Npc) => bidA[I(n.x, n.y)] === B.indexOf(innH);

const stockOf = (id: string) => innH.goods?.[id] ?? 0;
const changeStock = (id: string, delta: number) => {
  innH.goods ??= {};
  innH.goods[id] = stockOf(id) + delta;
  if (innH.goods[id] <= 0) delete innH.goods[id];
};
/** 주문은 받았지만 아직 재고에서 꺼내지 않은 수 */
const promised = (id?: string) => G.dishes.filter((d) => d.stage === 'wait' && (!id || d.item === id)).length;
const servedToday = () => (G.innServed.day === dayOf() ? G.innServed.n : 0);

/** 재고에 남은 음식 (주문받아 둔 몫은 뺀다) */
export const innFoodLeft = () => INN_MENU.reduce((sum, k) => sum + stockOf(k), 0) - promised();

/** 지금 이 음식을 더 주문받을 수 있나. 낮에는 그날 음식의 절반까지만 내서 저녁상에 올릴 것을 남긴다. villager = 마을 주민이면 외지인 몫도 남긴다 */
export function canOrder(id: string, villager = false): boolean {
  if (villager && innFoodLeft() <= travelersDue()) return false;
  if (stockOf(id) - promised(id) <= 0 || !G.npcs.some((n) => SERVERS.includes(n.job) && inInn(n))) return false; // 낼 음식도 나를 사람도 있어야 한다
  if (hourOf() >= EVENING) return true;
  const gone = servedToday() + G.dishes.filter((d) => d.stage !== 'table').length;
  return gone < innFoodLeft();
}

/** 손님 한 사람의 주문을 받는다. 앞에 음식이 있거나 기다리는 중이면 더 받지 않는다 */
export function orderDish(guest: Pick<Npc, 'id'>, item: string, spree: boolean): Dish | null {
  if (G.dishes.some((d) => d.guestId === guest.id)) return null;
  const dish: Dish = { guestId: guest.id, item, spree, at: G.mins, stage: 'wait' };
  G.dishes.push(dish);
  return dish;
}

/** 재고에서 하나를 꺼내 손에 든다. 그 음식이 그새 떨어졌으면 다른 음식으로 바꾼다. 아무것도 없으면 false */
export function takeDish(d: Dish): boolean {
  const item = [d.item, ...INN_MENU].find((id) => stockOf(id) > 0);
  if (d.stage !== 'wait' || !item) return false;
  changeStock(item, -1);
  d.item = item;
  d.stage = 'carry';
  return true;
}

/** 주문을 지운다. 들고 있던 음식은 재고로 돌아간다 */
export function dropDish(d: Dish) {
  if (d.stage === 'carry') changeStock(d.item, 1);
  G.dishes = G.dishes.filter((o) => o !== d);
}

/** 나르던 사람이 손을 뗐다. 들고 있던 음식은 재고로 돌아가고 주문은 다시 기다린다 */
export function releaseDish(d: Dish) {
  if (d.stage === 'carry') changeStock(d.item, 1);
  if (d.stage !== 'table') d.stage = 'wait';
  delete d.serverId;
  delete d.heatFrom;
  delete d.seenAt;
}

/** 손님 앞에 놓는다. guest = null이면 주인공이다. 손님이 의자에 앉아 있으면 cell은 그 앞 탁자 칸이고, 서 있으면 없다(손에 들고 먹는다) */
export function setDown(d: Dish, guest: Npc | null, until: number, cell?: [number, number]) {
  d.stage = 'table';
  d.until = until;
  if (cell) d.cell = cell;
  delete d.serverId;
  G.innServed = { day: dayOf(), n: servedToday() + 1 };
  if (guest) guest.ateOut = dayOf(); // 여관에서 먹은 사람은 그날 집 저녁 몫을 먹지 않는다
}

export const ateOutToday = (n: Npc) => n.ateOut === dayOf();
/** 오늘 여관에서 먹은 식구의 몫 (집 저녁 끼니에서 뺀다) */
export const ateOutMeals = (h: Building) => G.npcs.filter((n) => n.home === h && ateOutToday(n)).length * ADULT_MEALS;

/** 여관에 저녁을 먹으러 오는 외지인 (도망자·길가 사람은 빼고) */
const TRAVELERS = ['무역주 상인', '상단 호위', '기사', '징세관', '헌터', '점술사'];
export const isTraveler = (n: Npc) => !!n.outsider && !n.fugitive && !n.roadRole && TRAVELERS.includes(n.job);
export const travelerSlot = () => `${dayOf()}:traveler`;
const TRAVELER_PLAN: Plan = { key: 'tavern', label: '여관에서 저녁을 먹는다', zone: 'inn' };
/** 이때가 지나면 새로 먹으러 나서지 않는다 */
const TRAVELER_LAST = 20.5;
/**
 * 외지인이 저녁을 먹으러 여관에 가는 일과 (schedule.ts plan). 18시부터 사람마다 조금씩 다른 때 나서고, 좌판을 보는 상인은 19시에 나선다.
 * 하루 한 번 주문하고, 시킨 음식이 있는 동안만 머문다. 낼 음식이 없으면 그냥 돌아간다
 */
export function travelerPlanFor(n: Npc, h: number): Plan | null {
  if (!isTraveler(n) || (n.departAt && G.mins >= n.departAt)) return null;
  if (G.dishes.some((d) => d.guestId === n.id)) return TRAVELER_PLAN;
  const from = n.job === '무역주 상인' ? 19 : 18 + (n.id % 4) * 0.25;
  return h >= from && h < TRAVELER_LAST && n.tavernSlot !== travelerSlot() ? TRAVELER_PLAN : null;
}

/** 오늘 저녁 아직 여관에 오지 않은 외지인 수. 먹을 데가 여관뿐이라 주민에게는 이만큼 남기고 판다 */
export const travelersDue = () => (hourOf() >= TRAVELER_LAST ? 0
  : G.npcs.filter((n) => isTraveler(n) && !(n.departAt && G.mins >= n.departAt) && n.tavernSlot !== travelerSlot()).length);

/** 받아 둔 주문이 밀린 조리사·여관 주인인가 (새 이야기를 받지 않는다. units/chat.ts markOverdue) */
export const hasOrders = (n: Npc) => SERVERS.includes(n.job) && G.dishes.some((d) => d.stage !== 'table');

/** 이 사람이 나르고 있는 음식 */
export const dishCarriedBy = (id: number) => G.dishes.find((d) => d.stage === 'carry' && d.serverId === id);
/** 의자 없이 서서 먹는 사람이 손에 든 음식 */
export const dishHeldBy = (id: number) => G.dishes.find((d) => d.stage === 'table' && !d.cell && d.guestId === id);
