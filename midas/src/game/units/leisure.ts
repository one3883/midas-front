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

import { lot01 } from '../core/lot';
import { G } from '../core/state';
import { isWet, seasonOf } from '../core/time';
import type { Building, Npc, Plan, TraitName } from '../core/types';
import { guardH, houses, innH, parentsH } from '../map/map';
import { onTheRun, P, pMonster } from '../player/player';
import { HARD_HUNGER } from '../rules/hardship';
import { houseName } from '../village/economy';
import { dailyMealsOf, ensureHouseFields, pantryMealsOf } from '../village/farmEconomy';
import { fieldTripOf } from '../village/fieldTrips';
import { getNpcRelScore, recordMutualAction } from '../village/lifeStories';
import { pleaTarget, resolvePlea } from '../village/plea';
import { drawnTo, saving } from '../village/wants';
import { copingOf, traumaBand } from './coping';
import { family } from './people';
import { TRAIT_LABEL } from './relations';

/** 직업표에서 이 key들이 나오면 "쉬는 시간"이다 */
export const FREE_KEYS = ['noon', 'eve', 'rest', 'idle'];

/** 쉬는 날이 있는 직업 (7일에 하루, 일하는 시간 전체가 쉬는 시간이 된다) */
export const DAYOFF_JOBS = ['농부', '흙꾼', '강꾼', '상인', '보온석 관리인'];
export const isDayOff = (day: number) => day % 7 === 6;

/**
 * 일터와 집만 오가는 사람: 서민과 약초꾼의 집 네 사람 (2027-01-01 사용자 결정. 광장·장터·여관이 너무 붐볐다).
 * 쉬는 시간에는 집에 있는다. 볼일이 있는 걸음(장보기·먹을 것 청하기·굶는 이웃 돕기·축제·수업)은 그대로 한다
 */
export const homebound = (n: Npc) => !!n.common || !!n.odd;
/** 파티로 외곽에 나간 날인가: 의뢰를 들고 나갔거나(venture.ts) 주인공을 따라 성 밖에 나섰다 (classmateCompanion.ts) */
export const roamedToday = (n: Npc, day: number) => n.outDay === day || !!fieldTripOf(n);
/** 외곽에 나간 날 저녁, 여관에 들르는 때 */
const INN_FROM = 18;
const ERRANDS = new Set(['scrounge', 'borrow', 'care']);

/** 집에만 있는 사람도 외곽에 나간 날 저녁에는 여관에 모인다. 그런 때가 아니면 null */
export function afterRoaming(n: Npc, h: number, day: number): Plan | null {
  if (h < INN_FROM || !homebound(n) || !roamedToday(n, day)) return null;
  const slot = `${day}:roamed`;
  if (n.pastime?.slot !== slot) {
    n.pastime = { slot, plan: { key: 'tavern', label: '여관에 모여 식사와 이야기를 나눈다', zone: 'inn', wander: 1 } };
    n.why = '외곽에 나갔다 왔다';
  }
  return n.pastime.plan;
}

/** 할 일 후보 하나 */
interface Option {
  plan: Plan;
  indoor: boolean; // 비·눈 오는 날 밖에 나가면 점수가 깎인다
  score: number;
  why: string; // 점수를 가장 많이 올린 이유 (예: '유대 82')
}


/** 문자열 → 숫자 (칸 이름을 hash01에 넣으려고) */
function strNum(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

/** 성향 점수 조각: 값 × 무게. why를 정하려고 어느 성향이 얼마나 올렸는지 함께 돌려준다 */
const tr = (n: Npc, t: TraitName, w: number): [number, string] => [n.tr[t] * w, `${TRAIT_LABEL[t]} ${n.tr[t]}`];
const lowTr = (n: Npc, t: TraitName, w: number): [number, string] => [(100 - n.tr[t]) * w, `${TRAIT_LABEL[t]} ${n.tr[t]}(낮음)`];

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

/** 이웃집 하나: 친구/연인이 사는 집을 우선 떠올리고, 없으면 날짜 기반 이웃집 */
function neighborOf(n: Npc, day: number): { house: Building; friend?: Npc } | null {
  const dear = drawnTo(n); // 함께 살고 싶은 사람이 있으면 그 집부터 떠올린다
  if (dear && dear.home !== n.home && !dear.home.visitor) return { house: dear.home, friend: dear };
  const rels = n.life?.rels;
  if (rels) {
    const friends = G.npcs
      .filter((m) => m !== n && m.home !== n.home && family(m.home).length > 0 && (rels[m.id]?.score ?? 0) >= 20)
      .sort((a, b) => (rels[b.id]?.score ?? 0) - (rels[a.id]?.score ?? 0));
    if (friends.length) {
      const f = friends[Math.floor(lot01(n.id, day, 5) * Math.min(2, friends.length))];
      return { house: f.home, friend: f };
    }
  }
  const list = houses.filter((h) => h !== n.home && family(h).length > 0);
  if (!list.length) return null;
  return { house: list[Math.floor(lot01(n.id, day, 7) * list.length)] };
}

/** 굶는 집 (내 집 빼고 가장 오래 굶은 집) */
function hungryHouse(n: Npc): Building | null {
  const list = houses.filter((h) => h !== n.home && family(h).length > 0 && h.hunger >= 2);
  list.sort((a, b) => b.hunger - a.hunger);
  return list[0] ?? null;
}

/** 생존본능(자기보호)과 가족 유대(의리)가 모두 낮은 방탕형 주민인지 */
export const isRecklessTavernGoer = (n: Npc) => n.tr.자기보호 < 40 && n.tr.의리 < 40;

/** 여관에서 돈을 써도 집 식량·겨울 보온석 값이 남도록 남겨 두어야 하는 최소 여유금 */
export function tavernCashReserve(day: number, home: Building): number {
  return seasonOf(day) === '겨울' && !home.noStone ? G.stonePrice + 6 : 6;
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
  let opts: Option[] = [];
  const add = (plan: Plan, indoor: boolean, sc: [number, string]) => opts.push({ plan, indoor, score: sc[0], why: sc[1] });
  // 트라우마 50 이상이면 버티는 법(units/coping.ts)이 쉬는 시간을 끌어당긴다. 75 이상이면 더 세게
  const coping = copingOf(n);
  const band = traumaBand(n);
  const griefPull = band >= 2 ? 60 : band === 1 ? 30 : 0;

  // ── 원래 쉬는 일 (직업표 그대로) ──
  add(free, free.zone === 'home' || free.zone === 'bed', sum(25, [tr(n, '자기보호', 0.15)]));

  // ── 집에서 쉰다 ──
  if (free.zone !== 'home') add({ key: 'noon', label: '집에서 쉰다', zone: 'home' }, true, sum(18, [tr(n, '자기보호', 0.15)]));

  // ── 장터에서 이웃과 수다 (사교성) ──
  if (free.key !== 'eve') add({ key: 'eve', label: '장터에서 이웃과 수다를 떤다', zone: 'market', wander: 1 }, false, sum(14, [tr(n, '사교성', 0.35)]));

  // ── 광장·여관 앞마당에 나간다: 마을 한가운데라 한낮엔 볕 쬐러, 저녁엔 소식 들으러 모인다 (map.ts squareT) ──
  if (free.zone !== 'square') add({ key: 'square', label: evening ? '광장에 나가 오늘 소식을 듣는다' : '광장 우물가에서 볕을 쬐며 쉰다', zone: 'square', wander: 1 }, false, sum(evening ? 12 : 16, [tr(n, '사교성', 0.3)]));

  // ── 여관 모임 (드워프 포트리스식 선술집): 일 후 저녁·비 오는 날 모여 먹고 이야기한다 ──
  if (n.home !== innH && n.job !== '현자' && free.zone !== 'inn') {
    const reckless = isRecklessTavernGoer(n);
    const reserve = tavernCashReserve(day, home);
    const hasSurplus = home.money >= reserve + 4;
    const innFriends = G.npcs.filter(
      (m) => m !== n && m.life && getNpcRelScore(n, m.id) >= 20 && (m.key === 'tavern' || m.plan?.zone === 'inn'),
    ).length;
    const friendPart: [number, string] = [Math.min(18, innFriends * 6), '여관의 친구'];
    const weatherPart: [number, string] = [wet ? 14 : 0, '비·눈 피해 실내'];
    const baseTavern = reckless
      ? sum(evening ? 26 : 12, [lowTr(n, '자기보호', 0.25), lowTr(n, '의리', 0.25), tr(n, '사교성', 0.25), weatherPart])
      : hasSurplus
        ? sum(evening ? 20 : 4, [tr(n, '사교성', 0.42), friendPart, weatherPart])
        : sum(evening ? 6 : -6, [tr(n, '사교성', 0.35), friendPart, weatherPart]);
    const tavernScore: [number, string] =
      coping === '술' && griefPull > 0 ? [baseTavern[0] + griefPull, '괴로움을 술로 달랜다'] : baseTavern;
    add(
      {
        key: 'tavern',
        label: reckless && !hasSurplus ? '살림 걱정 없이 여관에 눌러앉는다' : '여관에 모여 식사와 이야기를 나눈다',
        zone: 'inn',
        wander: 1,
      },
      true,
      tavernScore,
    );
  }

  // ── 이웃집에 들른다 (친구면 의리+친밀, 처음이면 사교성) ──
  const nb = neighborOf(n, day);
  if (nb) {
    const scorePart: [number, string] = nb.friend ? tr(n, '의리', 0.45) : tr(n, '사교성', 0.4);
    // 털어놓아 버티는 사람은 트라우마 75 이상이면 친구를 찾아가 속을 털어놓는다
    const confide: [number, string] = [coping === '털어놓음' && band >= 2 && nb.friend ? 40 : 0, '털어놓을 사람을 찾는다'];
    add({ key: 'visit', label: `${houseName(nb.house)} 집에 들러 이야기를 나눈다`, zone: 'to', to: nb.house }, true, sum(0, [scorePart, confide]));
  }

  // ── 플레이어(너)를 찾아온다: 인연이 친한 사이(30) 이상일 때 (의리) ──
  if ((n.bond || 0) >= 30 && !P.gone && !pMonster() && !onTheRun() && P.home && P.home !== home && home !== parentsH) // 등 돌린 부모는 들르지 않는다
    add({ key: 'visit', label: '너의 집에 들른다', zone: 'to', to: P.home }, true, sum(0, [tr(n, '의리', 0.3), [(n.bond || 0) * 0.4, `인연 ${n.bond}`]]));

  // ── 쉬는 시간에도 일한다 (야망, 집이 가난하면 더) ──
  if (work) {
    const poor: [number, string] = [home.money < 12 ? 15 : 0, '집이 가난하다'];
    const save: [number, string] = [saving(n) ? 15 : 0, '모아야 할 돈이 있다'];
    const bury: [number, string] = [coping === '일에 몰두' ? griefPull : 0, '일로 잊으려 한다'];
    const remorse: [number, string] = [n.remorseDay === day ? 40 : 0, '어제 여관에서 쓴 돈을 일로 갚는다']; // village/quirks.ts
    add({ ...work, label: `${dayOff ? '쉬는 날인데도' : '쉬는 시간에도'} ${work.label}` }, work.zone === 'tdesk' || work.zone === 'home', sum(-15, [tr(n, '야망', 0.45), poor, save, bury, remorse]));
  }

  // ── 집에 틀어박힌다 (틀어박혀 버티는 사람, 트라우마 50 이상. 75 이상이면 schedule.ts가 하루 종일 붙잡는다) ──
  if (coping === '틀어박힘' && band >= 1) add({ key: 'withdraw', label: '집에 틀어박혀 나오지 않는다', zone: 'home' }, true, [80, '혼자 있고 싶다']);

  // ── 연방 직위 시험 공부 (20세부터 응시할 수 있다) ──
  if (n.age >= 20) add({ key: 'book', label: '연방 직위 시험을 준비한다', zone: 'home' }, true, sum(-10, [tr(n, '야망', 0.4), tr(n, '연방신뢰', 0.15)]));

  // ── 굶는 이웃을 돌본다 (낯선 집엔 인정, 친구 집엔 의리. 내 집에 여유와 자기보호 확인) ──
  const hungry = hungryHouse(n);
  const hasFoodSpare = pantryMealsOf(home) > dailyMealsOf(home) * 2;
  const hungryFriend = hungry ? family(hungry).find((m) => getNpcRelScore(n, m.id) >= 25) : undefined;
  const careByKindness = !!hungry && n.tr.인정 >= 80 && n.tr.자기보호 < 75 && (hasFoodSpare || home.money >= 10);
  const careByLoyalty = !!hungryFriend && n.tr.의리 >= 70 && (hasFoodSpare || home.money >= 6);
  if (hungry && (careByKindness || careByLoyalty)) {
    const reasonPiece = careByLoyalty && !careByKindness ? tr(n, '의리', 0.6) : tr(n, '인정', 0.6);
    add({ key: 'care', label: `${houseName(hungry)} 집에 먹을 것을 나눠 준다`, zone: 'to', to: hungry }, true, sum(-10, [reasonPiece]));
  }

  // ── 초소에 들러 마을 소식을 전한다 (연방에 대한 신뢰) ──
  add({ key: 'tell', label: '경비 초소에 들러 마을에서 본 것을 알린다', zone: 'to', to: guardH }, true, sum(-15, [tr(n, '연방신뢰', 0.45)]));

  // ── 강둑에서 무역주 쪽을 바라본다 (연방 의심, 혼자만의 생각) ──
  add({ key: 'gaze', label: '호숫가에 앉아 성벽 너머 무역주 쪽을 오래 바라본다', zone: 'moat', wander: 1 }, false, sum(-15, [lowTr(n, '연방신뢰', 0.25), lowTr(n, '사교성', 0.2), tr(n, '야망', 0.1)]));

  // ── 해 지기 전에 문을 걸어 잠근다 (자기보호. 마을에 위험이 있으면 더) ──
  if (evening) add({ key: 'lock', label: '해 지기 전에 집에 들어가 문을 걸어 잠근다', zone: 'home' }, true, sum(-10, [tr(n, '자기보호', 0.4), [danger ? 30 : 0, '마을이 위험하다']]));

  // ── 욕구가 급하면 성향보다 먼저 ──
  // 청할 이웃이 있으면 그 집으로 간다. 없으면 예전처럼 장터를 뒤지거나 집집마다 다닌다 (village/plea.ts)
  const inNeed = home.hunger >= HARD_HUNGER || (!!home.noStone && evening);
  const plea = inNeed ? pleaTarget(n, day) : undefined;
  if (home.hunger >= HARD_HUNGER) {
    add(plea ? { key: 'scrounge', label: plea.person ? `${plea.person.name}네에 먹을 것을 청하러 간다` : '너의 집에 먹을 것을 청하러 간다', zone: 'to', to: plea.house }
      : { key: 'scrounge', label: '먹을 것을 구하러 장터를 뒤진다', zone: 'market', wander: 1, free: 1 }, false, [90, '며칠째 굶었다']);
  }
  if (home.noStone && evening) {
    add(plea ? { key: 'borrow', label: plea.person ? `${plea.person.name}네에 보온석 값을 빌리러 간다` : '너의 집에 보온석 값을 빌리러 간다', zone: 'to', to: plea.house }
      : { key: 'borrow', label: '보온석 값을 빌리러 집집마다 다닌다', zone: 'houses', wander: 1, free: 1 }, false, [70, '보온석이 없다']);
  }

  if (homebound(n)) opts = opts.filter(({ plan: p }) => p.zone === 'home' || p.zone === 'bed' || (work && p.key === work.key && p.zone !== 'market') || ERRANDS.has(p.key ?? ''));

  // ── 점수 마무리: 한낮 볕 + 흔들림, 가장 높은 것 ──
  const salt = strNum(slot);
  let best = opts[0];
  let bestS = -1e9;
  opts.forEach((o, i) => {
    let s = o.score;
    if (wet && !o.indoor) s -= 15 + n.tr.자기보호 * 0.2;
    s += lot01(n.id, salt, i) * 15;
    if (s > bestS) {
      bestS = s;
      best = o;
    }
  });

  // 고른 일의 효과 (칸마다 한 번)
  if (plea && best.plan.to === plea.house && (best.plan.key === 'scrounge' || best.plan.key === 'borrow')) {
    resolvePlea(n, plea, best.plan.key === 'borrow' ? 'stone' : 'food', day);
  }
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
    const receiver = family(best.plan.to)[0];
    if (receiver && n.life && receiver.life) {
      recordMutualAction(n, receiver, {
        aText: `${houseName(best.plan.to)} 집에 먹을 것을 직접 가져다주었다.`,
        bText: `굶주리던 날 ${n.name}이(가) 먼저 집에 찾아와 먹을 것을 나눠 주었다.`,
        tag: 'help',
        deltaA: 6,
        deltaB: 15,
        helpedB: true,
      });
    }
  }
  if (work && best.plan.key === work.key) n.otDay = day; // 그날 품삯을 조금 더 받는다 (economy.ts wage)

  n.pastime = { slot, plan: best.plan };
  n.why = best.plan === free ? '' : `${best.why} → ${best.plan.label}`;
  return best.plan;
}
