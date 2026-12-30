// 빛과 어둠.
// 밤에는 화면 전체를 어둡게 덮고, 불 켜진 집·플레이어 주변·변환 빛만 밝게 남긴다.
// 칸마다 빛을 세 가지로 나눠 적는다: 어둠이 걷히는 정도(lift), 주황 불빛(warm), 재질·마법사의 빛(glow + 색).
// 그릴 때는 칸 값을 그대로 네모로 칠하지 않고 칸과 칸 사이를 부드럽게 잇는다:
// 바닥은 한 칸이 한 픽셀인 작은 그림을 늘려 덮고(drawLightMap), 지붕·나무는 네 귀퉁이 색을 따로 준다(cornerTint).

import { G, glowers } from '../core/state';
import type { Foe, Npc, RGB } from '../core/types';
import { caveRoomAt } from '../map/caves';
import { eternalAt } from '../map/eternal';
import { B, H, I, MANOR_DUNGEON, W, bidA, cabinAt, depot, indoor, pillarH, sideRooms } from '../map/map';
import { P } from '../player/player';
import { watching } from '../ui/watchMode';
import { manaRooms, type ManaRoom } from './mana';
import { flicker, lampsOf, litRooms, ROOM_DIM, windowless } from './roomLamps';
import { stage } from './stage';
import { windowCells } from './windows';

const lift = new Float32Array(W * H);
const warm = new Float32Array(W * H);
const glow = new Float32Array(W * H);
const glowColor: (RGB | undefined)[] = new Array(W * H);

type Rect = { x: number; y: number; w: number; h: number };

/** 지금 밝기 (render()가 매번 정한다) */
export const light = {
  DL: 1, // 낮의 밝기 0~1
  room: undefined as Rect | undefined, // 주인공이 든 방. 방 가장자리가 옆 칸의 어둠과 섞이지 않게 한다
};

/** 지금 불이 켜진 건물 번호. 창문에도 불이 켜진다 (stage.ts drawOverhead) */
export const litBids = new Set<number>();
/** 창문 불빛의 세기 0~1. 해가 기울면 일찍 또렷해진다 */
export const windowGlow = () => Math.min(1, (1 - light.DL) * 1.6);

const NIGHT_FROM = 0.05;
const SAGE_GREEN: RGB = [110, 255, 110];

/** 밤 불빛: 어둠을 걷고 주황빛을 얹는다. 더 센 빛만 남는다 */
function addWarm(x: number, y: number, a: number) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = I(x, y);
  if (a > lift[i]) lift[i] = a;
  if (a > warm[i]) warm[i] = a;
}

/** (cx, cy)에서 r칸까지 동그랗게 퍼진다. 가운데가 가장 밝고 끝에서 부드럽게 사라진다. 가운데는 칸 사이여도 된다 */
function circle(cx: number, cy: number, r: number, peak: number, put: (x: number, y: number, a: number) => void) {
  for (let y = Math.ceil(cy - r); y <= cy + r; y++) {
    for (let x = Math.ceil(cx - r); x <= cx + r; x++) {
      const t = 1 - Math.hypot(x - cx, y - cy) / r;
      if (t > 0) put(x, y, peak * t * t * (3 - 2 * t));
    }
  }
}

let roomByCell: Map<number, ManaRoom> | undefined;
const roomAt = (r: Rect) => (roomByCell ??= new Map(manaRooms().map((m) => [I(m.x, m.y), m]))).get(I(r.x, r.y));
/** 불 켜진 방 하나. 새 그림 방은 등불 둘레만 밝히고, 등불이 없는 방(바이킹 집)은 고르게 밝힌다 */
function lightRoom(r: Rect, now: number) {
  const room = roomAt(r), seen = !light.room || (light.room.x === r.x && light.room.y === r.y);
  if (room) litRooms.add(room);
  // 일렁이는 빛은 지금 화면에 든 방만 셈한다. 다른 방은 보이지 않는다
  if (room && seen && lampsOf(room).length) return lightByLamps(room, r, now);
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) addWarm(x, y, 0.95);
}
/** 등불로 밝히는 방: 구석은 조금 어둑하게 두고 난로와 촛불 둘레를 밝힌다. 방 밖 칸은 건드리지 않는다 */
function lightByLamps(room: ManaRoom, r: Rect, now: number) {
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      const i = I(x, y);
      lift[i] = Math.max(lift[i], ROOM_DIM.lift);
      warm[i] = Math.max(warm[i], ROOM_DIM.warm);
    }
  }
  for (const l of lampsOf(room)) {
    circle(r.x + l.x, r.y + l.y, l.r, l.peak * flicker(l, now), (x, y, a) => {
      if (x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h) addWarm(x, y, a);
    });
  }
}

function addGlow(cx: number, cy: number, r: number, peak: number, c: RGB) {
  circle(cx, cy, r, peak, (x, y, a) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = I(x, y);
    if (a <= glow[i]) return;
    glow[i] = a;
    glowColor[i] = c;
  });
}

/** 이번 화면의 빛 지도를 계산한다. at = 화면에 그려지는 주인공 자리 (걷는 동안 빛이 칸마다 튀지 않게) */
export function computeLight(at: { x: number; y: number } = P, now = performance.now()) {
  lift.fill(0);
  warm.fill(0);
  glow.fill(0);
  litBids.clear();
  litRooms.clear();
  corners.clear();
  const night = 1 - light.DL;
  // 밤에 사람이 있는 건물은 불이 켜진다
  if (night > NIGHT_FROM) {
    litBids.add(depot.id);
    litBids.add(pillarH.id);
    for (const n of G.npcs) {
      const b = bidA[I(n.x, n.y)];
      if (b >= 0) litBids.add(b);
    }
    const watch = watching(); // 관전 모드에는 주인공이 없다
    const pb = watch ? -1 : bidA[I(P.x, P.y)];
    if (pb >= 0) litBids.add(pb);
    for (const id of litBids) {
      const b = B[id];
      if (b.warp) {
        for (const r of [b.warp, ...sideRooms(b)]) lightRoom(r, now);
      } else {
        for (const [x, y] of b.floors) addWarm(x, y, 0.95);
      }
      // 문 앞은 넓게, 창문 둘레는 좁게 새어 나온다
      circle(b.door[0], b.door[1] + 0.5, 4.5, 0.85, addWarm);
      for (const [x, y] of windowCells.get(id) ?? []) circle(x, y + 0.5, 3, 0.55, addWarm);
    }
    // 건물 번호가 없는 방(바이킹 집·도서관·회관 던전)은 주인공이 들어가 있을 때만 불이 켜진다
    const d = MANOR_DUNGEON, deep = d && P.x >= d.x && P.x < d.x + d.w && P.y >= d.y && P.y < d.y + d.h ? d : undefined;
    const cabin = watch ? undefined : cabinAt(P.x, P.y) ?? deep;
    if (cabin) lightRoom(cabin, now);
    // 창이 없는 방은 등불을 늘 켜 두므로, 들여다보는 방이면 사람이 없어도 밝힌다
    const here = light.room && roomAt(light.room);
    if (here && !litRooms.has(here) && windowless(here)) lightRoom(here, now);
    // 산속 굴과 이터널 던전은 밤에도 낮과 똑같이 어스름하다
    const cave = watch ? undefined : caveRoomAt(P.x, P.y) ?? eternalAt(P.x, P.y);
    if (cave) for (let y = cave.y; y < cave.y + cave.h; y++) for (let x = cave.x; x < cave.x + cave.w; x++) lift[I(x, y)] = 1;
    // 밤에 밖에 있는 플레이어 둘레는 어둠만 조금 걷힌다.
    // 주황빛으로 칠하면 변환 빛과 헷갈리므로 색은 넣지 않는다
    if (!watch && !indoor(P.x, P.y)) {
      circle(at.x, at.y, 5, 0.7, (x, y, a) => {
        if (x >= 0 && y >= 0 && x < W && y < H) lift[I(x, y)] = Math.max(lift[I(x, y)], a);
      });
    }
  }
  // 기둥이 흙을 낼 때의 초록빛
  if (G.pillar.glow && G.npcs.includes(G.pillar)) addGlow(G.pillar.x, G.pillar.y, 7, 0.84, SAGE_GREEN);
  // 심판받는 아이의 빛
  if (G.glowKid) addGlow(G.glowKid.x, G.glowKid.y, 6, 1, G.glowKid.res!.c);
  // 변환 중인 사람들의 빛
  for (const g of glowers) {
    if (g.n !== P && !G.npcs.includes(g.n as Npc) && !G.foes.includes(g.n as Foe)) continue;
    if (g.flash && now > g.flash) continue; // 숙련자의 반짝임은 잠깐만
    addGlow(g.n.x, g.n.y, 6, 1, g.c);
  }
}

/** 칸에 덮을 어둠의 진하기 0~0.66 */
const darkOf = (i: number) => (1 - light.DL) * 0.66 * (1 - Math.max(lift[i], glow[i] * 0.6));

/** 지도 밖이나 방 밖은 가장 가까운 안쪽 칸을 본다 */
function cellIn(x: number, y: number) {
  const r = light.room ?? { x: 0, y: 0, w: W, h: H };
  return I(Math.max(r.x, Math.min(r.x + r.w - 1, x)), Math.max(r.y, Math.min(r.y + r.h - 1, y)));
}

/** 전경 타일·큰 건물 스프라이트에 밤 어둠·불빛 색조를 계산한다 (낮에는 0xffffff) */
export function overheadTintOf(i: number): number {
  const night = 1 - light.DL;
  if (night <= NIGHT_FROM) return 0xffffff;
  const dark = darkOf(i);
  const mul = Math.max(0.28, 1 - dark);
  // 어두울수록 붉은 기를 조금 뺀다. 문턱을 두면 그 자리에 금이 보이므로 서서히 뺀다
  const cool = Math.min(1, dark / 0.2);
  const w = Math.min(0.45, warm[i] * night * 0.5);
  const r = Math.min(255, Math.round(255 * mul * (1 - 0.08 * cool) + 120 * w));
  const g = Math.min(255, Math.round(255 * mul * (1 - 0.06 * cool) + 55 * w));
  const b = Math.round(255 * mul);
  return (r << 16) | (g << 8) | b;
}

const corners = new Map<number, number>();
/** 칸 귀퉁이 (x, y)의 색조: 맞닿은 네 칸의 가운데 값. 이웃한 전경 타일끼리 색이 이어진다 */
export function cornerTint(x: number, y: number): number {
  if (1 - light.DL <= NIGHT_FROM) return 0xffffff;
  const key = y * (W + 1) + x;
  let c = corners.get(key);
  if (c === undefined) {
    let r = 0, g = 0, b = 0;
    for (const i of [cellIn(x - 1, y - 1), cellIn(x, y - 1), cellIn(x - 1, y), cellIn(x, y)]) {
      const t = overheadTintOf(i);
      r += t >> 16;
      g += (t >> 8) & 255;
      b += t & 255;
    }
    corners.set(key, c = ((r >> 2) << 16) | ((g >> 2) << 8) | (b >> 2));
  }
  return c;
}

/** 사람·짐승 그림의 색조. 밤에도 잘 보이게 바닥보다 덜 어둡다 */
export function actorTint(i: number): number {
  const d = darkOf(i) * 0.3;
  const mix = (c: number) => Math.round(255 * (1 - d) + c * d);
  return (mix(8) << 16) | (mix(12) << 8) | mix(34);
}

/** 변환 빛을 받은 사람 몸에 둥근 빛을 얹는다 */
export function actorGlow(i: number, X: number, Y: number, S: number) {
  const c = glowColor[i];
  if (glow[i] > 0.05 && c) stage.glow((c[0] << 16) | (c[1] << 8) | c[2], glow[i] * 0.5, X + S / 2, Y + S / 2, S * 1.8);
}

/** 바닥 위에 어둠과 빛을 덮는다. 한 칸이 한 픽셀인 그림을 부드럽게 늘린다 */
export function drawLightMap(camX: number, camY: number, cols: number, rows: number, S: number) {
  const w = cols + 5, h = rows + 5;
  const night = 1 - light.DL;
  const dark = new Uint8ClampedArray(w * h * 4);
  const add = new Uint8ClampedArray(w * h * 4);
  let anyDark = false, anyAdd = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = cellIn(camX - 2 + x, camY - 2 + y);
      const p = (y * w + x) * 4;
      const d = darkOf(i);
      dark[p] = 8;
      dark[p + 1] = 12;
      dark[p + 2] = 34;
      dark[p + 3] = Math.round(d * 255);
      if (d > 0.01) anyDark = true;
      const wa = night > NIGHT_FROM ? warm[i] * 0.22 * night : 0;
      const c = glowColor[i];
      const ga = c ? glow[i] * 0.5 : 0;
      add[p] = 255 * wa + (c ? c[0] * ga : 0);
      add[p + 1] = 130 * wa + (c ? c[1] * ga : 0);
      add[p + 2] = 50 * wa + (c ? c[2] * ga : 0);
      add[p + 3] = 255;
      if (wa > 0.01 || ga > 0.01) anyAdd = true;
    }
  }
  if (anyDark) stage.lightLayer('dark', dark, w, h, -2 * S, -2 * S, S);
  if (anyAdd) stage.lightLayer('add', add, w, h, -2 * S, -2 * S, S);
}
