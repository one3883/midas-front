// 굳은 몸을 들고 걸어가기: 잡은 사람은 잡화점까지, 식구는 대장간이나 잡화점까지, 산 사람은 잡화점에서 대장간까지 (village/bodyHaul.ts)
import assert from 'node:assert/strict';
import { killFoe } from '../src/game/combat/fieldCombat';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { FamilyRelic, Foe, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { generalStore, houses, lordH, smithyH, workFloors } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { setupPrologue } from '../src/game/prologue/ch4';
import { loadGame, saveGame } from '../src/game/save';
import { carriedBody } from '../src/game/player/bodyCarry';
import { rawOrigin } from '../src/game/rules/relicOrigin';
import { dialogKey, dialogOpen, frontChoiceLabels, frontText } from '../src/game/ui/choice';
import { inspectBodies, laidAt, laidBodies, laidNearP } from '../src/game/village/laidBodies';
import { stepNpc } from '../src/game/units/npcAI';
import { family } from '../src/game/units/people';
import { bodyWith, haulTurn, inArms } from '../src/game/village/bodyHaul';
import { openStore, storeSnapshot } from '../src/game/ui/storePanel';
import { craftRelics, stepRelicTrade, tradeArm } from '../src/game/village/relicTrade';
import { PLAYER_ID } from '../src/game/units/thoughts';
import { isRoamer } from '../src/game/village/venture';

const memory = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v), removeItem: (k: string) => memory.delete(k),
} });
seedEvents(412);
initVillage();
setupPrologue();
P.story = 'main';
G.paused = false;
G.gameSeed = 412;
saveGame();
const base = memory.get('midas-deungjan-v16')!;

function setup() {
  seedEvents(412);
  memory.set('midas-deungjan-v16', base);
  loadGame();
  P.story = 'main';
  P.gone = true;
  G.paused = false;
  G.foes = [];
  G.familyRelics = [];
  G.storeRelics = [];
  G.mins = 5 * 1440 + 600;
  const h = houses.find((b) => b.name === '창고지기의 집')!;
  const folk = family(h);
  for (const n of folk) { [n.x, n.y] = h.floors[0]; n.key = null; n.path = []; n.thoughts = []; }
  return { h, folk, smith: G.npcs.find((n) => n.job === '대장장이')! };
}
const inside = (u: { x: number; y: number }, b: typeof smithyH) => workFloors(b).some(([x, y]) => x === u.x && y === u.y);
const devoted = (h: typeof smithyH, look: Npc, more: Partial<FamilyRelic> = {}): FamilyRelic => {
  const r: FamilyRelic = {
    origin: { id: 9001, name: '옛 식구', day: 5 }, homeId: h.id, grade: '영웅', form: 'sword', habit: 'loyal', grudges: [], grievance: 'blocked',
    silentKin: [], protectedKin: [], state: { kind: 'body', x: h.floors[0][0], y: h.floors[0][1], look }, ...more,
  };
  G.familyRelics.push(r);
  return r;
};
/** done이 될 때까지 이 사람들만 걷는다. 걸린 차례를 돌려준다 */
function walk(who: Npc[], done: () => boolean, each?: () => void) {
  for (let i = 1; i <= 600; i++) {
    G.tick++;
    G.mins++;
    haulTurn(G.mins % 1440, 10);
    for (const n of who) stepNpc(n, 10);
    each?.();
    if (done()) return i;
  }
  assert.fail(`600차례 안에 끝나지 않았다: ${who.map((n) => `${n.name} ${n.key} ${n.x},${n.y}`)}`);
}

// 잡은 사람은 바로 들고, 걸어서 잡화점에 닿아야 돈이 된다. 도중에 저장해도 이어 간다. 한 번에 한 구만 든다
{
  setup();
  let n = G.npcs.find((m) => m.job === '경비병')!;
  const money = n.home.money, vault = lordH.money;
  const foe = (): Foe => ({ kind: 'tw', mat: '철', x: n.x, y: n.y, hp: 0, max: 9, body: undefined } as unknown as Foe);
  killFoe(foe(), n);
  assert.deepEqual(n.bodies, ['희귀']);
  assert.equal(bodyWith(n), 'twisted');
  killFoe(foe(), n);
  assert.deepEqual(n.bodies, ['희귀'], '두 구는 들지 못한다');
  let steps = 0;
  walk([n], () => ++steps === 3);
  assert.equal(n.key, 'haul');
  assert.ok(inArms(n));
  assert.equal(n.home.money, money, '걷는 동안에는 돈이 들어오지 않는다');
  saveGame();
  loadGame();
  n = G.npcs.find((m) => m.id === n.id)!;
  const took = walk([n], () => !n.bodies);
  assert.ok(took > 3 && inside(n, generalStore), '잡화점까지 걸어갔다');
  assert.equal(n.home.money, money + 75);
  assert.equal(lordH.money, vault - 75, '값은 영주가 치른다');
  assert.deepEqual(G.storeRelics!.map((r) => [r.body, r.state.kind, (r.state as { owner?: number }).owner]), [['희귀', 'raw', undefined]], '판 몸은 잡화점 재고가 된다');
  assert.equal(bodyWith(n), undefined);
}

// 식구의 몸: 가공비를 치르면 식구가 들고 대장간으로 간다. 들던 사람이 쓰러지면 그 자리에 놓이고 다른 식구가 이어 든다
{
  const { h, folk, smith } = setup();
  assert.ok(folk.length >= 2);
  const r = devoted(h, folk[0], { paid: true });
  walk(folk, () => folk.some((n) => n.haul?.held));
  const first = folk.find((n) => n.haul?.held)!;
  walk(folk, () => !inside(first, h));
  first.body.몸통.hp = 0;
  haulTurn(1, 10);
  assert.equal(first.haul, undefined);
  assert.ok(r.state.kind === 'body' && r.state.x === first.x && r.state.y === first.y, '쓰러진 자리에 놓인다');
  craftRelics(smith);
  assert.equal(r.state.kind, 'body', '길에 놓인 몸은 가공하지 못한다');
  const rest = folk.filter((n) => n !== first);
  walk(rest, () => rest.some((n) => n.haul?.held));
  assert.equal(bodyWith(rest.find((n) => n.haul)!), 'devoted');
  walk(rest, () => !rest.some((n) => n.haul));
  assert.ok(r.state.kind === 'body' && inside(r.state, smithyH));
  craftRelics(smith);
  assert.notEqual(r.state.kind, 'body');
}

// 가공비를 끝내 못 구하면 잡화점까지 들고 가서 넘긴다. 닿기 전에는 돈을 받지 못한다
{
  const { h, folk, smith } = setup();
  for (const b of houses) if (b !== lordH) b.money = 0;
  for (const n of G.npcs) n.purse = 0;
  const r = devoted(h, folk[0], { due: G.mins });
  stepRelicTrade(5, 600);
  assert.equal(r.state.kind, 'body');
  walk(folk, () => r.state.kind === 'raw', () => { if (r.state.kind === 'body') assert.equal(h.money, 0); });
  assert.equal(h.money, 40);
  // 돈이 없어 대장간에 가지 못한 몸은 유물이 되기 전에 잡화점 재고로 먼저 들어온다 (2026-12-31 사용자 결정)
  const arm = tradeArm(folk[0]).item; // 가공비가 있으면 바로 유물이 된다. 여기서는 몸을 판 40닢이 있다
  assert.ok(arm.relicId);
  h.money = 0;
  const poorArm = tradeArm(folk[1]).item;
  assert.equal(poorArm.relicId, undefined, '돈이 없으면 팔도 재료로 넘긴다');
  const buy = () => { openStore(smith, '', 'buy'); return storeSnapshot().entries.map((e) => [e.key, e.name]); };
  assert.deepEqual(buy().slice(0, 2).map(([, name]) => name), ['굳은 몸 (영웅)', '굳은 팔'], '사기 탭 맨 앞에 있다');
  craftRelics(smith);
  assert.equal(r.state.kind, 'raw', '그날은 대장장이가 가져가지 않는다');
  G.mins += 1440;
  craftRelics(smith);
  assert.equal(r.state.kind, 'shelf', '하루가 지나야 유물이 된다');
}

// 외곽 주민이 산 굳은 몸은 산 사람이 잡화점에서 들고 대장간에 가져간 뒤에 가공된다. 옮길 식구가 없으면 대장장이가 가지러 온다
{
  const { h, folk, smith } = setup();
  const buyer = G.npcs.find((n) => isRoamer(n) && n.life && !n.partyRole)!;
  const r = devoted(h, folk[0], { state: { kind: 'raw', at: G.mins, owner: buyer.id } });
  craftRelics(smith);
  assert.equal(r.state.kind, 'raw');
  let lifted = false;
  walk([buyer], () => r.state.kind === 'raw' && !!r.state.brought, () => { lifted ||= !!buyer.haul?.held && inside(buyer, generalStore); });
  assert.ok(lifted && inside(buyer, smithyH));
  craftRelics(smith);
  assert.notEqual(r.state.kind, 'raw');

  // 뒤틀린 자의 몸도 산 사람이 들고 간다
  setup();
  const again = G.npcs.find((n) => n.id === buyer.id)!, body = { key: 'twisted:1:0', seed: 1, body: '희귀' as const, state: { kind: 'raw' as const, at: G.mins, owner: again.id } };
  G.storeRelics = [body];
  craftRelics(smith);
  assert.equal(G.storeRelics[0]?.relicId, undefined, '들고 오기 전에는 가공하지 못한다');
  let kind: string | undefined;
  walk([again], () => !!(body.state as { brought?: true }).brought, () => { if (again.haul?.held) kind = bodyWith(again); });
  assert.equal(kind, 'twisted');
  craftRelics(smith);
  assert.ok(body.state.kind !== 'raw' || !G.storeRelics.includes(body));

  const b = setup();
  G.npcs = G.npcs.filter((n) => n.home !== b.h);
  const left = devoted(b.h, b.folk[0], { paid: true, payer: -101 });
  walk(family(smithyH), () => left.state.kind === 'body' && inside(left.state, smithyH) && !G.npcs.some((n) => n.haul));
}
// 땅에 놓인 굳은 몸을 누르면 누구였는지 나온다: 남의 몸은 보기만 하고, 내 것은 그 창에서 든다. 들려 가는 동안에는 땅에 없다
{
  const { h, folk } = setup();
  P.gone = false;
  P.carryBody = undefined;
  const why = { name: '옛 식구', job: '흙꾼', house: h.name, day: 5, hunger: 0, money: 3, pressers: [folk[0].name] };
  const r = devoted(h, folk[0], { why });
  const [x, y] = smithyH.floors[0];
  if (r.state.kind === 'body') [r.state.x, r.state.y] = [x, y];
  [P.x, P.y] = [x, y];
  assert.equal(laidNearP()[0].from, r);
  assert.equal(laidNearP()[0].kind, 'devoted');
  inspectBodies(laidAt(x, y));
  for (const part of ['옛 식구', '흙꾼', folk[0].name, '영웅']) assert.ok(frontText().includes(part), part);
  assert.deepEqual(frontChoiceLabels(), ['물러선다'], '남의 몸은 들지 못한다');
  const bearer = folk[0];
  bearer.haul = { relic: r.origin.id, held: true };
  bearer.key = 'haul';
  assert.equal(laidBodies().length, 0, '들려 가는 몸은 땅에 없다');
  bearer.key = 'sleep';
  assert.equal(laidAt(bearer.x, bearer.y)[0].from, r, '누워 있는 동안은 발치에 있다');
  bearer.haul = undefined;
  // 잡은 이웃의 몸을 발치에 둔 주민
  bearer.bodies = ['희귀'];
  bearer.bodyWhy = { ...why, name: '옛 이웃', twisted: true };
  assert.ok(rawOrigin(laidAt(bearer.x, bearer.y)[0].from).includes('옛 이웃'));
  delete bearer.bodies;
  delete bearer.bodyWhy;
}
// 내 몸은 빈손일 때만 드는 단추가 있다
{
  setup();
  P.gone = false;
  P.carryBody = undefined;
  [P.x, P.y] = smithyH.floors[0];
  const mine = (key: string) => ({ key, seed: 1, body: '희귀' as const, why: { name: `이웃 ${key}`, job: '', house: '', day: 4, hunger: 0, twisted: true as const }, state: { kind: 'raw' as const, at: G.mins, owner: PLAYER_ID, spot: [P.x, P.y] as [number, number] } });
  G.storeRelics = [mine('a'), mine('b')];
  while (dialogOpen()) dialogKey('Enter');
  inspectBodies(laidAt(P.x, P.y));
  assert.ok(frontText().includes('이웃 a') && frontText().includes('이웃 b'), '한 칸에 겹친 몸은 모두 적는다');
  assert.deepEqual(frontChoiceLabels(), ['굳은 몸을 든다', '물러선다']);
  while (dialogOpen()) dialogKey('Enter');
  assert.equal(carriedBody(), G.storeRelics[0]);
  inspectBodies(laidAt(P.x, P.y));
  assert.deepEqual(frontChoiceLabels(), ['물러선다'], '손이 찼으면 들지 못한다');
  while (dialogOpen()) dialogKey('Enter');
}
console.log('굳은 몸 들고 가기: 잡은 사람·식구·산 사람이 걸어서 옮기고, 닿아야 팔리고 가공된다');
