// 전투 화면.
//   - 지도 위 표시: 이동할 수 있는 칸(파랑), 노릴 수 있는 상대(빨간 모서리), 지금 차례(흰 모서리)
//   - 체력바·전투 순서·행동 버튼은 ui/hud.ts
//   - 탐험 중 표시: 적대·경계 유닛이 바라보는 방향(삼각 점), 고른 유닛의 시야(노란 칸)

import { G } from '../core/state';
import { H, W } from '../map/map';
import { P } from '../player/player';
import { cam, ctx } from '../render/screen';
import { mapCorners } from '../ui/assets';
import { text } from '../ui/text';
import { allUnits, attitudeOf, canSee, isFoeUnit, sightOf } from '../units/awareness';
import { attacksOf } from './attacks';
import { CB, fighterAt, isPlayerTurn } from './combat';
import { aimKind, aimValid, chargeDue, currentAim, rangeCells, strikeCells, targetsFor } from './combatInput';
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
  if (sel && !CB && !P.gone) { // 주인공이 숨을 곳을 재는 표시라 관전에는 없다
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
  const at = myTurn ? currentAim() : null;
  if (myTurn && CB.pending && at) {
    // 고른 공격: 쓸 수 있는 범위(옅은 주황) → 겨냥한 곳에 쓰면 맞는 칸(빨강) → 그 안의 적(빨간 모서리)
    const a = CB.pending;
    ctx.fillStyle = 'rgba(255,170,60,.20)';
    for (const c of rangeCells(a)) if (vis(c.x, c.y)) ctx.fillRect(sx(c.x), sy(c.y), S, S);
    const ok = aimValid(a, at);
    ctx.fillStyle = ok ? 'rgba(255,60,40,.42)' : 'rgba(150,150,150,.35)';
    const hitCells = strikeCells(a, at);
    for (const c of hitCells) if (vis(c.x, c.y)) ctx.fillRect(sx(c.x), sy(c.y), S, S);
    for (const c of hitCells) {
      const f = fighterAt(c.x, c.y);
      if (f && f.side === 'e' && vis(c.x, c.y)) mapCorners('Red', sx(c.x), sy(c.y), S, S);
    }
    // 고를 수 있는 다른 대상은 흰 점으로 알려 준다 (누르면 겨냥이 옮겨 간다)
    if (aimKind(a) === 'target')
      for (const t of targetsFor(a)) {
        if ((t.ref.x === at.x && t.ref.y === at.y) || !vis(t.ref.x, t.ref.y)) continue;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx(t.ref.x) + S / 2 - 1, sy(t.ref.y) - 2, 2, 2);
      }
  } else if (myTurn) {
    const list = attacksOf(CB.pc).filter((a) => !a.sleep).flatMap((a) => targetsFor(a));
    for (const t of new Set(list)) if (vis(t.ref.x, t.ref.y)) mapCorners('Red', sx(t.ref.x), sy(t.ref.y), S, S);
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
  if (t && vis(t.ref.x, t.ref.y)) mapCorners('White', sx(t.ref.x), sy(t.ref.y), S, S);
}
