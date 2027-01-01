import assert from 'node:assert/strict';
import { CB, endCombat, startCombat } from '../src/game/combat/combat';
import { duelOpen, startDuel } from '../src/game/combat/duel';
import { fieldEngage } from '../src/game/combat/fieldRow';
import { setRowView } from '../src/game/combat/rowDuel';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { dayOf, TURN_MINS } from '../src/game/core/time';
import type { Foe, Pos, StoreRelic } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { CAVE_RECTS } from '../src/game/map/caves';
import { ETERNAL_ENDS } from '../src/game/map/eternal';
import { guardH, inTown, innH, lordH, MANOR_DUNGEON, outdoorSpot, pass, tile, VIKING_CABINS, W } from '../src/game/map/map';
import { cheb } from '../src/game/map/path';
import { STONE_GATES } from '../src/game/map/southwestPlan';
import { LAKE } from '../src/game/map/tiles';
import { carriedBody, takeBody } from '../src/game/player/bodyCarry';
import { askGiveUpTrip, canGiveUpTrip, tripReturn } from '../src/game/player/giveUpTrip';
import { armFullLoss } from '../src/game/player/hunger';
import { addItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { sleepRunning, sleepRunTick } from '../src/game/player/sleepRun';
import { TUTORIAL_POST } from '../src/game/prologue/tutorial';
import { PLAYER_STEP_MS, TURN_MS } from '../src/game/rules/movement';
import { loadGame, saveGame } from '../src/game/save';
import { gateHeld } from '../src/game/village/southwest';
import { choose, frontText, pickChoice, pickLastChoice } from '../src/game/ui/choice';
import { mk } from '../src/game/units/people';
import { PLAYER_ID } from '../src/game/units/thoughts';

const saves = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => saves.get(k) ?? null,
  setItem: (k: string, v: string) => saves.set(k, v),
  removeItem: (k: string) => saves.delete(k),
} });

const southwest: Pos = [74, 198];
const cave = CAVE_RECTS[0];
const caveStart: Pos = [cave.x + 10, cave.y + 18];
const deep = ETERNAL_ENDS.get('four')![0];
const at = ([x, y]: Pos) => { [P.x, P.y] = [x, y]; };
const pos = (u: { x: number; y: number }) => [u.x, u.y];
const hunt = () => ({ id: TUTORIAL_POST, pay: 47, until: dayOf() + 1 });
const enemy = (): Foe => ({
  kind: 'tw', mat: '철', name: '시험 상대', x: P.x + 1, y: P.y, hp: 24, max: 24, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: true, sight: 10, desc: '',
});
function fresh(start = southwest) {
  seedEvents(412);
  initVillage();
  Object.assign(G, { gameSeed: 412, dead: false, paused: false, mystery: null, mysteryEnd: 'silent', mins: 8 * 1440 + 13 * 60, foes: [] });
  Object.assign(P, { gone: false, form: 'human', story: 'main', tutorial: 'done', stress: 0, full: 90 });
  at(start);
}
const follower = () => {
  const n = mk('경비병', guardH, 30, { follow: true, plannedClassmate: true, attitude: '우호' }, () => 0);
  [n.x, n.y] = [P.x - 1, P.y];
  return n;
};
const drain = () => {
  for (let frame = 0; sleepRunning() && frame < 1000; frame++) sleepRunTick();
  assert.ok(!sleepRunning(), '시간 흐르기가 끝났다');
};
function confirm() {
  const trip = tripReturn()!;
  assert.ok(trip);
  askGiveUpTrip();
  assert.ok(frontText().includes(`${trip.turns * TURN_MINS}분`) && frontText().includes('+20'));
  assert.ok(pickChoice('원정 포기'));
  assert.deepEqual(pos(P), trip.gate, '시간을 흘리기 전에 남문에 도착한다');
  return trip;
}

fresh();
const trip = tripReturn()!;
assert.ok(canGiveUpTrip() && inTown(...trip.gate) && pass(...trip.gate));
for (const [name, start] of [['남서 땅', southwest], ['굴', caveStart], ['이터널 던전 깊은 층', deep]] as const) {
  at(start);
  const measured = tripReturn()!;
  assert.ok(pass(...start) && canGiveUpTrip() && measured?.cells > 0, name);
  if (start !== southwest) {
    at(outdoorSpot(...start));
    assert.notEqual(measured.cells, tripReturn()?.cells, `${name} 내부 걸음을 센다`);
  }
  console.log(`[원정 포기] ${name} (${start}) → (${measured.gate}) ${measured.cells}칸, ${measured.turns}턴, ${measured.turns * TURN_MINS}분`);
}
at(VIKING_CABINS[0].exit);
assert.ok(canGiveUpTrip() && tripReturn());
for (const g of STONE_GATES) {
  at([g.gate[0] + 1, g.gate[1] + g.into]);
  assert.ok(canGiveUpTrip() && tripReturn(), `${g.name} 돌문 안쪽에도 귀환 길이 있다`);
}
at([137, 190]);
assert.ok(tripReturn()!.turns < trip.turns);
const lake = tile.indexOf(LAKE);
for (const start of [trip.gate, innH.floors[0], MANOR_DUNGEON!.exit, [lake % W, Math.floor(lake / W)] as Pos]) {
  at(start);
  assert.ok(!canGiveUpTrip(), `금지된 자리 ${start}`);
}
at(southwest);
P.jailedUntil = G.mins + 1;
assert.ok(!canGiveUpTrip());
P.jailedUntil = 0;
choose('시험 대화', [{ label: '닫기' }]);
assert.ok(!canGiveUpTrip());
pickLastChoice();
P.tutorial = 'on';
G.questBoard = { taken: hunt() };
assert.ok(!canGiveUpTrip(), '길잡이의 토벌 중');
P.tutorial = 'done';

// 취소는 자리·시각·긴장·의뢰와 금고를 그대로 둔다.
const snapshot = () => structuredClone([pos(P), G.mins, P.stress, G.questBoard, lordH.money]);
const before = snapshot();
askGiveUpTrip();
assert.ok(!canGiveUpTrip());
assert.equal(pickLastChoice(), '취소');
assert.deepEqual(snapshot(), before);

// 의뢰를 반납하고, 긴장을 더하고, 주운 물건과 몸을 지닌 채 세계 턴을 실제로 돈다.
{
  const mate = follower(), capped = follower(), down = follower();
  const detached = G.npcs.find((n) => n.partyRole)!;
  [detached.x, detached.y] = [P.x + 4, P.y];
  down.body.몸통.hp = 0;
  const left = pos(down), detachedAt = pos(detached);
  mate.tension = 10;
  capped.tension = 190;
  P.stress = 190;
  addItem(P.inv, 'wood', 3);
  G.money = 39;
  const raw: StoreRelic = { key: 'test-body', seed: 9000, body: '영웅', state: { kind: 'raw', owner: PLAYER_ID } };
  G.storeRelics = [raw];
  takeBody(raw);
  assert.ok(carriedBody());
  const keeper = P.carryBody, loot = structuredClone(P.inv), growth = structuredClone(P.jobGrowth);
  const money = G.money, vault = lordH.money, mins = G.mins, tick = G.tick;
  const route = confirm();
  assert.deepEqual([P.stress, mate.tension, capped.tension], [200, 30, 200]);
  assert.ok(!canGiveUpTrip() && sleepRunning());
  assert.equal(G.questBoard, null);
  assert.equal(lordH.money, vault + 47);
  assert.ok(cheb(mate, P) <= 3 && cheb(capped, P) <= 3);
  assert.deepEqual([pos(down), pos(detached)], [left, detachedAt]);
  assert.equal(detached.tension, undefined);
  drain();
  assert.equal(G.tick - tick, route.turns);
  assert.equal(G.mins - mins, route.turns * TURN_MINS);
  assert.ok(!G.dead && !P.gone && !P.affl && !duelOpen() && G.npcs.includes(capped));
  assert.deepEqual([P.inv, P.carryBody, P.jobGrowth, G.money], [loot, keeper, growth, money]);
  assert.ok(carriedBody());
  saveGame();
  P.stress = 0;
  loadGame();
  assert.deepEqual([pos(P), G.mins, P.stress, G.questBoard, P.inv, P.carryBody, P.jobGrowth, G.money],
    [route.gate, mins + route.turns * TURN_MINS, 200, null, loot, keeper, growth, money]);
  assert.equal(G.npcs.find((n) => n.id === capped.id)?.tension, 200);
  assert.ok(carriedBody());
}

for (const extra of [{ won: true as const }, { food: { id: 'food-test', from: guardH.id, to: innH.id, item: 'bread', n: 1, cost: 10 } }]) {
  fresh([137, 190]);
  const taken = { ...hunt(), ...extra };
  G.questBoard = { taken };
  confirm();
  drain();
  assert.equal(G.questBoard?.taken, taken);
  assert.equal(P.stress, 20);
}

// 탄 말과 업은 사람은 함께 온다. 시간을 흘리다 멈춰도 비용은 한 번만 낸다.
for (const mounted of [false, true]) {
  fresh();
  const down = follower();
  down.body.몸통.hp = 0;
  if (!mounted) {
    P.carryDowned = down.id;
    down.carriedBy = PLAYER_ID;
  }
  P.horse = { v: 1, x: P.x, y: P.y, day: dayOf(), riding: mounted ? true : undefined };
  const horseAt = pos(P.horse);
  const route = confirm();
  assert.deepEqual(pos(P.horse), mounted ? route.gate : horseAt);
  if (!mounted) assert.deepEqual(pos(down), route.gate);
  G.paused = true;
  drain();
  assert.equal(P.stress, 20);
  assert.ok(!canGiveUpTrip());
}

// 오는 동안 줄어들 배부름이 모자라면 누르지 못한다. 하나라도 더 있으면 살아서 닿는다
for (const spare of [0, 1]) {
  fresh(deep);
  P.arm ??= {} as NonNullable<typeof P.arm>;
  P.full = armFullLoss(tripReturn()!.turns * TURN_MINS) + spare;
  askGiveUpTrip();
  assert.equal(pickChoice('원정 포기'), !!spare);
  if (spare) drain(); else pickLastChoice();
  assert.deepEqual([G.dead, P.stress, P.full], [false, spare ? 20 : 0, spare || P.full]);
}

// 보스가 막아선 돌문 안에서도 원정을 포기할 수 있다 (2027-01-01 사용자 결정)
for (const g of STONE_GATES) {
  fresh([g.gate[0] + 1, g.gate[1] + g.into]);
  G.foes = [{ ...enemy(), x: P.x + 6, y: P.y + 6, gate: g.id }];
  assert.ok(gateHeld(g));
  confirm();
  drain();
  assert.equal(P.stress, 20);
}

fresh();
const mate = follower(), foe = enemy();
[foe.x, foe.y] = pos(P);
G.foes = [foe];
assert.ok(fieldEngage(mate, foe));
assert.ok(!canGiveUpTrip(), '지도 위 주민 전투에 일행이 들어 있다');

fresh();
startCombat([enemy()], '대본', {});
assert.ok(CB && !canGiveUpTrip(), '지도 칸 전투 중');
endCombat('flee');

fresh();
setRowView(() => ({ destroy() {} }));
startDuel(enemy(), null, []);
assert.ok(duelOpen() && !canGiveUpTrip(), '대열 전투 중');
