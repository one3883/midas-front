// 건물 그림의 앞뒤 순서를 지도 한 칸마다 정한다 (순수 계산. 그리기는 render/mana.ts, 사람은 render/render.ts가 제 줄 + 0.5로 선다).
// 건물 한 채를 맨 아랫줄 하나로 줄 세우면, 밑동이 더 위에서 끝나는 버팀돌·처마 옆에 붙어 선 사람까지 건물 뒤로 숨는다.
// 그래서 사람이 설 수 있는 칸 둘레만 실제 밑동 줄로 낮춘다. 지붕 뒷길과 성문처럼 그림이 절반 넘게 덮은 걷는 칸은 전처럼 사람을 가린다.

import type { Big } from './manaTown';

const T = 16;
/** 그림 한 조각: 지도 칸 (x, y) 안에 그릴 자리 (점, dx·dy)와 그림에서 오릴 네모, z = 앞뒤를 가리는 줄 */
export interface Slice { x: number; y: number; dx: number; dy: number; sx: number; sy: number; w: number; h: number; z: number }
/** 그림의 투명도 (한 점에 네 값, ImageData와 pngjs 모두 이 모양이다) */
export interface Pixels { width: number; height: number; data: ArrayLike<number> }
/** 밑동 위로 사람 머리(말 탄 사람까지)가 닿는 줄 수 */
const REACH = 3;

/** (left, top)에 세운 큰 건물에서, 지도 세로줄 x의 원래 기준 줄: 그림 맨 아랫줄에서 feet만큼 위 */
export const oldRow = (b: Pick<Big, 'h' | 'feet'>, left: number, top: number) => (x: number) => {
  const col = Math.floor(x + 0.5 - left);
  return Math.ceil(top + b.h) - 1 - (b.feet?.find(([from, to]) => col >= from && col < to)?.[2] ?? 0);
};

/**
 * left·top = 그림 왼쪽 위 칸 (소수 가능), old = 그 세로줄의 원래 기준 줄, walk = 걸을 수 있는 칸인가,
 * open = 일부러 그림 밑으로 지나가게 연 칸인가 (성문)
 */
export function standSlices(im: Pixels, left: number, top: number, old: (x: number) => number, walk: (x: number, y: number) => boolean, open: (x: number, y: number) => boolean = () => false): Slice[] {
  const px = Math.round(left * T), py = Math.round(top * T); // 점 단위로 맞춰야 칸 경계에서 깨끗이 잘린다
  const x0 = Math.floor(px / T), y0 = Math.floor(py / T), x1 = Math.ceil((px + im.width) / T), y1 = Math.ceil((py + im.height) / T);
  /** 그림이 덮은 정도 0~16. 막는 칸을 새길 때(scripts/place-mana-town.mjs)와 같은 열여섯 점을 본다 */
  const cover = (x: number, y: number) => {
    let n = 0;
    for (let k = 0; k < 16; k++) {
      const a = x * T - px + 2 + (k % 4) * 4, b = y * T - py + 2 + (k >> 2) * 4;
      if (a >= 0 && b >= 0 && a < im.width && b < im.height && im.data[(b * im.width + a) * 4 + 3] > 99) n++;
    }
    return n;
  };
  const most = (x: number, y: number) => cover(x, y) > 8;
  const solid = (x: number, y: number) => !walk(x, y) && most(x, y);
  const row = (x: number, y: number) => {
    const far = old(x);
    if (open(x, y)) return far;
    if (walk(x, y)) return !most(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1)) ? Math.min(far, y - 1) : far;
    // 막힌 칸: 바로 아래로 내려가 처음 만나는 걷는 칸의 윗줄이 밑동이다
    for (let k = 0; k < REACH; k++) if (walk(x, y + k + 1) && !open(x, y + k + 1)) return most(x, y + k + 1) ? far : Math.min(far, y + k);
    return far;
  };
  const out: Slice[] = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const sx = Math.max(0, x * T - px), sy = Math.max(0, y * T - py), dx = Math.max(0, px - x * T), dy = Math.max(0, py - y * T);
    const w = Math.min(im.width - sx, T - dx), h = Math.min(im.height - sy, T - dy);
    let drawn = false;
    for (let b = sy; b < sy + h && !drawn; b++) for (let a = sx; a < sx + w && !drawn; a++) drawn = im.data[(b * im.width + a) * 4 + 3] > 0;
    if (drawn) out.push({ x, y, dx, dy, sx, sy, w, h, z: row(x, y) });
  }
  return out;
}
