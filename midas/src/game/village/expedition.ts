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

import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Npc, Plan, Pos } from '../core/types';
import { generalStore } from '../map/map';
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

function form(d: number) {
  if (G.expedition && !G.expedition.done) return;
  if (d < 3 || d - G.lastExpeditionDay < restDays() || festivalOf(d)) return;
  const byHash = (a: Npc, b: Npc) => hash01(d, a.id, 61) - hash01(d, b.id, 61);
  const hunters = G.npcs.filter((n) => (n.job === '헌터' || n.job === '숲 사냥꾼') && fit(n)).sort(byHash);
  const guards = G.npcs.filter((n) => n.job === '경비병' && fit(n)).sort(byHash);
  const members = [...hunters.slice(0, 2), ...guards.slice(0, Math.min(2, Math.max(0, guards.length - 2)))];
  if (members.length < 2) return;
  const z = OUTER_ZONES[Math.floor(hash01(d, 91, 3) * OUTER_ZONES.length)];
  G.expedition = { day: d, zone: z.zone, outpost: z.outpost, members: members.map((n) => n.id), hurt: [], done: false };
  G.lastExpeditionDay = d;
  const names = members.map((n) => n.name).join(', ');
  log(`${J(names, '이', '가')} ${z.outpost}에 모여 ${z.zone} ${z.trip}에 나선다.`);
  rumor(`오늘 ${z.outpost}에서 원정대가 ${z.zone}로 나갔대. 저녁에 뭘 들고 올지 보자고.`);
}

function settle(d: number) {
  const ex = G.expedition;
  if (!ex || ex.done || ex.day !== d) return;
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
    if (hash01(d, n.id, 17) >= risk) continue;
    const limbs = LIMBS.filter((l) => n.body[l].hp > 1);
    if (!limbs.length) continue;
    const l = limbs[Math.floor(hash01(d, n.id, 19) * limbs.length)];
    n.body[l].hp = Math.max(1, n.body[l].hp - (2 + Math.floor(hash01(d, n.id, 23) * 3)));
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
  let rare = 1 + Math.floor(hash01(d, 97, ex.members.length) * 3);
  const hide = Math.floor(hash01(d, 101, 7) * 3);
  const meat = Math.floor(hash01(d, 103, 7) * 2);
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
    if (h >= 7 && h < 8) return { key: 'expRally', label: `${ex.outpost}에서 원정 채비를 한다`, zone: 'expRally', duty: 1 };
    if (h >= 8 && h < 16) return { key: 'expField', label: `${ex.zone} ${z?.trip ?? '순찰'}에 나가 있다`, zone: 'expField', wander: 1, free: 1, duty: 1 };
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
  return kind === 'expRally' ? (outpostSpots[ex.outpost as keyof typeof outpostSpots] ?? []) : (zoneSpots[ex.zone] ?? []);
}
