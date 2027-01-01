// 학자와 숲의 왕의 핵을 뺀 게임 (rules/storySwitch.ts, 2026-12-31 사용자 결정)
import assert from 'node:assert/strict';
import { applyForestKing } from '../src/game/combat/duel';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { B, I, generalStore, indoor, lodgeH, lordH } from '../src/game/map/map';
import { addItem, addStoryItem, countItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { hiddenLifeTurn, startChapter6 } from '../src/game/prologue/ch6';
import { MIND_POTION, SCHOLAR_HOUSE, heistObjective, scholarOf, scholarTurn } from '../src/game/prologue/scholar';
import { STORY } from '../src/game/rules/storySwitch';
import { loadGame, saveGame } from '../src/game/save';
import { dialogKey, dialogOpen } from '../src/game/ui/choice';
import { logLines } from '../src/game/ui/log';
import { objectiveJournal } from '../src/game/ui/objective';
import { closeStore, openStore, storeSnapshot } from '../src/game/ui/storePanel';
import { FOREST_KING_CORE, ensureForestKing, forestKingOf, makeForestKing } from '../src/game/units/forestKing';
import { family } from '../src/game/units/people';
import { buildQuestFoes, readyPartyMembers, simulateQuestBattle } from '../src/game/village/questBattle';
import { todaysPapers } from '../src/game/village/questBoard';
import { questTripEvents } from '../src/game/village/questTrip';

const storage = new Map<string, string>();
Object.assign(globalThis, { localStorage: { setItem: (k: string, v: string) => storage.set(k, v), getItem: (k: string) => storage.get(k) ?? null, removeItem: (k: string) => storage.delete(k) } });
const drain = () => { for (let i = 0; i < 60 && dialogOpen(); i++) dialogKey('Enter'); };

assert.deepEqual(STORY, { scholarMeet: true, scholar: false, forestKing: false }, '학자와의 만남만 켜고 나간다');
STORY.scholarMeet = false; // 만남은 test-scholar-meet가 본다. 여기서는 옛 대본까지 모두 뺀 판을 본다
seedEvents(412);
initVillage();
startChapter6();
drain();
P.tutorial = 'done';
P.arm!.bites = 3;

// 하룻밤이 지난 낮에 성 밖을 걸어도 학자가 오지 않고, 목표에도 학자와 핵이 없다
G.mins += 2 * 1440;
const day = Math.floor(G.mins / 1440);
G.mins = day * 1440 + 10 * 60;
[P.x, P.y] = [137, 190];
assert.ok(!indoor(P.x, P.y));
for (let t = 7 * 60; t < 17 * 60; t += 10) hiddenLifeTurn(day, t);
assert.ok(!scholarOf() && G.scholarStage === 0);
for (const story of ['ch6', 'main'] as const) {
  P.story = story;
  const goal = JSON.stringify(objectiveJournal());
  assert.ok(!/학자|핵|십자회/.test(goal), goal);
  assert.ok(goal.includes('사람으로 되돌리기'), '큰 목표는 남는다');
}
P.story = 'ch6';

// 숲의 왕은 서지 않고 게시판에도 붙지 않는다
ensureForestKing(day);
assert.ok(!forestKingOf());
for (let d = 0; d < 60; d++) assert.ok(!todaysPapers(d).some((q) => q.id === 'forestKing'));
// 옛 저장에 서 있던 왕은 치우고, 맡은 의뢰는 없던 일이 되며, 그리로 나선 토벌대는 품삯을 돌려주고 빈손으로 온다
{
  G.foes.push(makeForestKing());
  const coins = lordH.money;
  G.questBoard = { taken: { id: 'forestKing', pay: 60, until: day + 2 } };
  G.partyTrip = { day, id: 'forestKing', pay: 60, spots: [[44, 211]], arrive: 600, back: 960 };
  saveGame();
  loadGame();
  assert.ok(!forestKingOf() && !G.questBoard);
  assert.equal(lordH.money, coins + 60);
  G.mins = day * 1440 + 960;
  questTripEvents(day, 960);
  assert.equal(G.partyTrip!.result, 'empty');
  assert.equal(lordH.money, coins + 120);
  G.partyTrip = null;
}
STORY.forestKing = true; // 여기부터는 남겨 둔 코드다

// 주인공이 숲의 왕을 이겨도 핵이 나오지 않는다. 왕은 쓰러진 날이 적히고 사라진다
const king = () => { G.foes = G.foes.filter((f) => !f.forestKing); const k = makeForestKing(); G.foes.push(k); return k; };
const said = logLines.length;
applyForestKing('win', king());
assert.equal(countItem(P.inv, FOREST_KING_CORE), 0);
assert.ok(!forestKingOf() && G.forestKingDeadDay === day);
applyForestKing('subdued', king());
assert.ok(logLines.length > said && !logLines.slice(said).some((l) => JSON.stringify(l).includes('핵')));

// 토벌대가 이겨도 핵을 들고 오지 않는다. 품삯은 전처럼 받는다
king();
const crew = readyPartyMembers().map((npc) => ({ role: npc.partyRole!, npc, from: 1 }));
const foes = buildQuestFoes('forestKing')!.foes;
const won = Array.from({ length: 400 }, (_, s) => s + 1).reduce<ReturnType<typeof simulateQuestBattle> | null>((hit, s) => {
  if (hit) return hit;
  const r = simulateQuestBattle(s * 2654435761, crew, foes);
  return r.won ? r : null;
}, null)!;
assert.ok(won, '토벌대가 이기는 판을 찾았다');
G.mins = day * 1440 + 960;
G.partyTrip = { day, id: 'forestKing', pay: 60, spots: [[44, 211]], arrive: 600, back: 960, fight: won };
questTripEvents(day, 960);
assert.equal(G.partyTrip!.result, 'won');
assert.ok(!forestKingOf() && !G.partyCore);
G.partyTrip = null;

STORY.forestKing = false;

// 옛 저장: 학자와 핵·약·재료를 치우고, 오른팔이 자란 것은 남긴다
STORY.scholar = true;
scholarTurn(10 * 60);
const sc = scholarOf()!;
assert.ok(sc && sc.home !== lodgeH && sc.home.householdLabel === SCHOLAR_HOUSE);
const homeName = sc.home.name, people = G.npcs.length;
G.scholarStage = 8;
G.restore = { order: 1, given: [1, 0, 0, 0], since: 0 };
G.partyCore = { held: 1, stocked: 2 };
Object.assign(P.arm!, { potion: true, cookies: 4, stage: 3 });
addStoryItem(P.inv, FOREST_KING_CORE);
addStoryItem(P.inv, MIND_POTION);
addItem(P.inv, 'driedHerbs', 1);
addItem(P.inv, 'basinRadish', 2);
G.placedChests.push({ i: I(P.home.door[0] + 1, P.home.door[1] + 3), money: 0, items: { sharkTooth: 1, basinRadish: 1 } });
saveGame();
STORY.scholar = false;
loadGame();
assert.ok(!scholarOf() && G.npcs.length === people - 1, '학자 한 사람만 사라진다');
assert.deepEqual([G.scholarStage, G.restore, G.partyCore, heistObjective()], [0, null, undefined, null]);
for (const id of [FOREST_KING_CORE, MIND_POTION, 'driedHerbs']) assert.equal(countItem(P.inv, id), 0, id);
assert.deepEqual(G.placedChests.at(-1)!.items, { basinRadish: 1 }, '상자에 넣어 둔 것도 치운다');
assert.equal(countItem(P.inv, 'basinRadish'), 2, '다른 물건은 그대로');
assert.deepEqual([P.arm!.stage, P.arm!.cookies, P.arm!.potion], [3, 4, true]);
const h = B.find((b) => b.name === homeName)!;
assert.ok(h.lordOwned && !family(h).length && h.householdLabel !== SCHOLAR_HOUSE, '살던 집은 영주 소유 빈집이 된다');
openStore(G.npcs.find((n) => n.home === generalStore)!, '');
assert.ok(!storeSnapshot().entries.some((e) => e.key === FOREST_KING_CORE));
closeStore();
console.log('학자와 핵 빼기 통과');
