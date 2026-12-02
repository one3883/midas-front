// 지도 그림(Minifantasy) 불러오기와 다루기 도구.
// 어떤 파일을 쓰는지는 assets.json의 world·creatures·npc에 적혀 있다 (npm run assets 가 복사).
//
// 그림은 모두 8×8 격자에 맞춰 그려져 있다.
//   - 땅 타일: 8×8 한 칸
//   - 소품(가구, 나무, 좌판): 칸보다 클 수 있다. 칸 아래쪽 가운데에 맞춰 세운다
//   - 사람·짐승: 32×32 프레임 한가운데에 작게 그려져 있다. 4줄 = 오른아래, 왼아래, 오른위, 왼위

import cfg from '../../../assets.json';
import type { RGB } from '../core/types';

const BASE = '/assets/minifantasy/';

/** 시트 이름 → 그림 (게임 시작 전에 모두 불러 둔다) */
export const SHEET: Record<string, HTMLImageElement> = {};

const loading = new Map<string, Promise<HTMLImageElement | null>>();

/** 그림 하나를 불러온다. 같은 경로는 한 번만 불러온다. 없으면 null */
export function loadImg(path: string): Promise<HTMLImageElement | null> {
  let p = loading.get(path);
  if (!p) {
    p = new Promise((ok) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => {
        console.warn('그림을 못 불러왔다:', path, '— npm run assets 를 실행했는지 확인');
        ok(null);
      };
      im.src = BASE + path;
    });
    loading.set(path, p);
  }
  return p;
}

/** 게임 시작 전에 지도·적 시트를 모두 불러온다 */
export async function loadWorldAssets() {
  const jobs: Promise<void>[] = [];
  for (const [k, v] of Object.entries(cfg.world)) {
    if (typeof v !== 'object') continue;
    jobs.push(loadImg(v.out).then((im) => void (im && (SHEET[k] = im))));
  }
  for (const [k, v] of Object.entries(cfg.creatures)) {
    if (typeof v !== 'object') continue;
    for (const a of ['idle', 'walk', 'attack', 'die'] as const) {
      if (!(a in v)) continue;
      jobs.push(loadImg(`creatures/${k}_${a}.png`).then((im) => void (im && (SHEET[`${k}_${a}`] = im))));
    }
  }
  await Promise.all(jobs);
}

// ───────── 캔버스 도구 ─────────

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  return [c, g];
}

/** 시트의 한 조각 [x, y, 폭, 높이] */
export type Rect = readonly [number, number, number, number];

/** 시트에서 조각 하나를 잘라 새 캔버스로 */
export function cut(sheet: string, r: Rect): HTMLCanvasElement {
  const [c, g] = canvas(r[2], r[3]);
  const im = SHEET[sheet];
  if (im) g.drawImage(im, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
  return c;
}

/**
 * 색 바꾸기: 픽셀마다 fn(r, g, b, a)를 불러 새 색을 받는다 (null이면 그대로).
 * 같은 그림을 재질 색으로 물들이거나, 이불 색을 바꿀 때 쓴다.
 */
export function recolor(src: HTMLCanvasElement | HTMLImageElement, fn: (r: number, g: number, b: number) => RGB | null): HTMLCanvasElement {
  const [c, g] = canvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const n = fn(p[i], p[i + 1], p[i + 2]);
    if (n) {
      p[i] = n[0];
      p[i + 1] = n[1];
      p[i + 2] = n[2];
    }
  }
  g.putImageData(d, 0, 0);
  return c;
}

/** 밝기 0~1 */
export const lum = (r: number, g: number, b: number) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

/**
 * 재질 색으로 물들이기. 밝기는 살리고 색만 바꾼다.
 * 아주 어두운 테두리와 빨간 눈(keepRed)은 그대로 둔다.
 */
export function tint(src: HTMLCanvasElement | HTMLImageElement, col: RGB, keepRed = true): HTMLCanvasElement {
  return recolor(src, (r, g, b) => {
    const l = lum(r, g, b);
    if (l < 0.07) return null; // 테두리
    if (keepRed && r > 150 && g < 90 && b < 90) return null; // 눈
    const k = 0.35 + 1.05 * l;
    return [Math.min(255, col[0] * k), Math.min(255, col[1] * k), Math.min(255, col[2] * k)];
  });
}

/** 전체를 k배 어둡게 (잠든 짐승) */
export const darken = (src: HTMLCanvasElement, k: number) => recolor(src, (r, g, b) => [r * k, g * k, b * k]);

/** 불투명한 픽셀이 차지하는 범위 [x0, y0, x1, y1] (없으면 null) */
export function bbox(src: HTMLCanvasElement, r: Rect): [number, number, number, number] | null {
  const g = src.getContext('2d', { willReadFrequently: true })!;
  const p = g.getImageData(r[0], r[1], r[2], r[3]).data;
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < r[3]; y++)
    for (let x = 0; x < r[2]; x++)
      if (p[(y * r[2] + x) * 4 + 3]) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  return x1 < 0 ? null : [x0, y0, x1, y1];
}

/** 시트 그림을 캔버스로 (픽셀을 읽으려면 캔버스여야 한다) */
export function toCanvas(im: HTMLImageElement): HTMLCanvasElement {
  const [c, g] = canvas(im.width, im.height);
  g.drawImage(im, 0, 0);
  return c;
}
