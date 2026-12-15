import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { initVillage } from '../src/game/initVillage';
import { G } from '../src/game/core/state';
import { seedEvents } from '../src/game/core/random';
import { houses } from '../src/game/map/map';
import { farmSoil } from '../src/game/map/traces';
import { plantKind, plantDry, plantStage } from '../src/game/map/crops';
import { pathSearches } from '../src/game/map/path';
import { P } from '../src/game/player/player';
import { mk } from '../src/game/units/people';
import { advanceClock } from '../src/game/clock';
import { verifyFarm } from './verify-farm';
import { stepWorld } from '../src/game/world';
import { chainOf } from '../src/game/village/chronicle';
import { ARTISAN_START_STOCK } from '../src/game/village/farmEconomy';
import { revengeObserver } from '../src/game/village/socialDrama';
import { repayObserver } from '../src/game/village/repay';
import { gratitudeObserver, PLAYER_ID } from '../src/game/units/thoughts';
import { debtMemoryObserver } from '../src/game/village/debtMemory';
import { measureChains } from './sim-chains.mjs';

const [days, seed, target] = process.argv.slice(2, 5).map(Number);
const mode = process.argv[5];
const chainFile = process.argv[7];
const revengeEvents: Parameters<NonNullable<typeof revengeObserver.record>>[0][] = [];
if (mode === 'report' && chainFile) revengeObserver.record = (event) => { revengeEvents.push(event); };
const repayments: Parameters<NonNullable<typeof repayObserver.record>>[0][] = [];
if (mode === 'report' && chainFile) repayObserver.record = (event) => { repayments.push(event); };
const gratitudeStats = { combat: 0, siding: 0, rumor: 0, mediation: 0, aid: 0 };
if (mode === 'report' && chainFile) gratitudeObserver.record = (kind) => { gratitudeStats[kind]++; };
const debtSources: Partial<Record<Parameters<NonNullable<typeof debtMemoryObserver.record>>[0], number>> = {};
if (mode === 'report' && chainFile) debtMemoryObserver.record = (source) => { debtSources[source] = (debtSources[source] ?? 0) + 1; };
seedEvents(seed);
initVillage();
const artisanHomes = Object.entries(ARTISAN_START_STOCK).flatMap(([job, stock]) => {
  const artisan = G.npcs.find((n) => n.job === job);
  return artisan ? [{ job, home: artisan.home, materials: Object.keys(stock) }] : [];
});
if (mode !== 'report') verifyFarm(P);
P.story = 'free';
P.gone = true;
while (G.npcs.length < target) mk('농부', houses[G.npcs.length % houses.length], 30);
const initial = G.npcs.length;
const start = G.mins;
let peakP99 = 0;
let peakDay = 0;
let sum = 0;
let minPopulation = initial;
let peakHungry = 0;
let peakHungryDay = 0;
let chronicleMark = G.nextChronicleId;
const deaths: { day: number; text: string }[] = [];
for (let day = 1; day <= days; day++) {
  const times = [];
  const paths = pathSearches;
  for (let turn = 0; turn < 720; turn++) {
    const before = performance.now();
    if (mode === 'normal') {
      for (let frame = 0; frame < 60; frame++) advanceClock(16);
      advanceClock(40);
    } else stepWorld();
    times.push(performance.now() - before);
    if (chainFile && chronicleMark !== G.nextChronicleId) {
      for (let i = G.chronicle.length - 1; i >= 0 && G.chronicle[i].id >= chronicleMark; i--) {
        const { kind, day, text } = G.chronicle[i];
        if (kind === 'death') deaths.push({ day, text });
      }
      chronicleMark = G.nextChronicleId;
    }
    assert.equal(G.mins, start + ((day - 1) * 720 + turn + 1) * 2, '세계 시계 정지');
  }
  sum += times.reduce((a,b) => a+b, 0);
  times.sort((a,b) => a-b);
  const p99 = times[Math.ceil(times.length * 0.99) - 1];
  if (p99 > peakP99) { peakP99 = p99; peakDay = day; }
  for (const h of houses) assert.ok(Number.isFinite(h.money) && h.money >= 0 && h.hunger >= 0, '가계 값 오류');
  assert.ok(P.inv.every(item => Number.isInteger(item.n) && item.n >= 0), '가방 수량 오류');
  minPopulation = Math.min(minPopulation, G.npcs.length);
  const hungry = houses.filter(h => h.hunger > 0).length;
  if (hungry > peakHungry) {
    peakHungry = hungry;
    peakHungryDay = day;
  }
  if (process.argv[6] === 'true') console.log(JSON.stringify({ seed, day, population: G.npcs.length,
    hungry, money: houses.map(h => h.money), paths: pathSearches - paths, p99 }));
}
if (mode === 'report') {
  // 창발 서사 요약: 연대기에 남은 큰일 종류별 수, 지금 남은 원수 인연 수, 흉터 수, 가장 긴 원인 → 결과 사슬
  const byKind: Record<string, number> = {};
  for (const e of G.chronicle) byKind[e.kind] = (byKind[e.kind] ?? 0) + 1;
  const longest = G.chronicle.map(chainOf).sort((x, y) => y.length - x.length)[0] ?? [];
  console.log(JSON.stringify({ seed, emergent: { chronicle: byKind, total: G.chronicle.length, foeTies: G.npcs.reduce((k, n) => k + (n.life?.ties.filter(t => t.kind === '원수').length ?? 0), 0),
    scars: G.npcs.reduce((k, n) => k + (n.scars?.length ?? 0), 0), revengers: G.npcs.filter(n => n.revengeDay !== undefined).length,
    longestChain: longest.map(e => `${e.day}일 ${e.text}`) } }));
}
if (mode === 'report') console.log(JSON.stringify({ seed, days, initial, population: G.npcs.length, paths: pathSearches,
  minPopulation, peakHungry, peakHungryDay, meanMs: sum / (720 * days), peakDailyP99Ms: peakP99, peakDay, money: houses.map(h => h.money), hungry: houses.filter(h => h.hunger > 0).length, econStats: G.econStats,
  artisans: artisanHomes.map(({ job, home, materials }) => ({
    job, house: home.name, money: home.money, hunger: home.hunger,
    stock: Object.fromEntries(materials.map((id) => [id, home.goods?.[id] ?? 0])),
  })),
  // 집마다 지금 사는 사람의 직업 (money와 같은 순서. 장인 집 돈을 비교할 때 쓴다)
  jobs: houses.map(h => [...new Set(G.npcs.filter(n => n.home === h).map(n => n.job))].join('/')) }));
else {
  const state = [G.mins, G.weather, G.npcs.map(n => [n.id,n.x,n.y,n.key,n.path,n.body,n.thoughts,n.confront,n.repayHistory]), G.foes,
    houses.map(h => [h.money,h.hunger]), farmSoil, plantKind, plantDry, plantStage, P.inv];
  console.log(createHash('sha256').update(JSON.stringify(state)).digest('hex'));
}

if (mode === 'report' && chainFile) {
  console.log(JSON.stringify({ seed, gratitudeStats, debtSources, observedDeaths: deaths.length, deaths }));
  const pairs = new Map<string, { slander: number; confront: number }>();
  const repaired = { apology: new Set<number>(), reconcile: new Set<number>() };
  const fightApologies = { accepted: 0, rejected: 0 };
  const fightApologyIds = new Set<number>();
  let kinSlanders = 0;
  let kinConfronts = 0;
  for (const event of revengeEvents) {
    if (event.kind === 'fightApology') {
      fightApologies[event.accepted ? 'accepted' : 'rejected']++;
      if (event.accepted) fightApologyIds.add(event.causeId);
      continue;
    }
    if (event.kind === 'repair') {
      if (event.causeId !== undefined && (event.repair === 'apology' || event.repair === 'reconcile')) {
        repaired[event.repair].add(event.causeId);
      }
      continue;
    }
    const pair = [event.actorId, event.targetId].sort((a, b) => a - b).join('/');
    const counts = pairs.get(pair) ?? { slander: 0, confront: 0 };
    counts[event.kind]++;
    pairs.set(pair, counts);
    if (event.fromKin) {
      if (event.kind === 'slander') kinSlanders++;
      else kinConfronts++;
    }
  }
  const most = [...pairs].sort(([, a], [, b]) => b.confront + b.slander - a.confront - a.slander)[0] ?? null;
  const repayPairs = new Map<string, number>();
  for (const event of repayments) {
    const pair = [event.from, event.to].sort((a, b) => a - b).join('/');
    repayPairs.set(pair, (repayPairs.get(pair) ?? 0) + 1);
  }
  console.log(JSON.stringify({ seed, repayStats: {
    toNpc: repayments.filter((event) => event.to !== PLAYER_ID).length,
    toPlayer: repayments.filter((event) => event.to === PLAYER_ID).length,
    toHungryHouse: repayments.filter((event) => event.hungry).length,
    relievedHungryHouse: repayments.filter((event) => event.relieved).length,
    maxPair: Math.max(0, ...repayPairs.values()),
  } }));
  console.log(JSON.stringify({ seed, revengeStats: {
    maxConfronts: Math.max(0, ...[...pairs.values()].map(({ confront }) => confront)),
    maxActions: most ? most[1].slander + most[1].confront : 0,
    most, kinSlanders, kinConfronts,
    fightApologies, fightApologiesPreventingRevenge: [...repaired.apology].filter((id) => fightApologyIds.has(id)).length,
    preventedByApology: [...repaired.apology], preventedByReconcile: [...repaired.reconcile],
    preventedApologyRecords: G.chronicle.filter((e) => e.kind === 'apology' && repaired.apology.has(e.id)).length,
    preventedReconcileRecords: G.chronicle.filter((e) => e.kind === 'reconcile' && repaired.reconcile.has(e.id)).length,
  } }));
  // 새 마을은 ID 1부터 시작하고, 실제로 추가된 줄만 ID 하나를 소비한다.
  const stats = measureChains(G.chronicle, chainOf, { seed, target, created: G.nextChronicleId - 1 });
  writeFileSync(chainFile, JSON.stringify(stats));
}
