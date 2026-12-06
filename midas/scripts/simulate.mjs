import { build } from 'vite';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  days: { type: 'string', default: '1000' },
  seeds: { type: 'string', default: '412,413' },
  npcs: { type: 'string', default: '0' },
  daily: { type: 'boolean' },
  verify: { type: 'boolean' },
} });
function numbers(value, min) {
  return value.split(',').map(part => {
    const n = Number(part);
    if (!/^\d+$/.test(part) || !Number.isSafeInteger(n) || n < min) throw Error('잘못된 숫자 ' + part);
    return n;
  });
}
if (values.days.includes(',')) throw Error('실행 일수는 숫자 하나로 지정하세요.');
const [days] = numbers(values.days, 1);
const seeds = numbers(values.seeds, 0);
const sizes = numbers(values.npcs, 0);
const dir = await mkdtemp(join(tmpdir(), 'midas-sim-'));
try {
  await build({ configFile: false, publicDir: false, logLevel: 'error', build: {
    ssr: 'scripts/village-sim.ts', outDir: dir, minify: false,
    rolldownOptions: { output: { entryFileNames: 'village.mjs' } },
  } });
  function run(days, seed, count, framed, daily) {
    const r = spawnSync(process.execPath, [join(dir, 'village.mjs'), days, seed, count, framed, daily].map(String),
      { stdio: ['ignore', framed === 'normal' || framed === 'batch' ? 'pipe' : 'inherit', 'inherit'], encoding: 'utf8' });
    if (r.error) throw r.error;
    if (r.status !== 0) throw Error('실행 실패 ' + [days, seed, count, framed].join('/'));
    return r.stdout;
  }
  for (const seed of seeds) for (const count of sizes) {
    if (values.verify) {
      const normal = run(1, seed, count, 'normal', false);
      const batch = run(1, seed, count, 'batch', false);
      if (normal !== batch) throw Error('하루 뒤 세계 상태가 다릅니다.');
      console.log('하루 재현 일치', seed, count, normal.trim());
    }
    run(days, seed, count, 'report', !!values.daily);
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
