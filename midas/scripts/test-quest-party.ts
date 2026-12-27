// 여관 의뢰 게시판 토벌대 네 사람 1단계 (village/questParty.ts):
// 새 판·옛 저장 호환, 사는 곳·침대·골목 서쪽 집 제외·집 사기, 하루 일과, 대사, 고정 인물 제외, 검은 고양이.
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { hash01, seedEvents } from '../src/game/core/random';
import { dayOf } from '../src/game/core/time';
import { B, guardH, houses, innH, lodgeH, lordH, pass, VISIT, wizardH } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { syncBlackCat } from '../src/game/render/blackCat';
import { LORD_HOUSE_PRICE } from '../src/game/rules/lodging';
import { loadGame, saveGame } from '../src/game/save';
import { talkLine } from '../src/game/units/dialogue';
import { family, mk } from '../src/game/units/people';
import { plan } from '../src/game/units/schedule';
import { mateOptions } from '../src/game/village/classmateCompanion';
import { buyLordHouse, lordHouseForSale, stepLodging } from '../src/game/village/lodging';
import { isPartyMember, PARTY_LODGE_GROUP, PARTY_NAMES, PARTY_ROLES, partyHouse, partyTalkLine, questBoardSpots } from '../src/game/village/questParty';
import { festivalOf } from '../src/game/village/festival';
import { ensureLifeRecords, ensureNpcRel, recordPlayerBond } from '../src/game/village/lifeStories';
import { maybeJealousy, stepConfront } from '../src/game/village/socialDrama';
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
assert.equal(blast.mat, '터지는 빛가루');
assert.equal(tank.mat, '맞을수록 단단해지는 쇠');
assert.equal(water.mat, '낫게 하는 물');
assert.equal(wit.mat, '기력');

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
  assert.ok(line && line.startsWith('[임시]'), `${n.name} 대사가 있다`);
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
const hear = (into: Set<string | null>) => { for (let d = 0; d < 40; d++) { G.mins = d * 1440 + 600; into.add(partyTalkLine(wit)); } };
hear(lodgerLines);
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

// 9) 실제로 세계를 돌려, 아침 7시부터 8시 20분까지 네 사람이 게시판 앞에 함께 있다
for (const housed of [false, true]) {
  seedEvents(777);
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
    if (G.mins % 1440 === 430 || G.mins % 1440 === 498) {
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
  assert.ok(!talkLine(w)?.startsWith('[임시]'), '다친 날에는 다친 이야기를 한다');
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

console.log('test-quest-party: OK');
