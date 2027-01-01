// 유물이 마을을 도는 길 (2026-12-29 사용자 결정, docs/relic-economy-plan.md 2단계).
//
//   온몸  하루 동안 가공비를 구한다 → 못 구하면 영주가 산다 → 잡화점에 재료로 하루 → 대장장이가 가공해 진열
//   뒤틀린 자의 몸  등급이 강함을 따르고(StoreRelic.body), 가공하면 꼭 같은 등급의 유물이 된다 (2026-12-30 사용자 결정)
//         팔면 온몸처럼 잡화점에 재료로 먼저 놓이고, 하루 동안 안 팔리면 대장장이가 가공해 진열한다 (2026-12-31 사용자 결정)
//   팔    가공비가 있으면 그 자리에서 가공, 없으면 영주에게 재료로 넘긴다
//
// 구하는 차례: 집 돈·식구 지갑 → 식구마다 이웃 한 집에 부탁 → 외곽 주민이 대신 내고 유물을 가진다 → 식구가 팔을 판다.
// 새 확률은 가공할 때의 등급뿐이다. 도와줄 마음·내줄 여유·팔을 팔 마음은 기존 부탁(plea.ts)과 온몸 바꾸기의 셈을 그대로 쓴다.
// 세계 난수를 쓰지 않는다(lot01). 유물 하나는 늘 한 곳에만 있다: 식구의 몸은 FamilyRelic.state, 나머지는 G.storeRelics나 지닌 사람의 가방.
import { fightKey } from '../combat/rowDuel';
import { J } from '../core/korean';
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { BodyGrade, Building, FamilyRelic, Npc, RelicArm, RelicSoul, StoreRelic } from '../core/types';
import { vaultRelics } from '../map/dungeonCrates';
import { B, generalStore, houses, lordH, smithyH, insideHome } from '../map/map';
import { bodyAtHand, bodyGrade, bodyName, itemKey, ownBodies, takeBody } from '../player/bodyCarry';
import { P } from '../player/player';
import { placeRelicQuietly } from '../player/relics';
import { wornOutRelics } from '../player/relicUse';
import { rawOrigin } from '../rules/relicOrigin';
import { MEND, RELIC_MAX, mended } from '../rules/relicWear';
import { ARM_KINDS, armAccepts, armAwake, armDur, armsFit, armsOf, COLD, JOB_ARM, kindName, npcArm, relicArmLine, relicArmName, rollArmRank } from '../rules/relicArms';
import { fitsJob, GAME_RELICS, gameRelic, receiveGameRelic, SCYTHE, WORN_SLOTS, wearGameRelic } from '../rules/gameRelics';
import { ARM, BODY_SELL, bodyShelfPrice, buyback, FINISHED, FIRST_SHELF, LEGEND_WHOLE, RARE_ARM, RELIC_WAIT, WHOLE } from '../rules/relicPrices';
import { log } from '../ui/log';
import { shownPlace } from '../rules/shownNames';
import { isDowned, lostParts } from '../units/body';
import { plainMat } from '../rules/materials';
import { family, SELLABLE } from '../units/people';
import { PLAYER_ID, thoughtsAbout } from '../units/thoughts';
import { beginTransform, DESPERATE_CASH } from './economy';
import { addHouseLog, addNpcLog, canWorkNpc, dailyMealsOf, ensureHouseFields, pantryMealsOf } from './farmEconomy';
import { burnHands, NO_ONE, note, participant, readyAtHome } from './familyDevotion';
import { canSocializeNow, getNpcRelScore, giveToNeighbor, refuseNeighbor } from './lifeStories';
import { GIVE_SCORE, pleaWill } from './plea';
import { relicHook } from './scenes';
import { privateParticipant } from './secrets';
import { shopShut } from './shopClosure';
import { transferMoney } from './tradeEconomy';
import { isRoamer } from './venture';

type Item = FamilyRelic | StoreRelic;
const isBody = (r: Item): r is FamilyRelic => 'origin' in r;
/** 굳은 팔, 그리고 팔과 똑같이 일반 유물이 되는 일반 등급의 굳은 몸. 가공비와 되살리는 힘이 팔과 같다 */
const small = (r: Item) => (bodyGrade(r) ?? '일반') === '일반';
const costOf = (r: Item) => (small(r) ? ARM : WHOLE);
/** 아직 가공하지 않은 재료의 이름 (2026-12-30 사용자 결정: 온몸 재료 → 굳은 몸, 팔 재료 → 굳은 팔) */
export const rawName = (r: Item) => { const grade = bodyGrade(r); return grade ? bodyName(grade) : '굳은 팔'; };
const seedOf = (r: Item) => (isBody(r) ? r.origin.id : r.seed);
/** 가공하고 재는 값. 시뮬 측정용 (scripts/village-sim.ts) */
export const relicObserver: { record?: (how: string, who?: string) => void } = {};

const shelf = (): StoreRelic[] => (G.storeRelics ??= firstShelf());
const items = (): Item[] => [...G.familyRelics, ...shelf()];

/** 식구의 몸이 이 건물 안에 놓여 있나. 문 앞은 아직 밖이다 */
export const lyingIn = (r: FamilyRelic, b: Building) => r.state.kind === 'body' && insideHome(b, r.state.x, r.state.y) && !(r.state.x === b.door[0] && r.state.y === b.door[1]);

/** 대장장이. 다쳤거나 갇혔으면 가공비를 받지 못한다 */
const smithNow = () => G.npcs.find((n) => n.job === '대장장이' && canWorkNpc(n));

// ───────── 종류 정하기 ─────────
const idsInWorld = () => new Set([
  ...(P.relicBag ?? []), ...G.npcs.flatMap((n) => n.relicBag ?? []),
  ...G.familyRelics.map((r) => r.relicId), ...(G.storeRelics ?? []).map((r) => r.relicId),
]);

/** 이 등급에서 하나 고른다. 이미 세상에 있는 것은 뺀다. 그 등급이 다 나왔으면 undefined */
function pick(grade: string, a: number, b: number, taken: Set<string | undefined>): string | undefined {
  const pool = GAME_RELICS.filter((r) => r.grade === grade && !r.weapon && !taken.has(r.id));
  return pool[Math.floor(lot01(a, b, 1723) * pool.length)]?.id;
}

/** 새 판의 첫 진열. 판 번호가 정해진 뒤 첫 턴에 고른다 */
function firstShelf(): StoreRelic[] {
  const taken = idsInWorld();
  return FIRST_SHELF.flatMap(([grade, count]) => Array.from({ length: count }, (_, i) => ({ grade, i })))
    .map(({ grade }, i): StoreRelic => {
      const relicId = pick(grade, i, 0, taken)!;
      taken.add(relicId);
      return { key: `stock:${i}`, seed: i, relicId, state: { kind: 'shelf', at: G.mins } };
    });
}

/** 굳은 몸의 쓰임. 무기는 그 종류 이름을 쓴다. 굳은 팔은 장신구만 된다 */
export const TRINKET = 'trinket';
const isMade = (r: Item) => !!(r.relicId || r.gear);
/** 몸에 남은 버릇. 옛 저장의 뒤틀린 몸에는 없다 */
const soulOf = (r: Item): RelicSoul | undefined => (isBody(r) ? { habit: r.habit, ...(r.relation?.kind === 'grudge' && { hates: r.relation.targets }), refuses: r.grudges } : r.soul);

/** 이 주민이 이 몸으로 만들어 쓸 수 있는 것: 제 직업의 무기와 장신구 가운데 아직 없는 것 */
function npcUses(n: Npc, r: Item): string[] {
  const job = fightKey(n), of = JOB_ARM[job], whole = !!bodyGrade(r);
  return [
    ...(whole && of && !npcArm(n, job) && armsFit({ of }, n.body) && !soulOf(r)?.refuses.includes(n.id) ? [of] : []),
    ...(hasSlot(n, r) ? [TRINKET] : []),
  ];
}
/** 무엇으로 만들지. 지닐 주민이 있으면 그 사람이 쓸 것 가운데, 팔 것이면 둘 가운데 하나 */
function planFor(r: Item, n?: Npc): string {
  if (!bodyGrade(r)) return TRINKET;
  const draw = (list: readonly string[], salt: number) => list[Math.floor(lot01(seedOf(r), dayOf(), salt) * list.length)];
  return draw(n ? npcUses(n, r) : [TRINKET, draw(ARM_KINDS, 1787)], 1777) ?? TRINKET;
}

/** 가공한다. 재질과 상관없이 등급과 종류가 정해진다. use = 무엇으로 만들지 (planFor나 주인공이 고른 것) */
function forge(r: Item, use = planFor(r)) {
  if (isMade(r)) return;
  const [a, d, taken] = [seedOf(r), dayOf(), idsInWorld()];
  // 이미 만들어 둔 유물(사무엘의 검, 옛 저장)은 종류만 정한다. 등급은 그대로다
  const made = isBody(r) && (r.state.kind === 'home' || r.state.kind === 'held');
  // 뒤틀린 자의 몸은 등급이 이미 정해져 있다. 마을 사람이었던 영웅의 몸만 스스로 바꾼 온몸처럼 쉰에 하나가 전설이 된다
  const whole = isBody(r) || (r.body === '영웅' && !!r.why), fixed = isBody(r) || whole ? undefined : r.body;
  const lucky = !made && !fixed && lot01(a, d, 1721) < (whole ? LEGEND_WHOLE : RARE_ARM);
  const [high, usual] = fixed ? [fixed, fixed] : whole ? ['전설', '영웅'] : ['희귀', '일반'];
  if (use !== TRINKET && bodyGrade(r)) {
    const grade = (lucky ? high : usual) as BodyGrade, soul = soulOf(r);
    r.gear = { key: `arm:${itemKey(r)}`, of: use, grade, rank: rollArmRank(grade, a, d), ...(!isBody(r) && r.why && { why: r.why }), ...(soul && { soul }) };
    if (isBody(r)) r.grade = grade as FamilyRelic['grade'];
    relicObserver.record?.(`가공·${grade}·무기`);
    return;
  }
  // 한 등급이 모두 세상에 나왔을 때만 같은 것이 또 나온다
  r.relicId = (lucky ? pick(high, a, d, taken) : undefined) ?? pick(usual, a, d, taken) ?? pick(usual, a, d, new Set(P.relicBag)) ?? pick(usual, a, d, new Set())!;
  if (isBody(r)) r.grade = gameRelic(r.relicId)!.grade === '전설' ? '전설' : '영웅';
  else if (r.why) G.relicOrigins[r.relicId] = r.why;
  relicObserver.record?.(`가공·${gameRelic(r.relicId)!.grade}`);
}

export const nameOf = (r: Item) => (r.gear ? relicArmName(r.gear) : gameRelic(r.relicId!)!.name);
const gradeOf = (r: Item) => r.gear?.grade ?? gameRelic(r.relicId!)!.grade;
/** 온몸을 바꾼 유물을 가공한 일은 마을에 알려진다 */
function tellMade(r: FamilyRelic, smith: Npc) {
  const what = r.gear ? kindName(r.gear.of) : '장신구';
  const entry = note(B[r.homeId], smith, 'familyRelicMade',
    `대장장이가 온몸을 바꾼 ${r.origin.name}의 몸을 ${r.grade} 유물 ${what === '활' ? '활로' : J(what, '으로', '로')} 가공했다.`,
    `대장간에서 ${what} 하나를 내왔다더라.`, [smith.id, r.origin.id], r.causeId);
  r.causeId = entry.id;
}

// ───────── 지니기 ─────────
const slotsUsed = (n: Npc) => (n.wornRelics ?? []).slice(0, WORN_SLOTS).filter(Boolean).length;
/** 맡겨 두고 아직 받지 못한 몸이 있나. 한 번에 하나만 맡긴다 */
const awaitsBody = (n: Npc) => items().some((r) => (isBody(r) && r.payer === n.id && r.state.kind === 'body') || (!!bodyGrade(r) && r.state.kind === 'raw' && r.state.owner === n.id));
const pendingArms = (n: Npc, but?: Item) => shelf().filter((r) => r !== but && !r.body && r.state.kind === 'raw' && r.state.owner === n.id).length;
/** 장신구를 더 낄 자리. but = 지금 가공하는 것은 세지 않는다 */
const hasSlot = (n: Npc, but?: Item) => slotsUsed(n) + pendingArms(n, but) < WORN_SLOTS;
/** 이 사람의 싸움 직업이 쓰는 장신구인가 */
const suits = (n: Npc, id: string) => fitsJob(id, [fightKey(n)]);
/** 이 사람이 이 유물을 지니고 싸울 수 있나 */
const canCarry = (n: Npc, r: Item): boolean => isRoamer(n) && !isDowned(n.body) && (r.gear ? takesGear(n, r.gear)
  : r.relicId ? hasSlot(n) && !!gameRelic(r.relicId)?.gear && suits(n, r.relicId)
  : bodyGrade(r) ? !awaitsBody(n) && npcUses(n, r).length > 0 : hasSlot(n));
/** 이 유물 무기를 쓸 자리가 비었나 */
const takesGear = (n: Npc, a: RelicArm) => a.of === JOB_ARM[fightKey(n)] && !npcArm(n, fightKey(n)) && armAccepts(a, n.id) && armsFit(a, n.body);
function wear(n: Npc, id: string) {
  if (!n.relicBag?.includes(id)) (n.relicBag ??= []).push(id);
  const slot = Array.from({ length: WORN_SLOTS }, (_, k) => k).find((k) => !n.wornRelics?.[k]);
  if (slot !== undefined && suits(n, id)) wearGameRelic(n, id, slot);
}
/** 유물이 이 사람 것이 된다 (주인공은 가방으로) */
function hand(r: Item, n: Npc | typeof P, { keepDuplicate = false, placeDaily = true } = {}): boolean {
  const { relicId, gear } = r;
  if (gear) {
    if (!isBody(r)) (n.relicArms ??= []).push(gear);
  } else if (n === P) {
    const received = receiveGameRelic(P, relicId!);
    if (!received && keepDuplicate) return false;
    if (received && !isBody(r) && r.why) G.relicOrigins[relicId!] = r.why;
    if (placeDaily && gameRelic(relicId!)?.daily) placeRelicQuietly(relicId!); // 아이템 줄에 빈 칸이 있으면 바로 끼운다
  } else wear(n as Npc, relicId!);
  if (isBody(r)) r.state = { kind: 'held', makerId: NO_ONE, holderId: n === P ? PLAYER_ID : (n as Npc).id };
  else G.storeRelics = shelf().filter((x) => x !== r);
  return true;
}
const toShelf = (r: Item) => { forge(r); r.state = { kind: 'shelf', at: G.mins }; };

/** 식구 가운데 이 유물이나 몸을 지닐 사람 */
const heirOf = (r: Item, folk: Npc[]): Npc | undefined => folk.filter((n) => canCarry(n, r)).sort((a, b) => b.tr.의리 - a.tr.의리 || a.id - b.id)[0];

/** 다 만든 유물을 집이 어떻게 하나: 굶거나 빈털터리면 영주에게 팔고, 아니면 외곽 주민인 식구가 쥔다. 쥘 사람이 없어도 판다 */
function settleHome(r: Item, h: Building): number {
  const folk = family(h);
  if (!folk.length) return 0; // 끊긴 집의 것은 이튿날 아침 주인공에게 간다 (wants.ts reclaimEmptyHouses)
  if (isBody(r)) burnHands(r, folk);
  const holder = heirOf(r, folk);
  const price = buyback(gradeOf(r));
  const hard = h.hunger > 0 || h.money < DESPERATE_CASH;
  if (holder && (!hard || !price)) {
    hand(r, holder);
    relicObserver.record?.('집이 쥠', holder.name);
    return 0;
  }
  if (!price || (isBody(r) && lordH.money < price)) return 0; // 전설은 팔지 않는다. 금고가 모자라면 기다린다
  const paid = transferMoney(lordH, h, price);
  if (r.why) r.why.sold = 'made';
  addHouseLog(h, `영주에게 유물을 넘김 (+${paid}닢)`);
  toShelf(r);
  if (!isBody(r) && !shelf().includes(r)) shelf().push(r);
  relicObserver.record?.('집이 팖');
  return paid;
}

const alive = (id: number) => id === PLAYER_ID || G.npcs.some((n) => n.id === id);

/** 저녁마다: 쥔 사람이 사라진 유물을 집에 돌리고, 집에 남은 유물의 갈 곳을 다시 정한다 */
export function settleRelics() {
  for (const r of G.familyRelics) {
    if (r.state.kind === 'held') {
      const { holderId, makerId } = r.state;
      if (alive(holderId)) continue;
      r.state = { kind: 'home', makerId };
    }
    if (r.state.kind !== 'home') continue;
    forge(r); // 옛 저장에서 가공해 둔 유물
    settleHome(r, B[r.state.homeId ?? r.homeId]);
  }
}

// ───────── 임자를 잃은 유물 (2027-01-01 사용자 결정: 영주가 아니라 주인공에게 간다) ─────────
/** 주인공이 없는 판(관전)에서만 전처럼 진열한다 */
function bequeath(r: Item, from: string) {
  if (P.gone || P.spectator) return toShelf(r);
  forge(r); // 옛 저장에서 가공해 둔 유물
  r.state = { kind: 'legacy', from };
}
/** 아침 8시에 주인공에게 전한다. 죽은 자리에서 바로 가방에 넣으면 아직 모르는 죽음이 드러난다. 같은 장신구를 이미 지녔으면 기다린다 */
function deliverLegacies() {
  for (const r of items()) {
    if (r.state.kind !== 'legacy') continue;
    if (P.gone || P.spectator) { toShelf(r); continue; }
    const { from } = r.state;
    if (hand(r, P, { keepDuplicate: true })) log(`[임시] 경비병이 ${from}에서 나온 유물을 전해 주었다: ${nameOf(r)}`);
  }
}

/** 식구가 끊긴 집이 영주에게 돌아갈 때 남은 유물은 주인공에게, 아직 가공하지 않은 몸은 영주에게 간다. 쥔 사람이 살아 있으면 그 사람 것이다 */
export function passHouseRelics(h: Building) {
  for (const r of G.familyRelics) {
    if (r.state.kind === 'body') {
      if (r.homeId !== h.id) continue;
      if (r.paid) { if (r.payer === undefined) r.payer = NO_ONE; } // 가공비는 이미 치렀다. 완성되면 진열한다
      else r.state = { kind: 'raw', at: G.mins };
    } else if (r.state.kind === 'home') {
      if ((r.state.homeId ?? r.homeId) === h.id) bequeath(r, shownPlace(h.name));
    } else if (r.state.kind === 'held' && r.homeId === h.id && !alive(r.state.holderId)) bequeath(r, shownPlace(h.name)); // 옛 저장
  }
}

const heldBy = (n: Npc) => G.familyRelics.filter((r) => r.state.kind === 'held' && r.state.holderId === n.id);
const clearRelics = (n: Npc) => { n.relicBag = n.wornRelics = n.relicArms = n.giftRelics = undefined; };

/** 지닌 사람이 죽거나 떠났다. 주인공이 준 것은 주인공에게 돌아가고, 나머지는 같은 집 식구가 물려받는다. 식구가 없으면 주인공 것이 된다 */
function leaveRelics(n: Npc) {
  const held = heldBy(n);
  if (!held.length && !n.relicBag?.length && !n.relicArms?.length) return;
  const kin = n.home.visitor || n.home.id < 0 ? [] : family(n.home).filter((m) => m !== n);
  const left = `${n.name}의 유품`, gift = (key: string) => !!n.giftRelics?.includes(key);
  for (const r of held) {
    if (kin.length && !gift(r.gear?.key ?? r.relicId ?? '')) r.state = { kind: 'home', makerId: NO_ONE, homeId: n.home.id };
    else bequeath(r, left);
  }
  const leave = (r: StoreRelic) => { shelf().push(r); bequeath(r, left); };
  for (const id of n.relicBag ?? []) {
    if (held.some((r) => r.relicId === id)) continue; // 위에서 넘겼다
    const heir = gift(id) ? undefined : kin.find((m) => isRoamer(m) && hasSlot(m) && suits(m, id)) ?? kin[0];
    if (heir) wear(heir, id);
    else leave({ key: `left:${n.id}:${id}`, seed: n.id, relicId: id, state: { kind: 'shelf', at: G.mins } });
  }
  for (const a of n.relicArms ?? []) {
    const heir = gift(a.key) ? undefined : kin.find((m) => isRoamer(m) && takesGear(m, a)) ?? kin[0];
    if (heir) (heir.relicArms ??= []).push(a);
    else leave({ key: `left:${n.id}:${a.key}`, seed: n.id, gear: a, state: { kind: 'shelf', at: G.mins } });
  }
  clearRelics(n);
}
relicHook.onGone = leaveRelics;

/** 주인공이 함께한 싸움에서 잃은 주민에게서 주인공이 준 유물만 먼저 거둔다 (2027-01-01 사용자 결정). 나머지는 그 사람이 마을에서 빠질 때 leaveRelics가 식구에게 넘긴다 */
export function recoverBattleRelics(casualties: readonly Npc[], survived: boolean): string[] {
  const recovered: string[] = [];
  for (const n of casualties) {
    const gift = (key: string | undefined) => !!key && !!n.giftRelics?.includes(key);
    const bodies = heldBy(n), held = bodies.filter((r) => gift(r.gear?.key ?? r.relicId));
    const from = `${n.name}의 유품`;
    const state = { kind: 'shelf', at: G.mins } as const;
    const carried: StoreRelic[] = [
      ...(n.relicBag ?? []).filter((id) => gift(id) && !bodies.some((r) => r.relicId === id))
        .map((id) => ({ key: `left:${n.id}:${id}`, seed: n.id, relicId: id, why: G.relicOrigins[id], state })),
      ...(n.relicArms ?? []).filter((a) => gift(a.key)).map((gear) => ({ key: `left:${n.id}:${gear.key}`, seed: n.id, gear, state })),
    ];
    n.relicBag = n.relicBag?.filter((id) => !gift(id));
    n.wornRelics = n.wornRelics?.filter((id) => !gift(id));
    n.relicArms = n.relicArms?.filter((a) => !gift(a.key));
    n.giftRelics = undefined;
    for (const r of [...held, ...carried]) {
      if (survived && hand(r, P, { keepDuplicate: true, placeDaily: false })) {
        recovered.push(nameOf(r));
      } else {
        if (survived) bequeath(r, from);
        else toShelf(r);
        if (!isBody(r)) shelf().push(r);
      }
    }
  }
  return recovered;
}

// ───────── 팔 ─────────
/** 바꿔서 잘라 낸 팔. 가공비가 있으면 바로 유물이 되고, 없으면 영주가 재료로 산다. 집이 받은 돈과, 연대기 번호를 적어 둘 유물을 돌려준다 */
export function tradeArm(n: Npc, forFee = false): { got: number; kept: boolean; item: StoreRelic } {
  const h = n.home, smith = smithNow();
  const item: StoreRelic = { key: `arm:${n.id}`, seed: n.id, state: { kind: 'raw', at: G.mins }, why: { name: n.name, job: n.job, house: h.name, day: dayOf(), arm: true, hunger: h.hunger, ...(h.money < DESPERATE_CASH && { money: h.money }), ...(forFee && { forFee: true as const }) } };
  relicObserver.record?.('팔 팔기', n.name);
  if (smith && h.money >= ARM.craft) {
    transferMoney(h, smith.home, ARM.craft, smith);
    forge(item);
    const got = settleHome(item, h);
    return { got, kept: item.state.kind === 'raw', item };
  }
  const got = transferMoney(lordH, h, ARM.sell);
  item.why!.sold = 'raw';
  shelf().push(item);
  return { got, kept: false, item };
}

// ───────── 온몸: 가공비 구하기 ─────────
const pursesOf = (folk: Npc[]) => folk.reduce((sum, n) => sum + (n.purse ?? 0), 0);
/** 집 돈에서 먼저 내고 모자라는 만큼만 식구 지갑을 턴다 */
function payFromHome(r: FamilyRelic, h: Building, folk: Npc[], smith: Npc): boolean {
  if (h.money + pursesOf(folk) < WHOLE.craft) return false;
  for (const n of folk) {
    const take = Math.min(n.purse ?? 0, Math.max(0, WHOLE.craft - h.money));
    if (!take) continue;
    n.purse! -= take;
    h.money += take;
  }
  transferMoney(h, smith.home, WHOLE.craft, smith);
  r.paid = true;
  addHouseLog(h, `대장장이에게 가공비를 치름 (-${WHOLE.craft}닢)`);
  relicObserver.record?.('가공비·집', shownPlace(h.name));
  return true;
}

/** 제 집 이틀치 양식과 보온석 값을 남기고 쓸 수 있는 돈 (plea.ts spareFor와 같다). 마을 회관 돈은 금고라 개인이 쓰지 못한다 */
function spareCash(h: Building): number {
  if (h === lordH || h.visitor || h.hunger > 0 || h.noStone) return 0;
  return Math.max(0, h.money - G.stonePrice - DESPERATE_CASH);
}

/** 식구 하나가 가장 가까운 이웃에게 모자란 돈을 부탁한다 */
function askNeighbor(r: FamilyRelic, asker: Npc, short: number, d: number) {
  const asked = (r.asked ??= []);
  asked.push(asker.id);
  const near = G.npcs.filter((m) => m.home !== asker.home && m.home !== P.home && m.home !== lordH && !m.home.visitor && !m.home.hunger && !m.home.noStone && m.job !== '학생' &&
    !asked.includes(m.id) && !privateParticipant(m.id) && canSocializeNow(m) && thoughtsAbout(asker.thoughts ?? [], m.id, d).sum >= 0)
    .sort((a, b) => getNpcRelScore(asker, b.id) - getNpcRelScore(asker, a.id) || a.id - b.id)[0];
  if (!near) return;
  asked.push(near.id);
  const place = `${near.name}네 문 앞`, spare = Math.min(short, spareCash(near.home));
  if (!spare) return addNpcLog(asker, `${near.name}네에 사정해 보았지만 그 집도 내줄 것이 없었다`);
  if (pleaWill(near, asker, d) < GIVE_SCORE) return refuseNeighbor(near, asker, place, d);
  const paid = transferMoney(near.home, asker.home, spare);
  addHouseLog(near.home, `${near.name}: ${asker.name}에게 ${paid}닢 건넴`);
  giveToNeighbor(near, asker, place, `${paid}닢`, r.deathId);
  relicObserver.record?.('이웃 도움', near.name);
}

/** 외곽 주민이 가공비를 대고 유물을 갖는다 */
function findInvestor(r: FamilyRelic, folk: Npc[], smith: Npc, d: number) {
  const tie = (n: Npc) => Math.max(0, ...folk.map((m) => getNpcRelScore(n, m.id)));
  const n = G.npcs.filter((m) => !folk.includes(m) && canSocializeNow(m) && canCarry(m, r) && spareCash(m.home) >= WHOLE.craft)
    .sort((a, b) => tie(b) - tie(a) || lot01(a.id, d, 1733) - lot01(b.id, d, 1733))[0];
  if (!n) return false;
  transferMoney(n.home, smith.home, WHOLE.craft, smith);
  r.paid = true;
  r.payer = n.id;
  addNpcLog(n, `${r.origin.name}의 가공비 ${WHOLE.craft}닢을 대신 치렀다`);
  relicObserver.record?.('가공비·외곽 주민', n.name);
  return true;
}

/** 팔을 팔아 모자란 돈을 메운다. 식구 팔을 다 팔아도 모자라면 아무도 나서지 않는다 */
function sellArmForFee(r: FamilyRelic, folk: Npc[], short: number) {
  const willing = folk.filter((n) => participant(n) && SELLABLE.includes(plainMat(n.mat)) && n.job !== '강꾼' && !lostParts(n.body).length &&
    n.tr.의리 + getNpcRelScore(n, r.origin.id) >= n.tr.자기보호);
  if (willing.length * ARM.sell < short) return;
  const n = willing.filter((m) => readyAtHome(m, folk)).sort((a, b) => b.tr.의리 - a.tr.의리 || a.id - b.id)[0];
  if (!n) return;
  beginTransform(n, false);
  n.transforming!.forFee = true;
}

function lordBuys(r: FamilyRelic, h: Building, folk: Npc[]) {
  if (r.state.kind !== 'body' || (folk.length && lordH.money < WHOLE.sell)) return;
  const spot = r.state;
  if (folk.length && r.why) r.why.sold = 'raw';
  if (folk.length) addHouseLog(h, `영주에게 식구의 몸을 넘김 (+${transferMoney(lordH, h, WHOLE.sell)}닢)`);
  r.state = { kind: 'raw', at: G.mins };
  const entry = note(h, spot, 'bodySold', `가공비를 구하지 못한 집이 온몸을 바꾼 ${J(r.origin.name, '을', '를')} 영주에게 넘겼다.`,
    `${shownPlace(h.name)}에서 천에 싼 것을 잡화점으로 실어 갔대. 사람만 한 크기였다던데.`, [r.origin.id], r.causeId);
  r.causeId = entry.id;
  relicObserver.record?.('영주가 몸을 삼', shownPlace(h.name));
}

/** 들고 온 몸이 가게에 닿았다 (village/bodyHaul.ts). 대장간이면 대장장이 차례를 기다리고, 잡화점이면 영주가 산다 */
export function bodyArrived(r: Item) {
  if (r.state.kind === 'raw') r.state.brought = true;
  else if (isBody(r) && !r.paid && lyingIn(r, generalStore)) lordBuys(r, B[r.homeId], family(B[r.homeId]));
}

/** 집이 한 시간에 한 걸음씩 가공비를 구한다. 부탁과 선투자는 낮에만 한다 */
function raiseFee(r: FamilyRelic, d: number) {
  const h = B[r.homeId], folk = family(h);
  r.due ??= G.mins + RELIC_WAIT;
  const smith = smithNow();
  if (folk.length && smith && payFromHome(r, h, folk, smith)) return;
  // 식구가 잡화점까지 들고 가야 영주가 산다 (village/bodyHaul.ts). 식구가 끊겼으면 그 자리에서 영주 것이 된다
  if (G.mins >= r.due) return folk.length && !lyingIn(r, generalStore) ? undefined : lordBuys(r, h, folk);
  if (!folk.length || !smith) return;
  const short = WHOLE.craft - h.money - pursesOf(folk), day = hourOf() >= 8 && hourOf() < 20;
  const unasked = folk.filter((n) => !r.asked?.includes(n.id) && !privateParticipant(n.id) && !isDowned(n.body) && !(n.jailedUntil && G.mins < n.jailedUntil));
  if (unasked.length) {
    const asker = day && unasked.find(canSocializeNow);
    if (!asker) return;
    askNeighbor(r, asker, short, d);
    payFromHome(r, h, folk, smith);
    return;
  }
  if (!r.offered) {
    if (!day) return;
    r.offered = true;
  }
  if (day && findInvestor(r, folk, smith, d)) return;
  sellArmForFee(r, folk, short);
}

// ───────── 대장장이 ─────────
/** 대장장이가 일하는 때: 값을 치르고 대장간에 들고 온 것은 모두, 하루를 넘긴 영주의 재료는 영주 돈으로 가공한다 */
export function craftRelics(smith: Npc) {
  for (const r of items()) {
    const { state } = r;
    if (isBody(r) && state.kind === 'body') {
      if (!r.paid || !lyingIn(r, smithyH)) continue;
      const { payer } = r, h = B[r.homeId];
      const buyer = payer === undefined ? undefined : payer === PLAYER_ID ? P : G.npcs.find((n) => n.id === payer);
      r.payer = undefined; // 자리 셈에서 제 몫을 두 번 세지 않는다
      forge(r, buyer === P ? r.order ?? TRINKET : planFor(r, buyer ? buyer as Npc : payer === undefined ? heirOf(r, family(h)) : undefined));
      tellMade(r, smith);
      if (buyer && (buyer === P || canCarry(buyer as Npc, r))) hand(r, buyer);
      else if (payer === NO_ONE) toShelf(r);
      else {
        const owner = buyer ? (buyer as Npc).home : h; // 대신 낸 사람이 지닐 몸이 아니면 그 집이 갖거나 판다
        r.state = { kind: 'home', makerId: smith.id, homeId: owner.id };
        settleHome(r, owner);
      }
      r.payer = payer;
      continue;
    }
    if (state.kind !== 'raw' || state.owner === PLAYER_ID) continue; // 주인공은 직접 대장간에 맡긴다
    if (state.owner === undefined) {
      const { craft } = costOf(r);
      if (G.mins - state.at < RELIC_WAIT || lordH.money < craft) continue;
      transferMoney(lordH, smith.home, craft, smith);
      toShelf(r);
      if (isBody(r)) tellMade(r, smith);
      continue;
    }
    const owner = G.npcs.find((n) => n.id === state.owner);
    if (owner && bodyGrade(r) && !state.brought) continue; // 산 사람이 아직 들고 오지 않았다
    forge(r, planFor(r, owner));
    if (isBody(r)) tellMade(r, smith);
    delete state.owner;
    // 고른 것이 눌러 쓰는 유물이거나 그사이 다쳤으면 지니지 못한다. 그래도 산 사람 것이라 가방에 둔다
    if (owner && r.relicId && !suits(owner, r.relicId)) {
      // 다른 직업의 장신구가 나왔다. 쓸 식구가 있으면 주고, 없으면 영주에게 판다
      if (isBody(r)) r.state = { kind: 'home', makerId: smith.id, homeId: owner.home.id };
      settleHome(r, owner.home);
      if (r.state.kind === 'raw' && shelf().includes(r as StoreRelic)) toShelf(r);
    } else if (owner) hand(r, owner);
    else toShelf(r);
  }
}

/** 매 턴 불린다 (village/events.ts). 정각마다 한 걸음, 아침 8시에 대장장이와 유물 방 */
export function stepRelicTrade(d: number, t: number) {
  shelf(); // 새 판의 첫 진열
  if (t % 60 !== 0) return;
  for (const r of G.familyRelics) if (r.state.kind === 'body' && !r.paid) raiseFee(r, d);
  if (t !== 8 * 60) return;
  // 전설은 하루 동안 보이기만 하고 유물 방으로 간다. 같은 아침에 만든 것은 내일까지 진열한다
  for (const r of items()) {
    if (r.state.kind === 'shelf' && isMade(r) && gradeOf(r) === '전설' && G.mins - r.state.at >= RELIC_WAIT) r.state = { kind: 'vault', makerId: NO_ONE };
  }
  // 갈증의 낫은 주민이 들 수 없는 무기라 가공으로는 나오지 않는다. 세상에 없으면 잡화점에 하나 놓인다
  if (!idsInWorld().has(SCYTHE)) shelf().push({ key: `stock:${SCYTHE}`, seed: shelf().length, relicId: SCYTHE, state: { kind: 'shelf', at: G.mins } });
  deliverLegacies();
  const smith = smithNow();
  if (smith) craftRelics(smith);
}

// ───────── 잡화점 ─────────
export interface Ware { key: string; item: Item; raw: boolean; grade: string; /** 재료일 때의 가공비 */ fee: number; /** 없으면 팔지 않는다 */ price?: number }
/** 잡화점에 재료로 놓인 값. 전설의 굳은 몸은 팔지 않는다 */
const rawPrice = (r: Item) => (!isBody(r) && r.body ? bodyShelfPrice(r.body) : costOf(r).raw);
/** 지금 잡화점에 놓인 유물과 재료 */
export const wares = (): Ware[] => items().flatMap((item): Ware[] => {
  const { state } = item;
  if (state.kind === 'shelf') return [{ key: itemKey(item), item, raw: false, grade: gradeOf(item), fee: 0, price: FINISHED[gradeOf(item)] }];
  return state.kind === 'raw' && state.owner === undefined ? [{ key: itemKey(item), item, raw: true, grade: bodyGrade(item) ?? '일반', fee: costOf(item).craft, price: rawPrice(item) }] : [];
});

const RANK = ['일반', '희귀', '영웅'];
/** 재료 하나가 다른 유물을 되살리는 데 쓰여 없어진다 */
function consume(r: Item) {
  if (isBody(r)) r.state = { kind: 'spent' };
  else G.storeRelics = shelf().filter((x) => x !== r);
}
/** 주민이 지닌 것 가운데 힘이 다한 유물 무기를 되살리는 일. 없으면 undefined */
function tiredRelic(n: Npc): (() => void) | undefined {
  const gear = armsOf(n).find((a) => armDur(a) <= 0);
  return gear && (() => { gear.dur = mended(0, false); });
}

/** 외곽 주민이 저녁에 하나씩 산다. 힘이 다한 유물 무기가 있으면 굳은 팔을 사서 그것부터 되살린다. 제 집 이틀치 양식과 보온석 값은 남긴다. 재료는 가공비까지 있어야 산다 */
export function shopForRelics(d: number) {
  if (shopShut(generalStore)) return;
  const folk = G.npcs.filter((n) => isRoamer(n) && canSocializeNow(n)).sort((a, b) => lot01(a.id, d, 1747) - lot01(b.id, d, 1747));
  for (const n of folk) {
    ensureHouseFields(n.home);
    if (!houses.includes(n.home) || pantryMealsOf(n.home) <= dailyMealsOf(n.home) * 2) continue;
    const smith = smithNow(), cash = spareCash(n.home);
    const total = (w: Ware) => w.price! + (w.raw ? costOf(w.item).craft : 0);
    const revive = smith && tiredRelic(n), arm = revive && wares().filter((x) => x.raw && small(x.item) && total(x) <= cash).sort((a, b) => total(a) - total(b))[0];
    if (revive && arm) {
      transferMoney(n.home, lordH, arm.price!);
      transferMoney(n.home, smith.home, ARM.craft, smith);
      consume(arm.item);
      revive();
      addHouseLog(n.home, `${n.name}: 유물 손질 (-${total(arm)}닢)`);
      relicObserver.record?.('외곽 주민이 되살림', n.name);
      continue;
    }
    const w = wares().filter((x) => x.price !== undefined && total(x) <= cash && (!x.raw || smith) && canCarry(n, x.item))
      .sort((a, b) => RANK.indexOf(b.grade) - RANK.indexOf(a.grade) || total(a) - total(b) || lot01(n.id, seedOf(a.item), d) - lot01(n.id, seedOf(b.item), d))[0];
    if (!w) continue;
    transferMoney(n.home, lordH, w.price!);
    if (w.raw) {
      transferMoney(n.home, smith!.home, costOf(w.item).craft, smith);
      (w.item.state as { owner?: number }).owner = n.id;
    } else hand(w.item, n);
    addHouseLog(n.home, `${n.name}: 잡화점 유물 구입 (-${total(w)}닢)`);
    relicObserver.record?.(`외곽 주민이 삼·${w.raw ? '재료' : w.grade}`, n.name);
  }
}

// ───────── 주인공 ─────────
type Deal = { ok: boolean; msg: string };
/** 뒤틀린 자의 굳은 몸 하나를 새로 적는다. 주인이 없으면 잡화점에 놓인 것이다 */
function newBody(grade: BodyGrade, why?: StoreRelic['why'], owner?: number, soul?: RelicSoul): StoreRelic {
  let k = 0;
  while (shelf().some((r) => r.key === `twisted:${G.mins}:${k}`)) k++;
  const body: StoreRelic = { key: `twisted:${G.mins}:${k}`, seed: G.mins * 8 + k, body: grade, ...(why && { why }), ...(soul && { soul }), state: { kind: 'raw', at: G.mins, ...(owner !== undefined && { owner }) } };
  shelf().push(body);
  return body;
}
/** 주인공이 뒤틀린 자의 굳은 몸을 얻는다 (village/bodySpoils.ts). 빈손이면 들고, 아니면 at에 놓인다 */
export const gainBody = (grade: BodyGrade, why?: StoreRelic['why'], at?: { x: number; y: number }, soul?: RelicSoul) => takeBody(newBody(grade, why, PLAYER_ID, soul), at);
/** 주민이 들고 온 굳은 몸을 영주 돈으로 사서 잡화점에 놓는다. 준 돈을 돌려준다 (village/bodySpoils.ts) */
export function stockBody(grade: BodyGrade, why?: StoreRelic['why'], soul?: RelicSoul): number {
  newBody(grade, why, undefined, soul);
  return lordPays(BODY_SELL[grade] ?? 0);
}
function lordPays(price: number): number {
  const paid = Math.min(price, Math.max(0, lordH.money));
  lordH.money -= paid;
  lordH.dailySpent = (lordH.dailySpent ?? 0) + paid;
  return paid;
}
/** 주인공이 들고 있거나 곁에 내려놓은 뒤틀린 자의 굳은 몸, 낮은 등급부터. 잡화점에서 산 식구의 몸은 들어가지 않는다: 싸게 사서 비싸게 되파는 길을 막는다 */
const GRADES: readonly BodyGrade[] = ['일반', '희귀', '영웅', '전설'];
const lootBodies = () => shelf().filter((r) => r.body && r.state.kind === 'raw' && r.state.owner === PLAYER_ID && bodyAtHand(r))
  .sort((a, b) => GRADES.indexOf(a.body!) - GRADES.indexOf(b.body!));
/** 상인에게 팔 수 있는 굳은 몸: 등급마다 몇 구, 한 구에 몇 닢 */
export const sellableBodies = () => GRADES.flatMap((grade) => {
  const n = lootBodies().filter((r) => r.body === grade).length, price = BODY_SELL[grade];
  return n && price ? [{ grade, name: bodyName(grade), n, price }] : [];
});
/** 상인에게 판다. 상인이 마을 밖으로 실어 가므로 잡화점에 놓이지 않는다 */
export function sellBodies(grade: BodyGrade, count: number): Deal {
  const price = BODY_SELL[grade], sold = lootBodies().filter((r) => r.body === grade).slice(0, count);
  if (!price || !sold.length) return { ok: false, msg: '팔 굳은 몸이 없다.' };
  sold.forEach(consume);
  G.money += price * sold.length;
  return { ok: true, msg: `${bodyName(grade)} ${sold.length}구를 넘기고 ${price * sold.length}닢을 받았다.` };
}
/** 잡화점이 사 주는 굳은 몸: 들고 있거나 곁에 내려놓은 것. 뒤틀린 자의 몸은 상인과 같은 값, 식구가 온몸을 바꾼 몸은 영주가 집에서 사들이는 값이다 */
const storeOffer = (r: Item) => (isBody(r) ? WHOLE.sell : BODY_SELL[r.body!]);
const storeLot = (key: string) => items().filter((r) => usable(r) && bodyGrade(r) && storeOffer(r) && `${isBody(r) ? 'devoted' : 'twisted'}:${bodyGrade(r)}` === key);
export const storeBodies = () => ['devoted:영웅', ...GRADES.map((g) => `twisted:${g}`)].flatMap((key) => {
  const lot = storeLot(key);
  return lot.length ? [{ key, name: rawName(lot[0]), twisted: !isBody(lot[0]), origin: rawOrigin(lot[0]), n: lot.length, price: storeOffer(lot[0])! }] : [];
});
/** 잡화점에 판다. 값은 영주가 치르고, 몸은 그대로 잡화점 물건이 된다 */
export function sellToStore(key: string, count: number): Deal {
  const lot = storeLot(key), price = lot.length ? storeOffer(lot[0])! : 0;
  if (!lot.length) return { ok: false, msg: '팔 굳은 몸이 없다.' };
  const sold = lot.slice(0, Math.min(count, Math.floor(lordH.money / price)));
  if (!sold.length) return { ok: false, msg: `영주 금고가 모자란다 (보유 ${lordH.money}닢)` };
  for (const r of sold) r.state = { kind: 'raw', at: G.mins };
  const paid = lordPays(price * sold.length);
  G.money += paid;
  return { ok: true, msg: `${rawName(sold[0])} ${sold.length}구를 넘기고 ${paid}닢을 받았다.` };
}
/** 장인의 영감에 내놓을 굳은 몸. 가장 낮은 등급부터 쓴다. 없으면 undefined */
export const spareBody = () => { const r = lootBodies()[0]; return r && { name: rawName(r), use: () => consume(r) }; };
/** 원한이 남은 유물 무기가 주인공을 받아들이지 않는다 */
const refuses = (r: Item) => !!r.gear && !armAccepts(r.gear, PLAYER_ID);
const poor = (price: number): Deal => ({ ok: false, msg: `돈이 모자란다 (${price}닢 필요).` });
/** 이미 지닌 유물인가. 같은 것을 또 사지 않는다 */
export const ownsWare = (w: Ware) => !!w.item.relicId && !!P.relicBag?.includes(w.item.relicId);

/** 잡화점에서 산다. 돈은 영주 금고로 간다 */
export function buyWare(key: string): Deal {
  const w = wares().find((x) => x.key === key);
  if (!w || w.price === undefined) return { ok: false, msg: '파는 물건이 아니다.' };
  if (ownsWare(w)) return { ok: false, msg: '이미 지니고 있다.' };
  if (refuses(w.item)) return { ok: false, msg: COLD };
  if (G.money < w.price) return poor(w.price);
  G.money -= w.price;
  lordH.money += w.price;
  lordH.dailyEarned = (lordH.dailyEarned ?? 0) + w.price;
  if (w.raw) {
    (w.item.state as { owner?: number }).owner = PLAYER_ID;
    if (bodyGrade(w.item)) takeBody(w.item);
    return { ok: true, msg: `재료를 ${w.price}닢에 샀다. 대장장이에게 맡기면 유물이 된다.` };
  }
  const name = nameOf(w.item);
  hand(w.item, P);
  return { ok: true, msg: `${J(name, '을', '를')} ${w.price}닢에 샀다.` };
}

/** 지금 맡길 수 있는 재료: 가방의 굳은 팔과, 들고 있거나 곁에 내려놓은 굳은 몸 */
const usable = (r: Item) => r.state.kind === 'raw' && r.state.owner === PLAYER_ID && (!bodyGrade(r) || bodyAtHand(r));
export const playerRaws = () => items().filter(usable)
  .map((r) => ({ key: itemKey(r), whole: !!bodyGrade(r), twisted: !('origin' in r) && !!r.body, name: rawName(r), fee: costOf(r).craft, fills: small(r) ? MEND.arm : MEND.whole, origin: rawOrigin(r) }));

function paySmith(smith: Npc, fee: number) {
  G.money -= fee;
  smith.home.money += fee;
  smith.home.dailyEarned = (smith.home.dailyEarned ?? 0) + fee;
}
/** 이 몸으로 주인공이 맡길 수 있는 것. 무기는 원한이 남았으면 막힌다 */
export function playerUses(r: Item): { use: string; name: string; blocked?: string }[] {
  const cold = soulOf(r)?.refuses.includes(PLAYER_ID) ? COLD : undefined;
  // 무기 종류가 많아 선택지가 두 쪽이 되므로 장신구를 앞에 둔다
  return bodyGrade(r) ? [{ use: TRINKET, name: '장신구' }, ...ARM_KINDS.map((of) => ({ use: of as string, name: kindName(of), blocked: cold }))] : [{ use: TRINKET, name: '장신구' }];
}
/** 무기로 만들 수 있는 주인공의 굳은 몸이 있나. 멀리 내려놓은 몸도 센다 (prologue/firstArm.ts) */
export const hasArmBody = () => ownBodies().some((r) => playerUses(r).some((u) => u.use !== TRINKET && !u.blocked));
/** 주인공이 대장장이에게 치를 가공비. 굳은 몸으로 처음 만드는 유물 무기 하나는 받지 않는다 (2027-01-02 사용자 결정) */
const feeFor = (r: Item, use: string) => (use !== TRINKET && !P.forgedArm ? 0 : costOf(r).craft);
export const forgeFee = (key: string, use: string): number | undefined => { const r = rawOf(key); return r && feeFor(r, use); };
const rawOf = (key: string) => items().find((x) => itemKey(x) === key && usable(x));
export const usesOf = (key: string) => { const r = rawOf(key); return r ? playerUses(r) : []; };
/** 대장장이 앞에서 재료를 맡긴다. 그 자리에서 고른 유물이 된다 */
export function forgeForPlayer(smith: Npc, key: string, use = TRINKET): Deal {
  const r = rawOf(key), pickUse = r && playerUses(r).find((x) => x.use === use);
  if (!r || !pickUse) return { ok: false, msg: '맡길 재료가 없다.' };
  if (pickUse.blocked) return { ok: false, msg: pickUse.blocked };
  if (!canWorkNpc(smith)) return { ok: false, msg: '대장장이가 일할 형편이 아니다.' };
  const fee = feeFor(r, use);
  if (G.money < fee) return poor(fee);
  if (fee) paySmith(smith, fee);
  forge(r, use);
  if (r.gear) P.forgedArm = true;
  if (isBody(r)) tellMade(r, smith);
  const name = r.gear ? `${r.gear.rank + 1}등급 ${nameOf(r)}` : `유물 ${nameOf(r)}`, grade = gradeOf(r);
  hand(r, P);
  return { ok: true, msg: `${fee ? `${fee}닢을 치르고` : '가공비 없이'} ${grade} ${J(name, '을', '를')} 받았다.` };
}

/** 대장장이가 재료 하나로 주인공의 닳은 유물 무기를 되살린다. 재료는 없어진다 */
export function mendForPlayer(smith: Npc, relicId: string, key: string): Deal {
  const r = items().find((x) => itemKey(x) === key && usable(x));
  if (!r) return { ok: false, msg: '맡길 재료가 없다.' };
  if (!canWorkNpc(smith)) return { ok: false, msg: '대장장이가 일할 형편이 아니다.' };
  const relic = wornOutRelics().find((x) => x.id === relicId);
  if (!relic) return { ok: false, msg: '되살릴 유물이 없다.' };
  const fee = costOf(r).craft;
  if (G.money < fee) return poor(fee);
  paySmith(smith, fee);
  consume(r);
  const now = mended(relic.dur, !small(r)), arm = armsOf(P).find((a) => a.key === relicId);
  if (arm) {
    arm.dur = now;
    if (now === RELIC_MAX) delete arm.halfWear;
  } else {
    (P.relicDur ??= {})[relicId] = now;
    if (relicId === SCYTHE && now === RELIC_MAX) delete P.scytheHalfWear;
  }
  if (isBody(r)) {
    r.causeId = note(B[r.homeId], smith, 'familyRelicMade', `대장장이가 온몸을 바꾼 ${r.origin.name}의 몸을 다른 유물을 되살리는 데 썼다.`,
      '대장간 화로에 사람 하나가 통째로 들어갔다더라. 다른 유물을 살리려고.', [smith.id, r.origin.id], r.causeId).id;
  }
  return { ok: true, msg: `${J(relic.name, '이', '가')} 되살아났다. (내구도 ${relic.dur} → ${now})` };
}

/** 이 집에 가공비를 기다리는 몸이 있나 */
export const unpaidBody = (h: Building) => G.familyRelics.find((r) => r.homeId === h.id && r.state.kind === 'body' && !r.paid);
/** 주인공이 가공비를 치른다. use를 고르면 그 유물은 주인공 것, 아니면 그 집 것이다 */
export function payFeeAsPlayer(r: FamilyRelic, use?: string): Deal {
  const smith = smithNow();
  if (!smith) return { ok: false, msg: '대장장이가 일할 형편이 아니다.' };
  if (r.state.kind !== 'body' || r.paid) return { ok: false, msg: '가공비를 기다리는 것이 없다.' };
  const blocked = use && playerUses(r).find((x) => x.use === use)?.blocked;
  if (blocked) return { ok: false, msg: blocked };
  if (G.money < WHOLE.craft) return poor(WHOLE.craft);
  paySmith(smith, WHOLE.craft);
  r.paid = true;
  if (use) Object.assign(r, { payer: PLAYER_ID, order: use });
  return { ok: true, msg: `${r.origin.name}의 가공비 ${WHOLE.craft}닢을 대장장이에게 치렀다.` };
}

// ───────── 주인공이 주민에게 준다 ─────────
/** 주인공이 끼지 않은, 이 사람의 직업이 쓸 수 있는 장신구 */
const canGiveTrinket = (n: Npc, id: string) => !!gameRelic(id)?.gear && !gameRelic(id)!.weapon && suits(n, id) && !P.wornRelics?.includes(id) && !n.relicBag?.includes(id);
const trinketLine = (id: string) => `${gameRelic(id)!.name} (${gameRelic(id)!.grade})`;
/** 이 주민이 받아 쓸 수 있는 주인공의 유물. 지금 들거나 낀 것은 빼고, 쓰지 못할 것은 받지 않는다 */
export function relicsFor(n: Npc): { key: string; name: string }[] {
  if (n.outsider || n.job === '학생' || isDowned(n.body)) return [];
  const held = P.relicWorn?.weapon;
  return [
    ...armsOf(P).filter((a) => a.key !== held && armAwake(a) && takesGear(n, a)).map((a) => ({ key: a.key, name: relicArmLine(a) })),
    ...(hasSlot(n) ? P.relicBag ?? [] : []).filter((id) => canGiveTrinket(n, id)).map((id) => ({ key: id, name: trinketLine(id) })),
  ];
}
/** 주인공과 주민 사이에서 유물 하나를 옮긴다. slot = 주민이 낄 장신구 칸 */
function pass(from: Npc | typeof P, to: Npc | typeof P, key: string, slot?: number) {
  const id = (who: typeof from) => (who === P ? PLAYER_ID : (who as Npc).id);
  const gear = armsOf(from).find((a) => a.key === key);
  const body = G.familyRelics.find((r) => r.state.kind === 'held' && r.state.holderId === id(from) && (gear ? r.gear === gear : r.relicId === key));
  if (body?.state.kind === 'held') body.state.holderId = id(to);
  if (gear) {
    if (body) return;
    from.relicArms = from.relicArms!.filter((a) => a !== gear);
    (to.relicArms ??= []).push(gear);
    return;
  }
  from.relicBag = from.relicBag!.filter((x) => x !== key);
  if (from.wornRelics?.includes(key)) from.wornRelics = from.wornRelics.map((x) => (x === key ? '' : x));
  if (to === P) receiveGameRelic(P, key);
  else if (slot === undefined) wear(to as Npc, key);
  else {
    (to.relicBag ??= []).push(key);
    wearGameRelic(to, key, slot);
  }
}
/** 준다. 그 사람이 죽으면 식구가 있어도 주인공에게 돌아온다 */
export function giveRelic(n: Npc, key: string): boolean {
  if (!relicsFor(n).some((x) => x.key === key)) return false;
  pass(P, n, key);
  (n.giftRelics ??= []).push(key);
  return true;
}

// ───────── 파티 창에서 동료의 장비를 바꾼다 (ui/recruitPanel.ts, 2027-01-02 사용자 결정) ─────────
// 주인공이 준 것(Npc.giftRelics)만 도로 뺀다. 원래 지닌 것은 빼지 못하고, 무기는 준 것을 먼저 쥔다 (rules/relicArms.ts npcArm).
/** 무기 칸 하나와 장신구 칸 둘 */
export type MateSlot = 'weapon' | number;
/** 오늘 함께 다니거나 함께 가기로 약속한 동료 */
export const inParty = (n: Npc): boolean => !!n.follow || (n.ventureDay !== undefined && n.ventureDay >= dayOf());
/** 그 칸에 든 유물. gift = 주인공이 준 것이라 도로 뺄 수 있다 */
export function mateWorn(n: Npc, slot: MateSlot): { key: string; gift: boolean } | undefined {
  const given = (key: string) => !!n.giftRelics?.includes(key);
  const held = npcArm(n, fightKey(n)); // 준 것이 다 닳아 제 무기를 쥐고 있어도 도로 뺄 수 있게 준 것을 보인다
  const key = slot === 'weapon' ? (held && given(held.key) ? held : armsOf(n).find((a) => given(a.key)) ?? held)?.key : n.wornRelics?.[slot];
  return key ? { key, gift: given(key) } : undefined;
}
/** 가방에서 그 칸에 끼워 줄 수 있는 것 */
export function matePicks(n: Npc, slot: MateSlot): { key: string; name: string }[] {
  if (!inParty(n) || isDowned(n.body)) return [];
  const worn = mateWorn(n, slot);
  if (slot === 'weapon') {
    return armsOf(P).filter((a) => a.key !== P.relicWorn?.weapon && armAwake(a) && a.of === JOB_ARM[fightKey(n)] && armAccepts(a, n.id) && armsFit(a, n.body))
      .map((a) => ({ key: a.key, name: relicArmLine(a) }));
  }
  if (worn ? !worn.gift : !hasSlot(n)) return [];
  return (P.relicBag ?? []).filter((id) => canGiveTrinket(n, id)).map((id) => ({ key: id, name: trinketLine(id) }));
}
/** 그 칸의 것을 도로 빼고(key = null), 또는 다른 것으로 바꿔 끼운다. 준 것이 아니면 빼지 못한다 */
export function equipMate(n: Npc, slot: MateSlot, key: string | null): boolean {
  const worn = mateWorn(n, slot);
  if (!inParty(n) || (key === null ? !worn?.gift : !matePicks(n, slot).some((x) => x.key === key))) return false;
  if (worn?.gift) {
    if (slot !== 'weapon' && P.relicBag?.includes(worn.key)) return false; // 같은 것을 이미 지녔다
    pass(n, P, worn.key);
    n.giftRelics = n.giftRelics!.filter((x) => x !== worn.key);
  }
  if (key === null) return true;
  pass(P, n, key, slot === 'weapon' ? undefined : slot);
  (n.giftRelics ??= []).push(key);
  return true;
}

/** 유물 방에서 꺼낸다. 얻은 유물 이름들. 주인공을 받아들이지 않는 것은 그 자리에 남는다 */
export const takeVault = (): string[] => vaultRelics().filter((r) => !refuses(r) && hand(r, P, { keepDuplicate: true })).map(nameOf);
