// 새 보스의 대열 전투 그림을 만든다: 바탕 그림(art/bosses/<이름>-design.png)의 흰 배경을 지우고 키를 맞춘다.
//   node scripts/build-boss-art.mjs [이름]
// 흑요석 활 기사는 부하 그림까지 만들어서 따로 둔다 (build-obsidian-knight.mjs).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

/** sweep: 결과 그림의 네모 (x0, y0, x1, y1). 지운 자리에 맞닿은 흰 찌꺼기를 이 안에서만 마저 지운다 (흰 얼굴은 네모 밖에 둔다). holes: 몸에 갇힌 작은 흰 틈 */
const BOSSES = {
  'bone-hunter': { sweep: [470, 330, 510, 420], holes: [[493, 354], [494, 397]] },
  'ochre-mason': {},
  'glass-fingers': { sweep: [600, 170, 1120, 899], holes: [[659, 269], [753, 376]] },
};
for (const [name, { sweep, holes = [] }] of Object.entries(BOSSES)) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  const out = `art/combat/twisted/${name}.png`;
  execFileSync(process.execPath, ['scripts/cutout-art.mjs', `art/bosses/${name}-design.png`, out, '--hole', '0.0002', '--trim', '--height', '900'], { stdio: 'inherit' });
  if (!sweep) continue;
  const p = PNG.sync.read(readFileSync(out)), W = p.width, d = p.data, [x0, y0, x1, y1] = sweep;
  const pale = (i) => { const c = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; return Math.min(...c) >= 205 && Math.max(...c) - Math.min(...c) < 16; };
  const todo = holes.map(([x, y]) => y * W + x);
  for (const i of todo) d[i * 4 + 3] = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (d[(y * W + x) * 4 + 3] < 250) todo.push(y * W + x);
  for (let k = 0; k < todo.length; k++) for (const j of [todo[k] - 1, todo[k] + 1, todo[k] - W, todo[k] + W]) {
    const x = j % W, y = Math.floor(j / W);
    if (x < x0 || x > x1 || y < y0 || y > y1 || !d[j * 4 + 3] || !pale(j)) continue;
    d[j * 4 + 3] = 0;
    todo.push(j);
  }
  writeFileSync(out, PNG.sync.write(p));
}
