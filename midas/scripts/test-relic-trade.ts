// 유물이 도는 길: 가공비 구하기, 영주와 잡화점, 외곽 주민, 물려받기, 전설, 이주민 간격, 장부 (docs/relic-economy-plan.md 2단계)
import assert from 'node:assert/strict';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { FamilyRelic, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { B, houses, lordH } from '../src/game/map/map';
import { WHEAT_ID } from '../src/game/map/crops';
import { P } from '../src/game/player/player';
import { setupPrologue } from '../src/game/prologue/ch4';
import { SCYTHE, GAME_RELICS, gameRelic } from '../src/game/rules/gameRelics';
import { GEAR } from '../src/game/rules/weapons';
import { loadGame, saveGame } from '../src/game/save';
import { openStore, storeSnapshot } from '../src/game/ui/storePanel';
import { family, npcDie } from '../src/game/units/people';
import { beginTransform, finishTransform } from '../src/game/village/economy';
import { dailyMealsOf } from '../src/game/village/farmEconomy';
import { crateEmpty, VAULT, vaultRelics } from '../src/game/map/dungeonCrates';
import { LOOT } from '../src/game/village/hallDungeon';
import { ensureNpcRel } from '../src/game/village/lifeStories';
import { mendEntries, openMerchantStore } from '../src/game/village/npcStores';
import { buyWare, craftRelics, forgeForPlayer, mendForPlayer, payFeeAsPlayer, playerRaws, settleRelics, shopForRelics, stepRelicTrade, takeVault, unpaidBody, wares } from '../src/game/village/relicTrade';
import { isRoamer } from '../src/game/village/venture';
import { applyRow, makeRowDuel } from '../src/game/combat/rowDuel';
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
    origin: { id: 9001, name: '옛 식구', day: 5 }, homeId: h.id, grade: '영웅', form: 'sword', habit: 'loyal', grudges: [], grievance: 'blocked',
    silentKin: [], protectedKin: [], state: { kind: 'body', x: h.floors[0][0], y: h.floors[0][1], look: folk[0] },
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
  assert.equal(relic.state.kind, 'raw');
  assert.equal(h.money, 40);
  assert.deepEqual(wares().map((w) => [w.raw, w.price]), [[true, 60]]);
  hour(7, 8);
  assert.equal(relic.state.kind, 'raw', '아직 하루가 되지 않았다');
  smith.injuredUntil = 9 * 1440;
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

  for (const mine of [true, false]) {
    const c = setup();
    G.money = 100;
    P.relicBag = [];
    assert.equal(unpaidBody(c.h), c.relic);
    assert.ok(payFeeAsPlayer(c.relic, mine).ok);
    assert.equal(unpaidBody(c.h), undefined);
    assert.ok(!payFeeAsPlayer(c.relic, mine).ok, '두 번 내지 않는다');
    assert.equal(G.money, 70);
    craftRelics(c.smith);
    assert.equal(c.relic.state.kind, mine ? 'held' : 'shelf');
    assert.equal(P.relicBag!.length, mine ? 1 : 0);
  }
}

// 외곽 주민은 제 돈으로 두 개까지 산다. 죽으면 식구에게, 식구가 없으면 영주에게 간다
{
  const { roamers } = setup();
  G.familyRelics = [];
  const n = roamers.find((m) => m.life && family(m.home).some((k) => k !== m))!;
  const ids = GAME_RELICS.filter((r) => r.gear && r.grade === '일반').slice(0, 3).map((r) => r.id);
  G.storeRelics = ids.map((id, i) => ({ key: id, seed: i, relicId: id, state: { kind: 'shelf', at: 0 } }));
  at(5, 17);
  shopForRelics(5);
  assert.equal(wares().length, 3, '돈이 없으면 사지 않는다');
  G.npcs = G.npcs.filter((m) => !isRoamer(m) || m === n);
  const total = cash();
  for (let d = 5; d < 9; d++) { at(d, 17); rich(n, 200); shopForRelics(d); }
  assert.equal(n.wornRelics!.filter(Boolean).length, 2);
  assert.equal(wares().length, 1);
  assert.ok(cash() !== total); // rich()가 넣은 돈
  const heir = family(n.home).find((k) => k !== n)!, bag = [...n.relicBag!];
  for (const k of family(n.home)) k.name = `품일꾼 ${k.id}`; // 직접 만든 주민은 죽지 않는다 (units/crafted.ts)
  npcDie(n, '시험으로');
  const heirs = family(n.home).filter((k) => k.relicBag?.length);
  assert.deepEqual(heirs.flatMap((k) => k.relicBag!).sort(), bag.sort());
  assert.ok(heir);
  for (const k of [...family(n.home)]) npcDie(k, '시험으로');
  assert.equal(wares().length, 3, '마지막 식구까지 죽으면 영주 물건이다');
}

// 이미 만든 유물은 물려받아도 등급을 다시 뽑지 않는다. 새로 가공하는 몸은 쉰에 하나쯤 전설이다
{
  let legends = 0;
  for (let seed = 0; seed < 300; seed++) {
    G.gameSeed = seed;
    const make = (paid: boolean): FamilyRelic => ({
      origin: { id: 9001, name: '옛 식구', day: 1 }, homeId: lordH.id, grade: '영웅', form: 'sword', habit: 'loyal', grudges: [], grievance: 'blocked',
      silentKin: [], protectedKin: [], ...(paid && { paid: true, payer: -101 }), state: paid ? { kind: 'body', x: 0, y: 0, look: G.npcs[0] } : { kind: 'home', makerId: 1, homeId: lordH.id },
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
  relic.protectedKin = [1];
  assert.deepEqual(takeVault(), [], '다른 사람을 따르는 유물은 그 자리에 남는다');
  assert.ok(!crateEmpty(room));
  relic.protectedKin = [];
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
    staff: 30, handAxe: 90, flail: 105, longsword: 180, spear: 200, battleAxe: 210, greatsword: 250, plateHelm: 80, plateArmor: 180, plateBoots: 60, plateShield: 70,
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

// ── 발동하는 유물의 내구도 (rules/relicWear.ts) ──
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

  // 쓴 만큼만 닳는다. 다 닳으면 발동만 멈추고 능력치는 남는다
  for (const id of ['bracelet', 'wand', 'dew', 'soap']) placeRelicQuietly(id);
  const r = row();
  Object.assign(r.hero.used, { 'item:excalibur': 1, 'item:bracelet': 1 });
  r.spent.bracelet = 1; // 팔찌로 겁준 것은 used에도 적히므로 두 번 닳지 않는다
  r.spent.relics.push('soap');
  r.battle.outcome = 'fled';
  applyRow(r);
  assert.deepEqual(P.relicDur, { excalibur: RELIC_MAX - RELIC_WEAR, bracelet: RELIC_MAX - RELIC_WEAR, soap: RELIC_MAX - RELIC_WEAR });
  P.relicDur = { excalibur: 0, bracelet: 0, soap: 0, dew: RELIC_WEAR };
  assert.ok(!has('item:excalibur') && !has('item:bracelet') && has('item:wand') && has('item:skyCloak'));
  assert.ok(row().hero.gear.some((g) => g.id === 'excalibur'));
  assert.ok(!row().battle.talk!.bag().some((x) => x.id === 'soap' || x.id === 'bracelet'));
  assert.ok(markDailyRelicUse(P, 'dew', 3) && !markDailyRelicUse(P, 'dew', 4), '이슬도 힘이 다하면 다음 날에도 나오지 않는다');
  assert.equal(playerDur('skeletonKey'), undefined, '지니기만 하는 열쇠는 닳지 않는다');

  // 저장해도 남고, 내구도가 없던 옛 저장은 가득이다
  saveGame();
  loadGame();
  assert.equal(playerDur('excalibur'), 0);
  assert.equal(playerDur('wand'), RELIC_MAX);
}
// 대장간: 팔 재료는 50, 온몸 재료는 가득. 재료는 없어지고 돈은 대장장이에게 간다
{
  const { relic, smith } = setup();
  P.excalibur = P.wand = 1;
  P.relicDur = { excalibur: 0, wand: 40 };
  G.money = 100;
  const tab = () => mendEntries(smith);
  assert.ok(tab().every((e) => e.maxQty === 0) && tab().length === 2, '재료가 없어도 무엇이 필요한지 보인다');
  G.storeRelics = [{ key: 'arm:1', seed: 1, state: { kind: 'raw', at: G.mins, owner: PLAYER_ID } }];
  relic.state = { kind: 'raw', at: G.mins, owner: PLAYER_ID };
  const total = cash();
  assert.ok(mendForPlayer(smith, 'excalibur', 'arm:1').ok);
  assert.equal(playerDur('excalibur'), 50);
  assert.ok(!mendForPlayer(smith, 'excalibur', 'arm:1').ok, '재료는 한 번뿐이다');
  assert.ok(tab().find((e) => e.key === 'mend:wand:body:9001')!.onTrade(1).ok);
  assert.equal(playerDur('wand'), RELIC_MAX);
  assert.equal(relic.state.kind, 'spent');
  assert.deepEqual([G.money, cash(), playerRaws().length, wares().length], [100 - 5 - 30, total, 0, 0]);
  saveGame();
  loadGame();
  assert.equal(G.familyRelics[0].state.kind, 'spent');
}
// 주민도 같은 규칙이다: 힘이 다한 유물이 있으면 저녁에 팔 재료를 사서 되살린다
{
  const { relic, roamers } = setup();
  const n = roamers.find((x) => houses.includes(x.home) && !x.wornRelics?.length)!;
  G.npcs = G.npcs.filter((x) => x === n || !isRoamer(x));
  rich(n, 1000);
  Object.assign(relic, { relicId: GAME_RELICS.find((r) => r.grade === '영웅' && r.gear)!.id, dur: 0, state: { kind: 'held', makerId: 1, holderId: n.id } });
  G.storeRelics = [{ key: 'arm:1', seed: 1, state: { kind: 'raw', at: G.mins } }];
  at(5, 18);
  const total = cash(), before = n.home.money;
  shopForRelics(5);
  assert.deepEqual([relic.dur, n.home.money, cash(), G.storeRelics.length], [50, before - 20, total, 0]);
}
console.log('유물 내구도: 능력치·닳기·대장간·주민 확인');
