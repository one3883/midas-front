// 바깥 날씨 그림 (Mana Seed): 비·폭풍·눈·번개는 Weather Effects 팩, 가을 낙엽과 봄 꽃잎은 숲 팩의 낱잎 그림이다.
// 조각은 npm run mana가 mana-seed/place/weather.png 한 장으로 묶는다 (자리는 아래 WEATHER_ART).
// 빗줄기·눈·잎은 땅에 붙어 있어서 주인공이 걸으면 함께 밀린다. 자리와 때는 hash01과 시각으로만 정한다 (세계 난수를 쓰지 않는다).
// 새 그림을 못 받으면 render.ts drawWeather와 seasonLook.ts drawDrift의 옛 그림이 나온다.

import { hash01 } from '../core/random';
import type { Season, Weather } from '../core/time';
import { I, OUTDOOR_H, W, pass, tile } from '../map/map';
import { LAKE, RIVER } from '../map/tiles';
import { manaArt } from './mana';
import { WEATHER_ART } from './manaPlace';
import { canvas } from './world';

const T = 16;
/** 빗줄기·눈 한 장(32×128점)을 옆으로 네 번 이어 붙인 너비 (점). 그림 수를 줄인다 */
const SHEET = 128;
/** 하늘빛(0.9) 위, 화면 글씨(1) 아래 */
const SKY_DEPTH = 0.92;
const NIGHT = 0.35;

interface Brush {
  setDepth(d: number): void;
  image(src: HTMLCanvasElement, x: number, y: number, w: number, h: number): { setTint(c: number): { setAlpha(a: number): unknown }; setAlpha(a: number): unknown };
}
/** 화면에 보이는 자리. S = 한 칸 크기, h = 화면 높이(칸) */
export interface View { camX: number; camY: number; cols: number; rows: number; S: number }

const made = new Map<string, HTMLCanvasElement>();
function once(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, art: HTMLImageElement) => void) {
  let c = made.get(key);
  if (!c) {
    const [cv, g] = canvas(w, h);
    g.imageSmoothingEnabled = false;
    draw(g, manaArt('weather'));
    made.set(key, c = cv);
  }
  return c;
}

type Fall = 'rainLight' | 'rainHeavy' | 'snowLight' | 'snowHeavy';
/** 날씨마다 겹치는 장: [그림, 한 장에 머무는 시간(ms), 밀어 두는 자리(점)]. 앞에 적은 것이 뒤에 깔린다. 시간은 팩 설명서의 권장값이다 */
export const FALLS: Partial<Record<Weather, readonly (readonly [Fall, number, number, number])[]>> = {
  비: [['rainLight', 50, 0, 0]],
  폭풍: [['rainHeavy', 80, 13, 57], ['rainLight', 50, 0, 0]],
  눈: [['snowHeavy', 100, 0, 0], ['snowLight', 175, 0, 0]],
};
/** 빗줄기의 진하기. 빽빽하면 마을과 사람이 가려진다 (2026-12-27 사용자 요청으로 두 번 줄였다) */
const RAIN_ALPHA: Partial<Record<Weather, number>> = { 비: 0.4, 폭풍: 0.5 };
const fallPic = (name: Fall, frame: number) => once(`${name}${frame}`, SHEET, SHEET, (g, art) => {
  const [x, y, w, h] = WEATHER_ART[name];
  // 비는 한 폭 걸러 하나만 그려 줄기 수를 반으로 줄인다. 눈은 그대로
  for (let k = 0; k < SHEET / w; k += name.startsWith('rain') ? 2 : 1) g.drawImage(art, x + frame * w, y, w, h, k * w, 0, w, h);
});

/** 번개 한 줄기: 팩의 이어 붙이는 조각 셋 아래에 땅을 치는 조각을 잇는다 */
const BOLT_H = 80 * 3 + 128;
const boltPic = (k: number) => once(`bolt${k}`, 32, BOLT_H, (g, art) => {
  const [rx, ry] = WEATHER_ART.boltRepeat, [x, y] = WEATHER_ART.bolt;
  for (let n = 0; n < 3; n++) g.drawImage(art, rx + k * 32, ry, 32, 80, 0, n * 80, 32, 80);
  g.drawImage(art, x + k * 32, y, 32, 128, 0, 240, 32, 128);
});
const STRIKE_MS = 9000;
/** 폭풍 때 번개: 아홉 초마다 열에 여섯 번 친다. 두 줄기가 번갈아 보이다 스러진다. 치지 않는 때는 null */
export function strikeAt(now: number): { slot: number; bolt: number; alpha: number } | null {
  const slot = Math.floor(now / STRIKE_MS), t = now - slot * STRIKE_MS;
  if (t >= 520 || hash01(slot, 5, 921) >= 0.6) return null;
  const first = hash01(slot, 6, 921) < 0.5 ? 0 : 1;
  return { slot, bolt: t < 130 ? first : 1 - first, alpha: t < 260 ? 1 : 1 - (t - 260) / 260 };
}
/** 지금 치는 번개가 꽂힌 땅 (칸). 치는 동안 카메라가 움직여도 그 자리에 남는다 */
let struck = { slot: -1, x: 0, y: 0 };

/** 빗줄기·눈송이·번개. 지도 위 모든 것을 덮는다 */
export function drawFall(stage: Brush, weather: string, now: number, v: View) {
  const layers = FALLS[weather as Weather];
  if (!layers) return;
  const z = v.S / T, step = SHEET / T; // 한 장이 덮는 칸 수
  stage.setDepth(SKY_DEPTH);
  for (const [name, ms, ox, oy] of layers) {
    const pic = fallPic(name, Math.floor(now / ms) % 8), dx = ox / T, dy = oy / T;
    for (let y = Math.floor((v.camY - 1 - dy) / step) * step + dy; y < v.camY + v.rows + 2; y += step) for (let x = Math.floor((v.camX - 1 - dx) / step) * step + dx; x < v.camX + v.cols + 2; x += step) {
      const X = (x - v.camX) * v.S, Y = (y - v.camY) * v.S;
      // 눈밭 위에서도 보이게 눈송이 오른쪽 아래에 푸른 그늘을 붙인다
      if (weather === '눈') stage.image(pic, X + z, Y + z, SHEET * z, SHEET * z).setTint(0x344a74).setAlpha(0.8);
      stage.image(pic, X, Y, SHEET * z, SHEET * z).setAlpha(RAIN_ALPHA[weather as Weather] ?? 1);
    }
  }
  const strike = weather === '폭풍' ? strikeAt(now) : null;
  if (!strike) return;
  if (struck.slot !== strike.slot) struck = { slot: strike.slot, x: v.camX + 2 + hash01(strike.slot, 7, 921) * (v.cols - 4), y: v.camY + v.rows * (0.35 + hash01(strike.slot, 8, 921) * 0.4) };
  stage.image(boltPic(strike.bolt), (struck.x - v.camX) * v.S - 16 * z, (struck.y - v.camY) * v.S - BOLT_H * z, 32 * z, BOLT_H * z).setAlpha(strike.alpha);
}

/** 마법사가 부른 번개가 마법진 한가운데 꽂힌다 (units/lightningMage.ts summonedBolt) */
export function drawSummonedBolt(stage: Brush & { glow(color: number, alpha: number, x: number, y: number, size: number): void }, at: { x: number; y: number }, strike: { bolt: number; alpha: number }, v: View) {
  const z = v.S / T, X = (at.x - v.camX) * v.S, Y = (at.y - v.camY) * v.S;
  stage.setDepth(0.1 + at.y * 0.001);
  stage.image(boltPic(strike.bolt), X - 16 * z, Y - BOLT_H * z, 32 * z, BOLT_H * z).setAlpha(strike.alpha);
  stage.glow(0xf0f5aa, 0.8 * strike.alpha, X, Y, v.S * 9);
}

/** 빗방울이 튀는 칸인가: 하늘이 트인 땅과 물. 지붕·성벽·나무 밑동은 뺀다 */
const isOpen = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < OUTDOOR_H && (pass(x, y) || tile[I(x, y)] === LAKE || tile[I(x, y)] === RIVER);
const DROP_MS = 600; // 여덟 장 × 75ms
/** 땅에 튀는 빗방울. 건물·나무·사람 밑에 깔린다 */
export function drawSplashes(stage: Brush, weather: string, now: number, v: View) {
  const share = weather === '폭풍' ? 0.08 : weather === '비' ? 0.03 : 0;
  if (!share) return;
  stage.setDepth(0.02); // 땅(0.005~0.015) 위, 어둠(0.05) 아래
  for (let y = v.camY - 1; y <= v.camY + v.rows + 1; y++) for (let x = v.camX - 1; x <= v.camX + v.cols + 1; x++) {
    const beat = now / DROP_MS + hash01(x, y, 922), turn = Math.floor(beat);
    if (hash01(x + turn * 577, y, 923) >= share || !isOpen(x, y)) continue;
    const frame = Math.floor((beat - turn) * 8);
    const pic = once(`splash${frame}`, T, T, (g, art) => { const [sx, sy] = WEATHER_ART.splash; g.drawImage(art, sx + frame * T, sy, T, T, 0, 0, T, T); });
    stage.image(pic, (x - v.camX) * v.S, (y - v.camY) * v.S, v.S, v.S);
  }
}

/** 날리는 낱잎: 묶은 그림 안의 번호들과 잔잔한 날·바람 센 날의 수. 같은 번호를 거듭 적으면 그만큼 흔하다 */
export const LEAVES: Partial<Record<Season, { kinds: readonly number[]; calm: number; windy: number }>> = {
  봄: { kinds: [3, 4, 3, 3, 5], calm: 16, windy: 40 },
  가을: { kinds: [0, 1, 2, 0, 2], calm: 30, windy: 64 },
};
const leafPic = (kind: number, turn: number) => once(`leaf${kind}|${turn}`, T, T, (g, art) => {
  const [x, y] = WEATHER_ART.leaves;
  g.translate(T / 2, T / 2);
  g.rotate((turn * Math.PI) / 2);
  g.drawImage(art, x + kind * T, y, T, T, -T / 2, -T / 2, T, T);
});
/** 가을 낙엽과 봄 꽃잎이 빙글 돌며 바람에 밀려 떨어진다. 그리면 true (여름 반딧불이처럼 새 그림이 없는 철은 false). bright = 낮의 밝기 0~1 */
export function drawLeaves(stage: Brush, season: Season, now: number, v: View, windy: boolean, bright: number): boolean {
  const leaves = LEAVES[season];
  if (!leaves) return false;
  const spanX = v.cols + 4, spanY = v.rows + 4;
  const wrap = (n: number, span: number) => ((n % span) + span) % span - 2;
  const lum = Math.round(255 * (NIGHT + (1 - NIGHT) * bright)), tint = (lum << 16) | (lum << 8) | lum;
  stage.setDepth(SKY_DEPTH);
  for (let k = 0; k < (windy ? leaves.windy : leaves.calm); k++) {
    const speed = (windy ? 0.0055 : 0.0016) * (0.7 + hash01(k, 1, 733) * 0.6); // 1ms에 가는 칸
    const x = wrap(hash01(k, 2, 733) * spanX + now * speed + Math.sin(now / 620 + k * 1.7) * 0.5 - v.camX, spanX);
    const y = wrap(hash01(k, 3, 733) * spanY + now * (0.0013 + hash01(k, 4, 733) * 0.0009) - v.camY, spanY);
    const turn = Math.floor(now / (windy ? 170 : 340) + hash01(k, 5, 733) * 4) % 4;
    stage.image(leafPic(leaves.kinds[k % leaves.kinds.length], turn), Math.round(x * v.S), Math.round(y * v.S), v.S, v.S).setTint(tint);
  }
  return true;
}
