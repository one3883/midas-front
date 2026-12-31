// 쓰러진 사람을 의원까지 업어 가는 길 (설계: docs/npc-ai.md "쓰러짐").
// 난동에 맞아 머리나 몸통이 0이 된 주민은 사흘 안에 일으키지 못하면 죽는다(village/economy.ts stepDownedDeaths).
// 쓰러진 사람을 일으키는 것은 의원뿐이다. 그것도 의원 1층에 누운 사람만 본다.
// 그래서 주인공이든 주민이든 할 수 있는 일은 쓰러진 사람을 업고 의원까지 데려가는 것이다.
//  - 주인공: 곁에서 업고(P.carryDowned) 걸어가 의원 1층에 눕힌다.
//  - 주민: downedTurn이 식구 가운데 가장 가까운 사람을, 식구가 없으면 곁에 있는 마음 약한 이웃을 골라 보낸다.
//    그 사람(Npc.rescueId)이 곁으로 걸어가 업고(Npc.carriedBy) 의원까지 간다(units/npcAI.ts rescueDuty).
// 의원이 문을 열고 있으면 눕히자마자 진료 규칙(tradeEconomy.ts doctorTreatDowned)대로 일으키고,
// 없으면 의원이 16시 진료 때 본다. 약초가 없거나 그 집이 약값을 못 내면 일어나지 못한다(주인공은 3닢을 대신 낼 수 있다).
// 업어다 준 주인공은 그 사람과 식구에게 고맙게 기억되고, 며칠 뒤 그 사람이 먼저 그 일을 꺼낸다(callbacks.ts 'revived').
// 난수를 쓰지 않는다.

import { G } from '../core/state';
import { J } from '../core/korean';
import type { Npc, Pos } from '../core/types';
import { B, bidA, clinicH, I, pass, workFloors } from '../map/map';
import { cheb } from '../map/path';
import { P, pMonster } from '../player/player';
import { log } from '../ui/log';
import { isDowned } from '../units/body';
import { family, who } from '../units/people';
import { addBond } from '../units/relations';
import { awareOf } from './awareness';
import { setCallback } from './callbacks';
import { addHouseLog, addNpcLog } from './farmEconomy';
import { recordPlayerBond } from './lifeStories';
import { rumor } from './rumor';
import { isSpent } from './questCarry';
import { isPartyMember } from './questParty';
import { PLAYER_ID } from '../units/thoughts';
import { thankBearer } from './traces';
import { doctorTreatDowned, type DownedCare, PLAYER_DOWNED_FEE } from './tradeEconomy';
import { ladenWith } from '../player/bodyCarry';

/** 업혀 가는 사람의 carriedBy: 주인공이 업었다 */
export const PLAYER_CARRIER = -1;
/** 업어다 준 사람과 식구가 쌓는 인연 */
const CARRY_BOND = 10;
const CARRY_KIN_BOND = 3;
/** 식구가 없을 때 업어 갈 이웃을 찾는 거리와, 그 이웃이 될 만한 인정 */
const NEIGHBOR_RANGE = 12;
const NEIGHBOR_KINDNESS = 50;

type XY = { x: number; y: number };
const npcById = (id: number | undefined) => (id === undefined ? undefined : G.npcs.find((n) => n.id === id));
const at = ([x, y]: Pos): XY => ({ x, y });

/** 의원 1층(진료하는 곳)에 있나 */
export const inClinic = (u: XY) => workFloors(clinicH).some(([x, y]) => x === u.x && y === u.y);

/** 지금 의원을 지키는 의원 (깨어 있고 의원 건물 안에 있다) */
export function doctorOnDuty(): Npc | undefined {
  return G.npcs.find((n) => n.job === '의원' && !isDowned(n.body) && n.key !== 'sleep' && bidA[I(n.x, n.y)] === clinicH.id);
}

/** 의원 1층에서 쓰러진 사람을 눕힐 빈 칸. from에 가까운 칸부터 (같은 거리면 바닥 목록 순서) */
export function clinicBed(from: XY): XY {
  const floors = workFloors(clinicH).map(at);
  const taken = (p: XY) => G.npcs.some((n) => n.x === p.x && n.y === p.y && isDowned(n.body) && n.carriedBy === undefined);
  const free = floors.filter((p) => pass(p.x, p.y) && !taken(p));
  const list = free.length ? free : floors;
  return list.slice().sort((a, b) => cheb(a, from) - cheb(b, from))[0];
}

/** 의원 1층에 누워 의원을 기다리는 사람들 (업혀 가는 중인 사람은 빼고) */
export const waitingInClinic = (): Npc[] => G.npcs.filter((n) => isDowned(n.body) && n.carriedBy === undefined && inClinic(n));

/** 이 쓰러진 사람을 업으러 가는 주민 */
export const rescuerOf = (p: Npc): Npc | undefined => G.npcs.find((n) => n.rescueId === p.id);

/** 업어 가던 일을 그만둔다 (업힌 사람은 그 자리에 내려진다) */
export function quitRescue(n: Npc) {
  const p = npcById(n.rescueId);
  if (p && p.carriedBy === n.id) {
    p.carriedBy = undefined;
    p.x = n.x;
    p.y = n.y;
  }
  n.rescueId = undefined;
  if (n.key === 'rescue') n.key = null;
  n.path = [];
}

/** 주민이 한 걸음 옮겼다: 업힌 사람도 같은 칸으로 (units/npcAI.ts stepTo) */
export function carryAlong(n: Npc) {
  const p = npcById(n.rescueId);
  if (!p || p.carriedBy !== n.id) return;
  p.x = n.x;
  p.y = n.y;
}

/** 지금 이 주민이 사람을 업고 있나 (걸음이 느려진다) */
export const isCarryingDowned = (n: Npc) => npcById(n.rescueId)?.carriedBy === n.id;

export type Delivery = { result: DownedCare['result'] | 'noDoctor'; doc?: Npc };

/**
 * 의원 1층에 누운 사람을 의원이 본다. 의원이 자리에 없으면 noDoctor.
 * payByPlayer면 약값 3닢을 주인공이 낸다 (그 집 형편으로 돌려보내지 않는다)
 */
export function treatInClinic(p: Npc, payByPlayer = false): Delivery {
  const doc = doctorOnDuty();
  if (!doc) return { result: 'noDoctor' };
  if (payByPlayer && G.money < PLAYER_DOWNED_FEE) return { result: 'refused', doc };
  const care = doctorTreatDowned(doc, p, undefined, payByPlayer ? 'player' : 'family');
  if (care.paid > 0) {
    G.econStats.servicePaid += care.paid;
    addHouseLog(doc.home, `${doc.name}: 업혀 온 ${p.name}을(를) 일으킴 +${care.paid}닢`);
  }
  return { result: care.result, doc };
}

/** 업힌 사람을 내려놓는다. 의원 1층이면 빈 칸에 눕힌다 */
function layDown(p: Npc, from: XY) {
  p.carriedBy = undefined;
  const spot = inClinic(from) ? clinicBed(from) : from;
  p.x = spot.x;
  p.y = spot.y;
  p.path.length = 0;
}

// ───────── 주인공 ─────────

export const carriedDowned = (): Npc | undefined => {
  const p = npcById(P.carryDowned);
  return p && p.carriedBy === PLAYER_CARRIER ? p : undefined;
};

/** 주인공이 쓰러진 사람을 업는다. 안 되면 까닭을 돌려준다 */
export function pickUpDowned(p: Npc): { ok: boolean; text: string } {
  if (pMonster()) return { ok: false, text: '뒤틀린 손으로는 사람을 업을 수 없다.' };
  if (ladenWith()) return { ok: false, text: '이미 무언가를 지고 있다.' };
  if (!isDowned(p.body)) return { ok: false, text: `${J(who(p), '은', '는')} 이미 일어나 있다.` };
  if (p.carriedBy !== undefined) return { ok: false, text: '이미 누군가 업어 가고 있다.' };
  const r = rescuerOf(p);
  if (r) quitRescue(r); // 업으러 오던 사람은 주인공에게 맡기고 하던 일로 돌아간다
  p.carriedBy = PLAYER_CARRIER;
  P.carryDowned = p.id;
  p.x = P.x;
  p.y = P.y;
  return { ok: true, text: `${J(who(p), '을', '를')} 등에 업었다. 축 늘어진 몸이 무겁다. 의원까지 데려가면 의원이 일으킬 수 있다.` };
}

/** 주인공이 걸을 때마다 (player/actions.ts) */
export function syncCarriedDowned() {
  if (P.carryDowned === undefined) return;
  const p = npcById(P.carryDowned);
  if (!p || p.carriedBy !== PLAYER_CARRIER || !isDowned(p.body)) {
    if (p && p.carriedBy === PLAYER_CARRIER) p.carriedBy = undefined;
    P.carryDowned = undefined;
    return;
  }
  p.x = P.x;
  p.y = P.y;
}

/** 업어다 준 일을 그 사람과 식구가 기억한다 */
function thankCarrier(p: Npc) {
  addBond(p, CARRY_BOND);
  recordPlayerBond(p, `쓰러져 누워 있던 날 ${J(P.name, '이', '가')} 의원까지 업어다 주었다.`, undefined, true);
  setCallback(p, 'revived');
  thankBearer(p, PLAYER_ID);
  for (const kin of family(p.home)) if (kin !== p) addBond(kin, CARRY_KIN_BOND);
  addNpcLog(p, `쓰러져 있던 것을 ${J(P.name, '이', '가')} 의원까지 업어다 주었다`);
  addHouseLog(p.home, `${p.name}: ${J(P.name, '이', '가')} 의원까지 업어다 줌`);
  rumor(`${J(P.name, '이', '가')} 쓰러진 ${J(p.name, '을', '를')} 의원까지 업어다 줬대.`, B.indexOf(p.home));
}

/** 주인공이 업은 사람을 내려놓는다. 의원 1층이면 눕히고 의원이 본다(delivery). 업은 사람이 없으면 undefined */
export function dropCarriedDowned(): { p: Npc; delivery?: Delivery } | undefined {
  const p = carriedDowned();
  P.carryDowned = undefined;
  if (!p) return undefined;
  const atClinic = inClinic(P);
  layDown(p, P);
  if (!atClinic) return { p };
  thankCarrier(p);
  return { p, delivery: treatInClinic(p) };
}

/** 업고 있을 때 하단 버튼(E)에 띄울 이름 */
export function downedActionLabel(): string | null {
  if (!carriedDowned()) return null;
  return inClinic(P) ? '의원에 눕히기' : '내려놓기';
}

// ───────── 주민이 업어 가기 (world.ts가 매 턴 부른다) ─────────

/** 두 손이 이미 바쁘다. 굳은 몸을 옮기는 일도 같은 기준을 쓴다 (village/bodyHaul.ts) */
export const handsBusy = (n: Npc) =>
  !!n.carry || busy(n);
const busy = (n: Npc) =>
  !!n.haul || !!n.bodies?.length || n.rescueId !== undefined || n.corpse !== undefined || n.inspectCorpse !== undefined || !!n.follow || !!n.chaseP || !!n.watch ||
  !!n.plead || !!n.alarm || !!n.transforming || n.key === 'fight' || n.key === 'sleep' || !!n.outsider ||
  isDowned(n.body) || isSpent(n) || (n.jailedUntil ?? 0) > G.mins;

/** 같은 공간(둘 다 실외이거나 같은 건물 안)인가 */
const sameSpace = (a: XY, b: XY) => bidA[I(a.x, a.y)] === bidA[I(b.x, b.y)];

/** 이 쓰러진 사람을 업으러 갈 사람: 토벌대면 동료 먼저, 그다음 식구 가운데 가장 가까운 사람, 없으면 곁의 마음 약한 이웃 */
function pickRescuer(p: Npc): Npc | undefined {
  const byDist = (list: Npc[]) => list.sort((a, b) => cheb(a, p) - cheb(b, p) || a.id - b.id)[0];
  if (isPartyMember(p)) {
    const mates = G.npcs.filter((m) => m !== p && isPartyMember(m) && !busy(m));
    if (mates.length) return byDist(mates);
  }
  const kin = family(p.home).filter((m) => m !== p && !busy(m));
  if (kin.length) return byDist(kin);
  return byDist(G.npcs.filter((n) => n !== p && !busy(n) && n.tr.인정 >= NEIGHBOR_KINDNESS && sameSpace(n, p) && cheb(n, p) <= NEIGHBOR_RANGE));
}

const witnessed = (n: Npc, p: Npc) => p.home === P.home || n.home === P.home || awareOf(n.x, n.y, 'sight') === 'seen';

/** 쓰러진 사람 하나에게 업어 갈 사람을 붙여 준다 */
export function assignRescuer(p: Npc): Npc | undefined {
  if (!isDowned(p.body) || p.carriedBy !== undefined || inClinic(p) || rescuerOf(p)) return undefined;
  const n = pickRescuer(p);
  if (!n) return undefined;
  n.rescueId = p.id;
  n.key = 'rescue';
  n.path = [];
  n.label = `쓰러진 ${J(p.name, '을', '를')} 업으러 간다`;
  if (witnessed(n, p)) log(`${J(who(n), '이', '가')} 쓰러진 ${who(p)} 쪽으로 달려간다.`);
  return n;
}

export function downedTurn(t: number, h: number) {
  // 업은 사람이 사라졌거나 일을 그만두었으면 업힌 사람을 그 자리에 둔다
  for (const p of G.npcs) {
    if (p.carriedBy === undefined) continue;
    if (p.carriedBy === PLAYER_CARRIER) {
      if (P.carryDowned !== p.id) p.carriedBy = undefined;
      continue;
    }
    const c = npcById(p.carriedBy);
    if (!c || c.rescueId !== p.id || isDowned(c.body)) {
      p.carriedBy = undefined; // 업은 사람이 사라졌거나 그도 쓰러졌다: 그 자리에 내려진다
      if (c) c.rescueId = undefined;
    }
  }
  if (t % 10 !== 0 || h < 6 || h >= 21) return;
  for (const p of G.npcs) assignRescuer(p);
}

/** 주민이 쓰러진 사람 곁에 닿아 업었다 (units/npcAI.ts rescueDuty) */
export function rescuerPickUp(n: Npc, p: Npc) {
  p.carriedBy = n.id;
  p.x = n.x;
  p.y = n.y;
  n.path = [];
  n.label = `${J(p.name, '을', '를')} 업고 의원으로 간다`;
  if (witnessed(n, p)) log(`${J(who(n), '이', '가')} 쓰러진 ${J(who(p), '을', '를')} 들쳐 업는다.`);
}

/** 주민이 업고 온 사람을 의원 1층에 눕혔다. 의원이 있으면 곧바로 본다 */
export function rescuerDeliver(n: Npc, p: Npc) {
  layDown(p, n);
  n.rescueId = undefined;
  n.key = null;
  n.path = [];
  n.wait = 10;
  addNpcLog(p, `쓰러져 있던 것을 ${n.name}이(가) 의원까지 업어 왔다`);
  thankBearer(p, n.id);
  const res = treatInClinic(p);
  if (!witnessed(n, p)) return;
  if (res.result === 'revived') log(`${J(who(n), '이', '가')} 업고 온 ${J(who(p), '을', '를')} ${res.doc ? J(who(res.doc), '이', '가') : '의원이'} 약초로 일으켰다.`);
  else log(`${J(who(n), '이', '가')} ${J(who(p), '을', '를')} 의원 바닥에 눕혔다.`);
}
