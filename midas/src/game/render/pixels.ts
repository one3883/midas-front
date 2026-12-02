// 색 도구. (예전 12×12 임시 그림 도구는 Minifantasy 에셋으로 바꾸면서 지웠다 → world.ts)

import type { RGB } from '../core/types';

export const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
export const rgb = (c: RGB) => `rgb(${clamp(c[0])},${clamp(c[1])},${clamp(c[2])})`;
/** 색을 k배 밝게(>1) 또는 어둡게(<1) */
export const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** HSL → RGB (강물 무지개빛에 쓴다) */
export function hsl(h: number, s: number, l: number): RGB {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [255 * f(0), 255 * f(8), 255 * f(4)];
}
