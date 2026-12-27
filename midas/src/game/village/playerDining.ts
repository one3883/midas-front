// 주인공이 여관에서 앉아 먹기: 빈 의자에 서면 앉고(units/seats.ts playerSeat), [식사 시키기]로 주문한다.
// 주문 뒤는 주민과 같은 길이다: 조리사나 여관 주인이 데워서 들고 오고(innService.ts), 그때 값을 치른다.
// 음식이 앞에 있고 앉아 있는 동안만 배부름이 차오른다. 일어나면 남은 음식은 그대로 있다가 치워진다. 세계 난수를 쓰지 않는다.
import { G } from '../core/state';
import type { Dish, Npc } from '../core/types';
import { innH } from '../map/map';
import { eat, FULL_PER_MEAL, TOO_FULL } from '../player/hunger';
import { P } from '../player/player';
import { gainStamina } from '../player/stamina';
import { STAMINA_PER_MEAL } from '../rules/stamina';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { playerSeat } from '../units/seats';
import { PLAYER_ID } from '../units/thoughts';
import { canOrder, INN_MENU, inInn, orderDish, SERVERS } from './dishes';
import { GOODS } from './goods';
import { refusesPlayerTrade } from './shopClosure';

/** 이 사람이 주인공의 주문을 받아 주나 (지명수배와 깊은 원한은 가게 거래와 같은 문턱) */
export const servesPlayer = (n: Npc) => (P.wantedLevel ?? 0) < 2 && !refusesPlayerTrade(n);

export const playerDish = () => G.dishes.find((d) => d.guestId === PLAYER_ID);

/** 의자에 앉았을 때의 [E] 단추 이름. 앉지 않았으면 null(다른 손일을 한다), 이미 시켰으면 빈 문자열 */
export const dineLabel = (): string | null => (!playerSeat() ? null : playerDish() ? '' : '식사 시키기');

/** 음식 하나를 시킨다. 시켰으면 true */
export function orderForPlayer(id: string): boolean {
  if (!playerSeat() || P.full >= TOO_FULL || G.money < GOODS[id].price || !canOrder(id)) return false;
  return !!orderDish({ id: PLAYER_ID }, id, false);
}

/** 앉은 자리에서 음식을 고른다 */
export function openInnMenu() {
  if (!playerSeat() || playerDish()) return;
  if (P.full >= TOO_FULL) {
    log('배가 불러 더 들어가지 않는다.');
    return;
  }
  if (!G.npcs.some((n) => SERVERS.includes(n.job) && inInn(n) && servesPlayer(n))) {
    log('자리에 앉아 기다려도 주문을 받으러 오는 사람이 없다.');
    return;
  }
  choose(`무엇을 시킬까? (가진 돈 ${G.money}닢)`, [
    ...INN_MENU.map((id) => {
      const { name, price } = GOODS[id];
      const why = !canOrder(id) ? '지금은 없다' : G.money < price ? `${price}닢, 돈이 모자란다` : '';
      return { label: `${name} (${why || `${price}닢`})`, disabled: !!why, fn: () => { if (orderForPlayer(id)) log('주문을 넣었다. 앉아서 음식이 나오기를 기다린다.'); } };
    }),
    { label: '그만둔다', fn: () => {} },
  ], '나레이션');
}

/** 음식을 받고 값을 치른다. 돈이 모자라면 false */
export function payPlayerMeal(item: string): boolean {
  const { name, price } = GOODS[item];
  if (G.money < price) {
    log('주머니를 뒤져도 돈이 모자란다. 음식은 도로 주방으로 들어갔다.');
    return false;
  }
  G.money -= price;
  innH.money += price;
  innH.dailyEarned = (innH.dailyEarned ?? 0) + price;
  innH.lastGoodsInfo = `여관 손님 ${name} 판매`;
  log(`${name} 한 그릇이 앞에 놓였다. ${price}닢을 치렀다.`);
  return true;
}

/** 앉아 먹는 한 턴. share = 이 턴에 먹는 몫(한 그릇 = 1). 다 먹으면 가방에서 꺼내 먹은 것과 같은 만큼 찬다 */
export function playerBite(d: Dish, share: number) {
  if (!playerSeat()) return;
  const meals = GOODS[d.item].foodMeals * share;
  eat(meals * FULL_PER_MEAL);
  gainStamina(meals * STAMINA_PER_MEAL, '');
  if (G.mins >= (d.until ?? 0)) log('그릇을 바닥까지 비웠다.');
}
