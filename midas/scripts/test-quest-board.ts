// 중앙 여관 의뢰 게시판 (village/questBoard.ts): 실제로 나와 있는 적만 붙고, 품삯은 영주 금고에서 떼어 두었다가 준다
import assert from 'node:assert/strict';
import { applyForestKing } from '../src/game/combat/duel';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { B, houses, innH, lordH, pass, smithyH, tailorShopH } from '../src/game/map/map';
import { POSTS } from '../src/game/map/southwestPosts';
import { bfs } from '../src/game/map/path';
import { P } from '../src/game/player/player';
import { ATLAS } from '../src/game/render/manaPlace';
import { QUEST_SIGN, SIGNPOSTS, signAt, signFront, signNear } from '../src/game/rules/wayfinding';
import { STORY } from '../src/game/rules/storySwitch';
import { loadGame, saveGame } from '../src/game/save';
import { objectiveJournal } from '../src/game/ui/objective';
import { FOREST_KING_ANCHOR, forestKingFell, forestKingOf, makeForestKing } from '../src/game/units/forestKing';
import { postManned } from '../src/game/village/southwestPosts';
import { ETERNAL_TERMS, LORD_RESERVE, TERMS, handParcel, parcelFor, questMidnight, turnInGoods, clearedToday, collectPay, dropQuest, questObjective, questOf, questWon, takeQuest, todaysPapers, whyNot } from '../src/game/village/questBoard';
import { FOOD_PAY, acceptedItems, pinErrands } from '../src/game/village/questErrands';
import { ETERNAL_POSTS } from '../src/game/map/eternalPosts';
import { postFought } from '../src/game/village/southwestPosts';
import { tripRoute } from '../src/game/village/questTrip';
import { addItem, countItem } from '../src/game/player/inventory';
import { family } from '../src/game/units/people';
import { dailyMealsOf, pantryMealsOf } from '../src/game/village/farmEconomy';
import { stepWorld } from '../src/game/world';

const DAY = 1440;
const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
initVillage();
G.paused = false;
P.story = 'main';
const KING = 'forestKing', today = () => Math.floor(G.mins / DAY), day = (n: number) => { G.mins = n * DAY + 12 * 60; };
const kingHere = () => { if (!forestKingOf()) G.foes.push(makeForestKing()); };
/** 그 의뢰가 붙은 날까지 넘긴다 */
const until = (id: string) => { for (let k = 0; k < 200 && !todaysPapers().some((q) => q.id === id); k++) G.mins += DAY; assert.ok(todaysPapers().some((q) => q.id === id), `${id} 의뢰가 붙는 날이 있다`); };

// 붙는 것: 정말 나와 있는 적만, 보통 셋과 센 것 둘까지. 같은 날에는 늘 같고 200일이면 모두 한 번은 붙는다
{
  assert.deepEqual(Object.keys(TERMS).sort(), [...POSTS.map((p) => p.id), KING].sort(), '자리마다 품삯이 있다');
  assert.ok(!forestKingOf(), '숲의 왕은 2026-12-31부터 나오지 않는다');
  const seen = new Set<string>();
  let deepDays = 0;
  for (let d = 1; d <= 200; d++) {
    day(d);
    const papers = todaysPapers();
    const deep = papers.filter((q) => q.id in ETERNAL_TERMS), outside = papers.filter((q) => !(q.id in ETERNAL_TERMS));
    assert.ok(outside.filter((q) => q.skulls < 4).length <= 3 && outside.filter((q) => q.skulls >= 4).length <= 2 && outside.length >= 3);
    assert.ok(deep.length <= 1 && deep.every((q) => q.id === 'eternalUpper'), '던전은 위층 보스부터 한 장만');
    if (deep.length) deepDays++;
    for (const q of outside) { seen.add(q.id); assert.ok(postManned(POSTS.find((p) => p.id === q.id)!), `${q.name} 정말 있다`); }
    G.mins += 6 * 60;
    assert.deepEqual(todaysPapers(), papers, '하루 안에는 바뀌지 않는다');
  }
  assert.equal(seen.size, 9);
  assert.ok(deepDays > 50 && deepDays < 110, `던전 의뢰는 붙는 날과 안 붙는 날이 있다 (${deepDays})`);
  STORY.forestKing = true; // 여기부터 이 파일 끝까지는 남겨 둔 숲의 왕 의뢰도 함께 본다 (빠진 상태는 test-story-cut)
  for (let d = 1; d <= 60; d++) { day(d); assert.ok(!todaysPapers().some((q) => q.id === KING), '숲의 왕이 없으면 붙지 않는다'); }
  kingHere();
  assert.ok(questOf(KING)!.desc.length > 5 && questOf(KING)!.at === FOREST_KING_ANCHOR);
}

// 맡기: 금고에서 품삯을 떼어 두고, 한 장만 맡고, 놓으면 돌아간다
{
  day(40);
  lordH.money = 1000;
  const q = todaysPapers()[0], other = todaysPapers()[1], cash = G.money;
  assert.equal(takeQuest(POSTS.map((p) => p.id).find((id) => !todaysPapers().some((x) => x.id === id))!), false, '안 붙은 의뢰는 못 맡는다');
  assert.ok(takeQuest(q.id));
  assert.deepEqual([lordH.money, G.money], [1000 - q.pay, cash]);
  assert.equal(whyNot(other), 'taken');
  assert.equal(takeQuest(other.id), false);
  assert.equal(collectPay(), 0, '이기기 전에는 품삯이 없다');
  assert.ok(objectiveJournal().side.some((g) => g.id === 'quest' && g.title.includes(q.name)), '목표에 뜬다');
  assert.ok(dropQuest());
  assert.deepEqual([lordH.money, G.questBoard, questObjective()], [1000, null, null]);
  lordH.money = q.pay + LORD_RESERVE - 1;
  assert.equal(whyNot(q), 'poor');
  assert.equal(takeQuest(q.id), false, '금고가 비면 못 맡는다');
  assert.equal(lordH.money, q.pay + LORD_RESERVE - 1);
}

// 이기면 품삯. 다른 자리를 이긴 것은 치지 않고, 한 번만 받는다
{
  lordH.money = 1000;
  const q = todaysPapers().find((x) => x.id !== KING)!, cash = G.money;
  takeQuest(q.id);
  questWon('다른 자리');
  assert.ok(!G.questBoard!.taken!.won);
  G.swPosts = { near: [], won: { [q.id]: today() } } as unknown as typeof G.swPosts;
  questWon(q.id);
  assert.ok(G.questBoard!.taken!.won && clearedToday(q.id) && todaysPapers()[0].id === q.id);
  assert.equal(dropQuest(), false, '이긴 의뢰는 놓지 않는다');
  G.mins += 10 * DAY;
  assert.equal(todaysPapers()[0].id, q.id, '며칠 뒤에도 품삯을 받을 종이는 남아 있다');
  assert.deepEqual([collectPay(), collectPay()], [q.pay, 0]);
  assert.deepEqual([G.money, lordH.money], [cash + q.pay, 1000 - q.pay], '돈이 새로 생기지 않는다');
  G.swPosts = null;
}

// 숲의 왕: 주인공이 이겨야 친다. 남이 잡으면 끝난 일이 될 뿐이다
{
  lordH.money = 1000;
  kingHere();
  until(KING);
  assert.ok(takeQuest(KING));
  applyForestKing('win', forestKingOf()!);
  assert.ok(G.questBoard!.taken!.won, '이기면 품삯을 받는다');
  collectPay();
  kingHere();
  until(KING);
  assert.ok(takeQuest(KING));
  G.foes = G.foes.filter((f) => !f.forestKing);
  forestKingFell();
  assert.ok(!G.questBoard!.taken!.won);
  dropQuest();
  assert.equal(whyNot(questOf(KING)!), 'cleared');
}

// 기한: 자정을 넘기면 없던 일이 되고 품삯은 금고로 돌아간다. 이긴 의뢰는 남는다. 도적은 그날 안이다
{
  const midnight = () => { G.mins = (today() + 1) * DAY - 2; const d = today(); for (let k = 0; k < 5 && today() === d; k++) stepWorld(); assert.equal(today(), d + 1); };
  day(41);
  until('shortcut');
  lordH.money = 1000;
  assert.ok(takeQuest('shortcut'));
  assert.equal(G.questBoard!.taken!.until, today(), '도적 의뢰는 오늘까지');
  G.questBoard!.taken!.won = true;
  midnight();
  assert.ok(G.questBoard?.taken?.won, '이긴 의뢰는 기한이 없다');
  G.questBoard!.taken!.won = undefined;
  G.questBoard!.taken!.until = today() + 1;
  midnight();
  assert.ok(G.questBoard, '기한 날까지는 남는다');
  midnight();
  assert.equal(G.questBoard, null, '기한이 지나면 사라진다');
}

// 배달: 굶는 집과 먹을 것이 쌓인 집이 정말 있을 때만 붙고, 물건과 돈은 새로 생기지 않는다
{
  initVillage();
  day(20);
  const folk = houses.filter((h) => h !== P.home && h !== lordH && !h.visitor && family(h).some((n) => n.job !== '아이' && !n.outsider));
  const fill = (h: (typeof houses)[number], full: boolean) => { h.pantry = {}; h.goods = full ? { bread: 4 * dailyMealsOf(h) } : {}; h.mealCredit = 0; h.money = full ? 50 : 0; };
  for (const h of houses) fill(h, true);
  pinErrands();
  assert.equal(G.questErrands!.food, undefined, '굶는 집이 없으면 붙지 않는다');
  const [poor, rich] = folk;
  fill(poor, false);
  rich.goods = { egg: 90 };
  lordH.money = 1000;
  pinErrands();
  const e = G.questErrands!.food!, q = todaysPapers().find((x) => x.food)!;
  assert.deepEqual([B[e.to], B[e.from], e.item, q.skulls], [poor, rich, 'egg', 0]);
  const cash = G.money, had = rich.money;
  assert.ok(takeQuest(q.id));
  assert.deepEqual([rich.goods!.egg, lordH.money], [90 - e.n, 1000 - e.cost - FOOD_PAY]);
  assert.ok(questObjective()!.next.includes(poor.name));
  assert.ok(dropQuest());
  assert.deepEqual([rich.goods!.egg, lordH.money], [90, 1000], '놓으면 꾸러미와 돈이 돌아간다');
  assert.ok(takeQuest(q.id));
  saveGame();
  loadGame();
  const got = family(B[e.to]).find((n) => n.job !== '아이')!, other = family(B[e.from]).find((n) => n.job !== '아이')!;
  got.key = 'home';
  assert.ok(parcelFor(got) && !parcelFor(other) && !handParcel(other), '그 집 사람에게만 건넨다');
  assert.equal(collectPay(), 0);
  assert.ok(handParcel(got) && !handParcel(got), '한 번만 건넨다');
  assert.ok(B[e.to].goods!.egg === e.n && pantryMealsOf(B[e.to]) >= dailyMealsOf(B[e.to]), '그 집에 끼니가 생긴다');
  assert.equal(B[e.from].money, had + e.cost, '내놓은 집이 값을 받는다');
  assert.equal(collectPay(), FOOD_PAY);
  assert.deepEqual([G.money, lordH.money], [cash + FOOD_PAY, 1000 - e.cost - FOOD_PAY]);
  assert.ok(!todaysPapers().some((x) => x.food), '나른 종이는 없어진다');
  // 기한이 지나면 꾸러미는 내놓은 집으로 돌아간다
  fill(B[e.to], false);
  pinErrands();
  const again = G.questErrands!.food!, eggs = B[again.from].goods![again.item];
  assert.ok(takeQuest(again.id));
  G.mins += DAY; questMidnight();
  assert.ok(G.questBoard, '이튿날까지는 남는다');
  G.mins += DAY; questMidnight();
  assert.equal(G.questBoard, null);
  assert.deepEqual([B[again.from].goods![again.item], lordH.money], [eggs, 1000 - e.cost - FOOD_PAY]);
}

// 재료: 정말 모자란 것만 붙고, 맡지 않고 게시판에서 바로 넘긴다. 다른 의뢰를 맡고 있어도 된다
{
  initVillage(); // 앞에서 비운 곳간을 되돌린다
  day(50);
  lordH.money = 1000;
  G.questErrands = null;
  G.shortage = { meat: 0, hide: 2, wool: 0, wheat: 0 };
  pinErrands();
  const e = G.questErrands!.goods!, q = todaysPapers().find((x) => x.goods)!;
  assert.deepEqual([e.what, B[e.to]], ['hide', tailorShopH]);
  const fight = todaysPapers().find((x) => x.skulls > 0 && !whyNot(x))!;
  assert.ok(takeQuest(fight.id));
  const held = lordH.money, cash = G.money, stock = tailorShopH.goods?.hide ?? 0;
  assert.equal(takeQuest(q.id), false, '재료는 맡지 않는다');
  assert.deepEqual([whyNot(q), turnInGoods(q.id)], ['short', 0]);
  addItem(P.inv, 'hide', e.n + 1);
  assert.equal(whyNot(q), null);
  assert.equal(turnInGoods(q.id), q.pay);
  assert.deepEqual([countItem(P.inv, 'hide'), tailorShopH.goods!.hide, G.money, lordH.money], [1, stock + e.n, cash + q.pay, held - q.pay]);
  addItem(P.inv, 'hide', e.n);
  assert.equal(turnInGoods(q.id), 0, '하루에 한 번뿐이다');
  assert.ok(clearedToday(q.id) && G.questBoard!.taken!.id === fight.id);
  dropQuest();
  // 장인의 재료는 묶음으로 받고, 싼 것부터 낸다
  G.questErrands = null;
  G.shortage = { meat: 0, hide: 0, wool: 0, wheat: 0 };
  smithyH.goods = { oreCoal: 300 };
  pinErrands();
  const ore = G.questErrands!.goods!;
  assert.equal(ore.what, 'tool');
  assert.ok(!acceptedItems(ore).some((id) => id.startsWith('ingot')));
  addItem(P.inv, 'oreIron', ore.n);
  addItem(P.inv, 'oreTin', 3);
  assert.ok(turnInGoods(ore.id) > 0);
  assert.deepEqual([smithyH.goods!.oreTin, smithyH.goods!.oreIron, countItem(P.inv, 'oreIron')], [3, ore.n - 3, 3]);
  // 아직 모자라면 같은 종이가 며칠 남는다
  G.questErrands = null;
  smithyH.goods = { oreCoal: 300 };
  pinErrands();
  const kept = G.questErrands!.goods!.id;
  G.mins += DAY; questMidnight();
  assert.equal(G.questErrands!.goods!.id, kept);
}

// 이터널 던전: 위층부터 하나씩, 최종보스는 깨어난 뒤에만. 싸워 이기면 품삯을 받고, 토벌대는 걸어서 못 간다
{
  G.questErrands = null;
  G.eternal = null;
  for (const p of ETERNAL_POSTS) {
    lordH.money = 1000;
    if (p.boss === 'final') {
      for (let k = 0; k < 20; k++) { assert.ok(!todaysPapers().some((x) => x.id === p.id), '받침대를 누르기 전에는 붙지 않는다'); G.mins += 60; }
      G.eternal!.pressed = { ...G.eternal!.won };
    }
    const season = Math.floor(today() / 30);
    until(p.id);
    if (Math.floor(today() / 30) !== season) for (const o of ETERNAL_POSTS) if (o !== p && G.eternal?.won[o.boss] !== undefined) G.eternal.won[o.boss] = G.eternal.pressed[o.boss] = Math.floor(today() / 30);
    assert.ok(takeQuest(p.id), p.id);
    assert.ok(questObjective()!.next.includes('석탑 터'));
    postFought([{ post: p.id } as (typeof G.foes)[number]], true, []);
    questWon(p.id);
    assert.equal(collectPay(), ETERNAL_TERMS[p.id][2]);
    assert.ok(!todaysPapers().some((x) => x.id === p.id), '이번 계절에는 끝난 일이다');
    assert.equal(tripRoute(questOf(p.id)!), null);
  }
}

// 저장: 맡은 의뢰가 남고, 옛 저장도 불러온다
{
  lordH.money = 1000;
  takeQuest(todaysPapers()[0].id);
  const kept = JSON.stringify(G.questBoard);
  saveGame();
  G.questBoard = null;
  loadGame();
  assert.equal(JSON.stringify(G.questBoard), kept);
  const key = [...store.keys()].find((k) => store.get(k)!.includes('"questBoard"'))!;
  store.set(key, store.get(key)!.replace(/"questBoard":\{"taken":\{[^}]*\}\},?/, ''));
  assert.ok(!store.get(key)!.includes('"questBoard"'));
  loadGame();
  assert.equal(G.questBoard, null, '옛 저장도 불러온다');
}

// 여관 벽: 문에서 걸어가 읽을 수 있고, 다른 팻말과 섞이지 않는다
{
  const [ex, ey] = innH.warp!.exit, front = signFront(QUEST_SIGN)!;
  assert.ok(SIGNPOSTS.includes(QUEST_SIGN) && pass(...front) && signNear({ x: front[0], y: front[1] }) === QUEST_SIGN);
  assert.ok(Math.abs(front[0] - ex) <= 2, '문 맞은편이다');
  assert.ok(bfs(ex, ey - 1, front[0], front[1]), '문에서 게시판까지 걸어간다');
  for (let x = 0; x < 3; x++) { assert.ok(!pass(QUEST_SIGN.x + x, QUEST_SIGN.y)); assert.equal(signAt(QUEST_SIGN.x + x, QUEST_SIGN.y), QUEST_SIGN); }
  assert.deepEqual(ATLAS['board|notice'].slice(2), [3, 4], '게시판이 빌려 쓰는 안내판 그림');
}
console.log('의뢰 게시판 통과');
process.exit(0);
