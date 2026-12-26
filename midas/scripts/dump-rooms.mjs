// scripts/dump-rooms.ts를 묶어 돌린다
import { build } from 'vite';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = await mkdtemp(join(tmpdir(), 'midas-rooms-'));
await build({ configFile: false, publicDir: false, logLevel: 'error', build: { ssr: 'scripts/dump-rooms.ts', outDir: dir, minify: false, rolldownOptions: { output: { entryFileNames: 'rooms.mjs' } } } });
await import(pathToFileURL(join(dir, 'rooms.mjs')).href);
await rm(dir, { recursive: true, force: true });
process.exit(0);
