// 지도 위에 늘 떠 있는 것들 (320×180 기준 좌표).
//   왼쪽 위: 날짜·시각·기온          오른쪽 위: 현재 목표 (꼬리표)
//   위 가운데: 전투 순서 표시줄 (전투 중에만)
//   유닛 머리 위: 체력바
//   왼쪽 아래: 최근 기록 몇 줄 (잠깐 떴다 사라짐)   고른 유닛 정보 (왼쪽 위 아래)
//   아래: 탐험 중 [메뉴] … [말 걸기][공격][기다리기] / 전투 중 공격·행동 버튼과 [턴 종료]

import { G } from '../core/state';
import { dayOf, dayStr, hourOf, seasonOf, tempAt, type Season } from '../core/time';
import type { Foe, Person } from '../core/types';
import { type Attack, attacksOf, playerSelfActions } from '../combat/attacks';
import { CB, type Fighter, isPlayerTurn } from '../combat/combat';
import { aimKind, aimValid, canUse, cancelPending, chooseAction, confirmAim, currentAim } from '../combat/combatInput';
import { B, H, W, tile } from '../map/map';
import { carriedCorpse, corpseActionLabel, corpseName } from '../map/corpses';
import { BANK, DOOR, FIELD, FLOOR, GRAVE, HOME_FIELD, LAKE, RIVER, ROAD, ROCK, STALL, TREE, WALL, WELL, WILD, fieldDebris } from '../map/tiles';
import { CAN_CAPACITY, farmTarget } from '../rules/farming';
import { fishing, fishingActive, fishingSpot } from '../player/fishingMini';
import { bestRodOf } from '../village/fishing';
import { ITEM_NAMES, SEED_ITEMS, countItem } from '../player/inventory';
import { isDead } from '../map/crops';
import { P, pMonster } from '../player/player';
import { FULL_MAX } from '../player/hunger';
import type { Npc } from '../core/types';
import { RELICS, RELIC_FIRST, RELIC_SLOTS, heldRelic } from '../player/relics';
import { drawItemIcon } from './itemIcons';
import { placePortraitOverlay, portraitOf } from './portrait';
import { openRecord } from './recordPanel';
import { canSleep, sleep } from '../player/stamina';
import { BASE_H, BASE_W, cam, ctx } from '../render/screen';
import { MINIMAP_SEASON_COLORS } from '../render/seasons';
import { foeSprite, personSprite, playerMonsterSprite } from '../render/sprites';
import { openTownMap } from './townMap';
import { drawnPos } from '../render/render';
import { PARTS } from '../units/body';
import { type Unit, attitudeOf, canSee, isFoeUnit, sightOf } from '../units/awareness';
import { who } from '../units/people';
import { houseName } from '../village/economy';
import { houseEconomySummary, npcWorkSummary } from '../village/farmEconomy';
import { animalNearP } from '../village/livestock';
import { pocketCashOf } from '../village/storage';
import { corners, nine, sprite } from './assets';
import { addHit } from './hits';
import { logLines } from './log';
import { objective } from './objective';
import { dialogOpen, say } from './choice';
import { attackButton, farmButton, talkButton, waitButton } from './input';
import { JOY_W, drawJoystick, joystickVisible } from './joystick';
import { openBag, openLog, openMenu, openStats, panelOpen } from './panels';
import { endingOpen } from './endings';
import { DARK, DIM, GOLD, INK, clip, lineH, text, textWidth, wrap } from './text';
import { BTN_H, button, buttonWidth } from './widgets';

const SHADOW = '#000000';

// ───────── 왼쪽 위: 체력·기력 카드 + 날짜 ─────────
function drawPlayerTopHud(rHp: number, rSt: number) {
  const x = 2;
  const y = 2;
  nine('panel', x, y, 88, 26);
  // 빨간 체력 바
  sprite('iconHeart', x + 4, y + 4);
  nine('hudBarWide', x + 15, y + 2, 69, 12);
  ctx.fillStyle = '#24140d';
  ctx.fillRect(x + 19, y + 6, 61, 4);
  const hpW = Math.max(0, Math.round(61 * rHp));
  if (hpW) {
    ctx.fillStyle = '#d43b30';
    ctx.fillRect(x + 19, y + 6, hpW, 4);
    ctx.fillStyle = '#ff6b57';
    ctx.fillRect(x + 19, y + 6, hpW, 1);
  }
  // 파란 보조(기력) 바
  sprite('iconStamina', x + 4, y + 15);
  nine('hudBarThin', x + 15, y + 15, 57, 9);
  ctx.fillStyle = '#181d29';
  ctx.fillRect(x + 19, y + 18, 49, 3);
  const stW = Math.max(0, Math.round(49 * rSt));
  if (stW) {
    ctx.fillStyle = rSt > 0.3 ? '#3b8fe0' : '#e0a93b';
    ctx.fillRect(x + 19, y + 18, stW, 3);
    ctx.fillStyle = rSt > 0.3 ? '#7ac0ff' : '#ffe078';
    ctx.fillRect(x + 19, y + 18, stW, 1);
  }
  addHit('hud-top-stats', x, y, 88, 26, openStats);
}

function drawClock() {
  const h = hourOf();
  const t = tempAt(h);
  const hh = String(Math.floor(h)).padStart(2, '0');
  const mm = String(G.mins % 60).padStart(2, '0');
  const date = dayStr(dayOf()).replace(/^미다스 \d+년 /, '');
  const line1 = `${date} ${hh}:${mm}`;
  const line2 = `${seasonOf(dayOf())} · ${G.weather} · ${t}℃`;
  if (!P.gone && !CB && !G.dead) {
    drawPlayerTopHud(Math.max(0, Math.min(1, hpOf(P))), Math.max(0, Math.min(1, P.stamina / P.maxStamina)));
    text(line1, 5, 30, 7, INK, SHADOW);
    text(line2, 5, 39, 7, t <= 0 ? '#8ab8ff' : INK, SHADOW);
    return;
  }
  const boxW = Math.max(textWidth(line1, 7), textWidth(line2, 7)) + 10;
  nine('panel', 1, 1, boxW, 22);
  text(line1, 6, 4, 7, INK, SHADOW);
  text(line2, 6, 13, 7, t <= 0 ? '#8ab8ff' : INK, SHADOW);
}

// ───────── 왼쪽 아래: 3줄 세로 게이지 (Mock_Up_3) ─────────
function drawLeftGauges() {
  const gx = 2;
  const gy = joystickVisible() ? BASE_H - 96 : BASE_H - 46;
  nine('panel', gx, gy, 38, 44);
  const cols: { r: number; fill: string; hi: string; icon: 'iconFood' | 'iconStamina' | 'iconHeart' }[] = [
    { r: P.full / FULL_MAX, fill: '#4db346', hi: '#8be072', icon: 'iconFood' },
    { r: P.stamina / P.maxStamina, fill: '#3d8ee0', hi: '#7ec4ff', icon: 'iconStamina' },
    { r: Math.max(0, 100 - P.stress) / 100, fill: '#dba038', hi: '#ffd46b', icon: 'iconHeart' },
  ];
  cols.forEach((c, idx) => {
    const bx = gx + 4 + idx * 11;
    const by = gy + 3;
    const bh = 28;
    ctx.fillStyle = '#1f150f';
    ctx.fillRect(bx + 3, by + 3, 3, bh - 6);
    const ratio = Math.max(0, Math.min(1, c.r));
    const fh = Math.round((bh - 6) * ratio);
    if (fh > 0) {
      ctx.fillStyle = c.fill;
      ctx.fillRect(bx + 3, by + bh - 3 - fh, 3, fh);
      ctx.fillStyle = c.hi;
      ctx.fillRect(bx + 3, by + bh - 3 - fh, 1, fh);
    }
    nine('hudBarVert', bx, by, 9, bh);
    sprite(c.icon, bx, gy + 33);
  });
  addHit('hud-left-gauges', gx, gy, 38, 44, openStats);
}

// ───────── 오른쪽 상단 맨 위: 원형 미니맵 + 현재 목표 ─────────
const MINIMAP_SIZE = 46;
const MINIMAP_VIEW = 36;
const MINIMAP_SPAN = 84; // 미니맵에 보이는 타일 폭 (주변 84×84칸)
let mmCanvas: HTMLCanvasElement | null = null;
let mmSeason: Season | null = null;
let mmBuildings = -1;
let mmConstructions = -1;

function ensureMinimapTerrain(): HTMLCanvasElement {
  const s = seasonOf(dayOf());
  const activeBuild = G.constructions.filter((c) => c.status === 'building').length;
  if (mmCanvas && mmSeason === s && mmBuildings === B.length && mmConstructions === activeBuild) return mmCanvas;
  mmSeason = s;
  mmBuildings = B.length;
  mmConstructions = activeBuild;
  if (!mmCanvas) {
    mmCanvas = document.createElement('canvas');
    mmCanvas.width = W;
    mmCanvas.height = H;
  }
  const g = mmCanvas.getContext('2d')!;
  const pal = MINIMAP_SEASON_COLORS[s];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const t = tile[y * W + x];
      g.fillStyle =
        t === RIVER || t === LAKE || t === WELL
          ? pal.water
          : t === ROAD || t === STALL || t === BANK
            ? pal.road
            : t === FIELD || t === HOME_FIELD
              ? '#8c5d2b'
              : t === WALL || t === DOOR || t === FLOOR
                ? '#784624'
                : t === WILD || t === ROCK
                  ? '#b88f50'
                  : t === TREE || t === GRAVE
                    ? pal.tree
                    : pal.grass;
      g.fillRect(x, y, 1, 1);
    }
  }
  // 남쪽 새터 건설 중인 집 표시
  g.fillStyle = '#e0aa42';
  for (const c of G.constructions) {
    if (c.status === 'building') g.fillRect(c.x, c.y, c.w, c.h);
  }
  return mmCanvas;
}

function drawMinimap() {
  const mx = BASE_W - MINIMAP_SIZE - 2;
  const my = 2;
  const cx = mx + MINIMAP_SIZE / 2;
  const cy = my + MINIMAP_SIZE / 2;
  const r = MINIMAP_VIEW / 2;
  const vx = cx - r;
  const vy = cy - r;
  const ter = ensureMinimapTerrain();
  const sx = Math.max(0, Math.min(W - MINIMAP_SPAN, P.x - Math.floor(MINIMAP_SPAN / 2)));
  const sy = Math.max(0, Math.min(H - MINIMAP_SPAN, P.y - Math.floor(MINIMAP_SPAN / 2)));

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#24150d';
  ctx.fillRect(vx - 1, vy - 1, MINIMAP_VIEW + 2, MINIMAP_VIEW + 2);
  ctx.drawImage(ter, sx, sy, MINIMAP_SPAN, MINIMAP_SPAN, vx, vy, MINIMAP_VIEW, MINIMAP_VIEW);
  const scale = MINIMAP_VIEW / MINIMAP_SPAN;
  // 마굿간·가축 점
  for (const b of G.barns) {
    const dx = Math.round((b.x - sx) * scale);
    const dy = Math.round((b.y - sy) * scale);
    if (dx < 0 || dy < 0 || dx >= MINIMAP_VIEW || dy >= MINIMAP_VIEW) continue;
    ctx.fillStyle = b.big ? '#9b5835' : '#b77d49';
    ctx.fillRect(vx + dx, vy + dy, Math.max(1, Math.round(b.w * scale * 0.7)), Math.max(1, Math.round(b.h * scale * 0.7)));
  }
  for (const a of G.animals) {
    const dx = Math.round((a.x - sx) * scale);
    const dy = Math.round((a.y - sy) * scale);
    if (dx < 0 || dy < 0 || dx >= MINIMAP_VIEW || dy >= MINIMAP_VIEW) continue;
    ctx.fillStyle = a.kind === 'cow' ? '#f5efe6' : a.kind === 'sheep' ? '#ffe5a3' : '#ffd26a';
    ctx.fillRect(vx + dx, vy + dy, 1, 1);
  }
  // 주민·경비·적 점
  for (const n of G.npcs) {
    const dx = Math.round((n.x - sx) * scale);
    const dy = Math.round((n.y - sy) * scale);
    if (dx < 0 || dy < 0 || dx >= MINIMAP_VIEW || dy >= MINIMAP_VIEW) continue;
    ctx.fillStyle = n.job === '경비병' || n.job === '경비대장' ? '#6cb8ff' : n.job === '낚시꾼' ? '#6ef2d6' : '#a8f078';
    ctx.fillRect(vx + dx, vy + dy, 1, 1);
  }
  for (const f of G.foes) {
    if (f.hidden) continue;
    const dx = Math.round((f.x - sx) * scale);
    const dy = Math.round((f.y - sy) * scale);
    if (dx < 0 || dy < 0 || dx >= MINIMAP_VIEW || dy >= MINIMAP_VIEW) continue;
    ctx.fillStyle = '#ff4a4a';
    ctx.fillRect(vx + dx, vy + dy, 1, 1);
  }
  // 플레이어 위치
  const px = vx + Math.max(1, Math.min(MINIMAP_VIEW - 2, Math.round((P.x - sx) * scale)));
  const py = vy + Math.max(1, Math.min(MINIMAP_VIEW - 2, Math.round((P.y - sy) * scale)));
  ctx.fillStyle = '#000000';
  ctx.fillRect(px - 1, py - 1, 3, 3);
  ctx.fillStyle = '#ffe24d';
  ctx.fillRect(px, py, 2, 2);
  ctx.restore();

  // 원형 나무·황동 테두리 (Mock_Up_3)
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#180d07';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 3.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#733f22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#d49a52';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2, Math.PI * 0.85, Math.PI * 1.85);
  ctx.stroke();
  ctx.strokeStyle = '#26130a';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  sprite('iconMap', mx, my);
  addHit('minimap', mx, my, MINIMAP_SIZE, MINIMAP_SIZE, openTownMap);
}

function drawObjective() {
  const full = objective();
  if (!full) return;
  const maxW = CB ? 104 : 150;
  const s = clip(full, 9, maxW);
  const w = textWidth(s, 9) + 22;
  const x = CB ? 3 : BASE_W - w - 2;
  const y = CB ? 62 : MINIMAP_SIZE + 5;
  nine('tag', x, y, w, 12);
  sprite('iconScroll', x + 5, y + 2);
  text(s, x + 15, y + 2, 9, DARK);
  addHit('objective', x, y, w, 12, () => say('현재 목표', full));
}

// ───────── 위 가운데: 전투 순서 ─────────
/** 전투 순서 표시줄의 12×12 얼굴 (그림을 아직 불러오는 중이면 null) */
function fighterSprite(f: Fighter): HTMLCanvasElement | null {
  const a = f.isFoe ? foeSprite(f.ref as Foe) : f.isP ? (pMonster() ? playerMonsterSprite() : personSprite(P, true)) : personSprite(f.ref as never);
  return a ? a.icon : null;
}

function drawOrderBar() {
  if (!CB) return;
  const alive = CB.order.filter((f) => !f.dead && !f.fled);
  // 지금 차례부터 순서대로
  const cur = CB.turn ? alive.indexOf(CB.turn) : 0;
  const list = cur > 0 ? [...alive.slice(cur), ...alive.slice(0, cur)] : alive;
  const slot = 14;
  const maxSlots = 9;
  const shown = list.slice(0, maxSlots);
  const w = shown.length * slot + 10;
  const x = Math.round(92 + (130 - w) / 2);
  const y = 1;
  nine('panelBar', x, y, w, 16);
  shown.forEach((f, i) => {
    const sx = x + 5 + i * slot;
    const face = fighterSprite(f);
    if (face) ctx.drawImage(face, sx + 1, y + 2, 12, 12);
    if (f === CB!.turn) corners('White', sx + 1, y + 2, 12, 12);
    else if (f === CB!.inspected) corners('Red', sx + 1, y + 2, 12, 12);
    else if (f.side === 'e') {
      ctx.fillStyle = '#c83828';
      ctx.fillRect(sx + 3, y + 14, 8, 1);
    }
    addHit(`ord-${i}`, sx, y + 1, slot, 14, () => {
      if (f.isP) {
        openStats();
      } else {
        CB!.inspected = f;
        openRecord(f.ref as Npc | Foe);
      }
    });
  });
  text(`라운드 ${CB.round}`, x, y + 17, 7, INK, SHADOW);
}

// ───────── 유닛 머리 위 체력바 ─────────
function hpOf(u: Person | Foe): number {
  if ('kind' in u) return u.hp / u.max;
  const b = u.body;
  return PARTS.reduce((s, p) => s + Math.max(0, b[p[0]].hp), 0) / PARTS.reduce((s, p) => s + b[p[0]].max, 0);
}

function hpBar(u: Person | Foe, friendly: boolean) {
  const S = cam.cell;
  const d = drawnPos(u); // 걸어가는 중이면 그려진 자리를 따라간다
  const X = Math.round((d.x - cam.camX) * S) - cam.ox;
  const Y = Math.round((d.y - cam.camY) * S) - cam.oy;
  if (X < -S || Y < -S || X > BASE_W || Y > BASE_H) return;
  // 칸이 작아도(확대 1) 읽을 수 있게 막대는 최소 12픽셀. 머리 위(칸 위 4픽셀)에 둔다
  const bw = Math.max(12, S - 2);
  const bx = Math.round(X + S / 2 - bw / 2);
  const by = Y - 5;
  nine('hpFrame', bx, by, bw, 4);
  const fw = Math.max(0, Math.round((bw - 4) * hpOf(u)));
  if (fw) sprite(friendly ? 'hpFillGreen' : 'hpFillRed', bx + 2, by + 1, fw, 2);
}

function drawHpBars() {
  if (CB) {
    for (const f of CB.fighters) if (!f.dead && !f.fled) hpBar(f.ref, f.side === 'p');
    return;
  }
  // 탐험 중: 다친 주민·적만 머리 위에 표시 (주인공 체력은 왼쪽 위 HUD에 표시)
  for (const n of G.npcs) if (hpOf(n) < 1) hpBar(n, attitudeOf(n) !== '적대');
  for (const f of G.foes) if (!f.hidden && f.hp < f.max) hpBar(f, attitudeOf(f) === '우호');
}

// ───────── 왼쪽 아래: 최근 기록 ─────────
function drawToast(bottom: number) {
  const lx = joystickVisible() ? JOY_W : CB ? 2 : 42; // 세로 게이지·조이스틱 비켜 쓰기
  if (dialogOpen()) return; // 대화창이 떠 있으면 숨긴다
  const now = performance.now();
  const recent = logLines.filter((l) => now - l.at < 4500).slice(-2);
  if (!recent.length) return;
  const maxW = Math.min(lx === 2 ? 210 : 176, BASE_W - lx - 6);
  const lines: { s: string; age: number }[] = [];
  for (let i = recent.length - 1; i >= 0; i--) {
    const l = recent[i];
    const wrapped = wrap(l.t, 7, maxW).slice(0, 4);
    if (lines.length && lines.length + wrapped.length > 4) break;
    const age = now - l.at;
    lines.unshift(...wrapped.map((s) => ({ s, age })));
  }
  const lh = lineH(7) + 3;
  let y = bottom - lines.length * lh;
  for (const l of lines) {
    const a = l.age > 3700 ? Math.max(0, 1 - (l.age - 3700) / 800) : 1;
    ctx.globalAlpha = a;
    const bw = Math.max(36, textWidth(l.s, 7) + 12);
    nine('panelBar', lx, y - 2, bw, 13);
    text(l.s, lx + 6, y + 1, 7, INK);
    y += lh;
  }
  ctx.globalAlpha = 1;
}

// ───────── 고른 유닛 정보 ─────────
function drawSelection() {
  const u = G.sel as Unit | null;
  if (!u || CB) return;
  const x = 3;
  const y = 49;
  const W = 178;
  // 쉬는 시간에 성향으로 고른 일이면 그 이유도 한 줄 (units/leisure.ts)
  const npc = isFoeUnit(u) ? null : u;
  const why = npc && 'why' in npc && npc.why && npc.pastime && npc.plan === npc.pastime.plan ? `왜: ${npc.why.split(' → ')[0]}` : '';
  const hasHome = !!npc && !!npc.home && !npc.home.visitor;
  const hSum = hasHome ? houseEconomySummary(npc.home) : null;
  const workNote = npc ? npcWorkSummary(npc) : '';
  const homeLine = hSum && npc ? `금고 ${npc.home.money}냥 · 품 ${pocketCashOf(npc)}냥 · 식량 ${hSum.days}일분${npc.home.hunger > 0 ? ` · 굶음(${npc.home.hunger})` : ''}` : '';
  const extraRows = (why ? 1 : 0) + (homeLine ? 1 : 0) + (workNote ? 1 : 0);
  const H = 37 + extraRows * 9;
  const name = isFoeUnit(u) ? (u.origin ? `${u.origin}이었던 것` : u.name) : who(u);
  const now = isFoeUnit(u) ? u.desc : `지금: ${u.label ?? ''}`;
  const aware = `${attitudeOf(u)} · 시야 ${sightOf(u)}칸 · ${canSee(u, P) ? '너를 보고 있다' : '너를 못 봤다'}`;
  nine('panel', x, y, W, H);
  text(clip(name, 9, W - (hSum && npc ? 78 : 50)), x + 6, y + 4, 9, GOLD);
  let rowY = y + 18;
  text(clip(now, 7, W - 12), x + 6, rowY, 7, INK);
  rowY += 9;
  text(clip(aware, 7, W - 12), x + 6, rowY, 7, DIM);
  rowY += 9;
  if (why) {
    text(clip(why, 7, W - 12), x + 6, rowY, 7, DIM);
    rowY += 9;
  }
  if (homeLine && npc) {
    text(clip(homeLine, 7, W - 12), x + 6, rowY, 7, npc.home.hunger > 0 ? '#e89070' : INK);
    rowY += 9;
  }
  if (workNote) {
    text(clip(`오늘: ${workNote}`, 7, W - 12), x + 6, rowY, 7, DIM);
  }
  addHit('sel-info', x, y, W, H, () => (G.sel = null));
  const recW = 42;
  const recX = hSum && npc ? x + W - recW - 33 : x + W - recW - 3;
  button('sel-rec', recX, y + 2, '인물 기록', () => openRecord(u as Npc | Foe), {}, recW);
  if (hSum && npc) {
    const bw = 28;
    button('sel-house', x + W - bw - 3, y + 2, '사정', () => {
      const wLine = workNote ? `\n오늘 한 일: ${workNote}` : '';
      say(`${houseName(npc.home)} 집 사정`, hSum.lines.join('\n') + wLine);
    }, {}, bw);
  }
}

/** 전투 중 현재 주시 중인 적 초상화 카드: 한 번 누르면 인물 기록 창을 연다 */
function drawCombatTargetCard() {
  if (!CB || panelOpen() || dialogOpen() || endingOpen()) {
    placePortraitOverlay('combatTarget', null, 0, 0, 0, 0);
    return;
  }
  const enemies = CB.fighters.filter((f) => f.side === 'e' && !f.dead && !f.fled);
  const target = (CB.inspected && !CB.inspected.dead && !CB.inspected.fled && CB.inspected.side === 'e' ? CB.inspected : enemies[0]) ?? null;
  if (!target || target.isP) {
    placePortraitOverlay('combatTarget', null, 0, 0, 0, 0);
    return;
  }

  const ref = target.ref as Npc | Foe;
  const x = 3;
  const y = 25;
  const W = 112;
  const H = 34;
  nine('panel', x, y, W, H);
  addHit('cb-target', x, y, W, H, () => openRecord(ref));

  const ps = 26;
  nine('panelOrnate', x + 4, y + 4, ps, ps);
  const img = portraitOf(ref);
  const overlaid = placePortraitOverlay('combatTarget', img, x + 5, y + 5, ps - 2, ps - 2, 4);
  if (!overlaid) {
    if (img) ctx.drawImage(img, x + 5, y + 5, ps - 2, ps - 2);
    else {
      const ic = fighterSprite(target);
      if (ic) ctx.drawImage(ic, x + 7, y + 7, ps - 6, ps - 6);
    }
  }
  corners('Red', x + 4, y + 4, ps, ps);

  const tx = x + 34;
  const title = isFoeUnit(ref) && ref.kind === 'tw' && ref.life ? `${ref.life.humanName} · 뒤틀림` : isFoeUnit(ref) && ref.life ? ref.life.humanName : target.name;
  const hpTxt = isFoeUnit(ref) ? `HP ${Math.max(0, ref.hp)}/${ref.max}` : '전투 중';
  const woundCount = isFoeUnit(ref) ? ref.wounds?.length ?? 0 : 0;
  text(clip(title, 7, W - 38), tx, y + 5, 7, GOLD);
  text(clip(woundCount ? `${hpTxt} · 부상 ${woundCount}` : hpTxt, 7, W - 38), tx, y + 14, 7, INK);
  text('눌러서 기록 읽기', tx, y + 23, 7, DIM);
}

/** 전투 중 내 상태 카드: 오른쪽 위 아래에 부위 체력·방어·회피·상태이상·기력을 표시한다 */
function drawCombatPlayerCard() {
  if (!CB || panelOpen() || dialogOpen() || endingOpen()) {
    placePortraitOverlay('combatPlayer', null, 0, 0, 0, 0);
    return;
  }
  const pc = CB.pc;
  const x = BASE_W - 119;
  const y = MINIMAP_SIZE + 4;
  const W = 116;
  const H = 43;
  nine('panel', x, y, W, H);
  addHit('cb-player', x, y, W, H, openStats);

  const ps = 26;
  nine('panelOrnate', x + 4, y + 4, ps, ps);
  const img = portraitOf(P);
  const overlaid = placePortraitOverlay('combatPlayer', img, x + 5, y + 5, ps - 2, ps - 2, 4);
  if (!overlaid) {
    if (img) ctx.drawImage(img, x + 5, y + 5, ps - 2, ps - 2);
    else {
      const ic = fighterSprite(pc);
      if (ic) ctx.drawImage(ic, x + 7, y + 7, ps - 6, ps - 6);
    }
  }
  corners(pc.door ? 'Red' : 'White', x + 4, y + 4, ps, ps);

  const tx = x + 34;
  const tw = W - 38;
  const b = P.body;
  const hurtLimbs = (['왼팔', '오른팔', '왼다리', '오른다리'] as const)
    .filter((k) => b[k].hp < b[k].max)
    .map((k) => `${k[0]}${k[1]}${b[k].hp <= 0 ? 'X' : `${b[k].hp}`}`);
  const tags = [
    pc.door ? '문턱!' : '',
    pc.status.bleed.length ? '출혈' : '',
    pc.status.stun > 0 ? '기절' : '',
    pc.status.sleep > 0 ? '수면' : '',
    pc.status.guard > 0 ? `막기${pc.status.guard}` : '',
    pc.charge ? '변환중' : '',
  ].filter(Boolean);

  const title = pc.door ? `${pc.name} (문턱)` : pc.name;
  const bodyTxt = `몸 ${b.몸통.hp}/${b.몸통.max} · 머 ${b.머리.hp}/${b.머리.max}`;
  const statTxt = `방 ${pc.armor} · 회 ${pc.dodge} · 스 ${P.stress}${P.affl ? `(${P.affl})` : ''}`;
  const extraTxt = tags.length
    ? tags.join('·')
    : hurtLimbs.length
      ? hurtLimbs.join(' ')
      : `기 ${Math.ceil(P.stamina)} · 배 ${Math.ceil(P.full)} · 눌러서 상세`;

  text(clip(title, 7, tw), tx, y + 4, 7, pc.door ? '#ff7060' : GOLD);
  text(clip(bodyTxt, 7, tw), tx, y + 13, 7, b.몸통.hp <= b.몸통.max / 2 || b.머리.hp <= 2 ? '#ff9070' : INK);
  text(clip(statTxt, 7, tw), tx, y + 22, 7, DIM);
  text(clip(extraTxt, 7, tw + 26), x + 5, y + 32, 7, tags.length ? '#ffb870' : DIM);
}

// ───────── 아래 버튼 ─────────
/** 아이템 칸 줄 (핫바). 1~4 도구 칸 + 5~8 유물 칸 + [가방 I] 칸. 칸을 누르거나 숫자 키로 고른다. 돌려주는 값은 줄의 오른쪽 끝 x */
function drawHotbar(x: number, y: number): number {
  const S = 16; // 칸 크기
  const GAP = 2;
  const SPLIT = 4; // 도구 칸과 유물 칸 사이 틈
  const slots = RELIC_FIRST + RELIC_SLOTS;
  const bagSlots = 1;
  const w = (slots + bagSlots) * (S + GAP) + GAP + 2 + SPLIT * 2;
  nine('panelBar', x, y - 2, w, S + 4);
  const slotX = (i: number) => x + 1 + GAP + i * (S + GAP) + (i >= RELIC_FIRST ? SPLIT : 0) + (i >= slots ? SPLIT : 0);
  for (let i = 0; i < slots; i++) {
    const sx = slotX(i);
    nine('slot', sx, y, S, S);
    let n: number;
    let showN: boolean;
    let empty = false;
    if (i < RELIC_FIRST) {
      const item = P.inv[i];
      if (!item) continue;
      drawItemIcon(item.id, sx + 4, y + 4);
      // 씨앗 칸은 가진 씨앗을 종류와 상관없이 모두 더해 보여 준다 (뿌릴 때 종류를 고른다)
      const seeds = item.id === 'seed' ? SEED_ITEMS.reduce((s, id) => s + countItem(P.inv, id), 0) : 0;
      n = item.id === 'seed' ? seeds : item.id === 'wateringCan' ? P.canWater : item.n;
      showN = n !== 1 || item.id === 'wateringCan';
    } else {
      const id = P.bar[i - RELIC_FIRST];
      if (!id) continue;
      n = RELICS[id].count();
      empty = n <= 0; // 다 쓴 유물은 흐리게
      if (empty) ctx.globalAlpha = 0.4;
      drawItemIcon(id, sx + 4, y + 4);
      ctx.globalAlpha = 1;
      showN = id === 'dew' || id === 'wand'; // 병 수, 남은 번개 수
    }
    if (showN) text(String(n), sx + S - textWidth(String(n), 7), y + S - 7, 7, empty ? DIM : INK, SHADOW);
    if (P.hand === i) sprite('selectGreen', sx - 1, y - 1);
    addHit(`slot-${i}`, sx, y, S, S, () => { P.hand = i; });
  }
  // 소지품 빠른 칸 (빵·음식·작물·활 등 4칸 밖 물건 표시 + 클릭 시 소지품 창 열기)
  const bx = slotX(slots);
  nine('slot', bx, y, S, S);
  const extra = P.inv.slice(RELIC_FIRST).filter((it) => it.n > 0);
  const topExtra = extra[extra.length - 1];
  const extraTotal = extra.reduce((s, it) => s + it.n, 0);
  if (topExtra) drawItemIcon(topExtra.id, bx + 4, y + 4);
  else sprite('iconBag', bx + 4, y + 4);
  if (extraTotal > 0) {
    const cnt = extraTotal > 99 ? '99+' : String(extraTotal);
    text(cnt, bx + S - textWidth(cnt, 7), y + S - 7, 7, GOLD, SHADOW);
  }
  addHit('slot-bag', bx, y, S, S, openBag);
  // 손에 든 것의 이름 (줄 위에)
  const carried = carriedCorpse();
  const relic = heldRelic();
  const held = P.hand < RELIC_FIRST ? P.inv[P.hand] : null;
  let name = '';
  if (carried) name = `운반 중: ${corpseName(carried)}`;
  else if (relic) name = `${RELICS[relic].name} (${RELICS[relic].grade})`;
  else if (held) name = (held.id === 'seed' ? '씨앗' : ITEM_NAMES[held.id] ?? held.id) + (held.id === 'wateringCan' ? ` ${P.canWater}/${CAN_CAPACITY}` : '');
  if (name) text(carried ? name : `${P.hand + 1} ${name}`, x + 2, y - 12, 7, carried ? GOLD : INK, SHADOW);
  return x + w;
}

/** 오른쪽 아래 세로 양피지 두루마리 독 (메뉴·지도·소지품·내 정보·기록) */
function drawScrollDock() {
  const dx = BASE_W - 18;
  const dy = BASE_H - 64;
  nine('scrollVert', dx, dy, 16, 62);
  const quick: { id: string; icon: 'iconMenu' | 'iconMap' | 'iconBag' | 'iconBody' | 'iconBook'; fn: () => void }[] = [
    { id: 'dock-menu', icon: 'iconMenu', fn: openMenu },
    { id: 'dock-map', icon: 'iconMap', fn: openTownMap },
    { id: 'dock-bag', icon: 'iconBag', fn: openBag },
    { id: 'dock-stats', icon: 'iconBody', fn: openStats },
    { id: 'dock-log', icon: 'iconBook', fn: openLog },
  ];
  quick.forEach((q, idx) => {
    const ix = dx + 4;
    const iy = dy + 5 + idx * 11;
    sprite(q.icon, ix, iy);
    addHit(q.id, dx + 1, iy - 1, 14, 10, q.fn);
  });
}

function drawExploreBar() {
  drawLeftGauges();
  drawScrollDock();

  const barW = 174;
  const hotX = joystickVisible() ? Math.max(JOY_W + 2, Math.round((BASE_W - barW) / 2)) : Math.round((BASE_W - barW) / 2);
  const hotY = BASE_H - 19;
  drawHotbar(hotX, hotY);

  const actY = hotY - BTN_H - 3;
  const items: [string, string, () => void, Parameters<typeof button>[5]][] = [
    ['talk', '말 걸기', talkButton, { icon: 'iconMessage', font: 7 }],
    ['atk', '공격', attackButton, { icon: 'iconSwords', font: 7 }],
    ['wait', '기다리기', waitButton, { icon: 'iconCheck', font: 7 }],
  ];
  if (canSleep()) items.unshift(['sleep', '잠자기', sleep, { icon: 'iconStamina', font: 7 }]);
  let rx = BASE_W - 20;
  for (let i = items.length - 1; i >= 0; i--) {
    const [id, label, fn, o] = items[i];
    rx -= buttonWidth(label, o) + 2;
    button(id, rx, actY, label, fn, o);
  }

  const tool = P.hand < RELIC_FIRST ? P.inv[P.hand]?.id : undefined;
  const labels: Record<string, string> = {
    hoe: '땅 갈기', wateringCan: tile[farmTarget(P)] === WELL ? '물 긷기' : '물 주기', seed: '씨 뿌리기', sickle: isDead(farmTarget(P)) ? '걷어내기' : '수확',
  };
  const debris = fieldDebris[tile[farmTarget(P)]];
  const relic = heldRelic();
  // 유물을 들었으면 그 유물의 쓰기 버튼, 시신을 들고 있으면 묻기/태우기/내려놓기 버튼, 호숫가면 낚시 버튼
  const carryLabel = corpseActionLabel();
  const fishLabel = fishingActive()
    ? fishing.phase === 'bite'
      ? '당겨!'
      : fishing.phase === 'reel'
        ? '당기기'
        : fishing.phase === 'cast'
          ? '던지기'
          : '걷기'
    : fishingSpot() && bestRodOf(P) && (tile[farmTarget(P)] === LAKE || (!tool && !relic))
      ? '낚시'
      : '';
  const nearAni = animalNearP();
  const animalLabel = nearAni?.hasProduct
    ? (nearAni.kind === 'cow' ? '우유 짜기' : nearAni.kind === 'sheep' ? '양털 깎기' : '달걀 줍기')
    : '';
  const label = carryLabel ?? (fishLabel || (relic ? RELICS[relic].useLabel : animalLabel || (debris && debris.tool === tool ? debris.action : tool ? labels[tool] : '')));
  if (!pMonster() && label) {
    const fx = Math.max(joystickVisible() ? JOY_W + 2 : 42, hotX);
    const farmText = fx + buttonWidth(label + ' E', { font: 7 }) < rx - 2 ? label + ' E' : label;
    if (fx + buttonWidth(farmText, { font: 7 }) < rx - 2) {
      button('farm', fx, actY - BTN_H - 1, farmText, farmButton, { font: 7 });
    }
  }
}

function drawCombatBar() {
  if (!CB || !isPlayerTurn()) return;
  const cb = CB;
  type Item = { id: string; label: string; fn: () => void; o: Parameters<typeof button>[5] };
  const items: Item[] = [];
  attacksOf(cb.pc).forEach((a: Attack, k) => {
    items.push({
      id: `ca-${k}`,
      label: a.n,
      fn: () => chooseAction(String(k)),
      o: { font: 7, disabled: !canUse(a), on: cb.pending?.n === a.n, icon: a.sleep || a.wash ? 'iconWater' : a.bind ? 'iconSpark' : a.nonlethal ? 'iconShield' : a.range > 1 ? 'iconLightning' : 'iconSwords' },
    });
  });
  for (const s of playerSelfActions()) {
    if (s.id === 'wait') continue;
    const selfIcon =
      s.id === 'harden'
        ? 'iconShield'
        : s.id === 'breath'
          ? 'iconStamina'
          : s.id === 'talk'
            ? 'iconMessage'
            : s.id === 'feed'
              ? 'iconFood'
              : s.id === 'scare'
                ? 'iconLightning'
                : 'iconArrowLeft';
    items.push({ id: `cs-${s.id}`, label: s.n, fn: () => chooseAction(s.id), o: { font: 7, icon: selfIcon } });
  }
  items.push({ id: 'cs-log', label: '기록', fn: openLog, o: { font: 7, icon: 'iconBook' } });
  // 공격을 골랐으면: 범위를 보고 칸을 눌러 대상·방향을 정한 뒤 [확인]. 아니면 [턴 종료]
  const at = cb.pending ? currentAim() : null;
  if (cb.pending) {
    items.push({ id: 'cs-cancel', label: '취소', fn: cancelPending, o: { icon: 'iconCross' } });
    items.push({ id: 'cs-ok', label: '확인', fn: confirmAim, o: { icon: 'iconCheck', on: true, disabled: !at || !aimValid(cb.pending, at) } });
  } else items.push({ id: 'cs-wait', label: '턴 종료', fn: () => chooseAction('wait'), o: { icon: 'iconSkip' } });
  // 오른쪽 아래부터 채우고, 넘치면 윗줄로 (조이스틱 자리는 비운다)
  const left = joystickVisible() ? JOY_W : 2;
  let row = 0;
  let x = BASE_W - 2;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    const w = buttonWidth(it.label, it.o);
    if (x - w - 2 < left) {
      row++;
      x = BASE_W - 2;
    }
    x -= w + 2;
    button(it.id, x, BASE_H - BTN_H - 2 - row * (BTN_H + 2), it.label, it.fn, it.o);
  }
  const aimHint: Record<string, string> = {
    target: '적을 눌러 대상 바꾸기',
    dir: '칸을 눌러 방향 바꾸기',
    spot: '칸을 눌러 내려찍을 곳 바꾸기',
    self: '둘레가 모두 맞는다',
  };
  const hint = cb.pending
    ? `${cb.pending.n} · 빨간 칸이 맞는다 · ${aimHint[aimKind(cb.pending)]} · [확인]으로 쓴다`
    : `이동 ${cb.movesLeft}칸 남음 · 파란 칸을 눌러 걷기, 적을 눌러 겨냥${P.arm ? ` · 오른팔 굶주림 ${P.arm.hunger}` : ''}`;
  text(hint, left + 1, BASE_H - BTN_H - 2 - (row + 1) * (BTN_H + 2) + 6, 7, INK, SHADOW);
}

function drawFishingHud() {
  if (!fishingActive()) return;
  const S = cam.cell;
  const d = drawnPos(P);
  const sx = Math.round((d.x - cam.camX) * S) - cam.ox + Math.round(S / 2);
  const sy = Math.round((d.y - cam.camY) * S) - cam.oy;
  if (fishing.phase === 'cast') {
    const gx = Math.max(8, Math.min(BASE_W - 44, sx - 18));
    const gy = Math.max(26, sy - 14);
    nine('panel', gx, gy, 36, 9);
    ctx.fillStyle = '#2e221a';
    ctx.fillRect(gx + 3, gy + 3, 30, 3);
    const fillW = Math.round(30 * fishing.castPower);
    ctx.fillStyle = fishing.castPower > 0.78 ? '#6fe364' : fishing.castPower > 0.45 ? '#e7d052' : '#d6604d';
    ctx.fillRect(gx + 3, gy + 3, fillW, 3);
    text('투척 힘 (떼면 던짐)', gx - 12, gy - 9, 7, INK, SHADOW);
    return;
  }
  if (fishing.phase === 'bite') {
    text('!', sx - 2, sy - 16, 11, '#ffeb59', SHADOW);
    text('입질! 지금 E/클릭', Math.max(8, sx - 32), Math.max(26, sy - 26), 7, GOLD, SHADOW);
    return;
  }
  if (fishing.phase === 'reel' && fishing.rod && fishing.fish) {
    const barBoxH = 100;
    const bx = Math.round(BASE_W / 2) - 18;
    const by = 28;
    nine('panel', bx, by, 38, barBoxH + 14);
    const trackX = bx + 6;
    const trackY = by + 7;
    const trackH = barBoxH;
    // 물기둥 배경
    ctx.fillStyle = '#1b3554';
    ctx.fillRect(trackX, trackY, 12, trackH);
    ctx.fillStyle = '#31628f';
    ctx.fillRect(trackX + 1, trackY + 1, 10, trackH - 2);
    // 초록 막대 (barY는 0=아래 .. 100=위)
    const barTop = trackY + Math.round(trackH - ((fishing.barY + fishing.rod.barH) / 100) * trackH);
    const barPxH = Math.max(4, Math.round((fishing.rod.barH / 100) * trackH));
    const hitFish = fishing.fishY >= fishing.barY - 3 && fishing.fishY <= fishing.barY + fishing.rod.barH + 3;
    ctx.fillStyle = hitFish ? '#77eb5d' : '#4fa84b';
    ctx.fillRect(trackX + 1, barTop, 10, barPxH);
    // 보물 상자
    if (fishing.treasure && !fishing.treasure.got) {
      const ty = trackY + Math.round(trackH - (fishing.treasure.y / 100) * trackH) - 3;
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(trackX + 3, ty, 6, 6);
      ctx.fillStyle = '#ffe585';
      ctx.fillRect(trackX + 5, ty + 2, 2, 2);
    }
    // 물고기 위치
    const fy = trackY + Math.round(trackH - (fishing.fishY / 100) * trackH) - 4;
    drawItemIcon(fishing.fish.id, trackX + 2, fy);
    // 오른쪽 포획 진행 게이지
    const pxX = bx + 22;
    ctx.fillStyle = '#241c17';
    ctx.fillRect(pxX, trackY, 8, trackH);
    const progH = Math.round(Math.max(0, Math.min(1, fishing.progress)) * (trackH - 2));
    ctx.fillStyle = fishing.progress > 0.7 ? '#7af25a' : fishing.progress > 0.35 ? '#e7c645' : '#e05848';
    ctx.fillRect(pxX + 1, trackY + trackH - 1 - progH, 6, progH);
    const title = `${fishing.fish.name} · 클릭/스페이스 꾹 누르기`;
    text(title, Math.round(BASE_W / 2 - textWidth(title, 7) / 2), by + barBoxH + 16, 7, GOLD, SHADOW);
  }
}

/** 지도 위 정보 전부 */
export function drawHud() {
  drawHpBars();
  if (!dialogOpen()) drawJoystick();
  drawClock();
  drawMinimap();
  drawObjective();
  drawOrderBar();
  drawFishingHud();
  if (CB) {
    drawCombatTargetCard();
    drawCombatPlayerCard();
    drawCombatBar();
    drawToast(BASE_H - 2 * (BTN_H + 2) - 14);
  } else {
    placePortraitOverlay('combatTarget', null, 0, 0, 0, 0);
    placePortraitOverlay('combatPlayer', null, 0, 0, 0, 0);
    if (!P.gone && !G.dead) {
      drawSelection();
      drawExploreBar();
      drawToast(BASE_H - 2 * BTN_H - 22);
    } else drawToast(BASE_H - 4);
  }
}
