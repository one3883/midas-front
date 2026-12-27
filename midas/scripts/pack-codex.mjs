// 도감(codex.html)에서 고를 수 있는 16점 아이콘을 한 장으로 묶는다 → mana-seed/codex/icons.png·icons.json (npm run codex)
// 유료 팩이라 원본도 묶음도 git에 없다. 팩 둘을 mana-seed/packs/에 풀어 둔 PC에서만 돌린다.
// 아이콘 이름: Time Fantasy는 't행.열'(0부터), Pixeltier는 파일 이름 그대로.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';
import { PNG } from 'pngjs';

const packs = join(import.meta.dirname, '../mana-seed/packs');
const TF = join(packs, 'Time Fantasy Icons 8.13.20/icons_tf_16.png');
const PX = join(packs, 'Pixeltier Icons v3');
for (const p of [TF, PX]) if (!existsSync(p)) throw Error(`아이콘 팩이 없다: ${p}`);
const N = 16;
const COLS = 64;
/** [이름, 갈래, 그림, x, y] */
const cells = [];

const tf = PNG.sync.read(readFileSync(TF));
const drawn = (img, x, y) => { for (let j = y; j < y + N; j++) for (let i = x; i < x + N; i++) if (img.data[(j * img.width + i) * 4 + 3]) return true; return false; };
for (let y = 0; y < tf.height / N; y++) for (let x = 0; x < tf.width / N; x++) if (drawn(tf, x * N, y * N)) cells.push([`t${y}.${x}`, 'time fantasy', tf, x * N, y * N]);

const files = readdirSync(PX, { recursive: true }).filter((f) => f.endsWith('.png')).sort();
for (const f of files) {
  const img = PNG.sync.read(readFileSync(join(PX, f)));
  if (img.width !== N || img.height !== N) continue; // 미리 보기 그림
  cells.push([basename(f, '.png'), relative('.', f).split(sep)[0], img, 0, 0]);
}
const names = new Set(cells.map((c) => c[0]));
if (names.size !== cells.length) throw Error('이름이 겹치는 아이콘이 있다');

const out = new PNG({ width: COLS * N, height: Math.ceil(cells.length / COLS) * N });
cells.forEach(([, , img, x, y], i) => PNG.bitblt(img, out, x, y, N, N, (i % COLS) * N, Math.floor(i / COLS) * N));
// place에 두지 않는다. deploy-assets.mjs가 place의 그림을 모두 올려서 팩 전체가 공개된다
const place = join(import.meta.dirname, '../mana-seed/codex');
mkdirSync(place, { recursive: true });
writeFileSync(join(place, 'icons.png'), PNG.sync.write(out));
writeFileSync(join(place, 'icons.json'), JSON.stringify({ cols: COLS, icons: cells.map(([name, group]) => [name, group]) }));
console.log(`아이콘 ${cells.length}개를 묶었다`);
