import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Building, Npc, VillageRumor } from '../core/types';
import { B, OUTDOOR_H, parentsH } from '../map/map';
import { cheb } from '../map/path';
import { hasRoom } from '../player/inventory';
import { receive } from '../player/pickup';
import { P, pMonster } from '../player/player';
import { log } from '../ui/log';
import { isInjured } from '../units/body';
import { family } from '../units/people';
import { PLAYER_ID, thoughtsAbout } from '../units/thoughts';
import { awareOf } from './awareness';
import { addChronicle, pendingTheftLoss } from './chronicle';
import { addStock, dailyMealsOf, ensureHouseFields, pantryMealsOf, relieveHouseHunger, stepTowardHouseDoor } from './farmEconomy';
import { canSocializeNow, recordHouseholdHelp } from './lifeStories';
import { canRefute, refuteRumor } from './rumorTruth';
import { privateParticipant } from './secrets';
import { foodInfoOf } from './storage';
import { transferMoney } from './tradeEconomy';

const REPAY_THRESHOLD = 30;
const REPAY_COOLDOWN = 6;
const PAIR_WINDOW = 30;
const PAIR_LIMIT = 2;
const MONEY_GIFT = 4;

type Offer = { food: string; fromGoods: boolean } | { money: number };
type Target = { id: number; home: Building; name: string };
type RepayObservation = { from: number; to: number; hungry: boolean; relieved: boolean };
export const repayObserver: { record?: (event: RepayObservation) => void } = {};

export function recentRepayments(history: NonNullable<Npc['repayHistory']>, day: number) {
  return history.filter((entry) => day - entry.day < PAIR_WINDOW);
}

const atDoor = (unit: { x: number; y: number }, home: Building) =>
  unit.y < OUTDOOR_H && cheb(unit, { x: home.door[0], y: home.door[1] }) <= 1;

const canGive = (n: Npc) => n.home !== P.home && n.home !== parentsH && !n.home.visitor && !n.home.hunger &&
  !n.home.noStone && !privateParticipant(n.id) && canSocializeNow(n) && !isInjured(n, G.mins);

function targetFor(id: number): Target | undefined {
  if (id === PLAYER_ID) {
    return !P.gone && !pMonster() && !G.dead && P.home !== parentsH ? { id, home: P.home, name: P.name } : undefined;
  }
  const n = G.npcs.find((other) => other.id === id);
  if (n && !n.outsider && !n.fugitive && n.home !== parentsH && !n.home.visitor && !privateParticipant(id)) return n;
}

function sourceFor(n: Npc, target: Target, day: number) {
  if (!canGive(n) || n.home === target.home) return;
  const feelings = thoughtsAbout(n.thoughts ?? [], target.id, day);
  if (feelings.helped < REPAY_THRESHOLD || feelings.helped + feelings.sum < 0) return;
  const personally = recentRepayments(n.repayHistory ?? [], day);
  const other = G.npcs.find((npc) => npc.id === target.id);
  const pair = personally.filter((entry) => entry.targetId === target.id).concat(
    recentRepayments(other?.repayHistory ?? [], day).filter((entry) => entry.targetId === n.id),
  );
  // 같은 집에서 같은 날 연달아 곳간을 덜어 내지 않는다.
  if (pair.length >= PAIR_LIMIT || pair.some((entry) => day - entry.day < REPAY_COOLDOWN) ||
      family(n.home).some((member) => member.repayHistory?.some((entry) => entry.day === day))) return;
  return feelings.strongestHelp;
}

function spareFood(home: Building, forPlayer: boolean): Offer | undefined {
  const surplus = pantryMealsOf(home) - dailyMealsOf(home) * 2;
  if (surplus <= 0) return;
  for (const [id, qty] of [...Object.entries(home.goods ?? {}), ...Object.entries(home.pantry ?? {})]) {
    const item = foodInfoOf(id);
    if (item && qty > 0 && item.meals <= surplus && (!forPlayer || hasRoom(P.inv, id))) {
      return { food: id, fromGoods: item.isGood };
    }
  }
}

function offerFor(n: Npc, target: Target): Offer | undefined {
  if (target.id === PLAYER_ID) {
    return (atDoor(P, P.home) ? spareFood(n.home, true) : undefined) ?? spareFood(n.home, false);
  }
  const { home } = target;
  if (!home.hunger && !home.noStone && !pendingTheftLoss(home)) return;
  const amount = home.noStone ? Math.max(MONEY_GIFT, G.stonePrice - home.money) : MONEY_GIFT;
  const cash = n.home.money >= 8 + G.stonePrice + amount ? { money: amount } : undefined;
  const food = spareFood(n.home, false);
  return home.hunger ? food ?? cash : cash ?? food;
}

function recordRepayment(n: Npc, target: Target, sourceId: number | undefined, item: string, hungry: boolean, relieved: boolean, stored = false) {
  const day = dayOf();
  const witnessed = target.id === PLAYER_ID || (!P.gone && awareOf(n.x, n.y, 'sight') === 'seen');
  const event = addChronicle({
    kind: 'repay', text: stored ? `[임시] 문 앞에 둔 보답 (${n.name} → ${target.name}, ${item})` : `[임시] 보답 (${n.name} → ${target.name}, ${item})`,
    who: target.id === PLAYER_ID ? [n.id] : [n.id, target.id],
    houses: [B.indexOf(n.home), B.indexOf(target.home)], causeId: sourceId ?? null, witnessed,
  });
  const paid = new Set(n.thoughts?.filter((t) => t.kind === 'helped' && t.targetId === target.id).map((t) => t.causeId));
  for (const member of family(n.home)) {
    if (member.thoughts) member.thoughts = member.thoughts.filter((t) =>
      t.kind !== 'helped' || t.targetId !== target.id || (member !== n && !paid.has(t.causeId)));
  }
  n.repayHistory = [...recentRepayments(n.repayHistory ?? [], day), { targetId: target.id, day }];
  if (target.id !== PLAYER_ID) recordHouseholdHelp(target.home, n.id, event.id, 20);
  if (witnessed) log(event.text);
  repayObserver.record?.({ from: n.id, to: target.id, hungry, relieved });
}

function refutablePlayerRumor(n: Npc): VillageRumor | undefined {
  if (P.y >= OUTDOOR_H || n.y >= OUTDOOR_H || cheb(n, P) > 2) return;
  return G.rumorFeed.findLast((r) => r.secretId === undefined && r.topic !== 'secretLeak' && r.topic !== 'twistedKin' &&
    (r.actorId === PLAYER_ID || (r.actorId === undefined && P.name && r.t.includes(P.name))) && canRefute(r, n));
}

/** 찾아갈 형편이 되는 주민만 기존 대면 계획을 잡는다. 출발할 때는 곳간을 비우지 않는다. */
export function stepRepayments(day = dayOf()): number {
  let acted = 0;
  for (const n of G.npcs) {
    if (n.confront || !n.thoughts?.length) continue;
    const ids = new Set(n.thoughts.filter((thought) => thought.kind === 'helped').map((thought) => thought.targetId));
    const household = family(n.home);
    const choices = [...ids].flatMap((id) => {
      if (household.some((member) => member.confront?.why === 'repay' && member.confront.targetId === id)) return [];
      const target = targetFor(id);
      const source = target ? sourceFor(n, target, day) : undefined;
      if (!target || !source) return [];
      const offer = offerFor(n, target);
      const rumor = id === PLAYER_ID && (!offer || n.tr.자기보호 < 65) ? refutablePlayerRumor(n) : undefined;
      return rumor || offer ? [{ target, source, rumor }] : [];
    });
    const choice = choices.sort((a, b) => thoughtsAbout(n.thoughts ?? [], b.target.id, day).helped -
      thoughtsAbout(n.thoughts ?? [], a.target.id, day).helped || a.target.id - b.target.id)[0];
    if (!choice) continue;
    if (choice.rumor) {
      refuteRumor(choice.rumor, n);
      recordRepayment(n, choice.target, choice.source.causeId, '[임시] 소문 반박', false, false);
    } else {
      n.confront = { why: 'repay', targetId: choice.target.id, causeId: choice.source.causeId,
        hops: 0, until: (day + 1) * 1440 + 21 * 60 };
      n.path = [];
    }
    acted++;
  }
  return acted;
}

export function canContinueRepayment(n: Npc, id: number): boolean {
  const target = targetFor(id);
  return !!target && !!sourceFor(n, target, dayOf()) && !!offerFor(n, target);
}

/** 대면 때 물건을 실제로 옮긴다. 가방이나 곳간 상황이 달라지면 남은 기억으로 다음 기회를 기다린다. */
export function deliverRepayment(n: Npc, targetId: number, causeId?: number | null): boolean {
  const target = targetFor(targetId);
  if (!target) return false;
  const source = sourceFor(n, target, dayOf());
  const offer = source ? offerFor(n, target) : undefined;
  if (!source || !offer) return false;
  const hungry = targetId !== PLAYER_ID && target.home.hunger > 0;
  let item: string;
  let stored = false;
  if ('food' in offer) {
    if (targetId === PLAYER_ID) {
      if (!atDoor(n, P.home)) return false;
      stored = !atDoor(P, P.home) || !hasRoom(P.inv, offer.food);
      if (!stored && !receive(offer.food)) return false;
    }
    const inventory = offer.fromGoods ? n.home.goods : n.home.pantry;
    addStock(inventory!, offer.food, -1);
    if (targetId !== PLAYER_ID || stored) {
      ensureHouseFields(target.home);
      addStock(offer.fromGoods ? target.home.goods! : target.home.pantry!, offer.food, 1);
      if (hungry) relieveHouseHunger(target.home);
    }
    item = foodInfoOf(offer.food)!.name;
  } else {
    const paid = transferMoney(n.home, target.home, offer.money);
    if (!paid) return false;
    item = `${paid}닢`;
  }
  recordRepayment(n, target, causeId ?? source.causeId, item, hungry, hungry && target.home.hunger === 0, stored);
  return true;
}

export function stepPlayerRepayment(n: Npc, stepTo: (npc: Npc, cell: number) => void): boolean {
  if (atDoor(n, P.home)) {
    if (!deliverRepayment(n, PLAYER_ID, n.confront?.causeId)) return false;
    n.confront = undefined;
    n.path = [];
    n.key = null;
    return true;
  }
  if (n.key !== 'confront') n.path = [];
  n.key = 'confront';
  n.label = '[임시] 보답하러 간다';
  let walked = false;
  stepTowardHouseDoor(n, P.home, (actor, cell) => {
    walked = true;
    stepTo(actor, cell);
  });
  return walked;
}
