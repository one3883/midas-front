// 바깥 화면의 빛과 색 (네 계절). 땅 색을 낮춰 사람과 건물이 도드라지게 하고,
// 시간대마다 하늘빛·그림자 방향을 바꾸고, 봄 꽃잎·여름밤 반딧불이·가을 낙엽을 날린다.
// 그리기만 한다: 세계 상태와 난수를 건드리지 않고 자리는 hash01과 시각으로만 정한다.

import { hash01 } from '../core/random';
import type { Season } from '../core/time';
import type { RGB } from '../core/types';
import { nearLut, packRgb } from './colorLut';

/** 계절 잔디 팔레트(seasons.ts) → 땅에만 쓰는 차분한 색. 나무·지붕은 바꾸지 않는다 */
const GROUND: Record<Season, [RGB, RGB][]> = {
  봄: [ // 짙은 자리의 청록을 풀빛으로 당긴다
    [[177, 194, 86], [176, 192, 98]],
    [[152, 184, 67], [152, 182, 84]],
    [[146, 179, 71], [150, 178, 84]],
    [[111, 164, 48], [124, 163, 72]],
    [[51, 151, 116], [94, 146, 84]],
    [[50, 141, 41], [84, 136, 64]],
    [[33, 120, 110], [62, 112, 84]],
    [[14, 75, 68], [38, 76, 62]],
  ],
  여름: [
    [[212, 205, 123], [194, 194, 108]],
    [[197, 212, 113], [186, 198, 106]],
    [[168, 179, 89], [156, 174, 84]],
    [[147, 167, 72], [136, 162, 72]],
    [[97, 161, 73], [110, 152, 70]],
    [[88, 158, 81], [106, 149, 72]],
    [[62, 130, 84], [70, 121, 74]],
    [[35, 76, 66], [44, 78, 60]],
  ],
  가을: [
    [[236, 194, 71], [218, 180, 94]],
    [[222, 155, 52], [205, 154, 74]],
    [[213, 121, 41], [190, 130, 62]],
    [[191, 83, 31], [166, 104, 54]],
    [[167, 55, 21], [142, 80, 46]],
    [[135, 19, 7], [101, 62, 46]],
  ],
  겨울: [ // 청록 풀밭을 눈밭으로
    [[210, 210, 210], [234, 238, 242]],
    [[152, 191, 181], [214, 223, 230]],
    [[119, 168, 163], [192, 206, 217]],
    [[96, 150, 154], [170, 188, 204]],
    [[70, 117, 137], [130, 152, 174]],
    [[51, 88, 123], [90, 112, 142]],
  ],
};
const groundLut = (season: Season) => nearLut(new Map(GROUND[season].map(([from, to]) => [packRgb(from[0], from[1], from[2]), to])));
const GROUND_LUT: Record<Season, Map<number, RGB>> = { 봄: groundLut('봄'), 여름: groundLut('여름'), 가을: groundLut('가을'), 겨울: groundLut('겨울') };

function repaint(src: HTMLImageElement | HTMLCanvasElement, paint: (d: Uint8ClampedArray, i: number) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(src, 0, 0);
  const image = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < image.data.length; i += 4) if (image.data[i + 3]) paint(image.data, i);
  g.putImageData(image, 0, 0);
  return c;
}

/** 땅 그림의 계절 색을 차분한 색으로 바꾼 사본 */
export function calmGround(src: HTMLImageElement | HTMLCanvasElement, season: Season): HTMLCanvasElement {
  const lut = GROUND_LUT[season];
  return repaint(src, (d, i) => {
    const to = lut.get(packRgb(d[i], d[i + 1], d[i + 2]));
    if (to) [d[i], d[i + 1], d[i + 2]] = to;
  });
}

/** 계절 그림이 따로 없는 타일셋(바이킹 영지·성 둘레)에 겨울에만 입히는 눈. 풀은 눈밭으로, 나무는 가장 밝은 잎에만 눈이 얹힌다 */
const SNOW: Record<string, [RGB, RGB][]> = {
  '성곽마을 지형': [
    [[150, 161, 92], [234, 238, 242]],
    [[107, 139, 76], [214, 223, 230]],
    [[111, 164, 48], [214, 223, 230]],
    [[98, 131, 71], [203, 214, 223]],
    [[68, 137, 26], [192, 206, 217]],
    [[67, 109, 47], [170, 188, 204]],
  ],
  '성곽마을 소품': [
    [[152, 184, 67], [240, 245, 248]],
    [[144, 185, 65], [226, 234, 240]],
  ],
};
export const SNOW_SETS: readonly string[] = Object.keys(SNOW);
/** 눈 덮인 겨울 사본 (SNOW_SETS에 있는 타일셋만). indoor(x, y)가 참인 픽셀은 실내 타일이라 눈을 덮지 않는다 */
export function snowOver(src: HTMLImageElement | HTMLCanvasElement, set: string, indoor: (x: number, y: number) => boolean): HTMLCanvasElement {
  const lut = nearLut(new Map(SNOW[set].map(([from, to]) => [packRgb(from[0], from[1], from[2]), to])));
  return repaint(src, (d, i) => {
    const to = lut.get(packRgb(d[i], d[i + 1], d[i + 2]));
    if (to && !indoor((i / 4) % src.width, Math.floor(i / 4 / src.width))) [d[i], d[i + 1], d[i + 2]] = to;
  });
}

/** 그림에 박혀 있는 반투명 회색 그림자를 지운 사본. 해를 따라 움직이는 그림자(stage.castShadows)와 겹치지 않게 한다 */
export function dropBakedShadow(src: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  return repaint(src, (d, i) => {
    if (d[i + 3] < 250 && Math.max(d[i], d[i + 1], d[i + 2]) < 60) d[i + 3] = 0;
  });
}

/** 시각 → 화면에 곱하는 하늘빛 */
const SKY: [number, RGB][] = [
  [0, [205, 215, 255]], [5, [215, 215, 250]], [6.5, [255, 222, 200]], [9, [255, 244, 222]], [12, [255, 252, 242]],
  [15, [255, 243, 218]], [17, [255, 214, 165]], [18.5, [248, 180, 150]], [20, [215, 200, 235]], [24, [205, 215, 255]],
];
/** 계절마다 하늘빛에 더 곱하는 색: 겨울은 차고 여름은 따뜻하다 */
const SEASON_SKY: Record<Season, RGB> = { 봄: [255, 253, 247], 여름: [255, 252, 238], 가을: [255, 255, 255], 겨울: [240, 246, 255] };
export function skyTint(hour: number, season: Season): number {
  const k = Math.max(1, SKY.findIndex(([h]) => h >= hour));
  const [h0, a] = SKY[k - 1], [h1, b] = SKY[k];
  const t = (hour - h0) / (h1 - h0);
  const mix = (j: number) => Math.round(((a[j] + (b[j] - a[j]) * t) * SEASON_SKY[season][j]) / 255);
  return packRgb(mix(0), mix(1), mix(2));
}

/** 해 그림자: 아침엔 왼쪽으로 길고, 한낮엔 짧고, 저녁엔 오른쪽으로 길다 (dx·dy는 칸, alpha는 진하기) */
export function sunShadow(hour: number): { dx: number; dy: number; alpha: number } {
  const t = Math.max(-1, Math.min(1, (hour - 12) / 6.5));
  const up = Math.max(0, 1 - Math.max(0, Math.abs(hour - 12) - 5.5) / 1.5); // 해가 지면 사라진다
  return { dx: 0.35 + t * 1.5, dy: 0.8, alpha: 0.42 * up };
}

const DRIFT: Partial<Record<Season, { colors: string[]; calm: number; windy: number }>> = {
  봄: { colors: ['#f6c6d2', '#fbe4ea', '#eda6ba', '#ffffff'], calm: 18, windy: 46 },
  가을: { colors: ['#c8542a', '#e08a34', '#e8b84a', '#a8402a'], calm: 38, windy: 70 },
};
/** 봄 꽃잎과 가을 낙엽은 바람에 날리고, 여름밤에는 반딧불이가 난다. 땅에 붙은 것처럼 카메라를 따라 밀린다. bright = 낮의 밝기 0~1 */
export function drawDrift(g: CanvasRenderingContext2D, season: Season, now: number, w: number, h: number, camX: number, camY: number, windy: boolean, bright: number) {
  const spanX = w + 40, spanY = h + 40;
  const wrap = (v: number, span: number) => ((v % span) + span) % span - 20;
  if (season === '여름') {
    if (bright > 0.6) return;
    for (let k = 0; k < 22; k++) {
      const glow = Math.sin(now / 700 + k * 2.3);
      if (glow <= 0) continue; // 깜박인다
      const x = Math.round(wrap(hash01(k, 2, 739) * spanX + Math.sin(now / 1900 + k) * 9 - camX, spanX));
      const y = Math.round(wrap(hash01(k, 3, 739) * spanY + Math.sin(now / 1500 + k * 1.9) * 6 - camY, spanY));
      g.globalAlpha = glow * 0.25;
      g.fillStyle = '#c8e060';
      g.fillRect(x - 1, y - 1, 3, 3);
      g.globalAlpha = glow * 0.95;
      g.fillStyle = '#f4ffa0';
      g.fillRect(x, y, 1, 1);
    }
    g.globalAlpha = 1;
    return;
  }
  const drift = DRIFT[season];
  if (!drift) return;
  g.globalAlpha = 0.35 + 0.65 * bright; // 밤에는 잎도 어둡다
  const big = season === '가을' ? 1 : 0;
  for (let k = 0; k < (windy ? drift.windy : drift.calm); k++) {
    const speed = (windy ? 0.05 : 0.014) * (0.7 + hash01(k, 1, 733) * 0.6);
    const sway = Math.sin(now / 620 + k * 1.7);
    const x = wrap(hash01(k, 2, 733) * spanX + now * speed + sway * 5 - camX, spanX);
    const y = wrap(hash01(k, 3, 733) * spanY + now * (0.011 + hash01(k, 4, 733) * 0.008) - camY, spanY);
    g.fillStyle = drift.colors[k % drift.colors.length];
    const flat = sway > 0; // 뒤집히며 떨어진다
    g.fillRect(Math.round(x), Math.round(y), (flat ? 2 : 1) + big, flat ? 1 : 1 + big);
  }
  g.globalAlpha = 1;
}
