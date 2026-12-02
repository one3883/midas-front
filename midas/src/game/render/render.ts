// 화면 그리기 (320×180). main.ts의 반복이 매 프레임 부른다. 다른 곳에서 불러도 된다.
// 순서: 땅·흔적 → 세운 것(작물·나무·가구) → 어둠·빛 → 물건 → 사람·적·플레이어(위에 선 것부터) → 아이콘
//       → 선택 테두리 → 지도 위 정보(HUD) → 창(메뉴 등) → 대화창 → 엔딩
// 그림은 Minifantasy 에셋 (render/ground.ts, render/sprites.ts). 한 칸 = 8픽셀 × cam.zoom

import { G } from '../core/state';
import { daylight, hourOf, isWet } from '../core/time';
import type { Npc } from '../core/types';
import { H, I, W, tile } from '../map/map';
import { F_BED, F_BIGBED, furn } from '../map/furniture';
import { DOOR, FLOOR, RIVER, WALL } from '../map/tiles';
import { decals } from '../map/traces';
import { P, pMonster } from '../player/player';
import { CB } from '../combat/combat';
import { drawAwareness, drawCombatOverlay } from '../combat/combatView';
import { drawDialog } from '../ui/choice';
import { drawEnding } from '../ui/endings';
import { clearHits } from '../ui/hits';
import { drawHud } from '../ui/hud';
import { drawPanels } from '../ui/panels';
import { corners } from '../ui/assets';
import { decalImg, groundImg, propImg } from './ground';
import { computeLight, light, overlay } from './light';
import { hsl, rgb } from './pixels';
import { BASE_H, BASE_W, cam, ctx } from './screen';
import { type Anim, ICONS, drawUnit, foeSprite, furnImg, iconFor, knotImg, personSprite, playerMonsterSprite } from './sprites';

/**
 * 미다스 강 한 칸: 시간(tick)에 따라 무지개빛이 흐른다.
 * 이 세계에만 있는 강이라 에셋 대신 직접 칠한다. z = 확대 (그림 한 픽셀 크기)
 */
function riverCell(x: number, y: number, sx: number, sy: number, S: number, z: number) {
  const c = hsl((x * 23 + y * 17 + G.tick * 9) % 360, 72, 52);
  ctx.fillStyle = rgb(c);
  ctx.fillRect(sx, sy, S, S);
  const o = (G.tick + x * 5 + y * 3) % 10;
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  ctx.fillRect(sx + (o % 6) * z, sy + (((y * 5 + x * 3) % 6) + 1) * z, 2 * z, z);
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.fillRect(sx + ((o + 4) % 7) * z, sy + (((y * 7 + x) % 6) + 1) * z, 2 * z, z);
}

/** 소품을 칸 아래 가운데에 맞춰 세운다 (칸보다 크면 위·양옆으로 넘친다) */
function standProp(img: HTMLCanvasElement, X: number, Y: number, S: number, z: number) {
  ctx.drawImage(img, Math.round(X + (S - img.width * z) / 2), Y + S - img.height * z, img.width * z, img.height * z);
}

// ───────── 걷는지, 어느 쪽을 보는지 ─────────
// 칸 단위로 움직이므로, 위치가 바뀐 지 얼마 안 됐으면 "걷는 중"으로 본다
const motion = new WeakMap<object, { x: number; y: number; at: number; row: number }>();
function poseOf(u: { x: number; y: number; facing?: [number, number] | number[] }): { row: number; moving: boolean } {
  const now = performance.now();
  let m = motion.get(u);
  if (!m) motion.set(u, (m = { x: u.x, y: u.y, at: 0, row: 0 }));
  let [fx, fy] = u.facing ?? [0, 0];
  if (u.x !== m.x || u.y !== m.y) {
    fx = Math.sign(u.x - m.x) || fx;
    fy = Math.sign(u.y - m.y) || fy;
    m.x = u.x;
    m.y = u.y;
    m.at = now;
  }
  // 4방향(대각선) 그림: 좌우가 없으면 예전 좌우를, 위아래가 없으면 아래(앞모습)를 쓴다
  const left = fx < 0 || (fx === 0 && (m.row & 1) === 1);
  const up = fy < 0;
  m.row = (up ? 2 : 0) + (left ? 1 : 0);
  return { row: m.row, moving: now - m.at < 260 };
}
const seedOf = (u: { id?: number | string }) => (typeof u.id === 'number' ? u.id : 7);

export function render() {
  const { cols, rows } = cam;
  const h = hourOf();
  light.DL = daylight(h) * (isWet(G.weather) ? 0.7 : G.weather === '눈' ? 0.9 : 1); // 비 오는 날은 어둑하다
  light.HEAT = 0; // 하루 안의 폭염은 없다 (계절과 날씨: core/time.ts)
  computeLight();

  // 카메라: 지도가 화면보다 작으면 가운데, 크면 플레이어(전투 중엔 지금 차례인 유닛)를 따라간다
  const focus = CB && CB.turn ? CB.turn.ref : P;
  cam.camX = cols >= W ? -Math.floor((cols - W) / 2) : Math.max(0, Math.min(W - cols, focus.x - Math.floor(cols / 2)));
  cam.camY = rows >= H ? -Math.floor((rows - H) / 2) : Math.max(0, Math.min(H - rows, focus.y - Math.floor(rows / 2)));
  const { camX, camY } = cam;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false; // 픽셀 그림이 흐려지지 않게
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, BASE_W, BASE_H);
  clearHits(); // 누를 수 있는 곳은 매 화면 새로 등록한다
  const S = cam.cell;
  const z = cam.zoom;
  // 화면 밖 한 칸까지 그린다 (큰 소품이 화면 가장자리에서 잘리지 않게)
  const each = (fn: (x: number, y: number, i: number, X: number, Y: number) => void) => {
    for (let sy = -1; sy <= rows + 1; sy++) {
      for (let sx = -1; sx <= cols; sx++) {
        const x = camX + sx;
        const y = camY + sy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        fn(x, y, I(x, y), sx * S, sy * S);
      }
    }
  };

  // ── 1) 땅과 바닥에 붙은 흔적 ──
  each((x, y, i, X, Y) => {
    if (tile[i] === RIVER) riverCell(x, y, X, Y, S, z);
    else ctx.drawImage(groundImg(i), X, Y, S, S);
    const dc = decals.get(i);
    if (dc) {
      const d = decalImg(dc.k, i);
      if (d.frame) ctx.drawImage(d.img, X + S / 2 - 16 * z, Y + S - 20 * z, 32 * z, 32 * z);
      else ctx.drawImage(d.img, X, Y, S, S);
    }
  });
  // ── 2) 세워 두는 것: 작물, 나무, 비석, 좌판, 가구 (위 줄부터 그려야 아래 것이 앞에 온다) ──
  each((x, _y, i, X, Y) => {
    const p = propImg(i);
    if (p) standProp(p, X, Y, S, z);
    const fu = furn[i];
    if (!fu) return;
    // 침대 두 칸이 나란히 있으면 왼쪽 칸에서 가로 침대 하나를 두 칸 가운데에 그린다
    const isBed = fu === F_BED || fu === F_BIGBED;
    if (isBed && x > 0 && furn[i - 1] === fu) return;
    if (isBed && x < W - 1 && furn[i + 1] === fu) standProp(furnImg(fu, i, true), X + S / 2, Y, S, z);
    else standProp(furnImg(fu, i), X, Y, S, z);
  });
  // ── 3) 어둠·더위·빛 ──
  each((_x, _y, i, X, Y) => {
    const tt = tile[i];
    overlay(i, X, Y, S, tt !== FLOOR && tt !== WALL && tt !== DOOR && tt !== RIVER, false);
  });

  // ── 4) 물건, 사람, 적, 플레이어 (위에 선 것부터 그려 아래에 선 것이 앞에 온다) ──
  const vis = (x: number, y: number) => x >= camX && y >= camY && x < camX + cols && y < camY + rows;
  const cellXY = (x: number, y: number) => [(x - camX) * S, (y - camY) * S];
  for (const it of G.items) {
    if (!vis(it.x, it.y)) continue;
    const [X, Y] = cellXY(it.x, it.y);
    ctx.drawImage(knotImg(it.mat), X, Y, S, S);
  }
  type Drawn = { u: { x: number; y: number; id?: number | string; facing?: number[] }; a: Anim | null; still?: boolean };
  const units: Drawn[] = [];
  for (const n of G.npcs) units.push({ u: n, a: personSprite(n) });
  for (const f of G.foes) units.push({ u: f, a: foeSprite(f), still: !!f.sleep });
  if (!G.dead && !P.gone) units.push({ u: P, a: pMonster() ? playerMonsterSprite() : personSprite(P, true) });
  units.sort((a, b) => a.u.y - b.u.y);
  for (const { u, a, still } of units) {
    if (!vis(u.x, u.y)) continue;
    const pose = poseOf(u as never);
    if (!a) continue;
    const [X, Y] = cellXY(u.x, u.y);
    drawUnit(a, X, Y, S, pose.row, pose.moving && !still, seedOf(u), still);
    overlay(I(u.x, u.y), X, Y, S, false, true);
  }
  // 머리 위 아이콘 (오른쪽 위 구석)
  const icon = (n: Npc) => {
    const k = iconFor(n);
    if (!k || !vis(n.x, n.y)) return;
    const X = (n.x - camX) * S;
    const Y = (n.y - camY) * S;
    // 아이콘은 머리 위 오른쪽에 6×6 (확대와 상관없이 같은 크기라 지도를 가리지 않는다)
    const w = 6;
    const ix = X + S / 2 + 2;
    const iy = Y - 4;
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillRect(ix - 1, iy - 1, w + 2, w + 2);
    ctx.drawImage(ICONS[k], ix, iy, w, w);
  };
  for (const n of G.npcs) icon(n);

  // ── 바라보는 방향·시야, 전투 표시 ──
  drawAwareness();
  drawCombatOverlay();

  // ── 선택 테두리 ──
  const sel = G.sel;
  if (sel && vis(sel.x, sel.y) && !CB) corners('White', (sel.x - camX) * S, (sel.y - camY) * S, S, S);

  // ── 지도 위 정보와 창들 (나중에 그린 것이 위에 온다) ──
  drawHud();
  drawPanels();
  drawDialog();
  drawEnding();
}
