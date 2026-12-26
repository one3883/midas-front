// Minifantasy UI 에셋 불러오기와 그리기 도우미.
// 어떤 그림을 어디서 잘라 쓰는지는 assets.json (프로젝트 루트)에 모두 적혀 있다.
// 그림 파일은 npm run assets 가 public/assets/minifantasy/로 복사해 둔다.

import cfg from '../../../assets.json';
import { ctx } from '../render/screen';

const BASE = '/assets/minifantasy/';

type SpriteDef = { image: string; rect: number[]; slice?: number };
const SPRITES = cfg.sprites as Record<string, SpriteDef>;
export type SpriteName = keyof typeof cfg.sprites;

const images: Record<string, HTMLImageElement> = {};
const loadingImg: Record<string, boolean> = {};
const loose: Record<string, HTMLImageElement> = {}; // 그때그때 불러오는 그림 (초상화 조각)

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((ok) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => {
      console.warn('그림을 못 불러왔다:', url, '— npm run assets 를 실행했는지 확인');
      ok(im);
    };
    im.src = url;
  });
}

/** 게임 시작 전에 UI 시트를 모두 불러온다 */
export async function loadUiAssets() {
  await Promise.all(
    Object.entries(cfg.images).map(async ([k, v]) => {
      images[k] = await loadImage(BASE + v.out);
    }),
  );
}

/** 아직 못 불러와 그리지 못한 그림이 있을 때마다 는다. 그려 두는 쪽이 보고 다시 그린다 (ui/hudCache.ts) */
export const late = { count: 0 };

/** 초상화 조각처럼 필요할 때 불러오는 그림. 다 불러왔으면 그림을, 아직이면 null */
export function lazyImage(path: string): HTMLImageElement | null {
  let im = loose[path];
  if (!im) {
    im = loose[path] = new Image();
    im.src = BASE + path;
  }
  if (im.complete && im.naturalWidth) return im;
  late.count++;
  return null;
}

const ready = (im?: HTMLImageElement) => !!im && im.complete && im.naturalWidth > 0;

function getSheetImage(key: string): HTMLImageElement | undefined {
  let im = images[key];
  if (!im && !loadingImg[key]) {
    const def = (cfg.images as Record<string, { out: string }>)[key];
    if (def) {
      loadingImg[key] = true;
      void loadImage(BASE + def.out).then((loaded) => {
        images[key] = loaded;
        loadingImg[key] = false;
      });
    }
  }
  im = images[key];
  if (ready(im)) return im;
  late.count++;
  return undefined;
}

/** 조각 하나를 그대로 그린다 */
export function sprite(name: SpriteName, x: number, y: number, w?: number, h?: number) {
  const d = SPRITES[name];
  const im = getSheetImage(d.image);
  if (!im) return;
  const [sx, sy, sw, sh] = d.rect;
  ctx.drawImage(im, sx, sy, sw, sh, Math.round(x), Math.round(y), w ?? sw, h ?? sh);
}

/** 조각의 원래 크기 */
export const spriteSize = (name: SpriteName) => SPRITES[name].rect.slice(2) as [number, number];

/** Phaser 지도 위에서 휘두를 장비의 원본 시트와 영역. */
export function spriteRegion(name: SpriteName) {
  const def = SPRITES[name];
  const image = getSheetImage(def.image);
  if (image) return { image, rect: def.rect };
}

/**
 * 9-slice: 모서리는 그대로, 변은 늘리고, 가운데는 채운다. 어떤 크기의 창이든 만든다.
 * (h가 조각 높이와 같으면 가로 3-slice로 그려진다)
 */
export function nine(name: SpriteName, x: number, y: number, w: number, h: number) {
  const d = SPRITES[name];
  const im = getSheetImage(d.image);
  if (!im) return;
  const [sx, sy, sw, sh] = d.rect;
  const c = d.slice ?? 0;
  x = Math.round(x);
  y = Math.round(y);
  w = Math.round(w);
  h = Math.round(h);
  const cy = sh === h || sh <= c * 2 ? 0 : Math.min(c, Math.floor(h / 2)); // 높이를 안 늘리면 위아래 조각 없이 가로 3-slice
  const cx = Math.min(c, Math.floor(w / 2));
  const midSW = sw - cx * 2;
  const midSH = sh - cy * 2;
  const midW = w - cx * 2;
  const midH = h - cy * 2;
  const part = (px: number, py: number, pw: number, ph: number, dx: number, dy: number, dw: number, dh: number) => {
    if (pw > 0 && ph > 0 && dw > 0 && dh > 0) ctx.drawImage(im, sx + px, sy + py, pw, ph, x + dx, y + dy, dw, dh);
  };
  // 위
  part(0, 0, cx, cy, 0, 0, cx, cy);
  part(cx, 0, midSW, cy, cx, 0, midW, cy);
  part(sw - cx, 0, cx, cy, w - cx, 0, cx, cy);
  // 가운데
  part(0, cy, cx, midSH, 0, cy, cx, midH);
  part(cx, cy, midSW, midSH, cx, cy, midW, midH);
  part(sw - cx, cy, cx, midSH, w - cx, cy, cx, midH);
  // 아래
  part(0, sh - cy, cx, cy, 0, h - cy, cx, cy);
  part(cx, sh - cy, midSW, cy, cx, h - cy, midW, cy);
  part(sw - cx, sh - cy, cx, cy, w - cx, h - cy, cx, cy);
}

/** 네 모서리 표시 (지금 차례, 노릴 대상 등) */
export function corners(color: 'White' | 'Red', x: number, y: number, w: number, h: number) {
  sprite(`corner${color}TL` as SpriteName, x - 1, y - 1);
  sprite(`corner${color}TR` as SpriteName, x + w - 3, y - 1);
  sprite(`corner${color}BL` as SpriteName, x - 1, y + h - 3);
  sprite(`corner${color}BR` as SpriteName, x + w - 3, y + h - 3);
}

/** assets.json의 초상화 설정 */
export const portraitCfg = cfg.portraits;
