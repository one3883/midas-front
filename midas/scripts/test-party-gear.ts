// 고정 주민의 기본 유물 무기와, 파티 창에서 동료의 장비·자리 바꾸기 (2027-01-02 사용자 결정)
import assert from 'node:assert/strict';
import { armUsed } from '../src/game/battle-dd/engine';
import { recruitSheet } from '../src/game/combat/recruitSheet';
import { fightKey, makeRowDuel, mateProfile, ownsRelicArm, rowParty, rowSeats, swapRow } from '../src/game/combat/rowDuel';
import { G } from '../src/game/core/state';
import { dayOf } from '../src/game/core/time';
import type { Foe, Npc, RelicArm } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { P } from '../src/game/player/player';
import { moveParentsOut } from '../src/game/prologue/ch6';
import { GAME_RELICS, fitsJob } from '../src/game/rules/gameRelics';
import { armsOf, JOB_ARM } from '../src/game/rules/relicArms';
import { loadGame, saveGame } from '../src/game/save';
import { PLAYER_ID } from '../src/game/units/thoughts';
import { giveRole } from '../src/game/village/townRoles';
import { equipMate, mateWorn, matePicks } from '../src/game/village/relicTrade';
import { parentsH } from '../src/game/map/map';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
G.gameSeed = 412;
initVillage();
moveParentsOut(P.home!);
P.story = 'main';
P.arm = null;
G.foes = [];
G.mins = 5 * 1440 + 720;

// 1. 서민과 주인공 식구 말고는 기본 유물 무기를 든다. 등급은 경험이 정한 그대로이고 물건으로 남지 않는다
{
  for (const n of G.npcs) assert.equal(!!mateProfile(n).power, ownsRelicArm(n) || fightKey(n) === 'frost', n.name);
  const common = G.npcs.filter((n) => n.common);
  assert.ok(common.length > 30);
  assert.ok(common.every((n) => !ownsRelicArm(n)) && G.npcs.filter((n) => n.home === parentsH).every((n) => !ownsRelicArm(n)));
  for (const job of ['경비병', '대장장이', '교사', '헌터']) assert.ok(G.npcs.some((n) => n.job === job && ownsRelicArm(n)), job);
  assert.ok(G.npcs.filter((n) => n.partyRole).every(ownsRelicArm), '토벌대');
  const guard = G.npcs.find((n) => n.job === '경비병')!;
  assert.deepEqual([armsOf(guard), mateProfile(guard).heirloom, mateProfile(guard).arms], [[], undefined, undefined]);
  assert.ok(recruitSheet(guard).worn[0].name.startsWith('유물 '));
  const before = mateProfile(guard);
  guard.common = true;
  const plain = mateProfile(guard);
  assert.deepEqual([plain.forge, plain.dmg, plain.hp, plain.power], [before.forge, before.dmg, before.hp, undefined], '달라지는 것은 재질 갑옷을 뚫는 것뿐이다');
  delete guard.common;
  // 빈자리를 채운 서민은 그때부터 든다
  const hired = common[0], old = { ...hired };
  delete hired.common;
  hired.filled = true;
  giveRole(hired, 1);
  assert.ok(ownsRelicArm(hired));
  Object.assign(hired, old);
  delete hired.filled;
}

// 2. 파티에 든 동료의 장비를 바꾼다
const relic = (key: string, of: string, rank: number): RelicArm => ({ key, of, grade: '희귀', rank });
const free = GAME_RELICS.filter((r) => r.gear && !r.gear.who && !r.weapon).map((r) => r.id);
const mate = G.npcs.find((n) => n.common && JOB_ARM[fightKey(n)] && n.job !== '학생')!;
const kind = JOB_ARM[fightKey(mate)];
P.relicArms = [relic('arm:a', kind, 0), relic('arm:b', kind, 3), relic('arm:other', kind === 'bow' ? 'spear' : 'bow', 4)];
P.relicBag = [free[0], free[1], free[2]];
P.wornRelics = [free[2]];
{
  assert.deepEqual([matePicks(mate, 'weapon'), equipMate(mate, 'weapon', 'arm:a')], [[], false], '파티에 들지 않은 사람은 바꾸지 못한다');
  mate.ventureDay = dayOf() + 1;
  assert.deepEqual(matePicks(mate, 'weapon').map((x) => x.key), ['arm:a', 'arm:b'], '제 직업의 무기만 나온다');
  assert.deepEqual(matePicks(mate, 1).map((x) => x.key), [free[0], free[1]], '내가 낀 것은 나오지 않는다');
  assert.ok(equipMate(mate, 'weapon', 'arm:a') && equipMate(mate, 1, free[0]));
  assert.deepEqual([mate.wornRelics![1], mateWorn(mate, 0), mateWorn(mate, 1), mateWorn(mate, 'weapon')], [free[0], undefined, { key: free[0], gift: true }, { key: 'arm:a', gift: true }]);
  assert.deepEqual([armsOf(P).map((a) => a.key), P.relicBag], [['arm:b', 'arm:other'], [free[1], free[2]]]);
  // 바꿔 끼우면 먼저 것이 가방으로 돌아온다
  assert.ok(equipMate(mate, 'weapon', 'arm:b') && equipMate(mate, 1, free[1]));
  assert.deepEqual([armsOf(mate).map((a) => a.key), armsOf(P).map((a) => a.key).sort(), P.relicBag!.includes(free[0]), mate.relicBag], [['arm:b'], ['arm:a', 'arm:other'], true, [free[1]]]);
  assert.deepEqual([...mate.giftRelics!].sort(), ['arm:b', free[1]].sort());
  assert.ok(equipMate(mate, 'weapon', null) && equipMate(mate, 1, null) && !equipMate(mate, 1, null));
  assert.deepEqual([armsOf(mate), mate.relicBag, mate.giftRelics, mateWorn(mate, 1)], [[], [], [], undefined]);
}
// 원래 지닌 것은 빼지 못한다. 무기는 내가 준 것을 먼저 쥔다
{
  mate.relicArms = [relic('arm:own', kind, 4)];
  mate.relicBag = [free[3]];
  mate.wornRelics = [free[3]];
  assert.ok(!equipMate(mate, 'weapon', null) && !equipMate(mate, 0, null) && !equipMate(mate, 0, free[0]));
  assert.deepEqual(matePicks(mate, 0), []);
  assert.ok(equipMate(mate, 'weapon', 'arm:a'));
  assert.deepEqual(mateWorn(mate, 'weapon'), { key: 'arm:a', gift: true });
  // 등급이 낮아도, 재질 갑옷이 없는 적 앞에서도 끼워 준 무기로 시작한다
  const dog = { kind: 'dog', name: '들개', x: P.x + 1, y: P.y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 9, desc: '' } as Foe;
  const first = () => { const u = makeRowDuel(dog, [], [mate], null).mates[0].unit; return [u.arms![u.arm!].id, armUsed(u, u.arms![u.arm!])]; };
  assert.deepEqual(first(), ['arm:a', 0]);
  assert.ok(recruitSheet(mate).worn[0].name.startsWith('유물 ') && recruitSheet(mate).profile.forge![0] === 1);
  // 끼워 준 것이 다 닳으면 제 것을 쥐지만, 준 것은 도로 뺄 수 있다
  armsOf(mate).find((a) => a.key === 'arm:a')!.dur = 0;
  assert.deepEqual(mateWorn(mate, 'weapon'), { key: 'arm:a', gift: true });
  assert.ok(equipMate(mate, 'weapon', null) && armsOf(P).some((a) => a.key === 'arm:a'));
  assert.deepEqual(mateWorn(mate, 'weapon'), { key: 'arm:own', gift: false });
  assert.ok(!matePicks(mate, 'weapon').some((x) => x.key === 'arm:a'), '다 닳은 것은 끼워 주지 못한다');
  assert.ok(first()[0] !== 'arm:a');
}
// 식구였던 몸으로 만든 유물은 누가 쥐었는지만 바뀐다
{
  const gear = relic('family:1', kind, 2);
  G.familyRelics.push({ id: 1, homeId: mate.home.id, origin: { id: 1, name: '아무개' }, grade: '영웅', gear, state: { kind: 'held', makerId: 0, holderId: PLAYER_ID } } as unknown as (typeof G.familyRelics)[number]);
  const holder = () => (G.familyRelics.at(-1)!.state as { holderId: number }).holderId;
  assert.ok(equipMate(mate, 'weapon', 'family:1'));
  assert.deepEqual([holder(), armsOf(P).includes(gear), mate.relicArms!.length], [mate.id, false, 1]);
  assert.ok(equipMate(mate, 'weapon', null));
  assert.deepEqual([holder(), armsOf(P).includes(gear)], [PLAYER_ID, true]);
  G.familyRelics.pop();
}

// 3. 자리: 떨어진 두 사람도 한 번에 바꾸고, 기술은 그 칸에 맞게 고른다
{
  const mates: Npc[] = G.npcs.filter((n) => n.common && n.job !== '학생').slice(0, 3);
  for (const n of mates) Object.assign(n, { follow: true, mateDay: dayOf(), attitude: '우호' }); // 데리고 다니는 사람만 정한 자리에 선다
  const was = rowParty(mates).map((x) => x.id);
  assert.ok(swapRow(mates, 0, 3) && !swapRow(mates, 1, 1) && !swapRow(mates, 0, 4));
  assert.deepEqual(rowParty(mates).map((x) => x.id), [was[3], was[1], was[2], was[0]]);
  const dog = { kind: 'dog', name: '들개', x: P.x + 1, y: P.y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 9, desc: '' } as Foe;
  let row = makeRowDuel(dog, [], mates, null);
  while (row.battle.surprised) { G.tick++; row = makeRowDuel(dog, [], mates, null); } // 기습당하면 대열이 섞인다
  const seats = rowSeats(mates);
  const own = (id: number) => (id === PLAYER_ID ? row.hero : row.mates.find((m) => (m.ref as Npc).id === id)!.unit);
  // 적이 먼저 움직이면 첫 차례 전에 자리가 바뀔 수 있어, 시작한 순간의 줄을 본다
  const start = row.battle.events.find((e) => e.t === 'round')!.snap.heroes;
  assert.deepEqual(start.map((u) => seats.findIndex((s) => own(s.id).id === u.id)), [0, 1, 2, 3], '창에 보인 자리 그대로 선다');
  for (const s of seats) if (s.id !== PLAYER_ID) assert.deepEqual(own(s.id).skills.map((k) => k.id), s.skills.map((k) => k.id));
  const id = mate.id, order = [...P.rowOrder!];
  mate.giftRelics = [free[3]];
  saveGame();
  loadGame();
  assert.deepEqual([P.rowOrder, mateWorn(G.npcs.find((n) => n.id === id)!, 0)], [order, { key: free[3], gift: true }], '저장해도 남는다');
  assert.ok(fitsJob(free[3], []));
}
console.log('파티 장비와 자리 테스트 통과');
