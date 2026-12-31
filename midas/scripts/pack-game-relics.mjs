import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PNG } from 'pngjs';
import { build } from 'vite';

const tmp = await mkdtemp(join(tmpdir(), 'midas-game-relics-'));
try {
  await build({ configFile: false, publicDir: false, logLevel: 'error', build: {
    ssr: 'src/game/rules/gameRelics.ts', outDir: tmp,
    rolldownOptions: { output: { entryFileNames: 'game-relics.mjs' } },
  } });
  const { RELIC_SHEET, RELIC_ICON_COLS, UNUSED_TRINKETS, PARTLY_IDLE, OMITTED_MATERIALS } =
    await import(pathToFileURL(join(tmp, 'game-relics.mjs')).href);
  const codex = new URL('../mana-seed/codex/', import.meta.url);
  const output = new URL('../mana-seed/relics/', import.meta.url);
  const source = JSON.parse(await readFile(new URL('icons.json', codex), 'utf8'));
  const original = PNG.sync.read(await readFile(new URL('icons.png', codex)));
  const cells = new Map(source.icons.map(([id], i) => [id, i]));
  const size = 16;
  const sheet = new PNG({ width: RELIC_ICON_COLS * size, height: Math.ceil(RELIC_SHEET.length / RELIC_ICON_COLS) * size });
  let copied = 0;
  RELIC_SHEET.forEach(({ icon }, i) => {
    const from = cells.get(icon);
    if (from === undefined) return;
    PNG.bitblt(original, sheet, from % source.cols * size, Math.floor(from / source.cols) * size, size, size,
      i % RELIC_ICON_COLS * size, Math.floor(i / RELIC_ICON_COLS) * size);
    copied++;
  });
  await mkdir(output, { recursive: true });
  await writeFile(new URL('icons.png', output), PNG.sync.write(sheet));
  console.log(JSON.stringify({
    icons: copied, trinkets: RELIC_SHEET.filter((r) => r.gear).length, idle: UNUSED_TRINKETS.length,
    partlyIdle: PARTLY_IDLE.length, items: RELIC_SHEET.filter((r) => r.skill).length,
    omitted: OMITTED_MATERIALS.map((r) => r.name),
  }));
} finally {
  await rm(tmp, { recursive: true, force: true });
}
