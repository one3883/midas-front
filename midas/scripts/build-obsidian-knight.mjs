// 크레이터 보스(흑요석 활 기사)의 대열 전투 그림 둘을 만든다: 보스와, 보스가 땅에서 돋워 올리는 흑요석.
//   node scripts/build-obsidian-knight.mjs [원본.png]
// 돋은 흑요석은 보스의 어깨 가시를 오려 세운 것이라 따로 뽑은 그림이 없다.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const src = process.argv[2] ?? 'art/bosses/obsidian-knight-bow-design.png';
const boss = 'art/combat/twisted/obsidian-knight.png', shard = 'art/combat/twisted/obsidian-shard.png';
execFileSync(process.execPath, ['scripts/cutout-art.mjs', src, boss, '--hole', '0.00004', '--trim', '--height', '900'], { stdio: 'inherit' });
const p = PNG.sync.read(readFileSync(boss));
const at = (x, y) => (y * p.width + x) * 4;
// 활 틈에 남은 흰 점 넷. 구멍 크기를 더 줄이면 머리카락이 뚫리므로 그 자리만 지운다 (왼쪽, 위, 오른쪽, 아래)
for (const [l, t, r, b] of [[198, 308, 212, 332], [178, 399, 190, 415], [287, 433, 300, 448], [349, 345, 368, 363]]) for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) {
  const i = at(x, y);
  if (Math.min(p.data[i], p.data[i + 1], p.data[i + 2]) >= 190) p.data[i + 3] = 0;
}
writeFileSync(boss, PNG.sync.write(p));

// 어깨 가시: 다각형 안만 남기고 돌려 세운 뒤, 비스듬한 밑동을 바닥 줄에서 자른다
const POLY = [[457, 205], [474, 178], [486, 160], [492, 168], [534, 126], [537, 134], [524, 170], [562, 170], [532, 204], [549, 227], [517, 231], [477, 229], [455, 226]];
const inside = (x, y) => { let r = false; for (let a = 0, b = POLY.length - 1; a < POLY.length; b = a++) { const [xa, ya] = POLY[a], [xb, yb] = POLY[b]; if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) r = !r; } return r; };
const px = (x, y) => { const i = at(x, y), a = inside(x, y) ? p.data[i + 3] / 255 : 0; return [p.data[i] * a, p.data[i + 1] * a, p.data[i + 2] * a, a]; };
const W = 520, H = 900, K = 3.2, T = (42 * Math.PI) / 180, [cx, cy] = [487, 214];
const out = new PNG({ width: W, height: H });
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const u = (x - W / 2) / K, v = (y - H) / K; // 바닥 한가운데가 밑동
  const sx = cx + u * Math.cos(T) - v * Math.sin(T), sy = cy + u * Math.sin(T) + v * Math.cos(T);
  const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0, c = [0, 0, 0, 0];
  if (x0 < 0 || y0 < 0 || x0 >= p.width - 1 || y0 >= p.height - 1) continue;
  for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) px(x0 + dx, y0 + dy).forEach((n, k) => { c[k] += n * w; });
  const i = (y * W + x) * 4;
  if (c[3] > 0) { for (let k = 0; k < 3; k++) out.data[i + k] = c[k] / c[3]; out.data[i + 3] = c[3] * 255; }
}
writeFileSync(shard, PNG.sync.write(out));
