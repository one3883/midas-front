// 여관 의뢰 게시판 토벌대 네 사람 1단계 (village/questParty.ts):
// 새 판·옛 저장 호환, 사는 곳·침대·골목 서쪽 집 제외·집 사기, 하루 일과, 대사, 고정 인물 제외, 검은 고양이.
import { PLAYER_ID } from '../src/game/units/thoughts';
import * as partyLines from '../src/game/village/questPartyLines';
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { eventRandom, hash01, seedEvents } from '../src/game/core/random';
import { dayOf } from '../src/game/core/time';
import { B, guardH, houses, innH, lodgeH, lordH, pass, VISIT, wizardH } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { syncBlackCat } from '../src/game/render/blackCat';
import { LORD_HOUSE_PRICE } from '../src/game/rules/lodging';
import { STORY } from '../src/game/rules/storySwitch';
import { loadGame, saveGame } from '../src/game/save';
import { talkLine } from '../src/game/units/dialogue';
import { FEMALE_NAMES, MALE_NAMES, family, mk } from '../src/game/units/people';
import { plan } from '../src/game/units/schedule';
import { mateOptions } from '../src/game/village/classmateCompanion';
import { buyLordHouse, lordHouseForSale, stepLodging } from '../src/game/village/lodging';
import { isPartyMember, PARTY_LODGE_GROUP, PARTY_NAMES, PARTY_ROLES, partyHouse, partyTalkLine, questBoardSpots } from '../src/game/village/questParty';
import { festivalOf } from '../src/game/village/festival';
import { ensureLifeRecords, ensureNpcRel, recordPlayerBond } from '../src/game/village/lifeStories';
import { maybeJealousy, stepConfront } from '../src/game/village/socialDrama';
import { clearedToday, partyOut, questOf, takeQuest, todaysPapers, whyNot } from '../src/game/village/questBoard';
import { flashNear, partyRests, questTripEvents, skyFlash, tripRoute } from '../src/game/village/questTrip';
import { runQuestBattle } from '../src/game/village/questBattle';
import { carryTurn, isSpent } from '../src/game/village/questCarry';
import { partyFights } from '../src/game/units/questFight';
import { playerAttack, talk } from '../src/game/player/actions';
import { CB, endCombat, startCombat } from '../src/game/combat/combat';
import { duelOpen, startDuel } from '../src/game/combat/duel';
import { setRowView, type RowDuel } from '../src/game/combat/rowDuel';
import { foeBubbleOf } from '../src/game/render/sprites';
import { cam, drawOn } from '../src/game/render/screen';
import { loadUiAssets } from '../src/game/ui/assets';
import { drawHpBars } from '../src/game/ui/hud';
import { foeHealthNote } from '../src/game/ui/recordPanel';
import { dialogOpen, frontText, pickChoice, pickLastChoice } from '../src/game/ui/choice';
import { itemName, tasteOf } from '../src/game/village/gifts';
import { addItem } from '../src/game/player/inventory';
import { innSeats } from '../src/game/units/seats';
import { makePostFoe, postLoot, postManned, southwestPostsTurn } from '../src/game/village/southwestPosts';
import { POSTS } from '../src/game/map/southwestPosts';
import { STONE_GATES } from '../src/game/map/southwestPlan';
import { postCells } from '../src/game/units/postZones';
import { cheb } from '../src/game/map/path';
import { senseThreatsFor, sensePeopleFor } from '../src/game/units/perception';
import { forestKingOf, makeForestKing } from '../src/game/units/forestKing';
import type { Foe, PartyTale, QuestPartyRole } from '../src/game/core/types';
import { I, W } from '../src/game/map/map';
import { newcomers } from '../src/game/village/visitors';
import { stepWorld } from '../src/game/world';
import { heirOf, TRADES } from '../src/game/village/succession';

const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
};

initVillage();
G.paused = false;
P.story = 'main';

// 1) 새 판: 네 사람이 한 번씩만 있고, 사는 곳·침대·재질이 맞는다
const party = G.npcs.filter(isPartyMember);
assert.equal(party.length, 4, '토벌대 네 사람이 모두 있다');
for (const role of PARTY_ROLES) {
  const n = party.find((x) => x.partyRole === role);
  assert.ok(n, `${role} 역할이 있다`);
  assert.equal(n.name, PARTY_NAMES[role]);
}
const blast = party.find((n) => n.partyRole === 'blast')!;
const tank = party.find((n) => n.partyRole === 'tank')!;
const water = party.find((n) => n.partyRole === 'water')!;
const wit = party.find((n) => n.partyRole === 'wit')!;

assert.equal(blast.home, wizardH, '폭발은 마법사 저택에 산다');
assert.equal(tank.home, lordH, '견습은 마을 회관에 산다');
assert.ok((wizardH?.beds?.length ?? 0) >= family(wizardH!).length, '마법사 저택 침대가 모자라지 않다');
assert.ok((lordH.beds?.length ?? 0) >= family(lordH).length, '마을 회관 침대가 모자라지 않다');
assert.equal(blast.mat, '터지는 빛가루 (3단계)'); // 2026-12-28 사용자 결정: 메이브도 3단계다
assert.equal(tank.mat, '맞을수록 단단해지는 쇠');
assert.equal(water.mat, '낫게 하는 물');
assert.equal(wit.mat, '잔재주를 부리는 가루');

// 2) 골목 서쪽 집은 영주 소유 빈집 목록에서 빠져 있다
const alleyWest = partyHouse();
assert.ok(alleyWest, '골목 서쪽 집이 있다');
assert.equal(alleyWest.lordOwned, undefined, '골목 서쪽 집은 처음부터 영주 빈집이 아니다');
assert.notEqual(lordHouseForSale(), alleyWest, '일반 이주민은 골목 서쪽 집을 못 산다');

// 물·꾀는 정거장 숙소에서 시작한다
assert.equal(water.lodger, true);
assert.equal(wit.lodger, true);
assert.equal(water.lodgeGroup, PARTY_LODGE_GROUP);
assert.equal(wit.lodgeGroup, PARTY_LODGE_GROUP);

// 3) 하루 일과: 아침 7시 게시판 모임, 저녁 여관, 밤 잠
for (const sp of questBoardSpots()) {
  assert.ok(pass(sp[0], sp[1]), `여관 게시판 앞 모임 자리(${sp})가 걸을 수 있는 칸이다`);
}
for (const n of party) {
  assert.equal(plan(n, 7).key, 'questBoard', `${n.name}: 아침 7시 게시판 모임`);
  assert.equal(plan(n, 7).zone, 'questBoard');
  assert.equal(plan(n, 19).key, 'tavern', `${n.name}: 저녁 여관`);
  assert.equal(plan(n, 19).zone, 'inn');
  assert.equal(plan(n, 22).key, 'sleep', `${n.name}: 밤 잠`);
}
assert.ok(party.every((n) => plan(n, 8.4).key === 'questBoard' && plan(n, 8.6).key !== 'questBoard'), '모임은 8시 반에 끝난다');
assert.equal(plan(water, 22).zone, 'lodge');
assert.equal(plan(blast, 22).zone, 'bed');
assert.equal(plan(tank, 22).zone, 'bed');

// 4) 말 걸기 대사 + 고정 인물 제외 (동료 부르기·가게 이어받기)
G.mins = 10 * 60;
for (const n of party) {
  n.key = 'eve';
  const line = talkLine(n);
  assert.ok(line && !line.includes('[임시]'), `${n.name} 대사가 있다`);
  assert.equal(talkLine(n), line, '같은 시각에 같은 대사(결정적)');
  n.bond = 80;
  assert.deepEqual(mateOptions(n), [], `${n.name}은 동료로 못 부른다`);
}
// 가게 이어받기에서도 빠진다
const emptyShop = houses.find((h) => h.name === '대장간')!;
for (const n of G.npcs) if (n.home === emptyShop) n.home = lordH;
const heir = heirOf(TRADES[0], emptyShop);
assert.ok(!heir || !isPartyMember(heir), '토벌대는 가게를 이어받지 않는다');

// 5) 물·꾀가 숙소에서 품삯을 모아 골목 서쪽 집에 든다
lordH.money = 300;
const lodgerLines = new Set<string | null>(), housedLines = new Set<string | null>();
const hear = (into: Set<string | null>) => { for (let d = 0; d < 40; d++) for (const h of [9, 11, 13, 15]) { G.mins = d * 1440 + h * 60; into.add(partyTalkLine(wit)); } };
hear(lodgerLines);
water.purse = wit.purse = 8;
for (let night = 1; night <= 4; night++) {
  stepLodging();
  assert.equal(water.lodger, true, `${night}일째 밤은 숙소에 머문다`);
}
assert.equal((water.purse ?? 0) + (wit.purse ?? 0), LORD_HOUSE_PRICE);
const lordBefore = lordH.money;
stepLodging(); // 5일째 밤: 24닢으로 골목 서쪽 집 구매
hear(housedLines);
assert.ok([...lodgerLines].some((l) => l?.includes('빈집이 싸다')) && ![...housedLines].some((l) => l?.includes('빈집이 싸다')), '집을 산 뒤에는 빈집 이야기를 하지 않는다');
assert.ok([...housedLines].some((l) => !lodgerLines.has(l)), '집을 산 뒤에만 하는 말이 있다');
assert.equal(water.lodger, false, '돈을 모으면 골목 서쪽 집으로 옮긴다');
assert.equal(wit.lodger, false);
assert.equal(water.home, alleyWest);
assert.equal(wit.home, alleyWest);
assert.equal(lordH.money, lordBefore + LORD_HOUSE_PRICE);

// 6) 옛 저장 불러오기: 네 사람이 없는 판에 한 번만 채워지고, 골목 서쪽 집에 이미 누가 살면 숙소에 남는다
initVillage();
const saveKey = 'midas-deungjan-v16';
saveGame();
assert.ok(store.has(saveKey));
const raw = JSON.parse(store.get(saveKey)!);
delete raw.questParty;
raw.npcs = raw.npcs.filter((n: { partyRole?: string }) => !n.partyRole);
// 골목 서쪽 집에 기존 주민 한 명을 미리 살게 해 둔다 (save.ts는 B 인덱스로 집을 저장한다)
const awIdx = B.indexOf(partyHouse()!);
const otherNpc = raw.npcs.find((n: { job: string }) => n.job === '농부');
otherNpc.home = awIdx;
store.set(saveKey, JSON.stringify(raw));

loadGame();
const loadedParty = G.npcs.filter(isPartyMember);
assert.equal(loadedParty.length, 4, '옛 저장에서 네 사람이 한 번 채워진다');
const lw = loadedParty.find((n) => n.partyRole === 'water')!;
const lk = loadedParty.find((n) => n.partyRole === 'wit')!;
lw.purse = 30;
lk.purse = 30;
assert.equal(buyLordHouse([lw, lk]), false, '골목 서쪽 집에 이미 누가 살면 두 사람은 숙소에 남는다');
assert.equal(lw.lodger, true);
assert.equal(lk.lodger, true);
// 다시 저장·불러오기 해도 중복되지 않는다
saveGame();
loadGame();
assert.equal(G.npcs.filter(isPartyMember).length, 4, '재불러오기 뒤에도 네 사람뿐이다');

// 6-1) 이름을 바꾸기 전 저장: 네 사람은 지금 이름이 되고, 같은 이름의 주민은 성씨가 붙어 갈린다
{
  const st = JSON.parse(store.get(saveKey)!);
  for (const n of st.npcs) if (n.partyRole) n.name = { blast: '루미', tank: '라티나', water: '마린', wit: '카즈' }[n.partyRole as QuestPartyRole];
  const twin = st.npcs.find((n: { partyRole?: string; job: string }) => !n.partyRole && n.job === '농부');
  twin.name = PARTY_NAMES.blast;
  store.set(saveKey, JSON.stringify(st));
  loadGame();
  for (const n of G.npcs.filter(isPartyMember)) assert.equal(n.name, PARTY_NAMES[n.partyRole!]);
  const other = G.npcs.find((n) => n.id === twin.id)!;
  assert.ok(other.name.startsWith(`${PARTY_NAMES.blast} `), '같은 이름의 주민은 성씨로 가른다');
  saveGame();
  loadGame();
  assert.equal(G.npcs.find((n) => n.id === twin.id)!.name, other.name, '다시 불러와도 성씨가 더 붙지 않는다');
}
for (const name of Object.values(PARTY_NAMES)) assert.ok(!MALE_NAMES.includes(name) && !FEMALE_NAMES.includes(name), '마을 사람 이름 목록과 겹치지 않는다');

// 7) 검은 고양이: 폭발을 따라다니고 NPC/적 목록에 들지 않는다
const lb = G.npcs.find((n) => n.partyRole === 'blast')!;
const cat1 = syncBlackCat(1000);
assert.ok(cat1, '검은 고양이가 폭발 곁에 생긴다');
assert.ok(Math.hypot(cat1.x - lb.x, cat1.y - lb.y) <= 1.5);
assert.ok(!G.npcs.some((n) => n.job === '고양이') && !G.foes.some((f) => f.name.includes('고양이')));
assert.ok(innH && lodgeH);

// 8) 숙소에 묵는 동안 저장했다 불러와도 경비대장네 살림과 두 사람의 집이 그대로다
{
  initVillage();
  const two = () => G.npcs.filter((n) => n.partyRole === 'water' || n.partyRole === 'wit');
  assert.ok(two().every((n) => n.home === VISIT), '숙소에 묵는 사람의 집은 정거장 숙소가 아니다');
  assert.ok(two().every((n) => lodgeH!.floors.some(([x, y]) => x === n.x && y === n.y)), '시작할 때 숙소 안에 있다');
  guardH.money = 26;
  const pantry = JSON.stringify(guardH.pantry), label = guardH.householdLabel, folk = family(guardH).length;
  const same = (when: string) => {
    assert.equal(guardH.money, 26, `${when}: 경비 초소 돈`);
    assert.equal(JSON.stringify(guardH.pantry), pantry, `${when}: 경비 초소 곳간`);
    assert.equal(guardH.householdLabel, label);
    assert.equal(family(guardH).length, folk, `${when}: 경비 초소 식구`);
    assert.ok(two().every((n) => n.lodger && n.home === VISIT), `${when}: 두 사람은 숙소 손님`);
  };
  saveGame();
  loadGame();
  same('불러온 뒤');
  // 집을 정거장 숙소로 적어 둔 하루치 저장도 살림을 덮어쓰지 않는다
  const st = JSON.parse(store.get(saveKey)!);
  for (const n of st.npcs) if (n.partyRole === 'water' || n.partyRole === 'wit') n.home = B.indexOf(lodgeH!);
  store.set(saveKey, JSON.stringify(st));
  loadGame();
  same('숙소를 집으로 적은 저장');
}

// 9) 실제로 세계를 돌려, 나서기 전인 8시 10분과 8시 18분에 네 사람이 게시판 앞에 함께 있다
for (const housed of [false, true]) {
  seedEvents(778); // 777은 카스퍼가 밀수로 잡혀가는 아침이다 (라그나가 생기며 난수 차례가 바뀌었다)
  initVillage();
  P.gone = true;
  G.paused = false;
  const four = G.npcs.filter(isPartyMember);
  if (housed) {
    const pair = four.filter((n) => n.lodger);
    for (const n of pair) n.purse = 20;
    assert.ok(buyLordHouse(pair));
  }
  G.mins = dayOf() * 1440 + 5 * 60;
  const spots = questBoardSpots();
  const there = () => four.filter((n) => spots.some(([x, y]) => Math.max(Math.abs(n.x - x), Math.abs(n.y - y)) <= 1));
  while (G.mins % 1440 < 500) {
    stepWorld();
    if (G.mins % 1440 === 490 || G.mins % 1440 === 498) { // 여관 문 앞에서 이야기하는 사람이 있으면 7시보다 늦게 닿는다. 8시 반에 나서기 전에는 모두 모인다
      assert.deepEqual(there().map((n) => n.name), four.map((n) => n.name), `${housed ? '집을 산 뒤' : '숙소에 묵을 때'} ${G.mins % 1440}분: 네 사람이 모두 모인다`);
      assert.equal(new Set(four.map((n) => `${n.x},${n.y}`)).size, 4, '겹쳐 서지 않는다');
    }
  }
  P.gone = false;
}

// 10) 다친 날은 쉬고, 축제 날은 구경 가고, 겪은 일을 말한다
{
  initVillage();
  const four = G.npcs.filter(isPartyMember), w = four.find((n) => n.partyRole === 'water')!, b = four.find((n) => n.partyRole === 'blast')!;
  w.injuredUntil = b.injuredUntil = G.mins + 1440;
  assert.deepEqual([plan(w, 7).key, plan(w, 7).zone], ['injuredRest', 'lodge'], '숙소에 묵는 사람은 숙소에서 쉰다');
  assert.deepEqual([plan(b, 7).key, plan(b, 7).zone], ['injuredRest', 'home']);
  w.key = 'injuredRest';
  assert.ok(talkLine(w) !== partyTalkLine(w), '다친 날에는 다친 이야기를 한다');
  w.injuredUntil = b.injuredUntil = undefined;
  let fest = 0;
  while (!festivalOf(fest)) fest++;
  const went = new Set<string>();
  for (let year = 0; year < 8; year++) {
    G.mins = (fest + year * 120) * 1440 + 13 * 60;
    for (const n of four) if (plan(n, 13).key === 'festival' || plan(n, 13).key === 'festFish') went.add(n.name);
  }
  assert.equal(went.size, 4, '네 사람도 축제를 구경한다');
  recordPlayerBond(w, '도와주었다', undefined, true);
  w.key = 'eve';
  const said = new Set<string | null>();
  for (let h = 8; h < 20; h++) for (let d = 0; d < 10; d++) { G.mins = (200 + d) * 1440 + h * 60; said.add(talkLine(w)); }
  assert.ok([...said].some((l) => l?.includes('도와줘서')), '도움을 받은 일을 말한다');
}

// 11) 숙소에 묵는 토벌대는 새 이주민 자리를 차지하지 않는다
{
  seedEvents(5);
  initVillage();
  for (let k = 0; k < 3; k++) mk('농부', VISIT, 30, { lodger: true, lodgeGroup: 900 + k });
  G.guardLostDay = 99999;
  const before = G.npcs.length;
  for (let d = 0; d < 40 && G.npcs.length === before; d++) newcomers(d);
  assert.ok(G.npcs.length > before, '이주민이 셋이면 토벌대 둘이 있어도 새로 온다');
}

// 12) 삼각관계로도 토벌대에게 새 호감이 생기지 않는다
{
  initVillage();
  ensureLifeRecords();
  const rival = G.npcs.find((n) => n.partyRole === 'wit')!;
  const pool = G.npcs.filter((n) => n.life && !n.partyRole && !n.outsider && !n.home.visitor && !['아이', '학생', '현자'].includes(n.job));
  const lover = pool[0], jealous = pool.find((n) => n.home !== lover.home)!;
  const [x, y] = [150, 120];
  for (const [n, dx] of [[lover, 0], [rival, 1], [jealous, 2]] as const) { n.x = x + dx; n.y = y; n.key = 'noon'; n.path = []; }
  G.mins = 12 * 60;
  jealous.life!.romance = { partnerId: lover.id, partnerName: lover.name, stage: '연인', score: 10 };
  lover.life!.romance = { partnerId: jealous.id, partnerName: jealous.name, stage: '연인', score: 10 };
  ensureNpcRel(lover, rival.id, rival.name)!.score = 90;
  ensureNpcRel(lover, jealous.id, jealous.name)!.score = -20;
  ensureNpcRel(rival, lover.id, lover.name)!.score = 60;
  jealous.tr.자기보호 = 20;
  jealous.tr.야망 = 80;
  jealous.lastConflictDay = undefined;
  while (hash01(jealous.id, rival.id, G.mins + 401) >= 0.2) G.mins++;
  assert.ok(maybeJealousy(lover, rival, dayOf()));
  stepConfront(jealous, () => {});
  assert.equal(jealous.life!.romance.stage, '결별', '다툼과 헤어짐은 그대로 일어난다');
  assert.equal(rival.life!.romance.partnerId, undefined, '토벌대에게는 새 호감이 생기지 않는다');
}

// 13) 토벌: 걸어서 닿는 의뢰만 골라 나가고, 결과와 품삯이 맞는다
const at = (d: number, t: number) => { G.mins = d * 1440 + t; questTripEvents(d, t); };
{
  initVillage();
  G.weather = '맑음';
  lordH.money = 3000;
  if (!forestKingOf()) G.foes.push(makeForestKing());
  const four = G.npcs.filter(isPartyMember), pair = four.filter((n) => n.lodger), seen = new Set<string>(), results = new Set<string>();
  for (const id of ['altar', 'yard', 'ochre', 'crater']) assert.equal(tripRoute(questOf(id)!), null, `${id}: 돌문·다리 너머는 아직 못 간다`);
  const total = () => lordH.money + pair.reduce((a, n) => a + (n.purse ?? 0), 0);
  let days = 0, rims = 0;
  for (let d = 1; d <= 120; d++) {
    // 이 점프 테스트는 시간당 회복·의원 진료를 돌리지 않으므로 날마다 성한 몸으로 둔다 (실제 부상·휴식 주기는 test-quest-battle.ts에서 검증)
    for (const n of four) {
      for (const k of ['머리', '몸통', '왼팔', '오른팔', '왼다리', '오른다리'] as const) n.body[k].hp = n.body[k].max;
      delete n.downSince;
      n.carriedBy = undefined;
      n.rescueId = undefined;
    }
    const before = total();
    at(d, 510);
    const trip = G.partyTrip;
    if (festivalOf(d)) { assert.equal(trip, null, '축제 날은 쉰다'); continue; }
    if (!trip) continue;
    if (trip.rim) {
      assert.equal(d % 7, 6, '크레이터는 7일에 하루');
      assert.ok(trip.id === 'crater' && trip.pay === 0 && !partyOut('crater') && trip.arrive < trip.back - 60);
      assert.ok(trip.spots.every(([x, y]) => pass(x, y) && !postCells(POSTS.find((p) => p.id === 'crater')!).has(I(x, y))), '턱에 설 뿐 구덩이에 들어가지 않는다');
      assert.ok(trip.spots.every(([x]) => Math.abs(x - STONE_GATES.find((g) => g.id === 'crater')!.gate[0]) > 3), '돌문 앞을 막지 않는다');
      const previousTale = G.partyTale;
      at(d, trip.back);
      assert.equal(trip.result, 'rim');
      assert.equal(G.partyTale, previousTale, '크레이터 날은 마지막 싸움 이야기를 덮지 않는다');
      assert.ok(postManned(POSTS.find((p) => p.id === 'crater')!), '보스는 죽지 않는다');
      at(d, 1080);
      assert.equal(total(), before);
      rims++;
      continue;
    }
    days++;
    const q = questOf(trip.id)!, post = POSTS.find((p) => p.id === trip.id);
    seen.add(trip.id);
    assert.ok(todaysPapers().includes(q) && partyOut(q.id) && whyNot(q) === 'out' && !takeQuest(q.id), '들고 나간 종이는 못 맡는다');
    assert.equal(new Set(trip.spots.map(String)).size, 4);
    for (const [x, y] of trip.spots) assert.ok(pass(x, y) && !(post && postCells(post).has(I(x, y))), '구역 밖의 걸을 수 있는 칸에 선다');
    assert.ok(trip.arrive < trip.back - 60 && trip.back < 1080);
    assert.deepEqual(['questOut', 'questFight', 'questBack', 'tavern'], [9, trip.arrive / 60, trip.back / 60, 18].map((h) => plan(four[0], h).key));
    at(d, trip.back);
    results.add(trip.result!);
    assert.ok(trip.fight, '도착 뒤 실제로 돌린 대열 전투 결과가 남는다');
    if (post) assert.equal(postManned(post), trip.result !== 'won', '이긴 자리는 오늘 비어 있다');
    assert.equal(clearedToday(q.id), trip.result === 'won');
    if (trip.result === 'won' && post) assert.ok(post.chance !== undefined || postManned(post, d + 1), '다음 날에는 다시 나온다');
    else if (trip.result !== 'won') assert.notEqual(whyNot(q), 'out', '지고 돌아서면 다시 맡을 수 있다');
    const purse = pair.map((n) => n.purse ?? 0);
    at(d, 1080);
    at(d, 1082);
    assert.deepEqual(pair.map((n) => n.purse ?? 0), purse.map((p) => p + (trip.result === 'won' ? Math.floor(q.pay / 2) : 0)), '품삯은 한 번만, 숙소의 두 사람이 나눠 갖는다');
    assert.equal(total(), before, '돈이 새로 생기거나 사라지지 않는다');
  }
  assert.ok(rims >= 10, `크레이터 ${rims}일`);
  assert.ok(days > 80 && seen.size === 5 && !seen.has('forestKing') && results.has('won') && results.has('lost'), `${days}일, ${[...seen]}`);

  // 쉬는 날
  for (const n of four) {
    for (const k of ['머리', '몸통', '왼팔', '오른팔', '왼다리', '오른다리'] as const) n.body[k].hp = n.body[k].max;
    delete n.downSince;
    n.carriedBy = undefined;
    n.rescueId = undefined;
  }
  G.partyTrip = null;
  let d = 200;
  while (festivalOf(d)) d++;
  for (const w of ['폭풍', '눈']) { G.weather = w; at(d, 510); assert.equal(G.partyTrip, null, `${w}에는 쉰다`); }
  G.weather = '맑음';
  four[0].injuredUntil = (d + 1) * 1440;
  assert.ok(partyRests(d));
  at(d, 510);
  assert.equal(G.partyTrip, null, '누가 다치면 모두 쉰다');
  assert.notEqual(plan(four[1], 10).zone, 'questField');
  four[0].injuredUntil = undefined;

  // 주인공이 맡은 의뢰는 고르지 않고, 주인공이 먼저 비우면 허탕이다
  for (let k = 0; k < 30; k++) {
    d++;
    G.partyTrip = G.questBoard = null;
    G.mins = d * 1440 + 500;
    lordH.money = 1000;
    const first = todaysPapers().find((q) => tripRoute(q))!;
    if (!first || festivalOf(d)) continue;
    assert.ok(takeQuest(first.id));
    at(d, 510);
    assert.notEqual((G.partyTrip as typeof G.partyTrip)?.id, first.id);
  }
  do { d++; G.partyTrip = G.questBoard = null; at(d, 510); } while (!G.partyTrip || G.partyTrip.rim || G.partyTrip.id === 'forestKing');
  const trip = G.partyTrip, held = lordH.money;
  G.swPosts = { near: [], won: { [trip.id]: d } };
  const previousTale = G.partyTale;
  at(d, trip.back);
  assert.equal(trip.result, 'empty');
  assert.ok(!trip.fired, '허탕 친 날에는 쏘지 않는다');
  assert.equal(G.partyTale, previousTale, '허탕은 마지막 싸움 이야기를 덮지 않는다');
  assert.equal(lordH.money, held + questOf(trip.id)!.pay, '못 받은 품삯은 금고로 돌아간다');
  G.swPosts = null;

  // 나가 있는 동안 저장했다 불러와도 이어지고, 옛 저장에는 토벌이 없다
  do { d++; G.partyTrip = null; at(d, 510); } while (!G.partyTrip);
  const kept = JSON.stringify(G.partyTrip);
  saveGame();
  const st = JSON.parse(store.get(saveKey)!);
  loadGame();
  assert.equal(JSON.stringify(G.partyTrip), kept);
  delete st.partyTrip;
  if (st.G) delete st.G.partyTrip;
  store.set(saveKey, JSON.stringify(st));
  loadGame();
  assert.equal(G.partyTrip, null);
}

// 14) 세계를 실제로 돌려, 네 사람이 의뢰 자리에 닿았다가 저녁 7시에는 여관에 모두 있다. 길가의 적과는 서로 못 본 척한다
{
  seedEvents(777);
  initVillage();
  P.gone = true;
  G.paused = false;
  const four = G.npcs.filter(isPartyMember);
  G.mins = 2 * 1440 + 5 * 60;
  // 네 사람 모두 크게 다치지 않는 토벌 날을 골라 하루 동선(아침 출발 → 저녁 7시 여관 → 밤 침대 → 새벽 5시 해제)을 본다
  while (true) {
    while (G.mins % 1440 < 510 || !G.partyTrip) { stepWorld(); assert.ok(G.mins < 30 * 1440, '서른 날 안에 나간다'); }
    const t0 = G.partyTrip;
    if (!t0.rim && runQuestBattle(t0.day, t0.id)?.crewAfter.every((c) => c.ratio >= 0.65)) break;
    G.partyTrip = null;
    G.mins = (t0.day + 1) * 1440 + 5 * 60;
  }
  const trip = G.partyTrip;
  while (G.mins % 1440 < trip.back) {
    G.corpses = []; // 길에서 시신을 보면 신고하러 돌아선다. 여기서는 길 위의 적만 본다
    stepWorld();
    if (G.mins % 1440 === 600) {
      const n = four[0], dog = { kind: 'dog', name: '들개', x: n.x + 1, y: n.y, aggr: true, sleep: 0 } as Foe;
      assert.equal(senseThreatsFor(n, [dog]), undefined, '토벌 길에서는 길가의 적을 피하지 않는다');
      assert.notEqual(sensePeopleFor(dog, [n])?.key, `N:${n.id}`, '적도 네 사람을 노리지 않는다');
    }
  }
  for (const n of four) assert.ok(trip.spots.some(([x, y]) => Math.max(Math.abs(n.x - x), Math.abs(n.y - y)) <= 3), `${n.name}: 돌아서기 전에 자리에 닿아 있다 (${n.x},${n.y})`);
  // 돌아설 때 폭발이 한 방을 쏘고, 그 뒤로는 제 발로 걷지 않는다. 들려서만 자리를 옮긴다
  const [blast, , , wit] = four;
  let was = [blast.x, blast.y], held = blast.carriedBy !== undefined, carried = 0;
  const watch = () => {
    stepWorld();
    const now = blast.carriedBy !== undefined, by = G.npcs.find((n) => n.id === blast.carriedBy);
    if (now) { carried++; assert.ok(by && by.partyRole && by !== blast && by.x === blast.x && by.y === blast.y, '드는 사람과 같은 칸'); }
    else if (!held) assert.deepEqual([blast.x, blast.y], was, '혼자서는 한 칸도 못 간다');
    [was, held] = [[blast.x, blast.y], now];
  };
  watch();
  assert.ok(trip.fired && isSpent(blast));
  while (G.mins % 1440 < 1140) watch();
  assert.ok(carried > 60 && wit.rescueId === undefined && innSeats().some((s) => s.pos[0] === blast.x && s.pos[1] === blast.y), '여관 의자에 앉혀 둔다');
  for (const n of four) assert.ok(n.key === 'tavern' && innH.floors.some(([x, y]) => x === n.x && y === n.y), `${n.name}: 저녁 7시 여관`);
  // 밤에는 제 침대까지 들고 가고, 새벽 5시가 지나면 다시 제 발로 걷는다. 들고 가는 중에 저장해도 이어진다
  while (blast.carriedBy === undefined) watch();
  saveGame();
  const mid = JSON.parse(store.get(saveKey)!), lifted = (mid.npcs ?? mid.G?.npcs)?.find((n: { partyRole?: string }) => n.partyRole === 'blast');
  if (lifted) assert.equal(lifted.carriedBy, blast.carriedBy);
  while (!(blast.key === 'sleep')) { watch(); assert.ok(G.mins < (trip.day + 1) * 1440 + 60, '새벽 1시 전에는 집에 눕는다'); }
  assert.ok(blast.home.beds.some(([x, y]) => x === blast.x && y === blast.y));
  while (G.mins < (trip.day + 1) * 1440 + 298) watch();
  assert.ok(isSpent(blast));
  while (G.mins < (trip.day + 1) * 1440 + 420) stepWorld();
  assert.ok(!isSpent(blast) && blast.key === 'questBoard');
  P.gone = false;
}

// 15) 주인공이 곁에 있을 때 토벌대가 이기면 서 있던 적도 거둔다
{
  initVillage();
  G.weather = '맑음';
  lordH.money = 3000;
  let d = 1;
  for (; d < 400; d++) {
    G.partyTrip = G.swPosts = null;
    G.foes = [];
    at(d, 510);
    const trip = G.partyTrip as typeof G.partyTrip, post = POSTS.find((p) => p.id === trip?.id);
    if (!trip || !post) continue;
    [P.x, P.y] = trip.spots[0];
    southwestPostsTurn();
    assert.ok(G.foes.some((f) => f.post === post.id));
    at(d, trip.back);
    assert.equal(G.foes.some((f) => f.post === post.id), trip.result !== 'won');
    if (trip.result === 'won') break;
  }
  assert.ok(d < 400);
}

// 16) 크레이터 턱에서 쏜 날은 보스가 10% 깎여 있고 이튿날 성하다. 드는 사람은 꾀 → 견습 → 물
{
  initVillage();
  G.weather = '맑음';
  G.foes = [];
  let d = 6;
  while (festivalOf(d)) d += 7;
  at(d, 510);
  const trip = G.partyTrip!, boss = POSTS.find((p) => p.id === 'crater')!, top = boss.foes.findIndex((f) => f.boss), hp = boss.foes[top].hp;
  assert.ok(trip.rim);
  const [blast, tank, water, wit] = G.npcs.filter(isPartyMember);
  [P.x, P.y] = trip.spots[1];
  southwestPostsTurn();
  const foe = G.foes.find((f) => f.post === 'crater' && f.slot === top)!;
  assert.equal(foe.hp, hp);
  for (const [k, n] of [blast, tank, water, wit].entries()) { [n.x, n.y] = trip.spots[k]; n.key = 'questFight'; }
  at(d, trip.back);
  assert.ok(trip.fired && foe.hp === Math.round(hp * 0.9) && foe.max === hp && foe.slowHeal);
  assert.equal(makePostFoe(boss, top).hp, foe.hp);
  assert.ok(G.foes.filter((f) => f.post === 'crater' && f.slot !== top).every((f) => f.hp === f.max && !f.slowHeal), '곁의 사냥개는 맞지 않는다');
  assert.equal(wit.rescueId, blast.id);
  wit.rescueId = undefined;
  wit.jailedUntil = Infinity;
  carryTurn();
  assert.equal(tank.rescueId, blast.id);
  tank.rescueId = undefined;
  tank.jailedUntil = G.mins + 100;
  carryTurn();
  assert.equal(water.rescueId, blast.id);
  tank.jailedUntil = 0;
  G.mins = (d + 1) * 1440 + 600;
  assert.equal(makePostFoe(boss, top).hp, hp);
  assert.ok(!isSpent(blast));
}

// 17) 보통 구역은 이긴 다음 날 다시 나오고, 굳은 몸은 예전 핵처럼 7일에 네 개·두 개쯤만 나온다
{
  initVillage();
  const bodies = () => (G.storeRelics ?? []).filter((r) => r.body && r.state.kind === 'raw' && r.state.owner === PLAYER_ID).length;
  const cores = (id: string, days: number) => {
    const post = POSTS.find((p) => p.id === id)!, before = bodies();
    for (let d = 1; d <= days; d++) { G.mins = d * 1440 + 600; post.foes.forEach((_, k) => postLoot(makePostFoe(post, k))); }
    return (bodies() - before) / days * 7;
  };
  for (const id of ['pitTop', 'pitMiddle', 'pitBottom', 'altar', 'yard']) {
    const post = POSTS.find((p) => p.id === id)!;
    G.mins = 5 * 1440;
    G.swPosts = { near: [], won: { [id]: 5 } };
    assert.ok(!postManned(post, 5) && postManned(post, 6), id);
  }
  const bottom = cores('pitBottom', 700), altar = cores('altar', 700);
  assert.ok(bottom > 3 && bottom < 5.4 && altar > 1.4 && altar < 2.8, `7일에 ${bottom}, ${altar}`);
}

// 18) 주인공이 곁에 있으면 세 사람과 적이 지도에서 싸운다. 보든 안 보든 결과가 같고, 끼어들지 못하며, 물러난 자리는 하루만 지쳐 있다
{
  const day = (watch: boolean, want: 'won' | 'lost') => {
    G.tick = 0; // 한 시간마다 상처가 낫는 때를 두 판이 똑같이 맞는다
    seedEvents(412);
    initVillage();
    P.gone = true;
    G.paused = false;
    lordH.money = 1000;
    const four = G.npcs.filter(isPartyMember);
    // 바라는 결과가 나오는 날로 가서 의뢰 자리에 세운다
    let d = 1;
    for (; d < 60; d++) {
      G.partyTrip = G.swPosts = null;
      G.weather = '맑음';
      G.foes = [];
      at(d, 510);
      const trip = G.partyTrip as typeof G.partyTrip, q = trip && questOf(trip.id);
      if (trip && !trip.rim && q && ['pitTop', 'pitMiddle', 'pitBottom'].includes(trip.id) && (runQuestBattle(d, trip.id)?.won ? 'won' : 'lost') === want) break;
    }
    const trip = G.partyTrip!, post = POSTS.find((p) => p.id === trip.id)!;
    G.mins = d * 1440 + trip.arrive;
    four.forEach((n, k) => { [n.x, n.y] = trip.spots[k]; n.key = 'questFight'; n.path = []; });
    if (watch) { P.gone = false; const free = [...postCells(post)].filter((i) => !post.foes.some((f) => I(...(f.at as [number, number])) === i)).at(-1)!; [P.x, P.y] = [free % W, Math.floor(free / W)]; }
    const bodies = JSON.stringify(four.map((n) => n.body));
    let touched = 0, shared = 0, turns = 0;
    while (!trip.result) {
      G.paused = false;
      if (watch && G.mins % 1440 === trip.back - 4) [P.x, P.y] = trip.spots[0]; // 세 사람이 물러난 뒤에도 구역 안에 있으면 적이 주인공에게 덤빈다
      stepWorld();
      assert.ok(!CB && !duelOpen(), '주인공이 구역 안에 있어도 싸움에 끌려들지 않는다');
      if (!watch || trip.result || G.mins % 1440 >= trip.back - 20) continue;
      const mine = G.foes.filter((f) => f.post === trip.id), front = four.slice(1);
      assert.equal(mine.length, post.foes.length);
      assert.ok(mine.every((f) => postCells(post).has(I(f.x, f.y)) && partyFights(f)), '적은 구역을 나가지 않는다');
      if (++turns <= 15) continue;
      if (front.some((n) => mine.some((f) => cheb(n, f) <= 1))) touched++;
      if (new Set(front.map((n) => I(n.x, n.y))).size < 3) shared++;
      if (turns === 20) { playerAttack(mine[0]); assert.ok(!duelOpen(), '끼어들지 못한다'); }
    }
    if (watch) {
      assert.ok(touched > (turns - 15) * 0.9 && shared < 5, `${trip.id} 맞붙은 턴 ${touched}/${turns}, 겹친 턴 ${shared}`);
      const left = G.foes.filter((f) => f.post === trip.id);
      const fight = trip.fight!;
      const expectedAlive = want === 'won' ? 0 : fight.foeAfter.filter((x) => x.ratio > 0).length;
      assert.equal(left.length, expectedAlive);
      for (const f of left) {
        const res = fight.foeAfter.find((x) => x.slot === f.slot)!;
        const hit = !!fight.blastHit?.includes(f.slot!);
        assert.ok(!partyFights(f), '이제 주인공과 싸울 수 있다');
        if (hit) {
          const wantHp = Math.max(1, Math.min(f.max, Math.round(f.max * res.ratio)));
          assert.equal(f.hp, wantHp, '한 방에 맞은 적은 남은 체력 그대로');
          if (wantHp < f.max) assert.equal(f.slowHeal, true);
        } else {
          assert.equal(f.hp, f.max, '한 방에 맞지 않은 적은 성한 몸');
          assert.equal(f.slowHeal, undefined);
        }
      }
      if (left.length) {
        const first = left[0];
        assert.equal(makePostFoe(post, first.slot!).hp, first.hp);
        P.gone = true;
        G.mins = (d + 1) * 1440 + 510;
        G.weather = '폭풍';
        questTripEvents(d + 1, 510);
        assert.ok(left.every((f) => f.hp === f.max && !f.slowHeal) && makePostFoe(post, 0).hp === post.foes[0].hp, '하루가 지나면 성하다');
      }
    }
    const bodiesAfter = JSON.stringify(four.map((n) => n.body));
    void bodies;
    P.gone = true;
    return [d, trip.id, trip.result, trip.fired, bodiesAfter];
  };
  for (const want of ['won', 'lost'] as const) assert.deepEqual(day(true, want), day(false, want));
}

// 19) 가는 길에는 오늘 의뢰와 어제 일을 말한다
{
  initVillage();
  G.mins = 3 * 1440 + 600;
  const trip = { day: 3, id: 'forestKing', pay: 0, spots: [], arrive: 700, back: 900, was: { id: 'pitTop', result: 'won' as const } };
  G.partyTrip = trip;
  const said = new Set<string>();
  for (let h = 9; h < 18; h++) for (const n of G.npcs.filter(isPartyMember)) { G.mins = 3 * 1440 + h * 60; said.add(partyTalkLine(n)!); }
  assert.ok([...said].some((s) => s.includes('숲의 왕') && s.includes('독사 웅덩이')), '오늘 의뢰와 어제 일');
}

// 19-2) 어떤 형편에서도 빈칸이 남지 않고, 잡화점에 핵이 있어도 그 말만 되풀이하지 않는다. 말을 걸어도 세계는 그대로다
{
  initVillage();
  const four = G.npcs.filter(isPartyMember);
  const trips = [...POSTS.map((p) => p.id), 'forestKing'].flatMap((id) => [undefined, 'won', 'lost', 'empty', 'rim'].flatMap((result) =>
    [undefined, { id: 'pitTop', result: 'won' as const }, { id: 'rocks', result: 'lost' as const }, { id: 'yard', result: 'empty' as const }, { id: 'crater', result: 'rim' as const }]
      .map((was) => ({ day: 3, id, pay: 0, spots: [], arrive: 700, back: 900, was, ...(result && { result, ...(result === 'rim' && { rim: true }) }) }) as unknown as NonNullable<typeof G.partyTrip>)));
  for (const trip of [null, ...trips]) for (const core of [undefined, { held: 1, stocked: 0 }, { held: 0, stocked: 1 }]) for (const n of four) for (let h = 6; h < 22; h++) {
    G.partyTrip = trip;
    G.partyCore = core;
    G.mins = 3 * 1440 + h * 60;
    const line = partyTalkLine(n)!;
    assert.ok(line && !/[{}|]|undefined|\[임시\]|변환/.test(line), line);
  }
  // 이름과 장소 뒤의 조사는 {was|을|를}처럼 적는다. 바로 붙이면 "숲의 왕를"이 된다
  const bare = JSON.stringify(partyLines).match(/\{\w+\}(으로|이라|이다|[은는이가을를과와로라다야])(?![가-힣])/g);
  assert.equal(bare, null, `조사를 맞추지 않은 빈칸: ${bare}`);
  for (const weather of ['맑음', '비', '눈', '폭풍'] as const) {
    G.weather = weather;
    G.partyTrip = null;
    G.partyCore = undefined;
    for (const n of four) for (let d = 0; d < 12; d++) for (const h of [9, 13, 17]) {
      G.mins = d * 1440 + h * 60;
      const line = partyTalkLine(n)!;
      assert.ok(line && !/[{}|]|undefined|\[임시\]|변환/.test(line), `${weather}: ${line}`);
    }
  }
  G.weather = '맑음';
  G.partyTrip = null;
  G.partyCore = { held: 0, stocked: 1 };
  const before = JSON.stringify(G.partyCore);
  for (const n of four) {
    const said: string[] = [];
    for (let d = 0; d < 30; d++) for (const h of [7, 10, 14, 19]) { G.mins = d * 1440 + h * 60; said.push(partyTalkLine(n)!); }
    const core = said.filter((s) => /핵/.test(s)).length;
    assert.ok(core > 0 && core < said.length / 2, `${n.name}: 핵 이야기 ${core}/${said.length}`);
    assert.ok(new Set(said).size >= 15, `${n.name}: 말이 여러 가지다 (${new Set(said).size})`);
  }
  assert.equal(JSON.stringify(G.partyCore), before);
}

// 20) 폭발의 번쩍임은 주인공이 터진 곳 가까이 있을 때만 화면을 덮는다
{
  Object.assign(skyFlash, { x: 100, y: 200 });
  P.gone = false;
  [P.x, P.y] = [110, 210];
  assert.ok(flashNear(), '곁이면 번쩍인다');
  [P.x, P.y] = [137, 126];
  assert.ok(!flashNear(), '마을에서는 번쩍이지 않는다');
  P.gone = true;
  [P.x, P.y] = [100, 200];
  assert.ok(!flashNear(), '관전에서는 화면을 덮지 않는다');
}

// 21) 토벌대가 아무 일 없이 돌아오는 날과 달리, 지고 다친 다음 날은 오늘 판이 없어도 어제 일을 기억한다.
{
  initVillage();
  const day = 22;
  const four = G.npcs.filter(isPartyMember);
  const tank = four.find((n) => n.partyRole === 'tank')!;
  STORY.forestKing = true; // 남겨 둔 숲의 왕 이야기로 본다 (빠진 상태는 test-story-cut)
  const king = forestKingOf() ?? makeForestKing();
  G.foes = [king];
  G.forestKingDeadDay = -99;
  G.weather = '맑음';
  G.mins = day * 1440 + 16 * 60;
  G.partyTrip = { day, id: 'forestKing', pay: 0, spots: [], arrive: 700, back: 16 * 60, fight: {
    seed: 5, light: 100, crew: [{ role: 'tank', from: 1 }], foeFrom: [{ slot: 0, ratio: 1 }],
    won: false, rounds: 3, crewAfter: [{ role: 'tank', ratio: 0 }], firedRound: 2, blastHit: [0],
    foeAfter: [{ slot: 0, ratio: 0.3 }],
  } };
  questTripEvents(day, 16 * 60);
  const tale = { day, id: 'forestKing', won: false, fired: true,
    foes: [{ slot: 0, name: king.name, from: 1, after: 0.3, hit: true, slowHeal: true }] } satisfies PartyTale;
  assert.deepEqual(G.partyTale, tale);
  assert.equal(king.hp, Math.round(king.max * 0.3));
  assert.equal(tank.body.몸통.hp, 0);

  G.mins = (day + 1) * 1440 + 510;
  assert.ok(partyRests(day + 1), '다친 사람이 있어 쉬는 날');
  questTripEvents(day + 1, 510);
  assert.equal(G.partyTrip, null);
  const speaker = four.find((n) => n.partyRole === 'wit')!;
  speaker.key = 'eve';
  speaker.bond = 30;
  const minute = Array.from({ length: 60 }, (_, i) => 540 + i)
    .find((t) => hash01(speaker.id, day + 1, t / 60 + 40) < 0.5)!;
  G.mins = (day + 1) * 1440 + minute;
  const line = partyTalkLine(speaker)!;
  assert.match(line, /어제.*숲의 왕/);
  assert.match(line, /상처/);
  speaker.bond = 29;
  assert.notEqual(partyTalkLine(speaker), line);
  speaker.bond = 30;

  saveGame();
  loadGame();
  const loaded = G.npcs.find((n) => n.id === speaker.id)!;
  assert.equal(partyTalkLine(loaded), line);
  assert.deepEqual(G.partyTale, tale);

  // 관전은 다른 저장을 쓰지만 같은 선택 필드도 저장한다.
  P.spectator = true;
  saveGame();
  G.partyTale = undefined;
  loadGame();
  assert.deepEqual(G.partyTale, tale);
  const watchKey = 'midas-watch-v16';
  const old = JSON.parse(store.get(watchKey)!);
  delete old.partyTale;
  store.set(watchKey, JSON.stringify(old));
  loadGame();
  assert.equal(G.partyTale, undefined, '옛 저장을 읽을 때 직전 판의 기억이 딸려오지 않는다');

  P.spectator = false;
  loadGame();
  const npc = G.npcs.find((n) => n.id === speaker.id)!;
  G.npcs = [npc];
  G.sel = npc;
  P.story = 'free';
  P.gone = false;
  G.paused = false;
  [P.x, P.y] = [npc.x, npc.y];
  seedEvents(412);
  const next = eventRandom();
  seedEvents(412);
  const hp = forestKingOf()!.hp;
  talk();
  assert.ok(frontText().includes(line), frontText());
  assert.equal(eventRandom(), next, '직접 말을 걸어도 세계 난수 미사용');
  assert.deepEqual(G.partyTale, tale);
  assert.equal(forestKingOf()!.hp, hp);
  pickLastChoice();
  G.foes = G.foes.filter((f) => !f.forestKing);
  G.forestKingDeadDay = day + 1;
  assert.notEqual(partyTalkLine(npc), line, '숲의 왕을 잡은 뒤에는 진 싸움을 다시 말하지 않는다');
  STORY.forestKing = false;
}

// 22) 대사 갈래, 하나만 고르는 적, 지난 싸움의 시점과 남은 상처 안내.
{
  initVillage();
  const day = 22;
  const n = G.npcs.find((npc) => npc.partyRole === 'blast')!;
  n.bond = 30;
  G.weather = '맑음';
  const foe = { slot: 0, name: '보초', from: 1, after: 0.3, hit: true, slowHeal: true };
  const tale: PartyTale = { day, id: 'rocks', won: false, fired: true, foes: [foe] };
  G.partyTale = tale;
  const readOn = (d: number, start = 540) => {
    const t = Array.from({ length: 60 }, (_, i) => start + i).find((m) => hash01(n.id, d, m / 60 + 40) < 0.5)!;
    G.mins = d * 1440 + t;
    return partyTalkLine(n)!;
  };
  const expected = (texts: readonly string[], name = '보초', when = '어제') => texts.map((s) => s
    .replaceAll('{when}', when).replaceAll('{place}', '바위 무더기').replaceAll('{blast|의|의}', '메이브의')
    .replaceAll('{foe|은|는}', `${name}는`).replaceAll('{foe|이|가}', `${name}가`));
  const has = (text: string, set: readonly string[], name?: string, when?: string) => {
    assert.ok(expected(set, name, when).some((s) => text.includes(s)), text);
  };
  let said = readOn(day + 1);
  has(said, partyLines.TALE_AFTER.weary.blast);
  has(said, partyLines.TALE_BLAST.hit.blast);
  assert.ok(!partyLines.TALE_HEAL.blast.some((s) => said.includes(s)), '이튿날 구역 상처 설명은 현재 토벌 기록이 빠지면 하지 않는다');
  Object.assign(foe, { after: 0.6, hit: false, slowHeal: false });
  said = readOn(day + 1);
  has(said, partyLines.TALE_AFTER.hurt.blast);
  has(said, partyLines.TALE_BLAST.miss.blast);
  Object.assign(foe, { from: 0.7, after: 0.7 });
  tale.fired = false;
  said = readOn(day + 1);
  has(said, partyLines.TALE_AFTER.steady.blast);
  has(said, partyLines.TALE_BLAST.unfired.blast);
  foe.slowHeal = true;
  has(readOn(day + 1), partyLines.TALE_BLAST.old.blast);
  Object.assign(foe, { hit: true, slowHeal: false });
  tale.fired = true;
  has(readOn(day + 1), partyLines.TALE_BLAST.glance.blast);
  assert.ok(readOn(day + 3).includes(partyLines.TALE_OLD.blast));

  tale.foes = [
    { ...foe, name: '전사', slot: 3, after: 0, slowHeal: true },
    { ...foe, name: '궁수', slot: 1, after: 0.1 },
    { ...foe, name: '사수', slot: 2, after: 0.4, slowHeal: true },
    { ...foe, name: '보초', slot: 0, after: 0.4, slowHeal: true },
    { ...foe, name: '마부', slot: 4, after: 0.5, slowHeal: true },
  ];
  G.partyTrip = { day: day + 1, id: 'forestKing', pay: 0, spots: [], arrive: 700, back: 900 };
  said = readOn(day + 1);
  has(said, partyLines.TALE_AFTER.weary.blast);
  assert.ok(!/전사|궁수|사수|마부|숲의 왕/.test(said), '살아 있던 적 가운데 상처·남은 비율·slot 순서로 지난 싸움의 적 하나만 말한다');
  tale.won = true;
  has(readOn(day + 1), partyLines.TALE_AFTER.won.blast);
  G.swPosts = { near: [], won: { rocks: day + 1 } };
  assert.ok(!expected(partyLines.TALE_AFTER.won.blast).some((s) => readOn(day + 1).includes(s)), '주인공이 처리한 자리는 이야기를 하지 않는다');
}

// 23) 네 사람 모두 보통 말 걸기와 실제 선물 선택지가 된다. 아리아와 카스퍼는 숙소에 있는 판이다.
{
  initVillage();
  P.story = 'free';
  P.gone = false;
  G.paused = false;
  G.mins = 22 * 1440 + 10 * 60;
  const four = G.npcs.filter(isPartyMember);
  for (const n of four) {
    if (n.partyRole === 'water' || n.partyRole === 'wit') {
      assert.equal(n.lodger, true);
      assert.ok(lodgeH!.floors.some(([x, y]) => n.x === x && n.y === y));
    }
    n.key = 'eve';
    n.bond = 0;
    [P.x, P.y] = [n.x, n.y];
    G.sel = n;
    const gift = tasteOf(n).loved;
    addItem(P.inv, gift, 1);
    talk();
    assert.equal(n.bond, 2, `${n.name}: 오늘 첫 대화 +2`);
    assert.ok(pickLastChoice());
    talk();
    assert.equal(n.bond, 2, `${n.name}: 같은 날은 대화로 또 오르지 않음`);
    assert.ok(pickChoice('선물한다'), `${n.name}: 선물 메뉴`);
    assert.ok(pickChoice(itemName(gift)), `${n.name}: 선물을 건넨다`);
    assert.equal(n.bond, 8, `${n.name}: 좋아하는 첫 선물 +6`);
    assert.ok(pickLastChoice());
    assert.ok(!dialogOpen());
  }
}

// 24) 정보 창과 땀은 이 적이 전투에 들어왔을 때만 체력을 드러낸다.
{
  initVillage();
  const f = makeForestKing();
  f.hp = 3;
  G.foes = [f];
  [P.x, P.y] = [f.x - 3, f.y];
  P.story = 'free';
  P.gone = false;
  P.spectator = false;
  Object.assign(globalThis, {
    Image: class {
      complete = true;
      naturalWidth = 100;
      onload?: () => void;
      set src(_url: string) { this.onload?.(); }
    },
    document: { createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData: () => ({ data: [] }), putImageData() {} }) }) },
  });
  await loadUiAssets();
  Object.assign(cam, { camX: f.x - 8, camY: f.y - 8, ox: 0, oy: 0, cell: 8 });
  const barXs: number[] = [];
  const drawBars = () => drawOn({ drawImage: (...args: unknown[]) => barXs.push(args[5] as number) } as unknown as CanvasRenderingContext2D, drawHpBars);
  assert.equal(foeHealthNote(f), '');
  assert.equal(foeBubbleOf(f), null);
  drawBars();
  assert.deepEqual(barXs, [], '필드에서는 다친 적의 체력바를 그리지 않는다');
  P.spectator = true;
  assert.equal(foeHealthNote(f), '');
  assert.equal(foeBubbleOf(f), null);
  drawBars();
  assert.deepEqual(barXs, [], '관전에서도 다친 적의 체력바를 그리지 않는다');
  P.spectator = false;
  startCombat([f], '선제공격', {});
  assert.ok(CB, '대본 지도 전투');
  drawBars();
  assert.ok(barXs.some((x) => x >= 62 && x <= 73), '지도 전투가 열리면 적의 체력바를 그린다');
  assert.equal(foeHealthNote(f), `체력 ${f.hp}/${f.max}`);
  assert.equal(foeHealthNote(makeForestKing()), '');
  const bubble = foeBubbleOf(f);
  assert.equal(bubble?.kind === 'emotion' && bubble.emotion, 'sweat');
  endCombat('escape');
  f.sleep = 0;
  let row: RowDuel | undefined;
  setRowView((view) => { row = view; return { destroy() {} }; });
  // 왕이 이겼던 판의 느리게 낫는 몸으로 이튿날, 정시 회복을 거친 체력 비율 그대로 판에 선다.
  f.slowHeal = true;
  G.mins = 23 * 1440 + 58;
  G.paused = false;
  P.gone = true;
  stepWorld();
  assert.equal(f.hp, 4);
  P.gone = false;
  startDuel(f);
  const body = row!.foes[0].unit;
  assert.equal(body.hp, Math.max(1, Math.round(body.max * f.hp / f.max)));
  assert.equal(foeHealthNote(f), `체력 ${body.hp}/${body.max}`);
  assert.equal(foeHealthNote(makeForestKing()), '', '엉뚱한 적은 대열 전투가 열려 있어도 숨긴다');
}

// 연속으로 말을 걸면 적어도 다섯 번은 다른 말을 한다. 형편과 시각을 바꿔 가며 본다
{
  initVillage();
  const four = G.npcs.filter(isPartyMember);
  P.story = 'free'; P.gone = false; G.foes = []; G.partyTale = undefined; G.weather = '맑음';
  const trip = { day: 0, id: 'forestKing', pay: 0, spots: [], arrive: 700, back: 900, was: { id: 'pitTop', result: 'won' as const } };
  for (let day = 40; day < 46; day++) for (const h of [7, 10, 19]) for (const n of four) {
    G.npcs = [n];
    G.sel = n;
    n.key = 'eve';
    P.heardToday = undefined;
    G.partyTrip = day % 2 ? { ...trip, day } : null;
    [P.x, P.y] = [n.x, n.y];
    const said: string[] = [];
    for (let k = 0; k < 8; k++) {
      G.mins = day * 1440 + h * 60;
      G.paused = false;
      talk();
      said.push(P.heardToday!.lines[n.id][k]);
      assert.ok(frontText().includes(said[k]), frontText());
      pickLastChoice();
    }
    assert.equal(new Set(said).size, 8, `${n.name} ${day}일 ${h}시: ${said.join(' / ')}`);
    const sentences = said.flatMap((s) => s.split(/(?<=[.!?…]) /));
    assert.equal(new Set(sentences).size, sentences.length, '이어 붙인 말의 반쪽도 되풀이하지 않는다');
    assert.ok(said.every((s) => !/[{}|]|undefined|변환/.test(s)));
    if (day === 40 && h === 10) console.log(`${n.name}: ${said.slice(0, 5).join('\n  ')}`);
  }
  // 저장을 거쳐도 오늘 들은 말을 기억하고, 날이 바뀌면 새로 센다. 옛 저장에는 없다
  const n = G.npcs[0], heard = [...P.heardToday!.lines[n.id]];
  saveGame();
  loadGame();
  assert.deepEqual(P.heardToday!.lines[n.id], heard);
  P.heardToday = undefined;
  saveGame();
  loadGame();
  assert.equal(P.heardToday, undefined);
}

console.log('test-quest-party: OK');
