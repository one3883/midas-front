// 주민마다 바라는 것 하나 (2026-12-28 사용자 결정, docs/emergent-story.md "바라는 것").
//
//   lesson    2단계를 배우고 싶다    수업료(500닢)를 제 주머니에 모은다. 한 집에서 한 번에 한 사람만 배운다
//   house     내 집을 갖고 싶다      집값(24닢)을 모아 영주의 빈집을 산다. 빈집 수는 정해져 있고 이주민도 노린다
//   together  저 사람과 살고 싶다    연인과 살림을 합친다. 남의 연인을 바라던 사람은 그날 잃는다
//   free      계약에서 풀려나고 싶다 의뢰 날 숨는다. 숨을 수도 없으면 제 팔을 버린다 (팔다리를 잃으면 계약이 끝난다: knightSchool.ts)
//   due       죽은 사람의 값을 받겠다 탓(traces.ts)이 굳은 것. 찾아가 돈을 요구하고, 두 번 물리치면 접는다. 남은 원한은 앙갚음이 읽는다
//
// 무엇을 바랄지는 지금의 형편·성향·관계·기억만 보고 고르고, 이루거나 잃거나 이룰 수 없게 될 때까지 바꾸지 않는다.
// 난수를 쓰지 않는다. 새 숫자도 두지 않는다: 문턱과 값은 모두 이미 있는 규칙에서 빌리고 옆에 출처를 적는다.
// 모은 돈은 Npc.purse에 든다. 집이 굶으면 의리가 야망만 한 사람은 내놓고, 아닌 사람은 숨긴다.

import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Building, Npc, Want } from '../core/types';
import { B, VISIT, generalStore, guardH, houses, lodgeH, lordH, parentsH, pillarH, wizardH, insideHome, INN_LOFT } from '../map/map';
import { P } from '../player/player';
import { HARD_HUNGER } from '../rules/hardship';
import { LORD_HOUSE_PRICE } from '../rules/lodging';
import { log } from '../ui/log';
import { isInjured, lostParts } from '../units/body';
import { indoor } from '../map/map';
import { family } from '../units/people';
import { addThought, PLAYER_ID, THOUGHT_VALUES, thoughtsAbout } from '../units/thoughts';
import { awareOf } from './awareness';
import { addChronicle } from './chronicle';
import { rememberAcceptedGesture } from './debtMemory';
import { LIFE_PRICE, beginTransform } from './economy';
import { addHouseLog, addNpcLog, assignHousePlot, ensureHouseFields, releaseHouseEconomy } from './farmEconomy';
import { passHouseRelics } from './relicTrade';
import { canStudyForPay, isBonded, SCHOOL_FEE, teacherLabel, teacherOf } from './knightSchool';
import { addLifeEvent, canSocializeNow, getNpcRelScore, recordMutualAction } from './lifeStories';
import { lordHouseForSale } from './lodging';
import { GIVE_SCORE, pleaWill } from './plea';
import { dueScene } from './scenes';
import { isPartyMember, PARTY_HOME_NAME } from './questParty';
import { emitWitnessedRumor } from './rumor';
import { privateParticipant } from './secrets';
import { REVENGE_COOLDOWN, REVENGE_FEAR, REVENGE_THRESHOLD } from './socialDrama';
import { TRADES } from './succession';
import { transferMoney } from './tradeEconomy';
import { blame, rootOf } from './traces';

/** 시뮬 측정용 (scripts/village-sim.ts) */
export const wantObserver: { record?: (kind: Want['kind'], how: string) => void } = {};
const seen = (kind: Want['kind'], how: string) => wantObserver.record?.(kind, how);

/** 큰 것을 바라는 야망 (앙갚음에 나서는 야망과 같다: socialDrama.ts) */
const AMBITIOUS = 55;
/** 식구에게 매이지 않는 의리 (leisure.ts isRecklessTavernGoer와 같다) */
const LOOSE = 40;
/** 마음이 기우는 사이 (lifeStories.ts 연애의 시작과 같다) */
const FOND = 45;
/** 이보다 적으면 가난한 집이다. 제 집을 가난하게 만들면서 모으지는 않는다 (leisure.ts "집이 가난하다") */
const POOR = 12;
/** 값을 받으러 가는 횟수 (같은 상대를 험담하는 횟수와 같다: socialDrama.ts) */
const ASKS = 2;

/** 하는 일이 사는 집에 묶이지 않은 사람만 집을 옮긴다. 가게·공방 식구와 연방 직위는 그 집이 곧 일터다 */
const MOVABLE = new Set(['농부', '흙꾼', '강꾼', '운반꾼', '숲 사냥꾼', '헌터', '농사 품꾼', '방앗간 일꾼']);
/** 연애하지 않는 자리 (lifeStories.ts와 같다) */
const ALOOF = new Set(['학생', '영주', '현자', '당주']);

const byId = (id: number | undefined) => (id === undefined ? undefined : G.npcs.find((n) => n.id === id));
const J2 = (n: Npc) => J(n.name, '이', '가');

/** 마을에 뿌리내리고 제 뜻대로 사는 사람인가. 비밀을 안은 집은 뺀다: 이사나 다툼이 그 비밀을 드러낸다 */
function settled(n: Npc): boolean {
  return !!n.life && n.job !== '학생' && n.home !== VISIT && !n.home.visitor && n.home !== P.home && n.home !== parentsH &&
    !n.outsider && !n.lodger && !n.loner && !isPartyMember(n) && !n.fugitive && !n.leaving && !n.nomad && !n.scholar &&
    !n.plead && !n.plannedClassmate && n.id !== P.tutorialMate?.id && !n.transforming && n.backDay === undefined &&
    !(n.jailedUntil && G.mins < n.jailedUntil) && !privateParticipant(n.id);
}
/** 집을 옮길 수 있는 처지인가. 짐을 들었거나 잠깐 쓰러졌다고 바람까지 버리지는 않는다 */
const mayMove = (n: Npc) => settled(n) && MOVABLE.has(n.job) && !n.school;
/** 바로 지금 짐을 쌀 수 있나 */
const canMove = (n: Npc) => mayMove(n) && n.downSince === undefined && !n.carry && !n.theft && !n.follow;

const loverOf = (n: Npc): Npc | undefined => {
  const r = n.life?.romance, m = r?.stage === '연인' ? byId(r.partnerId) : undefined;
  return m?.life?.romance.partnerId === n.id && m.life.romance.stage === '연인' ? m : undefined;
};
const single = (n: Npc) => !n.life || n.life.romance.partnerId === undefined || n.life.romance.stage === '결별';

/** 남의 연인을 마음에 둔 사람. 마음이 기우는 비율은 연애가 시작되는 확률과 같다 */
function longedFor(n: Npc): Npc | undefined {
  if (!single(n) || ALOOF.has(n.job)) return undefined;
  return G.npcs.filter((m) => {
    const lover = loverOf(m);
    return !!lover && m.home !== n.home && lover.home !== m.home && lover.home !== n.home && settled(m) && getNpcRelScore(n, m.id) >= FOND &&
      hash01(n.id, m.id, 9001) < (n.gender !== m.gender ? 0.25 : 0.06);
  }).sort((a, b) => getNpcRelScore(n, b.id) - getNpcRelScore(n, a.id) || a.id - b.id)[0];
}

/** 받아 낼 것이 있는 상대: 누군가를 탓하고, 그 마음이 앙갚음할 만큼 깊다 */
function debtor(n: Npc, d: number): { id: number; causeId?: number } | undefined {
  if (n.tr.의리 <= n.tr.자기보호 && n.home.money >= POOR) return undefined; // 몸을 사리는 사람은 형편이 급해야 나선다
  return (n.thoughts ?? []).filter((t) => t.kind === 'blame').flatMap((t) => {
    if ((t.targetId === PLAYER_ID ? P.gone : !byId(t.targetId)) || t.day <= (n.dueDay ?? -1)) return []; // 이미 결판난 일로 다시 나서지 않는다
    const f = thoughtsAbout(n.thoughts!, t.targetId, d);
    return f.sum <= REVENGE_THRESHOLD && f.fear < REVENGE_FEAR ? [{ id: t.targetId, causeId: rootOf(n, t), sum: f.sum }] : [];
  }).sort((a, b) => a.sum - b.sum || a.id - b.id)[0];
}

/** 식구 틈에서 나가고 싶은가: 사이가 틀어진 식구가 있거나, 욕심은 있는데 식구에게 매이지 않는다 */
const restless = (n: Npc) => mayMove(n) && family(n.home).length > 1 &&
  (family(n.home).some((m) => m !== n && getNpcRelScore(n, m.id) < 0) || (n.tr.의리 < LOOSE && n.tr.야망 > n.tr.의리));

const make = (kind: Want['kind'], d: number, who?: number, causeId?: number): Want =>
  ({ kind, since: d, ...(who !== undefined && { who }), ...(causeId !== undefined && { causeId }) });

/** 지금 이 사람이 바랄 것. 급한 것(목숨·죽은 사람·사람)이 먼저고, 배움과 집은 더 큰 성향을 따른다 */
export function wantFor(n: Npc, d: number): Want | undefined {
  if (!settled(n)) return undefined;
  if (isBonded(n)) return make('free', d, teacherOf()?.id);
  const owed = debtor(n, d);
  if (owed) return make('due', d, owed.id, owed.causeId);
  const lover = loverOf(n);
  if (lover && lover.home !== n.home && settled(lover)) return make('together', d, lover.id);
  const other = longedFor(n);
  if (other) return make('together', d, other.id);
  const lesson = n.tr.야망 >= AMBITIOUS && canStudyForPay(n), house = restless(n);
  if (lesson && (!house || n.tr.야망 >= 100 - n.tr.의리)) return make('lesson', d);
  return house ? make('house', d) : undefined;
}

/** 아직 바랄 수 있는 것인가 */
function holds(n: Npc, w: Want): boolean {
  if (!settled(n)) return false;
  switch (w.kind) {
    case 'free': return isBonded(n);
    case 'due': return (w.asked ?? 0) < ASKS && (w.who === PLAYER_ID ? !P.gone : !!byId(w.who));
    case 'lesson': return canStudyForPay(n);
    case 'house': return mayMove(n) && family(n.home).length > 1;
    case 'together': {
      const m = byId(w.who), lover = m && loverOf(m);
      return !!m && m.home !== n.home && settled(m) && !!lover && (lover === n || (single(n) && lover.home !== m.home));
    }
  }
}

/** 돈을 모아야 이루어지는 것을 바라나 (units/leisure.ts: 쉬는 시간에도 일한다) */
export const saving = (n: Npc) => n.want?.kind === 'lesson' || n.want?.kind === 'house' || n.want?.kind === 'together';
/** 자꾸 찾아가고 싶은 사람 (units/leisure.ts 이웃집에 들른다) */
export const drawnTo = (n: Npc) => (n.want?.kind === 'together' ? byId(n.want.who) : undefined);

function refresh(d: number) {
  for (const n of G.npcs) {
    const w = n.want;
    if (w && !holds(n, w)) {
      if (w.kind === 'due') n.dueDay = d;
      delete n.want;
      seen(w.kind, 'dropped');
    }
    const next = wantFor(n, d);
    if (!next && !n.want && n.purse && settled(n)) { // 바랄 것이 없어지면 모은 돈은 살림에 돌아간다
      n.home.money += n.purse;
      n.purse = 0;
    }
    if (!next || (n.want && !(n.want.kind !== next.kind && urgent(next) && !urgent(n.want)))) continue;
    n.want = next;
    seen(next.kind, 'born');
  }
}
/** 돈 모으던 것을 제치고 먼저 품는 것 */
const urgent = (w: Want) => w.kind === 'free' || w.kind === 'due';

// ───────── 돈 ─────────

/** 하루 결산이 끝난 밤. 집이 굶으면 내놓거나 숨기고, 아니면 오늘 번 돈을 덜어 둔다 */
function setAside(n: Npc) {
  const h = n.home, purse = n.purse ?? 0;
  if (!n.want || h === VISIT) return;
  if (h.hunger >= HARD_HUNGER && purse > 0) {
    if (n.tr.의리 >= n.tr.야망) {
      h.money += purse;
      n.purse = 0;
      addHouseLog(h, `${n.name}: 모아 둔 돈 ${purse}닢을 살림에 내놓음`);
      addLifeEvent(n, `집이 굶자 모아 두었던 ${purse}닢을 내놓았다.`, 'want');
      seen(n.want.kind, 'gaveUpPurse');
    } else if (!n.want.hid) {
      n.want.hid = true; // 같은 일로 날마다 틀어지지 않는다
      for (const m of family(h)) if (m !== n) recordMutualAction(n, m, {
        aText: '식구가 굶는데도 모아 둔 돈 이야기를 꺼내지 않았다.',
        bText: `식구가 굶는데 ${J2(n)} 제 돈을 숨기고 있었다.`,
        tag: 'want', deltaA: -2, deltaB: -5,
      });
      seen(n.want.kind, 'hidPurse');
    }
    return;
  }
  if (!saving(n)) return;
  const put = Math.min(n.dailyPay ?? 0, h.money - POOR);
  if (put <= 0) return;
  h.money -= put;
  n.purse = purse + put;
  n.dailyPay = 0; // 같은 돈을 두 번 덜지 않는다
  addNpcLog(n, `${put}닢을 따로 모아 두었다 (모두 ${n.purse}닢)`);
}

// ───────── 집 ─────────

/** 식구가 다 떠나면 영주의 빈집으로 돌아가는 살림집인가 */
const lordable = (h: Building) => houses.includes(h) && ![lordH, guardH, parentsH, pillarH, lodgeH, wizardH, P.home].includes(h) &&
  h.name !== '철의 기사 집' && h.name !== '주인공 집' && h.name !== PARTY_HOME_NAME && h !== generalStore && !TRADES.some((t) => t.shop === h.name);

/** 짐을 싸서 옮긴다. 곳간과 씨앗은 식구 수대로 나눠 들고, 마지막 사람이면 모두 들고 나온다 */
function moveTo(n: Npc, h: Building) {
  const old = n.home, heads = family(old).length;
  ensureHouseFields(old);
  ensureHouseFields(h);
  for (const key of ['pantry', 'seeds', 'goods'] as const) for (const [id, q] of Object.entries(old[key] ?? {})) {
    const take = Math.floor(q / heads);
    if (!take) continue;
    old[key]![id] = q - take;
    if (!old[key]![id]) delete old[key]![id];
    (h[key] ??= {})[id] = (h[key]![id] ?? 0) + take;
  }
  n.home = h;
  n.key = null;
  n.path = [];
  n.pastime = null;
  addNpcLog(n, `${h.name}으로 짐을 옮겼다`);
  if (family(old).length) return;
  h.money += old.money;
  old.money = 0;
  releaseHouseEconomy(old);
  if (lordable(old) && old.name !== INN_LOFT) backToLord(old);
}

/** 빈집이 영주에게 돌아간다. 새 식구가 옛 식구의 굶주림·냉골을 물려받지 않게 한다 */
function backToLord(h: Building) {
  h.lordOwned = true;
  h.householdLabel = '영주 소유 빈집';
  h.hunger = 0;
  h.noStone = false;
  h.coldNights = 0;
  delete G.wholePressure[h.id];
}

/**
 * 아침 7시 (events.ts, 새 식구가 오기 전). 죽거나 뒤틀려 식구가 끊긴 살림집은 영주의 빈집이 되어 이주민이 산다.
 * 상속인이 없으니 남은 돈은 영주 몫이고 유물은 주인공에게 간다 (relicTrade.ts). 가게는 succession.ts가 잇는다.
 * 뒤틀린 것이 아직 그 안에 있거나 숨겨 둔 식구가 있으면 그 일이 끝날 때까지 기다린다.
 */
export function reclaimEmptyHouses() {
  for (const h of houses) {
    if (h.lordOwned || !lordable(h) || (h.name === INN_LOFT && !h.money && !Object.keys(h.pantry ?? {}).length) || family(h).length) continue;
    if (G.foes.some((f) => indoor(f.x, f.y) && insideHome(h, f.x, f.y))) continue;
    if (G.secrets.some((s) => s.kind === 'twistedKin' && s.status === 'hidden' && s.houseIdx === B.indexOf(h))) continue;
    lordH.money += h.money;
    h.money = 0;
    releaseHouseEconomy(h);
    passHouseRelics(h);
    if (h.name !== INN_LOFT) backToLord(h); // 여관 2층은 여관 것이라 팔 집이 되지 않는다
  }
}

/** 마을에 드러난 일이다. 주인공이 못 봤으면 소문으로 돈다 */
function tell(n: Npc, kind: string, text: string, said: string, who: number[], causeId?: number) {
  const e = addChronicle({ kind, text, who, houses: [B.indexOf(n.home)], ...(causeId !== undefined && { causeId }) });
  if (awareOf(n.x, n.y, 'sight') === 'seen') log(text);
  else emitWitnessedRumor({ x: n.x, y: n.y, topic: 'other', actorId: n.id, houseIdx: B.indexOf(n.home), seedIds: who, t: said });
  return e;
}

const priceReady = (members: Npc[]) => members.reduce((a, m) => a + (m.purse ?? 0), 0) >= LORD_HOUSE_PRICE;
/** 집을 노리는 식구 한 무리: 혼자거나, 연인과 함께 */
const buyers = (n: Npc): Npc[] | undefined => {
  if (n.want?.kind === 'house') return canMove(n) ? [n] : undefined;
  const m = n.want?.kind === 'together' ? loverOf(n) : undefined;
  return m && m.id === n.want!.who && canMove(n) && canMove(m) ? [n, m] : undefined;
};

function buy(members: Npc[], h: Building) {
  let left = LORD_HOUSE_PRICE;
  for (const m of members) {
    const take = Math.min(left, m.purse ?? 0);
    m.purse = (m.purse ?? 0) - take;
    left -= take;
  }
  lordH.money += LORD_HOUSE_PRICE;
  h.lordOwned = undefined;
  h.householdLabel = h.name;
  h.hunger = 0;
  const olds = members.map((m) => ({ m, kin: family(m.home).filter((k) => !members.includes(k)) }));
  for (const m of members) moveTo(m, h);
  for (const m of members) {
    h.money += m.purse ?? 0; // 남은 돈은 새 살림 밑천이 된다
    m.purse = 0;
    delete m.want;
  }
  if (members.some((m) => m.job === '농부')) assignHousePlot(h);
  addHouseLog(h, `영주에게 집값 ${LORD_HOUSE_PRICE}닢을 치르고 들어왔다`);
  const names = members.map((m) => m.name).join(', ');
  const e = tell(members[0], 'movedOut', `${J(names, '이', '가')} 영주에게 ${LORD_HOUSE_PRICE}닢을 치르고 ${h.name}에 살림을 냈다.`, `${J(names, '이', '가')} ${h.name}을 샀대.`, members.map((m) => m.id));
  // 의리가 야망보다 큰 식구는 떠난 사람을 서운해한다
  for (const { m, kin } of olds) for (const k of kin) if (k.life && k.tr.의리 > k.tr.야망) recordMutualAction(m, k, {
    aText: `${h.name}으로 살림을 나며 ${J(k.name, '을', '를')} 두고 나왔다.`,
    bText: `${J2(m)} 집을 나갔다.`,
    tag: 'want', deltaA: -2, deltaB: -5,
  });
  return e;
}

/** 함께 살게 된 두 사람 가운데 하나를 바라던 사람은 그 상대를 탓한다 */
function losersOf(a: Npc, b: Npc, causeId: number) {
  for (const n of G.npcs) {
    const who = n.want?.kind === 'together' ? n.want.who : undefined;
    if (n === a || n === b || (who !== a.id && who !== b.id)) continue;
    const rival = who === a.id ? b : a;
    delete n.want;
    blame(n, rival.id, causeId);
    addLifeEvent(n, `마음에 두었던 ${J(who === a.id ? a.name : b.name, '이', '가')} ${J(rival.name, '과', '와')} 살림을 합쳤다.`, 'romance');
    seen('together', 'lost');
  }
}

/** 빈집이 없거나 돈이 모자란 연인은 한쪽 집으로 들어간다. 그 집 식구가 싫어하면 막힌다 */
function moveIn(n: Npc, d: number) {
  const m = loverOf(n);
  if (!m || n.want?.who !== m.id || !canMove(n)) return;
  const h = m.home, kin = family(h);
  if (m.school?.kind === 'bond' || h === lordH || h === guardH || h === wizardH || kin.length >= (h.beds?.length ?? 0)) return;
  if (canMove(m) && family(n.home).length < kin.length && family(n.home).length < (n.home.beds?.length ?? 0)) return; // 덜 붐비는 쪽에서 산다
  const against = kin.find((k) => k !== m && (getNpcRelScore(k, n.id) < 0 || thoughtsAbout(k.thoughts ?? [], n.id, d).sum < 0));
  if (against) {
    if (n.want.asked) return; // 한 번 막힌 집에는 다시 청하지 않는다. 집값을 모은다
    n.want.asked = 1;
    slight(n, against.id, d);
    addLifeEvent(n, `${J(m.name, '과', '와')} 함께 살려 했지만 ${J2(against)} 들이지 않았다.`, 'romance');
    seen('together', 'barred');
    return;
  }
  const e0 = [n, m];
  moveTo(n, h);
  h.money += n.purse ?? 0;
  n.purse = 0;
  for (const x of e0) delete x.want;
  const e = tell(n, 'movedIn', `${J2(n)} ${m.name}네로 들어가 살림을 합쳤다.`, `${J2(n)} ${m.name}네로 들어갔대.`, [n.id, m.id]);
  seen('together', 'movedIn');
  losersOf(n, m, e.id);
}

function slight(n: Npc, id: number, d: number, causeId?: number) {
  const [strength, days] = THOUGHT_VALUES.refused;
  n.thoughts = addThought(n.thoughts ?? [], { targetId: id, kind: 'refused', strength, day: d, expires: d + days, causeId });
}

/** 집값이 모인 사람부터 산다. 많이 모은 쪽이 먼저고, 돈을 쥐고도 마지막 집을 놓친 사람은 산 사람을 탓한다 */
function housing(d: number) {
  const rich = (n: Npc) => (buyers(n) ?? []).reduce((a, m) => a + (m.purse ?? 0), 0);
  for (const n of G.npcs.slice().sort((a, b) => rich(b) - rich(a) || a.id - b.id)) {
    const members = buyers(n);
    const h = members && priceReady(members) ? lordHouseForSale() : null;
    if (members && h) {
      const kind = n.want!.kind;
      const e = buy(members, h);
      seen(kind, 'bought');
      if (members[1]) losersOf(members[0], members[1], e.id);
      if (!lordHouseForSale()) for (const o of G.npcs) {
        const late = buyers(o);
        if (late && priceReady(late)) {
          blame(o, n.id, e.id);
          seen(o.want!.kind, 'outbid');
        }
      }
    } else if (n.want?.kind === 'together') moveIn(n, d);
  }
}

// ───────── 계약 ─────────

/** 철의 기사가 이 사람을 벼르고 있나: 한 번 숨은 사람은 서운함이 옅어질 때까지 다시 숨지 못한다 */
const watched = (knight: Npc, n: Npc, d: number) => thoughtsAbout(knight.thoughts ?? [], n.id, d).sum < 0;

/** 오늘 의뢰에 나가지 않고 숨는가 (knightTrip.ts setOut). 원망이 있고 겁이 야망보다 큰 사람만 */
export function shirks(n: Npc, knight: Npc, d: number): boolean {
  return n.want?.kind === 'free' && n.tr.자기보호 > n.tr.야망 && thoughtsAbout(n.thoughts ?? [], knight.id, d).sum < 0 && !watched(knight, n, d);
}
/** 숨은 사람을 철의 기사와, 그 몫까지 지고 나간 사람들이 서운해한다 */
export function resentShirker(n: Npc, crew: readonly Npc[], d: number) {
  for (const m of crew) if (!privateParticipant(m.id) && !privateParticipant(n.id)) slight(m, n.id, d);
  addNpcLog(n, '의뢰를 나가는 아침에 나타나지 않았다');
  seen('free', 'hid');
}

/** 숨을 수도 없고 원망은 앙갚음할 만큼 깊은데 맞설 야망은 없다: 제 팔을 버려 계약을 끝낸다. 실패하면 뒤틀린다 */
function cutLoose(d: number) {
  const knight = teacherOf();
  if (!knight) return;
  for (const n of G.npcs) {
    if (n.want?.kind !== 'free' || n.tr.자기보호 <= n.tr.야망 || !watched(knight, n, d)) continue;
    if (thoughtsAbout(n.thoughts ?? [], knight.id, d).sum > REVENGE_THRESHOLD) continue;
    if (lostParts(n.body).length || n.body.trans?.왼팔 || n.transforming || n.carry || n.theft || n.downSince !== undefined || !indoor(n.x, n.y)) continue;
    beginTransform(n, false);
    n.transforming!.bond = true;
    seen('free', 'cut');
  }
}

// ───────── 죽은 사람의 값 ─────────

/** 주인공 앞에 섰다. 답을 고르지 않아도 오늘 물은 것으로 친다 */
export function askPlayerDue(n: Npc) {
  if (n.want?.kind !== 'due') return;
  n.want.askedDay = dayOf();
  dueScene.open?.(n);
}

function seekDue(d: number) {
  for (const n of G.npcs) {
    const w = n.want;
    if (w?.kind !== 'due' || w.who === undefined || n.confront || !canSocializeNow(n) || isInjured(n, G.mins)) continue;
    if (w.askedDay !== undefined && d - w.askedDay < REVENGE_COOLDOWN) continue;
    n.confront = { targetId: w.who, why: 'due', hops: 0, until: (d + 1) * 1440 + 21 * 60, causeId: w.causeId ?? null };
  }
}

/** 마주 섰다. 줄 마음(plea.ts pleaWill)이 있으면 제 집이 가난해지지 않을 만큼, 팔 한 짝 값까지 준다 */
export function resolveDue(a: Npc, b: Npc) {
  const d = dayOf(), w = a.want;
  if (w?.kind !== 'due' || w.who !== b.id) return;
  const willing = pleaWill(b, a, d) >= GIVE_SCORE;
  const paid = willing ? transferMoney(b.home, a.home, Math.min(LIFE_PRICE, b.home.money - POOR)) : 0;
  if (!paid) {
    w.asked = (w.asked ?? 0) + 1;
    w.askedDay = d;
    if (!willing) slight(a, b.id, d, w.causeId); // 줄 것이 없는 것은 서운함으로 남지 않는다 (plea.ts와 같다)
    a.speech = { kind: 'event', text: '그 값은 받아야겠어. 빈말로는 안 돼.', until: G.mins + 30 };
    b.speech = { kind: 'event', text: willing ? '…지금은 내놓을 게 없네.' : '내 탓이 아니야. 못 줘.', until: G.mins + 30 };
    seen('due', willing ? 'cannot' : 'refused');
    if (!willing) tell(a, 'dueRefused', `${J2(a)} ${b.name}에게 값을 치르라고 했지만 빈손으로 돌아섰다.`, `${J2(a)} ${b.name}한테 값을 치르라고 했다가 거절당했대.`, [a.id, b.id], w.causeId);
    return;
  }
  const e = tell(a, 'duePaid', `${J2(b)} ${a.name}에게 값으로 ${paid}닢을 치렀다.`, `${J2(b)} ${a.name}한테 값을 치렀대.`, [a.id, b.id], w.causeId);
  settleDue(a, b.id, d, e.id);
  rememberAcceptedGesture(b, a, d, e.id, 'apology');
  a.speech = { kind: 'event', text: '…받았으니 됐어.', until: G.mins + 30 };
  seen('due', 'paid');
}

/** 받아들였다. 탓은 지우지 않고 사과를 받은 기억을 얹는다: 다 풀릴지는 두 기억의 크기가 정한다 */
export function settleDue(a: Npc, id: number, d: number, causeId: number) {
  const [strength, days] = THOUGHT_VALUES.apology;
  a.thoughts = addThought(a.thoughts ?? [], { targetId: id, kind: 'apology', strength, day: d, expires: d + days, causeId });
  a.dueDay = d;
  delete a.want;
}
/** 주인공이 값을 치르지 않았다 */
export function dueTurnedDown(a: Npc, d: number) {
  const w = a.want;
  if (w?.kind !== 'due') return;
  w.asked = (w.asked ?? 0) + 1;
  w.askedDay = d;
  slight(a, PLAYER_ID, d, w.causeId);
}

// ───────── 주인공에게 ─────────

/** 바라는 것을 한 문장으로. 친한 사이에만 털어놓는다 (player/actions.ts) */
export function wantLine(n: Npc): string | undefined {
  const w = n.want;
  if (!w || privateParticipant(n.id)) return undefined;
  const who = w.who === PLAYER_ID ? '너' : byId(w.who)?.name;
  switch (w.kind) {
    case 'lesson': return `2단계를 배우고 싶어. ${SCHOOL_FEE}닢이 있어야 해. 지금 ${n.purse ?? 0}닢 모았어.`;
    case 'house': return `내 집을 갖고 싶어. ${LORD_HOUSE_PRICE}닢이면 영주가 빈집을 내준대. 지금 ${n.purse ?? 0}닢 모았어.`;
    case 'together': return who ? `${J(who, '과', '와')} 한집에서 살고 싶어.` : undefined;
    case 'free': return `${teacherLabel()}한테서 풀려나고 싶어. 이대로 따라다니다간 죽어.`;
    case 'due': return who ? `${who}한테 받아 낼 값이 있어. 아직 한 닢도 못 받았어.` : undefined;
  }
}
/** 모으는 돈에 보탠다. 한 가지 바람에 한 번 */
export const canChipIn = (n: Npc) => saving(n) && !n.want!.aided;
export function chipIn(n: Npc, coins: number) {
  if (!canChipIn(n)) return;
  n.want!.aided = true;
  n.purse = (n.purse ?? 0) + coins;
}

/** 정시 (village/events.ts timedEvents). 6시에 고르고, 10시에 값을 받으러 나서고, 결산이 끝난 21시 반에 모으고 옮긴다 */
export function wantEvents(d: number, t: number) {
  if (t === 6 * 60) refresh(d);
  if (t === 10 * 60) seekDue(d);
  if (t !== 21 * 60 + 30) return;
  for (const n of G.npcs) setAside(n);
  housing(d);
  cutLoose(d);
}
