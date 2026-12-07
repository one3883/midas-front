// UI Overhaul Mock_Up_3에서 핫바 판(빈 칸 9개)과 초록 선택 모서리를 잘라 art/ui/hud_mock3.png로 만든다.
// 이 두 그림은 에셋 시트에 낱장으로 없고 목업에만 있어서 목업(10배 크기)에서 직접 뽑는다.
// 사용: node scripts/build-hud-art.mjs   (../Minifantasy-as 가 있어야 한다. 결과 PNG는 저장소에 넣는다)
//
// 결과 PNG 배치 (게임 픽셀):
//   (0, 0)  152×20  핫바 판. 목업의 x 84~235, y 160~179. 칸 상자는 x 5 + 16i (i = 0..8), y 5, 14×14
//   (0, 20)  18×18  선택 모서리. 칸 상자 왼쪽 위에서 (-2, -2)에 겹쳐 그린다

import { PNG } from 'pngjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const MOCK = path.resolve(here, '../../Minifantasy-as/Minifantasy_UI _Overhaul_v1.0/_Minifantasy_UI_Overhaul_Assets/Mock_Up_3.png');
const OUT = path.resolve(here, '../art/ui/hud_mock3.png');

if (!fs.existsSync(MOCK)) {
  console.log('Mock_Up_3.png 없음, 건너뜀 (저장소의 art/ui/hud_mock3.png를 그대로 쓴다)');
  process.exit(0);
}
const src = PNG.sync.read(fs.readFileSync(MOCK));
const K = 10; // 목업은 게임 픽셀의 10배
/** 목업의 게임 픽셀 (x, y) 색 [r, g, b] (10×10 칸의 가운데를 읽는다) */
const at = (x, y) => {
  const i = ((y * K + 5) * src.width + x * K + 5) * 4;
  return [src.data[i], src.data[i + 1], src.data[i + 2]];
};
const isBlack = (c) => c[0] === 0 && c[1] === 0 && c[2] === 0;

const W = 152;
const out = new PNG({ width: W, height: 38 });
const put = (x, y, c) => {
  const i = (y * W + x) * 4;
  out.data[i] = c[0];
  out.data[i + 1] = c[1];
  out.data[i + 2] = c[2];
  out.data[i + 3] = 255;
};

// 1) 핫바 판: 줄마다 처음과 마지막 검은 테두리 사이만 남긴다 (바깥은 목업의 눈밭·풀밭)
const X0 = 84;
const Y0 = 160;
for (let y = 0; y < 20; y++) {
  let first = -1;
  let last = -1;
  for (let x = 0; x < W; x++) {
    if (isBlack(at(X0 + x, Y0 + y))) {
      if (first < 0) first = x;
      last = x;
    }
  }
  for (let x = first; x >= 0 && x <= last; x++) put(x, y, at(X0 + x, Y0 + y));
}
// 1~4번 칸에는 목업의 물건 그림이 있으므로 빈 5번 칸(목업 x 153)으로 덮는다
const SLOT = (i) => 5 + 16 * i;
for (let i = 0; i < 4; i++) {
  for (let y = 5; y < 20; y++) for (let x = 0; x < 14; x++) put(SLOT(i) + x, y, at(X0 + SLOT(4) + x, Y0 + y));
}

// 2) 선택 모서리: 1번 칸 둘레의 초록 점만 옮긴다
const GREEN = '3ebc1a';
for (let y = 0; y < 18; y++) {
  for (let x = 0; x < 18; x++) {
    const my = Y0 + 3 + y; // 칸 상자 y(165) - 2
    if (my > 179) continue;
    const c = at(X0 + SLOT(0) - 2 + x, my);
    const hex = c.map((v) => v.toString(16).padStart(2, '0')).join('');
    if (hex === GREEN) put(x, 20 + y, c);
  }
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, PNG.sync.write(out));
console.log('저장:', path.relative(process.cwd(), OUT));
