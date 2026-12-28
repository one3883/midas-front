// 바깥 지대 원정: 쉬는 헌터·경비병이 2~3일에 한 번 성 밖 네 지대로 순찰·토벌을 나간다.
//
//   07:00  원정대를 꾸린다. 헌터(숲 사냥꾼 포함) 둘까지, 경비병은 마을에 둘을 남기고 둘까지
//          산악 요새·서쪽 폐허·단풍 거석 성소는 북문 초소, 변이 지대는 동쪽 철교에 모인다
//   08:00~16:00  그 지대에 나가 있다 (units/schedule.ts가 expeditionPlanFor로 일과를 덮는다)
//   17:00  돌아와 정산한다
//          - 장인이 그 지대 재료를 기다리고 있으면 먼저 공방에 건넨다 (village/artisanMood.ts deliverRareToMood)
//          - 남은 재료와 가죽·고기는 잡화점에 넘긴다 (잡화점 재고가 늘고, 값의 절반을 간 사람 집에 나눠 준다)
//          - 다친 사람은 잡화점에서 천을 사 감고, 이튿날 의원에 간다 (의원은 16:00에 다친 사람을 본다. village/tradeEconomy.ts)
//
// 누가 가는지·무엇을 가져오는지·누가 다치는지는 날짜와 사람 id로 정하는 해시라 사건 난수 흐름을 건드리지 않는다.
//
// 강 원정 (해마다 여름 27일): 성 밖은 위험해서 강꾼은 혼자 강에 나가지 않는다. 한 해 한 번, 싸울 수 있는 사람
// (경비대장·경비병·헌터·숲 사냥꾼)이 모두 강꾼을 데리고 바이킹 영지 미다스 강에 나가 한 해 몫 구슬을 떠 온다.
//   07:00 북문 초소에 모인다 → 08:00~16:00 강가 (강꾼은 돌손으로 구슬을 뜨고, 나머지는 둘레를 지킨다) → 17:00 정산
//   - 구슬은 영주 관저가 연방 수매값으로 사 간다(바깥에서 들어오는 돈). 강꾼 집이 받고, 지킨 사람은 호위 품삯을 받는다
//   - 마을에 강꾼이 없으면 그해 강 원정은 없다. 강꾼은 다른 날에는 성 안에서 품일을 한다 (village/tradeEconomy.ts)

import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import type { Npc, Plan, Pos } from '../core/types';
import { bankT, generalStore, lordH, pass, pierT } from '../map/map';
import { calOf } from '../core/time';
import { ITEM_NAMES } from '../player/inventory';
import { log } from '../ui/log';
import { PARTS } from '../units/body';
import { deliverRareToMood } from './artisanMood';
import { addStock, ensureHouseFields } from './farmEconomy';
import { festivalOf } from './festival';
import { GOODS } from './goods';
import { OUTER_ZONES, outpostSpots, zoneSpots } from './outerZones';
import { rumor } from './rumor';

const LIMBS = ['왼팔', '오른팔', '왼다리', '오른다리'] as const;
const BANDAGE = 'cloth';

const byId = (id: number) => G.npcs.find((n) => n.id === id);

/** 원정을 나갈 만한 몸과 처지인가 */
function fit(n: Npc): boolean {
  if (n.fugitive || n.outsider || n.home.visitor || n.transforming || n.roadRole || n.leaving || n.leavingWest || n.nomad) return false;
  if (n.jailedUntil && G.mins < n.jailedUntil) return false;
  return PARTS.every(([p]) => n.body[p].hp >= n.body[p].max * 0.6);
}

/** 다음 원정까지 쉬는 날 수: 2일 또는 3일 */
const restDays = () => (hash01(G.lastExpeditionDay, 3, 77) < 0.5 ? 2 : 3);

// ───────── 강 원정 ─────────

export const RIVER_TRIP = '미다스 강';
const RIVER_FIGHTERS = ['경비대장', '경비병', '헌터', '숲 사냥꾼'];
/** 강꾼 한 사람이 하루에 떠 오는 구슬 수와 연방 수매값 (닢) */
export const RIVER_BEADS_PER_WORKER = 30;
export const RIVER_BEAD_PRICE = 10;
/** 지킨 사람 한 사람의 호위 품삯 (영주 관저가 낸다) */
const RIVER_ESCORT_PAY = 15;
const RIVER_RISK = 0.25;

/** 강 원정 날: 해마다 여름 27일 (여름 끝 무렵) */
export const isRiverTripDay = (d: number) => {
  const c = calOf(d);
  return c.season === '여름' && c.day === 27;
};

/** 강 원정대가 머무는 강가 칸: 바이킹 영지 미다스 강의 낚시 잔교와 강가 (성 북서쪽) */
const riverSpots: Pos[] = (() => {
  const nw = [...pierT, ...bankT].filter(([x, y]) => x < 120 && y < 70 && pass(x, y));
  return nw.length ? nw : pierT;
})();

function formRiver(d: number) {
  const workers = G.npcs.filter((n) => n.job === '강꾼' && fit(n));
  if (!workers.length) {
    rumor('여름이 끝나 가는데 올해는 강 원정이 없대. 마을에 강꾼이 하나도 없으니까.');
    return;
  }
  const guards = G.npcs.filter((n) => RIVER_FIGHTERS.includes(n.job) && fit(n));
  const members = [...workers, ...guards];
  G.expedition = { day: d, zone: RIVER_TRIP, outpost: '북문 초소', members: members.map((n) => n.id), hurt: [], done: false };
  G.lastExpeditionDay = d;
  log(`해마다 여름 끝의 강 원정. 강꾼 ${workers.length}명과 싸울 사람 ${guards.length}명이 북문 초소에 모여 ${RIVER_TRIP}으로 나선다.`);
  rumor(`오늘은 강 원정 날이야. 성 안에 칼 든 사람이 거의 없으니 밤엔 문 단단히 걸어.`);
}

function settleRiver(d: number) {
  const ex = G.expedition!;
  ex.done = true;
  const back = ex.members.map(byId).filter((n): n is Npc => !!n);
  const workers = back.filter((n) => n.job === '강꾼');
  const guards = back.filter((n) => n.job !== '강꾼');
  for (const n of back) {
    if (lot01(d, n.id, 117) >= RIVER_RISK) continue;
    const limbs = LIMBS.filter((l) => n.body[l].hp > 1 && !n.body.trans?.[l]); // 굳은 돌손은 다치지 않는다
    if (!limbs.length) continue;
    const l = limbs[Math.floor(lot01(d, n.id, 119) * limbs.length)];
    n.body[l].hp = Math.max(1, n.body[l].hp - (2 + Math.floor(lot01(d, n.id, 123) * 3)));
    ex.hurt.push(n.id);
    log(`${J(n.name, '이', '가')} 강가에서 ${J(l, '을', '를')} 다쳐 부축을 받으며 돌아왔다.`);
  }
  if (!workers.length) {
    log(`${RIVER_TRIP}에 나갔던 원정대가 구슬 없이 돌아왔다. 강꾼이 아무도 돌아오지 못했다.`);
    return;
  }
  ensureHouseFields(lordH);
  const beads = workers.length * RIVER_BEADS_PER_WORKER;
  for (const n of workers) {
    const pay = RIVER_BEADS_PER_WORKER * RIVER_BEAD_PRICE;
    n.home.money += pay;
    n.home.dailyEarned = (n.home.dailyEarned ?? 0) + pay;
    G.econStats.exported += pay;
  }
  let escort = 0;
  for (const n of guards) {
    const pay = Math.min(RIVER_ESCORT_PAY, Math.max(0, lordH.money));
    if (!pay) break;
    lordH.money -= pay;
    n.home.money += pay;
    n.home.dailyEarned = (n.home.dailyEarned ?? 0) + pay;
    escort += pay;
  }
  log(`강 원정대가 돌아왔다. 강꾼들이 미다스 구슬 ${beads}알을 떠 와 연방 수매로 ${beads * RIVER_BEAD_PRICE}닢을 받았다.${escort ? ` 지킨 사람들은 영주 관저에서 호위 품삯 ${escort}닢을 나눠 받았다.` : ''}`);
  rumor(`강 원정대가 돌아왔대. 구슬 ${beads}알. 올해 강꾼네는 겨울 걱정 없겠어.`);
}

function form(d: number) {
  if (G.expedition && !G.expedition.done) return;
  if (isRiverTripDay(d)) return formRiver(d);
  if (d < 3 || d - G.lastExpeditionDay < restDays() || festivalOf(d)) return;
  const byHash = (a: Npc, b: Npc) => lot01(d, a.id, 61) - lot01(d, b.id, 61);
  const hunters = G.npcs.filter((n) => (n.job === '헌터' || n.job === '숲 사냥꾼') && fit(n)).sort(byHash);
  const guards = G.npcs.filter((n) => n.job === '경비병' && fit(n)).sort(byHash);
  const members = [...hunters.slice(0, 2), ...guards.slice(0, Math.min(2, Math.max(0, guards.length - 2)))];
  if (members.length < 2) return;
  const z = OUTER_ZONES[Math.floor(lot01(d, 91, 3) * OUTER_ZONES.length)];
  G.expedition = { day: d, zone: z.zone, outpost: z.outpost, members: members.map((n) => n.id), hurt: [], done: false };
  G.lastExpeditionDay = d;
  const names = members.map((n) => n.name).join(', ');
  log(`${J(names, '이', '가')} ${z.outpost}에 모여 ${z.zone} ${z.trip}에 나선다.`);
  rumor(`오늘 ${z.outpost}에서 원정대가 ${z.zone}로 나갔대. 저녁에 뭘 들고 올지 보자고.`);
}

function settle(d: number) {
  const ex = G.expedition;
  if (!ex || ex.done || ex.day !== d) return;
  if (ex.zone === RIVER_TRIP) return settleRiver(d);
  ex.done = true;
  const z = OUTER_ZONES.find((o) => o.zone === ex.zone)!;
  const back = ex.members.map(byId).filter((n): n is Npc => !!n);
  if (!back.length) {
    log(`${ex.zone}로 나간 원정대에서 아무도 돌아오지 않았다.`);
    return;
  }

  // 다침: 요정의 심연이 가장 험하다
  const risk = z.zone === '요정의 심연' ? 0.4 : z.zone === '바이킹 영지' ? 0.32 : 0.22;
  for (const n of back) {
    if (lot01(d, n.id, 17) >= risk) continue;
    const limbs = LIMBS.filter((l) => n.body[l].hp > 1 && !n.body.trans?.[l]);
    if (!limbs.length) continue;
    const l = limbs[Math.floor(lot01(d, n.id, 19) * limbs.length)];
    n.body[l].hp = Math.max(1, n.body[l].hp - (2 + Math.floor(lot01(d, n.id, 23) * 3)));
    ex.hurt.push(n.id);
    log(`${J(n.name, '이', '가')} ${J(l, '을', '를')} 다쳐 부축을 받으며 ${z.outpost}로 돌아왔다.`);
    // 다친 데를 감을 천: 잡화점 재고에서 사 간다 (없으면 옷을 찢어 감는다)
    ensureHouseFields(generalStore);
    const price = GOODS[BANDAGE].price;
    if ((generalStore.goods?.[BANDAGE] ?? 0) > 0 && n.home.money >= price) {
      addStock(generalStore.goods!, BANDAGE, -1);
      n.home.money -= price;
      n.home.dailySpent = (n.home.dailySpent ?? 0) + price;
      generalStore.money += price;
      generalStore.dailyEarned = (generalStore.dailyEarned ?? 0) + price;
    }
  }

  // 전리품
  let rare = 1 + Math.floor(lot01(d, 97, ex.members.length) * 3);
  const hide = Math.floor(lot01(d, 101, 7) * 3);
  const meat = Math.floor(lot01(d, 103, 7) * 2);
  if (rare > 0 && deliverRareToMood(z.mat, '원정대가')) rare--;
  const loot: [string, number][] = ([[z.mat, rare], ['hide', hide], ['meat', meat]] as [string, number][]).filter(([, q]) => q > 0);
  if (!loot.length) {
    log(`${ex.zone} 원정대가 빈손으로 돌아왔다.`);
    return;
  }
  ensureHouseFields(generalStore);
  let worth = 0;
  for (const [id, q] of loot) {
    addStock(generalStore.goods!, id, q);
    worth += Math.floor((GOODS[id]?.price ?? 2) / 2) * q;
  }
  const paid = Math.min(worth, Math.max(0, generalStore.money));
  generalStore.money -= paid;
  generalStore.dailySpent = (generalStore.dailySpent ?? 0) + paid;
  const share = Math.floor(paid / back.length);
  for (const n of back) {
    n.home.money += share;
    n.home.dailyEarned = (n.home.dailyEarned ?? 0) + share;
  }
  const what = loot.map(([id, q]) => `${ITEM_NAMES[id] ?? id} ${q}${GOODS[id]?.unit ?? '개'}`).join(', ');
  log(`${ex.zone} 원정대가 ${J(what, '을', '를')} 잡화점에 넘겼다.${paid ? ` (${paid}닢)` : ''}`);
}

/** 정시 사건 (village/events.ts timedEvents가 매분 부른다) */
export function expeditionEvents(d: number, t: number) {
  if (t === 7 * 60) form(d);
  if (t === 17 * 60) settle(d);
}

/**
 * 원정 날 간 사람의 일과, 이튿날 다친 사람의 의원 걸음 (units/schedule.ts plan이 직업표보다 먼저 부른다)
 */
export function expeditionPlanFor(n: Npc, d: number, h: number): Plan | null {
  const ex = G.expedition;
  if (!ex) return null;
  if (ex.day === d && !ex.done && ex.members.includes(n.id)) {
    const z = OUTER_ZONES.find((o) => o.zone === ex.zone);
    const river = ex.zone === RIVER_TRIP;
    if (h >= 7 && h < 8) return { key: 'expRally', label: `${ex.outpost}에서 원정 채비를 한다`, zone: 'expRally', duty: 1 };
    if (h >= 8 && h < 16) {
      const label = !river ? `${ex.zone} ${z?.trip ?? '순찰'}에 나가 있다` : n.job === '강꾼' ? '돌손을 미다스 강에 담가 구슬을 떠낸다' : '강꾼들이 구슬을 뜨는 강가 둘레를 지킨다';
      return { key: 'expField', label, zone: 'expField', wander: 1, free: 1, duty: 1 };
    }
    if (h >= 16 && h < 17) return { key: 'expBack', label: `원정에서 돌아와 ${ex.outpost}에서 짐을 푼다`, zone: 'expRally', duty: 1 };
    return null;
  }
  if (ex.done && d === ex.day + 1 && ex.hurt.includes(n.id) && h >= 8 && h < 16) {
    const stillHurt = LIMBS.some((l) => n.body[l].hp > 0 && n.body[l].hp < n.body[l].max);
    if (stillHurt) return { key: 'expHurt', label: '원정에서 다친 곳을 의원에게 보인다', zone: 'clinic', wander: 1 };
  }
  return null;
}

/** 원정 일과의 갈 칸 (units/schedule.ts resolve) */
export function expeditionSpots(kind: 'expRally' | 'expField'): Pos[] {
  const ex = G.expedition;
  if (!ex) return [];
  if (kind === 'expRally') return outpostSpots[ex.outpost as keyof typeof outpostSpots] ?? [];
  return ex.zone === RIVER_TRIP ? riverSpots : (zoneSpots[ex.zone] ?? []);
}
