const CHRONICLE_LIMIT = 240;
const CHAIN_LIMIT = 3;
const PAIR_LIMIT = 15;
const LENGTHS = ['1', '2', '3', '4', '5+'];
const emptyLengths = () => Object.fromEntries(LENGTHS.map((length) => [length, 0]));
const longestFirst = (a, b) => b.events.length - a.events.length;
/** 주인공이 본(playerWitnessed) 일이거나 들은(playerHeard) 일 */
const isKnown = (event) => !!(event.playerHeard || event.playerWitnessed);

// chainOf는 게임 화면에 보여 줄 마지막 8건을 돌려준다. 측정에는 남은 앞 구간도 잇는다.
function fullChain(tail, byId, chainOf) {
  const segments = [chainOf(tail)];
  const seen = new Set(segments[0].map((event) => event.id));
  let head = segments[0][0];
  while (byId.has(head.causeId) && !seen.has(head.causeId)) {
    const prefix = chainOf(byId.get(head.causeId)).filter((event) => !seen.has(event.id));
    segments.push(prefix);
    for (const event of prefix) seen.add(event.id);
    head = prefix[0];
  }
  return segments.reverse().flat();
}

function addKind(kinds, { kind, count, withCause, asCause }) {
  const row = kinds.get(kind) ?? { kind, count: 0, withCause: 0, asCause: 0 };
  row.count += count;
  row.withCause += withCause;
  row.asCause += asCause;
  kinds.set(kind, row);
}

function addPair(pairs, { cause, effect, count }) {
  const key = JSON.stringify([cause, effect]);
  const row = pairs.get(key) ?? { cause, effect, count: 0 };
  row.count += count;
  pairs.set(key, row);
}

/** 남아 있는 연대기를 재며, 가구나 주민 상태는 읽지 않는다. */
export function measureChains(entries, chainOf, { seed, target, created, player = false }) {
  const byId = new Map(entries.map((event) => [event.id, event]));
  const causeIds = new Set(entries.map((event) => event.causeId));
  const kinds = new Map();
  const pairs = new Map();
  const shapes = new Map();
  const lengthCounts = emptyLengths();
  const longIds = new Set();
  const longest = [];
  let truncatedSingletons = 0;
  let missingCauses = 0;
  // 주인공에게 닿은 사슬: 길이 3 이상 사슬 가운데 주인공이 보거나 들은 고리 수
  const reach = { long: 0, touched: 0, reached: 0 };
  for (const event of entries) {
    const cause = byId.get(event.causeId);
    const hasCause = event.causeId !== undefined;
    const asCause = causeIds.has(event.id);
    addKind(kinds, { kind: event.kind, count: 1, withCause: Number(hasCause), asCause: Number(asCause) });
    if (cause) addPair(pairs, { cause: cause.kind, effect: event.kind, count: 1 });
    else if (hasCause) missingCauses++;
    if (asCause) continue;

    const chain = fullChain(event, byId, chainOf);
    const truncated = chain[0].causeId !== undefined && !byId.has(chain[0].causeId);
    if (!truncated) {
      const shape = chain.map((item) => item.kind).join(' → ');
      shapes.set(shape, (shapes.get(shape) ?? 0) + 1);
    }
    if (chain.length === 1 && truncated) truncatedSingletons++;
    else lengthCounts[chain.length >= 5 ? '5+' : String(chain.length)]++;
    if (chain.length >= 3) {
      for (const item of chain) longIds.add(item.id);
      const known = chain.filter(isKnown).length;
      reach.long++;
      if (known >= 1) reach.touched++;
      if (known >= 2) reach.reached++;
    }
    longest.push({ seed, target, truncated, events: chain.map(({ day, kind, text }) => ({ day, kind, text })) });
  }
  return {
    seed, target, player, lengthCounts, truncatedSingletons, missingCauses,
    retained: entries.length, evicted: created - entries.length,
    reachedLimit: entries.length >= CHRONICLE_LIMIT,
    kinds: [...kinds.values()], pairs: [...pairs.values()], shapes: [...shapes],
    longest: longest.sort(longestFirst).slice(0, CHAIN_LIMIT),
    heard: {
      all: { heard: entries.filter((event) => event.playerHeard).length, count: entries.length },
      long: { heard: entries.filter((event) => longIds.has(event.id) && event.playerHeard).length, count: longIds.size },
    },
    known: {
      witnessed: entries.filter((event) => event.playerWitnessed).length,
      heard: entries.filter((event) => event.playerHeard).length,
      either: entries.filter(isKnown).length,
      count: entries.length,
    },
    reach,
  };
}

const rate = (part, whole) => whole ? part / whole : null;
const labelOrder = (a, b) => a.localeCompare(b, 'ko');

/** 실행마다 사건 번호가 다시 시작하므로, 사건 그래프를 섞지 않고 이미 센 수를 더한다. */
export function summarizeChains(runs) {
  const lengthCounts = emptyLengths();
  const kinds = new Map();
  const pairs = new Map();
  const shapes = new Map();
  const heard = { all: { heard: 0, count: 0 }, long: { heard: 0, count: 0 } };
  const known = { witnessed: 0, heard: 0, either: 0, count: 0 };
  const reach = { long: 0, touched: 0, reached: 0 };
  const retention = { limitPerRun: CHRONICLE_LIMIT, retained: 0, evicted: 0, runsAtLimit: 0, missingCauses: 0 };
  let truncatedSingletons = 0;
  for (const run of runs) {
    for (const length of LENGTHS) lengthCounts[length] += run.lengthCounts[length];
    for (const kind of run.kinds) addKind(kinds, kind);
    for (const pair of run.pairs) addPair(pairs, pair);
    for (const [shape, count] of run.shapes) shapes.set(shape, (shapes.get(shape) ?? 0) + count);
    for (const group of ['all', 'long']) {
      heard[group].heard += run.heard[group].heard;
      heard[group].count += run.heard[group].count;
    }
    // 옛 기록(JSON)에는 known·reach가 없을 수 있다
    for (const key of Object.keys(known)) known[key] += run.known?.[key] ?? 0;
    for (const key of Object.keys(reach)) reach[key] += run.reach?.[key] ?? 0;
    retention.retained += run.retained;
    retention.evicted += run.evicted;
    retention.runsAtLimit += Number(run.reachedLimit);
    retention.missingCauses += run.missingCauses;
    truncatedSingletons += run.truncatedSingletons;
  }
  const byKind = [...kinds.values()].sort((a, b) => b.count - a.count || labelOrder(a.kind, b.kind)).map((row) => ({
    ...row, withCauseRate: rate(row.withCause, row.count), asCauseRate: rate(row.asCause, row.count),
  }));
  return {
    runs: runs.map(({ seed, target, player }) => ({ seed, target, player: !!player })),
    lengthCounts, truncatedSingletons, byKind,
    diversity: {
      distinct: shapes.size,
      singletonRate: rate([...shapes.values()].filter((count) => count === 1).length, shapes.size),
      top: [...shapes].sort(([a, n], [b, m]) => m - n || labelOrder(a, b)).slice(0, 5),
    },
    topPairs: [...pairs.values()].sort((a, b) => b.count - a.count || labelOrder(a.cause, b.cause) || labelOrder(a.effect, b.effect)).slice(0, PAIR_LIMIT),
    deadEnds: byKind.filter((row) => row.count >= 10 && row.asCauseRate < 0.1).map((row) => row.kind),
    longest: runs.flatMap((run) => run.longest).sort(longestFirst).slice(0, CHAIN_LIMIT),
    heard: Object.fromEntries(Object.entries(heard).map(([group, row]) => [group, { ...row, rate: rate(row.heard, row.count) }])),
    known: { ...known, rate: rate(known.either, known.count) },
    reach: { ...reach, touchedRate: rate(reach.touched, reach.long), reachedRate: rate(reach.reached, reach.long) },
    retention,
    observationNote: runs.some((run) => run.player)
      ? '가상의 주인공이 집·밭·장터·여관을 오가는 시뮬이다(scripts/sim-player.ts).'
      : '관찰 시뮬은 주인공 부재(P.gone) 조건이라 들은 비율이 낮을 수 있다. --player로 가상의 주인공을 둔다.',
  };
}

const percent = (value) => value === null ? '—' : `${(value * 100).toFixed(1)}%`;
const runLabel = ({ seed, target }) => target ? `시드 ${seed}, 주민 목표 ${target}` : `시드 ${seed}`;

export function printChainReport(runs) {
  const stats = summarizeChains(runs);
  console.log(`\n## 연대기 사슬 통계 · ${runs.length === 1 ? runLabel(runs[0]) : `합계 (${runs.length}회)`}`);
  console.log('| 사슬 길이 | 1 (외톨이) | 2 | 3 | 4 | 5 이상 |');
  console.log('| --- | ---: | ---: | ---: | ---: | ---: |');
  console.log(`| 끝 사건 수 | ${LENGTHS.map((length) => stats.lengthCounts[length]).join(' | ')} |`);
  console.log(`\n온전한 사슬 모양 ${stats.diversity.distinct}종 · 한 번만 나온 비율 ${percent(stats.diversity.singletonRate)}`);
  console.log('| 사슬 모양 (상위 5개) | 횟수 |');
  console.log('| --- | ---: |');
  for (const [shape, count] of stats.diversity.top) console.log(`| ${shape} | ${count} |`);
  console.log('\n| 종류 | 발생 | 원인 있음 | 다른 사건의 원인이 됨 |');
  console.log('| --- | ---: | ---: | ---: |');
  for (const row of stats.byKind) {
    console.log(`| ${row.kind} | ${row.count} | ${row.withCause} (${percent(row.withCauseRate)}) | ${row.asCause} (${percent(row.asCauseRate)}) |`);
  }
  console.log('\n| 자주 나오는 고리 (상위 15개) | 횟수 |');
  console.log('| --- | ---: |');
  for (const row of stats.topPairs) console.log(`| ${row.cause} → ${row.effect} | ${row.count} |`);
  console.log(`막다른 종류 (10건 이상, 원인이 된 비율 10% 미만) — ${stats.deadEnds.join(', ') || '없음'}`);
  for (const [index, chain] of stats.longest.entries()) {
    console.log(`\n${index + 1}. ${chain.events.length}건 · ${runLabel(chain)}${chain.truncated ? ' · 앞 원인 누락' : ''}`);
    for (const event of chain.events) console.log(`   ${event.day}일 [${event.kind}] ${event.text}`);
  }
  console.log('\n| 주인공이 들은 사건 | 들은 수 / 대상 수 | 비율 |');
  console.log('| --- | ---: | ---: |');
  for (const [label, row] of [['전체', stats.heard.all], ['길이 3 이상 사슬에 속한 사건 (중복 제외)', stats.heard.long]]) {
    console.log(`| ${label} | ${row.heard} / ${row.count} | ${percent(row.rate)} |`);
  }
  const { reach, known } = stats;
  console.log(`\n**주인공에게 닿은 사슬** (길이 3 이상 ${reach.long}개) · 두 고리 이상 보거나 들음 ${reach.reached} (${percent(reach.reachedRate)}) · 한 고리 이상 ${reach.touched} (${percent(reach.touchedRate)})`);
  console.log(`주인공이 아는 사건 ${known.either} / ${known.count} (${percent(known.rate)}) · 본 것 ${known.witnessed} · 들은 것 ${known.heard}`);
  console.log(stats.observationNote);
  const retained = stats.retention;
  console.log(`연대기 (실행당 ${retained.limitPerRun}줄) · 남은 ${retained.retained}줄 · 한도 도달 ${retained.runsAtLimit}/${runs.length}회 · 밀려난 ${retained.evicted}줄`);
  console.log(`밀려난 원인으로 사슬이 짧아질 수 있다. 원인을 찾을 수 없는 연결 ${retained.missingCauses}건. 원인이 사라지고 끝만 남은 ${stats.truncatedSingletons}건은 외톨이에서 제외했다.`);
  console.log(JSON.stringify({ chainStats: stats }));
}
