// 관전 모드: 오프닝 뒤 [관전]으로 시작한 판 (ui/opening.ts, main.ts). 주인공 없이 마을을 멀리서 보기만 한다.
//
// 세계는 관찰 시뮬(scripts/village-sim.ts)과 같은 상태(P.gone)로 돈다. 주민에게 시키는 일은 없다 (2026-12-27 사용자 결정).
// 카메라는 주인공을 따라가지 않고 따로 움직인다. P의 자리는 건드리지 않는다: 카메라를 어디에 두어도 마을의 일은 같아야 한다.
// 켠 판은 P.spectator로 저장에 남고, 본편과 다른 자리에 저장한다 (save.ts saveKey).

import { OUTDOOR_H, W, outdoorSpot } from '../map/map';
import { P } from '../player/player';
import { BASE_H, BASE_W, cam, setWatchDots, watchDots } from '../render/screen';

export const watching = () => P.spectator === true;

// ───────── 시간 조절 ─────────
// 시계(clock.ts)가 받는 시간만 늘린다. 한 턴이 2분이라는 약속과 턴 안의 순서는 그대로다. 저장하지 않는다
export const WATCH_SPEEDS = [1, 3, 10] as const;
export type WatchSpeed = (typeof WATCH_SPEEDS)[number];
const time: { speed: WatchSpeed; stopped: boolean } = { speed: 1, stopped: false };

/** 지금 흐르는 빠르기: 0 멈춤, 1·3·10배. 관전이 아니면 늘 1 */
export const watchSpeed = () => (!watching() ? 1 : time.stopped ? 0 : time.speed);
/** 걸음 그림을 이만큼 빨리 옮긴다. 멈춰도 이미 뗀 걸음은 마저 옮기므로 0이 되지 않는다 */
export const watchPace = () => (watching() ? time.speed : 1);
export function setWatchSpeed(speed: WatchSpeed) {
  time.speed = speed;
  time.stopped = false;
}
/** 멈추거나, 멈추기 전의 빠르기로 다시 흐른다 */
export function toggleWatchStop() {
  time.stopped = !time.stopped;
}

/** 카메라가 비추는 한가운데 (칸, 소수). 처음에는 분수 광장 */
const eye = { x: 137.5, y: 126 };

/** 마을을 새로 만든 바로 뒤에 켠다 (main.ts) */
export function startWatching() {
  P.story = 'free';
  P.gone = true;
  P.spectator = true;
  setWatchSpeed(1);
  P.home.householdLabel = '농부의 집'; // '주인공이 얹혀사는 농가'라는 별칭이 기록에 나오지 않게
  watchDots.on = true;
  setWatchDots(watchDots.start);
}

/** 한 축: 화면이 지도보다 넓으면 지도를 가운데 두고, 아니면 지도 밖으로 나가지 않게 막는다 */
export const clampEye = (at: number, view: number, size: number) => (view >= size ? size / 2 : Math.max(view / 2, Math.min(size - view / 2, at)));

/** 화면 왼쪽 위에 올 지도 자리 (칸, 소수). 확대나 창 크기가 바뀌었을 수 있어 여기서 가둔다 */
export function eyeOrigin(): [number, number] {
  const w = BASE_W / cam.cell, h = BASE_H / cam.cell;
  eye.x = clampEye(eye.x, w, W);
  eye.y = clampEye(eye.y, h, OUTDOOR_H);
  return [eye.x - w / 2, eye.y - h / 2];
}

/** 화면 점(dx, dy)만큼 카메라를 옮긴다 */
export function panEye(dx: number, dy: number) {
  eye.x += dx / cam.cell;
  eye.y += dy / cam.cell;
  eyeOrigin();
}

/** 한 단계 가까이(+1)·멀리(-1). 화면 점 (ax, ay) 밑의 땅이 그 자리에 머문다. 더 갈 수 없으면 그대로다 */
export function zoomEye(step: number, ax = BASE_W / 2, ay = BASE_H / 2) {
  const [left, top] = eyeOrigin();
  const gx = left + ax / cam.cell, gy = top + ay / cam.cell;
  setWatchDots(watchDots.now + step);
  eye.x = gx + (BASE_W / 2 - ax) / cam.cell;
  eye.y = gy + (BASE_H / 2 - ay) / cam.cell;
  eyeOrigin();
}
export const canZoomEye = (step: number) => watchDots.now + step >= watchDots.min && watchDots.now + step <= watchDots.max;

/** 지도에 표시할 '지금 보는 곳': 관전이면 카메라 한가운데, 아니면 주인공이 선 바깥 칸 */
export const viewSpot = (): [number, number] => (watching() ? [Math.floor(eye.x), Math.floor(eye.y)] : outdoorSpot(P.x, P.y));
