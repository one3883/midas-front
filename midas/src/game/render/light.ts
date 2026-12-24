// 빛과 어둠.
// 밤에는 화면 전체를 어둡게 덮고, 불 켜진 집·플레이어 주변·변환 빛만 밝게 남긴다.
// 칸마다 빛의 세기(la), 종류(lk: 1 불빛, 2 기둥의 초록빛, 3 재질 빛, 4 빛깔 없이 어둠만 걷힘), 색(lc)을 기록한다.

import { G, glowers } from '../core/state';
import type { Foe, Npc, RGB } from '../core/types';
import { B, H, I, W, bidA, cabinAt, crematorium, depot, indoor, pillarH, sideRooms } from '../map/map';
import { D4 } from '../map/path';
import { P } from '../player/player';
import { stage } from './stage';

const la = new Float32Array(W * H);
const lk = new Uint8Array(W * H);
const lc: (RGB | undefined)[] = new Array(W * H);

/** 지금 밝기와 더위 (render()가 매번 정한다) */
export const light = {
  DL: 1, // 낮의 밝기 0~1
  HEAT: 0, // 폭염 정도 0~1 (화면이 하얗게 바랜다)
};

/** (x, y)에 빛을 더한다. 더 센 빛만 남는다 */
function addL(x: number, y: number, a: number, k: number, c?: RGB) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = I(x, y);
  if (a > la[i]) {
    la[i] = a;
    lk[i] = k;
    lc[i] = c;
  }
}

/** 동그랗게 퍼지는 빛 */
function addCircle(cx: number, cy: number, r: number, fall: number, k: number, c?: RGB) {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= r) addL(cx + dx, cy + dy, Math.max(0, 1 - d / fall), k, c);
    }
  }
}

/** 이번 화면의 빛 지도를 계산한다 */
export function computeLight() {
  la.fill(0);
  const night = 1 - light.DL;
  // 밤에 사람이 있는 건물은 불이 켜진다
  if (night > 0.05) {
    const occ = new Set([depot.id, pillarH.id]);
    for (const n of G.npcs) {
      const b = bidA[I(n.x, n.y)];
      if (b >= 0) occ.add(b);
    }
    const pb = bidA[I(P.x, P.y)];
    if (pb >= 0) occ.add(pb);
    for (const id of occ) {
      const b = B[id];
      if (b.warp) {
        for (const r of [b.warp, ...sideRooms(b)]) {
          for (let y = r.y; y < r.y + r.h; y++) {
            for (let x = r.x; x < r.x + r.w; x++) addL(x, y, 0.95, 1);
          }
        }
      } else {
        for (const [x, y] of b.floors) addL(x, y, 0.95, 1);
      }
      const [dx, dy] = b.door;
      addL(dx, dy, 0.85, 1);
      for (const [ox, oy] of D4) addL(dx + ox, dy + oy, 0.45, 1);
    }
  }
  // 바이킹 집은 주인공이 들어가 있을 때만 불이 켜진다
  const cabin = night > 0.05 ? cabinAt(P.x, P.y) : undefined;
  if (cabin) for (let y = cabin.y; y < cabin.y + cabin.h; y++) for (let x = cabin.x; x < cabin.x + cabin.w; x++) addL(x, y, 0.95, 1);
  // 밤에 밖에 있는 플레이어 둘레는 어둠만 조금 걷힌다 (종류 4: 빛깔 없음).
  // 주황빛으로 칠하면 변환 빛과 헷갈리므로 색은 넣지 않는다
  if (night > 0.05 && !indoor(P.x, P.y)) {
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy);
        if (d <= 3.2) addL(P.x + dx, P.y + dy, 0.7 * (1 - d / 3.6), 4);
      }
  }
  // 기둥이 흙을 낼 때의 초록빛
  if (G.pillar.glow && G.npcs.includes(G.pillar)) addCircle(G.pillar.x, G.pillar.y, 6, 6.5, 2);
  // 서쪽 외곽 소각로가 불타는 빛
  if ((G.crematorUntil ?? -1) > G.mins) addCircle(crematorium[0], crematorium[1], 4, 4.5, 1);
  // 심판받는 아이의 빛
  if (G.glowKid) addCircle(G.glowKid.x, G.glowKid.y, 5, 5.5, 3, G.glowKid.res!.c);
  // 변환 중인 사람들의 빛
  const now = performance.now();
  for (const g of glowers) {
    if (g.n !== P && !G.npcs.includes(g.n as Npc) && !G.foes.includes(g.n as Foe)) continue;
    if (g.flash && now > g.flash) continue; // 숙련자의 반짝임은 잠깐만
    addCircle(g.n.x, g.n.y, 5, 5.5, 3, g.c);
  }
}

/** 전경 타일·큰 건물 스프라이트에 밤 어둠·불빛 색조를 계산한다 (낮에는 0xffffff) */
export function overheadTintOf(i: number): number {
  const night = 1 - light.DL;
  if (night <= 0.05 && light.HEAT <= 0.02) return 0xffffff;
  const a = la[i];
  const dark = night * 0.66 * (1 - (lk[i] === 1 || lk[i] === 4 ? a : a * 0.6));
  const mul = Math.max(0.28, 1 - dark);
  let r = Math.round(255 * mul * (dark > 0.08 ? 0.92 : 1));
  let g = Math.round(255 * mul * (dark > 0.08 ? 0.94 : 1));
  const b = Math.round(255 * mul);
  if (a > 0.05 && lk[i] === 1 && night > 0.05) {
    const warm = Math.min(0.45, a * night * 0.5);
    r = Math.min(255, Math.round(r + 120 * warm));
    g = Math.min(255, Math.round(g + 55 * warm));
  }
  return (r << 16) | (g << 8) | b;
}

/** 칸 하나 위에 어둠·더위·빛을 덮는다. actorPass = 사람·적 그림 위 (어둠을 덜 덮는다) */
export function overlay(i: number, sx: number, sy: number, S: number, outdoor: boolean, actorPass: boolean) {
  const night = 1 - light.DL;
  const a = la[i];
  let dark = night * 0.66 * (1 - (lk[i] === 1 || lk[i] === 4 ? a : a * 0.6));
  if (actorPass) dark *= 0.3;
  if (dark > 0.01) stage.shade(0x080c22, dark, sx, sy, S);
  if (!actorPass && outdoor && light.HEAT > 0) stage.shade(0xffecc4, light.HEAT * 0.24, sx, sy, S);
  if (a <= 0.05) return;
  if (lk[i] === 1 && night > 0.05) stage.shade(0xff8232, a * 0.22 * night, sx, sy, S, true);
  else if (lk[i] === 2) stage.shade(0x6eff6e, a * 0.42, sx, sy, S, true);
  else if (lk[i] === 3 && lc[i]) {
    const [r, g, b] = lc[i]!;
    stage.shade((r << 16) | (g << 8) | b, a * 0.5, sx, sy, S, true);
  }
}
