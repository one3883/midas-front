// 위태로운 집 통합 테스트 (docs/emergent-story.md "위태로운 집").
// 굶거나 추운 집이 스스로 낫기 어렵고, 무너지기까지 며칠이 걸리며, 그 사이 청하고·묻고·도울 수 있는지 확인한다.
// test-gameplay.ts와 따로, 동시에 돈다 (scripts/run-tests.mjs).
import assert from 'node:assert/strict';
import { seedEvents, eventRandom } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { dayOf } from '../src/game/core/time';
import type { Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { B, houses, outsideOf } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { receive } from '../src/game/player/pickup';
import { talk } from '../src/game/player/actions';
import { countItem } from '../src/game/player/inventory';
import { DESPERATE_HUNGER, hardUp, WASTING_COLD } from '../src/game/rules/hardship';
import { loadGame, saveGame } from '../src/game/save';
import { dialogKey, dialogOpen, frontChoiceLabels, frontText, pickChoice, pickLastChoice } from '../src/game/ui/choice';
import { choosePastime } from '../src/game/units/leisure';
import { isDowned } from '../src/game/units/body';
import { family, npcDie } from '../src/game/units/people';
import { closeEnding, die, endingOpen } from '../src/game/ui/endings';
import { closePanel, lifeOpen, openLife } from '../src/game/ui/panels';
import { addLifeMoment, LIFE_LIMIT, lifeLines, stepPlayerLife } from '../src/game/village/playerLife';
import { PLAYER_ID, thoughtsAbout } from '../src/game/units/thoughts';
import { npcBubbleOf, npcMoodOf } from '../src/game/render/sprites';
import { askNews, canAskNews, newsFrom } from '../src/game/village/askNews';
import { addChronicle, findPersonalCause } from '../src/game/village/chronicle';
import { coldNight, desperate, settle, stepDownedDeaths, treatInjury, wearHardHouses } from '../src/game/village/economy';
import { ensureNpcRel, refuseByPlayer } from '../src/game/village/lifeStories';
import { pleaTarget, pleaToPlayer, resolvePlea } from '../src/game/village/plea';
import { stepNpcCare } from '../src/game/village/npcCare';
import { createSecret } from '../src/game/village/secrets';
import { rumor } from '../src/game/village/rumor';

const storage = new Map<string, string>();
const globals = globalThis as Record<string, unknown>;
globals.localStorage = {
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => { storage.set(k, v); },
  removeItem: (k: string) => { storage.delete(k); },
};
class FakeImage { src = ''; complete = true; naturalWidth = 80; }
globals.Image = FakeImage;
globals.HTMLImageElement = FakeImage;

function fresh(day: number, hour: number) {
  seedEvents(412);
  initVillage();
  G.paused = false;
  G.chronicle = [];
  G.secrets = [];
  G.mystery = null;
  G.mysteryEnd = 'silent';
  P.story = 'free';
  P.gone = false;
  P.form = 'human';
  G.mins = day * 1440 + hour * 60;
  for (const h of houses) { h.hunger = 0; h.noStone = false; h.coldNights = 0; delete h.hungerSince; }
  for (const n of G.npcs) { n.thoughts = []; if (n.life?.rels) n.life.rels = {}; n.bond = 0; n.key = 'work'; delete n.pastime; }
}
const closeAll = () => { for (let i = 0; dialogOpen() && i < 40; i++) if (frontChoiceLabels().length) pickLastChoice(); else dialogKey('Escape'); };
const adult = (n: Npc) => !['아이', '학생', '현자', '의원', '영주'].includes(n.job) && !!n.life && !n.outsider;
/** 서로 다른 집의 어른 셋: 어려운 집 사람, 가까운 이웃, 다른 이웃 */
function three(): [Npc, Npc, Npc] {
  const out: Npc[] = [];
  for (const n of G.npcs) if (adult(n) && houses.includes(n.home) && !n.home.visitor && n.home !== P.home && !out.some((o) => o.home === n.home)) out.push(n);
  return [out[0], out[1], out[2]];
}
const befriend = (a: Npc, b: Npc, score: number) => {
  ensureNpcRel(a, b.id, b.name)!.score = score;
  ensureNpcRel(b, a.id, a.name)!.score = score;
};
/** 난수를 쓰지 않았는지: 같은 씨앗에서 다음 난수가 그대로여야 한다 */
function noRandom(fn: () => void) {
  seedEvents(77);
  const expected = eventRandom();
  seedEvents(77);
  fn();
  assert.equal(eventRandom(), expected, '세계 난수를 쓰지 않는다');
}

// 0. 위태로움의 잣대: 굶은 날도 보온석 없는 밤도 이틀부터
{
  assert.equal(hardUp({ hunger: 1, noStone: true, coldNights: 1 }), false);
  assert.equal(hardUp({ hunger: 0, noStone: true, coldNights: 2 }), true);
  assert.equal(hardUp({ hunger: 0, noStone: false, coldNights: 5 }), false);
  assert.equal(hardUp({ hunger: 2, noStone: false }), true);
}

// 1. 부상: 위태로운 집에서 치료비를 못 내면 낫지 않고, 형편이 풀리거나 치료를 받으면 다시 아문다
{
  fresh(10, 21);
  const [n] = three();
  const h = n.home;
  const starve = () => { h.money = 0; h.pantry = {}; h.goods = {}; h.mealCredit = 0; };
  starve();
  h.hunger = 2;
  n.injuredUntil = G.mins + 1440;
  delete n.injuryTreated;
  const until = n.injuredUntil;
  settle();
  assert.equal(n.injuredUntil, until + 1440, '굶는 집의 치료 못 받은 부상은 하루 밀린다');
  G.money = 10;
  assert.equal(treatInjury(n, 'player'), true);
  const treated = n.injuredUntil!;
  G.mins += 1440;
  n.injuredUntil = Math.max(treated, G.mins + 600);
  const held = n.injuredUntil;
  starve();
  settle();
  assert.equal(n.injuredUntil, held, '치료를 받은 부상은 더 밀리지 않는다');
  delete n.injuryTreated;
  h.hunger = 0;
  h.mealCredit = 100;
  settle();
  assert.equal(n.injuredUntil, held, '먹고 사는 집의 부상은 밀리지 않는다');
}

// 2. 냉골: 주사위로 죽지 않는다. 며칠 축나고, 쓰러지고, 사흘 뒤에야 죽는다. 돌이 들어오면 멈춘다
{
  fresh(35, 23);
  const [n] = three();
  const h = n.home;
  const weak = family(h).slice().sort((a, b) => a.age - b.age || a.id - b.id)[0];
  const start = weak.body.몸통.hp;
  addChronicle({ kind: 'noStone', text: 'cold house', houses: [B.indexOf(h)], who: family(h).map((m) => m.id) });
  const coldEntry = G.chronicle.at(-1)!;
  const night = (c: number) => { h.noStone = true; h.coldNights = c; G.mins = (34 + c) * 1440 + 23 * 60; };
  for (let c = 1; c < WASTING_COLD; c++) { night(c); noRandom(() => { coldNight(); wearHardHouses(dayOf()); }); }
  assert.equal(weak.body.몸통.hp, start, '사흘 전에는 몸이 축나지 않는다');
  let fell = 0;
  for (let c = WASTING_COLD; c < 20 && !fell; c++) { night(c); wearHardHouses(dayOf()); if (isDowned(weak.body)) fell = c; }
  assert.ok(fell - WASTING_COLD >= 4, `쓰러지기까지 손쓸 날이 닷새 넘게 있다: ${fell}일째`);
  assert.ok(G.npcs.includes(weak), '쓰러진 밤에 바로 죽지 않는다');
  assert.equal(findPersonalCause(weak.id, B.indexOf(h))?.id, coldEntry.id, '오래된 냉골도 쓰러진 까닭으로 이어진다');
  const d = dayOf();
  stepDownedDeaths(d);
  stepDownedDeaths(d + 2);
  assert.ok(G.npcs.includes(weak), '이틀까지는 업어 갈 수 있다');
  stepDownedDeaths(d + 3);
  assert.ok(!G.npcs.includes(weak));
  // 사망 뒤 사흘은 다른 집도 쓰러지기 직전에서 멈춘다 (이야기꾼의 물러섬)
  G.mins = (d + 3) * 1440 + 23 * 60;
  addChronicle({ kind: 'death', text: 'a death' });
  const next = family(h).filter((m) => !isDowned(m.body)).sort((a, b) => a.age - b.age || a.id - b.id)[0];
  if (next) {
    next.body.몸통.hp = 1;
    h.noStone = true;
    h.coldNights = 9;
    wearHardHouses(dayOf());
    assert.equal(next.body.몸통.hp, 1);
  }
}

// 3. 궁여지책은 굶은 지 나흘째부터: 그 전에는 몸을 팔지도 훔치지도 않는다
{
  fresh(12, 23);
  const [n] = three();
  const moved = () => family(n.home).some((m) => m.theft || m.transforming);
  n.home.money = 0;
  n.home.hunger = DESPERATE_HUNGER - 1;
  for (let i = 0; i < 30; i++) desperate();
  assert.equal(moved(), false);
  n.home.hunger = DESPERATE_HUNGER;
  for (const m of family(n.home)) { m.mat = '밀랍 아닌 것'; }
  for (let i = 0; i < 30 && !moved(); i++) desperate();
  assert.equal(moved(), true);
}

// 4. 청하기: 가까운 사이가 실제로 내주고, 줄 수 있는데 거절하면 서운함이 남고, 형편이 안 되면 남지 않는다
{
  fresh(12, 18);
  const [n, friend, other] = three();
  const d = dayOf();
  n.home.hunger = 2;
  befriend(n, friend, 60);
  Object.assign(friend.tr, { 인정: 80, 의리: 80, 자기보호: 20 });
  friend.home.pantry = { basinRadish: 80 };
  noRandom(() => {
    const target = pleaTarget(n, d);
    assert.equal(target?.person, friend, '가장 가까운 사람을 떠올린다');
  });
  const [crop] = Object.keys(n.home.pantry ?? {}).length ? Object.keys(n.home.pantry!) : ['basinRadish'];
  friend.home.pantry = { [crop]: 80 };
  const before = n.home.pantry?.[crop] ?? 0;
  resolvePlea(n, { house: friend.home, person: friend }, 'food', d);
  if (friend.home.pantry[crop] === 80) assert.fail('곳간에서 한 자루가 나와야 한다');
  assert.equal(n.home.pantry?.[crop], before + 1);
  assert.ok(n.thoughts?.some((t) => t.kind === 'helped' && t.targetId === friend.id));
  const aids = () => G.chronicle.filter((e) => e.kind === 'aid').length;
  assert.equal(aids(), 1);
  resolvePlea(n, { house: friend.home, person: friend }, 'food', d);
  assert.equal(aids(), 1, '같은 두 집의 도움은 닷새 안에 한 줄만 남는다');

  Object.assign(other.tr, { 인정: 5, 의리: 5, 자기보호: 95 });
  other.home.money = 200;
  n.home.money = 0;
  resolvePlea(n, { house: other.home, person: other }, 'stone', d);
  assert.equal(n.home.money, 0);
  assert.ok(thoughtsAbout(n.thoughts!, other.id, d).sum < 0, '줄 수 있는데 거절하면 서운함이 남는다');
  befriend(n, other, 90);
  assert.notEqual(pleaTarget(n, d)?.person, other, '거절한 사람에게는 한동안 다시 가지 않는다');

  n.thoughts = [];
  other.home.money = 0;
  other.home.pantry = {};
  resolvePlea(n, { house: other.home, person: other }, 'stone', d);
  assert.equal(n.thoughts.length, 0, '형편이 안 되는 집은 원망하지 않는다');

  // 일과로 고르면 그 집으로 걸어가고, 한 집에서 하루 한 사람만 나선다
  for (const m of family(n.home)) delete m.pastime;
  Object.assign(n.tr, { 의리: 50, 자기보호: 50, 사교성: 50 }); // 살림을 돌보지 않고 술집에 눌러앉는 성향이 뽑히지 않게
  const plan = choosePastime(n, 18, d, `${d}:eve`, { key: 'eve', label: '', zone: 'market' }, null, false);
  assert.equal(plan.key, 'scrounge');
  assert.ok(plan.to && plan.to !== n.home);
  const kin = family(n.home).find((m) => m !== n && adult(m));
  if (kin) assert.equal(pleaTarget(kin, d), undefined);

  // 비밀을 가진 사람은 청하러 다니지 않는다
  delete n.pastime;
  assert.ok(createSecret({ kind: 'theftRing', house: n.home, culprit: n }));
  assert.equal(pleaTarget(n, d), undefined);
}

// 4-2. 주인공도 청할 상대다. 주인공을 떠올린 날에도 물건은 저절로 옮겨지지 않는다
{
  fresh(12, 18);
  const [n] = three();
  n.home.hunger = 3;
  n.bond = 90;
  const days = Array.from({ length: 20 }, (_, i) => i + 12);
  const toPlayer = days.filter((d) => pleaTarget(n, d)?.house === P.home);
  assert.ok(toPlayer.length > 3 && toPlayer.length < 17, `이웃과 번갈아 떠올린다: ${toPlayer.length}/20`);
  const money = G.money;
  resolvePlea(n, { house: P.home }, 'food', toPlayer[0]);
  assert.equal(G.money, money);
  // 숨어 지내는 6장과 본편은 도망자 신분이 남아도 이웃과 섞여 산다. 쫓기는 밤에만 떠올리지 않는다
  P.fugitive = true;
  for (const story of ['ch6', 'main'] as const) {
    P.story = story;
    assert.deepEqual(days.filter((d) => pleaTarget(n, d)?.house === P.home), toPlayer, `${story}에서도 똑같이 떠올린다`);
  }
  for (const story of ['ch4chase', 'free'] as const) {
    P.story = story;
    assert.ok(days.every((d) => pleaTarget(n, d)?.house !== P.home), `${story} 도주 중에는 떠올리지 않는다`);
  }
  P.fugitive = false;
  P.story = 'free';
  P.gone = true;
  assert.ok(days.every((d) => pleaTarget(n, d)?.house !== P.home));
}

// 5. 물으면 답이 나온다: 제 사정 → 들은 소문 → 별일 없음. 연대기 문장은 옮기지 않는다. 하루 한 번
{
  fresh(12, 12);
  const [n, friend, other] = three();
  const d = dayOf();
  G.rumorFeed = [];
  noRandom(() => { assert.equal(newsFrom(n, d).chronicle, undefined); });
  const news = addChronicle({ kind: 'rampage', text: '마을 일.', who: [other.id], houses: [B.indexOf(other.home)], witnessed: false });
  assert.ok(!newsFrom(n, d).text.includes('마을 일'), '연대기 문장은 말로 옮기지 않는다');
  rumor('장터가 시끄러웠대.', B.indexOf(other.home), news.id);
  const feed = G.rumorFeed.at(-1)!;
  noRandom(() => { assert.equal(newsFrom(n, d).feed, feed); });
  assert.equal(newsFrom(other, d).feed, undefined, '제 일을 남의 소문처럼 하지 않는다');
  feed.heardBy = [friend.id];
  assert.equal(newsFrom(n, d).feed, undefined, '듣지 못한 소문은 모른다');
  feed.heardBy = [n.id];
  feed.actorId = other.id;
  assert.ok(createSecret({ kind: 'theftRing', house: other.home, culprit: other }));
  assert.equal(newsFrom(n, d).feed, undefined, '비밀에 얽힌 사람 일은 꺼내지 않는다');
  G.secrets = [];
  G.mins += 6 * 1440;
  assert.equal(newsFrom(n).feed, undefined, '오래된 남 일은 꺼내지 않는다');
  G.mins -= 6 * 1440;
  assert.equal(askNews(n), '장터가 시끄러웠대.');
  assert.equal(news.playerHeard?.from, n.id, '소문에 이어진 연대기 줄도 들은 일이 된다');
  assert.equal(newsFrom(n, d).feed, undefined, '이미 들은 소문은 되풀이하지 않는다');
  assert.equal(canAskNews(n), false);
  assert.equal(canAskNews(friend), true);
  saveGame();
  loadGame();
  assert.equal(canAskNews(G.npcs.find((m) => m.id === n.id)!), false);
  G.mins += 1440;
  assert.equal(canAskNews(G.npcs.find((m) => m.id === n.id)!), true);
}

// 5-2. 제 집이 어려우면 제 사정을 말하고, 비밀이 있으면 숨긴다. 대화 선택지로도 묻는다
{
  fresh(12, 12);
  const [n] = three();
  n.home.hunger = 2;
  n.home.hungerSince = dayOf();
  const hunger = addChronicle({ kind: 'hunger', text: 'hungry house', who: [n.id], houses: [B.indexOf(n.home)], witnessed: false });
  assert.equal(newsFrom(n).chronicle, hunger);
  n.key = 'work';
  assert.equal(npcMoodOf(n, G.mins)?.kind === 'emotion' && (npcMoodOf(n, G.mins) as { emotion: string }).emotion, 'sad', '굶는 집 사람은 몸짓에 티가 난다');
  assert.equal(npcBubbleOf(n, G.mins), null, '오래 가는 살림 걱정으로 말풍선을 내내 띄우지 않는다');
  assert.ok(createSecret({ kind: 'theftRing', house: n.home, culprit: n }));
  assert.notEqual(newsFrom(n).chronicle, hunger);
  G.secrets = [];

  const [ox, oy] = outsideOf(n.home);
  [n.x, n.y] = [ox, oy];
  [P.x, P.y] = [ox, oy];
  G.npcs = G.npcs.filter((m) => m === n || Math.max(Math.abs(m.x - ox), Math.abs(m.y - oy)) > 4);
  G.sel = n;
  n.home.hunger = 0;
  talk();
  assert.ok(pickChoice('별일 없는지'), frontChoiceLabels().join(' | '));
  assert.ok(frontText().length > 2);
  closeAll();

  // 곁을 지나가면 먼저 사정을 꺼내고, 그 일은 들은 일이 된다
  n.home.hunger = 2;
  n.bond = 40;
  n.met = true;
  delete n.remarkDay;
  delete n.callback;
  G.lastRemarkMins = 0;
  assert.equal(hunger.playerHeard, undefined);
  stepNpcCare();
  assert.equal(hunger.playerHeard?.from, n.id);
  assert.equal(n.remarkDay, dayOf());

  // 숨어 지내는 6장에서도 먼저 꺼낸다. 회상·추격 같은 다른 장에서는 말을 걸지 않는다
  for (const [story, speaks] of [['ch6', true], ['main', true], ['ch4chase', false], ['ch3', false]] as const) {
    P.story = story;
    P.fugitive = true;
    delete n.remarkDay;
    G.lastRemarkMins = 0;
    stepNpcCare();
    assert.equal(n.remarkDay === dayOf(), speaks, story);
  }
  P.fugitive = false;
}
// 6. 찾아온 이웃에게 그 자리에서 답한다
{
  /** 주인공 집에 청하러 온 이웃을 곁에 세운다 */
  const visit = (key: 'scrounge' | 'borrow'): Npc => {
    fresh(key === 'borrow' ? 35 : 12, 18);
    const [n] = three();
    if (key === 'scrounge') n.home.hunger = 3;
    else { n.home.noStone = true; n.home.coldNights = 2; }
    n.bond = 40;
    n.met = true;
    delete n.remarkDay;
    delete n.callback;
    delete n.pleaDay;
    P.inv = [];
    P.giftLog = {};
    P.home.hunger = 0;
    const [x, y] = P.home.floors[0];
    [n.x, n.y] = [x, y];
    [P.x, P.y] = [x, y];
    G.sel = n;
    n.pastime = { slot: `${dayOf()}:eve`, plan: { key, label: '', zone: 'to', to: P.home } };
    G.lastRemarkMins = 0;
    return n;
  };
  const bondTo = (n: Npc) => thoughtsAbout(n.thoughts ?? [], PLAYER_ID, dayOf());

  // 거절: 줄 수 있는데 안 주면 서운함이 남고, 그 사람은 한동안 주인공을 떠올리지 않는다
  let n = visit('scrounge');
  G.money = 50;
  noRandom(() => stepNpcCare());
  assert.deepEqual(frontChoiceLabels(), ['20닢을 쥐여준다', '거절한다']);
  assert.ok(!frontChoiceLabels().includes('내 형편도 어렵다고 말한다'));
  assert.ok(pickChoice('거절한다'));
  closeAll();
  assert.ok(bondTo(n).sum < 0);
  assert.equal(n.bond, 36);
  assert.equal(G.money, 50);
  assert.equal(pleaToPlayer(n, dayOf()), undefined, '하루에 한 번만 답한다');
  stepNpcCare();
  assert.equal(dialogOpen(), false);
  n.bond = 90;
  for (let i = 1; i <= 4; i++) assert.notEqual(pleaTarget(n, dayOf() + i)?.house, P.home);

  // 정말 없으면 형편을 말하고, 서운함이 남지 않는다
  n = visit('scrounge');
  G.money = 0;
  stepNpcCare();
  assert.deepEqual(frontChoiceLabels(), ['내 형편도 어렵다고 말한다']);
  assert.ok(pickChoice('형편도'));
  closeAll();
  assert.equal(bondTo(n).sum, 0);
  assert.equal(n.bond, 40);

  // 먹을 것을 준다: 고르다 그만두면 청으로 돌아오고, 건네면 물건이 옮겨지고 고마움이 남는다
  n = visit('scrounge');
  G.money = 0;
  receive('basinRadish');
  stepNpcCare();
  assert.ok(pickChoice('먹을 것을 건넨다'));
  assert.ok(pickChoice('그만둔다'));
  assert.ok(frontChoiceLabels().includes('거절한다'), '고르기를 그만두면 다시 답을 고른다');
  assert.ok(pickChoice('먹을 것을 건넨다'));
  pickChoice('가진 것');
  closeAll();
  assert.equal(countItem(P.inv, 'basinRadish'), 0);
  assert.equal(n.home.hunger, 2);
  assert.ok(bondTo(n).owe > 0);
  assert.equal(n.pleaDay, dayOf());

  // 보온석 값: 창을 놓쳐도 말을 걸면 같은 답을 고른다
  n = visit('borrow');
  G.money = 30;
  const price = G.stonePrice;
  talk();
  assert.ok(pickChoice('보온석 값 대신 내주기'), frontChoiceLabels().join(' | '));
  closeAll();
  assert.equal(G.money, 30 - price);
  assert.equal(n.home.noStone, false);
  assert.ok(bondTo(n).owe > 0);

  // 그사이 형편이 풀렸거나 다른 방에 있으면 창이 뜨지 않는다
  n = visit('scrounge');
  n.home.hunger = 0;
  assert.equal(pleaToPlayer(n, dayOf()), undefined);
  n.home.hunger = 3;
  [P.x, P.y] = outsideOf(P.home);
  stepNpcCare();
  assert.equal(dialogOpen(), false);
}
// 7. 인생 연대기 (village/playerLife.ts): 주인공의 일을 한 번씩 적고, 실제로 이어진 뒷일만 아는 만큼 붙인다
{
  fresh(12, 11);
  G.playerLife = [];
  P.mat = '돌';
  P.stage = 1;
  P.registered = false;
  const [n, helper] = three();
  const home = B.indexOf(n.home);
  noRandom(() => stepPlayerLife());
  stepPlayerLife();
  assert.equal(lifeLines().filter((l) => l.includes('심판')).length, 1, '같은 일은 한 번만');
  assert.deepEqual(lifeLines().slice(0, 2), ['[미다스 412년 가을]', '3일  머리카락 심판을 받았다. 재질은 돌이었다.']);

  // 돌려보낸 뒤의 일: 그 청을 부른 굶주림에서 나중에 이어진 줄만, 주인공이 알게 된 뒤에만
  n.home.hunger = 3;
  n.home.hungerSince = 12;
  const hunger = addChronicle({ kind: 'hunger', text: '굶었다.', houses: [home], witnessed: false });
  const before = addChronicle({ kind: 'aid', text: '먼저 받은 도움.', who: [helper.id], houses: [home], causeId: hunger.id, witnessed: true });
  refuseByPlayer(n);
  G.mins += 4 * 1440;
  const theft = addChronicle({ kind: 'theft', text: `${n.name} 도둑질.`, who: [n.id], houses: [home], causeId: hunger.id, witnessed: false });
  const turned = () => { const l = lifeLines(); const i = l.findIndex((x) => x.includes('돌려보냈다')); return [l[i], l[i + 1]]; };
  assert.ok(turned()[0].startsWith('13일  도움을 청한 '));
  assert.equal(turned()[1], undefined, '모르는 일은 붙지 않는다');
  theft.playerHeard = { day: dayOf() };
  assert.equal(turned()[1], `  → 4일 뒤, ${n.name} 도둑질.`);
  assert.ok(!lifeLines().some((l) => l.includes(before.text)), '돌려보내기 전의 일은 뒷일이 아니다');

  // 주인공의 도움은 마을 연대기에서 읽고, 되풀이는 모으고, 보답은 아래에 붙는다
  const aid = () => addChronicle({ kind: 'aid', tpl: 'playerFood', roles: { actor: PLAYER_ID, target: helper.id }, vars: { item: '빵' }, text: '도움', who: [helper.id], causeId: null });
  const first = aid();
  G.mins += 1440;
  aid();
  addChronicle({ kind: 'repay', tpl: 'repayGive', roles: { actor: helper.id, target: PLAYER_ID }, vars: { item: '무' }, text: '보답', who: [helper.id], causeId: first.id });
  const lines = lifeLines();
  const at = lines.findIndex((l) => l.includes('(이 계절에 2번)'));
  assert.ok(at > 0 && lines[at + 1].startsWith('  → 이튿날, ') && lines[at + 1].includes('보답으로 무'));
  assert.equal(lines.filter((l) => l.includes('보답으로 무')).length, 1);

  // 잃은 몸 · 가까운 사람의 죽음(모르면 숨김) · 저장
  const arm = P.body.왼팔.hp;
  P.body.왼팔.hp = 0;
  stepPlayerLife();
  assert.ok(lifeLines().some((l) => l.endsWith('왼팔을 잃었다.')));
  helper.bond = 40;
  const seenAt = [P.x, P.y];
  [P.x, P.y] = P.home.floors[0];
  npcDie(helper, '병으로');
  const death = G.chronicle.at(-1)!;
  assert.equal(G.playerLife.at(-1)?.ref, death.id);
  delete death.playerWitnessed;
  delete death.playerHeard;
  assert.ok(!lifeLines().some((l) => l.includes('병으로 죽었다')));
  death.playerHeard = { day: dayOf() };
  assert.ok(lifeLines().some((l) => l.includes(`${helper.name}`) && l.includes('병으로 죽었다')));
  [P.x, P.y] = seenAt;
  const kept = lifeLines();
  saveGame();
  G.playerLife = [];
  loadGame();
  assert.deepEqual(lifeLines(), kept, '저장하고 불러와도 같다');
  // 이 기록이 없던 저장: 옛날에 잃은 팔을 오늘 일로 적지 않는다
  const key = [...storage.keys()].find((k) => k.startsWith('midas-deungjan'))!;
  const old = JSON.parse(storage.get(key)!);
  delete old.playerLife;
  storage.set(key, JSON.stringify(old));
  loadGame();
  stepPlayerLife();
  assert.ok(!lifeLines().some((l) => l.includes('왼팔을 잃었다')));
  assert.ok(lifeLines().some((l) => l.includes('심판')));

  // 넘치면 작은 일부터 덜어 낸다
  for (let i = 0; i < LIFE_LIMIT + 20; i++) addLifeMoment({ kind: 'refuse', text: `작은 일 ${i}` });
  assert.equal(G.playerLife.length, LIFE_LIMIT);
  assert.ok(G.playerLife.some((m) => m.key === 'judge'));

  // 끝: 숨이 멎은 일이 마지막 줄이고, 엔딩에서 연 창은 닫으면 엔딩으로 돌아간다
  P.doll = 0;
  die('시험에서 쓰러졌다.');
  assert.ok(lifeLines().at(-1)!.endsWith('시험에서 쓰러졌다. 숨이 멎었다.'));
  openLife();
  assert.ok(lifeOpen() && endingOpen());
  closePanel();
  assert.ok(!lifeOpen() && endingOpen());
  closeEnding();
  G.dead = false;
  P.body.왼팔.hp = arm;
}

console.log('위태로운 집·인생 연대기 테스트 통과');
