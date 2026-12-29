// 신체 재료 아이콘과 "남은 신체" 몸 그림을 사용자 그림 한 장에서 묶는다.
//   node scripts/pack-body-icons.mjs <그림.png>   (투명 배경 1344×756. 위 줄은 팔 넷, 아래 줄은 온몸 넷이고 오른쪽으로 갈수록 밝다)
//   → public/body-materials.png  32×32 여덟 칸 (위 팔, 아래 온몸). 기준 16점 칸에 두 배로 촘촘하게 그린다 (ui/itemIcons.ts)
//   → public/body-left.png       34×62. 첫 온몸에서 빛을 뺀 몸 (ui/bodyLeft.ts)
// 그림의 도트 하나는 5.25점이라 온 그림이 256×144칸이다.
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const src = PNG.sync.read(readFileSync(process.argv[2]));
if (src.width !== 1344 || src.height !== 756) throw Error(`그림 크기가 다르다: ${src.width}×${src.height}`);
const at = (x, y) => (y * src.width + x) * 4;

const ICON = 32, TW = 336, TH = 378, STEP = TH / ICON, PAD = (ICON - TW / STEP) / 2;
const icons = new PNG({ width: ICON * 4, height: ICON * 2 });
for (let row = 0; row < 2; row++) for (let col = 0; col < 4; col++) for (let r = 0; r < ICON; r++) for (let c = 0; c < ICON; c++) {
  // 점마다 덮는 자리를 평균 낸다. 색은 투명도를 곱해 더해야 가장자리가 검게 번지지 않는다
  const sum = [0, 0, 0, 0];
  let n = 0;
  for (let y = Math.floor(r * STEP); y < Math.floor((r + 1) * STEP); y++) for (let x = Math.floor((c - PAD) * STEP); x < Math.floor((c + 1 - PAD) * STEP); x++) {
    n++;
    if (x < 0 || x >= TW) continue;
    const i = at(col * TW + x, row * TH + y), a = src.data[i + 3];
    for (let k = 0; k < 3; k++) sum[k] += src.data[i + k] * a;
    sum[3] += a;
  }
  // 그림 둘레의 빛은 옆 칸에 잘려 있다. 칸 끝에서 옅어지게 한다. 배경을 지우다 남은 잡티도 버린다
  const edge = Math.min(1, Math.min(r + 1, ICON - r, c + 1 - PAD, ICON - c - PAD) / 3), alpha = sum[3] / n * Math.max(0, edge);
  if (alpha < 24) continue;
  icons.data.set([...sum.slice(0, 3).map((v) => Math.round(v / sum[3])), Math.round(alpha)], ((row * ICON + r) * icons.width + col * ICON + c) * 4);
}
writeFileSync('public/body-materials.png', PNG.sync.write(icons));

const DOT = 5.25, BODY = { x: 15, y: 77, w: 34, h: 62 };
const body = new PNG({ width: BODY.w, height: BODY.h });
for (let y = 0; y < BODY.h; y++) for (let x = 0; x < BODY.w; x++) {
  const i = at(Math.floor((BODY.x + x + 0.5) * DOT), Math.floor((BODY.y + y + 0.5) * DOT));
  if (src.data[i + 3] >= 200) body.data.set([...src.data.subarray(i, i + 3), 255], (y * BODY.w + x) * 4);
}
writeFileSync('public/body-left.png', PNG.sync.write(body));
