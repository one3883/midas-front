// 화면: 기준 해상도 320×180 캔버스 하나에 모든 것을 그린다.
//
// 창(또는 휴대폰 화면)에 맞춰 "정수 배율"로만 키운다. 1280×720이면 4배, 1920×1080이면 6배.
// 컴퓨터: 남는 공간은 검은 여백.
// 휴대폰·태블릿: 여백 없이 꽉 채운다. 배율은 그대로 두고, 남는 만큼 캔버스(BASE_W·BASE_H)를 넓힌다.
//   그래서 BASE_W·BASE_H는 320×180보다 커질 수 있다 (작아지지는 않는다). 화면 배치는 늘 이 값을 기준으로 한다. 배율은 실제 화면 픽셀(devicePixelRatio 포함) 기준이라 휴대폰에서도 픽셀이 고르다.
// 픽셀이 뭉개지지 않게: 캔버스 imageSmoothingEnabled = false, CSS image-rendering: pixelated (style.css)

import { W as MAP_W, H as MAP_H } from '../map/town';

/** 지금 캔버스 크기 (320×180 이상). 휴대폰에서는 화면 비율에 맞춰 바뀐다 */
export let BASE_W = 320;
export let BASE_H = 180;
/** 꽉 채우기: 손가락으로 누르는 기기(휴대폰·태블릿) */
const FILL = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

// 픽셀 글꼴과 HUD는 투명 텍스처로 합성한다. 화면 캔버스는 Phaser가 소유한다.
export let uiCanvas: HTMLCanvasElement;
export let ctx: CanvasRenderingContext2D;

export function initScreen() {
  uiCanvas = document.createElement('canvas');
  uiCanvas.width = BASE_W;
  uiCanvas.height = BASE_H;
  ctx = uiCanvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
}

/** draw가 그리는 것을 잠시 다른 캔버스에 받는다 (ui/hudCache.ts) */
export function drawOn(g: CanvasRenderingContext2D, draw: () => void) {
  const screen = ctx;
  ctx = g;
  try {
    draw();
  } finally {
    ctx = screen;
  }
}

/** Minifantasy 그림의 한 칸 (8×8 픽셀) */
export const TILE = 8;

/** 지도 카메라 */
export const cam = {
  zoom: 1, // 화면을 채우는 기본 배율 또는 메뉴에서 고른 확대 배율
  cell: TILE, // 지도 한 칸이 화면에서 차지하는 크기 = TILE × zoom
  cols: Math.ceil(BASE_W / TILE), // 보이는 칸 수
  rows: Math.ceil(BASE_H / TILE),
  camX: 0, // 화면 왼쪽 위에 오는 지도 칸
  camY: 0,
  ox: 0, // 카메라가 칸 사이에 걸쳐 있을 때 더 밀린 픽셀 (0 ~ cell-1). 지도는 이만큼 왼쪽·위로 밀어 그린다
  oy: 0,
  scale: 1, // 지금 확대 배율 (실제 화면 픽셀 기준)
};


/**
 * 가장 작은 확대. 휴대폰(꽉 채우기)은 지도가 화면보다 작아 검은 여백이 생기지 않게 한다
 * (세로로 긴 휴대폰 화면에서는 지도 높이가 모자라 확대가 커진다)
 */
const minZoom = () => (FILL ? Math.max(1, Math.ceil(Math.max(BASE_W / (MAP_W * TILE), BASE_H / (MAP_H * TILE)))) : 1);

/**
 * 지도 확대를 바꾼다 (보통 1 또는 2. 휴대폰은 minZoom 아래로 내려가지 않는다)
 * 휴대폰은 화면이 작아 인물·사물이 잘 안 보이므로 처음부터 크게 본다 (메뉴 "지도 작게"로 되돌릴 수 있고, 이 브라우저에 기억)
 */
const ZOOM_KEY = 'midas-zoom';
let enlarged = FILL;
try {
  const z = typeof window !== 'undefined' && window.localStorage.getItem(ZOOM_KEY);
  if (z) enlarged = z === 'big';
} catch {
  /* 저장 공간을 못 쓰면 기본값 */
}
let leastZoom = 1;
/** 이보다 작게 보지 않는다 (한 칸을 16점으로 그린 시험판 그림, render/mana.ts) */
export const needZoom = (z: number) => { leastZoom = z; };
export const zoomEnlarged = () => enlarged;
function fitCamera() {
  cam.zoom = Math.max(leastZoom, minZoom() + Number(enlarged));
  cam.cell = TILE * cam.zoom;
  cam.cols = Math.ceil(BASE_W / cam.cell);
  cam.rows = Math.ceil(BASE_H / cam.cell);
}
/** 지도 확대 한 단계 ↔ 두 배 (메뉴, V 키). 보통 1 ↔ 2 */
export const toggleZoom = () => {
  enlarged = !enlarged;
  try {
    localStorage.setItem(ZOOM_KEY, enlarged ? 'big' : 'small');
  } catch {
    /* 무시 */
  }
  fitCamera();
};

/** 지도 칸 (x, y)가 지금 화면에 보이는지. 보일 때만 자세한 전투 기록을 남긴다 */
export const seen = (x: number, y: number) => x >= cam.camX && y >= cam.camY && x <= cam.camX + cam.cols && y <= cam.camY + cam.rows; // 칸 사이에 걸치면 한 칸 더 보인다

/** 창 크기에 맞는 가장 큰 정수 배율로 캔버스를 키운다 (휴대폰은 남는 곳까지 캔버스를 넓혀 꽉 채운다) */
export function resize(scale: Phaser.Scale.ScaleManager) {
  const cv = scale.canvas;
  const dpr = devicePixelRatio || 1;
  // 홈 화면에서 복귀하거나 회전할 때 레이아웃 높이와 보이는 높이가 잠시 다를 수 있다.
  const view = window.visualViewport;
  if (FILL && view && view.scale === 1 && view.width > 0 && view.height > 0) {
    document.body.style.width = `${view.width}px`;
    document.body.style.height = `${view.height}px`;
  }
  // 노치·둥근 모서리(safe-area 여백)를 뺀 실제로 쓸 수 있는 넓이
  const bs = getComputedStyle(document.body);
  const aw = (document.body.clientWidth - parseFloat(bs.paddingLeft) - parseFloat(bs.paddingRight)) * dpr;
  const ah = (document.body.clientHeight - parseFloat(bs.paddingTop) - parseFloat(bs.paddingBottom)) * dpr;
  if (aw <= 0 || ah <= 0) return;
  const s = Math.max(1, Math.floor(Math.min(aw / 320, ah / 180)));
  BASE_W = FILL ? Math.max(320, Math.floor(aw / s)) : 320;
  BASE_H = FILL ? Math.max(180, Math.floor(ah / s)) : 180;
  if (scale.width !== BASE_W || scale.height !== BASE_H) scale.resize(BASE_W, BASE_H);
  fitCamera();
  cam.scale = s;
  cv.style.width = `${(BASE_W * s) / dpr}px`;
  cv.style.height = `${(BASE_H * s) / dpr}px`;
  scale.updateBounds();
  scale.displayScale.set(BASE_W / scale.canvasBounds.width, BASE_H / scale.canvasBounds.height);
}

/**
 * 휴대폰: 처음 화면을 누를 때 브라우저 주소창까지 숨기는 전체화면으로 바꾸고 가로로 고정한다.
 * (안드로이드 크롬 등. 아이폰 사파리는 전체화면을 허락하지 않으니 "홈 화면에 추가"로 열어야 주소창이 사라진다)
 */
export function enterFullscreen() {
  if (!FILL || document.fullscreenElement || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone) return;
  const el = document.documentElement;
  el.requestFullscreen?.({ navigationUI: 'hide' })
    .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
    .catch(() => {});
}
