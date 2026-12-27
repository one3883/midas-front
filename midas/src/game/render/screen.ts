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
/**
 * 기준 1점을 게임 캔버스와 화면 표시 캔버스 몇 점으로 그리나 (denseFor). 보통 2다.
 * 그림은 그대로 두고 글씨를 16점 글꼴로 또렷하게 찍으려고 촘촘하게 그린다. 이때 캔버스는 BASE_W×2, BASE_H×2이고
 * Phaser 카메라가 두 배로 비춘다(stage.ts begin). 그래서 그리기·누르기·화면 배치는 이 값을 몰라도 된다.
 */
export let DENSITY = 1;
/** 배율 s에서 쓸 촘촘함. 캔버스 한 점이 실제 화면의 정수 점이어야 하므로 s를 나누어떨어지게 하는 값만 쓴다 */
export const denseFor = (s: number) => (s % 2 === 0 ? 2 : s % 3 === 0 ? 3 : 1);
/** 화면 표시 캔버스의 좌표를 기준 점으로 맞춘다. 창 크기가 바뀌면 캔버스 설정이 비워지므로 매 장면 부른다 */
export const resetView = (dx = 0, dy = 0) => ctx.setTransform(DENSITY, 0, 0, DENSITY, dx * DENSITY, dy * DENSITY);
/** 꽉 채우기: 손가락으로 누르는 기기(휴대폰·태블릿) */
const FILL = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/**
 * 기준 1점이 손끝에 비해 너무 작은 화면인가: 휴대폰을 세로로 들면 가로 320점을 맞추느라 단추가 새끼손톱만 해진다.
 * 이때 관전 모드는 단추를 키우고(ui/hud.ts) 살짝 빗나간 누르기도 받는다(ui/input.ts)
 */
export const smallDots = () => FILL && fingerDots(1) > 0.7;
/** 화면에서 css점만큼의 길이가 기준 몇 점인가 (1cm가 40점쯤이라 손끝은 40점 안팎) */
export const fingerDots = (css: number) => (css * (globalThis.devicePixelRatio || 1)) / cam.scale;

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
  fine: 1, // 게임 캔버스를 DENSITY보다 몇 배 더 촘촘하게 두나. 관전에서 멀리 볼 때만 1보다 크다 (watchLayout)
};


/** 지도 그림 한 칸이 원본에서 몇 점인가 (Minifantasy 8, Mana Seed 16) */
let artCell = TILE;
export const setArtCell = (px: number) => { artCell = px; };

/**
 * 쓸 수 있는 넓이(실제 화면 점) → 배율 s, 기준 크기 w×h, 지도 확대 zoom, 캔버스 촘촘함 density.
 * 그림 한 점이 늘 실제 화면의 정수 점이 되게 고른다: 한 점 = s × zoom × 8 ÷ art.
 * 16점 그림을 작게(zoom 1) 보려면 s가 짝수여야 한다. 홀수면 하나 낮추고 남는 자리만큼 화면을 넓힌다.
 * s가 3 이하인 작은 창은 낮추면 글씨가 너무 작아져서 '크게'로만 본다.
 */
export function layoutScreen(aw: number, ah: number, fill: boolean, big: boolean, art: number) {
  const detail = art / TILE;
  let s = Math.max(1, Math.floor(Math.min(aw / 320, ah / 180)));
  if (s > 4 && s % detail) {
    s -= s % detail;
    fill = true;
  }
  let w = fill ? Math.max(320, Math.floor(aw / s)) : 320;
  let h = fill ? Math.max(180, Math.floor(ah / s)) : 180;
  // 가장 작은 확대. 화면을 꽉 채울 때는 지도가 화면보다 작아 검은 여백이 생기지 않게 한다
  // (세로로 긴 휴대폰 화면에서는 지도 높이가 모자라 확대가 커진다)
  const least = fill ? Math.max(1, Math.ceil(Math.max(w / (MAP_W * TILE), h / (MAP_H * TILE)))) : 1;
  let zoom = least + Number(big);
  let density = 1;
  if (zoom % detail) {
    if (s % detail) zoom += detail - (zoom % detail);
    else {
      density = detail;
      // 카메라가 화면 한가운데를 기준으로 비추므로, 크기가 홀수면 반 점씩 어긋난다
      w -= w % 2;
      h -= h % 2;
    }
  }
  return { s, w, h, zoom, density };
}

/**
 * 관전 모드의 지도 크기 (ui/watchMode.ts). 화면 배율 s는 그대로 두어 글씨와 단추 크기가 안 바뀌고, 지도만 단계로 커지고 작아진다.
 * dots = 그림 한 점이 실제 화면의 몇 점인가. 늘 정수라 어느 단계에서도 그림이 뭉개지지 않는다.
 * 기준 1점보다 작은 그림 점도 찍을 수 있게, 게임 캔버스를 그만큼 더 촘촘하게(fine) 둔다. 글씨 캔버스는 그대로다.
 */
export function watchLayout(s: number, density: number, art: number, dots: number) {
  let fine = 1;
  while (density * fine < s && (s % (density * fine) || (dots * density * fine) % s)) fine++;
  return { zoom: (dots * art) / (TILE * s), fine };
}
/** 한 화면에 가로로 이만큼까지만 보인다 (칸). 더 넓으면 그릴 것이 많아 느리고 사람이 점으로 보인다 */
const WATCH_COLS = 130;
/** 관전을 시작할 때 가로로 보이는 칸 수의 어림 */
const WATCH_START_COLS = 80;
/** 창 넓이(실제 화면 점)에서 고를 수 있는 단계. max는 보통 판의 '지도 크게'와 같다 */
export function watchRange(width: number, s: number, art: number) {
  const min = Math.max(1, Math.ceil(width / (art * WATCH_COLS)));
  const max = Math.max(min + 2, s);
  return { min, max, start: Math.max(min, Math.min(max, Math.ceil(width / (art * WATCH_START_COLS)))) };
}
/** 지금 관전 단계. on이 아니면 쓰지 않는다 */
export const watchDots = { on: false, now: 1, min: 1, max: 1, start: 1 };
export function setWatchDots(n: number) {
  watchDots.now = Math.max(watchDots.min, Math.min(watchDots.max, n));
  if (shown) resize(shown);
}

/**
 * 지도 확대를 바꾼다 (보통 1 또는 2. 휴대폰은 지도가 화면을 채우는 배율 아래로 내려가지 않는다)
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
export const zoomEnlarged = () => enlarged;
let shown: Phaser.Scale.ScaleManager | undefined;
/** 지도 확대 한 단계 ↔ 두 배 (메뉴, V 키). 보통 1 ↔ 2 */
export const toggleZoom = () => {
  enlarged = !enlarged;
  try {
    localStorage.setItem(ZOOM_KEY, enlarged ? 'big' : 'small');
  } catch {
    /* 무시 */
  }
  if (shown) resize(shown); // 캔버스 촘촘함도 함께 바뀔 수 있다
};

/** 지도 칸 (x, y)가 지금 화면에 보이는지. 보일 때만 자세한 전투 기록을 남긴다 */
export const seen = (x: number, y: number) => x >= cam.camX && y >= cam.camY && x <= cam.camX + cam.cols && y <= cam.camY + cam.rows; // 칸 사이에 걸치면 한 칸 더 보인다

/** 창 크기에 맞는 가장 큰 정수 배율로 캔버스를 키운다 (휴대폰은 남는 곳까지 캔버스를 넓혀 꽉 채운다) */
export function resize(scale: Phaser.Scale.ScaleManager) {
  shown = scale;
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
  const fit = layoutScreen(aw, ah, FILL, enlarged, artCell);
  const s = fit.s;
  DENSITY = Math.max(fit.density, denseFor(s));
  Object.assign(watchDots, watchRange(fit.w * s, s, artCell));
  watchDots.now = Math.max(watchDots.min, Math.min(watchDots.max, watchDots.now));
  const far = watchDots.on ? watchLayout(s, DENSITY, artCell, watchDots.now) : { zoom: fit.zoom, fine: 1 };
  cam.fine = far.fine;
  const px = DENSITY * cam.fine;
  // 촘촘하게 그릴 때 크기가 홀수면 카메라가 반 점 어긋난다
  BASE_W = px > 1 ? fit.w - (fit.w % 2) : fit.w;
  BASE_H = px > 1 ? fit.h - (fit.h % 2) : fit.h;
  if (scale.width !== BASE_W * px || scale.height !== BASE_H * px) scale.resize(BASE_W * px, BASE_H * px);
  cam.zoom = far.zoom;
  cam.cell = TILE * cam.zoom;
  cam.cols = Math.ceil(BASE_W / cam.cell);
  cam.rows = Math.ceil(BASE_H / cam.cell);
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
