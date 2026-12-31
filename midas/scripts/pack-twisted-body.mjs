// 굳은 몸 둘: 제미나이가 그린 네 칸(왼쪽 위 → 오른쪽 아래로 밝아진다)을 게임 크기로 줄인다. corpse.png는 뒤틀린 자, devoted.png는 스스로 온몸을 바꾼 사람이다.
//   node scripts/pack-twisted-body.mjs   (원본과 만든 말은 art/twisted-body/)
//   → public/twisted-corpse.png  44×28 네 칸, 땅에 놓인 몸 (render/sprites.ts twistedCorpseImg)
//   → public/devoted-corpse.png  32×32 네 칸, 스스로 온몸을 바꾼 사람이 땅에 남긴 몸 (render/sprites.ts devotedBodyImg)
//   → public/twisted-body.png    32×32 네 칸, 아이콘 (ui/itemIcons.ts)
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

/** 그림 하나를 읽어 w×h 네 칸으로 만드는 함수를 돌려준다 */
function load(file) {
  const src = PNG.sync.read(readFileSync(file));
  const CW = src.width / 2, CH = src.height / 2;
  /** 첫 칸에서 잰 몸의 가운데. 네 칸의 자세와 자리가 같다 */
  let [x0, y0, x1, y1] = [CW, CH, 0, 0];
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (src.data[(y * src.width + x) * 4] > 120) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  /** w×h 칸 한가운데에 몸을 길이 body점으로, turn만큼 돌려 놓는다. 검은 배경 위의 번진 빛은 밝기만큼 비치게 바꾼다 */
  return function sheet(w, h, body, turn = 0) {
    const FINE = 8, step = (x1 - x0 + 1) / body, midX = (x0 + x1 + 1) / 2, midY = (y0 + y1 + 1) / 2, cos = Math.cos(turn), sin = Math.sin(turn);
    const out = new PNG({ width: w * 4, height: h });
    for (let k = 0; k < 4; k++) for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
      const sum = [0, 0, 0, 0];
      for (let q = 0; q < FINE * FINE; q++) { // 점 하나를 64곳에서 재어 평균 낸다
        const dx = (c + ((q % FINE) + 0.5) / FINE - w / 2) * step, dy = (r + (Math.floor(q / FINE) + 0.5) / FINE - h / 2) * step;
        const x = Math.floor(midX + dx * cos + dy * sin), y = Math.floor(midY - dx * sin + dy * cos);
        if (x < 0 || y < 0 || x >= CW || y >= CH) continue;
        const i = (((k >> 1) * CH + y) * src.width + (k & 1) * CW + x) * 4, light = Math.max(src.data[i], src.data[i + 1], src.data[i + 2]);
        if (light < 14) continue;
        const solid = light > 165; // 몸은 비치지 않는다
        for (let j = 0; j < 3; j++) sum[j] += src.data[i + j]; // 투명도를 곱한 값
        sum[3] += solid ? 255 : light;
      }
      // 칸 끝에서 빛이 잘려 보이지 않게 옅어진다
      const edge = Math.min(1, Math.min(r + 0.5, h - r - 0.5, c + 0.5, w - c - 0.5) / 2), alpha = (sum[3] / (FINE * FINE)) * edge;
      if (alpha >= 6) out.data.set([...sum.slice(0, 3).map((v) => Math.min(255, Math.round((v / sum[3]) * 255))), Math.round(alpha)], (r * out.width + k * w + c) * 4);
    }
    return PNG.sync.write(out);
  };
}
const twisted = load('art/twisted-body/corpse.png'), devoted = load('art/twisted-body/devoted.png');
writeFileSync('public/twisted-corpse.png', twisted(44, 28, 32));
writeFileSync('public/twisted-body.png', twisted(32, 32, 32, Math.PI / 4));
writeFileSync('public/devoted-corpse.png', devoted(32, 32, 18)); // 원본의 도트 하나가 한 점이다
