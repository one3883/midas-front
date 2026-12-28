// 토벌대 실제 대열 전투 테스트 (village/questBattle.ts).
// 승률 숫자를 검사하지 않고 결정성·불변성·slot 짝짓기·숲의 왕 처리·저장 호환만 검증한다.
import assert from 'node:assert/strict';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { lordH } from '../src/game/map/map';
import { POSTS } from '../src/game/map/southwestPosts';
import { addItem, countItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { loadGame, saveGame } from '../src/game/save';
import { logLines } from '../src/game/ui/log';
import { FOREST_KING_CORE, forestKingOf, makeForestKing } from '../src/game/units/forestKing';
import { damageRange, mkUnit } from '../src/game/battle-dd/engine';
import { fullTier } from '../src/game/battle-dd/growth';
import { FOES as ROW_FOES } from '../src/game/battle-dd/monsters';
import { heroOf, levelOf } from '../src/game/combat/rowDuel';
import { buildQuestFoes, partyProfile, QUEST_BATTLE_LIGHT, readyPartyMembers, runQuestBattle, simulateQuestBattle } from '../src/game/village/questBattle';
import { isPartyMember } from '../src/game/village/questParty';
import { questTripEvents, tripRoute } from '../src/game/village/questTrip';

const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
};

// 1) 같은 입력이면 결과가 같다. 주인공의 위치·횃불·시각을 바꿔도 같다
{
  initVillage();
  G.paused = false;
  P.story = 'main';
  G.mins = 10 * 1440 + 10 * 60;
  const base = runQuestBattle(10, 'pitMiddle');
  assert.ok(base, '판 결과가 나온다');
  assert.equal(base.light, QUEST_BATTLE_LIGHT, '밝기는 낮 100으로 고정된다');

  // 주인공 위치, 횃불, 시각, 토벌대 지도 위치를 모두 바꾼다
  P.x = 12;
  P.y = 200;
  addItem(P.inv, 'torch', 3);
  G.mins = 10 * 1440 + 23 * 60 + 30;
  for (const n of G.npcs.filter(isPartyMember)) { n.x = 80; n.y = 120; }
  const changed = runQuestBattle(10, 'pitMiddle');
  assert.deepEqual(changed, base, '주인공 위치·횃불·시각·토벌대 위치가 달라도 결과가 같다');
}

// 2) 판을 돌린 앞뒤로 세계 난수 상태(eventRandom·Math.random), P, 주민의 몸, G.foes가 그대로다
{
  initVillage();
  const pSnap = JSON.stringify({ x: P.x, y: P.y, body: P.body, inv: P.inv, stress: P.stress, money: G.money });
  const bodySnap = JSON.stringify(G.npcs.filter(isPartyMember).map((n) => n.body));
  const foeCount = G.foes.length;
  seedEvents(412);
  const expectedEvent = eventRandom();
  seedEvents(412);
  const origRandom = Math.random;
  let mathCalls = 0;
  Math.random = () => { mathCalls++; return origRandom(); };
  try {
    const res = runQuestBattle(12, 'pitBottom');
    assert.ok(res);
  } finally {
    Math.random = origRandom;
  }
  assert.equal(eventRandom(), expectedEvent, '판을 돌려도 세계 사건 난수 상태가 밀리지 않는다');
  assert.equal(mathCalls, 0, 'Math.random을 부르지 않는다');
  assert.equal(JSON.stringify({ x: P.x, y: P.y, body: P.body, inv: P.inv, stress: P.stress, money: G.money }), pSnap, 'P가 그대로다');
  assert.equal(JSON.stringify(G.npcs.filter(isPartyMember).map((n) => n.body)), bodySnap, '주민의 몸이 그대로다');
  assert.equal(G.foes.length, foeCount, 'G.foes에 적을 새로 넣지 않는다');
}

// 3) 적의 결과가 slot과 바르게 짝지어진다. 이긴 판은 모두 0, 진 판은 하나 이상이 0보다 크다
{
  initVillage();
  const members = readyPartyMembers().map((npc) => ({ role: npc.partyRole!, npc, from: 1 }));
  const built = buildQuestFoes('pitBottom')!;
  const expectedSlots = built.foes.map((f) => f.slot).sort((a, b) => a - b);
  let sawWin = false, sawLose = false;
  for (let s = 1; s <= 120 && (!sawWin || !sawLose); s++) {
    const r = simulateQuestBattle(s * 7919, members, built.foes);
    assert.deepEqual(r.foeAfter.map((f) => f.slot), expectedSlots, 'slot 번호가 모두 짝지어진다');
    if (r.won) {
      sawWin = true;
      assert.ok(r.foeAfter.every((f) => f.ratio === 0), '이긴 판은 적 체력이 모두 0이다');
    } else {
      sawLose = true;
      assert.ok(r.foeAfter.some((f) => f.ratio > 0), '진 판은 적 하나 이상이 0보다 크다');
    }
  }
  assert.ok(sawWin && sawLose, '이긴 판과 진 판을 모두 확인했다');
}

// 4) 숲의 왕을 이긴 판과 진 판이 모두 바르게 처리된다 (핵 안 줌, forestKingFell, 주인공이 안 보면 log 없음)
{
  initVillage();
  P.story = 'main';
  P.x = 156; P.y = 167; // 마을 안 (숲의 왕을 보지 않음)
  const members = readyPartyMembers().map((npc) => ({ role: npc.partyRole!, npc, from: 1 }));
  const built = buildQuestFoes('forestKing')!;
  let winFight = null, loseFight = null;
  for (let s = 1; s <= 400 && (!winFight || !loseFight); s++) {
    const r = simulateQuestBattle(s * 2654435761, members, built.foes);
    if (r.won && !winFight) winFight = r;
    if (!r.won && !loseFight) loseFight = r;
  }
  assert.ok(winFight && loseFight, '숲의 왕 이긴 판·진 판 시드를 찾았다');

  // 이긴 판
  if (!forestKingOf()) G.foes.push(makeForestKing());
  const d = 20;
  const logsBefore = logLines.length;
  const coresBefore = countItem(P.inv, FOREST_KING_CORE);
  G.mins = d * 1440 + 960;
  G.partyTrip = { day: d, id: 'forestKing', pay: 60, spots: [[44, 211]], arrive: 600, back: 960, fight: winFight };
  questTripEvents(d, 960);
  assert.equal(G.partyTrip!.result, 'won');
  assert.equal(forestKingOf(), undefined, '숲의 왕이 지도에서 사라진다');
  assert.equal(G.forestKingDeadDay, d, 'forestKingFell()로 그날이 적힌다');
  assert.equal(countItem(P.inv, FOREST_KING_CORE), coresBefore, '핵은 주인공 가방에 넣지 않는다');
  assert.equal(logLines.length, logsBefore, '주인공이 보지 않았으면 log()하지 않는다');

  // 진 판
  G.foes.push(makeForestKing());
  G.forestKingDeadDay = -99;
  const lordBefore = lordH.money;
  G.partyTrip = { day: d, id: 'forestKing', pay: 60, spots: [[44, 211]], arrive: 600, back: 960, fight: loseFight };
  questTripEvents(d, 960);
  assert.equal(G.partyTrip!.result, 'lost');
  assert.ok(forestKingOf(), '진 판에는 숲의 왕이 그대로 남는다');
  assert.equal(G.forestKingDeadDay, -99, '진 판에는 forestKingDeadDay가 바뀌지 않는다');
  assert.equal(lordH.money, lordBefore + 60, '못 받은 품삯은 금고로 돌아간다');
}

// 5) 도착 뒤 저장했다 불러와도 결과가 같고, fight 없는 옛 저장도 끝난다. 크레이터 날(rim)에는 돌리지 않는다
{
  initVillage();
  G.weather = '맑음';
  const post = POSTS.find((p) => p.id === 'pitTop')!;
  const route = tripRoute({ id: post.id, at: post.foes[0].at as [number, number] })!;
  const d = 15;
  G.mins = d * 1440 + route.steps;
  G.partyTrip = { day: d, id: post.id, pay: 12, spots: route.spots, arrive: 600, back: 960 };
  questTripEvents(d, 600); // 도착 첫 턴에 한 번 돌린다
  const fightAtArrive = G.partyTrip.fight;
  assert.ok(fightAtArrive, '도착 뒤 fight가 채워진다');
  saveGame();
  loadGame();
  assert.deepEqual(G.partyTrip?.fight, fightAtArrive, '저장 후 불러와도 fight가 그대로다');
  questTripEvents(d, 960);
  assert.equal(G.partyTrip!.result, fightAtArrive.won ? 'won' : 'lost');

  // fight 없는 옛 저장도 돌아설 때 돌려서 끝난다
  G.partyTrip = { day: d, id: post.id, pay: 12, spots: route.spots, arrive: 600, back: 960 };
  questTripEvents(d, 960);
  assert.ok(G.partyTrip.fight, '옛 저장(fight 없음)도 돌아설 때 돌린다');
  assert.equal(G.partyTrip.result, G.partyTrip.fight.won ? 'won' : 'lost');

  // 크레이터 날(rim)에는 돌리지 않는다
  G.partyTrip = { day: d, id: 'crater', pay: 0, spots: route.spots, arrive: 600, back: 960, rim: true };
  questTripEvents(d, 600);
  assert.equal(G.partyTrip.fight, undefined, '크레이터 날에는 판을 돌리지 않는다');
  questTripEvents(d, 960);
  assert.equal(G.partyTrip.fight, undefined);
  assert.equal(G.partyTrip.result, 'rim');
}

// 6) 메이브의 한 방은 smith.swing과 같은 피해·명중·치명이고, 체력·속도 등 능력치는 frost 그대로다
{
  initVillage();
  const blastNpc = G.npcs.find((n) => n.partyRole === 'blast')!;
  const lv = levelOf(blastNpc);
  const meve = partyProfile(blastNpc);
  const frost = heroOf('frost', fullTier(lv), meve.name, undefined);
  const smith = heroOf('smith', fullTier(lv), '대장장이', undefined);
  const blast = meve.skills.find((s) => s.id === 'blast')!;
  const swing = smith.skills.find((s) => s.id === 'swing')!;
  const dummyFoe = mkUnit(ROW_FOES.spider_spitter_A, 'foe', 0);

  assert.equal(meve.hp, frost.hp, '메이브 체력은 frost 그대로다');
  assert.equal(meve.spd, frost.spd, '메이브 속도는 frost 그대로다');
  assert.equal(meve.dodge, frost.dodge, '메이브 회피는 frost 그대로다');
  assert.deepEqual(blast.ranks, [1, 2, 3, 4], '모든 칸에 닿는다');
  assert.equal(blast.acc, swing.acc, '명중은 smith.swing과 같다');
  assert.equal(blast.crit, swing.crit, '치명은 smith.swing과 같다');
  assert.deepEqual(
    damageRange(mkUnit(meve, 'hero', 0, meve.skills), dummyFoe, blast),
    damageRange(mkUnit(smith, 'hero', 0, smith.skills), dummyFoe, swing),
    '한 방의 피해 범위가 smith.swing과 같다',
  );
}

console.log('test-quest-battle: OK');
