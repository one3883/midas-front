import assert from 'node:assert/strict';
import { act, stat } from '../src/game/battle-dd/engine';
import { TRINKETS } from '../src/game/battle-dd/gear';
import { applyRow, fightKey, makeRowDuel, playerJobs } from '../src/game/combat/rowDuel';
import { G } from '../src/game/core/state';
import type { Foe } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { enterTestMode } from '../src/game/player/creatorMode';
import { P } from '../src/game/player/player';
import { placeRelicQuietly } from '../src/game/player/relics';
import { markDailyRelicUse } from '../src/game/player/relicUse';
import { battleRelicGear, fitsJob, GAME_RELICS, gameRelic, noteRelic, OMITTED_MATERIALS, PARTLY_IDLE, receiveGameRelic, RELIC_SHEET, relicJobName, UNUSED_TRINKETS, wearGameRelic } from '../src/game/rules/gameRelics';
import { loadGame, saveGame } from '../src/game/save';
import { hasGameRelicIcon } from '../src/game/ui/gameRelicIcons';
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
assert.equal(RELIC_SHEET.filter((r) => r.gear).length, 486, '아이콘 묶음의 칸은 그대로다');
// 캄캄할 때·경험·음식 효과가 붙은 것과 쓸모가 하나도 없는 것 155개를 뺐다 (docs/gear-village-plan.md)
const gears = GAME_RELICS.filter((r) => r.gear), grades = (g: string) => gears.filter((r) => r.grade === g).length;
assert.deepEqual([gears.length, grades('전설'), grades('영웅'), grades('희귀'), grades('일반')], [331, 11, 42, 68, 210]);
assert.deepEqual([gears.filter((r) => r.gear!.who).length, gears.filter((r) => !r.gear!.who).length], [73, 258]);
assert.ok(gears.every((r) => !r.gear!.fx.some((f) => ['xp', 'food'].includes(f.stat) || (f.if?.k === 'light<' && f.if.n < 40))));
assert.ok(!gameRelic('ancestors_portrait') && !gameRelic('ancestors_map') && hasGameRelicIcon('ancestors_portrait'));
assert.ok(!relicBookEntries().some((r) => r.id === 'ancestors_portrait'), '뺀 것은 도감에 없다');
assert.deepEqual(OMITTED_MATERIALS.map((r) => r.id), ['shovel', 'firewood', 'skeleton_key', 'dog_treats']);
assert.equal(new Set(GAME_RELICS.map((r) => r.id)).size, GAME_RELICS.length);
assert.equal(GAME_RELICS.filter((r) => r.skill).length, 9);

const health = GAME_RELICS.find((r) => r.gear?.who === '' && r.gear.fx.some((f) => f.stat === 'maxHp' && f.n >= 15 && !f.if))!;
const restricted = GAME_RELICS.find((r) => r.gear?.who === 'knight')!;
assert.ok(!relicBookEntries().find((r) => r.id === restricted.id)!.known);
noteRelic(P, restricted.id);
assert.ok(relicBookEntries().find((r) => r.id === restricted.id)!.known);
const normal = G.npcs[0];
assert.ok(receiveGameRelic(normal, health.id) && wearGameRelic(normal, health.id, 0));
assert.ok(receiveGameRelic(P, health.id) && receiveGameRelic(P, restricted.id));
assert.ok(wearGameRelic(P, health.id, 0));
assert.ok(!wearGameRelic(P, health.id, 1));
assert.ok(wearGameRelic(P, restricted.id, 1) && wearGameRelic(P, null, 1) && !wearGameRelic(P, restricted.id, 2), '장신구 칸은 둘이다');
assert.ok(wearGameRelic(P, restricted.id, 0));
// 직업 전용은 그 직업일 때만 힘을 낸다. 주인공의 직업은 쥔 무기가 정한다
assert.equal(relicJobName(restricted.id), '기사');
const heroGear = () => makeRowDuel({ kind: 'dog', hp: 10, max: 10, name: '들개', x: P.x + 1, y: P.y } as Foe, [], [], null).hero.gear.map((x) => x.id);
assert.ok(!fitsJob(restricted.id, playerJobs()) && !heroGear().length, '단검을 쥔 동안은 낀 채로 쉰다');
P.gear = { weapon: 'longsword' };
assert.ok(fitsJob(restricted.id, playerJobs()));
assert.deepEqual(heroGear(), [restricted.id]);
P.gear = undefined;
assert.ok(wearGameRelic(P, null, 0) && !battleRelicGear(P, ['knight']).length, '벗기');
assert.ok(wearGameRelic(P, health.id, 0));
assert.deepEqual(battleRelicGear(P, playerJobs()).map((x) => x.id), [health.id]);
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
assert.deepEqual(P.wornRelics?.filter(Boolean), [health.id]);
useItems();
assert.equal(G.pdew, 1);
assert.ok(relicBookEntries().some((r) => !r.known));
const relicCountBeforeTestMode = P.relicBag!.length;
enterTestMode();
assert.ok(P.relicBag!.length > relicCountBeforeTestMode, '시험용 유물을 지급한다');
assert.equal(P.wornRelics?.filter(Boolean).length, 2);
assert.equal(G.familyRelics.filter((r) => r.origin.id <= -200 && r.state.kind === 'held').length, 4);
assert.ok(relicBookEntries().every((r) => r.known), '테스트 모드의 도감 보기 기능은 유지된다');

// Older v16 saves never gain inventory, equipment, discovery or daily-use fields from the current session.
const old = JSON.parse(storage.get('midas-deungjan-v16')!);
for (const k of ['relicBag', 'wornRelics', 'seenRelics', 'relicUseDay']) delete old.P[k];
storage.set('midas-deungjan-v16', JSON.stringify(old));
loadGame();
assert.ok(!P.relicBag && !P.wornRelics && !P.seenRelics && !P.relicUseDay);

// 뺀 장신구를 지닌 옛 저장: 같은 등급의 누구나 쓰는 것으로, 어디에 적혀 있든 같은 것으로 바뀐다
{
  const gone = (grade: string) => RELIC_SHEET.filter((r) => r.grade === grade && !gameRelic(r.id)).map((r) => r.id);
  const [a, b, c] = gone('일반'), [rare] = gone('희귀'), [hero] = gone('영웅'), knight = G.npcs.find((n) => n.id !== normal.id && fightKey(n) === 'knight')!;
  const other = G.npcs.find((n) => n.id !== normal.id && fightKey(n) !== 'knight')!, why = { name: '누구', job: '농부', house: '집', day: 1 };
  saveGame();
  const s = JSON.parse(storage.get('midas-deungjan-v16')!);
  const at = (id: number) => s.npcs.find((n: { id: number }) => n.id === id);
  Object.assign(s.P, { relicBag: [a, health.id], wornRelics: [a], seenRelics: [a, b, health.id], relicDur: { [a]: 40 } });
  Object.assign(at(normal.id), { relicBag: [rare], wornRelics: [rare] });
  Object.assign(at(other.id), { relicBag: [restricted.id], wornRelics: [restricted.id] });
  Object.assign(at(knight.id), { relicBag: [restricted.id], wornRelics: [restricted.id] });
  const st = s;
  st.storeRelics = [{ key: 'x', seed: 1, relicId: c, state: { kind: 'shelf', at: 0 } }];
  st.relicOrigins = { [a]: why };
  st.familyRelics[0].relicId = hero;
  storage.set('midas-deungjan-v16', JSON.stringify(s));
  const load = () => {
    loadGame();
    const n = (id: number) => G.npcs.find((x) => x.id === id)!;
    return { bag: P.relicBag!, worn: P.wornRelics!, seen: P.seenRelics!, dur: P.relicDur!, n: n(normal.id), other: n(other.id), knight: n(knight.id),
      store: G.storeRelics![0].relicId!, body: G.familyRelics[0].relicId!, origins: G.relicOrigins };
  };
  const now = load(), [mine] = now.bag;
  assert.ok(gameRelic(mine)?.gear?.who === '' && gameRelic(mine)!.grade === '일반' && mine !== health.id);
  assert.deepEqual([now.bag, now.worn, now.seen, now.dur, now.origins], [[mine, health.id], [mine], [mine, health.id], { [mine]: 40 }, { [mine]: why }]);
  assert.ok(gameRelic(now.n.wornRelics![0])!.grade === '희귀' && now.n.wornRelics![0] === now.n.relicBag![0]);
  assert.ok(gameRelic(now.store)!.grade === '일반' && now.store !== mine && gameRelic(now.body)!.grade === '영웅');
  assert.deepEqual([now.other.wornRelics, now.other.relicBag, now.knight.wornRelics], [[''], [restricted.id], [restricted.id]], '맞지 않는 직업의 주민은 벗는다');
  const again = load();
  assert.deepEqual([again.bag, again.store, again.body], [now.bag, now.store, now.body], '다시 불러와도 같은 것으로 바뀐다');
}
console.log('본게임 유물과 도감 통과');
