import { PLAYER_ID } from '../src/game/units/thoughts';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { canFlee, act, actor, autoAct, drain, resumeBattle, type Outcome } from '../src/game/battle-dd/engine';
import { defaultMelee } from '../src/game/combat/attacks';
import { CB, checkEnd, combatSides, earlyAllyOnly, hit, JOIN_RANGE, startCombat } from '../src/game/combat/combat';
import { duelOpen, joinFieldDuel } from '../src/game/combat/duel';
import { endFieldBattle, fieldEngage, foeFieldBattle, stepFieldBattles, type FieldBattle } from '../src/game/combat/fieldRow';
import { hurtBody, makeRowDuel, setRowView, type RowDuel } from '../src/game/combat/rowDuel';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { dayOf } from '../src/game/core/time';
import { beginTurn } from '../src/game/core/turn';
import type { FamilyRelic, Foe } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { guardH, indoor, insideTownWalls, pass } from '../src/game/map/map';
import { attackCommand, canStep, move, playerAttack } from '../src/game/player/actions';
import { PLAYER_STEP_MS } from '../src/game/rules/movement';
import { cheb } from '../src/game/map/path';
import { P } from '../src/game/player/player';
import { MAX_STAMINA } from '../src/game/player/stamina';
import { cam } from '../src/game/render/screen';
import { RELIC_ARM_WEAR, RELIC_MAX, RELIC_WEAR } from '../src/game/rules/relicWear';
import { loadGame, saveGame } from '../src/game/save';
import { canJoinFight, closeFightWatch, fightWatchOpen, joinFight, openFightWatch, setWatchView } from '../src/game/ui/fightWatch';
import { logLines } from '../src/game/ui/log';
import { panel } from '../src/game/ui/panels';
import { lostParts } from '../src/game/units/body';
import { attitudeOf, canSee, checkDiscovery } from '../src/game/units/awareness';
import { makeBadger, makeBear, makeMoose, makeSquirrel, updateFoe } from '../src/game/units/foes';
import { mk } from '../src/game/units/people';
import { TWISTED_BODY } from '../src/game/units/twistedBody';

const KEY = 'midas-deungjan-v16';
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => store.set(key, value),
  removeItem: (key: string) => store.delete(key),
} });
let opened: RowDuel, done: (battle: RowDuel['battle']) => void;
setWatchView(() => ({ destroy() {} }));
setRowView((row, onDone) => {
  opened = row;
  done = () => onDone();
  return { destroy() {} };
});

function resident(job: string, name: string) {
  return mk(job, guardH, 30, { name }, () => 0);
}

function fixture(jobs = ['헌터'], foeCount = 1, start = true) {
  initVillage();
  seedEvents(412);
  G.gameSeed = 412;
  G.mins = 10 * 60 + 10;
  G.tick = 0;
  G.paused = false;
  G.crisis = null;
  const [x, y] = Array.from({ length: 100 }, (_, i) => [100, 50 + i] as const).find(([x, y]) =>
    [-1, 0, 1, 2].every((dx) => [-1, 0, 1].every((dy) => pass(x + dx, y + dy) && !indoor(x + dx, y + dy))))!;
  Object.assign(P, { x: x + 1, y: y + 1, name: '시험 주인공', gender: 'M', story: 'main', gone: false, stress: 31, stamina: MAX_STAMINA, form: 'human', wantedLevel: 0 });
  Object.assign(cam, { camX: x - 20, camY: y - 20, cols: 40, rows: 40 });
  const crew = jobs.map((job, i) => Object.assign(resident(job, `시험 ${i}`), { x: x - 1 + i % 2, y: y - Number(i >= 2), dew: false }));
  const foes = Array.from({ length: foeCount }, (_, i): Foe => ({
    kind: 'tw', name: '뒤틀린 자', x, y: y + i, ...TWISTED_BODY, mat: '철', aggr: true, hit: 0.55, sleep: 0, sight: 6, desc: '',
  }));
  G.npcs = crew.slice();
  G.foes = foes.slice();
  if (start) {
    for (const n of crew) assert.ok(fieldEngage(n, foes[0]));
    for (const f of foes.slice(1)) assert.ok(fieldEngage(crew[0], f));
  }
  return { crew, foes, fight: foeFieldBattle(foes[0])! };
}

function nextRound() {
  G.tick++;
  G.mins += 2;
  stepFieldBattles();
}

function finish(outcome: Outcome, extraRounds = 0) {
  opened.battle.outcome = outcome;
  opened.battle.round += extraRounds;
  done(opened.battle);
  assert.equal(duelOpen(), false);
  assert.equal(G.fieldBattles, undefined);
  assert.ok(G.foes.every((f) => !f.fieldBattleKey));
}

function oldNumbering(b: FieldBattle) {
  // 같은 선수로 아직 한 라운드도 돌지 않은 v16 저장을 만든다.
  for (const m of b.members.filter((m) => typeof m.ref === 'number')) {
    const u = b.engine.heroes.find((u) => u.id === m.unit)!;
    m.unit = u.id = `hero${Number(u.id.slice(4)) - 1}`;
  }
  b.nextHero--;
}

function withoutJoining(legacy: boolean) {
  const { crew: [n], fight } = fixture();
  if (legacy) oldNumbering(fight);
  const results = [];
  for (let i = 0; i < 3 && G.fieldBattles; i++) {
    nextRound();
    if (!legacy) { openFightWatch(n); closeFightWatch(); }
    results.push(structuredClone([
      fight.engine.rng, fight.engine.round, fight.engine.outcome,
      [...fight.engine.heroes, ...fight.engine.foes].map((u) => [u.hp, u.stress, u.used, u.dots]),
      G.npcs.map((x) => x.body), G.foes.map((f) => f.hp),
    ]));
  }
  return JSON.stringify([results, eventRandom()]);
}
assert.equal(withoutJoining(true), withoutJoining(false));

{
  const { crew: [hunter], foes: [foe], fight } = fixture();
  nextRound();
  nextRound();
  assert.equal(fight.engine.round, 2);
  assert.ok(earlyAllyOnly() && !combatSides([foe]).allies.includes(hunter));
  const engine = fight.engine, [hunterUnit] = engine.heroes, [foeUnit] = engine.foes;
  Object.assign(hunterUnit, { hp: 1, door: true, stress: 51, mark: 2, savedBy: undefined });
  hunterUnit.dots.push({ kind: 'bleed', n: 1, turns: 2 });
  hunterUnit.used['arm:x'] = 1;
  hunterUnit.buffs.push({ buff: { stunRes: 5 }, turns: 2, from: 'skill' });
  const state = (u: typeof hunterUnit) => JSON.stringify([u.id, u.hp, u.stress, u.door, u.dots, u.used, u.buffs, u.mark]);
  const before = [state(hunterUnit), state(foeUnit), engine.rng];
  const standard = makeRowDuel(foe, [], [], null);
  P.inv.push({ id: 'bread', n: 1 });
  const time = G.mins;
  openFightWatch(foe);
  closeFightWatch();
  assert.ok(canJoinFight(hunter));
  assert.ok(canFlee(engine), '주민끼리의 싸움은 물러날 수 있다');
  joinFight(hunter);
  assert.equal(opened.battle, engine);
  assert.equal(opened.mates[0].ref, hunter);
  assert.equal(opened.mates[0].unit, hunterUnit);
  assert.equal(opened.foes[0].unit, foeUnit);
  assert.deepEqual([state(hunterUnit), state(foeUnit), engine.rng], before);
  assert.equal(opened.joinedAfter, 2);
  assert.equal(opened.battle.round, 2);
  assert.equal(opened.battle.worldRounds, undefined);
  assert.ok(canFlee(engine), '주인공이 끼어든 뒤에도 물러날 수 있다');
  assert.equal(opened.hero.stress, P.stress);
  assert.deepEqual(opened.hero.profile, standard.hero.profile);
  assert.equal(G.mins, time);
  if (foe.life) foe.life.humanName = '';
  const feed = () => engine.talk!.offers(engine, foeUnit, 'bread').find((o) => o.id === 'feed');
  assert.ok(feed()?.why?.includes('3라운드'));
  resumeBattle(engine);
  assert.equal(engine.round, 3);
  assert.equal(feed()!.why, undefined);
  assert.ok(engine.turn || engine.ask || engine.outcome);
  finish('fled');
}

// 지도에서 입은 상처와 이미 닳은 유물은 이어받기 전에 한 번만 센다.
{
  const { crew: [guard], foes: [foe] } = fixture(['경비병'], 1, false);
  const relic: FamilyRelic = {
    origin: { id: -10, name: '시험', day: dayOf() }, homeId: guardH.id, grade: '영웅', habit: 'loyal',
    grudges: [], grievance: 'family', gear: { key: 'arm:body:-10', of: 'spear', grade: '영웅', rank: 3 },
    state: { kind: 'held', makerId: guard.id, holderId: guard.id },
  };
  G.familyRelics.push(relic);
  fieldEngage(guard, foe);
  const field = foeFieldBattle(foe)!;
  const [unit] = field.engine.heroes;
  const K = 'arm:arm:body:-10';
  unit.used[K] = 1;
  nextRound();
  const uses = unit.used[K];
  assert.ok(uses >= 1);
  assert.equal(relic.gear!.dur, RELIC_MAX - Math.ceil(RELIC_ARM_WEAR * uses));
  hurtBody(guard.body, 0.1);
  const body = structuredClone(guard.body);
  const hp = unit.hp, mins = G.mins, stamina = P.stamina;
  joinFight(guard);
  assert.ok(unit.hp < hp);
  assert.equal(opened.mates[0].from, unit.hp / unit.max);
  unit.used[K]++;
  finish('fled', 1);
  assert.deepEqual(guard.body, body);
  assert.equal(relic.gear!.dur, RELIC_MAX - Math.ceil(RELIC_ARM_WEAR * (uses + 1)));
  assert.equal(G.mins, mins + 2);
  assert.equal(P.stamina, stamina - Math.round(MAX_STAMINA * 2 / 100));
  assert.deepEqual(lostParts(guard.body), []);
}

// 저장 중이던 옛 싸움은 재질 갑옷을 그대로 두고 새 마모 규칙으로 이어지고 지난 라운드는 다시 청구하지 않는다.
{
  const { crew: [guard], foes: [foe] } = fixture(['경비병'], 1, false);
  guard.relicArms = [{ key: 'old', of: 'spear', grade: '영웅', rank: 3, dur: 95 }];
  assert.ok(fieldEngage(guard, foe));
  const { engine, members } = foeFieldBattle(foe)!;
  const [hero] = engine.heroes, [enemy] = engine.foes;
  enemy.profile.prot = 80;
  Object.assign(enemy.profile.foe!, { shell: true });
  const legacy = hero.arms!.find((a) => a.id === 'old')!;
  legacy.wear = RELIC_WEAR;
  legacy.dur = RELIC_MAX;
  hero.used['arm:old'] = 1;
  members[0].relic = 1;
  saveGame();
  loadGame();
  const restored = G.fieldBattles![0], restoredHero = restored.engine.heroes[0], restoredEnemy = restored.engine.foes[0];
  assert.deepEqual([restoredEnemy.profile.prot, restoredEnemy.profile.foe!.shell, restoredHero.arms![1].fresh.profile.power], [80, true, true]);
  assert.deepEqual([restoredHero.arms![1].dur, restoredHero.arms![1].wear, restoredHero.used['arm:old'], restored.members[0].relic],
    [95, RELIC_ARM_WEAR, undefined, undefined]);
  assert.equal(G.npcs.find((n) => n.id === guard.id)!.relicArms![0].dur, 95);
}

function joinBy(action: 'card' | 'attack' | 'watch') {
  const { crew: [n], foes: [foe] } = fixture();
  nextRound();
  saveGame();
  const saved = store.get(KEY);
  let watchJoin: (() => void) | undefined;
  setWatchView((w) => { watchJoin = w.onJoin; return { destroy() {} }; });
  openFightWatch(n);
  assert.ok(watchJoin && fightWatchOpen());
  closeFightWatch();
  saveGame();
  assert.equal(store.get(KEY), saved);
  if (action === 'card') joinFight(n);
  else if (action === 'attack') playerAttack(foe);
  else { openFightWatch(n); watchJoin!(); }
  assert.ok(duelOpen() && !fightWatchOpen());
  saveGame();
  assert.equal(store.get(KEY), saved, '전투 화면에서 저장하더라도 옛 판과 새 판을 함께 저장하지 않는다');
  loadGame();
  assert.equal(G.fieldBattles, undefined, '전투 화면에서 불러와도 지도 판을 되살리지 않는다');
  const { talk, ...engine } = opened.battle;
  assert.ok(talk?.who === opened.hero.id);
  const state = JSON.stringify([engine, eventRandom()]);
  finish('fled');
  return state;
}
const byCard = joinBy('card');
assert.equal(joinBy('attack'), byCard);
assert.equal(joinBy('watch'), byCard);

{
  const { crew: [n], foes: [foe], fight } = fixture();
  Object.assign(P, { x: foe.x + JOIN_RANGE + 1, y: foe.y });
  assert.equal(canJoinFight(n), false);
  P.x = foe.x + 1;
  const camWas = { ...cam };
  Object.assign(cam, { camX: 0, camY: 0, cols: 1, rows: 1 });
  assert.equal(canJoinFight(n), false);
  Object.assign(cam, camWas);
  n.attitude = '적대';
  assert.equal(canJoinFight(n), false);
  n.attitude = '중립';
  n.arrest = true;
  assert.equal(canJoinFight(n), false);
  n.arrest = false;
  P.form = 'twisted';
  assert.equal(canJoinFight(n), false);
  P.form = 'human';
  P.spectator = true;
  assert.equal(canJoinFight(n), false);
  P.spectator = undefined;
  panel.kind = 'bag';
  assert.equal(canJoinFight(n), false);
  panel.kind = null;
  assert.ok(canJoinFight(n));
  beginTurn((function* () { endFieldBattle(fight); yield; })());
  joinFieldDuel(fight);
  assert.equal(duelOpen(), false);
}

{
  const { crew: [n], foes: [foe], fight } = fixture(Array(4).fill('경비병'));
  const start = logLines.length;
  joinFight(n);
  playerAttack(foe);
  assert.equal(duelOpen(), false);
  assert.equal(foeFieldBattle(foe), fight);
  assert.equal(logLines.slice(start).filter((l) => l.t === '엉겨 싸우고 있어 끼어들 틈이 없다.').length, 2);
}

{
  const { crew: [n], foes: [foe] } = fixture();
  n.attitude = '적대';
  const old = foeFieldBattle(foe)!.engine;
  playerAttack(foe);
  assert.ok(duelOpen());
  assert.notEqual(opened.battle, old);
  assert.equal(opened.joinedAfter, undefined);
  finish('fled');
}

{
  const { crew: [n], foes: [foe], fight } = fixture();
  oldNumbering(fight);
  nextRound();
  saveGame();
  loadGame();
  const f = G.foes.find((f) => f.fieldBattleKey === foe.fieldBattleKey)!;
  const loaded = foeFieldBattle(f)!;
  const [old] = loaded.engine.heroes;
  assert.equal(old.id, 'hero0');
  const mate = resident('학생', '시험 동료');
  Object.assign(mate, { x: P.x + 1, y: P.y, follow: true, mateDay: dayOf(), attitude: '우호' });
  joinFight(f);
  assert.equal(opened.battle, loaded.engine);
  assert.equal(opened.mates[0].unit, old);
  assert.equal(opened.mates[0].ref, G.npcs.find((x) => x.id === n.id));
  assert.ok(opened.mates.some((m) => m.ref === mate));
  assert.notEqual(opened.hero.id, old.id);
  assert.equal(opened.battle.talk?.who, opened.hero.id);
  finish('fled');
}

// 먼저 끝난 적은 주민 몫이다. 남은 적의 굳은 몸만 주인공이 받는다.
{
  const { crew: [n], foes: [first, second], fight } = fixture(['경비병'], 2);
  first.origin = '시험 대상';
  first.originHome = n.home; // 제 집 식구였다: 이긴 주민은 몸을 두고 간다
  const [dead] = fight.engine.foes;
  dead.hp = 0;
  dead.corpse = 2;
  fight.engine.slain[dead.id] = fight.engine.heroes[0].id;
  nextRound();
  assert.ok(!G.foes.includes(first) && G.foes.includes(second));
  assert.equal(n.bodies, undefined);
  const bodies = G.corpses.filter((c) => c.name === first.origin).length;
  assert.equal(bodies, 1);
  joinFight(second);
  assert.deepEqual(opened.foes.map((s) => s.ref), [second]);
  const [remaining] = opened.foes;
  opened.battle.slain[remaining.unit.id] = opened.hero.id;
  finish('win', 1);
  assert.equal(n.bodies, undefined);
  assert.equal((G.storeRelics ?? []).filter((r) => r.body && r.state.kind === 'raw' && r.state.owner === PLAYER_ID).length, 1, '내가 쓰러뜨린 것만 굳은 몸으로 얻는다');
  assert.equal(G.corpses.filter((c) => c.name === first.origin).length, bodies);
  assert.ok(!G.foes.includes(second));
}

{
  const { crew: [n], foes: [foe] } = fixture(['경비병'], 1, false);
  foe.kind = 'bandit';
  G.crisis = { kind: 'bandit', untilDay: dayOf() + 1, reason: '', goods: [] };
  assert.ok(fieldEngage(n, foe));
  joinFight(foe);
  const [slot] = opened.foes;
  assert.ok(opened.battle.talk!.offers(opened.battle, slot.unit).some((o) => o.id === 'silver'));
  opened.battle.slain[slot.unit.id] = opened.hero.id;
  const before = G.money;
  finish('win', 1);
  const loot = G.money - before;
  assert.ok(loot >= 10 && loot <= 29, `도적 한 명의 전리품 ${loot}`);
  assert.equal(G.crisis, null);
}

{
  const { crew: [ordinary, crafted], foes: [foe] } = fixture(['경비병', '경비대장']);
  crafted.name = '올리버';
  joinFight(foe);
  opened.battle.heroes = [opened.hero];
  finish('win', 1);
  assert.ok(!G.npcs.includes(ordinary) && G.npcs.includes(crafted));
  assert.equal(crafted.body.몸통.hp, 0);
  assert.deepEqual(lostParts(crafted.body).filter((p) => p !== '몸통' && p !== '머리'), []);
}

{
  const { foes: [foe] } = fixture();
  joinFight(foe);
  const before = [P.x, P.y];
  opened.battle.heroes = opened.battle.heroes.filter((u) => u !== opened.hero);
  finish('lose', 1);
  assert.notDeepEqual([P.x, P.y], before);
  assert.deepEqual(lostParts(P.body), []);
}

// 긴장이 높아도 보통 전투와 같은 값으로 들어서고, 성 안에서 오른팔을 감추면 똑같이 알린다.
{
  const { crew: [n], foes: [foe] } = fixture(['경비병'], 1, false);
  foe.kind = 'bandit';
  const [x, y] = Array.from({ length: 60 * 60 }, (_, i) => [90 + i % 60, 100 + Math.floor(i / 60)] as const).find(([x, y]) =>
    [-1, 0, 1].every((dx) => pass(x + dx, y) && !indoor(x + dx, y)))!;
  Object.assign(n, { x: x - 1, y });
  Object.assign(foe, { x, y });
  Object.assign(P, { x: x + 1, y });
  Object.assign(cam, { camX: x - 20, camY: y - 20 });
  assert.ok(insideTownWalls(x, y) && fieldEngage(n, foe));
  Object.assign(P, { stress: 190, arm: { hunger: 0 } });
  const start = logLines.length;
  joinFight(foe);
  assert.equal(opened.hero.stress, 99);
  assert.equal(logLines.slice(start).filter((l) => l.t.includes('오른팔을 감추고')).length, 1);
  finish('fled');
  assert.equal(P.stress, 190);
  P.arm = undefined;
}

// 어느 라운드에 끼어들어도 끝까지 싸울 수 있고, 뒤에 판이 남지 않는다.
for (let rounds = 0; rounds < 4; rounds++) for (let seed = 0; seed < 8; seed++) {
  const { foes: [foe], fight } = fixture(['경비병', '헌터'], 2);
  fight.engine.rng += seed * 7919;
  for (let i = 0; i < rounds && G.fieldBattles; i++) nextRound();
  if (!G.fieldBattles || !G.foes.length) continue;
  joinFight(G.foes.includes(foe) ? foe : G.foes[0]);
  assert.ok(duelOpen());
  const b = opened.battle, mins = G.mins;
  resumeBattle(b);
  for (let i = 0; i < 3000 && !b.outcome; i++) autoAct(b);
  drain(b);
  assert.ok(b.outcome, `${rounds}라운드 뒤 합류한 판이 끝나지 않는다`);
  const fought = b.round - opened.joinedAfter!, fell = !b.heroes.includes(opened.hero);
  done(b);
  assert.equal(duelOpen(), false);
  assert.equal(G.fieldBattles, undefined);
  if (!fell) assert.equal(G.mins, mins + fought * 2);
  assert.ok(G.foes.every((f) => !f.fieldBattleKey && f.hp > 0));
}

// 새 대열에서도 짐승의 구경과 v16 저장, 먹이·겁주기, 전리품을 기존 대열 규칙으로 처리한다.
for (const feed of [true, false]) {
  const { crew: [hunter], foes: [spot] } = fixture(['숲 사냥꾼'], 1, false);
  const bear = makeBear(spot.x, spot.y, [0, -1]);
  G.foes = [bear];
  assert.ok(fieldEngage(hunter, bear));
  nextRound();
  saveGame();
  const saved = store.get(KEY)!;
  loadGame();
  const target = G.foes.find((f) => f.fieldBattleKey === bear.fieldBattleKey)!;
  const b = foeFieldBattle(target)!.engine;
  assert.deepEqual(b, JSON.parse(saved).fieldBattles[0].engine);
  P.inv.push({ id: 'meat', n: 1 }, { id: 'torch', n: 1 });
  setWatchView((w) => {
    assert.ok(w.onJoin && w.events[0].snap.foes[0].profile.name === target.name);
    return { destroy() {} };
  });
  openFightWatch(target);
  assert.ok(fightWatchOpen());
  closeFightWatch();
  joinFight(target);
  assert.equal(opened.battle, b);
  const [slot] = opened.foes;
  assert.ok(b.talk!.offers(b, slot.unit).some((o) => o.id === 'torch'));
  if (feed) {
    b.round = 3;
    b.turn = opened.hero.id;
    assert.equal(actor(b), opened.hero);
    const meat = P.inv.find((s) => s.id === 'meat')!.n;
    assert.ok(act(b, { kind: 'talk', target: slot.unit.id, offer: 'feed', item: 'meat' }));
    assert.equal(b.left[slot.unit.id], 'calm');
    finish('win');
    assert.equal(P.inv.find((s) => s.id === 'meat')?.n ?? 0, meat - 1);
  } else {
    const count = (id: string) => P.inv.find((s) => s.id === id)?.n ?? 0;
    const meat = count('meat'), hide = count('hide');
    b.slain[slot.unit.id] = opened.hero.id;
    finish('win', 1);
    assert.equal(count('meat'), meat + 2);
    assert.equal(count('hide'), hide + 1);
  }
}

// 대열로 옮기지 않은 길도 실제 지도 전투의 공격과 종료를 사용한다.
for (const kind of ['bear', 'bandit', 'tw'] as const) {
  const { foes: [spot] } = fixture([], 1, false);
  const foe = kind === 'bear' ? makeBear(spot.x, spot.y, [-1, 0])
    : { ...spot, kind };
  G.foes = [foe];
  P.form = 'twisted';
  Object.assign(P, { x: foe.x - 1, y: foe.y });
  foe.hp = 1;
  startCombat([foe], '선제공격');
  const state = CB!;
  assert.ok(state && !duelOpen(), kind);
  const target = state.fighters.find((u) => u.ref === foe)!;
  target.status.sleep = 1;
  const attack = defaultMelee(state.pc)!;
  hit(state.pc, attack, target);
  assert.ok(checkEnd(), kind);
  assert.equal(CB, null);
  assert.ok(!G.foes.includes(foe), kind);
}

// 오소리·다람쥐는 주인공과 싸움이 걸리지 않는다 (2026-12-30 사용자 결정). 사람 몸이든 뒤틀린 몸이든 같다
for (const make of [makeBadger, makeSquirrel]) for (const form of ['human', 'twisted'] as const) {
  const { foes: [spot] } = fixture([], 1, false);
  const small = make(spot.x, spot.y, [-1, 0]);
  G.foes = [small];
  Object.assign(P, { x: small.x - 1, y: small.y, form });
  const calm = (why: string) => assert.ok(!CB && !duelOpen() && !G.paused && small.hp === small.max, `${small.name}: ${why}`);
  startCombat([small], '발견');
  playerAttack(small);
  G.sel = small;
  attackCommand();
  calm('먼저 때려도 싸움이 열리지 않는다');
  G.sel = null;
  small.provoked = true; // 옛 저장에서 이미 성난 짐승
  checkDiscovery();
  updateFoe(small, 0);
  calm('성나 있어도 주인공에게 덤비지 않는다');
  assert.notEqual(small.targetKey, 'P');
  small.provoked = false;
  const { x, y } = P;
  [small.x, small.y] = [x + 1, y];
  if (!canStep()) await wait(PLAYER_STEP_MS); // 앞 사례의 걸음 박자가 끝난 뒤 길 막힘을 확인한다
  assert.ok(canStep());
  move(1, 0);
  calm('부딪혀도 싸움이 열리지 않는다');
  assert.deepEqual([P.x, P.y], [x + 1, y], '길을 막지 않고 지나간다');
  // 곁의 큰사슴과 싸워도 끼어들지 않는다
  const moose = makeMoose(P.x + 1, P.y, [-1, 0]);
  G.foes = [moose, small];
  assert.deepEqual(combatSides([moose]).enemies, [moose]);
}

// 떠도는 적은 보자마자 싸움을 열지 않고, 쫓아와 옆 칸에 닿아야 연다 (2026-12-30 사용자 결정). 제자리를 지키는 적은 전처럼 보면 연다
{
  const stage = (over: Partial<Foe> = {}) => {
    fixture([], 1, false);
    const bear = Object.assign(makeBear(P.x, P.y - 6, [0, 1]), over);
    G.foes = [bear];
    G.sel = null;
    G.mins = 1440 + 12 * 60; // 낮: 곰은 여덟 칸을 본다
    assert.ok(canSee(bear, P) && attitudeOf(bear) === '적대', '여섯 칸 앞에서 이미 주인공을 보고 있다');
    checkDiscovery();
    return bear;
  };
  const bear = stage();
  assert.ok(!duelOpen(), '보기만 해서는 싸움이 열리지 않는다');
  const gaps = [cheb(bear, P)];
  for (let k = 1; k < 30 && !duelOpen(); k++) {
    updateFoe(bear, k);
    checkDiscovery();
    gaps.push(cheb(bear, P));
  }
  assert.ok(duelOpen(), '쫓아와 닿으면 싸움이 열린다');
  assert.equal(gaps.at(-1), 1);
  assert.ok(gaps.every((d, i) => !i || d <= gaps[i - 1]), `한 칸씩 다가온다 ${gaps}`);
  finish('win');
  stage({ dungeon: 0 });
  assert.ok(duelOpen(), '회관 던전의 적은 전처럼 보면 연다');
  finish('win');
}


// 벌어진 싸움에 끼어들 때도 함께 다니는 사람끼리는 정해 둔 순서로 선다
for (const heroFirst of [true, false]) {
  const { crew: [fighting], fight } = fixture(['경비병']);
  const mate = Object.assign(resident('헌터', '시험 동료'), { x: P.x + 1, y: P.y });
  for (const n of [fighting, mate]) Object.assign(n, { follow: true, mateDay: dayOf(), attitude: '우호' });
  const order = heroFirst ? [PLAYER_ID, mate.id, fighting.id] : [fighting.id, mate.id, PLAYER_ID];
  P.rowOrder = order;
  assert.ok(joinFieldDuel(fight) && duelOpen());
  const idOf = (u: (typeof opened.battle.heroes)[number]) => { const ref = opened.mates.find((m) => m.unit === u)?.ref; return ref ? (ref as typeof mate).id : PLAYER_ID; };
  assert.deepEqual(opened.battle.heroes.map(idOf), order);
  finish('win');
  P.rowOrder = undefined;
}

console.log('마을 대열 합류 확인');
