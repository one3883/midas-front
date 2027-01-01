import assert from 'node:assert/strict';
import { humanAttack, foeAttack, killFoe } from '../src/game/combat/fieldCombat';
import { endFieldBattle, fieldEngage, foeFieldBattle, npcFieldBattle, stepFieldBattles } from '../src/game/combat/fieldRow';
import { duelFighter, duelOpen } from '../src/game/combat/duel';
import { bodyRatio, setRowView } from '../src/game/combat/rowDuel';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Foe, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { guardH, houses, pass, indoor } from '../src/game/map/map';
import { clearLine } from '../src/game/map/path';
import { playerAttack } from '../src/game/player/actions';
import { P } from '../src/game/player/player';
import { cam } from '../src/game/render/screen';
import { loadGame, saveGame } from '../src/game/save';
import { logLines } from '../src/game/ui/log';
import { canWatchFight, closeFightWatch, fightWatchOpen, fightWatchTick, openFightWatch, setWatchView } from '../src/game/ui/fightWatch';
import { isDowned, lostParts } from '../src/game/units/body';
import { makeBadger, makeBear, makeSnake, makeSquirrel, updateFoe } from '../src/game/units/foes';
import { stepNpc } from '../src/game/units/npcAI';
import { mk } from '../src/game/units/people';
import { TWISTED_BODY } from '../src/game/units/twistedBody';
import { stepWorld } from '../src/game/world';
import { cashBodies } from '../src/game/village/bodySpoils';
import { settle } from '../src/game/village/economy';

const saveKey = 'midas-deungjan-v16';
const storage = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
  removeItem: (key: string) => storage.delete(key),
} });

function fixture(jobs: string[], kind: 'tw' | 'bandit' | 'bear' | 'snake' | 'dog', seed: number, count = kind === 'bandit' ? 2 : 1) {
  initVillage();
  seedEvents(seed);
  G.gameSeed = seed;
  P.gone = true;
  G.mins = 720;
  G.tick = 0;
  G.paused = false;
  const captain = G.captain!;
  captain.name = '올리버'; // 여러 번 초기화해도 측정에 같은 경비대장이 선다.
  const crew = jobs.map((job, i) => {
    const n = job === '경비대장' ? captain : G.npcs.filter((n) => n.job === job)[i] ?? mk(job, captain.home, 30, {}, () => 0);
    Object.assign(n, { x: 115 + i, y: 110, dew: false });
    return n;
  });
  const foes: Foe[] = Array.from({ length: count }, (_, i) => {
    const x = 115 + (kind === 'dog' ? i % 2 : i), y = kind === 'dog' && i >= 2 ? 109 : 111;
    if (kind === 'bear') return makeBear(x, y, [0, -1]);
    if (kind === 'snake') return makeSnake(x, y, [0, -1]);
    return {
      kind, name: kind === 'tw' ? '뒤틀린 자' : kind === 'dog' ? '들개' : '도적', x, y,
      ...(kind === 'tw' ? { ...TWISTED_BODY, mat: '철', slow: true, hit: 0.55 }
        : kind === 'dog' ? { hp: 4, max: 4, armor: 0, dmg: 2, hit: 0.4 } : { hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.55 }),
      sleep: 0, sight: 12, aggr: true, desc: '',
    };
  });
  G.npcs = [...crew];
  G.foes = [...foes];
  return { crew, foes };
}

function oldRound(crew: Npc[], foes: Foe[]) {
  const standing = (n: Npc) => G.npcs.includes(n) && !isDowned(n.body);
  for (const n of crew.filter(standing)) {
    const f = foes.find((f) => G.foes.includes(f) && !f.fleeing);
    if (f) humanAttack(n, f);
  }
  for (const f of foes.filter((f) => G.foes.includes(f) && !f.fleeing && (!f.slow || G.tick % 2 === 0))) {
    const n = crew.find(standing);
    if (n) foeAttack(f, n);
  }
}

function measure(round: typeof oldRound, done = () => false) {
  for (const [jobs, kind, count] of [
    [['경비병'], 'tw'], [['경비대장'], 'tw'], [['경비병', '경비병'], 'bandit'], [['헌터'], 'tw'], [['기사'], 'tw'],
    [['숲 사냥꾼'], 'bear'], [['숲 사냥꾼'], 'snake'], [['헌터'], 'bear'], [['경비병'], 'dog', 2], [['경비병', '경비병'], 'dog', 4],
  ] as const) {
    let wins = 0, deaths = 0, minutes = 0, crewHp = 0, foeHp = 0, timedOut = 0;
    for (let seed = 412; seed < 428; seed++) {
      const { crew, foes } = fixture([...jobs], kind, seed, count);
      const opponents = () => foes.filter((f) => G.foes.includes(f) && !f.fleeing);
      const standing = () => crew.filter((n) => G.npcs.includes(n) && !isDowned(n.body));
      let rounds = 0;
      while (rounds < 120 && standing().length && opponents().length && !done()) {
        G.tick++;
        G.mins += 2;
        round(crew, foes);
        rounds++;
      }
      timedOut += Number(rounds === 120);
      wins += Number(!opponents().length);
      deaths += crew.filter((n) => !G.npcs.includes(n)).length;
      minutes += rounds * 2;
      crewHp += crew.reduce((hp, n) => hp + (G.npcs.includes(n) ? bodyRatio(n.body) : 0), 0) / crew.length;
      foeHp += foes.reduce((hp, f) => hp + (G.foes.includes(f) ? f.hp / f.max : 0), 0) / foes.length;
    }
    console.log(jobs.join('+'), kind, count ?? '', { wins, deaths, minutes: minutes / 16, crewHp: +(crewHp * 100 / 16).toFixed(1), foeHp: +(foeHp * 100 / 16).toFixed(1), timedOut });
  }
}

function rowRound(crew: Npc[], foes: Foe[]) {
  if (!G.fieldBattles?.length) {
    for (const n of crew) fieldEngage(n, foes[0]);
    for (const f of foes.slice(1)) fieldEngage(crew[0], f);
  }
  stepFieldBattles();
}

if (process.env.MIDAS_FIELD_BASELINE === '1') {
  measure(oldRound);
  process.exit(0);
}
measure(rowRound, () => G.tick > 0 && !G.fieldBattles?.length);

// 실제 주민·적 턴에 열린 전투가 세계 시간과 함께 돈다.
{
  const { crew: [guard], foes: [foe] } = fixture(['경비병'], 'tw', 412);
  for (let y = 60; y < 170; y++) {
    if (pass(100, y) && pass(101, y) && !indoor(100, y) && !indoor(101, y)) {
      Object.assign(guard, { x: 100, y });
      Object.assign(foe, { x: 101, y });
      break;
    }
  }
  stepNpc(guard, 12);
  const fight = npcFieldBattle(guard)!;
  assert.ok(fight && foeFieldBattle(foe) === fight);
  assert.equal(fight.engine.round, 0);
  const spots = [guard.x, guard.y, foe.x, foe.y];
  stepWorld();
  assert.equal(fight.engine.round, 1);
  assert.deepEqual([guard.x, guard.y, foe.x, foe.y], spots);
  stepFieldBattles();
  assert.equal(fight.engine.round, 1);
}
{
  const { crew: [resident], foes: [foe] } = fixture(['농부'], 'tw', 412);
  assert.equal(fieldEngage(resident, foe), false);
  stepNpc(resident, 12);
  updateFoe(foe, G.tick);
  assert.equal(G.fieldBattles, undefined);
}
{
  const { crew: [hunter], foes: [foe] } = fixture(['헌터'], 'tw', 412);
  const y = Array.from({ length: 100 }, (_, i) => i + 50).find((y) =>
    [100, 101, 102, 103, 104].every((x) => pass(x, y) && !indoor(x, y)))!;
  Object.assign(hunter, { x: 100, y });
  Object.assign(foe, { x: 104, y, sleep: 90 });
  assert.equal(fieldEngage(hunter, foe), false);
  foe.sleep = 0;
  stepNpc(hunter, 12);
  assert.ok(npcFieldBattle(hunter), '헌터는 활이 닿는 네 칸에서 싸움을 연다');
}
{
  const { crew, foes } = fixture(['경비병', '경비병', '기사'], 'bandit', 412);
  assert.ok(fieldEngage(crew[0], foes[0]));
  const first = npcFieldBattle(crew[0])!;
  assert.ok(fieldEngage(crew[2], foes[1]));
  const second = npcFieldBattle(crew[2])!;
  assert.notEqual(first, second);
  assert.ok(fieldEngage(crew[0], foes[1]));
  assert.equal(first.members.length, 2);
  assert.equal(second.members.length, 2);
  G.tick++;
  stepFieldBattles();
  foes[0].fleeing = false; // 첫 차례에 달아날지는 사람 번호에 따른 운이다. 여기서는 싸움 도중에 끼어드는 것만 본다
  assert.ok(fieldEngage(crew[1], foes[0]));
  assert.equal(npcFieldBattle(crew[1]), first);
}
{
  const { crew, foes: [foe] } = fixture(Array(5).fill('경비병'), 'tw', 412);
  for (const n of crew) {
    n.x = foe.x;
    assert.ok(fieldEngage(n, foe));
  }
  assert.equal(foeFieldBattle(foe)?.engine.heroes.length, 4);
  assert.equal(npcFieldBattle(crew[4]), undefined);
}

// 사흘 이슬을 지닌 사람은 대열을 열지 않고 다가가 재운다. 오늘 이미 썼으면 대열로 싸운다.
for (const [job, gap] of [['헌터', 4], ['기사', 3]] as const) {
  const { crew: [n], foes: [foe] } = fixture([job], 'tw', 412);
  const y = Array.from({ length: 100 }, (_, i) => i + 70).find((y) =>
    Array.from({ length: 9 }, (_, i) => 98 + i).every((x) => pass(x, y) && !indoor(x, y)))!;
  Object.assign(n, { x: 100, y, dew: 1 });
  Object.assign(foe, { x: 100 + gap, y });
  for (let i = 0; i < 15 && !foe.sleep; i++) {
    G.tick++;
    G.mins += 2;
    stepNpc(n, 12);
    updateFoe(foe, G.tick);
    assert.equal(G.fieldBattles, undefined);
  }
  assert.ok(foe.sleep > 0, `${job}가 이슬로 재운다`);
  foe.sleep = 0;
  Object.assign(foe, { x: n.x + 1, y: n.y });
  assert.ok(fieldEngage(n, foe));
}

// 들리기만 하는 싸움은 다시 붙어도 적 하나에 한 번만 알린다.
{
  const { crew: [guard], foes: [foe] } = fixture(['경비병'], 'tw', 412);
  P.gone = false;
  Object.assign(P, { x: guard.x + 30, y: guard.y });
  Object.assign(cam, { camX: P.x - 4, camY: P.y - 4, cols: 9, rows: 9 });
  const heard = () => logLines.filter((l) => l.t.includes('무언가 부서지는 소리')).length;
  const before = heard();
  for (let i = 0; i < 3; i++) {
    assert.ok(fieldEngage(guard, foe));
    endFieldBattle(npcFieldBattle(guard));
  }
  assert.equal(heard(), before + 1);
}

function nextRound() {
  G.tick++;
  G.mins += 2;
  stepFieldBattles();
}

function fightSnapshot() {
  return JSON.stringify([
    G.fieldBattles,
    G.npcs.map((n) => [n.id, n.body, n.bodies, n.injuredUntil]),
    G.foes.filter((f) => f.kind === 'tw' || f.kind === 'bandit').map((f) => [f.hp, f.fleeing, f.fieldBattleKey]),
  ]);
}

for (const kind of ['tw', 'bandit'] as const) {
  const { crew: [guard], foes } = fixture(['경비병'], kind, 412);
  const [foe] = foes;
  for (const f of foes) assert.ok(fieldEngage(guard, f));
  nextRound();
  const fight = npcFieldBattle(guard)!;
  assert.ok(fight);
  P.gone = false;
  Object.assign(P, { x: guard.x - 1, y: guard.y });
  Object.assign(cam, { camX: P.x - 4, camY: P.y - 4, cols: 12, rows: 12 });
  let shown = 0;
  setWatchView(({ events }) => {
    shown++;
    assert.ok(events.length && events.every((e) => e.snap.round <= 1));
    return { destroy() {} };
  });
  saveGame();
  const before = storage.get(saveKey)!;
  assert.ok(!before.includes('"snap"'));
  fightWatchTick();
  assert.ok(!fightWatchOpen());
  assert.ok(canWatchFight(guard) && canWatchFight(foe));
  seedEvents(900);
  const expected = eventRandom();
  seedEvents(900);
  openFightWatch(foe);
  assert.ok(fightWatchOpen());
  closeFightWatch();
  assert.equal(shown, 1);
  assert.equal(eventRandom(), expected);
  saveGame();
  assert.equal(storage.get(saveKey), before);

  const snapshots = [];
  while (G.fieldBattles?.length) {
    nextRound();
    snapshots.push(fightSnapshot());
    assert.ok(snapshots.length < 120);
  }
  loadGame();
  assert.ok(G.fieldBattles?.length);
  for (const expected of snapshots) {
    nextRound();
    assert.equal(fightSnapshot(), expected);
  }
  const old = JSON.parse(before);
  delete old.fieldBattles;
  for (const f of old.foes) delete f.fieldBattleKey;
  storage.set(saveKey, JSON.stringify(old));
  loadGame();
  assert.equal(G.fieldBattles, undefined);
}

// 한 점 남은 적이 쓰러지면 몸을 한 번만 셈한다. 이웃이었던 몸은 야망이 의리보다 큰 사람만 가져가고, 제 식구 몸은 두고 간다.
for (const [greedy, kin, mat] of [[true, false, '철'], [false, false, '금'], [true, true, '철'], [true, false, '금']] as const) {
  const { crew: [knight], foes: [foe] } = fixture(['기사'], 'tw', 414);
  foe.hp = 1;
  foe.origin = '릴리';
  foe.originHome = kin ? knight.home : houses.find((h) => h !== knight.home)!;
  foe.mat = mat;
  Object.assign(knight.tr, { 야망: greedy ? 80 : 20, 의리: 50 });
  const took = greedy && !kin;
  fieldEngage(knight, foe);
  for (let i = 0; i < 12 && G.fieldBattles?.length; i++) nextRound();
  assert.ok(!G.foes.includes(foe));
  assert.equal(knight.knots, 0, '핵은 더 나오지 않는다');
  assert.deepEqual(knight.bodies, took ? ['희귀'] : undefined);
  assert.equal(G.corpses.filter((c) => c.kind === 'twisted' && c.name === foe.origin).length, took ? 0 : 1);
  const told = (part: string) => G.rumorFeed.some((r) => r.t.includes(part));
  assert.ok(told('릴리가 결국 뒤틀린 채 죽었대'));
  assert.equal(told('묻을 몸도 없대'), took);
  assert.equal(told('내일 아침 관리가 온다나'), mat === '금' && !took, '가져간 금 몸에는 관리가 오지 않는다');
  assert.ok(!G.rumorFeed.some((r) => /핵/.test(r.t)));
}

// 이름 모를 몸은 누구나 가져간다. 들고 가서 팔면 등급 값을 받고, 옛 저장에 남은 핵은 전처럼 150닢이다.
{
  const { crew: [guard], foes: [foe] } = fixture(['경비병'], 'tw', 416);
  Object.assign(guard.tr, { 야망: 0, 의리: 100 });
  killFoe(foe, guard);
  assert.deepEqual(guard.bodies, ['희귀']);
  saveGame();
  loadGame();
  const n = G.npcs.find((o) => o.id === guard.id)!;
  assert.deepEqual(n.bodies, ['희귀'], '팔기 전의 몸은 저장에 남는다');
  assert.equal(cashBodies(n), 75);
  assert.equal(cashBodies(n), 0, '한 번만 판다');
  const evening = (o: Partial<Npc>) => {
    delete n.bodies;
    n.knots = 0;
    n.home.money = 1000;
    n.home.stonePaidDay = undefined;
    Object.assign(n, o);
    settle();
    return n.home.money;
  };
  const plain = evening({});
  assert.equal(evening({ bodies: ['희귀'] }), plain, '들고 잡화점까지 가기 전에는 돈이 되지 않는다');
  assert.equal(evening({ knots: 1 }) - plain, 150);
}
{
  const { crew: [captain], foes: [foe] } = fixture(['경비대장'], 'bandit', 415);
  G.foes = [foe];
  G.crisis = { kind: 'bandit', untilDay: 1, reason: '', goods: [] };
  foe.hp = 1;
  fieldEngage(captain, foe);
  nextRound();
  assert.ok(!G.foes.includes(foe));
  assert.equal(G.crisis, null);
}

// 직접 만든 주민을 죽음의 문턱에 세워도 세계에서는 크게 다친다.
{
  const { crew: [captain], foes: [foe] } = fixture(['경비대장'], 'tw', 412);
  fieldEngage(captain, foe);
  const unit = npcFieldBattle(captain)!.engine.heroes[0];
  Object.assign(unit, { hp: 0, door: true, stress: 200 });
  unit.dots.push({ kind: 'dread', n: 1, turns: 1 });
  nextRound();
  assert.ok(G.npcs.includes(captain));
  assert.equal(captain.body.몸통.hp, 1);
  assert.deepEqual(lostParts(captain.body), []);
}

// 짐승과 대열을 이루는 직업, 무리 크기, 같은 종류만 합류하는 규칙.
for (const [jobs, kind, count] of [
  [['숲 사냥꾼'], 'bear', 1], [['숲 사냥꾼'], 'snake', 1], [['경비병', '경비병'], 'dog', 4], [['상단 호위'], 'bandit', 1],
] as const) {
  const { crew, foes } = fixture([...jobs], kind, 412, count);
  for (const n of crew) assert.ok(fieldEngage(n, foes[0]));
  for (const f of foes.slice(1)) assert.ok(fieldEngage(crew[0], f));
  const b = foeFieldBattle(foes[0])!;
  assert.deepEqual([b.engine.heroes.length, b.engine.foes.length], [crew.length, count]);
  const [f] = foes;
  const other = kind === 'bear' ? { ...f, kind: 'dog' as const, fieldBattleKey: undefined } : makeBear(f.x, f.y, [0, -1]);
  G.foes.push(other);
  assert.equal(fieldEngage(crew[0], other), false);
  assert.equal(foeFieldBattle(other), undefined);
}
{
  const { crew: [n], foes: [tw] } = fixture(['경비병'], 'tw', 412);
  const dog = { ...tw, kind: 'dog' as const };
  G.foes.push(dog);
  assert.ok(fieldEngage(n, tw));
  assert.equal(fieldEngage(n, dog), false);
}

{
  const { crew: [hunter], foes: [bear] } = fixture(['숲 사냥꾼'], 'bear', 412);
  const outdoors = (x: number, y: number) => pass(x, y) && !indoor(x, y);
  const points = Array.from({ length: 90 * 90 }, (_, i) => [60 + i % 90, 60 + Math.floor(i / 90)] as const);
  const [x, y] = points.find(([x, y]) => outdoors(x, y) && outdoors(x + 4, y) && clearLine(x, y, x + 4, y))!;
  const [wx, wy] = points.find(([x, y]) => outdoors(x, y) && outdoors(x + 4, y) && !clearLine(x, y, x + 4, y))!;
  Object.assign(hunter, { x: wx, y: wy });
  Object.assign(bear, { x: wx + 4, y: wy });
  assert.equal(fieldEngage(hunter, bear), false);
  [hunter.x, hunter.y] = guardH.floors[0];
  [bear.x, bear.y] = guardH.floors.find(([x, y]) => y === hunter.y && Math.abs(x - hunter.x) >= 2 && Math.abs(x - hunter.x) <= 4)!;
  assert.equal(fieldEngage(hunter, bear), false, '실내 네 칸에서는 활로 열지 않는다');
  Object.assign(hunter, { x, y });
  Object.assign(bear, { x: x + 4, y });
  for (const props of [{ sleep: 1 }, { fleeing: true }, { post: 'yard' }, { follow: true }]) {
    Object.assign(bear, props);
    assert.equal(fieldEngage(hunter, bear), false);
    Object.assign(bear, { sleep: 0, fleeing: false, post: undefined, follow: false });
  }
  assert.equal(fieldEngage(hunter, makeBadger(x + 1, y, [-1, 0])), false);
  assert.equal(fieldEngage(hunter, makeSquirrel(x + 1, y, [-1, 0])), false);
  stepNpc(hunter, 12);
  assert.ok(npcFieldBattle(hunter), '숲 사냥꾼이 네 칸에서 교전한다');
  assert.ok(bear.hunters?.includes(hunter.id));
}

// 안 보이는 곳의 무리 싸움은 소리로 한 번만 알려진다.
{
  const { crew: [guard], foes } = fixture(['경비병'], 'dog', 412, 4);
  const view = { ...cam };
  Object.assign(P, { gone: false, x: guard.x + 40, y: guard.y });
  Object.assign(cam, { camX: P.x - 4, camY: P.y - 4, cols: 9, rows: 9 });
  logLines.length = 0;
  for (const f of foes) assert.ok(fieldEngage(guard, f));
  assert.equal(logLines.filter((r) => r.t.includes('개 짖는 소리')).length, 1);
  Object.assign(cam, view);
}

{
  const { crew: [farmer], foes: [bear] } = fixture(['농부'], 'bear', 412);
  bear.hit = 1;
  bear.facing = [0, -1];
  const before = JSON.stringify(farmer.body);
  updateFoe(bear, G.tick);
  assert.equal(G.fieldBattles, undefined);
  assert.notEqual(JSON.stringify(farmer.body), before);
}

{
  const { crew: [hunter], foes: [bear] } = fixture(['숲 사냥꾼'], 'bear', 412);
  const { x, y } = hunter;
  bear.hunters = [hunter.id];
  assert.ok(fieldEngage(hunter, bear));
  const fight = npcFieldBattle(hunter)!;
  hunter.body.몸통.hp = 6;
  fight.engine.outcome = 'fled';
  nextRound();
  assert.ok(hunter.fieldRetreat && !G.fieldBattles);
  for (let i = 0; i < 4; i++) {
    Object.assign(hunter, { x, y, key: 'hurt' });
    stepNpc(hunter, 12);
    assert.equal(fieldEngage(hunter, bear), false);
    assert.ok(hunter.fieldRetreat);
  }
  hunter.body.몸통.hp = hunter.body.몸통.max;
  Object.assign(hunter, { x, y, key: 'hurt' });
  stepNpc(hunter, 12);
  assert.equal(hunter.fieldRetreat, undefined);
  assert.ok(npcFieldBattle(hunter));
  assert.deepEqual(bear.hunters, [hunter.id]);
}

{
  const { crew: [hunter], foes: [bear] } = fixture(['숲 사냥꾼'], 'bear', 412);
  G.crisis = { kind: 'bear', untilDay: 1, reason: '', goods: [] };
  const house = hunter.home, money = house.money, earned = house.dailyEarned ?? 0;
  logLines.length = 0;
  assert.ok(fieldEngage(hunter, bear));
  const fight = npcFieldBattle(hunter)!;
  const [target] = fight.engine.foes;
  target.hp = 0;
  target.corpse = 2;
  fight.engine.slain[target.id] = fight.engine.heroes[0].id;
  nextRound();
  nextRound();
  assert.ok(!G.foes.includes(bear) && !G.crisis);
  assert.equal(house.money, money + 4);
  assert.equal(house.dailyEarned, earned + 4);
  assert.equal(G.recent.filter((r) => r.kind === 'crisisSolved' && r.crisis === 'bear').length, 1);
  assert.ok(!logLines.some((r) => r.t.includes('쓰러뜨렸다') || r.t.includes('사냥길이 다시 열렸다')));
}

// 주인공이 공격하면 그때의 적 체력을 가진 같은 전투원을 이어받는다.
{
  const { crew: [guard], foes: [foe] } = fixture(['경비병'], 'tw', 412);
  foe.hp = 35;
  fieldEngage(guard, foe);
  nextRound();
  const field = foeFieldBattle(foe)!;
  const [fighter] = field.engine.foes;
  const hp = fighter.hp;
  P.gone = false;
  Object.assign(P, { x: foe.x - 1, y: foe.y });
  setRowView(() => ({ destroy() {} }));
  playerAttack(foe);
  assert.equal(G.fieldBattles, undefined);
  assert.ok(duelOpen());
  const opponent = duelFighter(foe)!;
  assert.equal(opponent, fighter);
  assert.equal(opponent.hp, hp);
}

console.log('마을 대열 전투 확인');
