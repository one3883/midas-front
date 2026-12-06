import { build } from 'vite';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const dir = await mkdtemp(join(tmpdir(), 'midas-test-'));
try {
  await build({
    configFile: false,
    publicDir: false,
    logLevel: 'error',
    build: {
      ssr: 'scripts/test-gameplay.ts',
      outDir: dir,
      minify: false,
      rolldownOptions: { output: { entryFileNames: 'test-gameplay.mjs' } },
    },
  });
  const r = spawnSync(process.execPath, [join(dir, 'test-gameplay.mjs')], { stdio: 'inherit' });
  if (r.error) throw r.error;
  if (r.status) process.exit(r.status);
} finally {
  await rm(dir, { recursive: true, force: true });
}
