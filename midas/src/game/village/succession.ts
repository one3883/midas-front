// 가게 이어받기: 가게를 보던 사람이 마을에서 사라지면(죽음·뒤틀림·떠남) 누군가 그 일을 물려받는다 (2026-12-27).
//
// 차례: 배우던 제자 → 배우자(같은 집에서 가게를 거들던 어른) → 다 큰 자식 → 그 기술을 가진 이주민.
// 아무도 없으면 가게는 빈 채로 남고, 새 이주민이 올 때마다 아침에 다시 본다.
// "며칠 뒤에 이어받는다" 같은 일정은 두지 않는다. 아침마다 지금 마을에 있는 사람만 보고 정한다(docs/emergent-story.md).
// 난수를 쓰지 않는다. 이주민의 기술은 hash01(사람 id)로 정해진다.
// 영주·경비대장 같은 연방 직위는 물려받지 못하므로 표에 없다 (세계관 22번).

import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Building, Npc } from '../core/types';
import { B, houses } from '../map/map';
import { P } from '../player/player';
import { log } from '../ui/log';
import { family } from '../units/people';
import { moveIntoShop } from './lodging';
import { addLifeEvent } from './lifeStories';
import { rumor } from './rumor';

interface Trade {
  job: string;
  /** 그 일을 하는 식구가 사는 건물 */
  shop: string;
  /** 배우던 제자의 직업 이름 */
  apprentice?: string;
  /** 가게를 거들던 배우자의 직업 이름 */
  spouse?: string;
}

/** 물려받을 수 있는 가게 일. 앞에서부터 하나씩 본다 */
export const TRADES: Trade[] = [
  { job: '의수 장인', shop: '의수상점', apprentice: '의수 장인 제자', spouse: '의수상점 안주인' },
  { job: '목수 겸 수레공', shop: '목수의 집', apprentice: '목수 제자', spouse: '목수집 안주인' },
  { job: '대장장이', shop: '대장간' },
  { job: '의원', shop: '의원' },
  { job: '재봉사', shop: '직물점' },
  { job: '제빵사', shop: '빵집' },
  { job: '방앗간 주인', shop: '방앗간', apprentice: '방앗간 일꾼' },
  { job: '여관 주인', shop: '빵집' }, // 여관 일가는 빵집 2층에 산다
];
const TRADE_JOBS = new Set(TRADES.map((t) => t.job));
/** 제 자리를 비우면 안 되는 사람: 연방 직위와 주 경비대 */
const BOUND = new Set(['영주', '세금 실무자', '경비대장', '경비병', '교사', '기사']);
/** 이주민 열에 넷은 가게 일 하나를 할 줄 안다 */
const SKILLED = 0.4;

/** 이 이주민이 할 줄 아는 가게 일. 없으면 undefined (늘 같은 답이 나온다) */
export function migrantTrade(n: Npc): string | undefined {
  if (hash01(n.id, 1, 977) >= SKILLED) return undefined;
  return TRADES[Math.floor(hash01(n.id, 2, 977) * TRADES.length)].job;
}

const free = (n: Npc) => !n.outsider && !n.fugitive && !n.leaving && !n.follow && n !== G.captain && n.backDay === undefined && !BOUND.has(n.job) && !TRADE_JOBS.has(n.job);
const adult = (n: Npc) => n.job !== '아이' && n.job !== '학생' && n.age >= 20;
const migrant = (n: Npc) => (!!n.lodger && n.lodgeGroup !== undefined) || !!n.nomad;

/** 지금 이 일을 물려받을 사람. 없으면 undefined */
export function heirOf(t: Trade, shop: Building): Npc | undefined {
  const all = G.npcs.filter((n) => free(n) && adult(n));
  const home = all.filter((n) => n.home === shop).sort((a, b) => a.id - b.id);
  const child = (n: Npc) => G.students.includes(n);
  return all.find((n) => n.job === t.apprentice)
    ?? home.find((n) => n.job === t.spouse)
    ?? home.find((n) => !child(n))
    ?? home.find(child)
    // 이주민은 식구가 끊긴 가게에만 들어온다 (남은 식구가 사는 집을 빼앗지 않는다)
    ?? (family(shop).length ? undefined : all.find((n) => migrant(n) && migrantTrade(n) === t.job));
}

/** 물려받는다: 직업을 바꾸고, 맡아 둔 일과 받을 빚을 새 주인에게 잇는다 */
function takeOver(t: Trade, shop: Building, n: Npc) {
  if (n.home !== shop && migrant(n)) {
    moveIntoShop(shop, n.lodgeGroup === undefined ? [n] : G.npcs.filter((m) => m.lodgeGroup === n.lodgeGroup));
  }
  const old = n.job;
  n.job = t.job;
  delete n.shift;
  n.key = null;
  n.path = [];
  if (t.job === '목수 겸 수레공') {
    if (G.homeOrder) G.homeOrder.carpenterId = n.id;
    for (const s of G.constructions) if (s.status === 'building') s.carpenterId = n.id;
  }
  if (t.job === '의수 장인' && P.debt) P.debt.to = n.id;
  addLifeEvent(n, `${old} 일을 접고 비어 있던 ${shop.name}의 일(${t.job})을 이어받았다.`, 'adult');
  const text = `${J(n.name, '이', '가')} ${shop.name} 일을 이어받아 다시 문을 열었다.`;
  if (n.home === P.home) log(text);
  else rumor(text, B.indexOf(shop));
}

/** 아침 7시 (events.ts). 주인이 사라진 가게마다 이어받을 사람을 찾는다 */
export function stepSuccession() {
  for (const t of TRADES) {
    if (G.npcs.some((n) => n.job === t.job)) continue; // 갇혔거나 다친 주인은 아직 주인이다
    const shop = houses.find((h) => h.name === t.shop);
    const heir = shop && heirOf(t, shop);
    if (heir) takeOver(t, shop, heir);
  }
}
