// 떠돌이 학자의 첫 만남 (STORY.scholarMeet, 2027-01-01, docs/story-step1-plan.md 4번): 나타남·캐묻기·일과·저장, 그리고 옛 대본이 열리지 않는지 본다
import assert from 'node:assert/strict';
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { W, epass, indoor, inWalls, lodgeH, lordH } from '../src/game/map/map';
import { cheb, roadPath } from '../src/game/map/path';
import { POSTS } from '../src/game/map/southwestPosts';
import { addStoryItem, countItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { hiddenLifeTurn, startChapter6 } from '../src/game/prologue/ch6';
import { restoreOpen } from '../src/game/prologue/restore';
import { MIND_POTION, SCHOLAR_HOUSE, heistObjective, scholarOf, scholarTalk } from '../src/game/prologue/scholar';
import { LORD_HOUSE_PRICE } from '../src/game/rules/lodging';
import { loadGame, saveGame } from '../src/game/save';
import { dialogKey, dialogOpen, frontChoiceLabels, frontText } from '../src/game/ui/choice';
import { objectiveJournal } from '../src/game/ui/objective';
import { isCrafted } from '../src/game/units/crafted';
import { FOREST_KING_CORE, forestKingOf } from '../src/game/units/forestKing';
import { stepNpc } from '../src/game/units/npcAI';
import { npcDie, oldBody } from '../src/game/units/people';
import { plan, retarget } from '../src/game/units/schedule';
import { recruit } from '../src/game/village/classmateCompanion';
import { canBeConfidant } from '../src/game/village/confidants';
import { canVenture } from '../src/game/village/venture';

/** 창을 끝까지 넘기며 나온 글을 모은다. 고르는 창에서는 pick번을 누른다 */
function read(pick = '1'): string {
  const seen: string[] = [];
  for (let i = 0; i < 60 && dialogOpen(); i++) {
    const opts = frontChoiceLabels();
    seen.push(frontText(), ...opts);
    dialogKey(opts.length ? pick : 'Enter');
  }
  assert.ok(!dialogOpen());
  return seen.join('\n');
}
const goal = () => objectiveJournal().main.next;
/** 새 판을 열고 하룻밤 지난 날 아침 10시에 성 밖에 선다 */
function fresh() {
  seedEvents(412);
  initVillage();
  G.scholarStage = 0;
  startChapter6();
  read();
  P.tutorial = 'on';
  P.arm!.hidingSinceDay = Math.floor(G.mins / 1440);
  G.mins = (Math.floor(G.mins / 1440) + 1) * 1440 + 600;
  [P.x, P.y] = [137, 190];
  assert.ok(!indoor(P.x, P.y) && !inWalls(P.x, P.y));
}
const turn = (m = 600) => hiddenLifeTurn(Math.floor(G.mins / 1440), m);

// 1) 길잡이 동안, 밤, 성 안에서는 오지 않는다. 그 밖에는 낮에 성 밖에서 다가온다
for (const pick of ['1', '2']) {
  fresh();
  turn();
  assert.ok(!scholarOf(), '길잡이 동안은 오지 않는다');
  P.tutorial = 'done';
  turn(20 * 60);
  assert.ok(!scholarOf(), '밤에는 오지 않는다');
  const out = [P.x, P.y];
  [P.x, P.y] = [137, 150];
  assert.ok(inWalls(P.x, P.y));
  turn();
  assert.ok(!scholarOf(), '성 안에서는 오지 않는다');
  [P.x, P.y] = out;
  assert.ok(goal().includes('학자'));
  const purse = lordH.money, before = G.npcs.map((n) => `${n.id}${n.name}${n.mat}${n.home.name}`);
  turn();
  const sc = scholarOf()!;
  assert.ok(sc.plead && G.scholarStage === 1);
  assert.deepEqual(G.npcs.filter((n) => n !== sc).map((n) => `${n.id}${n.name}${n.mat}${n.home.name}`), before, '다른 주민은 그대로다');
  assert.ok(sc.home !== lodgeH && sc.home.householdLabel === SCHOLAR_HOUSE && !sc.home.lordOwned);
  sc.bond = 100;
  assert.equal(recruit(sc), null, '인연 100이어도 학자는 부를 수 없다');
  delete sc.bond;
  assert.equal(lordH.money, purse + LORD_HOUSE_PRICE, '집값은 영주에게 간다');

  // 2) 팔만 캐묻고, 약은 있지만 재료가 모자란다고 한다. 무엇인지는 말하지 않는다
  for (let k = 0; k < 30 && cheb(sc, P) > 1; k++) stepNpc(sc, 10);
  assert.ok(cheb(sc, P) <= 1, '나타난 자리에서 제 발로 걸어온다');
  turn(602);
  const said = read(pick);
  assert.equal(G.scholarStage, 2);
  assert.ok(!sc.plead);
  for (const w of ['무는 건 밤인가', '사람 마음을 키우는 약은 있다', '재료가 하나 모자라']) assert.ok(said.includes(w), w);
  assert.ok(!/숲의 왕|핵|바위산|십자회|현자|기둥|변환/.test(said), said);
  assert.ok(!/학자|재료|핵/.test(goal()), '만난 뒤에는 할 수 없는 일을 목표에 띄우지 않는다');

  // 3) 말을 걸어도 재료와 팔 이야기뿐이고, 옛 물건을 들고 가도 대본이 열리지 않는다
  addStoryItem(P.inv, FOREST_KING_CORE);
  const lines = new Set<string>();
  for (let h = 8; h < 20; h++) {
    G.mins = Math.floor(G.mins / 1440) * 1440 + h * 60;
    assert.ok(scholarTalk());
    lines.add(read());
  }
  assert.equal(lines.size, 3);
  assert.ok(![...lines].some((l) => /숲의 왕|핵|십자회/.test(l)));
  assert.ok(G.scholarStage === 2 && countItem(P.inv, MIND_POTION) === 0 && countItem(P.inv, FOREST_KING_CORE) === 1);
  assert.ok(!forestKingOf() && heistObjective() === null && !restoreOpen());
  sc.key = 'sleep';
  assert.ok(!scholarTalk(), '자는 사람을 깨워 묻지 않는다');
  sc.key = null;
}

// 4) 하루: 낮에는 성문 밖 길가의 약초 자리, 밤에는 제 집. 싸움터와 지키는 적의 구역에는 가지 않는다
const sc = scholarOf()!;
assert.ok(isCrafted(sc) && !canVenture(sc) && !canBeConfidant(sc));
const spots = new Set<string>();
for (let i = 0; i < 40; i++) {
  sc.plan = plan(sc, 11);
  assert.equal(sc.plan.zone, 'roadHerbs');
  [sc.x, sc.y] = [137, 190];
  retarget(sc, false);
  const [x, y] = sc.anchor!;
  assert.ok(sc.path.length > 0);
  spots.add(`${x},${y}`);
  assert.ok(!inWalls(x, y) && roadPath(...sc.home.door, x, y));
  assert.ok(!POSTS.some((p) => sc.path.some((i) => { const a = i % W, b = Math.floor(i / W); return a >= p.rect[0] && a <= p.rect[2] && b >= p.rect[1] && b <= p.rect[3]; })), '길이 적의 구역을 지나지 않는다');
}
assert.ok(spots.size >= 5);
assert.deepEqual([plan(sc, 19).zone, plan(sc, 23).zone], ['home', 'bed']);
npcDie(sc, '들개에게 물려');
assert.ok(G.npcs.includes(sc), '크게 다치기만 한다');

// 벽 너머 좁은 틈이 곁에 있어도 걸어서 닿는 칸에서만 나타난다
for (const [x, y] of [[131, 192], [133, 191], [140, 191], [143, 193], [180, 190]] as const) {
  if (!epass(x, y)) continue;
  G.npcs = G.npcs.filter((n) => !n.scholar);
  G.scholarStage = 0;
  G.mins = Math.floor(G.mins / 1440) * 1440 + 600;
  [P.x, P.y] = [x, y];
  turn();
  const came = scholarOf()!;
  assert.ok(came && roadPath(came.x, came.y, x, y), `${x},${y}`);
}
G.npcs = [...G.npcs.filter((n) => !n.scholar), sc];

// 5) 저장하고 불러와도 그대로 산다. 옛 대본의 진행과 물건은 치우고 '만남'으로 되돌린다
G.scholarStage = 8;
const house = sc.home.name;
assert.ok(oldBody(sc), '옛 세대 노인이다');
sc.age = 47; // 젊은 모습이던 저장
saveGame();
loadGame();
const back = scholarOf()!;
assert.ok(oldBody(back), '젊은 모습이던 저장도 노인으로 맞춘다');
assert.ok(back && back.home.name === house && back.home.householdLabel === SCHOLAR_HOUSE && !back.home.lordOwned);
assert.deepEqual([G.scholarStage, G.scholarId, countItem(P.inv, FOREST_KING_CORE)], [2, back.id, 0]);
// 다가오던 중에 저장해도 이어서 다가온다
G.scholarStage = 1;
back.plead = true;
saveGame();
loadGame();
assert.ok(G.scholarStage === 1 && scholarOf()!.plead);
console.log('떠돌이 학자의 첫 만남 통과');
