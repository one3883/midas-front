// 토벌대가 아닌 일행(철의 기사 일행·주민 파티·라그나)의 싸움 구경: 지도에서 맞붙고, 적어 둔 결과와 같은 판이 나오고, 봐도 세계가 달라지지 않는다.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { KnightFight, KnightTrip, Npc, Pos } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { epass, I, lordH } from '../src/game/map/map';
import { POSTS } from '../src/game/map/southwestPosts';
import { P } from '../src/game/player/player';
import { cam } from '../src/game/render/screen';
import { postCells } from '../src/game/units/postZones';
import { fallenInFight, partyFights } from '../src/game/units/questFight';
import { saveGame } from '../src/game/save';
import { closeFightWatch, fightWatchOpen, fightWatchTick, openFightWatch, setWatchView } from '../src/game/ui/fightWatch';
import { bodyRatio } from '../src/game/combat/rowDuel';
import { replayCrew, simulateCrew } from '../src/game/village/crewTrip';
import { lonerOf } from '../src/game/village/loner';
import { buildQuestFoes } from '../src/game/village/questBattle';
import { BLAST_GATHER } from '../src/game/village/questParty';
import { climaxOf, eventsBy, roundsBy, watchableTrip, watchShow } from '../src/game/village/questWatch';
import { isRoamer } from '../src/game/village/venture';
import { postManned } from '../src/game/village/southwestPosts';
import { teacherOf } from '../src/game/village/knightSchool';
import { stepWorld } from '../src/game/world';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
type Slot = 'loneTrip' | 'crewTrip' | 'knightTrip';
const crewFor = (slot: Slot): Npc[] => slot === 'loneTrip' ? [lonerOf()!] : slot === 'crewTrip' ? G.npcs.filter(isRoamer).slice(0, 3) : [teacherOf()!, ...G.npcs.filter((n) => isRoamer(n)).slice(0, 2)];
const saved = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** 한 일행을 자리에 세우고 닿은 때부터 돌아설 때까지 세계를 돌린다 */
function field(slot: Slot, watch: boolean) {
  seedEvents(412);
  initVillage();
  Object.assign(P, { story: 'main', gone: false });
  Object.assign(G, { paused: false, weather: '맑음', partyTrip: null, crewTrip: null, loneTrip: null, knightTrip: null, swPosts: null, foes: [] });
  lordH.money = 1000;
  const id = slot === 'loneTrip' ? 'pitTop' : slot === 'crewTrip' ? 'pitMiddle' : 'pitBottom';
  const crew = crewFor(slot), post = POSTS.find((p) => p.id === id)!, zone = postCells(post), [ax, ay] = post.foes[0].at;
  const near = (from: number, to: number) => Array.from({ length: (2 * to + 1) ** 2 }, (_, i) => [ax - to + (i % (2 * to + 1)), ay - to + Math.floor(i / (2 * to + 1))] as Pos)
    .filter(([x, y]) => epass(x, y) && !zone.has(I(x, y)) && Math.max(Math.abs(x - ax), Math.abs(y - ay)) >= from).sort((a, b) => Math.hypot(a[0] - ax, a[1] - ay) - Math.hypot(b[0] - ax, b[1] - ay));
  const spots = near(1, 14).slice(0, crew.length), d = 5, arrive = 700, back = 800;
  const trip: KnightTrip = { day: d, id, pay: 30, crew: crew.map((n) => n.id), spots, arrive, back, home: 1080, homes: crew.map(() => -1) };
  G[slot] = trip;
  crew.forEach((n, i) => { [n.x, n.y] = spots[i]; Object.assign(n, { key: null, anchor: null, path: [], injuredUntil: undefined }); });
  [P.x, P.y] = near(1, 14).find(([x, y]) => !spots.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 3))!;
  Object.assign(cam, { camX: P.x - 40, camY: P.y - 40, cols: 80, rows: 80 });
  G.mins = d * 1440 + arrive - 2;
  assert.equal(watchableTrip(crew[0]), null, '닿기 전');
  let opened = 0, met = 0, last = -1, lay = 0, auto = 0;
  while (!trip.result) {
    G.paused = false;
    if (G.mins % 1440 >= back - 2) P.gone = true; // 남은 적이 주인공에게 덤비지 않게 비켜 둔다
    stepWorld();
    const t = G.mins % 1440;
    if (trip.result || P.gone || !trip.fight || t < arrive + 6) continue;
    const foe = G.foes.find((f) => f.post === id)!;
    assert.ok(partyFights(foe), `${slot} ${t}분: 적은 일행과 맞붙어 주인공을 돌아보지 않는다`);
    if (crew.some((n) => G.foes.some((f) => f.post === id && Math.max(Math.abs(f.x - n.x), Math.abs(f.y - n.y)) <= 1))) met++;
    lay += crew.filter(fallenInFight).length;
    if (!watch) continue;
    const mate = crew.find((n) => n.id === trip.fight!.crew[0].id)!;
    assert.ok(watchableTrip(foe) === trip && watchableTrip(mate) === trip, `${slot} ${t}분: 적도 사람도 눌러 볼 수 있다`);
    const show = watchShow(trip)!;
    assert.ok(show.rounds >= last, '라운드는 뒤로 가지 않는다');
    assert.equal(!!show.end, t >= back - BLAST_GATHER, '결말은 돌아서기 직전에야 나온다');
    const at = JSON.stringify([G.mins, P.stress, trip]);
    const was: Pos = [P.x, P.y];
    P.x += 30; fightWatchTick();
    [P.x, P.y] = [foe.x, foe.y]; fightWatchTick(); // 토벌대처럼 자리에 들어서면 저절로 열린다. 새로 벌어진 일이 없으면 열리지 않는다
    assert.equal(fightWatchOpen(), show.rounds > last, `${slot} ${t}분: 들어서면 열린다`);
    if (fightWatchOpen()) { auto++; closeFightWatch(); fightWatchTick(); assert.ok(!fightWatchOpen(), '닫으면 안에 있어도 다시 열리지 않는다'); }
    last = show.rounds;
    [P.x, P.y] = was;
    openFightWatch(opened % 2 ? foe : mate);
    assert.ok(fightWatchOpen() && G.paused);
    closeFightWatch();
    assert.equal(JSON.stringify([G.mins, P.stress, trip]), at);
    opened++;
  }
  assert.ok(met > 0, `${slot}: 지도에서 맞붙는다`);
  assert.ok(!watch || (opened > 5 && auto > 0));
  if (trip.fight!.crew.some((c) => c.after <= 0)) assert.ok(lay > 0, '숨이 끊어질 사람은 결말 뒤 누워 있다');
  assert.equal(crew.some(fallenInFight), false);
  if (trip.result === 'won') assert.equal(postManned(post, d), false, '이긴 자리는 그날 빈다');
  P.gone = false;
  G.paused = false;
  saveGame();
  return [trip, eventRandom(), [...store.values()]];
}

const [, self, slot, mode] = process.argv;
if (mode) {
  setWatchView((w) => { assert.ok(w.events.length && w.end && !/undefined|\[임시\]/.test(w.end)); assert.equal(w.onJoin, undefined); w.face('hero0'); return { destroy() {} }; });
  const out = field(slot as Slot, mode === 'watch'), [trip] = out as [KnightTrip];
  process.stdout.write(`\n@@${slot} ${trip.result} ${trip.fight!.rounds}라운드 @@${createHash('sha256').update(JSON.stringify(out)).digest('hex')}`);
  process.exit(0);
}
{
  const run = promisify(execFile);
  await Promise.all((['loneTrip', 'crewTrip', 'knightTrip'] as Slot[]).map(async (s) => {
    const [a, b] = await Promise.all(['quiet', 'watch'].map(async (m) => (await run(process.execPath, [self, s, m])).stdout.split('@@').slice(1)));
    assert.deepEqual(a, b, `${s}: 본 날과 안 본 날의 저장·난수가 같다`);
    console.log(a[0]);
  }));
}
// 다시 돌린 판은 적어 둔 것과 같고 세계를 고치지 않는다. 옛 저장이거나 사람이 바뀌었거나 결과가 다르면 보여 주지 않는다
{
  seedEvents(412);
  initVillage();
  P.story = 'main';
  for (const s of ['loneTrip', 'crewTrip', 'knightTrip'] as Slot[]) for (const id of ['pitTop', 'altar', 'yard', 'forestKing']) for (let k = 1; k <= 10; k++) {
    const crew = crewFor(s), foes = buildQuestFoes(id)!.foes.map((f) => ({ ...f, from: k % 3 ? 1 : 0.6 }));
    const fight: KnightFight = saved(simulateCrew(k * 7919, crew.map((npc, i) => ({ npc, from: k % 2 ? bodyRatio(npc.body) : 0.5 + i * 0.1 })), foes));
    const world = JSON.stringify([G.foes, crew.map((n) => n.body)]);
    const out = replayCrew(id, fight)!;
    assert.deepEqual(saved(out.fight), fight);
    assert.equal(JSON.stringify([G.foes, crew.map((n) => n.body)]), world);
    const early = eventsBy(out.events, roundsBy({ arrive: 700, back: 900 }, climaxOf(out.events), 900 - BLAST_GATHER - 2));
    assert.ok(!early.some((e) => e.t === 'end'), '결말이 새지 않는다');
    assert.equal(replayCrew(id, { ...fight, foeFrom: undefined }), null, '옛 저장');
    assert.equal(replayCrew(id, { ...fight, rounds: fight.rounds + 1 }), null, '결과가 다르면');
    assert.equal(replayCrew(id, { ...fight, crew: [...fight.crew, { id: -5, from: 1, after: 1 }] }), null, '없는 사람');
  }
}
console.log('일행 싸움 구경 통과');
