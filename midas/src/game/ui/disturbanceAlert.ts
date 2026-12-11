// 소란 알림 (village/disturbance.ts가 기록한 일을 화면에 띄운다).
//   - 화면 안: 그 자리에 퍼지는 파문
//   - 화면 밖: 그쪽 방향 화면 테두리에 깜빡이는 파문과 화살표. 누르면 3초 동안 그 자리를 비췄다가 주인공에게 돌아온다
// 너무 먼 곳(60칸 밖)의 싸움·도둑질은 들리지 않으므로 띄우지 않는다. 장인 폭주는 마을이 떠들썩하므로 거리와 상관없이 띄운다.

import { G } from '../core/state';
import { P } from '../player/player';
import { BASE_H, BASE_W, cam, ctx } from '../render/screen';
import { HEAR } from '../village/awareness';
import { activeDisturbances, type DisturbKind } from '../village/disturbance';
import { addHit } from './hits';
import { log } from './log';
import { text } from './text';

const SPECTATE_MS = 3000;
const COLOR: Record<DisturbKind, [number, number, number]> = {
  brawl: [255, 90, 74],
  theft: [255, 210, 74],
  artisan: [192, 122, 255],
};

/** 관전 카메라: until(performance.now)까지 (x, y)를 비춘다 */
const spectate = { x: 0, y: 0, until: 0 };

/** 지금 카메라가 비춰야 할 소란 자리. 관전 중이 아니면 null */
export function spectateFocus(now = performance.now()): { x: number; y: number } | null {
  return now < spectate.until ? { x: spectate.x, y: spectate.y } : null;
}

function startSpectate(x: number, y: number, what: string) {
  spectate.x = x;
  spectate.y = y;
  spectate.until = performance.now() + SPECTATE_MS;
  log(`[소란] ${what}.`);
}

const rgba = ([r, g, b]: [number, number, number], a: number) => `rgba(${r},${g},${b},${a.toFixed(2)})`;

/** 퍼지는 파문 하나 (화면 좌표) */
function ripple(X: number, Y: number, c: [number, number, number], now: number, seed: number) {
  for (let k = 0; k < 2; k++) {
    const p = ((now / 900 + seed * 0.37 + k * 0.5) % 1 + 1) % 1;
    ctx.strokeStyle = rgba(c, 0.85 * (1 - p));
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(X, Y, 3 + p * 9, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** HUD 바로 아래에 그린다 (render.ts가 지도 그리기를 끝낸 뒤 부른다) */
export function drawDisturbanceAlerts() {
  if (G.dead || P.gone) return;
  const now = performance.now();
  const S = cam.cell;
  const M = 10; // 테두리 여백
  for (const d of activeDisturbances()) {
    if (d.kind !== 'artisan' && Math.hypot(d.x - P.x, d.y - P.y) > HEAR) continue;
    const c = COLOR[d.kind];
    const X = (d.x - cam.camX) * S - cam.ox + S / 2;
    const Y = (d.y - cam.camY) * S - cam.oy + S / 2;
    if (X >= 0 && Y >= 0 && X < BASE_W && Y < BASE_H) {
      ripple(X, Y, c, now, d.id);
      continue;
    }
    // 화면 밖: 화면 가운데에서 그 자리로 가는 선이 테두리와 만나는 곳
    const cx = BASE_W / 2, cy = BASE_H / 2, vx = X - cx, vy = Y - cy;
    const t = Math.min((cx - M) / Math.abs(vx || 1e-6), (cy - M) / Math.abs(vy || 1e-6));
    const ex = Math.round(cx + vx * t), ey = Math.round(cy + vy * t);
    ripple(ex, ey, c, now, d.id);
    // 그쪽을 가리키는 작은 화살촉
    const a = Math.atan2(vy, vx);
    ctx.fillStyle = rgba(c, 0.95);
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(a) * 7, ey + Math.sin(a) * 7);
    ctx.lineTo(ex + Math.cos(a + 2.5) * 4, ey + Math.sin(a + 2.5) * 4);
    ctx.lineTo(ex + Math.cos(a - 2.5) * 4, ey + Math.sin(a - 2.5) * 4);
    ctx.closePath();
    ctx.fill();
    text('!', ex - 1, ey - 4, 9, rgba(c, 1), '#000');
    addHit(`disturb${d.id}`, ex - 8, ey - 8, 16, 16, () => startSpectate(d.x, d.y, d.text));
  }
}
