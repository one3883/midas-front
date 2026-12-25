import { build } from 'vite';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { printChainReport } from './sim-chains.mjs';

const { values } = parseArgs({ options: {
  days: { type: 'string', default: '1000' },
  seeds: { type: 'string', default: '412,413' },
  npcs: { type: 'string', default: '0' },
  from: { type: 'string', default: '0' }, // 달력만 이 날로 옮겨 시작한다. 겨울을 짧게 볼 때: --from 30 --days 20 (가을 1일이 0)
  daily: { type: 'boolean' },
  verify: { type: 'boolean' },
  chains: { type: 'boolean' },
  player: { type: 'boolean' }, // 가상의 주인공이 평범한 하루를 걷는다 (scripts/sim-player.ts)
  dump: { type: 'string', default: '' }, // 그날이 끝날 때 주민 속과 연대기를 찍는다 (개발자 보기)
  story: { type: 'string', default: 'free' }, // --player와 함께 main: 본편처럼 도망자 신분으로 혼자 산다 (이웃이 찾아오는지는 두 시작을 모두 본다)
  ask: { type: 'string', default: '' }, // --player와 함께 any 또는 marked: 가상 주인공이 하루 두 번 주민에게 말을 건다
} });
function numbers(value, min) {
  return value.split(',').map(part => {
    const n = Number(part);
    if (!/^\d+$/.test(part) || !Number.isSafeInteger(n) || n < min) throw Error('잘못된 숫자 ' + part);
    return n;
  });
}
if (!['free', 'main'].includes(values.story)) throw Error('--story는 free 또는 main');
if (values.days.includes(',')) throw Error('실행 일수는 숫자 하나로 지정하세요.');
const [days] = numbers(values.days, 1);
const seeds = numbers(values.seeds, 0);
const sizes = numbers(values.npcs, 0);
const [from] = numbers(values.from, 0);
const dir = await mkdtemp(join(tmpdir(), 'midas-sim-'));
try {
  await build({ configFile: false, publicDir: false, logLevel: 'error', build: {
    ssr: 'scripts/village-sim.ts', outDir: dir, minify: false,
    rolldownOptions: { output: { entryFileNames: 'village.mjs' } },
  } });
  function run(days, seed, count, framed, daily, chainFile) {
    const args = [join(dir, 'village.mjs'), days, seed, count, framed, daily, chainFile ?? '', values.player ? 'player' : '', values.ask, framed === 'report' ? values.dump : '', from, values.story].map(String);
    const r = spawnSync(process.execPath, args,
      { stdio: ['ignore', framed === 'normal' || framed === 'batch' ? 'pipe' : 'inherit', 'inherit'], encoding: 'utf8' });
    if (r.error) throw r.error;
    if (r.status !== 0) throw Error('실행 실패 ' + [days, seed, count, framed].join('/'));
    return r.stdout;
  }
  const chainFile = values.chains ? join(dir, 'chains.json') : undefined;
  const chainRuns = [];
  for (const seed of seeds) for (const count of sizes) {
    if (values.verify) {
      const normal = run(1, seed, count, 'normal', false);
      const batch = run(1, seed, count, 'batch', false);
      if (normal !== batch) throw Error('하루 뒤 세계 상태가 다릅니다.');
      console.log('하루 재현 일치', seed, count, normal.trim());
    }
    run(days, seed, count, 'report', !!values.daily, chainFile);
    if (chainFile) {
      const stats = JSON.parse(await readFile(chainFile, 'utf8'));
      chainRuns.push(stats);
      printChainReport([stats]);
    }
  }
  if (chainRuns.length > 1) printChainReport(chainRuns);
} finally {
  await rm(dir, { recursive: true, force: true });
}
