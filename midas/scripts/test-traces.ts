// 함께 겪은 일이 남기는 기억 (village/traces.ts). 무엇을 하게 되는지는 검사하지 않고, 남은 상태와 그것을 읽는 문턱만 본다
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { eventRandom, seedEvents } from '../src/game/core/random';
import type { KnightTrip, Npc } from '../src/game/core/types';
import { applyRow, makeRowDuel } from '../src/game/combat/rowDuel';
import { initVillage } from '../src/game/initVillage';
import { clinicH, lordH, school, workFloors } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { loadGame, saveGame } from '../src/game/save';
import { family, npcDie } from '../src/game/units/people';
import { NO_TARGET, PLAYER_ID, THOUGHT_VALUES, thoughtsAbout } from '../src/game/units/thoughts';
import { memorySentence } from '../src/game/units/moodLines';
import { settleTrip } from '../src/game/village/crewTrip';
import { rescuerDeliver } from '../src/game/village/downedHelp';
import { knightTripEvents } from '../src/game/village/knightTrip';
import { LESSONS, schoolTurn, teacherOf } from '../src/game/village/knightSchool';
import { privateParticipant } from '../src/game/village/secrets';
import { blame, KIN_LOSS, rootOf } from '../src/game/village/traces';
import { joinSchool } from '../src/game/village/knightSchool';
import { stepRevenge } from '../src/game/village/socialDrama';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
seedEvents(412);
initVillage();
P.story = 'main';
G.foes = [];
saveGame();
const KEY = [...store.keys()][0], first = store.get(KEY)!;
const D = 6;
const fresh = () => {
  store.set(KEY, first);
  loadGame();
  G.foes = [];
  G.secrets = [];
  G.mystery = null as never;
  G.partyTrip = G.knightTrip = G.crewTrip = G.loneTrip = null;
  G.mins = D * 1440 + 17 * 60;
  for (const n of G.npcs) n.thoughts = [];
};
const named = (name: string): Npc => G.npcs.find((n) => n.name === name)!;
const about = (n: Npc, id: number) => (n.thoughts ?? []).filter((t) => t.targetId === id);
const kinds = (n: Npc, id: number) => about(n, id).map((t) => t.kind);
/** 의뢰 하나가 이미 끝난 판. 첫째가 앞장선 사람 */
const trip = (crew: Npc[], after: number[], won = true, savedBy?: number): KnightTrip => ({
  day: D, id: 'none', pay: 30, crew: crew.map((n) => n.id), spots: [], arrive: 600, back: 1000,
  fight: { seed: 1, won, rounds: 3, crew: crew.map((n, i) => ({ id: n.id, from: 1, after: after[i], ...(i === 1 && savedBy !== undefined && { savedBy }) })) },
});
/** 식구가 있는 집에서 한 사람, 다른 집에서 앞장설 사람 */
const cast = () => {
  const dead = G.npcs.find((n) => !n.outsider && !n.home.visitor && n.home !== P.home && family(n.home).length >= 3 && n.job !== '교사')!;
  const lead = G.npcs.find((n) => !n.outsider && !n.home.visitor && n.home !== P.home && n.home !== dead.home && family(n.home).length >= 2)!;
  dead.name = '품일꾼'; lead.name = '앞장꾼'; // 직접 만든 주민은 죽지 않는다 (units/crafted.ts). 죽는 것은 품일꾼과 이주민이다
  return { dead, lead, kin: family(dead.home).filter((n) => n !== dead) };
};

// 1) 따라나선 사람이 죽고 앞장선 사람은 살아 왔다: 식구가 탓한다. 원인은 그 죽음의 기록이고, 새 줄은 죽음 하나뿐이다
fresh();
{
  const { dead, lead, kin } = cast();
  lead.tr.인정 = 100; lead.tr.자기보호 = 0;
  const lines = G.chronicle.length;
  seedEvents(7);
  settleTrip(trip([lead, dead], [0.5, 0]), () => '의뢰를 나갔다가');
  assert.equal(((v) => { seedEvents(7); return v === eventRandom(); })(eventRandom()), true, '사건 난수를 쓰지 않는다');
  assert.equal(G.chronicle.length, lines + 1);
  const death = G.chronicle.at(-1)!;
  assert.equal(death.kind, 'death');
  for (const n of kin) {
    const [t] = about(n, lead.id);
    assert.deepEqual([t.kind, t.causeId, t.strength], ['blame', death.id, THOUGHT_VALUES.blame[0]]);
    assert.ok(thoughtsAbout(n.thoughts!, lead.id, D).sum <= -22, '있던 앙갚음·비켜 감 문턱이 읽는다');
    assert.ok(memorySentence(n, t, lead.name, D).length > 0);
  }
  for (const n of G.npcs) if (n.home === lead.home) assert.ok(!kinds(n, lead.id).includes('blame'), '제 식구는 탓하지 않는다');
  assert.ok(kin.some((n) => kinds(lead, n.id).includes('remorse')), '마음 약한 사람은 남은 식구에게 미안해한다');
  for (const n of G.npcs) for (const t of n.thoughts ?? []) if (t.kind === 'blame') assert.ok(n.thoughts!.some((g) => g.kind === 'grief' && g.causeId === t.causeId), '슬퍼하는 사람만');
  // 저장하고 불러와도 남는다
  const kept = JSON.stringify(kin.map((n) => n.thoughts)), ids = kin.map((n) => n.id);
  saveGame(); loadGame();
  assert.equal(JSON.stringify(ids.map((id) => G.npcs.find((n) => n.id === id)!.thoughts)), kept);
}

// 2) 자기보호가 센 앞장은 미안해하지 않는다. 앞장도 죽으면 탓할 사람이 없다. 아무도 안 죽으면 아무 일도 없다
fresh();
{
  const { dead, lead, kin } = cast();
  lead.tr.자기보호 = 100;
  settleTrip(trip([lead, dead], [1, 0]), () => '의뢰를 나갔다가');
  assert.ok(kin.every((n) => !kinds(lead, n.id).includes('remorse')));
}
fresh();
{
  const { dead, lead } = cast();
  settleTrip(trip([lead, dead], [0, 0]), () => '의뢰를 나갔다가');
  assert.ok(G.npcs.every((n) => !(n.thoughts ?? []).some((t) => t.kind === 'blame')));
}
fresh();
{
  const { dead, lead } = cast();
  settleTrip(trip([lead, dead], [0.5, 0.5]), () => '의뢰를 나갔다가');
  assert.ok(G.npcs.every((n) => !n.thoughts!.length));
}

// 3) 벗은 죽은 사람보다 앞장선 사람과 더 가까우면 탓하지 않는다
for (const [fond, blames] of [[80, false], [10, true]] as const) {
  fresh();
  const { dead, lead } = cast();
  const pal = G.npcs.find((n) => !n.home.visitor && n.home !== P.home && n.home !== dead.home && n.home !== lead.home && n.life)!;
  const rel = (id: number, name: string, score: number) => ({ targetId: id, name, score, memories: [], tags: [], lastDay: 0 }) as never;
  dead.life!.rels = { ...dead.life!.rels, [pal.id]: rel(pal.id, pal.name, 60) };
  pal.life!.rels = { ...pal.life!.rels, [dead.id]: rel(dead.id, dead.name, 60), [lead.id]: rel(lead.id, lead.name, fond) };
  settleTrip(trip([lead, dead], [1, 0]), () => '의뢰를 나갔다가');
  assert.ok(pal.thoughts!.some((t) => t.targetId === NO_TARGET && t.kind === 'grief'));
  assert.equal(kinds(pal, lead.id).includes('blame'), blames);
}

// 4) 주인공을 따라나섰다 죽으면 식구와의 인연만 내려가고 탓은 남지 않는다 (2027-01-02 사용자 결정)
for (const [follow, cause, drops] of [[true, '들개에게 당해', true], [false, '들개에게 당해', false], [true, '너와 싸우다', false]] as const) {
  fresh();
  const { dead, kin } = cast();
  dead.follow = follow;
  for (const n of G.npcs) n.bond = 20;
  npcDie(dead, cause);
  assert.ok(kin.length && kin.every((n) => n.bond === (drops ? 20 + KIN_LOSS : 20)));
  assert.ok(G.npcs.every((n) => kin.includes(n) || n.bond === 20), '벗은 그대로다');
  assert.ok(G.npcs.every((n) => !kinds(n, PLAYER_ID).includes('blame')));
}

// 5) 숨겨야 할 사람은 어느 쪽으로도 남기지 않는다
fresh();
{
  const { dead, lead, kin } = cast();
  G.secrets = [{ status: 'hidden', kind: 'x', culpritId: lead.id, houseIdx: -5 } as never];
  assert.ok(privateParticipant(lead.id));
  settleTrip(trip([lead, dead], [1, 0]), () => '의뢰를 나갔다가');
  assert.ok(kin.every((n) => !about(n, lead.id).length && !about(lead, n.id).length));
}

// 6) 계약한 사람: 이겨서 품삯이 났는데 다치고도 못 받으면 철의 기사를 탓한다. 안 다쳤거나 졌으면 아니다
for (const [after, won, blames] of [[0.5, true, true], [1, true, false], [0.5, false, false]] as const) {
  fresh();
  lordH.money = 500;
  const mate = named('노라'), knight = teacherOf()!;
  mate.school = { kind: 'bond', since: 3, n: 0 };
  G.knightTrip = { ...trip([knight, mate], [1, after], won) };
  G.mins = D * 1440 + 1000; knightTripEvents(D, 1000);
  assert.ok(!kinds(mate, knight.id).includes('blame'), '자정에 품삯을 나눌 때 안다');
  G.mins = (D + 1) * 1440; knightTripEvents(D + 1, 0);
  assert.equal(kinds(mate, knight.id).includes('blame'), blames);
}

// 7) 끝까지 가르침: 돈을 낸 사람은 신세가 아니다
for (const [kind, owes] of [['war', true], ['bond', true], ['paid', false]] as const) {
  fresh();
  const n = named('노라'), knight = teacherOf()!;
  n.school = { kind, since: 3, n: LESSONS - 1 };
  finishLesson(n, knight);
  assert.equal(kinds(n, knight.id).includes('helped'), owes);
}
function finishLesson(n: Npc, knight: Npc) {
  const floor = school.floors[0];
  [n.x, n.y] = floor; [knight.x, knight.y] = floor;
  G.mins = 7 * 1440 + 10 * 60;
  schoolTurn(7, 10 * 60);
  assert.ok(!n.school || n.school.done, '수업을 마쳤다');
}

// 8) 의원까지 업어다 준 이웃에게 신세를 진다. 식구끼리는 남기지 않는다
fresh();
{
  const { dead: p, lead: n, kin } = cast();
  p.body['머리'].hp = 0;
  p.carriedBy = n.id; n.rescueId = p.id;
  [n.x, n.y] = workFloors(clinicH)[0];
  rescuerDeliver(n, p);
  assert.equal(about(p, n.id).find((t) => t.kind === 'helped')?.strength, THOUGHT_VALUES.helped[0]);
  assert.ok(kin.every((k) => kinds(k, n.id).includes('helped')));
  const [mine] = kin;
  p.thoughts = []; p.body['머리'].hp = 0;
  p.carriedBy = mine.id; mine.rescueId = p.id;
  [mine.x, mine.y] = workFloors(clinicH)[0];
  rescuerDeliver(mine, p);
  assert.ok(!about(p, mine.id).length);
}

// 9) 문턱에서 치료해 준 사람: 의뢰 판의 결과와 주인공 곁의 전투가 같은 기억을 남긴다
fresh();
{
  const { dead: n, lead } = cast();
  settleTrip(trip([lead, n], [1, 0.4], true, lead.id), () => '의뢰를 나갔다가');
  assert.deepEqual(kinds(n, lead.id), ['helped']);
  fresh();
  const mate = cast().dead;
  const row = makeRowDuel({ ...G.npcs.find((m) => m.job === '경비병')! } as Npc, [], [mate], null);
  row.mates[0].unit.savedBy = row.hero.id;
  row.battle.outcome = 'win';
  applyRow(row);
  assert.ok(kinds(mate, PLAYER_ID).includes('helped'));
}

// 10) 의뢰를 오가는 길: 성 밖에서 무엇에게 죽든 데리고 나간 사람을 탓한다. 성 안이나 집 안, 주인공이 죽인 것은 아니다
const OUT = [100, 215], IN = [130, 120];
for (const [spot, cause, over, blames] of [
  [OUT, '곰에게 당해', false, true], [OUT, '곰에게 당해', true, true], [IN, '곰에게 당해', true, false], [OUT, '너와 싸우다', true, false],
] as const) {
  fresh();
  const { dead, lead, kin } = cast();
  G.crewTrip = trip([lead, dead], [1, 0.5]);
  if (over) G.crewTrip.result = 'won'; else delete G.crewTrip.fight;
  [dead.x, dead.y] = spot;
  npcDie(dead, cause);
  assert.equal(kin.every((n) => kinds(n, lead.id).includes('blame')), blames);
  assert.equal(G.npcs.some((n) => n.thoughts!.some((t) => t.kind === 'blame')), blames);
}
// 앞장선 사람이 먼저 죽었으면 다음으로 앞에 선 산 사람을 탓한다. 앞장서다 죽은 사람은 아무도 탓하지 않는다
for (const road of [true, false]) {
  fresh();
  const { dead, lead, kin } = cast();
  const next = G.npcs.find((n) => !n.outsider && !n.home.visitor && n.home !== P.home && n.home !== dead.home && n.home !== lead.home && family(n.home).length >= 2)!;
  const leadKin = family(lead.home).filter((n) => n !== lead);
  G.crewTrip = trip([lead, next, dead], [0, 1, road ? 1 : 0]);
  [lead.x, lead.y] = [dead.x, dead.y] = OUT;
  settleTrip(G.crewTrip, () => '의뢰를 나갔다가');
  if (road) npcDie(dead, '곰에게 당해');
  assert.ok(kin.every((n) => about(n, next.id).filter((t) => t.kind === 'blame').length === 1));
  assert.ok(leadKin.every((n) => !n.thoughts!.some((t) => t.kind === 'blame' && t.causeId === G.chronicle.find((e) => e.kind === 'death' && e.who.includes(lead.id))!.id)));
}

// 11) 품삯을 못 받은 탓은 계약에서 비롯한다: 앙갚음하러 나설 때 그 줄을 까닭으로 든다. 두 번 탓하면 두 번 쌓이는 것은 그대로다
fresh();
{
  const n = named('노라'), knight = teacherOf()!;
  joinSchool(n, 'bond');
  const signed = G.chronicle.at(-1)!;
  blame(n, knight.id); blame(n, knight.id);
  const mine = about(n, knight.id).filter((t) => t.kind === 'blame');
  assert.equal(mine.length, 2);
  assert.equal(rootOf(n, mine[0]), signed.id);
  Object.assign(n.tr, { 야망: 100, 연방신뢰: 0, 자기보호: 0 });
  n.revengeSlanders = { [knight.id]: 2 }; // 험담은 다 했다. 남은 것은 찾아가는 일이다
  for (let d = D; d < D + 8 && !n.confront; d++) { G.mins = d * 1440 + 15 * 60; n.revengeDay = undefined; stepRevenge(d); }
  assert.deepEqual([n.confront?.why, n.confront?.targetId, n.confront?.causeId], ['revenge', knight.id, signed.id]);
  delete n.confront;
  n.thoughts = []; delete n.school; G.chronicle = G.chronicle.filter((e) => e !== signed);
  blame(n, knight.id);
  assert.equal(rootOf(n, n.thoughts[0]), undefined, '계약이 없으면 지어내지 않는다');
}

blame(named('노라'), 999999); // 없는 사람은 그냥 넘어간다
console.log('흔적 잇기 통과');
