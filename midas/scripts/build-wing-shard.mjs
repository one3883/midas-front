// 길잡이의 뒤틀린 동창이 떨구는 깃의 전투 그림: 수정 날개 그림(blade-wing)의 날개 끝을 오려 땅에 박힌 것처럼 세운다.
//   node scripts/build-wing-shard.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const src = PNG.sync.read(readFileSync('art/combat/twisted/blade-wing.png'));
const W = 520, H = 900, SCALE = 1.45;
const ROOT = [722, 172], TIP = [886, 52]; // 원본에서 땅에 박힐 자리와 위로 갈 끝
const [ux, uy] = (() => { const x = TIP[0] - ROOT[0], y = TIP[1] - ROOT[1], n = Math.hypot(x, y); return [x / n, y / n]; })();
/** 밑동에서 끝으로 가며 벌어졌다 모이는 폭 안만 쓴다. 떨어져 나간 조각은 뺀다 */
const inside = (along, side) => along > 0 && Math.abs(side) < 72 + along * 0.25 && !(along > 188 && side < -60 + (along - 190) * 0.67);
const out = new PNG({ width: W, height: H });
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const along = (H - y) / SCALE, side = (x - W / 2) / SCALE;
  if (!inside(along, side)) continue;
  const sx = ROOT[0] + ux * along - uy * side, sy = ROOT[1] + uy * along + ux * side;
  const x0 = Math.floor(sx), y0 = Math.floor(sy), sum = [0, 0, 0, 0];
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const px = x0 + dx, py = y0 + dy;
    if (px < 0 || py < 0 || px >= src.width || py >= src.height) continue;
    const i = (py * src.width + px) * 4, a = src.data[i + 3] * (dx ? sx - x0 : 1 - sx + x0) * (dy ? sy - y0 : 1 - sy + y0);
    for (let c = 0; c < 3; c++) sum[c] += src.data[i + c] * a;
    sum[3] += a;
  }
  const o = (y * W + x) * 4;
  if (sum[3]) for (let c = 0; c < 3; c++) out.data[o + c] = Math.round(sum[c] / sum[3]);
  if (!inside(along, side - 2.5) || !inside(along, side + 2.5)) out.data.fill(12, o, o + 3); // 오려 낸 옆면에도 먹선을 긋는다
  out.data[o + 3] = Math.round(sum[3]);
}
writeFileSync('art/combat/twisted/wing-shard.png', PNG.sync.write(out));
