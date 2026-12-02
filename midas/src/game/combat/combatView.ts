// 전투 화면.
//   - 지도 위 표시: 이동할 수 있는 칸(파랑), 노릴 수 있는 상대(빨간 모서리), 지금 차례(흰 모서리)
//   - 체력바·전투 순서·행동 버튼은 ui/hud.ts
//   - 탐험 중 표시: 적대·경계 유닛이 바라보는 방향(삼각 점), 고른 유닛의 시야(노란 칸)

import { G } from '../core/state';
import { H, W } from '../map/map';
import { P } from '../player/player';
import { cam, ctx } from '../render/screen';
import { corners } from '../ui/assets';
import { text } from '../ui/text';
import { allUnits, attitudeOf, canSee, isFoeUnit, sightOf } from '../units/awareness';
import { attacksOf } from './attacks';
import { CB, isPlayerTurn } from './combat';
import { chargeDue, targetsFor } from './combatInput';
import { reachable } from './grid';


/** 화면 칸 좌표 */
const sx = (x: number) => (x - cam.camX) * cam.cell;
const sy = (y: number) => (y - cam.camY) * cam.cell;
const vis = (x: number, y: number) => x >= cam.camX && y >= cam.camY && x <= cam.camX + cam.cols && y <= cam.camY + cam.rows;

/** 탐험 중에도 보이는 것: 바라보는 방향, 고른 유닛의 시야 */
export function drawAwareness() {
  const S = cam.cell;
  // 고른 유닛의 시야
  const sel = G.sel;
  if (sel && !CB) {
    const r = sightOf(sel);
    ctx.fillStyle = 'rgba(255,220,90,.14)';
    for (let y = sel.y - r; y <= sel.y + r; y++) {
      for (let x = sel.x - r; x <= sel.x + r; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H || !vis(x, y)) continue;
        if (canSee(sel, { x, y })) ctx.fillRect(sx(x), sy(y), S, S);
      }
    }
  }
  // 적대(빨강)·경계(노랑) 유닛이 바라보는 쪽에 점
  for (const u of allUnits()) {
    if (!vis(u.x, u.y)) continue;
    if (isFoeUnit(u) && u.hidden) continue;
    const a = attitudeOf(u);
    if (a !== '적대' && a !== '경계') continue;
    const [fx, fy] = u.facing ?? [0, 1];
    const s = Math.max(3, Math.round(S / 6));
    const cx = sx(u.x) + S / 2 + fx * S * 0.4 - s / 2;
    const cy = sy(u.y) + S / 2 + fy * S * 0.4 - s / 2;
    ctx.fillStyle = a === '적대' ? '#ff4030' : '#ffd040';
    ctx.fillRect(cx, cy, s, s);
  }
}

/** 전투 중 지도 위 표시: 걸을 수 있는 칸(파랑), 노릴 수 있는 상대(빨간 모서리), 지금 차례(흰 모서리), 상태 글자 */
export function drawCombatOverlay() {
  if (!CB) return;
  const S = cam.cell;
  const myTurn = isPlayerTurn();
  // 대본 전투의 탈출 칸 (초록)
  const g = CB.script?.goal;
  if (g?.kind === 'reach' && vis(g.x, g.y)) {
    ctx.fillStyle = 'rgba(90,230,120,.40)';
    ctx.fillRect(sx(g.x), sy(g.y), S, S);
    text('출구', sx(g.x) + 1, sy(g.y) + 2, 7, '#ffffff', '#000000');
  }
  if (myTurn && CB.movesLeft > 0 && (!CB.pending || chargeDue())) {
    ctx.fillStyle = 'rgba(80,150,255,.30)';
    for (const [ti, info] of reachable(P, CB.movesLeft)) {
      if (info.cost === 0) continue;
      const x = ti % W;
      const y = (ti / W) | 0;
      if (vis(x, y)) ctx.fillRect(sx(x), sy(y), S, S);
    }
  }
  if (myTurn) {
    const list = CB.pending ? targetsFor(CB.pending) : attacksOf(CB.pc).filter((a) => !a.sleep).flatMap((a) => targetsFor(a));
    for (const t of new Set(list)) if (vis(t.ref.x, t.ref.y)) corners('Red', sx(t.ref.x), sy(t.ref.y), S, S);
  }
  for (const f of CB.fighters) {
    if (f.dead || f.fled || !vis(f.ref.x, f.ref.y)) continue;
    const mark = f.door ? '†' : f.status.sleep ? 'z' : f.status.stun ? '*' : f.surprised && CB.round === 1 ? '!' : '';
    if (mark) text(mark, sx(f.ref.x) + 1, sy(f.ref.y) + 2, 7, '#ffffff', '#000000');
    // 변환을 모으는 중: 낮에도 잘 보이게 칸을 그 빛깔로 칠하고 "!!" (다음 차례에 온다)
    if (f.charge) {
      ctx.fillStyle = 'rgba(255,230,120,.28)';
      ctx.fillRect(sx(f.ref.x), sy(f.ref.y), S, S);
      text('!!', sx(f.ref.x) + S - 9, sy(f.ref.y) + 2, 7, '#ffe070', '#000000');
    }
  }
  const t = CB.turn;
  if (t && vis(t.ref.x, t.ref.y)) corners('White', sx(t.ref.x), sy(t.ref.y), S, S);
}
