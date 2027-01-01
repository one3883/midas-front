// 집 저녁상 차리기: 집에 먼저 온 어른(학생 포함)이 곳간에서 꺼내 요리하고, 식구가 모이면 상에 올려 함께 먹는다.
// 자료와 자리는 supper.ts가 갖고, 여기는 사람을 움직이고 곳간을 연다. 세계 난수를 쓰지 않는다.
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { HomeSupper, Npc, Plan, Pos } from '../core/types';
import { B, W } from '../map/map';
import { cheb, roadPath } from '../map/path';
import { family } from '../units/people';
import { ateOutToday } from './dishes';
import { addNpcLog, ensureHouseFields, takeMeals } from './farmEconomy';
import { noteGiftsEaten } from './gifts';
import { houseSpots } from './storage';
import { closeSupper, isHome, placeOf, plateOf, putBackPot, SUPPER_END, supperOf, tableOf } from './supper';

const COOK_MINS = 12;
const EAT_MINS = 30;
/** 이때 전에는 상을 차리지 않는다 (20시까지 일하는 식구를 기다린다) */
const SERVE_FROM = 20.1;
/** 오는 중인 식구를 이때까지만 기다린다 */
const WAIT_UNTIL = 20 + 1 / 3;
/** 요리하던 사람이 이만큼 다른 일에 붙들리면 다른 식구가 맡는다 */
const STALLED = 20;

/** 한 턴에 한 번: 지난 상을 치우고, 멈춘 요리를 다른 식구에게 넘긴다. 21시 결산(settle)보다 뒤에 부른다 */
export function stepSuppers() {
  const h = hourOf();
  for (const s of [...G.suppers]) {
    const home = B[s.houseId];
    if (s.day !== dayOf() || h >= SUPPER_END) {
      if (home) putBackPot(home, s);
      G.suppers = G.suppers.filter((o) => o !== s);
    } else if (s.stage !== 'table' && s.cookId !== undefined && G.mins - (s.seenAt ?? 0) > STALLED) {
      putBackPot(home, s);
      delete s.cookId;
      delete s.prepFrom;
    }
  }
}

/** 한 사람 몫을 곳간에서 꺼낸다. 하나도 없으면 빈손이다 */
function takePlate(s: HomeSupper, n: Npc) {
  const given = Object.keys(n.home.fromPlayer ?? {});
  const { fed, ids } = takeMeals(n.home, 2, n);
  const gift = ids.find((id) => given.includes(id));
  // 앞사람 몫을 만들고 남은 자투리면 앞사람과 같은 음식이다
  if (fed > 0) s.plates.push({ npcId: n.id, item: ids.length ? plateOf(gift ?? ids[ids.length - 1]) : s.plates.at(-1)?.item ?? 'soup', meals: fed });
  return fed;
}

/** 집에 온 식구 몫을 꺼낸다. 모자라면 먼저 받은 사람부터 먹는다 */
function fillPot(s: HomeSupper, cook: Npc) {
  const here = family(cook.home).filter((m) => s.who.includes(m.id) && isHome(m) && !ateOutToday(m));
  const gifted = new Set(Object.values(cook.home.giftTo ?? {})); // 선물을 받은 사람이 먼저 꺼내고, 남는 몫을 식구가 나눈다
  here.sort((a, b) => Number(gifted.has(b.id)) - Number(gifted.has(a.id)) || a.id - b.id);
  noteGiftsEaten(cook.home, () => { for (const m of here) takePlate(s, m); });
  s.stage = 'carry';
}

function lay(s: HomeSupper, cook: Npc) {
  s.stage = 'table';
  s.until = G.mins + EAT_MINS;
  G.econStats.consumedMeals += closeSupper(cook.home);
}

/** 저녁 일과인 사람의 한 턴. 했으면 true (units/npcAI.ts) */
export function stepSupper(n: Npc, p: Plan, stepTo: (npc: Npc, cell: number) => void): boolean {
  const table = p.key === 'supper' ? tableOf(n.home) : null;
  if (!table) return false;
  if (n.key !== 'supper') n.path = [];
  n.key = 'supper';
  n.plan = p;
  n.label = p.label;
  const go = ([x, y]: Pos, near = 0) => {
    if (cheb(n, { x, y }) <= near) {
      n.path = [];
      return true;
    }
    if (n.path.at(-1) !== y * W + x) n.path = roadPath(n.x, n.y, x, y) ?? [];
    if (n.path.length) stepTo(n, n.path.shift()!);
    return false;
  };
  if (!isHome(n)) {
    n.label = '집으로 걸어가고 있다';
    go(table.places[0].pos);
    return true;
  }
  ensureHouseFields(n.home);
  let s = supperOf(n.home);
  if (!s) G.suppers.push(s = { houseId: n.home.id, day: dayOf(), stage: 'cook', who: [], plates: [] });
  if (!s.who.includes(n.id)) s.who.push(n.id);
  if (s.stage !== 'table' && s.cookId === undefined) s.cookId = n.id;

  if (s.stage !== 'table' && s.cookId === n.id) {
    s.seenAt = G.mins;
    n.label = '저녁상을 차린다';
    if (s.stage === 'cook') {
      // 벽난로가 있는 집은 불 앞에서, 없는 집은 곳간 앞에서 차린다
      const spot = table.hearth ?? houseSpots(n.home).pantry;
      if (!go(spot, table.hearth ? 0 : 1)) return true;
      n.facing = table.hearth ? [0, -1] : [Math.sign(spot[0] - n.x), Math.sign(spot[1] - n.y)];
      s.prepFrom ??= G.mins;
      const h = hourOf();
      const coming = family(n.home).some((m) => m.key === 'supper' && !isHome(m));
      if (G.mins - s.prepFrom >= COOK_MINS && h >= SERVE_FROM && (!coming || h >= WAIT_UNTIL)) fillPot(s, n);
      return true;
    }
  }
  const place = placeOf(n);
  if (place) {
    if (!go(place.pos)) return true;
    n.facing = [...place.face];
  } else {
    n.path = [];
  }
  if (s.stage === 'carry' && s.cookId === n.id) {
    lay(s, n);
    addNpcLog(n, `집에서 저녁상을 차렸다 (${s.plates.length}그릇)`);
  }
  if (s.stage !== 'table') return true;
  const mine = () => s.plates.some((o) => o.npcId === n.id);
  // 늦게 온 식구는 앉으면서 제 몫을 꺼낸다
  if (!mine() && !ateOutToday(n) && G.mins < (s.until ?? 0)) noteGiftsEaten(n.home, () => { G.econStats.consumedMeals += takePlate(s, n); });
  n.label = !mine() && !ateOutToday(n) ? '빈 상 앞에 앉아 있다' : G.mins < (s.until ?? 0) ? '식구와 저녁을 먹는다' : '상을 물리고 식구와 앉아 있다';
  return true;
}
