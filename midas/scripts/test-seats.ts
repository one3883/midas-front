// 앉는 자리와 연주: 광장 벤치·여관 새 자리(units/seats.ts), 앉은 채 이야기(units/chat.ts), 서서 쉬는 사람의 악기(render/musicians.ts)
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import type { Npc, Pos } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { bidA, I, innH, marketT, pass, squareT } from '../src/game/map/map';
import { PROP_KINDS, TOWN_PROPS } from '../src/game/map/townProps';
import { P } from '../src/game/player/player';
import { chatTurn, seatPose } from '../src/game/render/feelings';
import { BAND_MAX, instrumentOf, musicOf, pickBand } from '../src/game/render/musicians';
import { say } from '../src/game/ui/choice';
import { chatPartner, holdChat, startChat } from '../src/game/units/chat';
import { stepNpc } from '../src/game/units/npcAI';
import { plan, retarget } from '../src/game/units/schedule';
import { benchChoices, benchSeats, innSeatChoices, innSeats, isSeated, playerSeat, seatTaken } from '../src/game/units/seats';

initVillage();
P.story = 'free';
G.foes = [];
G.corpses = [];
G.mins = 1440 + 19 * 60;
const people = G.npcs.filter((n) => !n.outsider && !n.home.visitor && n.home !== innH && !n.carry);
const put = (n: Npc, at: readonly number[], zone: 'square' | 'market' | 'inn' = 'square', key = 'eve') => {
  [n.x, n.y] = at as Pos;
  Object.assign(n, { key, plan: { key, label: '쉰다', zone, wander: 1 }, path: [], anchor: null, chat: undefined, carry: null, wait: 0, overdue: undefined });
};
const key = (p: readonly number[]) => `${p[0]},${p[1]}`;
/** 다른 사람은 모두 아무 데도 앉지 않는 먼 곳에 둔다 */
const clear = () => { for (const n of G.npcs) put(n, [100, 150], 'square', 'sleep'); [P.x, P.y] = [100, 152]; };

// 1) 벤치 두 쌍에 여덟 자리. 벤치 세 칸은 막혀 있고 마주 보는 두 칸은 걸을 수 있다
const market = new Set(marketT.map(key));
const benches = [...benchSeats()].sort((s, t) => t.pos[1] - s.pos[1]); // 광장 벤치(아래쪽)부터. 앞의 네 자리가 광장이다
const benchProps = TOWN_PROPS.find(([name]) => name === 'marbleBenchV')![1];
assert.equal(new Set(benchProps.map(key)).size, 4);
assert.equal(benches.length, 8);
assert.equal(new Set(benches.map((s) => key(s.pos))).size, 8);
for (const [x, y] of benchProps) {
  for (let row = y - 2; row <= y; row++) assert.ok(!pass(x, row), `벤치가 막혀 있다 ${x},${row}`);
  for (const row of [y - 2, y]) assert.equal(benches.filter((s) => s.pos[1] === row && s.pos[0] - s.face[0] === x).length, 1);
}
assert.ok(PROP_KINDS.marbleBenchV.depthOffset! <= -2);
for (const s of benches) {
  assert.ok(pass(...s.pos) && !pass(s.pos[0] - s.face[0], s.pos[1]), `벤치 옆 칸은 걷고 벤치는 막혀 있다 ${s.pos}`);
  assert.ok(s.shift && Math.sign(s.shift[0]) === -s.face[0] && !s.plate && s.face[1] === 0);
  const facing = benches.find((t) => key(t.pos) === key(s.across!))!;
  assert.deepEqual(facing.across, s.pos);
  assert.deepEqual(facing.face, [-s.face[0], 0]);
  assert.deepEqual(seatPose(null, 1, 0, 0, s), { act: 'chair', dir: 1, shift: s.shift });
}

// 2) 광장에 온 사람은 빈 벤치에 앉고, 일하는 사람은 앉지 않으며, 다 차면 선다
clear();
const [a, b, c] = people;
put(a, squareT[0]);
assert.ok(benchChoices(a, 'square', G.npcs).length > 0);
retarget(a, false);
assert.ok(benches.some((s) => key(s.pos) === key(a.anchor!)), '쉬러 온 사람은 벤치로 간다');
put(a, benches[0].pos);
assert.ok(isSeated(a));
assert.deepEqual(benchChoices(a, 'square', G.npcs), [benches[0].pos], '앉은 자리를 지킨다');
assert.equal(playerSeat(), undefined, '벤치는 주인공이 밥을 시키는 자리가 아니다');
a.path = [I(100, 150)];
assert.ok(!isSeated(a), '지나가는 사람은 앉지 않는다');
for (const k of ['sell', 'festival']) { put(a, benches[0].pos, 'market', k); assert.ok(!isSeated(a), `${k}은 앉지 않는다`); }
put(b, benches[0].pos);
put(a, squareT[0]);
assert.deepEqual(benchChoices(a, 'square', G.npcs), [benches[0].across], '남이 앉은 자리의 맞은편부터 고른다');
[P.x, P.y] = benches[0].across!;
assert.ok(!benchChoices(a, 'square', G.npcs).some((p) => key(p) === key(benches[0].across!)), '주인공이 선 칸은 뺀다');
[P.x, P.y] = [100, 152];
put(c, benches[2].pos);
const nearRelationship = a.life.rels[c.id], farRelationship = a.life.rels[b.id];
a.life.rels[b.id] = { ...farRelationship, score: 19 };
a.life.rels[c.id] = { ...nearRelationship, score: 20 };
assert.deepEqual(benchChoices(a, 'square', G.npcs), [benches[2].across], '친한 사람의 맞은편부터 고른다');
if (nearRelationship) a.life.rels[c.id] = nearRelationship;
else delete a.life.rels[c.id];
if (farRelationship) a.life.rels[b.id] = farRelationship;
else delete a.life.rels[b.id];
assert.ok(seatTaken(Object.assign(a, { x: benches[0].pos[0] + 2 }), ...benches[0].pos), '가던 자리에 남이 앉으면 안다');
people.slice(3, 3 + benches.length).forEach((n, k) => put(n, benches[k].pos));
b.x = 100;
put(a, squareT[0]);
assert.deepEqual(benchChoices(a, 'square', G.npcs), []);
retarget(a, false);
assert.ok(a.anchor && !benches.some((s) => key(s.pos) === key(a.anchor!)), '다 차면 전처럼 선다');

// 3) 멀리 있는 장터 손님은 장터 칸에 드는 벤치만 고른다. 장터 칸을 밟아야 장을 본다
clear();
put(a, [100, 150], 'market');
const choices = benchChoices(a, 'market', G.npcs);
assert.ok(choices.length && choices.every((p) => market.has(key(p))));

// 4) 여관은 열아홉 자리. 새 일곱 자리도 걸어 들어가 앉고, 음식 자리가 서로 겹치지 않는다
const regular = G.npcs.find((n) => plan(n, 19).key === 'tavern')!; // 이 시간에 여관에 가는 사람
assert.ok(regular);
const inn = innSeats(), fresh = inn.filter((s) => !s.across);
assert.deepEqual([inn.length, fresh.length], [19, 7]);
assert.equal(new Set(inn.map((s) => key(s.pos))).size, 19);
assert.equal(new Set(inn.map((s) => key(s.plate!))).size, 19, '접시가 겹치지 않는다');
for (const s of fresh) {
  assert.ok(pass(...s.pos) && bidA[I(...s.pos)] === innH.id && innH.floors.some((p) => key(p) === key(s.pos)), `여관 안이고 앉을 수 있다 ${s.pos}`);
  put(regular, s.pos, 'inn', 'tavern');
  assert.ok(isSeated(regular));
  regular.wait = 5;
  stepNpc(regular, 19);
  assert.deepEqual(regular.facing, [0, 1], '탁자와 술청 쪽을 본다');
  const partner = people.find((n) => n !== regular)!;
  put(partner, [s.pos[0] + 1, s.pos[1]], 'inn', 'tavern');
  startChat(regular, partner);
  assert.deepEqual(regular.facing, [0, 1]);
  assert.ok(holdChat(regular) && isSeated(regular));
  assert.deepEqual(regular.facing, [0, 1]);
  assert.deepEqual(seatPose(null, 1, 0, a.id, s), { act: 'chair', dir: 0, shift: s.shift });
  assert.deepEqual(seatPose('grief', 3, 0, a.id, s), { act: 'slump', dir: 0, shift: s.shift });
  startChat(regular, partner, undefined, true);
  assert.ok(holdChat(regular));
  assert.deepEqual(regular.facing, [1, 0], '주먹다짐에서는 상대를 본다');
}
assert.equal(seatPose('grief', 0, 0, 1, benches[0]).act, 'chair', '벤치에는 엎드리지 않는다');
clear();
inn.filter((s) => s.across).forEach((s, k) => put(people[k + 3], s.pos, 'inn', 'tavern'));
put(a, innH.floors[0], 'inn', 'tavern');
assert.deepEqual(innSeatChoices(a, G.npcs).map(key).sort(), fresh.map((s) => key(s.pos)).sort(), '탁자 양옆이 다 차면 새 자리에 앉는다');

// 5) 앉은 사람끼리는 일어나지 않고 이야기한다. 긴 탁자 건너편도 된다. 주먹다짐은 일어난다
clear();
const wide = inn.find((s) => s.across && Math.abs(s.across[0] - s.pos[0]) === 4)!;
for (const [s, zone] of [[benches[0], 'square'], [wide, 'inn']] as const) {
  const p = s.pos, q = s.across!;
  put(a, p, zone); put(b, q, zone);
  startChat(a, b);
  assert.equal(a.chat?.spot, undefined, '옆칸으로 옮기지 않는다');
  assert.equal(chatPartner(a), b);
  assert.ok(holdChat(a) && holdChat(b), '앉은 채로 이야기를 잇는다');
  assert.equal(key([a.x, a.y]), key(p));
  assert.equal(key([b.x, b.y]), key(q));
  assert.ok(isSeated(a) && isSeated(b) && chatPartner(b) === a);
  assert.deepEqual(a.facing, s.face);
  assert.deepEqual(b.facing, [-s.face[0], 0]);
}
// 벤치에서 이야기하는 두 사람은 말하기와 듣기를 번갈아 한다. 무거운 이야기를 듣는 사람은 다리를 흔들지 않는다
put(a, benches[0].pos); put(b, benches[0].across!);
assert.equal(chatTurn(a, 0), undefined, '이야기하지 않으면 차례가 없다');
startChat(a, b);
const turns = Array.from({ length: 100 }, (_, k) => [chatTurn(a, k * 100), chatTurn(b, k * 100)]);
assert.ok(turns.every(([x, y]) => x && y && x !== y), '한 사람이 말하면 한 사람은 듣는다');
assert.equal(new Set(turns.map(([x]) => x)).size, 2, '차례가 바뀐다');
for (const s of benches) {
  const dir = s.face[0] > 0 ? 3 : 2;
  assert.deepEqual(seatPose('talk', dir, 0, 1, s, 'talk'), { act: 'seatTalk', dir, shift: s.shift });
  assert.deepEqual(seatPose('talk', dir, 0, 1, s, 'listen'), { act: 'seatListen', dir, shift: [s.shift![0], s.shift![1] + 1] });
  assert.equal(seatPose('quarrel', dir, 0, 1, s, 'listen').act, 'chair');
  assert.equal(seatPose('talk', dir, 0, 1, s).act, 'chair', '이야기가 끝나면 가만히 앉는다');
}
assert.notEqual(seatPose(null, 3, 0, 1, wide, 'talk').act, 'seatTalk', '여관 자리는 전과 같다');
put(a, benches[0].pos); put(b, [benches[0].pos[0], benches[0].pos[1] + 2]);
startChat(a, b);
assert.ok(!a.chat?.spot && b.chat?.spot, '한쪽만 앉아 있으면 선 사람이 다가온다');
b.anchor = benches[1].pos;
put(c, squareT[0]);
assert.ok(benchChoices(c, 'square', G.npcs).some((p) => key(p) === key(benches[1].pos)), '서서 이야기하는 사람은 자리를 맡아 두지 않는다');
put(a, benches[0].pos); put(b, [benches[0].across![0], benches[0].pos[1] - 2]);
startChat(a, b, undefined, true);
assert.ok(a.chat?.spot, '주먹다짐은 붙어서 한다');

// 6) 연주자는 밖에서 셋, 여관에서 둘까지. 나머지는 가까이에서 듣는다
clear();
const calm = people.filter((n) => { n.moodlets = []; n.body.bleeding = 0; put(n, squareT[0]); return !!musicOf(n, 0); });
clear();
for (const [zone, cells, max] of [['square', squareT, BAND_MAX.out], ['market', marketT, BAND_MAX.out], ['inn', innH.floors, BAND_MAX.inn]] as const) {
  clear();
  const free = cells.filter((p) => ![...benches, ...inn].some((s) => key(s.pos) === key(p)));
  const crowd = calm.slice(0, 8);
  assert.equal(crowd.length, 8);
  crowd.forEach((n, k) => put(n, free[k], zone, zone === 'inn' ? 'tavern' : 'eve'));
  G.mins += 2;
  const playing = () => crowd.filter((n) => { const m = musicOf(n, 0); return m && 'play' in m; });
  const first = playing();
  assert.equal(first.length, max);
  for (const n of first) assert.deepEqual(musicOf(n, 0), { play: instrumentOf(n.id) });
  assert.ok(crowd.some((n) => { const m = musicOf(n, 0); return m && 'hear' in m; }), '곁에서는 듣는다');
  // 이야기를 시작하거나 길을 나서면 그만두고, 남은 사람은 그대로 잇는다
  const [gone, ...stay] = first;
  gone.path = [I(...free[9])];
  assert.equal(musicOf(gone, 0), null);
  G.mins += 2;
  const next = playing();
  assert.equal(next.length, max);
  for (const n of stay) assert.ok(next.includes(n), '하던 사람은 계속한다');
  const other = crowd.find((n) => !next.includes(n) && n !== gone)!;
  other.x = next[0].x + 1; other.y = next[0].y;
  startChat(other, next[0]);
  assert.equal(musicOf(next[0], 0), null, '이야기하는 사람은 연주하지 않는다');
}
put(c, squareT[0], 'square', 'work');
assert.equal(musicOf(c, 0), null, '일하는 사람은 연주하지 않는다');
assert.deepEqual(pickBand([b], [a, c], 1, 3), pickBand([], [c, a], 1, 3), '누가 뽑히는지는 늘어선 순서와 상관없다');

// 7) 주인공이 말을 걸면 연주를 멈추고 돌아본다
clear();
put(calm[0], squareT[0]);
[P.x, P.y] = [squareT[0][0] + 1, squareT[0][1]];
G.mins += 2;
assert.deepEqual(musicOf(calm[0], 0), { play: instrumentOf(calm[0].id) });
G.sel = calm[0];
say(calm[0].name, '시험');
assert.deepEqual(musicOf(calm[0], 0), { turn: true });

console.log('앉는 자리와 연주 통과');
