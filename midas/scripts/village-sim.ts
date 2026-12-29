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
import { entryText } from '../src/game/village/chronicleText';
import { ARTISAN_START_STOCK } from '../src/game/village/farmEconomy';
import { revengeObserver } from '../src/game/village/socialDrama';
import { repayObserver } from '../src/game/village/repay';
import { feelOf, gratitudeObserver, PLAYER_ID } from '../src/game/units/thoughts';
import { debtMemoryObserver } from '../src/game/village/debtMemory';
import { oldWoundObserver } from '../src/game/village/oldWounds';
import { traitShiftObserver } from '../src/game/units/traitShift';
import { dazedToday } from '../src/game/units/coping';
import { paceObserver } from '../src/game/village/storyteller';
import { pleaObserver } from '../src/game/village/plea';
import { relicObserver, wares } from '../src/game/village/relicTrade';
import { lordH } from '../src/game/map/map';
import { wantObserver } from '../src/game/village/wants';
import { measureChains } from './sim-chains.mjs';
import { attitudeOf, canSee } from '../src/game/units/awareness';
import { inspectChronicle, inspectNpc } from '../src/game/dev/inspect';
import { dayOf } from '../src/game/core/time';
import { missReport, noteChronicle, setupVirtualPlayer, stepVirtualPlayer, virtualPlayerStats } from './sim-player';
import { hardUp } from '../src/game/rules/hardship';

const [days, seed, target] = process.argv.slice(2, 5).map(Number);
const mode = process.argv[5];
const chainFile = process.argv[7] || undefined;
const withPlayer = process.argv[8] === 'player';
/** --dump <날>: 그날이 끝날 때 주민 모두의 속과 연대기를 글로 찍는다 (src/game/dev/inspect.ts, docs/emergent-story.md "개발자 보기") */
const dumpDay = Number(process.argv[10] || 0);
const revengeEvents: Parameters<NonNullable<typeof revengeObserver.record>>[0][] = [];
if (mode === 'report' && chainFile) revengeObserver.record = (event) => { revengeEvents.push(event); };
const repayments: Parameters<NonNullable<typeof repayObserver.record>>[0][] = [];
if (mode === 'report' && chainFile) repayObserver.record = (event) => { repayments.push(event); };
const gratitudeStats = { combat: 0, siding: 0, rumor: 0, mediation: 0, aid: 0 };
if (mode === 'report' && chainFile) gratitudeObserver.record = (kind) => { gratitudeStats[kind]++; };
const debtSources: Partial<Record<Parameters<NonNullable<typeof debtMemoryObserver.record>>[0], number>> = {};
if (mode === 'report' && chainFile) debtMemoryObserver.record = (source) => { debtSources[source] = (debtSources[source] ?? 0) + 1; };
/** 기록이 다시 원인이 된 횟수 (village/oldWounds.ts): 되살아난 묵은 앙금, 옛일과 지금 사이의 날 수 */
const oldWounds = { count: 0, gapDays: 0 };
if (mode === 'report') oldWoundObserver.record = (_v, _d, recordId) => {
  oldWounds.count++;
  const old = [...(G.chronicleArchive ?? []), ...G.chronicle].find((e) => e.id === recordId);
  if (old) oldWounds.gapDays += dayOf() - old.day;
};
/** 겪은 일로 옮겨 간 성향 (units/traitShift.ts, 다음 단계 6): 성향·방향별 횟수 */
const traitShifts: Record<string, number> = {};
if (mode === 'report') traitShiftObserver.record = (_n, s) => { const k = `${s.trait}${s.to > s.from ? '+' : '-'}`; traitShifts[k] = (traitShifts[k] ?? 0) + 1; };
/** 이야기꾼이 거르거나 당긴 바깥 사건 (village/storyteller.ts, 다음 단계 8) */
const paceStats: Record<string, number> = {};
if (mode === 'report') paceObserver.record = (ev, how) => { const k = `${ev}·${how}`; paceStats[k] = (paceStats[k] ?? 0) + 1; };
seedEvents(seed);
initVillage();
G.gameSeed = seed;
const artisanHomes = Object.entries(ARTISAN_START_STOCK).flatMap(([job, stock]) => {
  const artisan = G.npcs.find((n) => n.job === job);
  return artisan ? [{ job, home: artisan.home, materials: Object.keys(stock) }] : [];
});
if (mode !== 'report') verifyFarm(P);
P.story = 'free';
P.gone = true;
/** --from <날>: 살림은 처음 그대로 두고 달력만 옮긴다. 그사이 벌이와 곳간은 쌓이지 않는다 */
G.mins += Number(process.argv[11] || 0) * 1440;
if (withPlayer) setupVirtualPlayer(process.argv[9], process.argv[12]);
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
/**
 * 위태로운 집 (docs/emergent-story.md "위태로운 집"): 이틀 넘게 굶거나 겨울밤 보온석이 없는 집을 날마다 센다.
 * losses는 돌이키기 힘든 손실(팔 팔기·돌손·뒤틀림·도둑질 적발·죽음)의 수, spells는 한 집이 잇달아 위태로웠던 날 수들이다.
 */
const hardship = { byDay: [] as number[], deepByDay: [] as number[], losses: {} as Record<string, number>, deathCauses: {} as Record<string, number>, spells: [] as number[] };
const populationByDay: number[] = [];
const hungryByDay: number[] = [];
const worldMsByDay: number[] = [];
const deathsByName: { day: number; name: string; cause: string }[] = [];
const relics: { day: number; name: string; route: 'pushed' | 'alone' | 'followed' }[] = [];
const following = new Set<number>();
/** 유물이 돈 길 (village/relicTrade.ts): 일마다 [날, 누구] */
const relicFlow: Record<string, string[]> = {};
if (mode === 'report') relicObserver.record = (how, who) => { (relicFlow[how] ??= []).push(`${dayOf()}일${who ? ` ${who}` : ''}`); };
const lordMoneyByDay: number[] = [];
const LOSS_KINDS = new Set(['armSold', 'stoneHand', 'twist', 'theft', 'death', 'aid']);
const pleas: Record<string, number> = {};
if (mode === 'report') pleaObserver.record = (need, how) => { const k = `${need}·${how}`; pleas[k] = (pleas[k] ?? 0) + 1; };
/** 바라는 것이 생기고 이루어지고 꺾인 횟수 (village/wants.ts) */
const wants: Record<string, number> = {};
if (mode === 'report') wantObserver.record = (kind, how) => { const k = `${kind}·${how}`; wants[k] = (wants[k] ?? 0) + 1; };
const hardSpell = new Map<string, number>();
let lossMark = G.nextChronicleId;
for (let day = 1; day <= days; day++) {
  const times = [];
  const paths = pathSearches;
  for (let turn = 0; turn < 720; turn++) {
    if (withPlayer) stepVirtualPlayer();
    const pendingFollowers = mode === 'report' ? Object.values(G.wholePressure).filter((p) => p.after !== undefined) : [];
    const before = performance.now();
    if (mode === 'normal') {
      for (let frame = 0; frame < 60; frame++) advanceClock(16);
      advanceClock(40);
    } else if (withPlayer) {
      try { stepWorld(); } catch (err) {
        const near = [...G.foes, ...G.npcs].map((u) => ({ name: 'name' in u ? u.name : '', kind: 'kind' in u ? u.kind : '', job: 'job' in u ? u.job : '', att: u.attitude, home: 'home' in u ? u.home?.name : '', key: 'key' in u ? u.key : '', x: u.x, y: u.y, d: Math.max(Math.abs(u.x - P.x), Math.abs(u.y - P.y)) })).filter((u) => u.d <= 20);
        const party = [P, ...G.foes.filter((f) => f.follow)];
        const hostile = [...G.foes, ...G.npcs].filter((u) => attitudeOf(u) === '적대').map((u) => ({ name: u.name, x: u.x, y: u.y, sees: party.filter((m) => canSee(u, m)).map((m) => [m.x, m.y, 'kind' in m ? m.kind : 'P']) }));
        console.error(JSON.stringify({ hostile, party: party.map((m) => [m.x, m.y]) }));
        console.error(JSON.stringify({ day, turn, mins: G.mins, P: [P.x, P.y], home: P.home?.name, form: P.form, wanted: P.wantedLevel, near }));
        throw err;
      }
    } else stepWorld();
    times.push(performance.now() - before);
    for (const p of pendingFollowers) {
      if (G.npcs.some((n) => n.id === p.personId && n.transforming?.wholeBody)) following.add(p.personId);
    }
    if (mode === 'report' && lossMark !== G.nextChronicleId) {
      for (let i = G.chronicle.length - 1; i >= 0 && G.chronicle[i].id >= lossMark; i--) {
        const e = G.chronicle[i];
        if (e.kind === 'wholeBody') {
          const relic = G.familyRelics.find((r) => r.deathId === e.id);
          if (relic) {
            const route = following.has(relic.origin.id) ? 'followed' : relic.grievance === 'blocked' ? 'alone' : 'pushed';
            relics.push({ day: e.day, name: relic.origin.name, route });
          }
        }
        if (!LOSS_KINDS.has(e.kind)) continue;
        hardship.losses[e.kind] = (hardship.losses[e.kind] ?? 0) + 1;
        if (e.kind === 'death') {
          const cause = e.vars?.cause ?? '?';
          deathsByName.push({ day: e.day, name: e.vars?.actor ?? '?', cause });
          hardship.deathCauses[cause] = (hardship.deathCauses[cause] ?? 0) + 1;
        }
      }
      lossMark = G.nextChronicleId;
    }
    if (chainFile && chronicleMark !== G.nextChronicleId) {
      if (withPlayer) noteChronicle(G.chronicle.filter((e) => e.id >= chronicleMark));
      for (let i = G.chronicle.length - 1; i >= 0 && G.chronicle[i].id >= chronicleMark; i--) {
        const { kind, day, text } = G.chronicle[i];
        if (kind === 'death') deaths.push({ day, text });
      }
      chronicleMark = G.nextChronicleId;
    }
    assert.equal(G.mins, start + ((day - 1) * 720 + turn + 1) * 2, '세계 시계 정지');
  }
  if (day === dumpDay) {
    console.log(`\n===== 개발자 보기 · 시뮬 ${day}일째 끝 · 게임 ${dayOf()}일 (시드 ${seed}) =====`);
    for (const n of G.npcs) console.log(['', ...inspectNpc(n)].join('\n'));
    console.log(['', ...inspectChronicle(80)].join('\n'));
  }
  const worldMs = times.reduce((a, b) => a + b, 0);
  sum += worldMs;
  times.sort((a,b) => a-b);
  const p99 = times[Math.ceil(times.length * 0.99) - 1];
  if (p99 > peakP99) { peakP99 = p99; peakDay = day; }
  for (const h of houses) assert.ok(Number.isFinite(h.money) && h.money >= 0 && h.hunger >= 0, '가계 값 오류');
  assert.ok(P.inv.every(item => Number.isInteger(item.n) && item.n >= 0), '가방 수량 오류');
  minPopulation = Math.min(minPopulation, G.npcs.length);
  const hungry = houses.filter(h => h.hunger > 0).length;
  if (mode === 'report') {
    populationByDay.push(G.npcs.length);
    lordMoneyByDay.push(lordH.money);
    hungryByDay.push(hungry);
    worldMsByDay.push(Math.round(worldMs));
  }
  const failing = houses.filter((h) => (h.hunger >= 2 || h.noStone) && G.npcs.some((n) => n.home === h));
  hardship.byDay.push(failing.length);
  hardship.deepByDay.push(failing.filter((h) => hardUp(h)).length); // 게임이 위태롭다고 보는 집 (rules/hardship.ts)
  for (const h of houses) {
    const run = hardSpell.get(h.name) ?? 0;
    if (failing.includes(h)) hardSpell.set(h.name, run + 1);
    else if (run) { hardship.spells.push(run); hardSpell.delete(h.name); }
  }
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
  // 사건 구조화 확인: 틀로 만든 문장이 그때 남긴 문장과 같아야 한다 (village/chronicleText.ts). 다르면 틀이나 호출부가 어긋난 것이다
  const templated = G.chronicle.filter((e) => e.tpl);
  const tplMismatch = templated.filter((e) => entryText(e, { plain: true }) !== e.text).map((e) => `${e.tpl}: ${e.text} ≠ ${entryText(e, { plain: true })}`);
  const untemplated = [...new Set(G.chronicle.filter((e) => !e.tpl).map((e) => e.kind))];
  console.log(JSON.stringify({ seed, emergent: { chronicle: byKind, total: G.chronicle.length, templated: templated.length, feelings: G.npcs.flatMap((n) => n.thoughts ?? []).reduce<Record<string, number>>((m, t) => { const k = `${t.kind}·${feelOf(t)}`; m[k] = (m[k] ?? 0) + 1; return m; }, {}), related: G.chronicle.reduce<Record<string, number>>((m, e) => (e.vars?.rel ? { ...m, [e.vars.rel]: (m[e.vars.rel] ?? 0) + 1 } : m), {}), archived: G.chronicleArchive?.length ?? 0, oldWounds, dazedNow: G.npcs.filter((n) => dazedToday(n, dayOf())).length, paceStats, deathBy: [...(G.chronicleArchive ?? []), ...G.chronicle].filter((e) => e.kind === 'death').reduce<Record<string, number>>((m, e) => { const k = e.vars?.cause ?? '?'; m[k] = (m[k] ?? 0) + 1; return m; }, {}), rampageBy: Object.entries([...(G.chronicleArchive ?? []), ...G.chronicle].filter((e) => e.kind === 'rampage').reduce<Record<string, number>>((m, e) => { const k = e.vars?.actor ?? e.text.slice(0, 6); m[k] = (m[k] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8), traitShifts, maxDrift: G.npcs.reduce((m, n) => Math.max(m, ...Object.entries(n.trBase ?? {}).map(([k, v]) => Math.abs(n.tr[k as keyof typeof n.tr] - (v ?? 0)))), 0), tplMismatch: tplMismatch.slice(0, 5), tplMismatchCount: tplMismatch.length, untemplated, foeTies: G.npcs.reduce((k, n) => k + (n.life?.ties.filter(t => t.kind === '원수').length ?? 0), 0),
    scars: G.npcs.reduce((k, n) => k + (n.scars?.length ?? 0), 0), revengers: G.npcs.filter(n => n.revengeDay !== undefined).length,
    longestChain: longest.map(e => `${e.day}일 ${e.text}`) } }));
}
if (mode === 'report') console.log(JSON.stringify({ seed, populationByDay, hungryByDay, worldMsByDay,
  deathsByName, relics, twisted: hardship.losses.twist ?? 0 }));
if (mode === 'report') console.log(JSON.stringify({ seed, relicFlow, lordMoneyByDay, shelfLeft: wares().reduce<Record<string, number>>((m, w) => { const k = w.raw ? '재료' : w.grade; m[k] = (m[k] ?? 0) + 1; return m; }, {}),
  bodies: G.familyRelics.map((r) => `${r.origin.name}·${r.state.kind}·${r.grade}`) }));
if (mode === 'report') console.log(JSON.stringify({ seed, hardship: { ...hardship, pleas, wants, spells: [...hardship.spells, ...hardSpell.values()].sort((a, b) => b - a) } }));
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
    houses.map(h => [h.money,h.hunger]), farmSoil, plantKind, plantDry, plantStage, P.inv, G.fieldBattles];
  console.log(createHash('sha256').update(JSON.stringify(state)).digest('hex'));
}

if (mode === 'report' && chainFile) {
  console.log(JSON.stringify({ seed, gratitudeStats, debtSources, observedDeaths: deaths.length, deaths, ...(withPlayer ? { virtualPlayer: virtualPlayerStats, missReport: missReport(G.chronicle, chainOf) } : {}) }));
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
  const stats = measureChains(G.chronicle, chainOf, { seed, target, created: G.nextChronicleId - 1, player: withPlayer });
  writeFileSync(chainFile, JSON.stringify(stats));
}
