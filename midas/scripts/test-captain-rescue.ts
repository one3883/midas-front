import assert from 'node:assert/strict';
import { act, drain, mkUnit, newBattle, type Battle } from '../src/game/battle-dd/engine';
import { HEROES, type Profile, type Skill } from '../src/game/battle-dd/roster';
import { mateProfile } from '../src/game/combat/rowDuel';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Foe, Npc, Pos } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { guardH, inWalls, indoor, pass } from '../src/game/map/map';
import { D8, cheb } from '../src/game/map/path';
import { P } from '../src/game/player/player';
import { loadGame, saveGame } from '../src/game/save';
import { logLines } from '../src/game/ui/log';
import { movementView, stepNpc } from '../src/game/units/npcAI';

const storage = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
  removeItem: (key: string) => storage.delete(key),
} });
const hour = 12;
const spot = (p: { x: number; y: number }): Pos => [p.x, p.y];
const place = (p: { x: number; y: number }, [x, y]: Pos) => { p.x = x; p.y = y; };
function street(inside: boolean): Pos {
  for (let y = 60; y < 190; y++) for (let x = 68; x < 205; x++) {
    if ([-3, -2, -1, 0, 1, 2, 3].every((dx) => pass(x + dx, y) && !indoor(x + dx, y) && inWalls(x + dx, y) === inside)) return [x, y];
  }
  throw new Error('열린 길이 없다');
}
const town = street(true);
const outside = street(false);
const jumps: Pos[] = [];
movementView.jump = (n) => jumps.push(spot(n));
type Report = 'foe' | 'wary' | 'tw';
function scen(kind: Foe['kind'] = 'tw', at = town, alarm: Report | null = 'foe') {
  seedEvents(412);
  initVillage();
  P.story = 'main';
  P.gone = false;
  G.mins = hour * 60;
  G.paused = false;
  const captain = G.captain!;
  const guard = G.npcs.find((n) => n.job === '경비병')!;
  const witness = G.npcs.find((n) => n.job === '농부')!;
  G.npcs = [captain, guard, witness];
  place(captain, guardH.floors[0]);
  place(witness, guardH.floors[1]);
  place(guard, [at[0] - 3, at[1]]);
  place(P, outside);
  guard.facing = [-1, 0];
  witness.alarm = alarm;
  witness.alarmPos = alarm ? at : undefined;
  const foe: Foe = { kind, name: '신고 시험', x: at[0], y: at[1], hp: 50, max: 50, armor: 0, dmg: 0, hit: 0, sleep: 0, aggr: alarm !== 'wary', sight: 0, desc: '' };
  G.foes = [foe];
  jumps.length = 0;
  logLines.length = 0;
  return { captain, guard, witness, foe };
}
function landed(captain: Npc, foe: Foe) {
  assert.equal(cheb(captain, foe), 1);
  assert.ok(pass(captain.x, captain.y));
  assert.ok(!G.npcs.some((n) => n !== captain && n.x === captain.x && n.y === captain.y));
  assert.equal(captain.rescueCall, undefined);
}

// 신고하러 가는 상태를 저장하고 불러와도 아직 올리버가 모른다. 접수되면 다친 채로 바로 간다.
{
  const { captain, witness, foe } = scen();
  captain.body.몸통.hp = 3;
  stepNpc(captain, hour);
  assert.equal(jumps.length, 0);
  assert.equal(foe.captainRescue, undefined);
  saveGame();
  assert.ok(storage.has('midas-deungjan-v16'));
  loadGame();
  const restored = () => ({ captain: G.captain!, foe: G.foes.find((f) => f.name === foe.name)! });
  const first = restored();
  const wounded = first.captain.body.몸통.hp;
  assert.ok(wounded < first.captain.body.몸통.max);
  assert.equal(first.foe.captainRescue, undefined);
  stepNpc(G.npcs.find((n) => n.id === witness.id)!, hour);
  landed(first.captain, first.foe);
  assert.equal(first.captain.body.몸통.hp, wounded);
  const landing = spot(first.captain);
  const entry = G.chronicle.find((item) => item.kind === 'captainRescue')!;
  assert.ok(entry && !entry.playerWitnessed);
  assert.ok(G.rumorFeed.some((r) => r.chronicleId === entry.id));
  assert.ok(!logLines.some((line) => line.t.includes('빛에 감싸여')));
  saveGame();
  loadGame();
  const second = restored();
  assert.deepEqual(spot(second.captain), landing);
  assert.equal(second.captain.rescueCall, undefined);
  assert.equal(second.captain.body.몸통.hp, wounded);
  assert.equal(jumps.length, 1);
}

// 온순한 뒤틀린 자를 초소에 알리는 길, 경비가 직접 보는 길, 성 밖 제외.
{
  const { captain, witness, foe } = scen('tw', town, 'wary');
  stepNpc(witness, hour);
  landed(captain, foe);
}
{
  const { captain, guard, foe } = scen('tw', town, null);
  guard.facing = [1, 0];
  stepNpc(guard, hour);
  landed(captain, foe);
  assert.equal(jumps.length, 1);
}
{
  const { captain, witness, foe } = scen('tw', outside);
  stepNpc(witness, hour);
  assert.equal(jumps.length, 0);
  assert.ok(cheb(captain, foe) > 1);
}
{
  // 신고하는 사이 옮겨 갔으면 들은 자리 곁으로 간다 (2026-12-28 사용자 결정)
  const { captain, witness, foe } = scen();
  place(foe, [town[0] + 3, town[1]]);
  stepNpc(witness, hour);
  assert.equal(jumps.length, 1);
  assert.equal(cheb(captain, { x: town[0], y: town[1] }), 1, '지금 자리가 아니라 들은 자리로 간다');
}
{
  // 멀리 달아나 근처에 없어도 올리버는 들은 자리로 가고, 경비는 전처럼 사나운 적을 쫓는다
  const { captain, witness, foe } = scen();
  place(foe, outside);
  stepNpc(witness, hour);
  assert.equal(cheb(captain, { x: town[0], y: town[1] }), 1);
  assert.ok(foe.hunted);
}
{
  // 경비가 눈으로 좇는 동안은 한 번, 모두 놓쳤다가 다시 보면 또 간다
  const { captain, guard, foe } = scen('tw', town, null);
  const back = () => place(captain, guardH.floors[0]);
  guard.facing = [1, 0];
  stepNpc(guard, hour);
  landed(captain, foe);
  back(); place(guard, [town[0] - 3, town[1]]); guard.facing = [1, 0];
  stepNpc(guard, hour);
  assert.equal(jumps.length, 1);
  back(); place(guard, [town[0] - 3, town[1]]); guard.facing = [-1, 0];
  stepNpc(captain, hour);
  assert.equal(foe.captainRescue, undefined);
  back(); place(guard, [town[0] - 3, town[1]]); guard.facing = [1, 0];
  stepNpc(guard, hour);
  assert.equal(jumps.length, 2);
  // 주민의 새 신고도 다시 부른다. 올리버가 보고 있으면 지난 자리로 돌아가지 않는다
  place(captain, [town[0] - 2, town[1]]); captain.facing = [1, 0];
  const witness = G.npcs.find((n) => n.job === '농부')!;
  const again = () => { place(witness, guardH.floors[1]); witness.alarm = 'foe'; witness.alarmPos = [town[0] + 1, town[1]]; stepNpc(witness, hour); };
  again();
  assert.equal(jumps.length, 2);
  back(); again();
  assert.equal(jumps.length, 3);
}
{
  // 갇혀 있으면 못 가고, 풀려나면 간다
  const { captain, witness, foe } = scen();
  captain.jailedUntil = G.mins + 10;
  stepNpc(witness, hour);
  assert.equal(jumps.length, 0);
  G.mins += 10;
  stepNpc(captain, hour);
  landed(captain, foe);
}
{
  // 들은 지 오래된 신고는 잊는다
  const { captain, witness } = scen();
  captain.jailedUntil = G.mins + 120;
  stepNpc(witness, hour);
  G.mins += 120;
  stepNpc(captain, hour);
  assert.equal(jumps.length, 0);
  assert.equal(captain.rescueCall, undefined);
}
{
  // 6장의 뒤틀린 반 친구는 이야기가 알려 줄 때까지 경비가 모른다
  const { guard, foe } = scen('tw', town, null);
  foe.classmate = true;
  G.cmStage = 0;
  foe.aggr = false;
  guard.facing = [1, 0];
  stepNpc(guard, hour);
  assert.equal(jumps.length, 0);
}
{
  const { captain, witness, foe } = scen();
  const blocks = D8.map(([dx, dy]): Foe => ({ ...foe, kind: 'dog', x: foe.x + dx, y: foe.y + dy, aggr: false }));
  G.foes.push(...blocks);
  stepNpc(witness, hour);
  assert.equal(jumps.length, 0);
  assert.deepEqual([captain.rescueCall!.x, captain.rescueCall!.y], town);
  G.foes = [foe];
  stepNpc(captain, hour);
  landed(captain, foe);
}
{
  const { captain, witness } = scen('tw', town, 'tw');
  G.foes = [];
  place(P, town);
  P.form = 'twisted';
  stepNpc(witness, hour);
  assert.equal(cheb(captain, P), 1);
  assert.equal(jumps.length, 1);
}

// 도둑으로 수배된 주인공과 도적은 한 칸씩 쫓는다. 없어진 대장 자리도 경비가 평소대로 맡는다.
{
  const { captain, foe } = scen('bandit', town, null);
  place(captain, [town[0] - 3, town[1]]);
  const from = cheb(captain, foe);
  stepNpc(captain, hour);
  assert.ok(cheb(captain, foe) < from);
  assert.equal(jumps.length, 0);
}
{
  const { captain } = scen();
  G.foes = [];
  P.wantedLevel = 2;
  place(P, town);
  place(captain, [town[0] - 3, town[1]]);
  captain.facing = [1, 0];
  stepNpc(captain, hour);
  assert.equal(cheb(captain, P), 2);
  assert.equal(jumps.length, 0);
}
{
  const { captain, witness, guard, foe } = scen();
  G.npcs = G.npcs.filter((n) => n !== captain);
  stepNpc(witness, hour);
  const from = cheb(guard, foe);
  stepNpc(guard, hour);
  assert.ok(foe.hunted && cheb(guard, foe) < from);
  assert.equal(jumps.length, 0);
}

// 실제 대열 전투의 적 차례로 같은 공격을 비교한다. 씨앗은 죽음 판정 실패와 버팀을 각각 찾아 고른다.
const { captain } = scen();
captain.name = '올리버'; // 마을을 여러 번 만들면 쓴 이름이 밀린다
const oliver = mateProfile(captain);
const ally = HEROES.find((p) => p.key === 'guard')!;
assert.ok(oliver.guardSay && !mateProfile(Object.assign(captain, { name: '도라' })).guardSay, '이어받은 대장은 그 말을 하지 않는다');
assert.ok(oliver.lethalGuard && oliver.riposte && !oliver.flash);
const cut: Skill = { ...ally.skills[0], launch: [1], ranks: [1], fx: [], range: [10, 10], acc: 500, crit: -100 };
const attacker: Profile = { ...ally, skills: [cut], foe: { job: true, brain: { pick: [], aim: [] } } };
function row(seed: number, reflect: boolean, atDoor: boolean, captainAtDoor = false) {
  const friend = mkUnit(ally, 'hero', 0);
  const guard = mkUnit({ ...oliver, lethalGuard: reflect ? true : undefined }, 'hero', 1);
  const b = newBattle(7, [friend, guard], [attacker], { surprise: false });
  Object.assign(friend, { hp: atDoor ? 0 : 1, door: atDoor, stress: 0, buffs: [] });
  Object.assign(guard, { hp: captainAtDoor ? 0 : guard.max, door: captainAtDoor, stress: 0, buffs: [] });
  return { b, friend, guard, attack: () => attack(b, seed, guard.id) };
}
function attack(b: Battle, seed: number, actor: string) {
  b.rng = seed;
  b.turn = actor;
  b.queue = [{ id: 'foe0', v: 0 }, { id: actor, v: 0 }];
  drain(b);
  assert.ok(act(b, { kind: 'pass' }));
  return drain(b);
}
const seeds = Array.from({ length: 100 }, (_, i) => i);
const dies = seeds.find((seed) => row(seed, false, true).attack().some((e) => e.t === 'death' && e.id === 'hero0'))!;
const endures = seeds.find((seed) => row(seed, false, true).attack().some((e) => e.t === 'endure' && e.id === 'hero0'))!;
assert.notEqual(dies, undefined);
assert.notEqual(endures, undefined);
const reflected = (events: ReturnType<typeof attack>) => events.some((e) => e.t === 'strike' && e.hits.some((h) => h.reflected));
const enters = row(dies, true, false);
assert.ok(enters.attack().some((e) => e.t === 'door' && e.id === 'hero0'));
assert.equal(enters.guard.hp, enters.guard.max);
assert.equal(reflected(row(endures, true, true).attack()), false);
const dangerous = row(dies, true, true, true);
assert.equal(reflected(dangerous.attack()), false);
assert.ok(!dangerous.b.heroes.includes(dangerous.friend));
const repeats = row(dies, true, true);
for (let i = 0; i < 2; i++) {
  const before = repeats.guard.hp;
  const events = repeats.attack();
  assert.ok(reflected(events) && repeats.guard.hp < before && repeats.b.heroes.includes(repeats.friend));
  assert.ok(events.some((e) => e.t === 'strike' && e.actor === repeats.guard.id && e.flash));
  assert.ok(events.some((e) => e.t === 'say' && e.id === repeats.guard.id && e.text === oliver.guardSay), '끼어들 때 한마디 한다');
}
const hisTurn = row(dies, true, true, true);
hisTurn.b.heroes.reverse();
assert.ok(hisTurn.attack().some((e) => e.t === 'death' && e.id === hisTurn.guard.id), '본인이 공격받으면 같은 규칙으로 죽는다');
console.log('경비대장: 경비 신고, 순간이동, 저장, 기존 경비 추격, 죽음의 문턱 반사기 확인');
