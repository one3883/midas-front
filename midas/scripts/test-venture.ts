// 여관 파티와 라그나 (village/venture.ts·loner.ts·classmateCompanion.ts, docs/village-plan.md 5단계)
// 승률은 검사하지 않는다. 부르기·거절·몫·돈의 합·의뢰 겹침·저장만 본다.
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { eventRandom, seedEvents } from '../src/game/core/random';
import type { ChoiceOption, Foe, Npc } from '../src/game/core/types';
import { combatSides } from '../src/game/combat/combat';
import { bodyRatio, mateProfile } from '../src/game/combat/rowDuel';
import { initVillage } from '../src/game/initVillage';
import { innH, lordH, B } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { loadGame, saveGame } from '../src/game/save';
import { isCrafted } from '../src/game/units/crafted';
import { plan } from '../src/game/units/schedule';
import { mateOptions, mateTurn } from '../src/game/village/classmateCompanion';
import { simulateCrew } from '../src/game/village/crewTrip';
import { knightTripEvents } from '../src/game/village/knightTrip';
import { stepLodging } from '../src/game/village/lodging';
import { lonerOf } from '../src/game/village/loner';
import { collectPay, partyOut, playerShare, questOf, questWon, takeQuest, withClaim } from '../src/game/village/questBoard';
import { TRIP_HOME, TRIP_START, onTrip } from '../src/game/village/questParty';
import { buildQuestFoes } from '../src/game/village/questBattle';
import { questTripEvents } from '../src/game/village/questTrip';
import { canWorkNpc } from '../src/game/village/farmEconomy';
import { canVenture, daring, gatherCrew, isRoamer, refusal, ventureEvents } from '../src/game/village/venture';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
seedEvents(412);
initVillage();
P.story = 'main';
G.foes = [];
G.weather = '맑음';
saveGame();
const KEY = [...store.keys()][0], first = store.get(KEY)!;
const fresh = () => {
  store.set(KEY, first);
  G.paused = false;
  loadGame();
  G.foes = [];
  G.weather = '맑음';
  G.partyTrip = G.knightTrip = G.crewTrip = G.loneTrip = null;
  G.questBoard = null;
  lordH.money = 5000;
};
const at = (d: number, t: number) => { G.mins = d * 1440 + t; };
const go = (d: number, t: number) => { at(d, t); ventureEvents(d, t); };
const named = (name: string): Npc => G.npcs.find((n) => n.name === name)!;
const pockets = () => G.corpses.reduce((n, c) => n + c.purse, 0);
const wealth = () => G.money + B.reduce((n, h) => n + h.money, 0) + G.npcs.reduce((n, m) => n + (m.purse ?? 0), 0) + pockets()
  + [G.partyTrip, G.knightTrip, G.crewTrip, G.loneTrip].reduce((n, t) => n + (t?.pay ?? 0), 0) + (G.questBoard?.taken?.pay ?? 0);
const put = (n: { x: number; y: number }, [x, y]: readonly number[]) => { n.x = x; n.y = y; };

// 1) 여관에서 부른다. 거절은 상태로만 정해지고 난수를 쓰지 않는다
fresh();
at(5, TRIP_START);
assert.deepEqual(gatherCrew(5).map((n) => n.id), [84, 83, 3, 12], '씨앗 412의 변경 전 주민 파티와 편성 순서');
const inn = innH.floors, gal = named('갈리아');
put(P, inn[0]); put(gal, inn[1]);
const ask = (n: Npc): ChoiceOption | undefined => mateOptions(n).find((o) => o.label.includes('외곽'));
at(5, 12 * 60);
assert.equal(ask(gal), undefined, '낮에는 묻지 못한다');
at(5, 19 * 60);
assert.ok(ask(gal));
put(gal, B.find((h) => h !== innH && h.floors.length)!.floors[0]);
assert.equal(ask(gal), undefined, '여관에 와 있어야 한다');
put(gal, inn[1]);
for (const n of G.npcs.filter((m) => m.partyRole || m.loner)) { put(n, inn[2]); assert.equal(ask(n), undefined, `${n.name}은 부를 수 없다`); }
gal.bond = 0;
assert.equal(refusal(gal), 'stranger');
ask(gal)!.fn();
assert.equal(gal.ventureDay, undefined, '못 미더우면 약속하지 않는다');
gal.bond = 20;
assert.equal(refusal(gal), 'stranger', '아는 사이인 고정 주민은 거절한다');
gal.bond = 30;
assert.equal(refusal(gal), null);
const cy = named('사이러스');
cy.bond = 30;
cy.tr.야망 = 10;
cy.tr.자기보호 = 70;
assert.equal(refusal(cy), 'afraid');
cy.bond = 60;
assert.equal(refusal(cy), null, '가까워지면 겁을 누른다');
cy.bond = 30; cy.home.hunger = 2;
assert.equal(refusal(cy), null, '집이 위태로우면 나선다');
cy.body.몸통.hp = 1;
assert.equal(refusal(cy), 'tired');

// 마을 어른이면 누구나 부를 수 있다. 자리를 비우지 못하는 사람과 주인공 부모는 뺀다
at(5, 19 * 60);
const lily = named('릴리');
put(lily, inn[3]);
assert.ok(ask(lily) && !isRoamer(lily) && lily.common && (lily.bond ?? 0) === 0, '외곽을 돈 적 없는 농부도 부른다');
ask(lily)!.fn();
assert.equal(lily.ventureDay, 6);
delete lily.ventureDay;
for (const n of G.npcs.filter((m) => ['영주', '경비대장', '교사', '의원', '마법사', '학생'].includes(m.job) || m.home === P.home || m.outsider)) assert.ok(!canVenture(n), n.name);

// 2) 이튿날 아침에 와서 성 밖에 다녀오면 헤어진다. 약속은 저장된다
seedEvents(7);
ask(gal)!.fn();
assert.equal(gal.ventureDay, 6);
assert.equal(((v) => { seedEvents(7); return v === eventRandom(); })(eventRandom()), true);
G.paused = false;
saveGame(); loadGame();
const g2 = named('갈리아');
at(6, 7 * 60); mateTurn(6, 7 * 60);

assert.ok(g2.follow && g2.mateDay === 6);
assert.ok(!gatherCrew(6).includes(g2), '주인공과 나가는 사람은 주민 파티에 들지 않는다');
put(P, [60, 200]); put(g2, [61, 200]);
mateTurn(6, 9 * 60);
assert.ok(g2.follow);
const bear = { kind: 'bear', name: '곰', x: 62, y: 200, hp: 20, max: 20 } as Foe;
G.foes = [bear];
assert.ok(combatSides([bear]).allies.includes(g2), '함께 싸운다');
g2.bond = 10; // 새로 부르지는 못해도 이미 다니는 동료는 계속 온다
G.paused = false;
saveGame(); loadGame();
const g3 = named('갈리아');
assert.ok(g3.follow && g3.ventureOut, '함께 다니는 중에 저장해도 같다');
mateTurn(6, 10 * 60);
assert.ok(g3.follow);
put(P, [140, 130]); put(g3, [141, 130]);
mateTurn(6, 15 * 60);
assert.ok(!g3.follow && g3.ventureDay === undefined, '마을에 돌아오면 헤어진다');

// 3) 몫: 나간 사람 수로 똑같이 나누고 남은 닢은 주인공. 죽은 사람 몫은 그 집
fresh();
const [a, b] = [named('갈리아'), named('브로디')];
G.questBoard = { taken: { id: 'pitTop', pay: 35, until: 99 } };
let sum = wealth();
const had = [G.money, a.home.money, b.home.money], hb = b.home;
withClaim({ mates: [a, b], loner: false, killer: a }, () => questWon('pitTop'));
assert.equal(playerShare(G.questBoard.taken!), 13);
G.npcs = G.npcs.filter((n) => n !== b);
G.paused = false;
saveGame(); loadGame();
sum = wealth();
const homeA = named('갈리아').home, homeB = B.find((h) => h.name === hb.name)!;
assert.equal(collectPay(), 13);
assert.equal(wealth(), sum);
if (homeA !== homeB) assert.deepEqual([homeA.money - had[1], homeB.money - had[2]], [11, 11]);

// 4) 라그나가 낀 싸움: 마지막으로 죽인 사람이 다 갖는다
fresh();
const rag = lonerOf()!;
for (const killer of [rag, null]) for (const his of [false, true]) {
  G.questBoard = his ? null : { taken: { id: 'pitTop', pay: 35, until: 99 } };
  at(5, 700);
  G.loneTrip = his ? { day: 5, id: 'pitTop', pay: 35, crew: [rag.id], spots: [[1, 1]], arrive: 600, back: 900 } : null;
  sum = wealth();
  const [mine, purse] = [G.money, rag.purse!];
  withClaim({ mates: [rag], loner: true, killer }, () => questWon('pitTop'));
  if (killer) assert.deepEqual([G.money, rag.purse, G.questBoard], [mine, purse + 35, null], '주인공은 못 받는다');
  else if (his) assert.equal(G.money, mine + 35);
  else { assert.equal(collectPay(), 35); }
  assert.equal(wealth(), sum);
}
G.loneTrip = null;
bear.x = 62;
G.foes = [bear];
put(P, [60, 200]); put(rag, [61, 200]);
assert.ok(combatSides([bear]).allies.includes(rag), '곁에 있으면 끼어든다');
put(rag, [90, 200]);
assert.ok(!combatSides([bear]).allies.includes(rag), '멀리 있으면 오지 않는다');
assert.ok(mateProfile(rag).flash);
assert.ok(mateProfile(rag).hp > mateProfile(named('아이작') ?? G.npcs.find((n) => n.job === '교사')!).hp, '철의 기사보다 세다 (2026-12-28 사용자 결정, test-aces.ts)');

// 5) 노름과 숙소: 방값만 남기고 여관 금고로. 돈이 없어도 쫓겨나지 않고 집도 사지 않는다
fresh();
const r = lonerOf()!;
r.purse = 100; r.key = 'tavern'; put(r, innH.floors[0]);
sum = wealth();
go(5, 20 * 60);
assert.deepEqual([r.purse, wealth()], [3, sum]);
stepLodging();
assert.equal(r.purse, 0);
stepLodging();
assert.ok(r.lodger && !r.nomad);
r.purse = 100;
stepLodging();
assert.ok(r.lodger && r.home.visitor, '집을 사지 않는다');
assert.equal(plan(r, 19).key, 'tavern');

// 6) 하루에 주민 파티 하나, 라그나 하나. 넷 이하이고 같은 의뢰를 둘이 맡지 않는다
let crews = 0, lone = 0;
const days: number[] = [], seen = new Set<string>();
for (let d = 4; d < 24; d++) {
  fresh();
  at(d, TRIP_START);
  questTripEvents(d, TRIP_START);
  knightTripEvents(d, TRIP_START);
  ventureEvents(d, TRIP_START);
  const ids = [G.partyTrip, G.knightTrip, G.crewTrip, G.loneTrip].flatMap((t) => (t ? [t.id] : []));
  assert.equal(new Set(ids).size, ids.length);
  if (G.loneTrip) { lone++; assert.deepEqual(G.loneTrip.crew, [r.id]); }
  if (!G.crewTrip) continue;
  crews++; days.push(d);
  const crew = G.crewTrip.crew.map((id) => G.npcs.find((n) => n.id === id)!);
  assert.ok(crew.length >= 2 && crew.length <= 4 && crew.every(canVenture) && daring(crew[0]));
  assert.ok(crew.every(isRoamer), '한 번 나가면 외곽을 도는 사람이 된다');
  crew.forEach((n) => seen.add(n.name));
  assert.equal(canWorkNpc(crew[0]), false, '나가 있는 동안 마을 일을 하지 못한다');
  assert.ok(partyOut(G.crewTrip.id));
  assert.equal(takeQuest(G.crewTrip.id), false, '주인공도 맡지 못한다');
  assert.equal(plan(crew[0], 9).key, 'bondOut');
  crew[0].key = 'bondOut';
  assert.ok(onTrip(crew[0]));
}
assert.ok([...seen].some((name) => named(name)?.common), '서민도 나간다');
assert.ok(crews > 0 && lone > 0, `파티 ${crews}, 라그나 ${lone}`);

// 7) 하루를 끝까지: 저장해도 같고, 난수를 쓰지 않고, 돈의 합이 같고, 죽은 사람은 빠진다
const whole = (d: number, cut: boolean) => {
  fresh();
  go(d, TRIP_START);
  for (const t of [G.crewTrip, G.loneTrip]) t?.crew.forEach((id, k) => put(G.npcs.find((n) => n.id === id)!, t.spots[k]));
  const before = wealth();
  seedEvents(7);
  for (let t = TRIP_START + 2; t < TRIP_HOME; t += 2) {
    const [c, l] = [G.crewTrip, G.loneTrip];
    if ([c, l].some((x) => x && t >= x.back && !x.result)) break;
    go(d, t);
  }
  assert.equal(((v) => { seedEvents(7); return v === eventRandom(); })(eventRandom()), true, '사건 난수를 쓰지 않는다');
  if (cut) { saveGame(); loadGame(); }
  go(d, TRIP_HOME - 2);
  go(d, TRIP_HOME);
  assert.equal(wealth(), before, '돈의 합');
  for (const t of [G.crewTrip, G.loneTrip]) {
    assert.ok(!t || (t.result && t.pay === 0));
    for (const c of t?.fight?.crew ?? []) {
      const n = G.npcs.find((m) => m.id === c.id);
      assert.equal(!!n, c.after > 0 || (!!n && isCrafted(n)), '고정 주민은 쓰러져도 크게 다친 채 돌아온다');
      if (n && c.after < c.from - 0.05) assert.ok(bodyRatio(n.body) < 1);
    }
  }
  return JSON.stringify([G.crewTrip, G.loneTrip]);
};
for (const d of days.slice(0, 5)) {
  const once = whole(d, false);
  assert.equal(whole(d, false), once);
  assert.equal(whole(d, true), once, '나간 중에 저장하고 불러와도 같다');
}
// 문턱에서 물러난 사람은 살아 돌아온다 (체력 0을 죽음으로 세지 않는다)
fresh();
const hard = buildQuestFoes('rocks')!.foes;
const runs = Array.from({ length: 200 }, (_, s) => simulateCrew(s + 1, [{ npc: G.npcs.find((n) => n.job === '교사')!, from: 1 }], hard));
assert.ok(runs.some((f) => !f.won && f.crew[0].after > 0), '혼자서도 물러나 살 수 있다');
assert.ok(runs.every((f) => !f.won || f.crew[0].after > 0), '이긴 사람은 살아 있다');
fresh();
G.weather = '폭풍';
go(days[0], TRIP_START);
assert.ok(!G.crewTrip && !G.loneTrip);

// 8) 옛 저장에 한 번만 들어온다. 죽은 뒤에는 되살아나지 않는다
const old = JSON.parse(first);
delete old.loner;
old.npcs = old.npcs.filter((n: Npc) => !n.loner);
store.set(KEY, JSON.stringify(old));
loadGame();
assert.equal(G.npcs.filter((n) => n.loner).length, 1);
G.npcs = G.npcs.filter((n) => !n.loner);
G.paused = false;
saveGame(); loadGame();
assert.equal(lonerOf(), undefined);
assert.ok(questOf('pitTop'));
console.log(`여관 파티와 라그나 통과 (20일 가운데 파티 ${crews}일, 라그나 ${lone}일)`);
