// 마을 싸움을 대열 전투로 여는 이음새 테스트 (src/game/combat/rowDuel.ts, docs/combat.md 10장).
// 세계 → 판 → 세계가 맞는지, 말 걸기와 생포가 살아 있는지, 혼자서도 해 볼 만한지 본다.
import assert from 'node:assert/strict';
import { act, actor, autoAct, canFlee, drain, unitOf, type Battle } from '../src/game/battle-dd/engine';
import { bodyRatio, hurtBody, makeRowDuel, setRowView, type RowDuel } from '../src/game/combat/rowDuel';
import { duelOpen, duelTension, startDuel } from '../src/game/combat/duel';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Foe, Npc, PartName } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { addItem, countItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { dialogKey, dialogOpen, frontChoiceLabels, pickLastChoice } from '../src/game/ui/choice';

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
  ['여우', () => mk('fox')], ['독사', () => mk('snake')], ['여섯다리', () => mk('sixleg')], ['상어', () => mk('shark')], ['큰문어', () => mk('kraken')], ['다리', () => mk('tentacle')], ['개구리', () => mk('frogfolk')],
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
setRowView(null);
console.log('마을 싸움 대열 전투 잇기 테스트 통과');
