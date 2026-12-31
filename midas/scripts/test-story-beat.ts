// 이야기꾼의 한 수(village/storyBeat.ts)와 유물 설명에 적는 내력(rules/relicOrigin.ts)
import assert from 'node:assert/strict';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { houses, lordH } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { originOf, rawOrigin } from '../src/game/rules/relicOrigin';
import { isDowned, isInjured } from '../src/game/units/body';
import { isCrafted } from '../src/game/units/crafted';
import { family, npcDie } from '../src/game/units/people';
import { RESIDENT_MATS } from '../src/game/units/residentMats';
import { addChronicle } from '../src/game/village/chronicle';
import { beginTransform, finishTransform, stepDownedDeaths } from '../src/game/village/economy';
import { EXTRA_ADULTS } from '../src/game/village/households';
import { craftRelics, tradeArm, wares } from '../src/game/village/relicTrade';
import { isExtra } from '../src/game/village/extras';
import { inClinic } from '../src/game/village/downedHelp';
import { stepStoryBeat } from '../src/game/village/storyBeat';
import { dullTown } from '../src/game/village/storyteller';
import { newcomers } from '../src/game/village/visitors';

const EVENING = 18 * 60;
const fillers = new Set(Object.values(EXTRA_ADULTS).flat().map(([name]) => name));

function start(seed: number) {
  seedEvents(seed);
  initVillage();
  G.gameSeed = seed;
  P.gone = true;
  G.paused = false;
  G.foes = [];
  G.familyRelics = [];
  G.storeRelics = [];
}
/** 그날 저녁, 모두 집에 있다 */
function evening(d: number): Npc | undefined {
  G.mins = d * 1440 + EVENING;
  for (const n of G.npcs) if (n.home.floors.length) [n.x, n.y] = n.home.floors[0];
  stepStoryBeat(d, EVENING);
  return G.npcs.find((n) => n.transforming);
}
const finish = (n: Npc) => { G.mins += 40; finishTransform(n); };

for (const seed of [412, 413, 7]) {
  start(seed);
  for (const n of G.npcs) if (isExtra(n)) assert.ok(n.common || fillers.has(n.name) || !Object.hasOwn(RESIDENT_MATS, n.name), `${n.name}: 직접 만든 주민은 부르지 않는다`);
  assert.ok(G.npcs.filter(isExtra).length > 10);

  // 첫 저녁에는 유물 하나. 낮에는 나서지 않는다
  G.mins = 3 * 1440 + 12 * 60;
  stepStoryBeat(3, 12 * 60);
  assert.ok(!G.npcs.some((n) => n.transforming));
  const n = evening(3)!;
  assert.ok(isExtra(n) && !n.transforming!.fail);
  assert.equal(G.nextSettlers, 4, '다음 날 아침 이주민이 온다');
  const house = n.home, pushed = n.transforming!.wholeBody!.pressers.map((id) => G.npcs.find((m) => m.id === id)!.name);
  finish(n);
  const relic = G.familyRelics[0];
  assert.equal(relic.origin.id, n.id);
  const story = rawOrigin(relic);
  assert.ok(story.includes(n.name) && story.includes(house.name), story);
  assert.ok(pushed.length ? pushed.some((p) => story.includes(p)) : story.includes('떠민 사람은 없었다'), story);
  const before = G.npcs.length;
  newcomers(4);
  assert.ok(G.npcs.length > before, '빈자리를 이주민이 채운다');

  // 첫날 뒤로는 이야기꾼이 아무도 부르지 않는다. 바꾸는 사람이 없으면 심심해도 뒤틀리지 않는다
  for (let d = 4; d < 14; d++) assert.equal(evening(d), undefined);
  assert.ok(dullTown(13) && !G.foes.some((f) => f.origin));
}

// 옛 저장에는 기록이 없다: 불러온 날부터 센다
{
  start(412);
  G.teller = undefined;
  assert.equal(evening(20), undefined);
  assert.deepEqual(G.teller, { day: 20 });
}

// 심심한가: 죽음이나 뒤틀림 뒤 사흘 안, 뒤틀린 식구가 아직 돌아다니는 동안은 아니다
{
  start(412);
  G.mins = 20 * 1440;
  G.teller = { day: 3 };
  assert.ok(dullTown(20));
  G.foes = [{ kind: 'tw', origin: '누구', x: 0, y: 0 } as (typeof G.foes)[number]];
  assert.ok(!dullTown(20));
  G.foes = [];
  addChronicle({ kind: 'death', text: '', who: [], houses: [] });
  assert.ok(!dullTown(22) && dullTown(25));
}

// 몸을 바꾸는 사람(온몸이든 팔이든): 심심하지 않으면 멀쩡히 끝나고, 심심하면 뒤틀린다. 직접 만든 주민은 어떤 때도 뒤틀리지 않는다
for (const whole of [true, false]) for (const [name, quiet, fail] of [
  ['릴리', false, false], ['릴리', true, true], ['브로디', true, false],
] as const) {
  start(412);
  const n = G.npcs.find((m) => m.name === '릴리')!;
  n.name = name; // 같은 사람이라도 직접 만든 주민의 이름이면 건드리지 않는다
  if (name === '브로디') delete n.common;
  assert.equal(isCrafted(n), name === '브로디');
  G.mins = 20 * 1440;
  G.teller = { day: quiet ? 3 : 19 };
  beginTransform(n, false, whole ? { pressers: [] } : undefined);
  assert.equal(n.transforming!.fail, fail, `${name} ${whole} ${quiet}`);
}

// 직접 만든 주민은 죽는 대신 크게 다친다. 의원만 일으키고, 주인공 손에는 죽는다. 품일꾼은 전처럼 죽는다
{
  start(412);
  const [a, b, c, e] = G.npcs.filter((n) => n.job === '농부');
  for (const n of [a, b, c]) delete n.common; // 서민은 이름이 재질표에 있어도 죽는다 (village/townRoles.ts)
  a.name = '브로디'; b.name = '갈리아'; c.name = '사무엘'; e.name = '이름없는이';
  assert.equal(npcDie(a, '곰에게 당해'), undefined);
  assert.ok(G.npcs.includes(a) && isDowned(a.body) && !G.corpses.some((x) => x.look.id === a.id));
  for (let d = 3; d < 9; d++) stepDownedDeaths(d);
  assert.ok(G.npcs.includes(a) && isDowned(a.body) && inClinic(a), '사흘이 지나면 의원 1층에 누워 기다린다');
  npcDie(b, '의뢰를 나갔다가', false, true);
  assert.ok(G.npcs.includes(b) && !isDowned(b.body) && b.body.몸통.hp === 1 && isInjured(b, G.mins), '의뢰에서는 제 발로 돌아온다');
  assert.ok(npcDie(c, '너와 싸우다') && !G.npcs.includes(c));
  assert.ok(npcDie(e, '곰에게 당해') && !G.npcs.includes(e));
  const doc = G.npcs.find((n) => n.job === '의원')!;
  doc.name = '미라';
  npcDie(doc, '곰에게 당해');
  for (let d = 9; d < 13; d++) stepDownedDeaths(d);
  assert.ok(!isDowned(doc.body), '의원은 제 손으로 일어난다. 아니면 아무도 못 일어난다');
}

// 팔로 만든 유물도 누구 팔이었는지 남고, 넘긴 까닭까지 적힌다
{
  start(412);
  const n = G.npcs.find(isExtra)!, h = n.home;
  h.money = 0;
  h.hunger = 5;
  const { item } = tradeArm(n);
  assert.equal(wares().length, 1);
  assert.ok(/왼팔.*굶고.*영주에게 넘겼다/.test(rawOrigin(item)), rawOrigin(item));
  G.mins += 2 * 1440;
  craftRelics(G.npcs.find((m) => m.job === '대장장이')!);
  assert.ok(originOf(item.relicId!).includes(n.name));
  assert.ok(G.relicOrigins[item.relicId!] && lordH.money > 0);
  assert.ok(originOf('ancestors_pen').includes('적혀 있지 않다'), '내력을 모르는 유물은 지어내지 않는다');
  assert.ok(houses.includes(h) && family(h).length > 0);
}
console.log('이야기꾼: 첫날 유물·심심할 때 몸을 바꾸면 뒤틀림·이주민·직접 만든 주민은 다치기만·유물 내력 확인');
