// 토벌대 실제 대열 전투 테스트 (village/questBattle.ts).
// 승률 숫자를 검사하지 않고 결정성·불변성·slot 짝짓기·숲의 왕 처리·저장 호환만 검증한다.
import assert from 'node:assert/strict';
import { damageRange, mkUnit } from '../src/game/battle-dd/engine';
import { fullTier } from '../src/game/battle-dd/growth';
import { FOES as ROW_FOES } from '../src/game/battle-dd/monsters';
import { eventRandom, hash01, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { applyRow, bodyRatio, heroOf, levelOf, makeRowDuel } from '../src/game/combat/rowDuel';
import { applyForestKing } from '../src/game/combat/duel';
import { clinicH, generalStore, innH, lordH, workFloors } from '../src/game/map/map';
import { POSTS } from '../src/game/map/southwestPosts';
import { hardUp } from '../src/game/rules/hardship';
import { addItem, countItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { STORY } from '../src/game/rules/storySwitch';
import { loadGame, saveGame } from '../src/game/save';
import { dialogKey, dialogOpen, frontChoiceLabels, frontText } from '../src/game/ui/choice';
import { logLines } from '../src/game/ui/log';
import { closeStore, executeEntryTrade, openStore, openWholesaleStore, storeSnapshot } from '../src/game/ui/storePanel';
import { MIND_POTION, scholarTalk } from '../src/game/prologue/scholar';
import { sellPrice, VILLAGE_CORE_PRICE } from '../src/game/rules/trade';
import { heal, isDowned, needsBedRest } from '../src/game/units/body';
import { ensureForestKing, FOREST_KING_ANCHOR, FOREST_KING_CORE, forestKingOf, makeForestKing } from '../src/game/units/forestKing';
import { stepDownedDeaths } from '../src/game/village/economy';
import { downedTurn, rescuerDeliver, rescuerOf, treatInClinic } from '../src/game/village/downedHelp';
import { buildQuestFoes, partyProfile, questBattleSeed, QUEST_BATTLE_LIGHT, readyPartyMembers, runQuestBattle, simulateQuestBattle } from '../src/game/village/questBattle';
import { carryTurn, isSpent } from '../src/game/village/questCarry';
import { buyPartyCores } from '../src/game/village/questCore';
import { collectPay, ETERNAL_TERMS, questOf, questWon, takeQuest, todaysPapers } from '../src/game/village/questBoard';
import { isPartyMember, TRIP_HOME, TRIP_START } from '../src/game/village/questParty';
import { questTripEvents, tripRoute } from '../src/game/village/questTrip';
import { makePostFoe, postFought, postManned, southwestPostsTurn, watchFoes } from '../src/game/village/southwestPosts';
import { doctorTreatDowned } from '../src/game/village/tradeEconomy';
import { combatClock, stepWorld } from '../src/game/world';

const store = new Map<string, string>();
let deliveryWinFight: import('../src/game/core/types').PartyFight;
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

// 핵은 2026-12-31부터 빼 두었다. 여기부터는 남겨 둔 핵 배달·거래를 켜고 본다 (빠진 상태는 test-story-cut)
STORY.scholar = STORY.forestKing = true;
// 4) 숲의 왕을 이긴 날의 핵은 실제 이동과 거래를 거친다.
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
  deliveryWinFight = winFight;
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
  assert.deepEqual(G.partyCore, { held: 1, stocked: 0 });
  questTripEvents(d, 962);
  assert.equal(G.partyCore?.held, 1);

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
  assert.equal(G.partyCore?.held, 1);

  // 주인공이 먼저 이기면 토벌은 허탕이고 별도 전리품이 생기지 않는다.
  G.partyTrip = { day: d, id: 'forestKing', pay: 0, spots: [[44, 211]], arrive: 600, back: 960, fight: winFight };
  applyForestKing('win', forestKingOf()!);
  questTripEvents(d, 960);
  assert.equal(G.partyTrip.result, 'empty');
  assert.equal(G.partyCore?.held, 1);
  assert.equal(countItem(P.inv, FOREST_KING_CORE), coresBefore + 1);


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

// 7) 돌아선 뒤 저장했다 불러와도 두 번 다치지 않는다. 다친 몸으로 도착하면 fight 입력 비율도 낮고, 주인공은 바뀌지 않는다
{
  initVillage();
  P.story = 'main';
  G.paused = false;
  const post = POSTS.find((p) => p.id === 'pitMiddle')!;
  const route = tripRoute({ id: post.id, at: post.foes[0].at as [number, number] })!;
  const d = 14;
  const tank = G.npcs.find((n) => n.partyRole === 'tank')!;
  tank.body.몸통.hp = Math.max(1, Math.floor(tank.body.몸통.max / 2));
  const tankRatio = bodyRatio(tank.body);
  assert.ok(tankRatio < 1, '다친 몸의 체력 비율이 1보다 낮다');
  const pSnap = JSON.stringify({ body: P.body, stress: P.stress, stamina: P.stamina });

  G.mins = d * 1440 + 600;
  G.partyTrip = { day: d, id: post.id, pay: 15, spots: route.spots, arrive: 600, back: 960 };
  questTripEvents(d, 600);
  const fight = G.partyTrip.fight!;
  assert.equal(fight.crew.find((c) => c.role === 'tank')!.from, tankRatio, '다친 몸으로 도착하면 fight 입력의 체력 비율도 낮다');

  G.mins = d * 1440 + 960;
  questTripEvents(d, 960);
  const bodiesAfterFinish = JSON.stringify(G.npcs.filter(isPartyMember).map((n) => n.body));
  assert.equal(JSON.stringify({ body: P.body, stress: P.stress, stamina: P.stamina }), pSnap, '주인공의 몸·긴장·기력이 바뀌지 않는다');

  saveGame();
  loadGame();
  questTripEvents(d, 962);
  assert.equal(JSON.stringify(G.npcs.filter(isPartyMember).map((n) => n.body)), bodiesAfterFinish, '저장했다 불러와도 두 번 다치지 않는다');
}

// 8) 숨이 끊어진 판에서 쓰러져 살아 있고 의원에서 일어나며, 사흘 지나도 죽지 않는다. 메이브+쓰러진 동료, 4명 모두 쓰러진 날에도 멈추지 않는다
{
  initVillage();
  P.story = 'main';
  G.paused = false;
  const d = 16;
  const post = POSTS.find((p) => p.id === 'pitBottom')!;
  const route = tripRoute({ id: post.id, at: post.foes[0].at as [number, number] })!;
  const four = G.npcs.filter(isPartyMember);
  four.forEach((n, i) => { [n.x, n.y] = route.spots[i]; n.key = 'questFight'; });

  // 8-a) 1명(tank) 숨 끊어짐 + 메이브(blast)는 성함(fired → isSpent) → 둘을 옮겨야 하는 날
  G.mins = d * 1440 + 960;
  G.partyTrip = {
    day: d, id: post.id, pay: 20, spots: route.spots, arrive: 600, back: 960,
    fight: {
      seed: 1, light: 100,
      crew: [{ role: 'blast', from: 1 }, { role: 'tank', from: 1 }, { role: 'water', from: 1 }, { role: 'wit', from: 1 }],
      foeFrom: post.foes.map((_, slot) => ({ slot, ratio: 1 })),
      won: false, rounds: 5,
      crewAfter: [{ role: 'blast', ratio: 0.8 }, { role: 'tank', ratio: 0 }, { role: 'water', ratio: 0.9 }, { role: 'wit', ratio: 0.9 }],
      firedRound: 2, blastHit: [0],
      foeAfter: post.foes.map((_, slot) => ({ slot, ratio: 0.5 })),
    },
  };
  questTripEvents(d, 960);
  const tank = G.npcs.find((n) => n.partyRole === 'tank')!;
  const blast = G.npcs.find((n) => n.partyRole === 'blast')!;
  assert.ok(G.npcs.includes(tank) && isDowned(tank.body), '숨이 끊어진 사람은 죽지 않고 쓰러져 있다');
  assert.equal(tank.downSince, d);
  const tankRescuer = rescuerOf(tank);
  assert.ok(tankRescuer && isPartyMember(tankRescuer), '동료가 쓰러진 사람을 먼저 옮기러 붙는다');
  const blastCarrier = G.npcs.find((n) => n.rescueId === blast.id);
  assert.ok(blastCarrier && blastCarrier !== tankRescuer, '남은 동료가 메이브를 든다 (겹치지 않음)');

  // 사흘이 지나도 토벌대는 쓰러짐으로 죽지 않는다
  stepDownedDeaths(d + 5);
  assert.ok(G.npcs.includes(tank), '토벌대는 쓰러진 채 사흘이 지나도 죽지 않는다');

  // 의원에 옮겨지면 의원이 일으킨다
  const doc = G.npcs.find((n) => n.job === '의원')!;
  doc.home.items = { ...(doc.home.items ?? {}), herb: 5 };
  tank.home.money = Math.max(tank.home.money, 50);
  const [cx, cy] = workFloors(clinicH)[0];
  doc.x = cx; doc.y = cy; doc.key = 'work';
  tankRescuer.x = cx; tankRescuer.y = cy;
  tank.carriedBy = tankRescuer.id;
  rescuerDeliver(tankRescuer, tank);
  if (isDowned(tank.body)) treatInClinic(tank);
  assert.ok(!isDowned(tank.body), '의원에 옮겨지면 일어난다');

  // 8-b) 네 사람이 모두 쓰러진 날에도 멈추지 않는다
  initVillage();
  G.paused = false;
  const fourAll = G.npcs.filter(isPartyMember);
  fourAll.forEach((n, i) => { [n.x, n.y] = route.spots[i]; });
  G.mins = d * 1440 + 960;
  G.partyTrip = {
    day: d, id: post.id, pay: 20, spots: route.spots, arrive: 600, back: 960,
    fight: {
      seed: 2, light: 100,
      crew: [{ role: 'blast', from: 1 }, { role: 'tank', from: 1 }, { role: 'water', from: 1 }, { role: 'wit', from: 1 }],
      foeFrom: post.foes.map((_, slot) => ({ slot, ratio: 1 })),
      won: false, rounds: 4,
      crewAfter: [{ role: 'blast', ratio: 0 }, { role: 'tank', ratio: 0 }, { role: 'water', ratio: 0 }, { role: 'wit', ratio: 0 }],
      firedRound: null, blastHit: [],
      foeAfter: post.foes.map((_, slot) => ({ slot, ratio: 0.7 })),
    },
  };
  questTripEvents(d, 960);
  carryTurn();
  downedTurn(960, 16);
  for (let i = 0; i < 10; i++) stepWorld();
  assert.ok(fourAll.every((n) => G.npcs.includes(n) && isDowned(n.body)), '네 사람이 모두 쓰러져도 멈추지 않고 살아 있다');
}

// 9) 한 방에 맞은 적만 지친 채 남는다. 빗나간 적과 쏘지 못한 판의 적은 성하다
{
  initVillage();
  const post = POSTS.find((p) => p.id === 'pitBottom')!;
  const route = tripRoute({ id: post.id, at: post.foes[0].at as [number, number] })!;
  const d = 17;
  G.mins = d * 1440 + 960;
  // slot 0만 한 방에 맞고, slot 1은 빗나감
  G.partyTrip = {
    day: d, id: post.id, pay: 20, spots: route.spots, arrive: 600, back: 960,
    fight: {
      seed: 3, light: 100,
      crew: [{ role: 'blast', from: 1 }],
      foeFrom: post.foes.map((_, slot) => ({ slot, ratio: 1 })),
      won: false, rounds: 3,
      crewAfter: [{ role: 'blast', ratio: 0.8 }],
      firedRound: 2, blastHit: [0],
      foeAfter: post.foes.map((_, slot) => ({ slot, ratio: 0.5 })),
    },
  };
  questTripEvents(d, 960);
  const f0 = makePostFoe(post, 0), f1 = makePostFoe(post, 1);
  assert.equal(f0.hp, Math.round(post.foes[0].hp * 0.5), '한 방에 맞은 slot 0은 남은 체력 그대로');
  assert.equal(f0.slowHeal, true, '한 방에 맞은 적은 더디게 아문다');
  assert.equal(f1.hp, post.foes[1].hp, '빗나간 slot 1은 성한 몸');
  assert.equal(f1.slowHeal, undefined);

  // 쏘지 못한 판(firedRound: null, blastHit: [])
  G.partyTrip = {
    day: d, id: post.id, pay: 20, spots: route.spots, arrive: 600, back: 960,
    fight: {
      seed: 4, light: 100,
      crew: [{ role: 'blast', from: 1 }],
      foeFrom: post.foes.map((_, slot) => ({ slot, ratio: 1 })),
      won: false, rounds: 2,
      crewAfter: [{ role: 'blast', ratio: 0.8 }],
      firedRound: null, blastHit: [],
      foeAfter: post.foes.map((_, slot) => ({ slot, ratio: 0.5 })),
    },
  };
  questTripEvents(d, 960);
  for (let slot = 0; slot < post.foes.length; slot++) {
    const f = makePostFoe(post, slot);
    assert.equal(f.hp, post.foes[slot].hp, '쏘지 못한 판의 적은 모두 성하다');
    assert.equal(f.slowHeal, undefined);
  }

  // 화면도 판을 따른다: 못 쏜 날에는 쓰러지지 않고, 쏜 날에는 새벽까지 꼼짝 못 한다
  const blast = G.npcs.find((n) => n.partyRole === 'blast')!;
  for (const firedRound of [null, 2]) {
    blast.key = 'questFight';
    G.partyTrip = {
      day: d, id: post.id, pay: 20, spots: route.spots, arrive: 600, back: 960,
      fight: { seed: 4, light: 100, crew: [], foeFrom: [], won: false, rounds: 2, crewAfter: [], firedRound, blastHit: [], foeAfter: [] },
    };
    questTripEvents(d, 960);
    assert.equal(!!G.partyTrip.fired, firedRound !== null);
    assert.equal(isSpent(blast), firedRound !== null);
  }
}

// 10) 숲의 왕: 시간당 1씩 낫고 자정을 넘겨도 이어지며 다 나으면 풀린다. 저장·불러오기, 주인공 전투, 이틀 연속 토벌 시작 체력
{
  initVillage();
  P.story = 'main';
  P.gone = true;
  G.paused = false;
  if (!forestKingOf()) G.foes.push(makeForestKing());
  const fk = forestKingOf()!;
  const d = 22;
  G.mins = d * 1440 + 23 * 60; // 23:00
  G.partyTrip = {
    day: d, id: 'forestKing', pay: 60, spots: [[44, 211]], arrive: 600, back: 23 * 60,
    fight: {
      seed: 5, light: 100,
      crew: [{ role: 'blast', from: 1 }],
      foeFrom: [{ slot: 0, ratio: 1 }],
      won: false, rounds: 3,
      crewAfter: [{ role: 'blast', ratio: 0.8 }],
      firedRound: 2, blastHit: [0],
      foeAfter: [{ slot: 0, ratio: (fk.max - 3) / fk.max }],
    },
  };
  questTripEvents(d, 23 * 60);
  assert.equal(fk.hp, fk.max - 3);
  assert.equal(fk.slowHeal, true);

  // 이틀 잇달아 왕에게 가면 덜 나은 체력으로 시작한다
  const nextBuilt = buildQuestFoes('forestKing')!;
  assert.equal(nextBuilt.foes[0].from, fk.hp / fk.max, '다음 판은 덜 나은 왕의 체력으로 시작한다');

  // 2시간(60턴) 흘려 자정(23:00 → 다음 날 01:00)을 넘긴다
  for (let i = 0; i < 60; i++) stepWorld();
  assert.equal(fk.hp, fk.max - 1, '자정을 넘겨도 한 시간에 1씩 낫는다');
  assert.equal(fk.slowHeal, true);

  // 저장했다 불러와도 그대로다
  saveGame();
  loadGame();
  const fkLoaded = forestKingOf()!;
  assert.equal(fkLoaded.hp, fkLoaded.max - 1);
  assert.equal(fkLoaded.slowHeal, true);

  // 한 방에 맞은 왕을 주인공이 때리고 달아나면 그 상처도 남는다
  P.gone = false;
  const duelHit = makeRowDuel(fkLoaded, [], [], null);
  duelHit.foes[0].unit.hp = Math.max(1, Math.floor(duelHit.foes[0].unit.max * 0.5));
  duelHit.battle.outcome = 'fled';
  applyRow(duelHit);
  assert.ok(fkLoaded.hp < fkLoaded.max - 1 && fkLoaded.slowHeal, '더디게 아무는 왕은 주인공이 낸 상처도 남는다');

  // 다 나으면 상태가 풀린다
  fkLoaded.hp = fkLoaded.max - 1;
  P.gone = true;
  for (let i = 0; i < 30; i++) stepWorld();
  assert.equal(fkLoaded.hp, fkLoaded.max);
  assert.equal(fkLoaded.slowHeal, undefined, '다 나으면 더디게 아묾 상태가 풀린다');

  // 맞지 않은 왕은 주인공이 때리고 달아나면 성한 몸으로 돌아간다
  P.gone = false;
  const duelFresh = makeRowDuel(fkLoaded, [], [], null);
  duelFresh.foes[0].unit.hp = Math.max(1, Math.floor(duelFresh.foes[0].unit.max * 0.5));
  duelFresh.battle.outcome = 'fled';
  applyRow(duelFresh);
  assert.equal(fkLoaded.hp, fkLoaded.max, '맞지 않은 왕은 성한 몸으로 돌아간다');
  assert.equal(fkLoaded.slowHeal, undefined);
}

// 11) 구역의 적은 곁에서 봤을 때와 뒤늦게 갔을 때 체력이 같다. 죽은 적은 멀어졌다 와도·불러와도 다시 서지 않는다. 남은 적만 이겨도 의뢰가 끝난다
{
  const setupPost = (watchAtStart: boolean) => {
    initVillage();
    P.story = 'main';
    G.paused = false;
    const post = POSTS.find((p) => p.id === 'pitBottom')!;
    const route = tripRoute({ id: post.id, at: post.foes[0].at as [number, number] })!;
    let d = 25;
    while (!todaysPapers(d).some((q) => q.id === post.id)) d++;
    G.mins = d * 1440 + 14 * 60; // 14:00
    if (watchAtStart) {
      P.gone = false;
      [P.x, P.y] = route.spots[0];
      southwestPostsTurn();
      assert.equal(G.foes.filter((f) => f.post === post.id).length, post.foes.length);
    } else {
      P.gone = false;
      [P.x, P.y] = [156, 167]; // 마을 안 (멀리)
      southwestPostsTurn();
    }
    G.partyTrip = {
      day: d, id: post.id, pay: 20, spots: route.spots, arrive: 600, back: 14 * 60,
      fight: {
        seed: 6, light: 100,
        crew: [{ role: 'blast', from: 1 }],
        foeFrom: post.foes.map((_, slot) => ({ slot, ratio: 1 })),
        won: false, rounds: 3,
        crewAfter: [{ role: 'blast', ratio: 0.8 }],
        firedRound: 2, blastHit: [1],
        foeAfter: post.foes.map((_, slot) => ({ slot, ratio: slot === 0 ? 0 : 0.4 })),
      },
    };
    questTripEvents(d, 14 * 60);
    // 2시간(60턴) 경과
    for (let i = 0; i < 60; i++) stepWorld();
    if (!watchAtStart) {
      [P.x, P.y] = route.spots[0];
      southwestPostsTurn();
    }
    return { post, route, foes: G.foes.filter((f) => f.post === post.id).sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0)) };
  };

  const nearRun = setupPost(true);
  const lateRun = setupPost(false);
  assert.equal(nearRun.foes.length, nearRun.post.foes.length - 1, '죽은 slot 0은 서지 않는다');
  assert.deepEqual(
    nearRun.foes.map((f) => ({ slot: f.slot, hp: f.hp, slowHeal: f.slowHeal })),
    lateRun.foes.map((f) => ({ slot: f.slot, hp: f.hp, slowHeal: f.slowHeal })),
    '곁에서 봤을 때와 뒤늦게 갔을 때 남은 적과 체력이 같다',
  );

  // 멀어졌다 와도, 저장했다 불러와도 죽은 slot 0은 그날 다시 서지 않는다
  [P.x, P.y] = [156, 167];
  southwestPostsTurn();
  assert.equal(G.foes.filter((f) => f.post === lateRun.post.id).length, 0);
  saveGame();
  loadGame();
  [P.x, P.y] = lateRun.route.spots[0];
  southwestPostsTurn();
  const respawned = G.foes.filter((f) => f.post === lateRun.post.id);
  assert.ok(respawned.every((f) => f.slot !== 0), '죽은 적은 멀어졌다 와도·불러와도 그날 다시 서지 않는다');

  // 남은 적만 이겨도 의뢰가 끝나고, 토벌대가 쓰러뜨린 적의 전리품은 나오지 않는다
  lordH.money = 1000;
  assert.ok(takeQuest(lateRun.post.id), '토벌대가 진 의뢰를 주인공이 맡을 수 있다');
  const [lead, ...pack] = respawned;
  const row = makeRowDuel(lead, pack, [], null);
  assert.equal(row.foes.length, lateRun.post.foes.length - 1, '토벌대가 죽인 적은 대열 전투에 나오지 않는다');
  for (const s of row.foes) { s.unit.hp = 0; row.battle.slain[s.unit.id] = 'hero0'; }
  row.battle.foes = [];
  row.battle.outcome = 'win';
  applyRow(row);
  postFought(respawned, true, []);
  questWon(lateRun.post.id);
  assert.equal(G.questBoard?.taken?.won, true, '남은 적만 이겨도 맡은 의뢰가 끝난다');
  assert.ok(collectPay() > 0, '의뢰 품삯을 받는다');
}

// 도착 전 주인공이 적 하나를 쓰러뜨리고 물러난 날.
{
  initVillage();
  P.story = 'main';
  G.paused = false;
  const post = POSTS.find((p) => p.id === 'rocks')!;
  const d = 25;
  G.mins = d * 1440 + 600;
  G.partyTrip = { day: d, id: post.id, pay: 0, spots: [], arrive: 602, back: 900 };
  const foes = post.foes.map((_, slot) => makePostFoe(post, slot));
  G.foes.push(...foes);
  const row = makeRowDuel(foes[0], foes.slice(1), [], null);
  row.foes[0].unit.hp = 0;
  row.battle.slain[row.foes[0].unit.id] = 'hero0';
  row.battle.outcome = 'fled';
  applyRow(row);
  assert.equal(G.partyTrip.foeState?.[0].hp, 0);
  G.partyTrip.foeState![1] = { hp: foes[1].max - 8, at: G.mins, slowHeal: true };
  G.mins += 2;
  questTripEvents(d, 602);
  const trip = G.partyTrip!;
  assert.ok(trip.fight && !trip.fight.foeFrom.some((f) => f.slot === 0));
  assert.equal(trip.fight.foeFrom.find((f) => f.slot === 1)?.ratio, (foes[1].max - 8) / foes[1].max);
  // 패배 반영 경로는 판의 난수와 독립적으로 검증한다.
  trip.fight.won = false;
  G.mins = d * 1440 + trip.back;
  questTripEvents(d, trip.back);
  assert.equal(trip.result, 'lost');
  assert.equal(trip.foeState?.[0].hp, 0);
  assert.deepEqual(G.partyTale?.foes.map((f) => f.slot), trip.fight.foeFrom.map((f) => f.slot));
  assert.ok(!G.partyTale?.foes.some((f) => f.slot === 0), '판에 서지 않은 적은 대화용 기록에도 없다');
  const absent = () => assert.ok(!G.foes.some((f) => f.post === post.id && f.slot === 0));
  absent();
  [P.x, P.y] = [156, 167];
  southwestPostsTurn();
  [P.x, P.y] = post.foes[0].at;
  southwestPostsTurn();
  absent();
  saveGame();
  loadGame();
  absent();
  P.spectator = true;
  P.gone = true;
  southwestPostsTurn();
  const watched = watchFoes().filter((f) => f.post === post.id);
  assert.ok(watched.length && watched.every((f) => f.slot !== 0));
  P.spectator = false;
}

for (const advance of [stepWorld, combatClock]) {
  initVillage();
  P.story = 'free';
  P.gone = true;
  G.paused = false;
  G.mins = 26 * 1440 + 2 * 60;
  const king = forestKingOf() ?? makeForestKing();
  if (!forestKingOf()) G.foes.push(king);
  king.hp = king.max - 8;
  king.slowHeal = true;
  for (let i = 0; i < 29; i++) advance();
  assert.equal(king.hp, king.max - 8);
  advance();
  assert.equal(king.hp, king.max - 7);
}

// 시드 없는 저장의 게시판과 출발 순서를 기존 해시 식으로 대조한다.
{
  initVillage();
  G.gameSeed = undefined;
  G.weather = '맑음';
  lordH.money = 1000;
  const day = 2;
  G.mins = day * 1440 + TRIP_START;
  G.forestKingDeadDay = -99;
  ensureForestKing(day);
  const oldOrder = [...POSTS.map((p) => p.id), 'forestKing']
    .map((id, i) => ({ q: questOf(id)!, k: hash01(day, i, 7193) }))
    .filter(({ q }) => q.id === 'forestKing' ? !!forestKingOf() : postManned(POSTS.find((p) => p.id === q.id)!, day))
    .sort((a, b) => a.k - b.k).map(({ q }) => q);
  const oldPapers = [...oldOrder.filter((q) => q.skulls < 4).slice(0, 3), ...oldOrder.filter((q) => q.skulls >= 4).slice(0, 2)];
  assert.deepEqual(todaysPapers(day).filter((q) => !(q.id in ETERNAL_TERMS)).map((q) => q.id), oldPapers.map((q) => q.id));
  const oldPick = oldPapers.sort((a, b) => hash01(day, a.at[0], 8821) - hash01(day, b.at[0], 8821)).find(tripRoute);
  questTripEvents(day, TRIP_START);
  assert.equal(G.partyTrip?.id, oldPick?.id);
  const [x, y] = FOREST_KING_ANCHOR;
  assert.equal(questBattleSeed(day, [x, y]), Math.floor(hash01(day, x * 1000 + y, 9137) * 0x7fffffff));
}

for (const spectator of [false, true]) {
  initVillage();
  P.spectator = spectator;
  P.gone = spectator;
  G.gameSeed = undefined;
  saveGame();
  const key = spectator ? 'midas-watch-v16' : 'midas-deungjan-v16';
  assert.ok(!('gameSeed' in JSON.parse(store.get(key)!)));
  G.gameSeed = 2345;
  loadGame();
  assert.equal(G.gameSeed, undefined);
  G.gameSeed = 9876;
  saveGame();
  G.gameSeed = 123;
  loadGame();
  assert.equal(G.gameSeed, 9876);
}

// 네 시드는 같은 마을 저장에서 출발한다.
initVillage();
P.story = 'free';
P.spectator = false;
P.gone = true;
G.paused = false;
G.gameSeed = undefined;
G.forestKingDeadDay = -99;
G.weather = '맑음';
G.mins = 2 * 1440;
saveGame();
const measurementStart = store.get('midas-deungjan-v16')!;

/** 날짜를 건너뛰는 측정. 이동·마을 결산은 생략하고 토벌과 시간당 회복만 진행한다. */
function measureTrips(gameSeed: number, reload = false) {
  seedEvents(412);
  store.set('midas-deungjan-v16', measurementStart);
  loadGame();
  G.gameSeed = gameSeed;
  const days = [];
  for (let day = 2; day < 22; day++) {
    const at = (t: number) => { G.mins = day * 1440 + t; };
    at(0);
    ensureForestKing(day);
    const crew = G.npcs.filter(isPartyMember);
    const doc = G.npcs.find((n) => n.job === '의원');
    let times = [...new Set([...Array.from({ length: 24 }, (_, h) => h * 60), TRIP_START, TRIP_HOME])].sort((a, b) => a - b);
    while (times.length) {
      const t = times.shift()!;
      at(t);
      if (t % 60 === 0) {
        for (const n of crew) if (!hardUp(n.home) && !isDowned(n.body)) heal(n.body);
        const king = forestKingOf();
        if (king?.slowHeal && !(G.partyTrip?.id === 'forestKing' && G.partyTrip.day === day
          && t >= G.partyTrip.arrive && !G.partyTrip.result)) {
          king.hp = Math.min(king.max, king.hp + 1);
          if (king.hp === king.max) delete king.slowHeal;
        }
      }
      // 아침 한 번, 이송이 끝났다고 보고 실제 진료의 약초·비용·거절 규칙을 적용한다.
      if (t === 8 * 60 && doc) for (const n of crew) if (isDowned(n.body)) doctorTreatDowned(doc, n);
      const current = G.partyTrip;
      if (t !== TRIP_START && t !== TRIP_HOME && !(current?.day === day && (t === current.arrive || t === current.back))) continue;
      questTripEvents(day, t);
      const trip = G.partyTrip;
      if (t === TRIP_START && trip?.day === day) {
        // 도착·귀환을 정시 회복 사이에 처리한다.
        times = [...new Set([...times, trip.arrive, trip.back])].sort((a, b) => a - b);
        for (const n of crew) n.key = 'questFight';
      }
    }
    const trip = G.partyTrip?.day === day ? G.partyTrip : null;
    days.push({
      day, id: trip?.id, result: trip?.result, foeAfter: trip?.fight?.foeAfter,
      crewHp: crew.map((n) => Object.values(n.body).map((p) => p.hp)),
      foeState: trip?.foeState, kingHp: forestKingOf()?.hp,
      kingFell: G.forestKingDeadDay === day,
    });
    if (reload && day === 11) {
      saveGame();
      G.gameSeed = 0;
      loadGame();
      assert.equal(G.gameSeed, gameSeed);
    }
  }
  return days;
}

const started = performance.now();
const measurements = [412, 413, 414, 415].map((seed) => ({ seed, days: measureTrips(seed) }));
console.log('20일 × 4 측정', ((performance.now() - started) / 1000).toFixed(2), '초');
assert.deepEqual(measureTrips(412), measurements[0].days);
assert.deepEqual(measureTrips(412, true), measurements[0].days);
assert.notDeepEqual(measurements[0].days.map(({ id, result }) => [id, result]), measurements[1].days.map(({ id, result }) => [id, result]));
for (const { seed, days } of measurements) {
  console.log('20일', seed, days.filter((d) => d.id).map((d) => `${d.day}:${d.id}/${d.result}`).join(' '),
    '숲의 왕', days.filter((d) => d.kingFell).map((d) => d.day).join(',') || '-');
}

{
  const d = 20;
  const runDelivery = (spectator: boolean, allDown: boolean) => {
    initVillage();
    P.story = 'free';
    P.spectator = spectator;
    P.gone = spectator;
    [P.x, P.y] = [156, 167];
    G.weather = '맑음';
    G.paused = false;
    G.mins = d * 1440 + TRIP_HOME - 2;
    G.forestKingDeadDay = -99;
    if (!forestKingOf()) G.foes.push(makeForestKing());
    const crew = G.npcs.filter(isPartyMember);
    for (const n of crew) {
      [n.x, n.y] = workFloors(innH)[0];
      n.key = null;
      n.path = [];
    }
    const fight = { ...deliveryWinFight, crewAfter: deliveryWinFight.crewAfter.map((f) => ({ ...f, ratio: allDown ? 0 : f.ratio })) };
    G.partyTrip = { day: d, id: 'forestKing', pay: 0, spots: [[44, 211]], arrive: 600, back: TRIP_HOME, fight };
    stepWorld();
    assert.equal(G.partyTrip.result, 'won');
    assert.deepEqual(G.partyCore, { held: 1, stocked: 0 });
    const entry = () => {
      const keeper = G.npcs.find((n) => n.home === generalStore)!;
      openStore(keeper, '');
      const row = storeSnapshot().entries.find((e) => e.key === FOREST_KING_CORE);
      closeStore();
      return row;
    };
    assert.equal(entry(), undefined);
    if (allDown) {
      assert.ok(crew.every((n) => isDowned(n.body)));
      for (let i = 0; i < 5; i++) stepWorld();
      assert.deepEqual(G.partyCore, { held: 1, stocked: 0 });
      const doc = G.npcs.find((n) => n.job === '의원')!;
      for (const [i, n] of crew.entries()) [n.x, n.y] = workFloors(clinicH)[i];
      const patient = crew.find((n) => n.partyRole === 'tank')!;
      assert.equal(doctorTreatDowned(doc, patient, false, 'player').result, 'revived');
      for (let h = 0; h < 24 && needsBedRest(patient.body); h++) heal(patient.body);
      assert.ok(!needsBedRest(patient.body));
      G.mins = (d + 1) * 1440 + TRIP_START;
    }
    // 가는 길에 저장하고 불러와도 재고에 잡히기 전이다.
    for (let i = 0; i < 20 && !G.npcs.some((n) => n.key === 'deliverCore'); i++) stepWorld();
    assert.ok(G.npcs.some((n) => n.key === 'deliverCore') && !entry(), JSON.stringify({
      spectator, allDown, paused: G.paused, core: G.partyCore,
      crew: crew.map((n) => [n.partyRole, n.key, n.x, n.y, n.rescueId, n.carriedBy, isDowned(n.body)]),
    }));
    saveGame();
    G.partyCore = { held: 21, stocked: 21 };
    loadGame();
    assert.deepEqual(G.partyCore, { held: 1, stocked: 0 });
    for (let i = 0; i < 120 && !G.partyCore?.stocked; i++) stepWorld();
    assert.deepEqual(G.partyCore, { held: 0, stocked: 1 });
    saveGame();
    G.partyCore = undefined;
    loadGame();
    assert.deepEqual(G.partyCore, { held: 0, stocked: 1 });
    return entry;
  };
  runDelivery(true, false);
  runDelivery(false, true);
  const entry = runDelivery(false, false);
  const keeper = G.npcs.find((n) => n.home === generalStore)!;
  openWholesaleStore(keeper, '');
  assert.ok(!storeSnapshot().entries.some((e) => e.key === FOREST_KING_CORE));
  closeStore();
  G.money = VILLAGE_CORE_PRICE - 1;
  assert.equal(entry()?.maxQty, 0);
  assert.equal(entry()?.onTrade(1).ok, false);
  G.money = VILLAGE_CORE_PRICE;
  assert.equal(entry()?.onTrade(2).ok, false);
  const sum = () => [...new Set([...G.npcs.filter(isPartyMember).map((n) => n.home), generalStore])]
    .reduce((money, h) => money + h.money, 0) + G.npcs.filter(isPartyMember).reduce((money, n) => money + (n.purse ?? 0), 0);
  const before = sum(), lord = [lordH.money, lordH.dailySpent];
  executeEntryTrade(entry()!, 1);
  assert.equal(G.money, 0);
  assert.equal(sum() - before, VILLAGE_CORE_PRICE);
  assert.deepEqual([lordH.money, lordH.dailySpent], lord);
  assert.equal(entry(), undefined);
  assert.equal(countItem(P.inv, FOREST_KING_CORE), 1);
  assert.equal(sellPrice(FOREST_KING_CORE), null);

  // 학자의 실제 대화에서 핵을 받은 뒤 권유 문장을 고른다.
  const scholar = G.npcs.find((n) => !n.partyRole)!;
  scholar.scholar = true;
  G.scholarId = scholar.id;
  G.scholarStage = 2;
  [P.x, P.y] = [scholar.x, scholar.y];
  const clearDialogue = () => {
    for (let i = 0; i < 25 && dialogOpen(); i++) dialogKey('Enter');
    assert.ok(!dialogOpen());
  };
  assert.ok(scholarTalk());
  clearDialogue();
  assert.equal(countItem(P.inv, MIND_POTION), 1);
  assert.equal(G.partyCore?.scholarBought, true);
  const inviteText = () => {
    G.scholarStage = 7;
    assert.ok(scholarTalk());
    for (let i = 0; i < 25 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
    assert.equal(frontChoiceLabels().length, 2);
    dialogKey('2');
    const line = frontText();
    clearDialogue();
    return line;
  };
  assert.match(inviteText(), /값을 치를 길을 찾았고/);
  applyForestKing('win', makeForestKing());
  clearDialogue();
  assert.match(inviteText(), /숲의 왕을 혼자 쓰러뜨렸고/);

  saveGame();
  const key = 'midas-deungjan-v16';
  const legacy = JSON.parse(store.get(key)!);
  delete legacy.partyCore;
  store.set(key, JSON.stringify(legacy));
  loadGame();
  assert.equal(G.partyCore, undefined);
  assert.match(inviteText(), /숲의 왕을 혼자 쓰러뜨렸고/);

  // 이전 핵이 진열돼 있는 동안 다시 왕을 이기면 보관분이 별도로 늘어난다.
  initVillage();
  P.story = 'free';
  G.partyCore = { held: 0, stocked: 1 };
  G.forestKingDeadDay = d;
  G.mins = (d + 10) * 1440 + 960;
  ensureForestKing(d + 10);
  G.partyTrip = { day: d + 10, id: 'forestKing', pay: 0, spots: [[44, 211]], arrive: 600, back: 960, fight: deliveryWinFight };
  questTripEvents(d + 10, 960);
  assert.deepEqual(G.partyCore, { held: 1, stocked: 1 });
  const party = G.npcs.filter(isPartyMember);
  for (const n of party) n.lodger = false;
  G.money = VILLAGE_CORE_PRICE;
  const till = generalStore.money;
  assert.ok(buyPartyCores(1));
  assert.equal(generalStore.money - till, VILLAGE_CORE_PRICE % party.length);
  G.npcs = G.npcs.filter((n) => !isPartyMember(n));
  G.partyCore.stocked = 1;
  G.money = VILLAGE_CORE_PRICE;
  const noPartyTill = generalStore.money;
  assert.ok(buyPartyCores(1));
  assert.equal(generalStore.money - noPartyTill, VILLAGE_CORE_PRICE);
}

console.log('test-quest-battle: OK');
