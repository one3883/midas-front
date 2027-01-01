// 따라나선 동료가 대열 전투에서 긴장 200에 닿으면 온몸을 바쳐 적을 치거나 뒤틀려 적이 된다 (2027-01-02 사용자 결정, docs/combat.md).
// 직접 만든 주민도 뒤틀린다. 지나가다 끼어든 주민과 각성한 사람은 전과 같다.
import assert from 'node:assert/strict';
import { act, actor, autoAct, unitOf, type Battle } from '../src/game/battle-dd/engine';
import { duelOpen, startDuel } from '../src/game/combat/duel';
import { mateTension } from '../src/game/combat/mateTension';
import { devoteChance, makeRowDuel, setRowView, type RowDuel } from '../src/game/combat/rowDuel';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Foe, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { P } from '../src/game/player/player';
import { loadGame, saveGame } from '../src/game/save';
import { carriedBody, lyingBodies } from '../src/game/player/bodyCarry';
import { rawOrigin } from '../src/game/rules/relicOrigin';
import { isCrafted } from '../src/game/units/crafted';
import { addTension, addTrauma } from '../src/game/units/people';
import { addBond } from '../src/game/units/relations';
import { dayOf } from '../src/game/core/time';
import { addItem } from '../src/game/player/inventory';
import { copingOf } from '../src/game/units/coping';
import { canComfortToday, comfort } from '../src/game/village/comfort';
import { foughtTogether, giftCalm, giveGift, judgeGift, knownTasteFacts, tasteOf } from '../src/game/village/gifts';
import { KIN_LOSS } from '../src/game/village/traces';
import { stepWorld } from '../src/game/world';
import { PLAYER_ID, rememberAlone } from '../src/game/units/thoughts';
import { dialogKey, dialogOpen, frontChoiceLabels, pickChoice, pickLastChoice } from '../src/game/ui/choice';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
const closeAll = () => { for (let i = 0; dialogOpen() && i < 40; i++) if (frontChoiceLabels().length) pickLastChoice(); else dialogKey('Escape'); };
let row: RowDuel, done: () => void;
setRowView((r, end) => { row = r; done = end; return { destroy() {} }; });

const tr = { 연방신뢰: 15, 인정: 30, 자기보호: 65, 야망: 65, 의리: 40, 사교성: 35 };
const bandit = (): Foe => ({ kind: 'bandit', name: '도적', x: P.x + 1, y: P.y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: true, sight: 12, desc: '', tr });
/** 식구가 있는 직접 만든 주민 하나와 함께(follow) 또는 지나가던 그 사람과 도적을 만난다 */
function meet(foes: number, follow = true): Npc {
  seedEvents(412);
  initVillage();
  Object.assign(G, { paused: false, mystery: null, mysteryEnd: 'silent', mins: 40 * 1440 + 12 * 60 });
  Object.assign(P, { story: 'free', gone: false, form: 'human', arm: null, stress: 0, x: 20, y: 200 });
  const mate = G.npcs.find((n) => isCrafted(n) && !n.partyRole && !n.loner && n !== G.captain && n !== G.culprit && n.home !== P.home && !n.home.visitor && !n.outsider &&
    !n.mat.startsWith('아직') && G.npcs.some((o) => o !== n && o.home === n.home))!;
  Object.assign(mate, { x: P.x, y: P.y + 1 }, follow ? { follow: true, attitude: '우호', mateDay: 40 } : {});
  if (follow) mate.mateDay = Math.floor(G.mins / 1440);
  for (const k of ['머리', '몸통', '왼팔', '오른팔', '왼다리', '오른다리'] as const) P.body[k].hp = P.body[k].max;
  G.foes = Array.from({ length: foes }, bandit);
  assert.ok(!duelOpen(), '앞의 싸움을 닫았다');
  startDuel(G.foes[0], mate, G.foes.slice(1));
  assert.ok(duelOpen());
  for (const m of row.mates) if (m.unit.into) m.unit.devote = 0; // 뒤틀림을 보는 판이다. 헌신은 5에서 켠다
  return mate;
}
const mateUnit = () => row.mates[0].unit;
/** 다음 제 차례에 불안이 돌아 긴장이 200을 넘는다 */
const brink = () => { mateUnit().stress = 199; mateUnit().mind = null; mateUnit().dots.push({ kind: 'dread', n: 20, turns: 3 } as never); };
const until = (b: Battle, ok: () => boolean) => { for (let i = 0; i < 3000 && !b.outcome && !ok(); i++) autoAct(b); };
/** 적이 손쓰지 못하는 동안 주인공 차례까지 넘긴다 */
const toHero = (b: Battle) => { for (let i = 0; i < 300 && actor(b)?.id !== 'hero0'; i++) { for (const f of b.foes) f.stunned = true; if (!act(b, { kind: 'pass' })) break; } assert.equal(actor(b)?.id, 'hero0'); assert.ok(unitOf(b, 'hero1')); for (const f of b.foes) f.stunned = true; };
const finish = () => { done(); closeAll(); };

// 데려간 사람을 잃으면 식구와의 인연만 한 번 내려가고, 탓하는 기억은 남지 않는다 (2027-01-02 사용자 결정)
const kinOf = (mate: Npc) => G.npcs.filter((n) => { n.bond = 20; return n !== mate && n.home === mate.home; });
const onlyKinDropped = (kin: Npc[]) => {
  assert.ok(kin.length && kin.every((n) => n.bond === 20 + KIN_LOSS), '제 손으로 쓰러뜨려도 두 번 내려가지 않는다');
  assert.ok(!G.npcs.some((n) => n.thoughts?.some((t) => t.kind === 'blame' && t.targetId === PLAYER_ID)));
};
// 1. 고정 인물도 뒤틀려 적의 맨 앞에 서고, 쓰러뜨리면 세계에서도 사라진다
{
  const mate = meet(1), b = row.battle;
  for (const f of b.foes) { f.max = 400; f.hp = 400; } // 먼저 끝나지 않게
  row.hero.max = row.hero.hp = 900;
  const calm = row.hero.stress;
  brink();
  until(b, () => !!b.turned);
  const foe = b.turned!.hero1;
  assert.ok(foe && foe.side === 'foe' && !foe.hero && foe.profile.art.startsWith('twisted/'));
  assert.equal(b.foes[0], foe);
  assert.ok(!b.heroes.some((u) => u.id === 'hero1') && !b.outcome && !b.snapping?.length);
  const seen = b.events.map((e) => e.t);
  assert.ok(seen.indexOf('glow') >= 0 && seen.indexOf('twist') > seen.indexOf('glow') && !seen.includes('plead'));
  assert.ok(!b.events.some((e) => e.t === 'say' && e.text === '심장이 멎는다'));
  assert.ok(row.hero.stress >= calm);
  for (const f of b.foes) f.hp = Math.min(f.hp, 1);
  until(b, () => false);
  assert.equal(b.outcome, 'win');
  const kin = kinOf(mate);
  finish();
  assert.ok(!G.npcs.includes(mate), '직접 만든 주민도 마을에서 사라진다');
  assert.ok(!G.foes.some((f) => f.origin === mate.name), '쓰러뜨렸으면 돌아다니지 않는다');
  const entry = G.chronicle.filter((e) => e.kind === 'twist' && e.who.includes(mate.id));
  assert.equal(entry.length, 1);
  onlyKinDropped(kin);
}
// 2. 지면 뒤틀린 동료가 그 자리에 남고, 저장해도 남는다
{
  const mate = meet(1), b = row.battle;
  brink();
  until(b, () => !!b.turned);
  assert.ok(b.turned);
  row.hero.hp = 0; row.hero.door = true;
  const from = b.turned.hero1;
  from.hp = Math.round(from.max / 2);
  for (let i = 0; i < 3000 && !b.outcome; i++) { row.hero.hp = 0; autoAct(b); }
  assert.equal(b.outcome, 'lose');
  finish();
  const left = G.foes.filter((f) => f.origin === mate.name);
  assert.equal(left.length, 1);
  assert.ok(left[0].hp > 0 && left[0].hp < left[0].max, '싸움에서 입은 상처를 지닌다');
  assert.ok(!G.npcs.includes(mate));
  store.clear();
  saveGame();
  assert.ok([...store.values()].some((v) => v.includes(mate.name)), '저장됐다');
  G.foes = [];
  loadGame();
  assert.ok(G.foes.some((f) => f.origin === mate.name) && !G.npcs.some((n) => n.id === mate.id));
}
// 3. 적이 이미 넷이어도 맨 앞에 한 칸으로 끼어들고, 판이 끝까지 간다
{
  meet(4);
  const b = row.battle;
  for (const f of b.foes) { f.max = 400; f.hp = 400; }
  row.hero.max = row.hero.hp = 900;
  brink();
  until(b, () => !!b.turned);
  assert.ok(b.turned && b.foes.length === 5 && b.foes[0].profile.size === 1);
  for (const f of b.foes) f.hp = 1;
  until(b, () => false);
  assert.ok(b.outcome);
  finish();
}
// 4. 각성한 동료는 0으로 가라앉고, 지나가다 끼어든 주민은 전처럼 심장이 멎는다
{
  meet(1);
  const b = row.battle;
  brink();
  mateUnit().mind = { id: 'test', name: '', good: true, buff: {}, acts: {} } as never;
  until(b, () => mateUnit().stress < 100);
  assert.ok(!b.turned && unitOf(b, 'hero1'));
  until(b, () => false);
  finish();

  const passer = meet(1, false);
  assert.ok(!mateUnit().into, '따라나선 사람이 아니면 뒤틀리지 않는다');
  brink();
  const c = row.battle;
  until(c, () => c.events.some((e) => e.t === 'say' && e.text === '심장이 멎는다'));
  assert.ok(!c.turned && c.events.some((e) => e.t === 'say' && e.text === '심장이 멎는다'));
  assert.ok(G.npcs.includes(passer));
  assert.ok(!row.hero.into && (actor(c) || c.outcome), '주인공은 전과 같다');
  until(c, () => false);
  finish();
}
// 5. 헌신: 확률은 인연 0에서 25, 100에서 95. 적 모두가 갑옷과 상관없이 15~25 다치고, 고정 인물도 정말 죽는다
/** 주인공 차례에 동료의 긴장이 200에 닿았다. devote = 헌신할 확률 */
const snap = (b: Battle, devote: number) => { toHero(b); Object.assign(mateUnit(), { stress: 200, devote }); b.snapping = ['hero1']; };
const bodyOf = (mate: Npc) => G.familyRelics.find((r) => r.origin.id === mate.id);
{
  assert.deepEqual([-50, 0, 10, 30, 70, 100].map(devoteChance), [25, 25, 32, 46, 74, 95]);
  const mate = meet(2), b = row.battle;
  mate.bond = 30;
  assert.equal(makeRowDuel(G.foes[0], [], [mate], null).mates[0].unit.devote, 46);
  row.hero.max = row.hero.hp = 900;
  for (const f of b.foes) { f.max = f.hp = 400; f.profile = { ...f.profile, prot: 80, foe: { ...f.profile.foe!, shell: true } }; }
  snap(b, 100);
  act(b, { kind: 'pass' });
  const e = b.events.find((x) => x.t === 'devote')!;
  assert.ok(e.t === 'devote' && e.id === 'hero1' && e.hits.length === 2);
  for (const h of e.hits) {
    assert.ok(h.dmg >= 15 && h.dmg <= 25);
    assert.equal(e.snap.foes.find((f) => f.id === h.id)!.hp, 400 - h.dmg);
  }
  const seen = b.events.map((x) => x.t);
  assert.ok(seen.indexOf('glow') >= 0 && seen.indexOf('glow') < seen.indexOf('devote') && !seen.includes('twist') && !seen.includes('plead'));
  assert.ok(!b.turned && !unitOf(b, 'hero1') && !b.outcome && actor(b));
  for (const f of b.foes) f.hp = 1;
  until(b, () => false);
  assert.equal(b.outcome, 'win');
  const kin = kinOf(mate);
  P.stress = 0;
  P.carryBody = undefined;
  mate.giftRelics = undefined;
  done();
  assert.ok(!G.npcs.includes(mate) && !G.foes.some((f) => f.origin === mate.name) && !G.corpses.some((c) => c.name === mate.name));
  const body = bodyOf(mate)!;
  assert.ok(body.grade === '영웅' && body.habit === 'loyal' && body.state.kind === 'raw' && body.state.spot, '고르기 전에도 몸은 그 자리에 있다');
  assert.ok(rawOrigin(body).includes('함께 싸우다') && !rawOrigin(body).includes('배울 길'));
  for (let i = 0; dialogOpen() && !frontChoiceLabels().includes('가져간다') && i < 40; i++) dialogKey('Escape');
  assert.deepEqual(frontChoiceLabels(), ['가져간다', '두고 간다']);
  assert.ok(pickChoice('가져간다'));
  assert.equal(carriedBody(), body);
  closeAll();
  onlyKinDropped(kin);
  assert.equal(G.chronicle.filter((x) => x.kind === 'wholeBody' && x.who.includes(mate.id)).length, 1);
  store.clear(); saveGame(); loadGame();
  assert.ok(bodyOf(mate) && carriedBody() === bodyOf(mate) && !G.npcs.some((n) => n.id === mate.id));
}
// 5-2. 바친 몸이 남은 적을 모두 쓰러뜨리면 이긴다. 두고 가면 그 자리에 남는다
{
  const mate = meet(3), b = row.battle;
  P.carryBody = undefined;
  snap(b, 100);
  for (const f of b.foes) f.hp = 1;
  act(b, { kind: 'pass' });
  assert.equal(b.outcome, 'win');
  assert.ok(Object.values(b.slain).every((by) => by === null));
  finish();
  const body = bodyOf(mate)!;
  assert.ok(lyingBodies().some((x) => x.r === body), '두고 갔다');
}
// 5-3. 물러난 참에 바치면 몸이 그 자리에 남고, 뒤틀리면 적으로 남는다
for (const devote of [100, 0]) {
  const mate = meet(1), b = row.battle;
  P.carryBody = undefined;
  for (const f of b.foes) { f.max = 400; f.hp = 400; }
  row.hero.max = row.hero.hp = 900;
  for (let i = 0; i < 20 && !b.outcome; i++) { snap(b, devote); b.snapping = undefined; mateUnit().stress = 190; mateUnit().mind = null; act(b, { kind: 'retreat' }); if (!b.outcome && !unitOf(b, 'hero1')) break; }
  assert.equal(b.outcome, 'fled');
  assert.equal(!!b.devoted, devote === 100);
  finish();
  assert.ok(!G.npcs.includes(mate));
  assert.equal(lyingBodies().some((x) => x.r === bodyOf(mate)), devote === 100);
  assert.equal(G.foes.some((f) => f.origin === mate.name), devote === 0);
}
// 6. 마지막 적이 쓰러진 참이어도 먼저 정해진다: 바치면 그대로 이기고, 뒤틀리면 싸움이 이어진다
for (const devote of [100, 0]) {
  meet(1);
  const b = row.battle;
  row.hero.max = row.hero.hp = 900;
  snap(b, devote);
  b.foes.splice(0);
  act(b, { kind: 'pass' });
  assert.equal(b.outcome, devote ? 'win' : null);
  assert.equal(!!b.turned && b.foes.length === 1, !devote);
  until(b, () => false);
  finish();
}
// 7. 마을에서 쌓인 것이 시작 긴장이 된다: 마음 + 요즘 괴로움 + 빈 주머니, 99까지
{
  const mate = meet(1);
  until(row.battle, () => false);
  finish();
  Object.assign(mate, { trauma: 0, thoughts: [], purse: 0, tension: undefined });
  mate.home.money = 50;
  assert.equal(mateTension(mate), 0);
  mate.trauma = 30;
  assert.equal(mateTension(mate), 30);
  rememberAlone(mate, 'hunger', dayOf());
  const hungry = mateTension(mate);
  assert.ok(hungry > 30, '굶은 기억이 올린다');
  mate.home.money = 0;
  assert.equal(mateTension(mate), hungry + 20);
  addTrauma(mate, -5); // 선물로 준 밥 (village/gifts.ts)
  assert.equal(mateTension(mate), hungry + 15);
  mate.trauma = 100;
  assert.equal(mateTension(mate), 99);
  const before = mate.trauma;
  mate.trauma = 40; mate.home.money = 50; mate.thoughts = [];
  G.foes = [bandit()]; Object.assign(mate, { x: P.x, y: P.y + 1, follow: true, attitude: '우호', mateDay: dayOf() });
  if (!G.npcs.includes(mate)) G.npcs.push(mate);
  for (const k of Object.values(mate.body)) if (k && typeof k === 'object' && 'hp' in k) (k as { hp: number; max: number }).hp = (k as { max: number }).max;
  const r = makeRowDuel(G.foes[0], [], [mate], null);
  assert.ok(r.mates[0].unit.stress >= 40 && before === 100);
}
// 8. 싸움에서 오른 긴장이 남아 다음 싸움에 이어지고, 잠·밥·술·위로·선물로 내려간다
{
  const mate = meet(1);
  const start = row.mates[0].stress!;
  assert.equal(start, mateUnit().stress);
  until(row.battle, () => false);
  if (!row.battle.heroes.includes(mateUnit())) assert.fail('동료가 살아남는 상황이어야 한다');
  mateUnit().stress = start + 60;
  finish();
  assert.equal(mate.tension, 60);
  Object.assign(mate, { trauma: 10, thoughts: [], purse: 50, comfortDay: undefined });
  assert.equal(mateTension(mate), 70);
  store.clear(); saveGame(); loadGame();
  const n = G.npcs.find((x) => x.id === mate.id)!;
  assert.equal(n.tension, 60, '저장해도 남는다');
  addTrauma(n, -4); // 여관 밥과 술 (tradeEconomy.ts payTavernMeal)
  assert.deepEqual([n.trauma, n.tension], [6, 60], '마음을 먼저 달랜다');
  addTrauma(n, -8);
  assert.deepEqual([n.trauma, n.tension], [0, 58], '남은 몫이 긴장을 내린다');
  assert.ok(canComfortToday(n), '마음이 멀쩡해도 긴장이 쌓였으면 위로할 수 있다');
  const way = ({ 털어놓음: 'listen', 분노: 'listen', 틀어박힘: 'food', 술: 'drink', '일에 몰두': 'work' } as const)[copingOf(n)];
  addItem(P.inv, 'bread', 1); G.money = 100; P.stamina = 100;
  assert.ok(comfort(n, way).matched);
  assert.equal(n.tension, 46);
  const taste = tasteOf(n), gift = taste.loved, bond = n.bond ?? 0;
  n.home.hunger = 0;
  addItem(P.inv, gift, 1);
  const { value } = judgeGift(n, gift);
  assert.deepEqual([giftCalm(n, gift), giftCalm(n, taste.liked[0]), giftCalm(n, taste.flower), giftCalm(n, taste.disliked)], [40, 20, 20, 0]);
  assert.ok(giveGift(n, gift) !== null);
  assert.deepEqual([n.tension, n.bond], [6, bond + value], '아주 좋아하는 것은 긴장 40, 인연은 전과 같다');
  assert.equal(giftCalm(n, gift), 20, '한 주에 두 번째는 절반');
  n.tension = 2; n.trauma = 0;
  addTrauma(n, -3);
  assert.ok(!('tension' in n) && mateTension(n) < 46);
  // 긴장이 풀린 채 끝난 싸움은 남은 긴장만 내리고 마음은 건드리지 않는다
  n.trauma = 30; addTension(n, -20);
  assert.deepEqual([n.trauma, n.tension], [30, undefined]);
}
// 8-2. 한 번 함께 싸우면 인연이 10까지 오르고 좋아하는 것을 안다. 아주 좋아하는 것은 친한 사이(인연 30)부터다 (2027-01-02 사용자 결정)
{
  const mate = meet(1), b = row.battle, t = tasteOf(mate);
  mate.bond = 3;
  P.knownTastes = {};
  for (const f of b.foes) f.hp = 1;
  until(b, () => false);
  assert.equal(b.outcome, 'win');
  finish();
  const known = () => P.knownTastes![mate.id];
  assert.ok(mate.bond === 10 && mate.foughtBeside);
  assert.deepEqual([known().loved, [...known().liked].sort()], [undefined, [...t.liked, t.flower].sort()]);
  assert.equal(knownTasteFacts(mate)[0][1], '?');
  addBond(mate, 19);
  assert.equal(known().loved, undefined);
  addBond(mate, 1);
  assert.equal(known().loved, t.loved);
  addBond(mate, -20);
  assert.equal(known().loved, t.loved, '한번 안 것은 잊지 않는다');
  const other = G.npcs.find((n) => n !== mate && !n.foughtBeside)!;
  other.bond = 0;
  addBond(other, 60);
  assert.equal(P.knownTastes![other.id], undefined, '함께 싸운 적이 없으면 저절로 알지 못한다');
  foughtTogether(other);
  assert.equal(other.bond, 60, '이미 가까우면 그대로다');
}
// 9. 밤을 넘기면 남은 긴장도 조금 가라앉는다
{
  initVillage();
  Object.assign(G, { paused: false, mins: 5 * 1440 - 2 });
  const n = G.npcs.find((x) => !x.home.visitor && x.home !== P.home)!;
  Object.assign(n, { trauma: 0, thoughts: [], tension: 50 });
  const day = dayOf();
  for (let i = 0; i < 20 && dayOf() === day; i++) stepWorld();
  assert.equal(dayOf(), day + 1);
  assert.equal(n.tension, 47, '하룻밤에 3 (world.ts 자정)');
}
console.log('동료의 긴장 200: 고정 인물도 뒤틀림·적의 맨 앞·세계에 남음·식구의 원망·각성과 지나가던 주민은 그대로·온몸을 바쳐 적을 침·시작 긴장·남는 긴장 확인');
