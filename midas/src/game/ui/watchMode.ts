// 관전 모드: 오프닝 뒤 [관전]으로 시작한 판 (ui/opening.ts, main.ts). 주인공 없이 마을을 멀리서 보기만 한다.
//
// 세계는 관찰 시뮬(scripts/village-sim.ts)과 같은 상태(P.gone)로 돈다. 주민에게 시키는 일은 없다 (2026-12-27 사용자 결정).
// 주민을 따라가거나 집 안을 들여다보는 것도 보기만 하는 일이라 세계를 바꾸지 않고, 저장하지 않는다.
// 카메라는 주인공을 따라가지 않고 따로 움직인다. P의 자리는 건드리지 않는다: 카메라를 어디에 두어도 마을의 일은 같아야 한다.
// 켠 판은 P.spectator로 저장에 남고, 본편과 다른 자리에 저장한다 (save.ts saveKey).

import { shownPlace } from '../rules/shownNames';
import { G } from '../core/state';
import { hourOf } from '../core/time';
import type { Building, Foe, Npc, Pos } from '../core/types';
import { B, CABINS, I, LIBRARY, OUTDOOR_H, W, bidA, outdoorSpot, roomSight, structBid } from '../map/map';
import { P } from '../player/player';
import { setupPrologue } from '../prologue/ch4';
import { initNpcPlans } from '../units/schedule';
import { settleClassmates, startMorningAfter } from '../village/judgment';
import { watchFoes } from '../village/southwestPosts';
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

/**
 * 마을을 새로 만든 바로 뒤에 켠다 (main.ts). 본편과 같은 사람들이 같은 때(심판 다음 날 아침 6시)부터 산다:
 * 철의 기사·클라라·샤를로트·주인공 부모도 있고, 반 친구는 심판을 마쳤다. 주인공은 없고 클라라는 오른팔이 되지 않는다.
 * 이 사람들에게 따로 사건이나 보호를 주지 않는다 (2026-12-28 사용자 결정)
 */
export function startWatching() {
  setupPrologue();
  settleClassmates(G.students);
  startMorningAfter();
  P.story = 'free';
  P.gone = true;
  P.spectator = true;
  setWatchSpeed(1);
  resetView();
  P.home.householdLabel = '농부의 집'; // '주인공이 얹혀사는 농가'라는 별칭이 기록에 나오지 않게
  watchDots.on = true;
  setWatchDots(watchDots.start);
  initNpcPlans(hourOf());
}

/** 한 축: 화면이 지도보다 넓으면 지도를 가운데 두고, 아니면 지도 밖으로 나가지 않게 막는다 */
export const clampEye = (at: number, view: number, size: number) => (view >= size ? size / 2 : Math.max(view / 2, Math.min(size - view / 2, at)));

interface Area { x: number; y: number; w: number; h: number }
const OUTSIDE: Area = { x: 0, y: 0, w: W, h: OUTDOOR_H };
/** 카메라가 머물 곳: 바깥 전체, 또는 보고 있는 방. 그리기가 매 장면 알려 준다 */
let area = OUTSIDE;

/**
 * 화면 왼쪽 위에 올 지도 자리 (칸, 소수). 확대나 창 크기가 바뀌었을 수 있어 여기서 가둔다.
 * room은 지금 그리는 방(없으면 바깥), lead는 따라가는 이가 그려지는 자리
 */
export function eyeOrigin(room?: Area, lead?: { x: number; y: number }): [number, number] {
  area = room ?? OUTSIDE;
  if (lead) Object.assign(eye, { x: lead.x + 0.5, y: lead.y + 0.5 });
  return holdEye();
}
function holdEye(): [number, number] {
  const w = BASE_W / cam.cell, h = BASE_H / cam.cell;
  eye.x = area.x + clampEye(eye.x - area.x, w, area.w);
  eye.y = area.y + clampEye(eye.y - area.y, h, area.h);
  return [eye.x - w / 2, eye.y - h / 2];
}

// ───────── 주민 보기: 따라가기와 집 안 보기 ─────────
/** follow = 따라가는 이, room = 들여다보는 방의 한 칸. 둘 중 하나만 쓴다 */
const sight: { follow: Npc | Foe | null; room: Pos | null } = { follow: null, room: null };
/** 가까이 보느라 바꾼 확대 단계. from으로 되돌린다. 그사이 사용자가 바꿨으면 그대로 둔다 */
let nearer: { from: number; to: number } | null = null;

/** 따라갈 때 화면에 담을 넓이 (칸). 걷는 사람 둘레에서 무슨 일이 있는지 보일 만큼 */
const FOLLOW_VIEW = { w: 36, h: 18 };
/** need가 한 화면에 드는 가장 큰 단계로 다가간다. 이미 더 가까우면 그대로 둔다 */
function comeNear(need: { w: number; h: number }) {
  if (nearer && watchDots.now !== nearer.to) return; // 사용자가 고른 크기를 지킨다
  const from = nearer?.from ?? watchDots.now, now = watchDots.now;
  const fit = Math.floor(now * Math.min(BASE_W / cam.cell / need.w, BASE_H / cam.cell / need.h));
  setWatchDots(Math.max(from, fit));
  nearer = { from, to: watchDots.now };
}
function stepBack() {
  if (nearer && watchDots.now === nearer.to) setWatchDots(nearer.from);
  nearer = null;
}
/** 새 판을 열거나 기록을 불러왔을 때: 바깥에서 다시 본다 */
export function resetView() {
  sight.follow = sight.room = null;
  nearer = null;
  if (eye.y >= OUTDOOR_H) Object.assign(eye, { x: 137.5, y: 126 });
  area = OUTSIDE;
}

/** 지금 따라가는 이. 죽거나 떠났으면 없다 (그 자리는 계속 비춘다) */
export function followed(): Npc | Foe | undefined {
  const u = sight.follow;
  return u && ((G.npcs as (Npc | Foe)[]).includes(u) || ([...G.foes, ...watchFoes()] as (Npc | Foe)[]).includes(u)) ? u : undefined;
}
/** 어느 방을 그릴지 고르는 칸. 바깥을 자유로이 보는 중이면 null */
export const watchCell = (): Pos | null => (sight.follow ? [sight.follow.x, sight.follow.y] : sight.room);
/** 따라가거나 방 안을 보는 중인가 */
export const lookingClose = () => !!watchCell();

/** 지금 화면이 방 하나로 가려져 있는가 (바깥이 보이지 않는다) */
export const watchingRoom = () => {
  const cell = watchCell();
  return !!cell && !!roomSight(...cell).rect;
};

/** 따라가기를 켜고 끈다. 끄면 카메라는 그 자리에 남는다 */
export function toggleFollow(u: Npc | Foe) {
  if (followed() === u) return letGo();
  comeNear(FOLLOW_VIEW);
  sight.follow = u;
  sight.room = null;
}
/** 따라가던 이를 놓는다. 방 안이었으면 그 방을 계속 본다 */
function letGo() {
  const at = sight.follow;
  if (!at) return;
  sight.follow = null;
  const { bid, rect } = roomSight(at.x, at.y);
  if (rect || bid >= 0) sight.room = [at.x, at.y];
  else stepBack();
}
/** 방 하나를 들여다본다. cell은 그 방의 아무 칸 */
export function openRoom(cell: Pos) {
  const { rect } = roomSight(...cell);
  comeNear(rect ? { w: rect.w + 2, h: rect.h + 4 } : FOLLOW_VIEW); // 새 그림 방은 벽이 두 줄 더 높다
  sight.follow = null;
  sight.room = cell;
  Object.assign(eye, rect ? { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 } : { x: cell[0] + 0.5, y: cell[1] + 0.5 });
}
/** 사람이면 따라가고, 칸이면 그 자리를 가까이 비춘다. 방 안의 칸이면 그 방을 연다 */
export function lookAt(at: Npc | Foe | Pos) {
  if (!Array.isArray(at)) {
    if (followed() !== at) toggleFollow(at);
    return;
  }
  const { bid, rect } = roomSight(...at);
  if (rect || bid >= 0) return openRoom(at);
  leaveClose();
  comeNear(FOLLOW_VIEW);
  Object.assign(eye, { x: at[0] + 0.5, y: at[1] + 0.5 });
}
/** 바깥으로 물러난다. 방 안을 보고 있었으면 그 집 문 앞을 비춘다 */
export function leaveClose() {
  const cell = watchCell();
  if (!cell) return;
  const [x, y] = outdoorSpot(...cell);
  sight.follow = sight.room = null;
  Object.assign(eye, { x: x + 0.5, y: y + 0.5 });
  area = OUTSIDE;
  stepBack();
}

/** 보고 있는 집의 층들: 이름과 그 방의 한 칸. 층이 하나면 비어 있다 */
export function watchFloors(): { label: string; cell: Pos; on: boolean }[] {
  const cell = watchCell();
  const { bid, rect } = cell ? roomSight(...cell) : { bid: -1, rect: undefined };
  const b: Building | undefined = B[bid];
  if (!rect || !b?.warp || !(b.upper || b.cellar)) return [];
  return ([['2층', b.upper], ['1층', b.warp], ['지하', b.cellar]] as const)
    .flatMap(([label, r]) => (r ? [{ label, cell: r.exit, on: r === rect }] : []));
}
/** 보고 있는 곳의 이름: 따라가는 이, 없으면 집 이름 */
export function watchTitle(): string {
  const cell = watchCell();
  if (!cell) return '';
  const lead = followed();
  if (lead) return lead.name;
  const { bid, rect } = roomSight(...cell);
  return shownPlace(B[bid]?.name ?? '') || (CABINS.find((c) => c === rect)?.name ?? '');
}

/** 바깥 칸 (x, y)에 보이는 건물의 1층 한 칸. 건물이 없으면 null */
export function houseCellAt(x: number, y: number): Pos | null {
  if (x < 0 || y < 0 || x >= W || y >= OUTDOOR_H) return null;
  const barn = G.barns.find((s) => s.bid !== undefined && x >= s.x && x < s.x + s.w && y >= s.y - 5 && y < s.y + s.h); // 지붕이 터 위로 솟는다
  const b = B[bidA[I(x, y)]] ?? B[structBid[I(x, y)]] ?? (barn && B[barn.bid!]);
  if (b) return b.warp?.exit ?? b.floors[0] ?? null;
  return CABINS.find((c) => Math.abs(c.door[0] - x) <= (c === LIBRARY ? 4 : 2) && y <= c.door[1] && y >= c.door[1] - (c === LIBRARY ? 10 : 3))?.exit ?? null;
}
/** 지금 화면에 보이는 이인가: 바깥을 보면 바깥과 문간에 선 사람, 방을 보면 그 방 사람만 */
export function inWatchView(u: { x: number; y: number }): boolean {
  const cell = watchCell(), here = cell ? roomSight(...cell) : { bid: -1, rect: undefined }, there = roomSight(u.x, u.y);
  return there.bid === here.bid && there.rect === here.rect;
}

/** 화면 점(dx, dy)만큼 카메라를 옮긴다 */
export function panEye(dx: number, dy: number) {
  if (!dx && !dy) return;
  letGo(); // 손으로 옮기면 따라가기는 풀린다
  eye.x += dx / cam.cell;
  eye.y += dy / cam.cell;
  holdEye();
}

/** 한 단계 가까이(+1)·멀리(-1). 화면 점 (ax, ay) 밑의 땅이 그 자리에 머문다. 더 갈 수 없으면 그대로다 */
export function zoomEye(step: number, ax = BASE_W / 2, ay = BASE_H / 2) {
  const [left, top] = holdEye();
  const gx = left + ax / cam.cell, gy = top + ay / cam.cell;
  setWatchDots(watchDots.now + step);
  eye.x = gx + (BASE_W / 2 - ax) / cam.cell;
  eye.y = gy + (BASE_H / 2 - ay) / cam.cell;
  holdEye();
}
export const canZoomEye = (step: number) => watchDots.now + step >= watchDots.min && watchDots.now + step <= watchDots.max;

/** 지도에 표시할 '지금 보는 곳': 관전이면 카메라 한가운데(방 안을 보면 그 집 문), 아니면 주인공이 선 바깥 칸 */
export const viewSpot = (): [number, number] => {
  if (!watching()) return outdoorSpot(P.x, P.y);
  const cell = watchCell();
  return cell ? outdoorSpot(...cell) : [Math.floor(eye.x), Math.floor(eye.y)];
};
