// 마을 싸움을 대열 전투로 여는 이음새 테스트 (src/game/combat/rowDuel.ts, docs/combat.md 10장).
// 세계 → 판 → 세계가 맞는지, 말 걸기와 생포가 살아 있는지, 혼자서도 해 볼 만한지 본다.
import assert from 'node:assert/strict';
import { act, actor, autoAct, canFlee, drain, unitOf, type Battle } from '../src/game/battle-dd/engine';
import { FOES as ROW_FOES } from '../src/game/battle-dd/monsters';
import { fallenWord } from '../src/game/battle-dd/words';
import { bodyRatio, heroFell, hurtBody, makeRowDuel, scriptEnding, setRowView, type RowDuel } from '../src/game/combat/rowDuel';
import { duelOpen, duelTension, startDuel } from '../src/game/combat/duel';
import { LUNCH_HEAL, OUTING_SPOTS, openFork, outingObjective, startOuting, stepOuting } from '../src/game/combat/outing';
import { PLAN_GATEWAY } from '../src/game/map/townPlan';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Foe, Npc, PartName } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { area, epass, indoor, insideTownWalls } from '../src/game/map/map';
import { cheb } from '../src/game/map/path';
import { loadGame, saveGame } from '../src/game/save';
import { eatFromBag } from '../src/game/ui/bagPanel';
import { checkDiscovery } from '../src/game/units/awareness';
import { updateFoe } from '../src/game/units/foes';
import { addItem, countItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { placeRelicQuietly } from '../src/game/player/relics';
import { AMBUSH_BODY, AMBUSH_ROUNDS, startAmbush } from '../src/game/prologue/ambush';
import { chapter2 } from '../src/game/prologue/ch1';
import { chaseTalk, chaseTurn, fatherOf, friendOf, setupPrologue } from '../src/game/prologue/ch4';
import { foodMenu, startChapter6 } from '../src/game/prologue/ch6';
import { classmateFriend } from '../src/game/prologue/classmate';
import { ETERNAL_POSTS } from '../src/game/map/eternalPosts';
import { POSTS } from '../src/game/map/southwestPosts';
import { makePostFoe } from '../src/game/village/southwestPosts';
import { FOREST_KING_CORE, makeForestKing } from '../src/game/units/forestKing';
import { dialogKey, dialogOpen, frontChoiceLabels, frontText, pickChoice, pickLastChoice } from '../src/game/ui/choice';

const storage = new Map<string, string>();
const globals = globalThis as Record<string, unknown>;
globals.localStorage = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => { storage.set(k, v); }, removeItem: (k: string) => { storage.delete(k); } };
class FakeImage { src = ''; complete = true; naturalWidth = 80; }
globals.Image = FakeImage;
globals.HTMLImageElement = FakeImage;

const PARTS = (_: object): PartName[] => ['머리', '몸통', '왼팔', '오른팔', '왼다리', '오른다리'];
function fresh() {
  seedEvents(412);
  initVillage();
  G.paused = false;
  G.mystery = null;
  G.mysteryEnd = 'silent';
  P.story = 'free';
  P.gone = false;
  P.form = 'human';
  P.arm = null;
  P.stress = 0;
  G.mins = 40 * 1440 + 12 * 60;
  G.money = 50;
  G.foes = [];
  for (const k of PARTS(P.body)) P.body[k].hp = P.body[k].max;
}
const closeAll = () => { for (let i = 0; dialogOpen() && i < 40; i++) if (frontChoiceLabels().length) pickLastChoice(); else dialogKey('Escape'); };
const tr = { 연방신뢰: 15, 인정: 30, 자기보호: 65, 야망: 65, 의리: 40, 사교성: 35 };
const mk = (kind: Foe['kind'], over: Partial<Foe> = {}): Foe => ({ kind, name: '적', x: P.x + 1, y: P.y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: true, sight: 12, desc: '', tr, ...over });
const auto = (b: Battle) => { for (let i = 0; i < 3000 && !b.outcome; i++) autoAct(b); drain(b); };
/** 주인공 차례가 될 때까지 넘긴다 */
const toHero = (b: Battle) => { for (let i = 0; i < 200 && !b.outcome && actor(b)?.id !== 'hero0'; i++) autoAct(b); assert.equal(actor(b)?.id, 'hero0'); };
let open: { row: RowDuel; done: () => void } | null = null;
setRowView((row, done) => { open = { row, done }; return { destroy() { open = null; } }; });
const start = (foe: Foe | Npc, mate: Npc | null = null, pack: Foe[] = []) => { startDuel(foe, mate, pack); assert.ok(open && duelOpen()); return open; };

// 몸 ↔ 체력: 잃은 비율만큼 여러 부위가 다치고 어느 부위도 잃지 않는다
fresh();
assert.equal(bodyRatio(P.body), 1);
hurtBody(P.body, 0.5);
assert.ok(Math.abs(bodyRatio(P.body) - 0.5) < 0.06);
assert.ok(PARTS(P.body).filter((k) => P.body[k].hp < P.body[k].max).length >= 5, '여러 곳이 다친다');
hurtBody(P.body, 5);
assert.ok(PARTS(P.body).every((k) => P.body[k].hp >= 1), '팔다리를 잃지 않는다');

// 모든 적과 주민으로 판이 서고, 판을 만들고 치러도 세계 난수를 쓰지 않는다
const KINDS: [string, () => Foe][] = [
  ['도적', () => mk('bandit')], ['지팡이 도적', () => mk('wandbandit', { charges: 2 })], ['곰', () => mk('bear')], ['큰사슴', () => mk('moose')], ['들개', () => mk('dog')],
  ['여우', () => mk('fox')], ['독사', () => mk('snake')], ['여섯다리', () => mk('sixleg')], ['도마뱀', () => mk('beast')], ['상어', () => mk('shark')], ['큰문어', () => mk('kraken')], ['다리', () => mk('tentacle')], ['개구리', () => mk('frogfolk')],
  ['뒤틀린 화강암', () => mk('tw', { mat: '화강암', color: [90, 90, 90] })], ['뒤틀린 점토', () => mk('tw', { mat: '점토', color: [90, 90, 90] })], ['뒤틀린 불', () => mk('tw', { mat: '불', color: [90, 90, 90] })],
];
fresh();
const mates = G.npcs.filter((n) => n.age >= 20 && !n.dead && (n.job === '경비병' || n.job === '의원' || n.job === '헌터')).slice(0, 3);
assert.ok(mates.length >= 2);
const report: string[] = [];
for (const [name, make] of KINDS) {
  const line = [name];
  for (const [crew, count] of [[[], 1], [mates.slice(0, 1), 1], [mates.slice(0, 1), 2]] as [Npc[], number][]) {
    let wins = 0, rounds = 0, left = 0;
    for (let s = 0; s < 100; s++) {
      G.mins = 40 * 1440 + 12 * 60 + s;
      const pack = Array.from({ length: count }, make);
      seedEvents(9);
      const row = makeRowDuel(pack[0], pack.slice(1), crew, null);
      auto(row.battle);
      const next = eventRandom();
      seedEvents(9);
      assert.equal(next, eventRandom(), '세계 난수를 쓰지 않는다');
      assert.ok(row.battle.outcome, `${name} 싸움이 끝난다`);
      if (row.battle.outcome === 'win') { wins++; left += row.hero.hp / row.hero.max; }
      rounds += row.battle.round;
    }
    line.push(`${crew.length ? '둘이서' : '혼자'} ${count}마리 ${wins}%(${(rounds / 100).toFixed(1)}라운드, 남은 몸 ${wins ? Math.round((left / wins) * 100) : 0}%)`);
  }
  report.push(line.join(' · '));
}
console.log(report.join('\n'));

// ───────── 사람인 적은 우리 편과 같은 직업으로 싸운다 ─────────
{
  fresh();
  const solo = makeRowDuel(mk('bandit'), [], [], null).foes[0].unit;
  assert.ok(solo.profile.base === 'highwayman' && solo.max === 23 && !solo.hero && solo.skills.length === 4);
  // 무리라고 약해지지 않는다: 직업이 갈릴 뿐 체력은 그 직업 그대로다
  const gang = makeRowDuel(mk('bandit'), [mk('bandit'), mk('bandit'), mk('wandbandit')], [], null).foes.map((f) => [f.ref.name && f.unit.profile.base, f.unit.max]);
  assert.deepEqual(gang.sort(), [['arbalest', 27], ['bounty_hunter', 25], ['highwayman', 23], ['occultist', 19]]);
  // 마을 사람은 곁에서 싸울 때와 같은 직업·단계다
  const guard = G.npcs.find((n) => n.job === '경비병' && !n.dead)!;
  const [as, by] = [makeRowDuel(guard, [], [], null).foes[0].unit, makeRowDuel(mk('bandit'), [], [guard], null).mates[0].unit];
  assert.ok(as.profile.key === by.profile.key && as.max === by.max && as.profile.dmg.join() === by.profile.dmg.join());
}
// 직업마다 적으로 세워도 판이 끝나고, 문턱도 긴장도 없이 쓰러지며, 공격만이 아니라 돕는 기술도 쓴다
{
  const used = new Map<string, Set<string>>();
  for (const who of new Map(G.npcs.filter((n) => !n.dead && n.age >= 20).map((n) => [n.job, n])).values()) for (let i = 0; i < 12; i++) {
    G.mins = 40 * 1440 + i;
    const b = makeRowDuel(who, [mk('bandit'), mk('bandit'), mk(i % 2 ? 'wandbandit' : 'bandit')], mates, null).battle;
    for (let k = 0; k < 3000 && !b.outcome; k++) autoAct(b);
    assert.ok(b.outcome, `${who.job} 싸움이 끝난다`);
    for (const e of drain(b)) {
      assert.ok(e.snap.foes.every((u) => !u.door && !u.stress && u.hp >= 0 && u.hp <= u.max));
      if (e.t === 'strike' && e.actor.startsWith('foe')) { const u = e.snap.foes.find((x) => x.id === e.actor); if (u && !u.corpse) used.set(u.profile.base, (used.get(u.profile.base) ?? new Set()).add(e.skill ?? '')); }
    }
  }
  for (const [base, set] of used) assert.ok(set.size >= 3, `${base}가 여러 기술을 쓴다: ${[...set]}`);
  assert.ok(used.get('bounty_hunter')!.has('prey') || used.get('bounty_hunter')!.has('chain'), '사냥감을 찍거나 끌어낸다');
  assert.ok(used.get('occultist')!.has('freeze'), '다친 제 편을 돌본다');
  console.log([...used].map(([k, v]) => `${k}: ${[...v].join(' ')}`).join('\n'));
}

// ───────── 세계로 돌아오기 ─────────
const offer = (b: Battle, id: string) => b.talk!.offers(b, b.foes[0]).find((o) => o.id === id);
const talk = (b: Battle, id: string) => act(b, { kind: 'talk', offer: id, target: b.foes[0].id });
/** 끝난 판을 게임에 돌려준다. 시계가 흐르며 다른 싸움이 끼어들면 안 된다 */
const close = (s: { done: () => void }) => { s.done(); assert.equal(duelOpen(), false); };

// 이기면 적이 사라지고 다친 만큼만 다친다. 시간이 흐르고 전리품을 거둔다
{
  fresh();
  const bear = mk('bear', { name: '곰' });
  G.foes = [bear];
  // 시각이 시드라, 곰을 이기는 시각을 찾아 그때 싸운다
  for (let i = 0; i < 50; i++, G.mins++) { const b = makeRowDuel(bear, [], [], null).battle; auto(b); if (b.outcome === 'win') break; }
  const s = start(bear);
  assert.equal(typeof duelTension(), 'boolean');
  assert.equal(s.row.battle.light, 100, '낮에는 밝다');
  auto(s.row.battle);
  assert.equal(s.row.battle.outcome, 'win');
  const left = s.row.hero.hp / s.row.hero.max;
  const [mins, meat] = [G.mins, countItem(P.inv, 'meat')];
  close(s);
  assert.ok(!G.foes.includes(bear) && countItem(P.inv, 'meat') > meat);
  assert.equal(G.mins - mins, 2 * s.row.battle.round, '한 라운드가 2분');
  assert.ok(Math.abs(bodyRatio(P.body) - left) < 0.05 && PARTS(P.body).every((k) => P.body[k].hp >= 1));
}
// 돈을 건네면 싸움이 그치고 그 값만 나간다. 돈이 모자라면 못 건넨다
{
  fresh();
  const robber = mk('bandit', { name: '도적' });
  G.foes = [robber];
  const s = start(robber);
  const b = s.row.battle;
  toHero(b);
  const price = Number(/^(\d+)닢/.exec(offer(b, 'silver')!.note!)![1]);
  G.money = price - 1;
  assert.ok(offer(b, 'silver')!.why && !talk(b, 'silver'), '모자라면 차례도 쓰지 않는다');
  G.money = 50;
  assert.ok(talk(b, 'silver'));
  assert.equal(b.outcome, 'win');
  assert.ok(b.left.foe0 === 'calm' && !Object.keys(b.slain).length);
  close(s);
  assert.equal(G.money, 50 - price);
  assert.ok(G.foes.includes(robber) && robber.fleeing && robber.calmUntil! > G.mins, '살아서 물러난다');
}
// 짐승은 날뛰다 지쳐야 먹이를 받는다. 실제로 가방에서 하나 나간다
{
  fresh();
  const bear = mk('bear', { name: '곰' });
  G.foes = [bear];
  addItem(P.inv, 'meat', 1);
  const meat = countItem(P.inv, 'meat');
  const s = start(bear);
  const b = s.row.battle;
  toHero(b);
  assert.ok(offer(b, 'feed')!.why && !offer(b, 'silver'), '짐승에게는 돈이 통하지 않는다');
  b.round = 5;
  assert.ok(talk(b, 'feed'));
  close(s);
  assert.ok(countItem(P.inv, 'meat') === meat - 1 && G.foes.includes(bear) && !!bear.calmUntil);
}
// 횃불로 겁주기: 실패해도 횟수가 남아 다음에 더 잘 통한다
{
  let failed = false;
  for (let i = 0; i < 40 && !failed; i++) {
    fresh();
    G.mins += i;
    addItem(P.inv, 'torch', 1);
    const bear = mk('bear', { name: '곰' });
    G.foes = [bear];
    const s = start(bear);
    const b = s.row.battle;
    toHero(b);
    const before = offer(b, 'torch')!.chance;
    talk(b, 'torch');
    failed = !b.outcome;
    if (failed) { assert.ok(offer(b, 'torch')!.chance > before); assert.equal(bear.scares, undefined, '판이 끝나야 세계에 적는다'); }
    auto(b);
    close(s);
    assert.ok(failed ? (bear.scares ?? 0) === 1 : !!bear.calmUntil);
    closeAll();
  }
  assert.ok(failed);
}
// 힘 조절: 주인공이 쓰러뜨린 도적은 죽지 않고 사로잡혀 처분 창이 열린다
{
  fresh();
  const robber = mk('bandit', { name: '도적' });
  G.foes = [robber];
  const s = start(robber);
  const b = s.row.battle;
  toHero(b);
  assert.ok(act(b, { kind: 'gentle' }));
  assert.equal(actor(b)?.id, 'hero0', '차례를 쓰지 않는다');
  auto(b);
  assert.equal(b.left.foe0, 'subdued');
  close(s);
  assert.ok(G.foes.includes(robber) && dialogOpen(), '생포 처분');
  closeAll();
}
// 달아나기
{
  fresh();
  const bear = mk('bear', { name: '곰' });
  G.foes = [bear];
  const s = start(bear);
  for (let i = 0; i < 200 && !s.row.battle.outcome; i++) { toHero(s.row.battle); act(s.row.battle, canFlee(s.row.battle) ? { kind: 'retreat' } : { kind: 'pass' }); }
  if (s.row.battle.outcome === 'fled') { close(s); assert.ok(G.foes.includes(bear) && !bear.provoked); } else close(s);
}
// 주인공이 쓰러지면 의원에서 깨어난다. 동료가 이겼으면 전리품은 남고, 동료의 상처도 남는다
{
  fresh();
  const mate = G.npcs.find((n) => n.job === '경비병' && !n.dead)!;
  const robber = mk('bandit', { name: '도적' });
  G.foes = [robber];
  const s = start(robber, mate);
  const b = s.row.battle;
  assert.equal(b.heroes.length, 2);
  b.heroes = b.heroes.filter((u) => u.id !== 'hero0');
  const guard = unitOf(b, 'hero1')!;
  guard.hp = Math.ceil(guard.max / 2);
  b.slain.foe0 = 'hero1';
  b.outcome = 'win';
  const mins = G.mins;
  close(s);
  assert.ok(!G.foes.includes(robber) && G.npcs.includes(mate) && bodyRatio(mate.body) < 0.7);
  assert.ok(G.mins > mins && PARTS(P.body).every((k) => P.body[k].hp >= 1));
  closeAll();
}
// 마을 사람: 물러나면 사이가 나아지고, 판에서 죽으면 세계에서도 죽는다
{
  for (const kill of [false, true]) {
    fresh();
    const n = G.npcs.find((x) => x.job === '경비병' && !x.dead)!;
    const bond = n.bond ?? 0;
    const s = start(n);
    const b = s.row.battle;
    if (kill) { auto(b); if (b.outcome !== 'win') { close(s); closeAll(); continue; } } else {
      G.money = 200;
      toHero(b);
      assert.ok(talk(b, 'silver'));
    }
    close(s);
    if (kill) assert.ok(!G.npcs.includes(n) || n.dead);
    else assert.ok(G.npcs.includes(n) && (n.bond ?? 0) > bond);
    closeAll();
  }
}
// ───────── 숲의 왕 ─────────
const KING_CREWS: [string, string[]][] = [['혼자', []], ['반 친구와', ['mate']], ['반 친구·경비병과', ['mate', 'guard']]];
/** 5장을 막 시작한 몸 (봉과 오른팔, 곁에 반 친구) */
function chapter6() {
  fresh();
  G.scholarStage = 0;
  startChapter6();
  closeAll();
  G.foes = [];
  G.paused = false;
  P.stress = 0;
  return { mate: classmateFriend()!, guard: G.npcs.find((n) => n.job === '경비병' && !n.dead)! };
}
/** 끝까지 자동으로 돌린 판 n개 가운데 주인공이 서서 이긴 수 */
const tally = (n: number, make: () => RowDuel) => { let wins = 0; for (let s = 0; s < n; s++) { G.mins = 40 * 1440 + 12 * 60 + s; const r = make(); auto(r.battle); if (r.battle.outcome === 'win' && !heroFell(r)) wins++; } return wins; };
// 혼자서는 거의 못 이기고, 사람을 데려가야 해 볼 만하다
{
  const crew = chapter6();
  const rate = KING_CREWS.map(([, who]) => tally(200, () => makeRowDuel(makeForestKing(), [], who.map((k) => crew[k as 'mate' | 'guard']), null)) / 2);
  console.log(`숲의 왕 ${KING_CREWS.map(([name], i) => `${name} ${rate[i]}%`).join(' · ')}`);
  assert.ok(rate[0] <= 15 && rate[1] >= 45 && rate[1] <= 75 && rate[2] >= 80, `숲의 왕 승률 ${rate}`);
}
// 문을 지키는 보스 일곱: 반 친구·경비병과 갔을 때 [창 승률 아래·위, 대검과 판금 승률 아래·위] (docs/southwest.md 표)
{
  const crew = chapter6();
  const gear = P.gear;
  const goal: Record<string, [number, number, number, number]> = {
    rocks: [35, 65, 80, 100], ochre: [40, 70, 80, 100], crater: [5, 40, 40, 70],
    eternalUpper: [70, 95, 85, 100], eternalMiddle: [50, 80, 85, 100], eternalDeep: [55, 85, 85, 100], eternalFinal: [5, 30, 35, 65],
  };
  for (const p of [...POSTS, ...ETERNAL_POSTS].filter((q) => q.gate)) {
    const rate = [{ weapon: 'spear' }, { weapon: 'greatsword', head: 'plateHelm', body: 'plateArmor', feet: 'plateBoots' }].map((g) => {
      P.gear = g;
      return tally(100, () => { const f = p.foes.map((_, i) => makePostFoe(p, i)); return makeRowDuel(f[0], f.slice(1), [crew.mate, crew.guard], null); });
    });
    const [lo, hi, low, high] = goal[p.id];
    console.log(`${p.name} 창 ${rate[0]}% · 대검과 판금 ${rate[1]}%`);
    assert.ok(rate[0] >= lo && rate[0] <= hi && rate[1] >= low && rate[1] <= high, `${p.name} 승률 ${rate}`);
  }
  P.gear = gear;
}
/** 숲의 왕과 붙는다. 튜토리얼은 pick번째 선택지로 넘긴다 */
const meetKing = () => {
  fresh();
  G.forestKingDeadDay = -99;
  const king = makeForestKing();
  G.foes = [king];
  [P.x, P.y] = [king.x, king.y - 1];
  return king;
};
// 이기면 고유한 핵과 쓰러진 날이 남고, 흔한 핵·전리품은 나오지 않는다
{
  const king = meetKing();
  const s = start(king);
  const [cores, knots, money] = [countItem(P.inv, FOREST_KING_CORE), G.pknots, G.money];
  assert.ok(s.row.foes[0].unit.profile.art === 'forest-king' && s.row.foes[0].unit.max === ROW_FOES.unclean_giant_B.hp);
  s.row.foes[0].unit.hp = 0;
  s.row.battle.foes = [];
  s.row.battle.slain.foe0 = 'hero0';
  s.row.battle.outcome = 'win';
  close(s);
  assert.equal(countItem(P.inv, FOREST_KING_CORE), cores + 1);
  assert.ok(G.pknots === knots && G.money === money, '흔한 핵과 돈은 없다');
  assert.ok(!G.foes.includes(king) && G.forestKingDeadDay >= 40);
  closeAll();
}
// 먹이로 물리면 잠들고 핵은 없다. 지거나 달아나면 다음에도 성한 몸으로 선다
{
  const king = meetKing();
  addItem(P.inv, 'meat', 1);
  const [meat, cores] = [countItem(P.inv, 'meat'), countItem(P.inv, FOREST_KING_CORE)];
  const s = start(king);
  toHero(s.row.battle);
  assert.ok(offer(s.row.battle, 'feed')!.why, '날뛰는 동안은 먹이를 안 받는다');
  s.row.battle.round = 3;
  assert.ok(talk(s.row.battle, 'feed'));
  close(s);
  assert.ok(countItem(P.inv, 'meat') === meat - 1 && countItem(P.inv, FOREST_KING_CORE) === cores);
  assert.ok(G.foes.includes(king) && king.sleep >= 58);
  closeAll();
  for (const outcome of ['fled', 'lose'] as const) {
    const k = meetKing();
    const t = start(k);
    t.row.foes[0].unit.hp = 10;
    if (outcome === 'lose') t.row.battle.heroes = [];
    t.row.battle.outcome = outcome;
    close(t);
    assert.ok(G.foes.includes(k) && k.hp === k.max && countItem(P.inv, FOREST_KING_CORE) === 0, outcome);
    assert.equal(makeRowDuel(k, [], [], null).foes[0].unit.hp, ROW_FOES.unclean_giant_B.hp, '성한 몸으로 다시 선다');
    closeAll();
  }
}
// 힘 조절로 쓰러뜨리면 숨만 붙어 오래 잔다
{
  const king = meetKing();
  const s = start(king);
  s.row.foes[0].unit.hp = 0;
  s.row.battle.foes = [];
  s.row.battle.left.foe0 = 'subdued';
  s.row.battle.outcome = 'win';
  close(s);
  assert.ok(G.foes.includes(king) && king.hp === 1 && king.sleep >= 118 && countItem(P.inv, FOREST_KING_CORE) === 0);
  closeAll();
}
// 튜토리얼: 때리기만 해서는 익힌 것이 아니고, 옮기기·돌보기·말 걸기 가운데 하나를 쓰면 익힌다
for (const [used, tut] of [['strike', 'active'], ['move', 'done'], ['talk', 'done'], ['side', 'done']] as const) {
  chapter6();
  Object.assign(P, { ch6WeatherTut: 'done', ch6BondTut: 'done', ch6GatherTut: 'done', ch6DuelTut: 'active' });
  const king = makeForestKing();
  G.foes = [king];
  const s = start(king);
  const skill = (enemy: boolean) => s.row.hero.skills.find((k) => (k.side === 'enemy') === enemy)!.id;
  s.row.hero.used[used === 'strike' ? skill(true) : used === 'side' ? skill(false) : used] = 1;
  s.row.battle.outcome = 'fled';
  close(s);
  assert.equal(P.ch6DuelTut, tut, used);
  closeAll();
}

// ───────── 대본 싸움 ─────────
/** 몸·긴장·기력·가방·돈·시각. 대본 싸움은 여기에 아무것도 남기지 않는다 */
const trace = () => JSON.stringify([P.body, P.stress, P.stamina, P.inv, P.arm, G.money, G.mins]);
const toChoice = () => { const t: string[] = []; for (let i = 0; i < 30 && dialogOpen() && !frontChoiceLabels().length; i++) { t.push(frontText()); dialogKey('Enter'); } t.push(frontText()); return t.join('\n'); };
/** 주인공이 쓰러진 판으로 만든다 */
const fallen = (b: Battle) => { b.heroes = b.heroes.filter((u) => u.id !== 'hero0'); b.outcome = 'lose'; };

// 새 5장 첫날 도적: 혼자서는 무엇을 해도 진다 → 반 친구가 끼어든다 → 둘이면 이길 만하다 → 조금 다친 몸만 남는다
{
  const { mate } = chapter6();
  P.ch6BondTut = 'done';
  let after = 0;
  startAmbush(mate, () => { after++; });
  toChoice();
  const was = trace();
  dialogKey('2'); // 안내를 보고 나서 맞선다
  assert.ok(toChoice().includes('붉은 고리') && frontChoiceLabels().join() === '봉을 쥐고 맞선다');
  dialogKey('1');
  let s = open!;
  assert.ok(s.row.foes[0].unit.profile.base === 'bounty_hunter' && s.row.foes[0].unit.max === 40, '현상금 사냥꾼 3단계');
  assert.ok(s.row.mates.length === 0 && !s.row.battle.talk && !canFlee(s.row.battle), '말도 도망도 통하지 않는다');
  const script = s.row.script!;
  const bandit = s.row.foes[0].ref;
  const pick = (b: Battle, n: number) => {
    // 고를 수 있는 기술과 상대를 돌아가며 써 본다
    const u = actor(b)!;
    for (let i = 0; i < u.skills.length; i++) {
      const k = u.skills[(n + i) % u.skills.length];
      for (const t of [...b.foes, ...b.heroes]) if (act(b, { kind: 'skill', skill: k.id, target: t.id })) return;
    }
    act(b, { kind: 'pass' });
  };
  for (let seed = 0; seed < 120; seed++) {
    G.mins = 40 * 1440 + seed;
    const r = makeRowDuel(bandit, [], [], null, script);
    const b = r.battle;
    if (seed % 3 === 1) r.hero.buffs.push({ buff: { dmg: 900, acc: 200 }, turns: 99 } as never); // 아무리 세게 쳐도
    for (let i = 0; i < 500 && !b.outcome; i++) if (seed % 3 && actor(b)?.id === 'hero0') pick(b, seed + i); else autoAct(b);
    assert.equal(b.outcome, 'lose', `혼자서는 진다 (${seed})`);
    assert.ok(b.round <= AMBUSH_ROUNDS && r.foes[0].unit.hp >= 1);
    if (b.ranOut) assert.ok(scriptEnding(r)!.note.includes('칼등'));
  }
  G.mins = JSON.parse(was)[6];
  auto(s.row.battle);
  close(s);
  assert.equal(trace(), was, '진 판도 흔적이 없다');
  assert.ok(toChoice().includes('샤를로트다'));
  dialogKey('1');
  s = open!;
  assert.ok(s.row.mates[0].ref === mate && !s.row.battle.script!.unbeatable && !canFlee(s.row.battle));
  const both = tally(100, () => makeRowDuel(bandit, [], [mate], null, s.row.script));
  G.mins = JSON.parse(was)[6];
  assert.ok(both >= 75, `함께면 이길 만하다 (${both}/100)`);
  // 지면 다시 할 수 있고, 판에서 쓰러진 반 친구도 멀쩡하다
  fallen(s.row.battle);
  s.row.battle.heroes = [];
  close(s);
  toChoice();
  assert.ok(frontChoiceLabels().length === 2 && P.ch6Ambush === 'due' && after === 0);
  assert.ok(G.npcs.includes(mate) && !mate.dead && bodyRatio(mate.body) === 1, '대본 싸움에서 동료는 죽지 않는다');
  dialogKey('1');
  s = open!;
  s.row.battle.foes = [];
  s.row.battle.outcome = 'win';
  close(s);
  toChoice();
  closeAll();
  assert.ok(P.ch6Ambush === 'done' && after === 1 && !G.foes.some((f) => f.ambusher));
  // 다 끝나면 몸만 다친 채 남는다. 두 번 진 것은 더해지지 않고, 돈·물건·시각·긴장은 그대로다
  assert.ok(Math.abs(bodyRatio(P.body, true) - AMBUSH_BODY) < 0.03, `조금 다친 몸 (${bodyRatio(P.body, true)})`);
  assert.deepEqual(JSON.parse(trace()).slice(1), JSON.parse(was).slice(1));
}
// 새 1장 골목: 맨손의 열여섯 살과 사내 둘. 다섯 라운드를 버티면 끝난다
for (const end of ['held', 'felled', 'down', 'fled'] as const) {
  fresh();
  const was = trace();
  chapter2(() => {});
  toChoice();
  dialogKey('2'); // 바로 싸운다
  const s = open!;
  const b = s.row.battle;
  assert.deepEqual(s.row.foes.map((f) => [f.unit.profile.name, f.unit.profile.art]), [['낯선 사내', 'scout-m-01'], ['낯선 사내', 'scout-m-02']]);
  assert.ok(!b.talk && canFlee(b) && s.row.hero.skills.length === 4 && s.row.hero.skills.some((k) => k.name.includes('주먹질')));
  if (end === 'held') {
    for (let i = 0; i < 500 && !b.outcome; i++) { s.row.hero.hp = s.row.hero.max; if (actor(b)?.id === 'hero0') act(b, { kind: 'pass' }); else autoAct(b); }
    assert.ok(b.outcome === 'win' && b.ranOut && b.round === 5);
    assert.equal(scriptEnding(s.row)!.title, '끝까지 버텨 냈다');
  } else if (end === 'felled') { b.foes = []; b.outcome = 'win'; } else if (end === 'down') fallen(b); else b.outcome = 'fled';
  close(s);
  assert.equal(trace(), was, '회상은 흔적이 없다');
  const word = { held: '못 눕힌 것에', felled: '벽을 짚고', down: '멱살', fled: '골목 어귀' }[end];
  assert.ok(toChoice().includes(word), `${end}: ${word}`);
  for (let i = 0; i < 60 && dialogOpen(); i++) dialogKey(frontChoiceLabels().length ? '1' : 'Enter');
}
// 4장 추격: 클라라가 곁에 서고, 져도 아무도 죽지 않는다
{
  fresh();
  setupPrologue();
  G.foes = [];
  P.story = 'ch4chase';
  const f = friendOf()!;
  f.follow = true;
  [f.x, f.y] = [P.x + 1, P.y];
  const g = G.npcs.find((n) => n.job === '경비병')!;
  g.bribed = false;
  const was = trace();
  assert.ok(chaseTalk(g));
  dialogKey('1');
  for (let i = 0; i < 20 && dialogOpen() && frontChoiceLabels()[0] !== '맞선다'; i++) dialogKey('Enter');
  dialogKey('1');
  const s = open!;
  assert.ok(s.row.mates[0].ref === f && s.row.mates[0].unit.profile.art === 'clara' && !s.row.battle.talk);
  assert.ok(s.row.hero.skills.some((k) => k.name.includes('주먹질')), '아무것도 들지 않았다');
  s.row.battle.heroes = [];
  s.row.battle.outcome = 'lose';
  close(s);
  assert.equal(trace(), was);
  assert.ok(!P.gone && G.npcs.includes(f) && !f.dead && G.npcs.includes(g) && g.attitude === '경계');
  assert.equal(fallenWord(s.row.battle), '쓰러짐', '대본 싸움에서 쓰러진 사람은 시체가 아니다');
  closeAll();
}
// 4장의 아버지는 늘 남자이고 옛 세대의 늙은 몸이다. 식구의 성별이 무작위라 둘 다 여자로 나와도 그렇다
for (const genders of [['M', 'F'], ['F', 'M'], ['F', 'F']] as const) {
  fresh();
  const parents = G.npcs.filter((n) => n.home === P.home && n.job === '농부');
  assert.equal(parents.length, 2);
  parents.forEach((n, i) => { n.gender = genders[i]; });
  parents.find((n) => n.gender === 'F')!.tr.자기보호 = 101; // 예전에는 성향이 높은 쪽이 아버지로 뽑혔다
  setupPrologue();
  const fa = fatherOf()!;
  assert.ok(parents.includes(fa) && fa.gender === 'M' && fa.age > 360);
  assert.equal(new Set(G.npcs.map((n) => n.name)).size, G.npcs.length, '이름이 겹치지 않는다');
  G.foes = [];
  P.story = 'ch4chase';
  for (const n of G.npcs) n.bribed = true;
  fa.chaseP = true;
  [fa.x, fa.y] = [P.x + 1, P.y];
  chaseTurn();
  toChoice();
  dialogKey('1'); // 뿌리친다
  const s = open!;
  assert.equal(s.row.foes[0].ref, fa);
  assert.equal(s.row.foes[0].unit.profile.art, 'elder-m-01');
  s.row.battle.foes = [];
  s.row.battle.outcome = 'win';
  close(s);
  assert.ok(G.npcs.includes(fa) && !fa.dead);
  closeAll();
}
setRowView(null);
console.log('마을 싸움 대열 전투 잇기 테스트 통과');

// ───────── 외출 (combat/outing.ts, docs/outing-design.md 1~2단계) ─────────
{
  setRowView((row, done) => { open = { row, done }; return { destroy() { open = null; } }; });
  /** 열린 판을 그 결과로 끝낸다 */
  const finish = (over: 'win' | 'lose' | 'fled') => {
    const { row, done } = open!;
    if (over === 'win') for (const f of row.foes) { f.unit.hp = 0; row.battle.slain[f.unit.id] = 'hero0'; }
    if (over === 'lose') row.battle.heroes = row.battle.heroes.filter((u) => u !== row.hero);
    row.battle.round = 0;
    row.battle.outcome = over;
    done();
  };
  const pick = (part: string) => {
    const labels = frontChoiceLabels().join(' / ');
    assert.ok(pickChoice(part), `"${part}" 단추가 있어야 함: ${labels}`);
  };
  const crop = (id: string) => countItem(P.inv, id);
  const guards = () => G.foes.filter((f) => f.outing);
  const FOOD = 'lampWheat';
  const go = (king = true) => {
    closeAll();
    open = null;
    fresh();
    P.story = 'main';
    P.arm = { name: '클라라', hunger: 60, stage: 4, fed: 0, potion: true };
    G.mins = 40 * 1440 + 9 * 60;
    G.outing = null;
    for (const n of G.npcs) n.follow = false;
    if (king) G.foes = [makeForestKing()];
    P.inv = P.inv.filter((s) => s.id !== FOOD && s.id !== 'herbPoppy' && s.id !== FOREST_KING_CORE);
    addItem(P.inv, FOOD, 5);
  };
  const at = (x: number, y: number) => {
    const [cx, cy] = area([x, y], 8).find(([a, b]) => epass(a, b) && !indoor(a, b))!;
    P.x = cx; P.y = cy;
  };
  /** 무리가 선 뒤 고르는 창까지 다가간다 */
  const meet = (i: number) => {
    at(...OUTING_SPOTS[i].at);
    stepOuting();
    const g = guards();
    assert.ok(g.length, `${i + 1}번째 자리에 무리가 선다`);
    if (!dialogOpen()) {
      assert.ok(cheb(P, g[0]) > 5, '눈앞에 갑자기 서지 않는다');
      P.x = g[0].x + 6; P.y = g[0].y;
      stepOuting();
    }
    assert.ok(dialogOpen(), '7칸 안이면 멈춰 고른다');
    return g;
  };

  // 남문을 걸어서 나서면 하루 한 번 묻는다
  go();
  const gate = (() => {
    for (let y = 160; y < 180; y++) for (let x = 100; x < 240; x++)
      if (insideTownWalls(x, y) && !insideTownWalls(x, y + 1) && [0, 1, 2, 3].every((k) => epass(x, y + k))) return [x, y] as const;
    throw Error('남문이 없다');
  })();
  const walk = (y0: number, y1: number, x = gate[0]) => { P.x = x; for (P.y = y0; ; P.y += Math.sign(y1 - y0)) { stepOuting(true); if (P.y === y1 || dialogOpen()) return; } };
  const front = PLAN_GATEWAY[1] + PLAN_GATEWAY[3]; // 문 앞 첫 줄
  const cross = () => walk(gate[1], front);
  walk(gate[1], front - 1);
  assert.ok(!dialogOpen(), '성벽에 가려진 문길 안에서는 묻지 않는다');
  cross();
  assert.ok(dialogOpen() && P.y === front, '남문을 다 나오면 묻는다');
  pick('외출하지 않는다');
  cross();
  assert.ok(!dialogOpen(), '같은 날에는 다시 묻지 않는다');
  assert.equal(crop(FOOD), 5);
  go();
  walk(front, gate[1]);
  assert.ok(!dialogOpen(), '성 안으로 들어올 때는 묻지 않는다');
  for (let x = 100; x < 200; x++) if (!epass(x, gate[1] + 2)) { walk(gate[1], gate[1] + 1, x); assert.ok(!dialogOpen(), '성벽 안쪽 오목한 칸에서는 묻지 않는다'); }
  G.mins = 40 * 1440 + 20 * 60;
  cross();
  assert.ok(!dialogOpen(), '저녁에는 묻지 않는다');

  // 도시락은 셋까지. 떠나기 전에는 가방이 그대로다
  go();
  cross();
  for (let k = 0; k < 3; k++) pick('하나를 싼다');
  assert.ok(!frontChoiceLabels().some((l) => l.includes('하나를 싼다')), '셋을 싸면 더 싸지 못한다');
  assert.equal(crop(FOOD), 5);
  pick('도시락 3개로 떠난다');
  assert.equal(crop(FOOD), 2);
  assert.deepEqual(G.outing!.lunch, [FOOD, FOOD, FOOD]);
  assert.ok(outingObjective()!.next.includes('구릉 어귀'));

  // 외출 중에는 가방의 먹을 것을 먹지 못한다
  P.full = 10;
  eatFromBag({ id: FOOD, name: '밀' });
  foodMenu();
  assert.ok(!dialogOpen());
  assert.equal(crop(FOOD), 2);

  // 첫 자리: 아침에도 들개 둘이 제자리를 지키고, 먼저 덤비지 않는다
  let group = meet(0);
  assert.deepEqual(group.map((f) => f.kind), ['dog', 'dog']);
  const was = group.map((f) => [f.x, f.y]);
  G.paused = false;
  for (let k = 0; k < 6; k++) for (const f of group) updateFoe(f, k);
  assert.deepEqual(group.map((f) => [f.x, f.y]), was, '제자리를 지킨다');
  P.x = group[0].x + 2;
  checkDiscovery();
  assert.ok(!open, '고르기 전에는 싸움이 나지 않는다');
  // 저장했다 불러와도 외출과 무리가 이어진다
  const outing = JSON.stringify(G.outing);
  closeAll();
  if (open) finish('fled');
  go(); startOuting([FOOD]);
  group = meet(0);
  pick('맞서 싸운다');
  assert.equal(open!.row.foes.length, 2);

  // 달아나면 지난 것이 아니다. 깨어난 무리가 다시 막는다
  finish('fled');
  assert.equal(G.outing!.spot, 0);
  P.x = group[0].x + 6; P.y = group[0].y;
  stepOuting();
  assert.ok(!dialogOpen(), '달아난 직후에는 쫓아오지 않는다');
  G.foes.forEach((f) => { f.sleep = 0; });
  saveGame();
  loadGame();
  assert.ok(outing.includes('"phase":"out"') && G.outing!.phase === 'out' && guards().length === 2, '저장에 외출이 남는다');
  stepOuting();
  pick('맞서 싸운다');
  finish('win');
  assert.equal(guards().length, 0);
  stepOuting();
  assert.ok(frontText().includes('갈림목'), '이기면 갈림목이 열린다');

  // 갈림목: 도시락 하나를 쓰면 하나가 줄고, 다시 고른다. 가방의 작물은 그대로다
  assert.equal(G.outing!.spot, 1);
  const bag = crop(FOOD);
  const hunger = P.arm!.hunger;
  pick('오른팔');
  assert.ok(P.arm!.hunger < hunger, '오른팔 굶주림이 준다');
  assert.equal(G.outing!.lunch.length, 0);
  assert.equal(crop(FOOD), bag);
  assert.ok(frontText().includes('갈림목'));
  pick('더 간다');
  const mark = P.arm!.hunger;
  meet(1);
  assert.equal(P.arm!.hunger, mark, '더 간다고 굶주림이 오르지 않는다');
  pick('맞서 싸운다');
  assert.equal(open!.row.foes[0].ref && (open!.row.foes[0].ref as Foe).kind, 'moose');
  finish('win');

  // 돌아간다: 주운 것을 지키고, 성 안에 들면 끝난다
  addItem(P.inv, 'herbPoppy', 2);
  stepOuting();
  assert.ok(frontText().includes('작은 바위산이다'), '받침에 맞는 조사');
  pick('돌아간다');
  assert.equal(G.outing!.phase, 'back');
  at(...OUTING_SPOTS[1].at);
  stepOuting();
  assert.ok(!dialogOpen() && !guards().length, '돌아가는 길에는 정해진 싸움이 없다');
  P.x = gate[0]; P.y = gate[1];
  stepOuting();
  assert.equal(G.outing!.phase, 'done');
  assert.equal(crop('herbPoppy'), 2);
  cross();
  assert.ok(!dialogOpen(), '다녀온 날에는 다시 묻지 않는다');

  // 몸: 내가 먹으면 성한 몸의 20%만큼, 동료에게 주면 동료가 낫는다. 쓰지 않은 도시락은 돌아온다
  go();
  const mate = G.npcs.find((n) => n.age >= 20 && !n.dead)!;
  startOuting([FOOD, FOOD, FOOD]);
  P.x = 60; P.y = 196;
  mate.follow = true; mate.x = 61; mate.y = 196;
  hurtBody(P.body, 0.5);
  hurtBody(mate.body, 0.5);
  const [me, him] = [bodyRatio(P.body), bodyRatio(mate.body)];
  G.outing!.spot = 1;
  openFork();
  pick('내가 먹는다');
  pick(`${mate.name}에게 준다`);
  assert.ok(Math.abs(bodyRatio(P.body) - me - LUNCH_HEAL) < 0.05, '내 몸이 20% 낫는다');
  assert.ok(Math.abs(bodyRatio(mate.body) - him - LUNCH_HEAL) < 0.05, '동료의 몸이 20% 낫는다');
  assert.equal(G.outing!.lunch.length, 1);
  pick('돌아간다');
  const left = crop(FOOD);
  P.x = gate[0]; P.y = gate[1];
  stepOuting();
  assert.equal(crop(FOOD), left + 1, '남은 도시락은 가방으로');
  mate.follow = false;

  // 도시락을 던져 주면 싸움 없이 그 자리를 지난다
  go();
  startOuting([FOOD]);
  meet(0);
  pick('던져 준다');
  assert.ok(!open && G.outing!.lunch.length === 0);
  stepOuting();
  assert.ok(frontText().includes('갈림목') && G.outing!.spot === 1);
  closeAll();

  // 숨기의 성패는 세계 난수를 쓰지 않는다
  go();
  startOuting([]);
  meet(0);
  seedEvents(9);
  const want = eventRandom();
  seedEvents(9);
  pick('몸을 숨겨');
  assert.equal(eventRandom(), want);
  if (open) finish('win');
  closeAll();

  // 쓰러지면 주운 것만 잃는다. 원래 가진 것과 돈, 숲의 왕의 핵은 그대로다
  go();
  P.story = 'ch6';
  addItem(P.inv, 'herbPoppy', 1);
  startOuting([FOOD, FOOD]);
  addItem(P.inv, 'herbPoppy', 3);
  addItem(P.inv, FOREST_KING_CORE, 1);
  const money = G.money;
  meet(0);
  pick('맞서 싸운다');
  finish('lose');
  assert.equal(G.outing!.phase, 'done');
  assert.equal(crop('herbPoppy'), 1);
  assert.ok(crop(FOOD) >= 4, '도시락도 원래 내 것이라 돌아온다');
  assert.equal(crop(FOREST_KING_CORE), 1);
  assert.ok(G.money >= money);
  assert.equal(guards().length, 0);

  // 숲의 왕을 쓰러뜨리면 돌아가는 길이 된다
  go();
  startOuting([]);
  G.outing!.spot = 2;
  const fk = G.foes.find((f) => f.forestKing)!;
  at(...OUTING_SPOTS[2].at);
  stepOuting();
  assert.equal(guards().length, 0, '숲의 왕이 있으면 다른 무리는 서지 않는다');
  startDuel(fk);
  finish('win');
  assert.equal(G.outing!.phase, 'back');
  assert.equal(crop(FOREST_KING_CORE), 1);

  // 숲의 왕이 없는 외출은 들개 둘 → 곰 → 큰사슴
  go(false);
  startOuting([]);
  const kinds: string[] = [];
  for (let i = 0; i < 3; i++) {
    kinds.push(meet(i)[0].kind);
    pick('맞서 싸운다');
    finish('win');
    stepOuting();
    if (i < 2) pick('더 간다');
  }
  assert.deepEqual(kinds, ['dog', 'bear', 'moose']);
  assert.equal(G.outing!.phase, 'back');

  // 날이 바뀌면 끝난다
  G.mins += 1440;
  stepOuting();
  assert.equal(G.outing!.phase, 'done');
  closeAll();
  setRowView(null);
}
// 아이템 칸: 끼운 유물과 싸움에 쓰는 물건만 보이고, 고른 먹을 것이 그대로 나간다
{
  setRowView((row, done) => { open = { row, done }; return { destroy() { open = null; } }; });
  fresh();
  const robber = mk('bandit', { name: '도적' });
  const dog = mk('dog', { name: '들개' });
  G.foes = [robber, dog];
  for (const id of ['stew', 'meat', 'torch']) addItem(P.inv, id, 2);
  G.pdew = 2;
  P.wand = 1;
  P.soap = 1;
  placeRelicQuietly('dew');
  placeRelicQuietly('wand');
  const s = start(robber, null, [dog]);
  const b = s.row.battle;
  toHero(b);
  const bag = () => b.talk!.bag();
  const has = (id: string) => bag().find((x) => x.id === id);
  assert.ok(has('dew')?.relic && has('dew')!.n === 2 && has('torch') && has('stew') && has('meat'));
  assert.ok(!has('soap') && !has('hoe') && !has('axe'), '끼우지 않은 유물과 연장은 나오지 않는다');
  assert.deepEqual(has('wand')!.uses, [], '번개 지팡이는 보이기만 한다');
  const man = b.foes.find((u) => !u.profile.kinds.includes('beast'))!;
  const beast = b.foes.find((u) => u !== man)!;
  const on = (t: typeof man, item: string) => b.talk!.offers(b, t, item).find((o) => has(item)!.uses.includes(o.id));
  assert.ok(on(man, 'stew') && !on(man, 'stew')!.why && !on(man, 'torch') && on(beast, 'torch'));
  b.round = 5;
  assert.ok(!on(beast, 'meat')!.why && on(beast, 'stew')!.why, '짐승은 따뜻한 식사를 받지 않는다');
  assert.ok(!act(b, { kind: 'talk', offer: 'feed', target: beast.id, item: 'stew' }), '받지 않는 것을 주면 차례도 쓰지 않는다');
  const [stew, meat] = [has('stew')!.n, has('meat')!.n];
  assert.ok(act(b, { kind: 'talk', offer: 'food', target: man.id, item: 'meat' }));
  assert.ok(has('meat')!.n === meat - 1 && has('stew')!.n === stew && countItem(P.inv, 'meat') === meat, '고른 것만 줄고, 판이 끝나야 가방에서 나간다');
  auto(b);
  close(s);
  assert.ok(countItem(P.inv, 'meat') === meat - 1 && countItem(P.inv, 'stew') === stew);
  setRowView(null);
}
console.log('외출 테스트 통과');
