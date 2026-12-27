// 여관 서빙: 주문(tradeEconomy.ts stepTavernVisit) → 화덕에서 데운다 → 들고 간다 → 손님 앞에 놓고 값을 받는다 → 먹는다.
// 음식의 자리와 수는 dishes.ts가 갖고, 여기는 사람을 움직인다. 세계 난수를 쓰지 않는다.
import { G } from '../core/state';
import type { Dish, Npc, Plan, Pos } from '../core/types';
import { innH } from '../map/map';
import { NEW_ROOMS } from '../map/roomPlan';
import { bfs, cheb } from '../map/path';
import { P } from '../player/player';
import { isDowned } from '../units/body';
import { playerSeat, seatAt } from '../units/seats';
import { PLAYER_ID } from '../units/thoughts';
import { dropDish, inInn, releaseDish, SERVERS, setDown, takeDish } from './dishes';
import { addNpcLog } from './farmEconomy';
import { payPlayerMeal, playerBite, servesPlayer } from './playerDining';
import { payTavernMeal } from './tradeEconomy';

/** 화덕 앞 칸 (여관 방 기준): 큰 벽난로 바로 아래 */
const FIRE = NEW_ROOMS['중앙 여관'].fire!, HEARTH: Pos = [FIRE[0] + 1, FIRE[1] + 1];
const HEAT_MINS = 6;
const EAT_MINS = 30;
/** 이만큼 기다려도 음식이 안 나오면 손님이 단념한다 */
const PATIENCE = 150;
/** 나르던 사람이 이만큼 다른 일에 붙들리면 (다침·도망·긴 이야기) 주문을 다른 사람에게 넘긴다 */
const STALLED = 20;

const TURN_MINS = 2;

const guestOf = (d: Dish) => G.npcs.find((n) => n.id === d.guestId && inInn(n) && !isDowned(n.body));
/** 손님이 있는 칸. 여관을 나갔으면(주인공은 의자에서 일어났으면) undefined */
const guestAt = (d: Dish): { x: number; y: number } | undefined => (d.guestId === PLAYER_ID ? playerSeat() && P : guestOf(d));

/** 한 턴에 한 번: 다 먹은 상을 치우고, 떠난 손님과 멈춘 서빙을 정리한다 */
export function stepDishes() {
  for (const d of [...G.dishes]) {
    if (d.stage === 'table') {
      if (d.guestId === PLAYER_ID) playerBite(d, TURN_MINS / EAT_MINS);
      if (G.mins >= (d.until ?? 0)) dropDish(d);
      continue;
    }
    const guest = guestOf(d);
    if (!guestAt(d) || G.mins - d.at > PATIENCE) {
      dropDish(d);
      if (guest) addNpcLog(guest, '여관 난롯가에 모여 이야기를 나눴다');
    } else if (d.serverId !== undefined && G.mins - (d.seenAt ?? 0) > STALLED) releaseDish(d);
  }
}

/** 다음에 나를 주문: 의자에 앉은 손님부터, 그다음은 먼저 시킨 차례. 아직 자리로 걸어가는 손님은 기다린다 */
function nextOrder(server: Npc): Dish | undefined {
  const ready = G.dishes.filter((d) => d.stage === 'wait' && d.serverId === undefined &&
    (d.guestId === PLAYER_ID ? !!playerSeat() && servesPlayer(server) : guestOf(d)?.path.length === 0));
  const standing = (d: Dish) => { const g = guestAt(d)!; return seatAt(g.x, g.y) ? 0 : 1; };
  return ready.sort((a, b) => standing(a) - standing(b) || a.at - b.at || a.guestId - b.guestId)[0];
}

/** 조리사와 여관 주인이 이번 턴에 서빙을 하면 true */
export function stepServe(n: Npc, p: Plan, stepTo: (npc: Npc, cell: number) => void): boolean {
  if (!G.dishes.length || !SERVERS.includes(n.job) || p.zone !== 'inn' || p.key === 'sleep' || n.carry || !inInn(n)) return false;
  let d = G.dishes.find((o) => o.serverId === n.id && o.stage !== 'table');
  if (!d) {
    d = nextOrder(n);
    if (!d) return false;
    d.serverId = n.id;
  }
  d.seenAt = G.mins;
  if (n.key !== 'serve') n.path = [];
  n.key = 'serve'; // 끝나면 일과의 key와 달라서 npcAI가 새 자리를 잡아 준다
  n.label = '여관 손님에게 식사를 내온다';

  const w = innH.warp!;
  const guest = guestAt(d), diner = guestOf(d) ?? null; // diner = null이면 주인공
  if (!guest) return true; // 다음 stepDishes가 치운다
  const goal: Pos = d.stage === 'wait' ? [w.x + HEARTH[0], w.y + HEARTH[1]] : [guest.x, guest.y];
  if (cheb(n, { x: goal[0], y: goal[1] }) > 1) {
    if (!n.path.length || G.tick % 4 === 0) n.path = bfs(n.x, n.y, goal[0], goal[1]) ?? [];
    if (n.path.length) stepTo(n, n.path.shift()!);
    return true;
  }
  n.path = [];
  if (d.stage === 'wait') {
    n.facing = [0, -1];
    d.heatFrom ??= G.mins;
    if (G.mins - d.heatFrom >= HEAT_MINS && !takeDish(d)) dropDish(d);
    return true;
  }
  if (guest.x !== n.x) n.facing = [Math.sign(guest.x - n.x), 0];
  else if (guest.y !== n.y) n.facing = [0, Math.sign(guest.y - n.y)];
  if (!(diner ? payTavernMeal(diner, d.item, d.spree) : payPlayerMeal(d.item))) {
    dropDish(d); // 그새 돈이 떨어졌다. 음식은 재고로 돌아간다
    return true;
  }
  const seat = seatAt(guest.x, guest.y);
  setDown(d, diner, G.mins + EAT_MINS, seat && [seat.pos[0] + seat.face[0], seat.pos[1]]);
  return true;
}
