// 위태로운 집이 이웃에게 손을 내민다.
//
// "먹을 것을 구하러 장터를 뒤진다"(scrounge)와 "보온석 값을 빌리러 다닌다"(borrow)는 전부터 있던 일과인데
// 걷기만 하고 아무 일도 일어나지 않았다. 그 일과를 고르는 순간(units/leisure.ts choosePastime, '굶는 이웃을 돌본다'와 같은 자리)에
// 실제로 청할 집을 고르고, 들어주거나 거절당한 결과를 집 형편과 기억에 남긴다.
//
// 누구에게 갈지, 들어줄지는 관계·성향·마음의 빚·원한·여유로만 정한다. 특정 사건을 읽지 않는다.
// 주인공도 같은 후보다: 고르면 주인공 집으로 걸어가고, 마주치면 그 자리에서 청한다(npcCare.ts → player/actions.ts openPlea).
// 주인공이 거절하면 이웃이 거절했을 때와 같은 서운함이 남고, 그 기억이 옅어질 때까지 주인공을 떠올리지 않는다.
// 난수를 쓰지 않는다. 새 저장 필드도 없다(오늘 청했는지는 식구의 pastime을 읽는다).

import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Building, Npc } from '../core/types';
import { B, parentsH } from '../map/map';
import { cheb } from '../map/path';
import { CROPS } from '../map/crops';
import { onTheRun, P, pMonster } from '../player/player';
import { HARD_HUNGER } from '../rules/hardship';
import { family } from '../units/people';
import { NO_TARGET, PLAYER_ID, thoughtsAbout } from '../units/thoughts';
import { addHouseLog, addNpcLog, addStock, dailyMealsOf, ensureHouseFields, pantryMealsOf } from './farmEconomy';
import { findHouseChronicle, hungerCause } from './chronicle';
import { canSocializeNow, getNpcRelScore, giveToNeighbor, refuseNeighbor } from './lifeStories';
import { privateParticipant } from './secrets';
import { transferMoney } from './tradeEconomy';

export type PleaNeed = 'food' | 'stone';
export interface PleaTarget { house: Building; person?: Npc }
/** 시뮬 측정용 (scripts/village-sim.ts) */
export const pleaObserver: { record?: (need: PleaNeed, how: 'given' | 'refused' | 'cannot' | 'player') => void } = {};

/** 이 점수 이상이면 청을 들어준다 */
export const GIVE_SCORE = 12;
/** 돈 한 몫 */
const FOOD_MONEY = 4;
/** 주인공을 떠올리는 인연 (먼저 말을 거는 사이) */
const PLAYER_BOND = 20;

const PLEA_KEYS = new Set(['scrounge', 'borrow']);
const doorOf = (h: Building) => ({ x: h.door[0], y: h.door[1] });

/** 청하는 장면을 여는 화면 쪽 함수. player/actions.ts가 채운다 (village가 player/actions를 import하면 모듈이 순환한다) */
export const pleaScene: { open?: (n: Npc) => void } = {};

/** 이 사람이 오늘 주인공에게 청하러 나섰고 아직 답을 못 들었나. 그사이 형편이 풀렸으면 undefined */
export function pleaToPlayer(n: Npc, day: number): PleaNeed | undefined {
  if (n.pleaDay === day || !n.pastime?.slot.startsWith(`${day}:`) || n.pastime.plan.to !== P.home) return undefined;
  if (n.pastime.plan.key === 'scrounge' && n.home.hunger >= HARD_HUNGER) return 'food';
  return n.pastime.plan.key === 'borrow' && n.home.noStone ? 'stone' : undefined;
}

/** 오늘 이 집에서 벌써 누가 청하러 나섰나 (한 집에 하루 한 사람) */
function askedToday(n: Npc, day: number): boolean {
  return family(n.home).some((m) => m !== n && m.pastime?.slot.startsWith(`${day}:`) && PLEA_KEYS.has(m.pastime.plan.key ?? '') && !!m.pastime.plan.to);
}

/**
 * 청하러 갈 집. 가까운 사이부터 떠올리고, 요 며칠 거절했거나 원한·겁이 있는 사람은 건너뛴다.
 * 한눈에 어려운 집에는 가지 않는다(곳간 속까지는 모른다). 없으면 undefined
 */
export function pleaTarget(n: Npc, day: number): PleaTarget | undefined {
  if (n.home === P.home || n.home === parentsH || privateParticipant(n.id) || askedToday(n, day)) return undefined;
  let best: { target: PleaTarget; score: number; id: number } | undefined;
  for (const m of G.npcs) {
    if (m.home === n.home || m.home === parentsH || m.home === P.home || m.home.visitor || m.job === '학생' || !canSocializeNow(m)) continue;
    if (m.home.hunger > 0 || m.home.noStone || privateParticipant(m.id)) continue;
    const feelings = thoughtsAbout(n.thoughts ?? [], m.id, day);
    if (feelings.fear >= 20 || feelings.sum < 0) continue; // 거절당한 일(refused)도 sum에 든다: 옅어질 때까지 다른 집을 찾는다
    const score = getNpcRelScore(n, m.id) - cheb(doorOf(n.home), doorOf(m.home)) / 10;
    if (!best || score > best.score || (score === best.score && m.id < best.id)) best = { target: { house: m.home, person: m }, score, id: m.id };
  }
  // 주인공: 가까운 사이면 이웃과 번갈아 떠올린다. 주인공이 자리를 비워도 그 집이 거기에만 매달리지 않게 한다
  const playerFits = n.pleaDay !== day && thoughtsAbout(n.thoughts ?? [], PLAYER_ID, day).sum >= 0 && !P.home.hunger && !P.home.noStone && !P.gone && !pMonster() && !onTheRun() && !G.dead && (n.bond ?? 0) >= PLAYER_BOND && hash01(n.id, day, 1613) < 0.5;
  if (playerFits && (!best || (n.bond ?? 0) >= best.score)) return { house: P.home };
  return best?.target;
}

/** 들어줄 마음. 사이가 가장 크고, 인정·의리·받은 도움이 보태며, 원한과 자기보호가 깎는다 */
export function pleaWill(giver: Npc, asker: Npc, day: number): number {
  const rel = getNpcRelScore(giver, asker.id);
  const { owe, sum } = thoughtsAbout(giver.thoughts ?? [], asker.id, day);
  return rel * 0.6 + (giver.tr.인정 - 50) * 0.5 + (rel >= 25 ? (giver.tr.의리 - 50) * 0.5 : 0)
    - Math.max(0, giver.tr.자기보호 - 50) * 0.4 + owe * 0.4 + Math.min(0, sum) * 0.6;
}

/** 내줄 수 있는 것. 제 집 이틀치 양식과 제 보온석 값은 남긴다 */
function spareFor(giver: Npc, asker: Npc, need: PleaNeed): { crop: string } | { money: number } | undefined {
  const h = giver.home;
  ensureHouseFields(h);
  if (need === 'food' && pantryMealsOf(h) > dailyMealsOf(h) * 2) {
    const crop = Object.entries(h.pantry!).find(([id, q]) => q > 0 && CROPS[id])?.[0];
    if (crop) return { crop };
  }
  const money = need === 'stone' ? Math.max(1, G.stonePrice - asker.home.money) : FOOD_MONEY;
  return h.money >= money + G.stonePrice + 6 ? { money } : undefined;
}

/**
 * 청한 결과를 남긴다. 주인공을 떠올린 날은 아무것도 옮기지 않는다: 마주친 주인공이 정한다.
 * 형편이 안 되어 못 준 것은 서운함으로 남지 않는다. 줄 수 있는데 거절한 것만 남는다.
 */
export function resolvePlea(n: Npc, target: PleaTarget, need: PleaNeed, day: number): void {
  const giver = target.person;
  if (!giver) {
    pleaObserver.record?.(need, 'player');
    return;
  }
  const place = `${giver.name}네 문 앞`;
  const spare = spareFor(giver, n, need);
  if (!spare) {
    addNpcLog(n, `${giver.name}네에 사정해 보았지만 그 집도 내줄 것이 없었다`);
    pleaObserver.record?.(need, 'cannot');
    return;
  }
  if (pleaWill(giver, n, day) < GIVE_SCORE) {
    refuseNeighbor(giver, n, place, day);
    pleaObserver.record?.(need, 'refused');
    return;
  }
  let item: string;
  if ('crop' in spare) {
    ensureHouseFields(n.home);
    addStock(giver.home.pantry!, spare.crop, -1);
    addStock(n.home.pantry!, spare.crop, 1);
    item = CROPS[spare.crop].name;
  } else item = `${transferMoney(giver.home, n.home, spare.money)}닢`;
  addHouseLog(giver.home, `${giver.name}: ${n.name}에게 ${item} 건넴`);
  const cause = need === 'food' ? hungerCause(n.home) : findHouseChronicle(B.indexOf(n.home), 'noStone', 'hunger');
  giveToNeighbor(giver, n, place, item, cause?.id);
  pleaObserver.record?.(need, 'given');
}

/** 지금 품은 상대 없는 기억(굶주림·냉골)의 원인 줄. 제 입으로 사정을 말할 때 그 일을 들은 일로 남긴다 */
export const ownHardshipCause = (n: Npc) =>
  n.thoughts?.filter((t) => t.targetId === NO_TARGET && (t.kind === 'hunger' || t.kind === 'cold')).at(-1)?.causeId;
