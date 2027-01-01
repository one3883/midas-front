// 유물이 도는 길: 가공비 구하기, 영주와 잡화점, 외곽 주민, 물려받기, 전설, 이주민 간격, 장부 (docs/relic-economy-plan.md 2단계)
import { setGrowth } from './growth-kit';
import { claimKills } from '../src/game/combat/combat';
import { ETERNAL_POSTS } from '../src/game/map/eternalPosts';
import { POSTS } from '../src/game/map/southwestPosts';
import { dialogKey } from '../src/game/ui/choice';
import { originOf } from '../src/game/rules/relicOrigin';
import { bodyGradeOf } from '../src/game/village/bodySpoils';
import { startArtisanMood, stepArtisanMoodMorning } from '../src/game/village/artisanMood';
import { BODY_SELL, bodyShelfPrice } from '../src/game/rules/relicPrices';
import { gainBody, sellableBodies, sellBodies, sellToStore, spareBody, storeBodies } from '../src/game/village/relicTrade';
import assert from 'node:assert/strict';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { armDur, armsOf, JOB_ARM } from '../src/game/rules/relicArms';
import type { FamilyRelic, Foe, Npc, RelicArm, StoreRelic } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { B, generalStore, houses, lordH, smithyH } from '../src/game/map/map';
import { WHEAT_ID } from '../src/game/map/crops';
import { dropCarriedCorpse } from '../src/game/map/corpses';
import { bodyGrade, bodyNearP, carriedBody, itemKey, ladenWith, layBody, liftBody, lyingBodies, ownBodies } from '../src/game/player/bodyCarry';
import { P } from '../src/game/player/player';
import { canSleep, sleep } from '../src/game/player/stamina';
import { pickUpDowned } from '../src/game/village/downedHelp';
import { setupPrologue } from '../src/game/prologue/ch4';
import { SCYTHE, GAME_RELICS, gameRelic } from '../src/game/rules/gameRelics';
import { GEAR } from '../src/game/rules/weapons';
import { loadGame, saveGame } from '../src/game/save';
import { describeItem, outsideIcon } from '../src/game/ui/bagPanel';
import { openStore, storeSnapshot } from '../src/game/ui/storePanel';
import { family, npcDie } from '../src/game/units/people';
import { beginTransform, finishTransform } from '../src/game/village/economy';
import { dailyMealsOf } from '../src/game/village/farmEconomy';
import { crateEmpty, VAULT, vaultRelics } from '../src/game/map/dungeonCrates';
import { LOOT } from '../src/game/village/hallDungeon';
import { ensureNpcRel } from '../src/game/village/lifeStories';
import { mendEntries, openMerchantStore } from '../src/game/village/npcStores';
import { buyWare, craftRelics, forgeForPlayer, giveRelic, passHouseRelics, relicsFor, mendForPlayer, payFeeAsPlayer, playerRaws, settleRelics, shopForRelics, stepRelicTrade, takeVault, unpaidBody, wares } from '../src/game/village/relicTrade';
import { isRoamer } from '../src/game/village/venture';
import { applyRow, fightKey, makeRowDuel } from '../src/game/combat/rowDuel';
import { lentLines, placeRelicQuietly } from '../src/game/player/relics';
import { markDailyRelicUse, playerDur } from '../src/game/player/relicUse';
import { RELIC_MAX, RELIC_WEAR } from '../src/game/rules/relicWear';
import { PLAYER_ID } from '../src/game/units/thoughts';
import { buildQuestFoes } from '../src/game/village/questBattle';
import { newcomers } from '../src/game/village/visitors';

const memory = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v), removeItem: (k: string) => memory.delete(k),
} });
const KEY = 'midas-deungjan-v16';
/** 식구가 그 가게까지 들고 온 것으로 친다. 걸어가는 길은 test-body-haul이 본다 */
const bring = (r: FamilyRelic, shop = smithyH) => { if (r.state.kind === 'body') [r.state.x, r.state.y] = shop.floors[0]; };
const at = (d: number, h: number) => { G.mins = d * 1440 + h * 60; };
const cash = () => G.money + B.reduce((sum, h) => sum + h.money, 0) + G.npcs.reduce((sum, n) => sum + (n.purse ?? 0), 0);
const hour = (d: number, h: number) => { at(d, h); stepRelicTrade(d, h * 60); };

seedEvents(412);
initVillage();
setupPrologue();
P.story = 'main';
G.paused = false;
G.gameSeed = 412;
assert.equal(lordH.money, 10_000, '새 판의 영주 금고');
stepRelicTrade(1, 1);
{
  const grades = wares().map((w) => w.grade);
  assert.deepEqual(['일반', '희귀', '영웅'].map((g) => grades.filter((x) => x === g).length), [8, 2, 1]);
  assert.equal(new Set(wares().map((w) => w.item.relicId)).size, 11, '첫 진열에 같은 것이 없다');
}
const firstIds = wares().map((w) => w.item.relicId).join();
saveGame();
const base = memory.get(KEY)!;

/** 한 집에 온몸을 바꾼 식구 하나. 이웃·외곽 주민은 돈이 없는 데서 시작한다 */
function setup(size = 1) {
  seedEvents(412);
  memory.set(KEY, base);
  loadGame();
  P.story = 'main';
  P.gone = true;
  G.paused = false;
  G.foes = [];
  G.familyRelics = [];
  G.storeRelics = [];
  P.relicBag = [SCYTHE]; // 갈증의 낫이 이미 세상에 있으면 아침 진열이 끼어들지 않는다 (진열은 test-new-relics가 본다)
  const h = houses.find((b) => b.name === '창고지기의 집')!;
  const folk = family(h).filter((n) => n !== G.culprit && !isRoamer(n) && n.job !== '학생').slice(0, size);
  assert.equal(folk.length, size);
  G.npcs = G.npcs.filter((n) => n.home !== h || folk.includes(n));
  for (const x of houses) if (x !== lordH) x.money = 0;
  h.hunger = 4;
  for (const n of G.npcs) { n.purse = 0; n.thoughts = []; n.key = null; n.want = undefined; }
  for (const n of folk) { n.mat = '화강암'; [n.x, n.y] = h.floors[0]; n.tr = { ...n.tr, 의리: 90, 자기보호: 10 }; }
  const relic: FamilyRelic = {
    origin: { id: 9001, name: '옛 식구', day: 5 }, homeId: h.id, grade: '영웅', habit: 'loyal', grudges: [], grievance: 'blocked',
    state: { kind: 'body', x: h.floors[0][0], y: h.floors[0][1], look: folk[0] },
  };
  G.familyRelics.push(relic);
  const smith = G.npcs.find((n) => n.job === '대장장이')!;
  return { h, folk, relic, smith, roamers: G.npcs.filter((n) => isRoamer(n) && n.home !== h) };
}
/** 사 줄 만큼 넉넉한 외곽 주민 하나 */
function rich(n: Npc, money: number) {
  n.home.money = money;
  n.home.hunger = 0;
  n.home.noStone = false;
  n.home.pantry = { [WHEAT_ID]: dailyMealsOf(n.home) * 10 };
}

// 식구 지갑과 집 돈이 먼저다. 가공비는 대장장이에게 간다
{
  const { h, folk, relic, smith } = setup();
  h.money = 12;
  folk[0].purse = 25;
  const total = cash(), before = smith.home.money;
  hour(5, 0);
  assert.ok(relic.paid && relic.payer === undefined);
  assert.equal(smith.home.money, before + 30);
  assert.equal(h.money + folk[0].purse!, 7);
  craftRelics(smith);
  assert.equal(relic.state.kind, 'body', '대장간에 들고 오기 전에는 만들지 않는다');
  bring(relic);
  craftRelics(smith);
  assert.equal(relic.state.kind, 'shelf', '굶는 집은 유물을 판다');
  assert.equal(h.money + folk[0].purse!, 7 + 175);
  assert.equal(cash(), total, '돈이 생기거나 사라지지 않는다');
}

// 이웃에게 식구마다 한 집씩 부탁하고, 그래도 모자라면 외곽 주민이 내고 유물을 갖는다
{
  const { h, folk, relic, smith, roamers } = setup();
  const friend = G.npcs.find((n) => n.home !== h && !isRoamer(n) && n.home !== P.home && houses.includes(n.home) && n.home !== lordH && n.life && n.job === '농부' && n !== G.culprit)!;
  friend.home.money = 200;
  friend.home.hunger = 0;
  friend.home.noStone = false;
  friend.tr = { ...friend.tr, 인정: 95, 의리: 95, 자기보호: 10 };
  ensureNpcRel(folk[0], friend.id, friend.name)!.score = 90;
  ensureNpcRel(friend, folk[0].id, folk[0].name)!.score = 90;
  hour(5, 3);
  assert.equal(relic.asked, undefined, '밤에는 문을 두드리지 않는다');
  const total = cash();
  hour(5, 9);
  assert.ok(relic.paid && relic.payer === undefined, '이웃이 보탠 돈으로 치렀다');
  assert.ok(folk[0].thoughts!.some((t) => t.kind === 'helped' && t.targetId === friend.id), '도움은 기억에 남는다');
  assert.equal(cash(), total);

  const b = setup();
  const patron = b.roamers.find((n) => n.life)!;
  hour(5, 9);
  hour(5, 10);
  assert.ok(!b.relic.paid && b.relic.offered);
  rich(patron, 200);
  hour(5, 11);
  assert.equal(b.relic.payer, patron.id);
  bring(b.relic);
  b.relic.relicId = GAME_RELICS.find((r) => r.grade === '영웅' && r.gear?.who === '')!.id; // 직업 전용이 나오면 지니지 못하고 판다 (아래)
  craftRelics(b.smith);
  assert.ok(b.relic.state.kind === 'held' && b.relic.state.holderId === patron.id);
  assert.ok(patron.wornRelics!.includes(b.relic.relicId!), '받은 유물을 바로 지닌다');
  assert.ok(roamers.length && smith);
}

// 팔은 다른 길이 모두 막힌 뒤에, 그 돈으로 가공비가 차는 집에서만 판다
{
  const { h, folk, relic, smith } = setup(3);
  for (const n of folk) n.mat = '뼈';
  for (let t = 9; t < 12; t++) hour(5, t);
  assert.ok(folk.every((n) => !n.transforming));
  hour(5, 12);
  const seller = folk.find((n) => n.transforming)!;
  assert.ok(seller?.transforming!.forFee);
  seller.transforming!.fail = false;
  G.mins = seller.transforming!.until;
  const total = cash();
  finishTransform(seller);
  assert.equal(h.money, 10, '가공비 5닢이 없으면 재료값 10닢');
  assert.ok(G.chronicle.some((e) => e.kind === 'armSold' && e.text.includes('유물로 만들 돈')));
  hour(5, 13);
  const second = folk.find((n) => n.transforming)!;
  second.transforming!.fail = false;
  finishTransform(second);
  assert.ok(h.money === 10 - 5 + 22 || h.money === 10 - 5 + 75, '5닢이 있으면 바로 만들어 절반 값에 넘긴다');
  assert.equal(cash(), total);
  assert.ok(!relic.paid && smith);

  const lone = setup(2);
  for (const n of lone.folk) n.mat = '뼈';
  for (let t = 9; t < 20; t++) hour(5, t);
  assert.ok(lone.folk.every((n) => !n.transforming), '둘이 팔아도 모자라면 나서지 않는다');
}

// 하루가 지나면 영주가 사고, 꼬박 하루 재료로 놓였다가 아침에 가공되어 진열된다
{
  const { h, relic, smith } = setup();
  const total = cash();
  hour(5, 9);
  hour(6, 8);
  assert.equal(relic.state.kind, 'body');
  hour(6, 9);
  assert.equal(relic.state.kind, 'body', '잡화점에 들고 오기 전에는 팔리지 않는다');
  bring(relic, generalStore);
  hour(6, 9);
  assert.equal(relic.state.kind, 'raw');
  assert.equal(h.money, 40);
  assert.deepEqual(wares().map((w) => [w.raw, w.price]), [[true, 60]]);
  hour(7, 8);
  assert.equal(relic.state.kind, 'raw', '아직 하루가 되지 않았다');
  for (const n of G.npcs) if (n.job === '대장장이') n.injuredUntil = 9 * 1440; // 대장장이는 둘이다
  hour(8, 8);
  assert.equal(relic.state.kind, 'raw', '대장장이가 다치면 기다린다');
  hour(9, 8);
  assert.equal(relic.state.kind, 'shelf');
  assert.equal(cash(), total);
  assert.equal(lordH.money, 10_000 - 40 - 30);
  saveGame();
  const saved = JSON.stringify([G.familyRelics, G.storeRelics]);
  loadGame();
  assert.equal(JSON.stringify([G.familyRelics, G.storeRelics]), saved);
}

// 주인공: 재료를 사서 맡기고, 진열품을 사고, 이미 가진 것은 돈을 내지 않는다
{
  const { relic, smith } = setup();
  G.money = 1000;
  P.relicBag = [];
  hour(5, 9);
  bring(relic, generalStore);
  hour(6, 9);
  const total = cash(), lord = lordH.money;
  assert.ok(buyWare('body:9001').ok);
  assert.equal(lordH.money, lord + 60);
  assert.deepEqual(playerRaws().map((r) => r.fee), [30]);
  assert.equal(wares().length, 0);
  hour(8, 8);
  assert.equal(relic.state.kind, 'raw', '주인공의 재료는 영주가 가져가지 않는다');
  assert.ok(forgeForPlayer(smith, 'body:9001').ok);
  assert.ok(P.relicBag!.includes(relic.relicId!));
  assert.equal(G.money, 910);
  G.storeRelics = [{ key: 'x', seed: 1, relicId: relic.relicId, state: { kind: 'shelf', at: G.mins } }];
  assert.ok(!buyWare('x').ok);
  assert.equal(G.money, 910);
  assert.equal(cash(), total);
  openStore(smith, '');
  const tab = storeSnapshot();
  assert.ok(tab.open);

  for (const mine of ['trinket', 'longsword', 'spear', undefined]) {
    const c = setup();
    G.money = 100;
    P.relicBag = [];
    assert.equal(unpaidBody(c.h), c.relic);
    assert.ok(payFeeAsPlayer(c.relic, mine).ok);
    assert.equal(unpaidBody(c.h), undefined);
    assert.ok(!payFeeAsPlayer(c.relic, mine).ok, '두 번 내지 않는다');
    assert.equal(G.money, 70);
    bring(c.relic);
    craftRelics(c.smith);
    assert.equal(c.relic.state.kind, mine ? 'held' : 'shelf');
    assert.equal(P.relicBag!.length, mine === 'trinket' ? 1 : 0);
    if (mine) assert.equal(c.relic.gear?.of, mine === 'trinket' ? undefined : mine);
    if (mine === 'spear') assert.deepEqual(c.relic.gear!.soul, { habit: 'loyal', refuses: [] });
  }
}

// 외곽 주민은 제 돈으로 저녁마다 하나씩, 두 칸이 찰 때까지 산다. 죽으면 식구에게, 식구가 없으면 주인공에게 간다
{
  const { roamers } = setup();
  G.familyRelics = [];
  const n = roamers.find((m) => m.life && family(m.home).some((k) => k !== m))!;
  const ids = GAME_RELICS.filter((r) => r.gear?.who === '' && r.grade === '일반').slice(0, 3).map((r) => r.id);
  G.storeRelics = ids.map((id, i) => ({ key: id, seed: i, relicId: id, state: { kind: 'shelf', at: 0 } }));
  at(5, 17);
  shopForRelics(5);
  assert.equal(wares().length, 3, '돈이 없으면 사지 않는다');
  G.npcs = G.npcs.filter((m) => !isRoamer(m) || m === n);
  const total = cash();
  for (let d = 5; d < 9; d++) { at(d, 17); rich(n, 200); shopForRelics(d); }
  assert.equal(n.wornRelics!.filter(Boolean).length, 2, '장신구 칸은 둘이다');
  assert.equal(wares().length, 1);
  assert.ok(cash() !== total); // rich()가 넣은 돈
  const heir = family(n.home).find((k) => k !== n)!, bag = [...n.relicBag!];
  for (const k of family(n.home)) k.name = `품일꾼 ${k.id}`; // 직접 만든 주민은 죽지 않는다 (units/crafted.ts)
  npcDie(n, '시험으로');
  const heirs = family(n.home).filter((k) => k.relicBag?.length);
  assert.deepEqual(heirs.flatMap((k) => k.relicBag!).sort(), bag.sort());
  assert.ok(heir);
  P.gone = false;
  for (const k of [...family(n.home)]) npcDie(k, '시험으로');
  assert.equal(wares().length, 1, '마지막 식구까지 죽어도 영주 물건이 되지 않는다');
  P.relicBag = [];
  hour(20, 8);
  assert.deepEqual([...P.relicBag].sort(), bag.sort(), '이튿날 아침 주인공에게 온다');
}

// 주인공이 준 유물은 받은 사람이 죽으면 식구가 있어도 주인공에게 돌아온다. 저장해도 같다
{
  const { roamers, relic } = setup();
  P.gone = false;
  const n = roamers.find((m) => m.life && family(m.home).length > 1)!;
  for (const k of family(n.home)) k.name = `품일꾼 ${k.id}`;
  n.relicBag = n.wornRelics = n.relicArms = undefined;
  const ids = GAME_RELICS.filter((r) => r.gear?.who === '' && !r.weapon && r.grade === '일반').slice(0, 3).map((r) => r.id);
  const own: RelicArm = { key: 'arm:t', of: JOB_ARM[fightKey(n)], grade: '영웅', rank: 3, dur: 40 };
  P.relicBag = [...ids]; P.wornRelics = [ids[2], ids[0]]; P.relicArms = [own]; P.relicWorn = { weapon: own.key };
  // 식구의 몸으로 만들어 주인공이 지닌 장신구
  const hero = GAME_RELICS.find((r) => r.gear?.who === '' && r.grade === '영웅')!.id;
  G.familyRelics = [relic];
  P.relicBag.push(hero);
  Object.assign(relic, { gear: undefined, relicId: hero, state: { kind: 'held', makerId: 1, holderId: PLAYER_ID } });
  G.storeRelics = [];
  assert.ok(!relicsFor(n).some((r) => [own.key, ids[0], ids[2]].includes(r.key)), '입거나 낀 것은 주지 못한다');
  P.relicWorn = {};
  assert.ok(giveRelic(n, own.key));
  assert.deepEqual([P.relicArms, armsOf(n)], [[], [own]]);
  assert.ok(giveRelic(n, ids[1]) && !giveRelic(n, ids[1]));
  assert.deepEqual([P.relicBag, n.relicBag], [[ids[0], ids[2], hero], [ids[1]]]);
  assert.ok(giveRelic(n, hero) && !giveRelic(n, ids[0]), '장신구 칸은 둘이다');
  assert.deepEqual([n.wornRelics, relic.state], [[ids[1], hero], { kind: 'held', makerId: 1, holderId: n.id }]);
  saveGame(); loadGame();
  const back = G.npcs.find((m) => m.id === n.id)!, kin = family(back.home).filter((k) => k !== back);
  npcDie(back, '시험으로');
  assert.ok(!kin.some((k) => k.relicBag?.includes(ids[1]) || armsOf(k).length) && !wares().length);
  assert.ok(!P.relicBag!.includes(ids[1]), '바로 오지 않는다');
  saveGame(); loadGame();
  hour(21, 8);
  assert.ok(P.relicBag!.includes(ids[1]));
  assert.deepEqual([armsOf(P).map((a) => a.key), P.relicBag!.includes(hero)], [['arm:t'], true]);
  assert.equal(armsOf(P).find((a) => a.key === 'arm:t')!.dur, 40);
  hour(22, 8);
  assert.equal(armsOf(P).length, 1, '한 번만 온다');
  P.relicArms = P.relicWorn = P.wornRelics = undefined;
}
// 관전에서는 전처럼 잡화점에 놓인다. 식구가 끊긴 집에 남은 유물도 같은 길을 간다
for (const spectator of [true, undefined]) {
  const { relic } = setup();
  P.gone = false; P.spectator = spectator; P.relicBag = []; P.relicArms = undefined; G.storeRelics = [];
  Object.assign(relic, { relicId: undefined, gear: { key: 'arm:h', of: 'longsword', grade: '영웅', rank: 2 }, state: { kind: 'home', makerId: 1 } });
  passHouseRelics(B[relic.homeId]);
  hour(23, 8);
  assert.deepEqual([relic.state.kind, armsOf(P).length], spectator ? ['shelf', 0] : ['held', 1]);
  P.spectator = undefined;
}

// 직업 전용 장신구는 그 직업인 사람만 산다. 가공해 보니 쓸 사람이 없는 것이면 영주에게 판다
{
  const { roamers } = setup();
  G.familyRelics = [];
  const only = GAME_RELICS.find((r) => r.gear?.who === 'knight' && r.grade === '일반')!;
  const other = roamers.find((n) => family(n.home).every((k) => fightKey(k) !== 'knight'))!;
  G.npcs = G.npcs.filter((m) => !isRoamer(m) || m === other);
  const shelve = () => { G.storeRelics = [{ key: 'only', seed: 1, relicId: only.id, state: { kind: 'shelf', at: 0 } }]; };
  shelve();
  at(5, 17); rich(other, 200); shopForRelics(5);
  assert.ok(!other.relicBag?.length && wares().length === 1);
  const job = other.fightJob;
  other.fightJob = 'knight';
  shopForRelics(5);
  assert.deepEqual([other.wornRelics, wares().length], [[only.id], 0]);
  other.fightJob = job;
  other.relicBag = other.wornRelics = undefined;
  G.storeRelics = [{ key: 'raw', seed: 1, relicId: only.id, state: { kind: 'raw', at: G.mins, owner: other.id } }];
  const money = other.home.money, smith = G.npcs.find((n) => n.job === '대장장이')!;
  craftRelics(smith);
  assert.ok(!family(other.home).some((k) => k.relicBag?.length) && other.home.money > money);
  assert.deepEqual(wares().map((w) => [w.raw, w.item.relicId]), [[false, only.id]]);
}

// 이미 만든 유물은 물려받아도 등급을 다시 뽑지 않는다. 새로 가공하는 몸은 쉰에 하나쯤 전설이다
{
  let legends = 0;
  for (let seed = 0; seed < 300; seed++) {
    G.gameSeed = seed;
    const make = (paid: boolean): FamilyRelic => ({
      origin: { id: 9001, name: '옛 식구', day: 1 }, homeId: lordH.id, grade: '영웅', habit: 'loyal', grudges: [], grievance: 'blocked',
      ...(paid && { paid: true, payer: -101 }), state: paid ? { kind: 'body', x: smithyH.floors[0][0], y: smithyH.floors[0][1], look: G.npcs[0] } : { kind: 'home', makerId: 1, homeId: lordH.id },
    });
    G.familyRelics = [make(false)];
    settleRelics();
    assert.equal(G.familyRelics[0].grade, '영웅');
    G.familyRelics = [make(true)];
    craftRelics(G.npcs[0]);
    legends += Number(G.familyRelics[0].grade === '전설');
  }
  assert.ok(legends > 0 && legends < 20, String(legends));
}

// 전설은 하루 보이고 유물 방으로 간다
{
  const { relic } = setup();
  const id = GAME_RELICS.find((r) => r.grade === '전설')!.id;
  Object.assign(relic, { relicId: id, grade: '전설', state: { kind: 'shelf', at: 5 * 1440 + 480 } });
  assert.equal(wares()[0].price, undefined);
  assert.ok(!buyWare('body:9001').ok);
  hour(5, 8);
  assert.equal(relic.state.kind, 'shelf');
  hour(6, 8);
  assert.equal(relic.state.kind, 'vault');
  const room = LOOT.findIndex((x) => 'relic' in x && x.relic === 'firstLadder');
  assert.equal(room, VAULT);
  G.hallDungeon = { dead: [], taken: [room] };
  assert.ok(!crateEmpty(room), '비운 궤짝에도 새 유물이 들어온다');
  const gear = { key: 'arm:body:9001', of: 'longsword', grade: '전설' as const, rank: 4, soul: { habit: 'grudge' as const, refuses: [PLAYER_ID] } };
  Object.assign(relic, { gear, relicId: undefined });
  assert.deepEqual(takeVault(), [], '원한이 남은 무기는 그 자리에 남는다');
  assert.ok(!crateEmpty(room));
  Object.assign(relic, { gear: undefined, relicId: id });
  assert.deepEqual(takeVault(), [gameRelic(id)!.name]);
  assert.ok(P.relicBag!.includes(id) && crateEmpty(room) && !vaultRelics().length);
}

// 사흘 이슬은 한 병이면 된다. 값도 확인한다
{
  setup();
  G.money = 5000;
  G.pdew = 0;
  G.smuggleFavor = 1;
  openMerchantStore({ ...G.npcs[0], job: '무역주 상인' }, true);
  const find = (k: string) => storeSnapshot().entries.find((e) => e.key === k)!;
  assert.deepEqual(['bracelet', 'soap', 'rubberBand', 'skeletonKey', 'dew', 'doll', 'endlessCan'].map((k) => find(`caravan:${k}`).price), [90, 90, 300, 300, 300, 300, 400]);
  assert.equal(find('smuggle:dew').price, 210);
  assert.ok(find('caravan:dew').onTrade(1).ok);
  assert.equal(find('smuggle:dew').maxQty, 0);
  assert.ok(!find('smuggle:dew').onTrade(1).ok && !find('caravan:dew').onTrade(1).ok);
  assert.deepEqual([G.money, G.pdew], [4700, 1]);
  assert.deepEqual(Object.fromEntries(Object.values(GEAR).map((g) => [g.id, g.price])), {
    staff: 30, dagger: 30, bow: 30, handAxe: 30, flail: 30, longsword: 30, spear: 30, greatsword: 30,
  });
}

// 이주민은 사흘~닷새에 한 번 온다
{
  setup();
  const gaps: number[] = [];
  let last = 0;
  for (let d = 5; d < 90; d++) {
    at(d, 7);
    G.npcs = G.npcs.filter((n) => !n.nomad && !n.lodger);
    const due = G.nextSettlers;
    newcomers(d);
    if (G.nextSettlers !== due) { if (last) gaps.push(d - last); last = d; }
  }
  assert.ok(gaps.length > 15 && gaps.every((g) => g >= 3 && g <= 5) && new Set(gaps).size === 3, gaps.join());
}

// 옛 저장에는 진열이 없다. 세계 난수는 건드리지 않는다. 같은 판이면 첫 진열이 같다
{
  const old = JSON.parse(base);
  delete old.storeRelics;
  delete old.nextSettlers;
  old.B = old.B ?? undefined;
  memory.set(KEY, JSON.stringify(old));
  loadGame();
  stepRelicTrade(5, 0);
  assert.deepEqual(wares().filter((w) => !w.deathId && !('origin' in w.item)), []);
  setup();
  G.storeRelics = null;
  seedEvents(9);
  const next = eventRandom();
  seedEvents(9);
  hour(5, 8);
  assert.equal(eventRandom(), next);
  assert.equal(wares().map((w) => w.item.relicId).join(), firstIds);
  assert.ok(beginTransform);
}
console.log('유물이 도는 길: 가공비·이웃·선투자·팔·영주·진열·주인공·물려받기·전설·값·이주민 확인');

// ── 발동하는 유물은 닳지 않는다. 내구도는 유물 무기에만 있다 (2027-01-01 사용자 결정) ──
{
  setup();
  const rocks = buildQuestFoes('rocks')!.foes[0].ref;
  G.foes = [];
  G.pdew = P.bracelet = P.wand = P.soap = P.excalibur = P.skyCloak = 1;
  P.relicDur = P.relicUseDay = undefined;
  P.inv.forEach((_, i) => { P.inv[i] = { id: '', n: 0 }; });
  const row = () => makeRowDuel(rocks, [], [], null);
  const has = (id: string) => row().hero.skills.some((s) => s.id === id);

  // 전설은 끼우고 싸울 때 전설 장신구 하나의 효과를 함께 낸다
  assert.ok(!row().hero.gear.length);
  placeRelicQuietly('excalibur');
  placeRelicQuietly('skyCloak');
  assert.deepEqual(row().hero.gear.map((g) => [g.id, g.fx]), [['excalibur', gameRelic('ancestors_pen')!.gear!.fx], ['skyCloak', gameRelic('ancestors_coat')!.gear!.fx]]);
  assert.ok(lentLines('excalibur').length && !lentLines('wand').length);

  // 아무리 써도 닳지 않고, 다음 싸움에서 또 쓴다. 한 싸움에 한 번은 전과 같다
  for (const id of ['bracelet', 'wand', 'dew', 'soap']) placeRelicQuietly(id);
  for (let i = 0; i < 30; i++) {
    const r = row();
    Object.assign(r.hero.used, { 'item:excalibur': 1, 'item:bracelet': 1, 'item:wand': 1 });
    r.spent.relics.push('soap');
    r.battle.outcome = 'fled';
    applyRow(r);
  }
  assert.equal(P.relicDur, undefined);
  assert.ok(['excalibur', 'bracelet', 'wand', 'skyCloak'].every((id) => has(`item:${id}`)));
  assert.ok(['excalibur', 'skyCloak'].every((id) => row().hero.skills.find((s) => s.id === `item:${id}`)!.limit === 1), '한 싸움에 한 번');
  assert.ok(row().battle.talk!.bag().some((x) => x.id === 'soap'));
  assert.ok(markDailyRelicUse(P, 'dew', 3) && !markDailyRelicUse(P, 'dew', 3) && markDailyRelicUse(P, 'dew', 4), '이슬은 하루에 한 번이고 다음 날 또 나온다');
  P.relicUseDay = undefined;
}
// 대장간: 굳은 팔은 50, 굳은 몸은 가득. 재료는 없어지고 돈은 대장장이에게 간다
{
  const { relic, smith } = setup();
  P.relicArms = [{ key: 'arm:a', of: 'longsword', grade: '영웅', rank: 3, dur: 0 }, { key: 'arm:b', of: 'bow', grade: '희귀', rank: 2, dur: 40 }];
  const left = (key: string) => armDur(P.relicArms!.find((a) => a.key === key)!);
  G.money = 100;
  const tab = () => mendEntries(smith);
  assert.ok(tab().every((e) => e.maxQty === 0) && tab().length === 2, '재료가 없어도 무엇이 필요한지 보인다');
  G.storeRelics = [{ key: 'arm:1', seed: 1, state: { kind: 'raw', at: G.mins, owner: PLAYER_ID } }];
  relic.state = { kind: 'raw', at: G.mins, owner: PLAYER_ID };
  P.carryBody = 'body:9001'; // 굳은 몸은 들고 가야 맡길 수 있다
  const total = cash();
  assert.ok(mendForPlayer(smith, 'arm:a', 'arm:1').ok);
  assert.equal(left('arm:a'), 50);
  assert.ok(!mendForPlayer(smith, 'arm:a', 'arm:1').ok, '재료는 한 번뿐이다');
  assert.ok(tab().find((e) => e.key === 'mend:arm:b:body:9001')!.onTrade(1).ok);
  assert.equal(left('arm:b'), RELIC_MAX);
  assert.equal(relic.state.kind, 'spent');
  assert.deepEqual([G.money, cash(), playerRaws().length, wares().length], [100 - 5 - 30, total, 0, 0]);
  saveGame();
  loadGame();
  assert.equal(G.familyRelics[0].state.kind, 'spent');
}
// 주민도 같은 규칙이다: 힘이 다한 유물 무기가 있으면 저녁에 굳은 팔을 사서 되살린다
{
  const { relic, roamers } = setup();
  const n = roamers.find((x) => houses.includes(x.home) && !x.wornRelics?.length)!;
  G.npcs = G.npcs.filter((x) => x === n || !isRoamer(x));
  rich(n, 1000);
  Object.assign(relic, { gear: { key: 'arm:body:9001', of: 'longsword', grade: '영웅', rank: 2, dur: 0 }, state: { kind: 'held', makerId: 1, holderId: n.id } });
  G.storeRelics = [{ key: 'arm:1', seed: 1, state: { kind: 'raw', at: G.mins } }];
  at(5, 18);
  const total = cash(), before = n.home.money;
  shopForRelics(5);
  assert.deepEqual([relic.gear!.dur, n.home.money, cash(), G.storeRelics.length], [50, before - 20, total, 0]);
}
console.log('유물 내구도: 능력치·닳기·대장간·주민 확인');

// ── 굳은 몸의 등급 (2026-12-30 사용자 결정) ──
{
  const grades = ['일반', '희귀', '영웅', '전설'] as const;
  const { relic, smith } = setup();
  const body = (grade: typeof grades[number], seed: number): StoreRelic => ({ key: `twisted:${grade}:${seed}`, seed, body: grade, state: { kind: 'raw', at: G.mins, owner: PLAYER_ID } });
  // 이름 모를 뒤틀린 자의 몸은 어느 판에서 맡겨도 꼭 같은 등급의 유물이 된다
  for (let seed = 0; seed < 100; seed++) {
    G.gameSeed = seed;
    for (const grade of grades) {
      P.relicBag = [SCYTHE];
      G.money = 30;
      G.storeRelics = [body(grade, seed)];
      P.carryBody = G.storeRelics[0].key;
      assert.deepEqual(playerRaws().map((r) => [r.name, r.whole, r.fee]), [[`굳은 몸 (${grade})`, true, grade === '일반' ? 5 : 30]]);
      assert.ok(forgeForPlayer(smith, G.storeRelics[0].key).ok);
      assert.equal(gameRelic(P.relicBag![1])!.grade, grade);
      assert.equal(playerRaws().length, 0);
    }
  }
  // 마을 사람이었던 영웅의 몸은 쉰에 하나가 전설이 된다. 무기든 장신구든 같다. 옛 저장의 희귀 몸은 그대로 희귀다
  const why = { name: '시험 이웃', job: '농부', house: '', day: 3, hunger: 0, twisted: true as const };
  for (const use of ['trinket', 'longsword']) {
    const made = { 영웅: 0, 전설: 0 } as Record<string, number>;
    for (let seed = 0; seed < 2000; seed++) {
      P.relicBag = [];
      P.relicArms = [];
      G.money = 30;
      G.storeRelics = [{ ...body('영웅', seed), why }];
      P.carryBody = G.storeRelics[0].key;
      assert.ok(forgeForPlayer(smith, G.storeRelics[0].key, use).ok);
      made[use === 'trinket' ? gameRelic(P.relicBag[0])!.grade : P.relicArms[0].grade]++;
    }
    assert.equal(made['영웅'] + made['전설'], 2000);
    assert.ok(made['전설'] > 15 && made['전설'] < 75, `${use}: 전설 ${made['전설']}/2000`);
  }
  P.relicArms = [];
  for (let seed = 0; seed < 200; seed++) {
    P.relicBag = [];
    G.money = 30;
    G.storeRelics = [{ ...body('희귀', seed), why }];
    P.carryBody = G.storeRelics[0].key;
    assert.ok(forgeForPlayer(smith, G.storeRelics[0].key).ok);
    assert.equal(gameRelic(P.relicBag[0])!.grade, '희귀');
  }
  // 되살리기: 일반은 팔만큼, 희귀부터는 가득
  const blade = { key: 'arm:w', of: 'longsword', grade: '영웅' as const, rank: 3, dur: 0 };
  P.relicArms = [blade];
  for (const grade of grades) {
    G.money = 30;
    blade.dur = 0;
    G.storeRelics = [body(grade, 1)];
    P.carryBody = G.storeRelics[0].key;
    assert.ok(mendForPlayer(smith, 'arm:w', G.storeRelics[0].key).ok);
    assert.equal(armDur(blade), grade === '일반' ? 50 : RELIC_MAX);
  }
  // 스스로 온몸을 바꾼 주민은 영웅이다. 이름이 같은 것끼리 대장간 한 줄이다. 가방에 든 채 저장된 옛 기록의 몸은 발치에 놓인다
  relic.state = { kind: 'raw', at: G.mins, owner: PLAYER_ID };
  G.storeRelics = [body('일반', 1), body('일반', 2), body('영웅', 3), { key: 'arm:1', seed: 1, state: { kind: 'raw', at: G.mins, owner: PLAYER_ID } }];
  blade.dur = 0;
  saveGame();
  loadGame();
  const names = playerRaws().map((r) => r.name);
  assert.deepEqual([...new Set(names)].sort(), ['굳은 몸 (영웅)', '굳은 몸 (일반)', '굳은 팔']);
  assert.equal(names.filter((n) => n === '굳은 몸 (영웅)').length, 2);
  assert.equal(mendEntries(smith).filter((e) => e.key.startsWith('mend:arm:w:')).length, 3);
  assert.equal(outsideIcon('raw:굳은 팔'), 'rawArm');
  assert.equal(outsideIcon('raw:굳은 몸 (일반)'), 'rawTwisted', '뒤틀린 자의 몸은 제 아이콘을 쓴다');
  assert.equal(playerRaws().filter((r) => r.whole && !r.twisted).length, 1, '스스로 바꾼 온몸은 뒤틀린 자의 몸이 아니다');
  assert.ok(describeItem('raw:굳은 몸 (영웅)').includes('옛 식구'), '누구였는지 적는다');
  assert.equal(describeItem('raw:굳은 몸 (일반)').includes('옛 식구'), false);
}
console.log('굳은 몸: 등급·가공·되살리기·가방·저장 확인');

// ── 뒤틀린 자의 몸 얻기·고르기·팔기 (2단계, 2026-12-30 사용자 결정) ──
{
  const { relic, smith } = setup();
  const home = houses.find((h) => h !== P.home)!;
  const twisted = (o: Partial<Foe> = {}) => ({ kind: 'tw', name: '뒤틀린 자', mat: '쇠', x: P.x, y: P.y, hp: 0, max: 70, armor: 3, dmg: 6, hit: 0.5, sleep: 0, aggr: true, sight: 6, desc: '', ...o }) as Foe;
  const known = (mat: string) => twisted({ mat, origin: '시험 이웃', originHome: home, originJob: '농부', born: 3 * 1440 });
  G.storeRelics = [];
  G.corpses = [];
  G.pknots = 0;
  // 마을 사람이었던 몸은 영웅이고, 이름 모를 자는 강함을 따른다
  assert.equal(bodyGradeOf(known('쇠')), '영웅');
  assert.equal(bodyGradeOf(twisted()), '희귀');
  assert.equal(bodyGradeOf(twisted({ bodyGrade: '일반' })), '일반');
  for (const p of [...POSTS, ...ETERNAL_POSTS]) p.foes.forEach((f, slot) => {
    if (f.kind === 'tw') assert.equal(bodyGradeOf(twisted({ post: p.id, slot })), !f.boss ? '일반' : p.id === ETERNAL_POSTS.at(-1)!.id ? '전설' : '영웅', f.name);
  });
  // 금 몸도 가져갈 수 있다. 가져가면 묻을 몸도 연방이 거둘 몸도 없고, 두고 가면 전처럼 연방이 거둔다
  assert.deepEqual(claimKills([known('금')]), [], '고르기 전에는 얻은 것이 없다');
  assert.equal(G.corpses.length, 1, '고르기 전에는 몸이 땅에 있다');
  dialogKey('1');
  assert.deepEqual([G.corpses.length, playerRaws().length, G.pknots], [0, 1, 0]);
  assert.ok(playerRaws()[0].origin.endsWith('농부 시험 이웃이 뒤틀렸다.'), playerRaws()[0].origin);
  claimKills([known('금')]);
  dialogKey('2');
  assert.deepEqual([G.corpses.length, G.corpses[0].plan, playerRaws().length], [1, 'collect', 1]);
  // 같은 순간에 둘을 얻어도 서로 다른 몸이다
  claimKills([twisted(), twisted()]);
  assert.equal(new Set(playerRaws().map((r) => r.key)).size, 3);
  // 가공하면 내력이 유물로 옮겨 간다
  G.money = 30;
  const first = G.storeRelics[0].key;
  assert.ok(forgeForPlayer(smith, first).ok);
  assert.ok(originOf(P.relicBag!.at(-1)!).includes('시험 이웃이 뒤틀렸다.'));
  // 상인에게 판다: 일반 40, 희귀 75, 영웅 175. 전설과 잡화점에서 산 식구의 몸은 팔지 못한다
  for (const g of ['일반', '영웅', '전설'] as const) gainBody(g);
  relic.state = { kind: 'raw', at: G.mins, owner: PLAYER_ID };
  saveGame();
  loadGame();
  assert.deepEqual(sellableBodies().map((b) => [b.grade, b.n, b.price]), [['일반', 1, 40], ['희귀', 2, 75], ['영웅', 1, 175]]);
  G.money = 0;
  assert.ok(sellBodies('희귀', 9).ok);
  assert.ok(sellBodies('영웅', 1).ok);
  assert.ok(!sellBodies('영웅', 1).ok && !sellBodies('전설', 1).ok);
  assert.equal(G.money, 75 * 2 + 175);
  assert.equal(wares().filter((w) => w.raw).length, 0, '상인이 실어 간다');
  assert.deepEqual(playerRaws().map((r) => r.name).sort(), ['굳은 몸 (영웅)', '굳은 몸 (일반)', '굳은 몸 (전설)']);
  // 장인의 영감에는 가장 낮은 등급부터 내놓는다. 산 식구의 몸은 쓰지 않는다
  assert.equal(spareBody()!.name, '굳은 몸 (일반)');
  spareBody()!.use();
  spareBody()!.use();
  assert.equal(spareBody(), undefined);
  assert.equal(playerRaws().length, 1);
}
// 버릇: 이웃은 뒤틀리던 순간의 것이 몸으로, 이름 모를 자는 원한을 뺀 셋 가운데 하나가 남고 윗사람들의 손만 거부한다
{
  setup();
  G.storeRelics = [];
  G.corpses = [];
  const home = houses.find((h) => h !== P.home)!;
  const tw = (o: Partial<Foe>) => ({ kind: 'tw', name: '뒤틀린 자', mat: '쇠', x: P.x, y: P.y, hp: 0, max: 70, armor: 3, dmg: 6, hit: 0.5, sleep: 0, aggr: true, sight: 6, desc: '', ...o }) as Foe;
  const soul = { habit: 'grudge' as const, hates: [5], refuses: [5] };
  claimKills([tw({ origin: '시험 이웃', originHome: home, originJob: '농부', born: 3 * 1440, soul })]);
  dialogKey('1');
  assert.deepEqual(G.storeRelics.at(-1)!.soul, soul);
  claimKills([tw({})]);
  const wild = G.storeRelics.at(-1)!.soul!;
  assert.ok(wild.habit !== 'grudge' && !wild.hates && !wild.refuses.includes(PLAYER_ID) && wild.refuses.includes(family(lordH)[0].id));
}
// 유물 무기도 물려받는다
{
  const { roamers } = setup();
  G.familyRelics = [];
  const n = roamers.find((m) => m.life && family(m.home).filter((k) => k !== m && isRoamer(k)).length)!;
  const blade = { key: 'arm:p', of: 'longsword', grade: '희귀' as const, rank: 1 };
  n.relicArms = [blade];
  for (const k of family(n.home)) k.name = `품일꾼 ${k.id}`;
  npcDie(n, '시험으로');
  const heirs = family(n.home).filter((k) => k.relicArms?.length);
  assert.deepEqual([heirs.length, heirs[0].relicArms![0].key], [1, 'arm:p']);
  for (const k of [...family(n.home)]) npcDie(k, '시험으로');
  assert.deepEqual(wares().map((w) => [w.raw, w.item.gear?.key]), [[false, 'arm:p']]);
  G.money = 1000;
  assert.ok(buyWare(wares()[0].key).ok);
  assert.deepEqual([P.relicArms?.map((a) => a.key), wares().length], [['arm:p'], 0]);
  P.relicArms = undefined;
}
console.log('굳은 몸: 얻기·고르기·팔기·영감 확인');
// ── 주인공은 굳은 몸을 가방에 넣지 않고 한 구씩 들고 간다 (2026-12-31 사용자 결정) ──
{
  const { relic, smith } = setup();
  G.storeRelics = [];
  G.corpses = [];
  G.foes = [];
  P.carryBody = undefined;
  P.horse = undefined;
  G.paused = false;
  const [hx, hy] = [P.x, P.y];
  gainBody('일반');
  const [low] = ownBodies();
  assert.equal(carriedBody(), low, '빈손이면 바로 든다');
  assert.equal(ladenWith(), '굳은 몸을 든');
  gainBody('영웅', undefined, { x: hx, y: hy });
  assert.equal(carriedBody(), low, '한 번에 한 구만 든다');
  assert.deepEqual(lyingBodies().map((b) => [b.r.body, b.x, b.y]), [['영웅', hx, hy]], '나머지는 쓰러진 자리에 놓인다');
  // 들고 있거나 곁에 둔 몸만 쓴다. 멀리 두고 온 몸은 팔지도 맡기지도 못한다
  const names = () => playerRaws().map((r) => r.name).sort();
  assert.deepEqual(names(), ['굳은 몸 (영웅)', '굳은 몸 (일반)']);
  const far = houses.find((h) => h !== P.home)!.floors[0];
  [P.x, P.y] = far;
  assert.deepEqual(names(), ['굳은 몸 (일반)']);
  assert.ok(!sellBodies('영웅', 1).ok);
  G.money = 1000;
  assert.ok(!forgeForPlayer(smith, itemKey(lyingBodies()[0].r)).ok);
  // 손이 차 있으면 잠·낚시·사람 업기가 막히고, 내려놓으면 발치에 남는다
  [P.x, P.y] = P.home.floors[0];
  P.gone = false;
  G.mins = 6 * 1440 + 22 * 60;
  assert.ok(canSleep());
  const before = G.mins;
  sleep();
  assert.equal(G.mins, before, '들고는 잠들지 못한다');
  assert.ok(!pickUpDowned(G.npcs[0]).ok);
  assert.ok(layBody());
  assert.equal(carriedBody(), undefined);
  assert.equal(bodyNearP(), low);
  assert.ok(!layBody(), '빈손이면 내려놓을 것이 없다');
  // 다시 든 채로 저장해도 이어진다. 놓아둔 몸도 제자리에 있다
  assert.ok(liftBody(low));
  assert.equal(lyingBodies().length, 1);
  assert.ok(!liftBody(lyingBodies()[0].r), '두 구는 못 든다');
  saveGame();
  loadGame();
  assert.equal(bodyGrade(carriedBody()!), '일반');
  assert.deepEqual(lyingBodies().map((b) => [b.x, b.y]), [[hx, hy]]);
  // 싸움이 나거나 쓰러지면 시신처럼 내려놓는다
  dropCarriedCorpse(true);
  assert.equal(carriedBody(), undefined);
  assert.equal(lyingBodies().length, 2);
  // 팔면 빈손이 된다
  assert.ok(liftBody(bodyNearP()!));
  assert.ok(sellBodies('일반', 1).ok);
  assert.equal(ladenWith(), undefined);
  // 잡화점에서 산 몸도 들고 나온다. 굳은 팔은 손을 차지하지 않는다
  G.familyRelics.find((r) => r.origin.id === relic.origin.id)!.state = { kind: 'raw', at: G.mins };
  G.storeRelics!.push({ key: 'arm:9', seed: 9, state: { kind: 'raw', at: G.mins } });
  G.money = 1000;
  assert.ok(buyWare('arm:9').ok);
  assert.equal(ladenWith(), undefined);
  assert.ok(buyWare(`body:${relic.origin.id}`).ok);
  assert.equal(itemKey(carriedBody()!), `body:${relic.origin.id}`);
  // 가방에 들어 있던 옛 저장의 몸은 발치에 놓인다
  P.carryBody = undefined;
  for (const r of ownBodies()) if (r.state.kind === 'raw') delete r.state.spot;
  saveGame();
  loadGame();
  assert.equal(lyingBodies().length, ownBodies().length);
  assert.equal(new Set(lyingBodies().map((b) => `${b.x},${b.y}`)).size, ownBodies().length, '겹쳐 놓지 않는다');
  assert.ok(lyingBodies().every((b) => Math.max(Math.abs(b.x - P.x), Math.abs(b.y - P.y)) <= 1));
}
console.log('굳은 몸: 들고 걷기·내려놓기·곁의 몸만 쓰기 확인');

// ── 잡화점에서도 굳은 몸을 사고판다. 판 몸은 잡화점 재고로 먼저 놓이고, 하루 뒤 유물이 된다 (2026-12-31 사용자 결정) ──
{
  const { relic, smith } = setup();
  G.storeRelics = [{ key: 'arm:1', seed: 1, state: { kind: 'raw', at: G.mins } }];
  P.carryBody = undefined;
  P.gone = false;
  G.money = 0;
  lordH.money = 1000;
  const tab = (id: string) => { openStore(smith, '', id); return storeSnapshot().entries; };
  gainBody('희귀', { name: '시험 이웃', job: '농부', house: '', day: 3, hunger: 0, twisted: true });
  const sell = tab('sell')[0];
  assert.deepEqual([sell.name, sell.price, sell.maxQty], ['굳은 몸 (희귀)', 75, 1], '팔기 탭 맨 앞에 있다');
  assert.ok(sell.onTrade(1).ok);
  assert.deepEqual([G.money, lordH.money, ladenWith()], [75, 925, undefined], '영주가 값을 치르고 손이 빈다');
  const stock = tab('buy').slice(0, 2);
  assert.deepEqual(stock.map((e) => [e.name, e.price]), [['굳은 몸 (희귀)', 112], ['굳은 팔', 15]], '사기 탭 맨 앞에 굳은 몸이 놓인다');
  assert.ok(stock[0].desc.includes('시험 이웃'), '누구였는지 적는다');
  assert.ok(!tab('relic').some((e) => e.name.startsWith('굳은')), '유물 탭에는 다 만든 것만 있다');
  // 다시 산다. 되팔아 남길 수 없다
  G.money = 112;
  assert.ok(tab('buy')[0].onTrade(1).ok);
  assert.equal(ladenWith(), '굳은 몸을 든');
  assert.equal(G.money, 0);
  for (const g of ['일반', '희귀', '영웅'] as const) assert.ok(bodyShelfPrice(g)! >= BODY_SELL[g]!, `${g} 산 값이 판 값보다 싸지 않다`);
  assert.ok(tab('sell')[0].onTrade(1).ok);
  // 하루가 지나면 대장장이가 같은 등급의 유물로 만들어 진열한다
  const body = G.storeRelics!.find((r) => r.body)!;
  craftRelics(smith);
  assert.equal(body.state.kind, 'raw', '먼저 재료로 하루 놓인다');
  G.mins += 1440;
  craftRelics(smith);
  assert.equal(body.state.kind, 'shelf');
  assert.equal(gameRelic(body.relicId!)!.grade, '희귀');
  // 식구가 온몸을 바꾼 몸은 영주가 집에서 사들이는 값에 되판다. 전설은 사 주지 않는다
  relic.state = { kind: 'raw', at: G.mins, owner: PLAYER_ID };
  P.carryBody = 'body:9001';
  assert.deepEqual(storeBodies().map((b) => [b.name, b.price]), [['굳은 몸 (영웅)', 40]]);
  gainBody('전설');
  assert.equal(storeBodies().length, 1);
  // 영주 금고가 비면 팔지 못하고 몸은 그대로다
  lordH.money = 39;
  assert.equal(tab('sell')[0].maxQty, 0);
  assert.ok(!sellToStore('devoted:영웅', 1).ok);
  assert.equal(ladenWith(), '굳은 몸을 든');
  lordH.money = 40;
  assert.ok(sellToStore('devoted:영웅', 1).ok);
  assert.ok(wares().some((w) => w.key === 'body:9001' && w.price === 60));
}
console.log('잡화점: 굳은 몸 사고팔기·재고·하루 뒤 가공 확인');

// ── 대장장이에게는 영감이 찾아오지 않는다 (2026-12-31 사용자 결정) ──
{
  const { smith } = setup();
  for (const n of G.npcs) if (n.job === '재봉사' || n === smith) n.tr.야망 = 90;
  for (let d = 20; d < 60; d++) {
    G.artisanMood = null;
    G.lastMoodDay = -99;
    stepArtisanMoodMorning(d);
    assert.notEqual((G.artisanMood as { job: string } | null)?.job, '대장장이');
  }
  startArtisanMood(smith, 60);
  saveGame();
  loadGame();
  assert.equal(G.artisanMood, null, '옛 저장에 남은 대장장이의 영감은 불러올 때 걷는다');
}
console.log('대장장이 영감 없앰 확인');
