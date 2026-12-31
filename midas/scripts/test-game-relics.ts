import assert from 'node:assert/strict';
import { act, stat } from '../src/game/battle-dd/engine';
import { TRINKETS } from '../src/game/battle-dd/gear';
import { applyRow, makeRowDuel } from '../src/game/combat/rowDuel';
import { G } from '../src/game/core/state';
import type { Foe } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { enterTestMode } from '../src/game/player/creatorMode';
import { P } from '../src/game/player/player';
import { placeRelicQuietly } from '../src/game/player/relics';
import { markDailyRelicUse } from '../src/game/player/relicUse';
import { battleRelicGear, GAME_RELICS, gameRelic, noteRelic, OMITTED_MATERIALS, PARTLY_IDLE, receiveGameRelic, UNUSED_TRINKETS, wearGameRelic } from '../src/game/rules/gameRelics';
import { loadGame, saveGame } from '../src/game/save';
import { relicBookEntries } from '../src/game/ui/relicBook';

const storage = new Map<string,string>();
Object.assign(globalThis, { localStorage: {
  setItem: (key:string,value:string) => storage.set(key,value),
  getItem: (key:string) => storage.get(key) ?? null,
  removeItem: (key:string) => storage.delete(key),
} });
initVillage();
G.paused = false;
assert.equal(TRINKETS.length, 490);
assert.equal(UNUSED_TRINKETS.length, 4);
assert.equal(PARTLY_IDLE.length, 94);
assert.equal(GAME_RELICS.filter((r) => r.gear).length, 486);
assert.deepEqual(OMITTED_MATERIALS.map((r) => r.id), ['shovel', 'firewood', 'skeleton_key', 'dog_treats']);
assert.equal(new Set(GAME_RELICS.map((r) => r.id)).size, GAME_RELICS.length);
assert.equal(GAME_RELICS.filter((r) => r.skill).length, 9);

const health = GAME_RELICS.find((r) => r.gear?.fx.some((f) => f.stat === 'maxHp' && f.n >= 15 && !f.if))!;
const restricted = GAME_RELICS.find((r) => TRINKETS.find((t) => t.id === r.id)?.who)!;
assert.ok(!relicBookEntries().find((r) => r.id === restricted.id)!.known);
noteRelic(P, restricted.id);
assert.ok(relicBookEntries().find((r) => r.id === restricted.id)!.known);
const normal = G.npcs[0];
assert.ok(receiveGameRelic(normal, health.id) && wearGameRelic(normal, health.id, 0));
assert.ok(receiveGameRelic(P, health.id) && receiveGameRelic(P, restricted.id));
assert.ok(wearGameRelic(P, health.id, 0));
assert.ok(!wearGameRelic(P, health.id, 1));
assert.ok(!wearGameRelic(P, restricted.id, 1), '장신구 칸은 하나다');
assert.ok(wearGameRelic(P, restricted.id, 0), '직업 제한은 본게임에서 읽지 않는다');
assert.ok(wearGameRelic(P, null, 0) && !battleRelicGear(P).length, '벗기');
assert.ok(wearGameRelic(P, health.id, 0));
assert.deepEqual(battleRelicGear(P).map((x) => x.id), [health.id]);
const wolf = () => ({ kind: 'dog', hp: 10, max: 10, name: '들개', x: P.x + 1, y: P.y } as Foe);
const gearRow = makeRowDuel(wolf(), [], [normal], null);
for (const u of [gearRow.hero, gearRow.mates[0].unit]) {
  assert.equal(u.gear[0].id, health.id);
  assert.equal(u.max, Math.round(u.profile.hp * (1 + stat(u, 'maxHp') / 100)));
  assert.ok(u.max > u.profile.hp && u.hp > 0);
}
assert.ok(makeRowDuel(normal, [], [], null).foes[0].unit.gear.length);

const items = GAME_RELICS.filter((r) => r.skill?.side === 'self'); // 적에게 쓰는 둘은 test-new-relics가 본다
for (const r of items) assert.ok(receiveGameRelic(P, r.id));
P.relicBag?.forEach((id) => assert.ok(gameRelic(id)));
G.pdew = 1;
P.doll = 1;
P.wand = 1;
placeRelicQuietly('dew');
placeRelicQuietly('wand');

// Each item goes through the battle action twice with a fresh battle in between.
function useItems() {
  const row = makeRowDuel(wolf(), [], [], null);
  const b = row.battle, u = row.hero;
  const face = () => { b.turn = u.id; u.now = 0; u.stunned = false; };
  for (const { id, skill } of items) {
    face();
    b.light = 40;
    u.hp = Math.max(1, u.max - 8);
    u.dots = ['bleed','blight','dread'].map((kind) => ({ kind: kind as 'bleed' | 'blight' | 'dread', n: 1, turns: 3 }));
    u.buffs.push({ buff: { acc: -15, crit: 5 }, turns: 5, from: 'skill' });
    const before = b.events.length;
    assert.ok(act(b, { kind:'skill', skill: skill!.id, target:u.id }), id);
    assert.equal(u.used[id], 1, id);
    const strike = b.events.slice(before).find((event) => event.t === 'strike' && event.skill === id)!;
    const applied = strike.snap.heroes.find((hero) => hero.id === u.id)!;
    switch (id) {
      case 'use:provision': assert.ok(b.events.slice(before).some((event) => event.t === 'heal' && event.id === u.id && event.n > 0)); break;
      case 'use:bandage': assert.ok(applied.dots.every((d) => d.kind !== 'bleed')); break;
      case 'use:antivenom': assert.ok(applied.dots.every((d) => d.kind !== 'blight')); break;
      case 'use:laudanum': assert.ok(applied.dots.every((d) => d.kind !== 'dread')); break;
      case 'use:medicinal_herbs': assert.ok(applied.buffs.every((x) => (x.buff.acc ?? 0) >= 0)); break;
      case 'use:holy_water': assert.ok(applied.buffs.some((x) => x.buff.bleedRes === 33)); break;
      case 'use:torch': assert.equal(strike.snap.light, 65); break;
    }
    face();
    assert.ok(!act(b, { kind:'skill', skill: id, target:u.id }), id);
    assert.ok(P.relicBag?.includes(id));
  }
  const wand = u.skills.find((x) => x.item === 'wand')!;
  assert.ok(wand && !u.used[wand.id] && P.wand === 1);
  face();
  assert.ok(act(b, { kind: 'skill', skill: wand.id, target: b.foes[0].id }));
  face();
  assert.ok(!act(b, { kind: 'skill', skill: wand.id, target: b.foes[0].id }));
  assert.equal(P.wand, 1);
  assert.equal(b.talk!.bag().find((x)=>x.id==='dew')?.n, 1);
  assert.equal(row.spent.relics.length, 0);
  b.outcome = 'fled';
  applyRow(row);
}
useItems();
assert.ok(markDailyRelicUse(P, 'doll', 3) && !markDailyRelicUse(P, 'doll', 3));
G.paused = false;
saveGame();
loadGame();
assert.ok(!markDailyRelicUse(P, 'doll', 3) && markDailyRelicUse(P, 'doll', 4));
assert.equal(P.doll, 1);
assert.ok(relicBookEntries().find((r) => r.id === restricted.id)?.known);
assert.deepEqual(P.wornRelics, [health.id]);
useItems();
assert.equal(G.pdew, 1);
assert.ok(relicBookEntries().some((r) => !r.known));
const relicCountBeforeTestMode = P.relicBag!.length;
enterTestMode();
assert.ok(P.relicBag!.length > relicCountBeforeTestMode, '시험용 유물을 지급한다');
assert.equal(P.wornRelics?.filter(Boolean).length, 1);
assert.equal(G.familyRelics.filter((r) => r.origin.id <= -200 && r.state.kind === 'held').length, 4);
assert.ok(relicBookEntries().every((r) => r.known), '테스트 모드의 도감 보기 기능은 유지된다');

// Older v16 saves never gain inventory, equipment, discovery or daily-use fields from the current session.
const old = JSON.parse(storage.get('midas-deungjan-v16')!);
for (const k of ['relicBag', 'wornRelics', 'seenRelics', 'relicUseDay']) delete old.P[k];
storage.set('midas-deungjan-v16', JSON.stringify(old));
loadGame();
assert.ok(!P.relicBag && !P.wornRelics && !P.seenRelics && !P.relicUseDay);
console.log('본게임 유물과 도감 통과');
