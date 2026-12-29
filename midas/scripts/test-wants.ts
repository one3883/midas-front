// 주민마다 바라는 것 하나 (village/wants.ts). 형편을 맞춰 놓고, 무엇을 바라고 한정된 것을 두고 어떻게 부딪치는지 본다
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { eventRandom, seedEvents } from '../src/game/core/random';
import type { Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { houses, lordH } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { LORD_HOUSE_PRICE } from '../src/game/rules/lodging';
import { loadGame, saveGame } from '../src/game/save';
import { family, npcDie } from '../src/game/units/people';
import { PLAYER_ID, THOUGHT_VALUES, thoughtsAbout } from '../src/game/units/thoughts';
import { LIFE_PRICE, finishTransform } from '../src/game/village/economy';
import { knightTripEvents } from '../src/game/village/knightTrip';
import { SCHOOL_FEE, joinSchool, schoolTurn, settleSchool, teacherOf } from '../src/game/village/knightSchool';
import { ensureLifeRecords, ensureNpcRel } from '../src/game/village/lifeStories';
import { lordHouseForSale } from '../src/game/village/lodging';
import { privateParticipant } from '../src/game/village/secrets';
import { blame } from '../src/game/village/traces';
import { chipIn, canChipIn, dueTurnedDown, resolveDue, shirks, wantEvents, wantFor } from '../src/game/village/wants';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
seedEvents(412);
initVillage();
P.story = 'main';
G.foes = [];
saveGame();
const KEY = [...store.keys()][0], first = store.get(KEY)!;
const D = 6, SIX = 360, NIGHT = 21 * 60 + 30;
const fresh = () => {
  store.set(KEY, first);
  loadGame();
  G.foes = []; G.secrets = []; G.mystery = null as never;
  G.partyTrip = G.knightTrip = G.crewTrip = G.loneTrip = null;
  G.mins = D * 1440 + NIGHT;
  ensureLifeRecords();
  for (const n of G.npcs) { n.thoughts = []; n.life!.rels = {}; delete n.want; n.life!.romance = { ...n.life!.romance, stage: '없음', score: 0, partnerId: undefined }; }
};
const named = (name: string): Npc => G.npcs.find((n) => n.name === name)!;
const tr = (n: Npc, 야망: number, 의리: number, 자기보호 = 50, 인정 = 50) => Object.assign(n.tr, { 야망, 의리, 자기보호, 인정 });
const rel = (a: Npc, b: Npc, score: number) => { ensureNpcRel(a, b.id, b.name)!.score = score; };
const lovers = (a: Npc, b: Npc) => {
  a.life!.romance = { ...a.life!.romance, stage: '연인', score: 60, partnerId: b.id, partnerName: b.name };
  b.life!.romance = { ...b.life!.romance, stage: '연인', score: 60, partnerId: a.id, partnerName: a.name };
};
const coins = () => houses.reduce((a, h) => a + h.money, 0) + (houses.includes(lordH) ? 0 : lordH.money) + G.npcs.reduce((a, n) => a + (n.purse ?? 0), 0);
const kinds = (n: Npc, id: number) => (n.thoughts ?? []).filter((t) => t.targetId === id).map((t) => t.kind);

// 1) 무엇을 바랄지는 형편과 성향이 정하고, 매인 일이 없는 외지인·주인공 식구에게는 없다
fresh();
const [levi, randall] = [named('레온'), named('랜들')];
tr(levi, 80, 60); tr(randall, 30, 60);
assert.equal(wantFor(levi, D)?.kind, 'lesson');
assert.equal(wantFor(randall, D), undefined, '욕심도 갈등도 없으면 없다');
rel(randall, levi, -1);
assert.equal(wantFor(randall, D)?.kind, 'house', '식구와 틀어지면 나가고 싶다');
G.secrets = [{ status: 'hidden', kind: 'twistedKin', houseIdx: -1, culpritId: levi.id } as never];
assert.ok(privateParticipant(levi.id) && !wantFor(levi, D), '비밀을 안은 사람은 뺀다');
for (const n of G.npcs) if (n.outsider || n.job === '학생' || n.home === P.home || n.loner || n.partyRole) assert.equal(wantFor(n, D), undefined);

// 2) 오래 품고, 난수를 쓰지 않고, 저장하고 다시 열어도 남는다
fresh();
{
  const a = named('레온');
  tr(a, 80, 60);
  const before = eventRandom.seed;
  wantEvents(D, SIX);
  assert.equal(eventRandom.seed, before);
  assert.equal(a.want?.kind, 'lesson');
  tr(a, 80, 0);
  wantEvents(D + 1, SIX);
  assert.deepEqual([a.want?.kind, a.want?.since], ['lesson', D], '성향이 조금 달라져도 바꾸지 않는다');
  a.purse = 33;
  saveGame(); loadGame();
  assert.deepEqual([named('레온').want?.kind, named('레온').purse], ['lesson', 33]);
}

// 3) 번 돈을 모은다. 집을 가난하게 만들지 않고, 돈은 늘거나 줄지 않는다. 집이 굶으면 내놓거나 숨긴다
fresh();
{
  const a = named('레온'), b = named('랜들'), h = a.home;
  tr(a, 80, 60);
  a.want = { kind: 'lesson', since: D };
  a.dailyPay = 9; h.money = 16;
  const sum = coins();
  wantEvents(D, NIGHT);
  assert.deepEqual([a.purse, h.money, coins()], [4, 12, sum]);
  a.dailyPay = 9;
  wantEvents(D, NIGHT);
  assert.equal(a.purse, 4, '가난한 집에서는 덜지 않는다');
  h.hunger = 2;
  const before = b.life!.rels![a.id]?.score ?? 0;
  wantEvents(D, NIGHT); wantEvents(D + 1, NIGHT);
  assert.deepEqual([a.purse, a.want?.hid, (b.life!.rels![a.id]?.score ?? 0) - before], [4, true, -5], '숨긴 일은 한 번만 틀어진다');
  tr(a, 80, 90);
  wantEvents(D + 2, NIGHT);
  assert.deepEqual([a.purse, h.money], [0, 16]);
  // 모으다 죽으면 그 돈은 집에 남는다
  a.purse = 10;
  const held = h.money;
  G.npcs = G.npcs.filter((n) => n !== b); // 품의 돈은 그대로 시신에 남으므로 합만 본다
  a.name = '품일꾼'; // 직접 만든 주민은 죽지 않는다 (units/crafted.ts)
  npcDie(a, '시험으로');
  assert.ok(h.money > held - 10 && (a.purse ?? 0) === 0);
}

// 4) 집 돈 500닢으로는 한 사람만 배운다: 오래 바란 사람이 먼저고, 밀린 식구는 서운하다. 제 돈으로 배우면 서운할 것이 없다
for (const own of [false, true]) {
  fresh();
  const [a, b] = [named('보드앵') ?? named('보두앵'), named('브로디')], h = a.home;
  for (const n of family(h)) n.mat = '뼈';
  tr(a, 60, 60); tr(b, 95, 60);
  a.want = { kind: 'lesson', since: 1 };
  b.want = { kind: 'lesson', since: 1 };
  h.money = own ? 20 : SCHOOL_FEE; h.hunger = 0;
  if (own) a.purse = SCHOOL_FEE;
  const sum = coins();
  G.mins = D * 1440 + 420;
  schoolTurn(D, 420);
  const [won, lost] = own ? [a, b] : [b, a];
  assert.deepEqual([won.school?.kind, lost.school, coins()], ['paid', undefined, sum]);
  assert.equal(h.money, own ? 20 : 0);
  assert.equal(lost.life!.rels![won.id]?.score, own ? undefined : -5);
}

// 5) 마지막 빈집: 많이 모은 사람이 사고, 돈을 쥐고 놓친 사람은 산 사람을 탓한다
fresh();
{
  const [a, b] = [named('레온'), named('마리아')];
  for (const n of [a, b]) n.want = { kind: 'house', since: 1 };
  // 아침에 수확물을 들고 있다고 바람을 버리지 않는다. 들고 있는 동안 이사만 미룬다
  a.carry = { cropId: 'wheat', qty: 1, purpose: 'harvest', targetHouseIdx: 0 };
  wantEvents(D, 360);
  assert.equal(a.want?.kind, 'house');
  a.purse = LORD_HOUSE_PRICE;
  const home = a.home;
  wantEvents(D, NIGHT);
  assert.ok(a.home === home && a.want?.kind === 'house');
  a.carry = null;
  a.want = b.want = { kind: 'house', since: 1 };
  a.purse = LORD_HOUSE_PRICE + 5; b.purse = LORD_HOUSE_PRICE;
  const last = lordHouseForSale()!;
  for (const h of houses) if (h !== last) h.lordOwned = undefined;
  const old = a.home, sum = coins();
  wantEvents(D, NIGHT);
  assert.ok(a.home === last && family(old).length > 0 && !a.want && a.purse === 0);
  assert.equal(coins(), sum);
  assert.ok(b.home !== last && b.want?.kind === 'house' && kinds(b, a.id).includes('blame'));
  assert.ok(G.chronicle.some((e) => e.kind === 'movedOut' && e.who.includes(a.id)));
  // 마지막 식구까지 떠난 살림집은 다시 영주의 빈집이 된다. 놓친 사람이 그 집을 산다
  const c = named('이사벨'), rest = family(c.home).filter((n) => n !== c);
  G.npcs = G.npcs.filter((n) => !rest.includes(n));
  const left = c.home;
  lovers(c, a);
  a.home.beds ??= [[0, 0], [0, 0]];
  c.want = { kind: 'together', since: 1, who: a.id };
  delete b.want;
  wantEvents(D + 1, NIGHT);
  assert.ok(c.home === a.home && left.lordOwned && lordHouseForSale() === left, '합치고 나온 집이 빈집이 된다');
}

// 6) 연인이 살림을 합치면, 그 사람을 바라던 사람은 상대를 탓한다. 그 집 식구가 싫어하면 막힌다
fresh();
{
  const [a, b, c] = [named('레온'), named('시릴'), named('브리아')];
  lovers(a, b);
  a.want = { kind: 'together', since: 1, who: b.id };
  c.want = { kind: 'together', since: 1, who: b.id };
  const maya = named('마야');
  // 식구가 거절하는 길을 보려면 먼저 들어갈 빈 침대가 있어야 한다.
  named('소피아').home = named('닐').home = c.home;
  rel(maya, a, -1);
  wantEvents(D, NIGHT);
  assert.ok(a.home !== b.home && kinds(a, maya.id).includes('refused') && a.want?.asked === 1);
  rel(maya, a, 0);
  a.want!.asked = undefined;
  wantEvents(D + 1, NIGHT);
  assert.ok(a.home === b.home && !a.want && !c.want);
  assert.deepEqual(kinds(c, a.id), ['blame']);
}

// 7) 계약: 원망이 있고 겁이 야망보다 큰 사람은 숨는다. 벼르는 동안에는 못 숨고, 깊으면 제 팔을 버려 풀려난다
fresh();
{
  const knight = teacherOf()!, [a, b] = [named('노라'), named('브로디')];
  for (const n of [a, b]) { delete n.school; joinSchool(n, 'bond'); }
  tr(a, 20, 50, 80); tr(b, 80, 50, 20);
  wantEvents(D, SIX);
  assert.ok(a.want?.kind === 'free' && b.want?.kind === 'free');
  assert.ok(!shirks(a, knight, D), '원망이 없으면 나간다');
  for (const n of [a, b]) blame(n, knight.id);
  assert.ok(shirks(a, knight, D) && !shirks(b, knight, D));
  G.weather = '맑음';
  G.mins = D * 1440 + 510;
  knightTripEvents(D, 510);
  assert.ok(kinds(knight, a.id).includes('refused') && kinds(b, a.id).includes('refused'), '남은 사람들이 서운해한다');
  assert.ok(!shirks(a, knight, D + 1), '벼르는 동안에는 숨지 못한다');
  G.mins = D * 1440 + NIGHT;
  [a.x, a.y] = a.home.floors[0];
  G.gameSeed = 1;
  wantEvents(D, NIGHT);
  assert.ok(a.transforming?.bond && !b.transforming);
  a.transforming!.fail = false;
  finishTransform(a);
  assert.ok(a.body.왼팔.hp === 0 && a.body.limbs?.length !== 0);
  settleSchool();
  assert.ok(!a.school && b.school, '팔을 잃어 계약이 끝났다');
}

// 8) 죽은 사람의 값: 줄 마음이 있으면 팔 한 짝 값까지 물고, 없으면 두 번 만에 접는다. 같은 일로 다시 나서지 않는다
fresh();
{
  const [a, b] = [named('레온'), named('마리아')];
  tr(a, 30, 90, 10); tr(b, 50, 50, 50, 100);
  a.want = undefined;
  blame(a, b.id);
  wantEvents(D, SIX);
  assert.deepEqual([a.want?.kind, a.want?.who], ['due', b.id]);
  rel(b, a, 60);
  b.home.money = 100;
  const had = a.home.money, sum = coins();
  resolveDue(a, b);
  assert.deepEqual([a.home.money - had, b.home.money, coins(), a.want], [LIFE_PRICE, 100 - LIFE_PRICE, sum, undefined]);
  assert.ok(thoughtsAbout(a.thoughts!, b.id, D).sum > THOUGHT_VALUES.blame[0], '원한이 누그러진다');
  a.thoughts = a.thoughts!.filter((t) => t.kind === 'blame');
  wantEvents(D + 1, SIX);
  assert.ok(a.want?.kind !== 'due', '결판난 일이다');

  const [c, e] = [named('이사벨'), named('마리아')];
  tr(c, 30, 90, 10); tr(e, 50, 50, 50, 0);
  blame(c, e.id);
  wantEvents(D, SIX);
  resolveDue(c, e);
  assert.ok(c.want?.asked === 1 && kinds(c, e.id).includes('refused'));
  resolveDue(c, e);
  wantEvents(D + 1, SIX);
  assert.ok(c.want?.kind !== 'due' && c.dueDay === D + 1);
  // 주인공도 같은 후보다
  const f = named('로렌스');
  tr(f, 30, 90, 10);
  P.gone = false;
  blame(f, PLAYER_ID);
  wantEvents(D, SIX);
  assert.equal(f.want?.who, PLAYER_ID);
  dueTurnedDown(f, D);
  assert.ok(f.want?.asked === 1 && kinds(f, PLAYER_ID).includes('refused'));
  // 주인공은 모으는 돈에 한 번 보탠다
  const g = named('랜들');
  g.want = { kind: 'house', since: 1 };
  chipIn(g, 20); chipIn(g, 20);
  assert.ok(g.purse === 20 && !canChipIn(g));
}
console.log('바라는 것 통과');
