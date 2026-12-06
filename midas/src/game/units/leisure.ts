// 빈 시간에 무엇을 할지 성향으로 고른다 (림월드식 점수 고르기).
//
// 일하는 시간은 schedule.ts의 직업표대로 고정이다 (스타듀식: 이 시간엔 이 사람이 여기 있다).
// 직업표가 "쉬는 시간"(한낮 휴식, 저녁, 쉬는 날)을 내놓으면, 여기서 할 일 후보마다 점수를 매기고
// 가장 높은 것을 고른다. 점수 = 기본값 + 성향 × 무게 + 욕구·상황 보너스 + 사람·날마다 다른 흔들림.
//
// 한 번 고르면 그 칸(slot)이 끝날 때까지 바꾸지 않는다 (n.pastime에 기억).
// 매 턴 다시 고르면 두 일 사이를 오락가락하고, plan()은 다른 곳에서도 여러 번 불리기 때문이다.
// 흔들림도 Math.random이 아니라 (사람 번호, 날짜, 칸)으로 만든 값이라 같은 칸에서는 늘 같은 답이 나온다.
//
// 고른 이유는 n.why에 남는다. 고른 사람을 누르면 화면 왼쪽 위 정보창에 보인다 (ui/hud.ts).

import { G } from '../core/state';
import { isWet } from '../core/time';
import type { Building, Npc, Plan, TraitName } from '../core/types';
import { guardH, houses } from '../map/map';
import { P, pMonster } from '../player/player';
import { houseName } from '../village/economy';
import { dailyMealsOf, ensureHouseFields, pantryMealsOf } from '../village/farmEconomy';
import { family } from './people';

/** 직업표에서 이 key들이 나오면 "쉬는 시간"이다 */
export const FREE_KEYS = ['noon', 'eve', 'rest', 'idle'];

/** 쉬는 날이 있는 직업 (7일에 하루, 일하는 시간 전체가 쉬는 시간이 된다) */
export const DAYOFF_JOBS = ['농부', '흙꾼', '강꾼', '상인', '보온석 관리인'];
export const isDayOff = (day: number) => day % 7 === 6;

/** 할 일 후보 하나 */
interface Option {
  plan: Plan;
  indoor: boolean; // 비·눈 오는 날 밖에 나가면 점수가 깎인다
  score: number;
  why: string; // 점수를 가장 많이 올린 이유 (예: '유대 82')
}

/** (a, b, c)로 0 이상 1 미만의 고정된 값. 같은 입력이면 늘 같은 값 */
function hash01(a: number, b: number, c: number): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** 문자열 → 숫자 (칸 이름을 hash01에 넣으려고) */
function strNum(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

/** 성향 점수 조각: 값 × 무게. why를 정하려고 어느 성향이 얼마나 올렸는지 함께 돌려준다 */
const tr = (n: Npc, t: TraitName, w: number): [number, string] => [n.tr[t] * w, `${t} ${n.tr[t]}`];
const lowTr = (n: Npc, t: TraitName, w: number): [number, string] => [(100 - n.tr[t]) * w, `${t} ${n.tr[t]}(낮음)`];

/** 조각들을 더하고, 가장 크게 더한 조각을 이유로 삼는다 */
function sum(base: number, parts: [number, string][]): [number, string] {
  let s = base;
  let best: [number, string] = [0, '버릇'];
  for (const p of parts) {
    s += p[0];
    if (p[0] > best[0]) best = p;
  }
  return [s, best[1]];
}

/** 이웃집 하나 (내 집이 아니고 사람이 사는 집). 사람·날마다 다른 집이 나온다 */
function neighborOf(n: Npc, day: number): Building | null {
  const list = houses.filter((h) => h !== n.home && family(h).length > 0);
  if (!list.length) return null;
  return list[Math.floor(hash01(n.id, day, 7) * list.length)];
}

/** 굶는 집 (내 집 빼고 가장 오래 굶은 집) */
function hungryHouse(n: Npc): Building | null {
  const list = houses.filter((h) => h !== n.home && family(h).length > 0 && h.hunger >= 2);
  list.sort((a, b) => b.hunger - a.hunger);
  return list[0] ?? null;
}

/**
 * 쉬는 시간 하나에 할 일을 고른다.
 * slot = 이 쉬는 시간의 이름 (예: '12:noon'). 같은 slot이면 기억해 둔 답을 그대로 돌려준다.
 * free = 직업표가 내놓은 원래 쉬는 일 (아무것도 끌리지 않으면 이걸 한다)
 * work = 이 사람의 평소 일 (야망이 높으면 쉬는 시간에도 한다). 없으면 null
 */
export function choosePastime(n: Npc, h: number, day: number, slot: string, free: Plan, work: Plan | null, dayOff: boolean): Plan {
  if (n.pastime && n.pastime.slot === slot) return n.pastime.plan;

  const wet = isWet(G.weather) || G.weather === '눈'; // 비·눈 오는 날은 밖에 나가기 싫다
  const evening = h >= 17;
  const home = n.home;
  const danger = G.foes.some((f) => f.aggr && !f.follow) || (n.scaredUntil || 0) > G.mins || pMonster();
  const opts: Option[] = [];
  const add = (plan: Plan, indoor: boolean, sc: [number, string]) => opts.push({ plan, indoor, score: sc[0], why: sc[1] });

  // ── 원래 쉬는 일 (직업표 그대로) ──
  add(free, free.zone === 'home' || free.zone === 'bed', sum(25, [tr(n, '생존', 0.15)]));

  // ── 집에서 쉰다 ──
  if (free.zone !== 'home') add({ key: 'noon', label: '집에서 쉰다', zone: 'home' }, true, sum(18, [tr(n, '생존', 0.15)]));

  // ── 장터에서 이웃과 수다 ──
  if (free.key !== 'eve') add({ key: 'eve', label: '장터에서 이웃과 수다를 떤다', zone: 'market', wander: 1 }, false, sum(10, [tr(n, '유대', 0.3)]));

  // ── 이웃집에 들른다 ──
  const nb = neighborOf(n, day);
  if (nb) add({ key: 'visit', label: `${houseName(nb)} 집에 들러 이야기를 나눈다`, zone: 'to', to: nb }, true, sum(0, [tr(n, '유대', 0.45)]));

  // ── 플레이어(너)를 찾아온다: 인연이 친한 사이(30) 이상일 때 ──
  // 도망자(프롤로그 6장 움막 등)일 때는 찾아오지 않는다: 숨은 곳에 사람이 드나들면 안 되고, 부모가 움막에 눌러살게 된다
  if ((n.bond || 0) >= 30 && !P.gone && !pMonster() && !P.fugitive && P.home && P.home !== home)
    add({ key: 'visit', label: '너의 집에 들른다', zone: 'to', to: P.home }, true, sum(0, [tr(n, '유대', 0.3), [(n.bond || 0) * 0.4, `인연 ${n.bond}`]]));

  // ── 쉬는 시간에도 일한다 (야망, 집이 가난하면 더) ──
  if (work) {
    const poor: [number, string] = [home.money < 12 ? 15 : 0, '집이 가난하다'];
    add({ ...work, label: `${dayOff ? '쉬는 날인데도' : '쉬는 시간에도'} ${work.label}` }, work.zone === 'tdesk' || work.zone === 'home', sum(-15, [tr(n, '야망', 0.45), poor]));
  }

  // ── 연방 직위 시험 공부 (20세부터 응시할 수 있다) ──
  if (n.age >= 20) add({ key: 'book', label: '연방 직위 시험을 준비한다', zone: 'home' }, true, sum(-10, [tr(n, '야망', 0.4), tr(n, '세뇌', 0.1)]));

  // ── 굶는 이웃을 돌본다 (양심. 내 집에 여유가 없으면 못 한다) ──
  const hungry = hungryHouse(n);
  // 남의 집에 돈을 내주거나 남은 곡식을 나누는 건 양심이 아주 높은 사람(90 이상)만 한다
  const hasFoodSpare = pantryMealsOf(home) > dailyMealsOf(home) * 2;
  if (hungry && (hasFoodSpare || home.money >= 8) && n.tr.양심 >= 90)
    add({ key: 'care', label: `${houseName(hungry)} 집에 먹을 것을 나눠 준다`, zone: 'to', to: hungry }, true, sum(-10, [tr(n, '양심', 0.6)]));

  // ── 초소에 들러 마을 소식을 전한다 (세뇌) ──
  add({ key: 'tell', label: '경비 초소에 들러 마을에서 본 것을 알린다', zone: 'to', to: guardH }, true, sum(-15, [tr(n, '세뇌', 0.45)]));

  // ── 강둑에서 무역주 쪽을 바라본다 (연방을 의심하거나 혼자 움직이는 사람) ──
  add({ key: 'gaze', label: '강둑에 앉아 무역주 쪽을 오래 바라본다', zone: 'bank', wander: 1 }, false, sum(-15, [lowTr(n, '세뇌', 0.25), lowTr(n, '유대', 0.2), tr(n, '야망', 0.1)]));

  // ── 해 지기 전에 문을 걸어 잠근다 (생존. 마을에 위험이 있으면 더) ──
  if (evening) add({ key: 'lock', label: '해 지기 전에 집에 들어가 문을 걸어 잠근다', zone: 'home' }, true, sum(-10, [tr(n, '생존', 0.4), [danger ? 30 : 0, '마을이 위험하다']]));

  // ── 욕구가 급하면 성향보다 먼저 ──
  if (home.hunger >= 2) add({ key: 'scrounge', label: '먹을 것을 구하러 장터를 뒤진다', zone: 'market', wander: 1, free: 1 }, false, [90, '며칠째 굶었다']);
  if (home.noStone && evening) add({ key: 'borrow', label: '보온석 값을 빌리러 집집마다 다닌다', zone: 'houses', wander: 1, free: 1 }, false, [70, '보온석이 없다']);

  // ── 점수 마무리: 한낮 볕 + 흔들림, 가장 높은 것 ──
  const salt = strNum(slot);
  let best = opts[0];
  let bestS = -1e9;
  opts.forEach((o, i) => {
    let s = o.score;
    if (wet && !o.indoor) s -= 15 + n.tr.생존 * 0.2;
    s += hash01(n.id, salt, i) * 15;
    if (s > bestS) {
      bestS = s;
      best = o;
    }
  });

  // 고른 일의 효과 (칸마다 한 번)
  if (best.plan.key === 'care' && best.plan.to) {
    ensureHouseFields(home);
    ensureHouseFields(best.plan.to);
    const spareEntry = pantryMealsOf(home) > dailyMealsOf(home) * 2
      ? Object.entries(home.pantry!).find(([, q]) => q > 0)
      : undefined;
    if (spareEntry) {
      const [cid] = spareEntry;
      home.pantry![cid]--;
      if (home.pantry![cid] <= 0) delete home.pantry![cid];
      best.plan.to.pantry![cid] = (best.plan.to.pantry![cid] ?? 0) + 1;
    } else if (home.money >= 8) {
      home.money -= 4;
      best.plan.to.money += 4;
    }
  }
  if (work && best.plan.key === work.key) n.otDay = day; // 그날 품삯을 조금 더 받는다 (economy.ts wage)

  n.pastime = { slot, plan: best.plan };
  n.why = best.plan === free ? '' : `${best.why} → ${best.plan.label}`;
  return best.plan;
}
