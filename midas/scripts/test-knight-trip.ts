// 철의 기사와 계약한 사람들의 의뢰 (village/knightTrip.ts, docs/knight-school-request.md 3단계)
// 승률은 검사하지 않는다. 결정성·돈의 합·죽음·의뢰 겹침·저장만 본다.
import { isInjured } from '../src/game/units/body';
import { isCrafted } from '../src/game/units/crafted';
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { eventRandom, seedEvents } from '../src/game/core/random';
import type { Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { houses, lordH } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { loadGame, saveGame } from '../src/game/save';
import { startWatching } from '../src/game/ui/watchMode';
import { bodyRatio } from '../src/game/combat/rowDuel';
import { plan } from '../src/game/units/schedule';
import { bondPlanFor, isLessonDay, settleSchool, teacherOf } from '../src/game/village/knightSchool';
import { knightTripEvents, simulateKnightBattle } from '../src/game/village/knightTrip';
import { buildQuestFoes } from '../src/game/village/questBattle';
import { partyOut, takeQuest, todaysPapers } from '../src/game/village/questBoard';
import { TRIP_START, onTrip } from '../src/game/village/questParty';
import { questTripEvents } from '../src/game/village/questTrip';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
seedEvents(412);
initVillage();
startWatching();
G.foes = [];
G.weather = '맑음';
saveGame();
const first = store.get('midas-watch-v16')!;
const named = (name: string): Npc => G.npcs.find((n) => n.name === name)!;
const NAMES = ['노라', '타린', '아리안', '엘로이즈'];
const bond = (k: number) => NAMES.slice(0, k).map((name) => Object.assign(named(name), { school: { kind: 'bond', since: 3, n: 0 } }));
const fresh = (k: number) => {
  Object.assign(P, { spectator: true });
  store.set('midas-watch-v16', first);
  loadGame();
  G.foes = [];
  G.weather = '맑음';
  G.partyTrip = G.knightTrip = null;
  lordH.money = 5000;
  return bond(k);
};
const home = () => houses.find((h) => h.name === '철의 기사 집')!;
const at = (d: number, t: number) => { G.mins = d * 1440 + t; };
const go = (d: number, t: number) => { at(d, t); knightTripEvents(d, t); };
/** 모두 제 칸에 세운다 */
const arriveAll = () => G.knightTrip!.crew.forEach((id, k) => { const n = G.npcs.find((m) => m.id === id)!; [n.x, n.y] = G.knightTrip!.spots[k]; });
/** 의뢰가 붙고 하루 안에 다녀올 수 있는 쉬는 날을 찾아 나선다 */
const leave = (k = 2, from = 4): number => {
  for (let d = from + (from % 2); d < from + 40; d += 2) {
    fresh(k);
    go(d, TRIP_START);
    if (G.knightTrip) return d;
  }
  return assert.fail('나갈 수 있는 날이 없다');
};

// 1) 나가지 않는 날: 수업 날, 궂은 날, 계약한 사람이 없는 날, 철의 기사가 다친 날
const day = leave();
assert.ok(!isLessonDay(day));
for (const [k, d, spoil] of [
  [2, day - 1, () => {}], [0, day, () => {}], [2, day, () => { G.weather = '폭풍'; }], [2, day, () => { G.weather = '눈'; }],
  [2, day, () => { teacherOf()!.body.몸통.hp = 2; }], [2, day, () => { lordH.money = 0; }],
] as [number, number, () => void][]) {
  fresh(k); spoil();
  go(d, TRIP_START);
  assert.equal(G.knightTrip, null);
}

// 2) 셋이 넘으면 셋만 간다. 나선 사람은 일과가 바뀌고 길가의 적과 서로 못 본 척한다
assert.equal(leave(4), day);
const three = [...G.knightTrip!.crew];
assert.equal(three.length, 4);
leave(4);
assert.deepEqual(G.knightTrip!.crew, three, '같은 날이면 같은 사람');
for (const n of G.npcs) assert.equal(plan(n, 9).key === 'bondOut', three.includes(n.id));
const walker = G.npcs.find((n) => n.id === three[1])!;
walker.key = 'bondOut';
assert.ok(onTrip(walker));
at(day + 1, 60);
assert.equal(bondPlanFor(walker, 1), null, '날이 바뀌면 평소대로');

// 3) 품삯은 먼저 떼고, 같은 의뢰는 아무도 맡지 못한다
leave();
const trip = G.knightTrip!;
assert.equal(lordH.money, 5000 - trip.pay);
assert.ok(partyOut(trip.id));
const paper = todaysPapers().find((q) => q.id === trip.id)!;
takeQuest(paper);
assert.notEqual(G.questBoard?.taken?.id, trip.id, '주인공도 맡지 못한다');
let both = 0;
for (let d = 4; d < 44; d += 2) {
  fresh(2);
  at(d, TRIP_START);
  questTripEvents(d, TRIP_START);
  knightTripEvents(d, TRIP_START);
  if (G.partyTrip?.id && G.knightTrip) { both++; assert.notEqual(G.partyTrip.id, G.knightTrip.id); }
}
assert.ok(both > 0);

// 4) 닿지 못한 사람은 싸우지 않는다. 철의 기사가 못 닿으면 허탕이고 품삯은 금고로 돌아간다
leave();
go(day, G.knightTrip!.arrive);
assert.equal(G.knightTrip!.fight, undefined);
go(day, G.knightTrip!.back);
assert.deepEqual([G.knightTrip!.result, lordH.money], ['empty', 5000]);
leave(2);
arriveAll();
const late = G.npcs.find((n) => n.id === G.knightTrip!.crew[2])!;
late.x += 40;
go(day, G.knightTrip!.arrive);
assert.deepEqual(G.knightTrip!.fight!.crew.map((c) => c.id), G.knightTrip!.crew.slice(0, 2));

// 5) 하루를 끝까지: 같은 결과, 난수를 쓰지 않는다, 돈의 합, 죽은 사람은 빠지고 산 사람은 다친다
const whole = (cut: boolean) => {
  leave();
  const pockets = () => G.corpses.reduce((n, c) => n + c.purse, 0); // 죽은 사람은 쌈짓돈을 몸에 지닌다
  const sum = lordH.money + home().money + G.knightTrip!.pay + pockets();
  const crew = [...G.knightTrip!.crew];
  arriveAll();
  seedEvents(7);
  go(day, G.knightTrip!.arrive);
  assert.equal(((v) => { seedEvents(7); return v === eventRandom(); })(eventRandom()), true, '사건 난수를 쓰지 않는다');
  if (cut) { saveGame(); loadGame(); }
  go(day, G.knightTrip!.back);
  const t = G.knightTrip!;
  go(day + 1, 0); // 자정에 집에 닿는다
  assert.equal(G.knightTrip, null);
  assert.equal(lordH.money + home().money + pockets(), sum, '품삯의 합');
  assert.equal(t.pay, 0);
  for (const c of t.fight!.crew) {
    const n = G.npcs.find((m) => m.id === c.id);
    assert.ok(n ? c.after > 0 || isCrafted(n) : c.after <= 0, '숨이 끊어진 사람은 죽는다. 직접 만든 주민은 크게 다친 채 돌아온다');
    if (n && c.after < c.from) assert.ok(bodyRatio(n.body) < 1);
  }
  settleSchool();
  if (!teacherOf()) assert.ok(G.npcs.every((n) => !n.school));
  return JSON.stringify([crew, t.id, t.result, t.fight]);
};
const once = whole(false);
assert.equal(whole(false), once);
assert.equal(whole(true), once, '나간 중에 저장하고 불러와도 같다');

// 6) 이기면 철의 기사 집, 지면 금고. 숨이 끊어질 사람도 직접 만든 주민이면 크게 다친 채 돌아온다 (2026-12-29 사용자 결정). 품일꾼은 죽는다
for (const won of [true, false]) {
  leave();
  const t = G.knightTrip!, [knight, mate] = t.crew;
  G.npcs.find((n) => n.id === mate)!.name = '품일꾼';
  const had = home().money, pay = t.pay;
  t.fight = { seed: 1, won, rounds: 1, crew: [{ id: knight, from: 1, after: won ? 0.5 : 0 }, { id: mate, from: 1, after: 0 }] };
  go(day, t.back);
  const out = partyOut(t.id);
  go(day + 1, 0);
  assert.equal(5000 - lordH.money, won ? pay : 0);
  if (won) assert.equal(home().money - had, pay);
  assert.ok(!G.npcs.some((n) => n.id === mate));
  assert.ok(teacherOf());
  if (!won) assert.ok(teacherOf()!.body.몸통.hp === 1 && isInjured(teacherOf()!, G.mins));
  if (won) { assert.ok(bodyRatio(teacherOf()!.body) < 0.6); assert.ok(!out); }
}

// 7) 같은 시드의 판은 늘 같고, 세계의 몸은 건드리지 않는다
fresh(1);
at(day, 600);
const id = todaysPapers().find((q) => buildQuestFoes(q.id)?.foes.length)!.id;
const pair = [teacherOf()!, named('노라')].map((npc) => ({ npc, from: bodyRatio(npc.body) }));
const before = JSON.stringify(pair.map((c) => c.npc.body));
assert.deepEqual(simulateKnightBattle(9, pair, buildQuestFoes(id)!.foes), simulateKnightBattle(9, pair, buildQuestFoes(id)!.foes));
assert.equal(JSON.stringify(pair.map((c) => c.npc.body)), before);
console.log('철의 기사 의뢰 통과');
