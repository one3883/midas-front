// 지도 위에 늘 떠 있는 것들 (320×180 기준 좌표).
//   왼쪽 위: 날짜·시각·기온          오른쪽 위: 현재 목표 (꼬리표)
//   위 가운데: 전투 순서 표시줄 (전투 중에만)
//   유닛 머리 위: 체력바
//   왼쪽 아래: 최근 기록 몇 줄 (잠깐 떴다 사라짐)   고른 유닛 정보 (왼쪽 위 아래)
//   아래: 탐험 중 [메뉴] … [말 걸기][공격][기다리기] / 전투 중 공격·행동 버튼과 [턴 종료]

import { outOfSight } from '../map/cellars';
import { dungeonHint } from '../village/hallDungeon';
import { G } from '../core/state';
import { dayOf, dayStr, hourOf, seasonOf, tempAt, type Season } from '../core/time';
import type { Foe, Person } from '../core/types';
import { type Attack, attacksOf, playerSelfActions } from '../combat/attacks';
import { CB, type Fighter, isPlayerTurn } from '../combat/combat';
import { aimKind, aimValid, canUse, cancelPending, chooseAction, confirmAim, currentAim } from '../combat/combatInput';
import { B, I, OUTDOOR_H, W, bidA, outdoorSpot, tile } from '../map/map';
import { carriedCorpse, corpseActionLabel, corpseName } from '../map/corpses';
import { downedActionLabel } from '../village/downedHelp';
import { horseLabel } from '../village/horses';
import { dineLabel } from '../village/playerDining';
import { BANK, DOOR, FIELD, FLOOR, GRAVE, HOME_FIELD, LAKE, RIVER, ROAD, ROCK, STALL, TREE, WALL, WELL, WILD, fieldDebris } from '../map/tiles';
import { CAN_CAPACITY, farmTarget } from '../rules/farming';
import { gatherLabelAhead } from '../player/gathering';
import { fishing, fishingActive, fishingSpot } from '../player/fishingMini';
import { bestRodOf } from '../village/fishing';
import { BAG_FIRST, HOTBAR_SLOTS, SEED_ITEMS, countItem, heldItemId, relicOfSlot, slotEmpty, slotKey } from '../player/inventory';
import { isDead } from '../map/crops';
import { P, pMonster } from '../player/player';
import { FULL_MAX } from '../player/hunger';
import type { Npc } from '../core/types';
import { RELICS, heldRelic } from '../player/relics';
import { drawItemIcon } from './itemIcons';
import { placePortraitOverlay, portraitOf } from './portrait';
import { openRecord } from './recordPanel';
import { devViewEnabled, openDevView } from './devView';
import { canSleep, sleep } from '../player/stamina';
import { tieredName } from '../rules/tools';
import { BASE_H, BASE_W, cam, ctx } from '../render/screen';
import { MINIMAP_SEASON_COLORS } from '../render/seasons';
import { foeSprite, personSprite, playerMonsterSprite } from '../render/sprites';
import { openTownMap } from './townMap';
import { drawnPos } from '../render/render';
import { PARTS } from '../units/body';
import { type Unit, attitudeOf, canSee, isFoeUnit, sightOf } from '../units/awareness';
import { who } from '../units/people';
import { houseName } from '../village/economy';
import { awareOf } from '../village/awareness';
import { houseEconomySummary, npcWorkSummary } from '../village/farmEconomy';
import { animalNearP } from '../village/livestock';
import { pocketCashOf } from '../village/storage';
import { corners, late, nine, sprite } from './assets';
import { addHit, press } from './hits';
import { cached } from './hudCache';
import { logLines, toastLines } from './log';
import { hungryArm } from './objective';
import { moodLine, recentMemoryLine } from '../units/mood';
import { threatLine } from '../units/perception';
import { activeSpeech } from '../units/speech';
import { dialogOpen, say } from './choice';
import { attackButton, farmButton, talkButton, waitButton } from './input';
import { JOY_W, drawJoystick, joystickVisible } from './joystick';
import { openBag, openLog, openMenu, openObjectives, openStats, panelOpen } from './panels';
import { endingOpen } from './endings';
import { DIM, GOLD, INK, clip, clipRect, lineH, text, textWidth, wrap } from './text';
import { BTN_H, button, buttonWidth } from './widgets';

const SHADOW = '#000000';
/** 손가락으로 누르는 화면(휴대폰·태블릿)인가. 아니면(PC 마우스) 행동 버튼을 그리지 않고 키로 한다 */
const TOUCH_UI = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const DARK_BG = 'rgba(0,0,0,.72)';

/** 글자가 들어가는 HUD 상자: 반투명 검은 바탕 (왼쪽 위 날짜 패널만 나무 판을 쓴다) */
function darkBox(x: number, y: number, w: number, h: number) {
  x = Math.round(x);
  y = Math.round(y);
  ctx.fillStyle = DARK_BG;
  ctx.fillRect(x + 1, y, w - 2, h);
  ctx.fillRect(x, y + 1, 1, h - 2);
  ctx.fillRect(x + w - 1, y + 1, 1, h - 2);
}

/** 지도 위에 그대로 뜨는 글자 뒤에 반투명 검은 배경을 깔아 가독성을 높인다 (화면 폭 밖으로 삐져나오지 않게 자름) */
function pillText(s: string, x: number, y: number, size: 7 | 9 | 11 = 7, color = INK, maxW?: number) {
  const rx = Math.max(2, Math.min(Math.round(x), BASE_W - 12));
  const ry = Math.round(y);
  const avail = Math.max(8, Math.min(maxW ?? BASE_W - 4, BASE_W - 2 - rx));
  const shown = clip(s, size, avail);
  const w = Math.min(textWidth(shown, size), avail);
  const h = lineH(size);
  ctx.fillStyle = DARK_BG;
  ctx.fillRect(rx - 2, ry - 1, w + 4, h + 1);
  clipRect(rx - 1, ry - 1, w + 2, h + 2, () => {
    text(shown, rx, ry, size, color, SHADOW);
  });
}

// Mock_Up_3에서 잘라 둔 핫바 판과 선택 모서리 (scripts/build-hud-art.mjs)
const HUD_ART_URL = new URL('../../../art/ui/hud_mock3.png', import.meta.url).href;
let hudArt: HTMLImageElement | null = null;
function hudArtImage(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!hudArt) {
    hudArt = new Image();
    hudArt.src = HUD_ART_URL;
  }
  if (hudArt.complete && hudArt.naturalWidth) return hudArt;
  late.count++;
  return null;
}

// ───────── 왼쪽 위: 날짜·시각 (배부름·기력 세로 2줄 배치로 오른쪽 사건 텍스트 공간 확보) ─────────
let clockRightX = 140;

function drawClock() {
  const h = hourOf();
  const t = tempAt(h);
  const hh = String(Math.floor(h)).padStart(2, '0');
  const mm = String(G.mins % 60).padStart(2, '0');
  const date = dayStr(dayOf()).replace(/^미다스 \d+년 /, '');
  const line1 = `${date} ${hh}:${mm}`;
  const line2 = `${seasonOf(dayOf())} · ${G.weather} · ${t}℃`;
  // 배부름(위)과 기력(아래)을 세로로 쌓아 날짜 패널 가로 폭을 줄인다
  const showStam = !P.gone && !CB && !G.dead;
  const stamW = showStam ? 9 + 28 + 2 + textWidth(String(Math.ceil(P.stamina)), 7) + 4 : 0;
  const fullW = showStam ? 9 + 28 + 2 + textWidth(String(Math.ceil(P.full)), 7) + 4 : 0;
  const textMaxW = Math.max(textWidth(line1, 7), textWidth(line2, 7));
  const gaugeW = Math.max(stamW, fullW);
  const boxW = textMaxW + (showStam ? 4 + gaugeW : 0) + 10;
  clockRightX = 1 + boxW;
  cached('clock', `${line1}|${line2}|${showStam}|${P.stamina}|${P.maxStamina}|${P.full}`, 0, 0, boxW + 4, 24, () => {
    nine('panel', 1, 1, boxW, 22);
    text(line1, 6, 4, 7, INK, SHADOW);
    text(line2, 6, 13, 7, t <= 0 ? '#8ab8ff' : INK, SHADOW);
    if (showStam) {
      const gx = 6 + textMaxW + 4;
      drawFull(gx, 5);
      drawStamina(gx, 14);
      addHit('hud-top-stats', 1, 1, boxW, 22, openStats);
    }
  });
}

// ───────── 기력 막대 (player/stamina.ts) ─────────
function drawStamina(x: number, y: number) {
  const w = 28;
  const r = Math.max(0, Math.min(1, P.stamina / P.maxStamina));
  sprite('iconStamina', x, y - 2);
  nine('hpFrame', x + 9, y, w, 4);
  const fw = Math.max(0, Math.round((w - 4) * r));
  if (fw) sprite(r > 0.5 ? 'hpFillGreen' : r > 0.2 ? 'hpFillYellow' : 'hpFillRed', x + 11, y + 1, fw, 2);
  text(String(Math.ceil(P.stamina)), x + 9 + w + 2, y - 1, 7, INK, SHADOW);
}

// ───────── 배부름 막대 (player/hunger.ts) ─────────
function drawFull(x: number, y: number) {
  const w = 28;
  const r = Math.max(0, Math.min(1, P.full / FULL_MAX));
  sprite('iconFood', x, y - 2);
  nine('hpFrame', x + 9, y, w, 4);
  const fw = Math.max(0, Math.round((w - 4) * r));
  if (fw) sprite(P.full > 50 ? 'hpFillBlue' : P.full > 30 ? 'hpFillYellow' : 'hpFillRed', x + 11, y + 1, fw, 2);
  text(String(Math.ceil(P.full)), x + 9 + w + 2, y - 1, 7, INK, SHADOW);
}

// ───────── 오른쪽 상단 맨 위: 둥근 팔각 나무 미니맵 + 현재 목표 ─────────
const MINIMAP_SIZE = 50;
const MINIMAP_VIEW = 42;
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
    mmCanvas.height = OUTDOOR_H;
  }
  const g = mmCanvas.getContext('2d')!;
  const pal = MINIMAP_SEASON_COLORS[s];
  for (let y = 0; y < OUTDOOR_H; y++) {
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

/** 미니맵에 찍히는 것(주인공·가축·주민·적)의 자리를 한 숫자로 뭉친 값. 누가 한 칸이라도 옮기면 달라진다 */
function minimapDots(): number {
  let h = P.y * W + P.x;
  const add = (v: number) => { h = (Math.imul(h, 31) + v) | 0; };
  for (const a of G.animals) add(a.y * W + a.x);
  for (const n of G.npcs) add(n.y * W + n.x);
  for (const f of G.foes) add(outOfSight(f) ? -1 : f.y * W + f.x);
  return h;
}

function drawMinimap() {
  // G.tick: 직업·축사·공사처럼 자리 말고 바뀌는 것은 턴마다 한 번 본다
  cached('minimap', `${G.tick}|${G.mins}|${minimapDots()}|${B.length}|${G.barns.length}`, BASE_W - MINIMAP_SIZE - 2, 2, MINIMAP_SIZE, MINIMAP_SIZE, paintMinimap);
}

function paintMinimap() {
  const mx = BASE_W - MINIMAP_SIZE - 2;
  const my = 2;
  const vx = mx + Math.floor((MINIMAP_SIZE - MINIMAP_VIEW) / 2);
  const vy = my + Math.floor((MINIMAP_SIZE - MINIMAP_VIEW) / 2);
  const ter = ensureMinimapTerrain();
  const pOut = outdoorSpot(P.x, P.y);
  const sx = Math.max(0, Math.min(W - MINIMAP_SPAN, pOut[0] - Math.floor(MINIMAP_SPAN / 2)));
  const sy = Math.max(0, Math.min(OUTDOOR_H - MINIMAP_SPAN, pOut[1] - Math.floor(MINIMAP_SPAN / 2)));

  // 팔각 나무 액자([560, 160, 48, 48]) 안쪽 모양에 맞춰 클리핑
  const cr = 11;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(vx + cr, vy);
  ctx.lineTo(vx + MINIMAP_VIEW - cr, vy);
  ctx.arcTo(vx + MINIMAP_VIEW, vy, vx + MINIMAP_VIEW, vy + cr, cr);
  ctx.lineTo(vx + MINIMAP_VIEW, vy + MINIMAP_VIEW - cr);
  ctx.arcTo(vx + MINIMAP_VIEW, vy + MINIMAP_VIEW, vx + MINIMAP_VIEW - cr, vy + MINIMAP_VIEW, cr);
  ctx.lineTo(vx + cr, vy + MINIMAP_VIEW);
  ctx.arcTo(vx, vy + MINIMAP_VIEW, vx, vy + MINIMAP_VIEW - cr, cr);
  ctx.lineTo(vx, vy + cr);
  ctx.arcTo(vx, vy, vx + cr, vy, cr);
  ctx.closePath();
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
  // 주민·경비·적 점 (워프 실내에 있는 사람은 건물 바깥 문 자리에 표시)
  for (const n of G.npcs) {
    const nb = bidA[I(n.x, n.y)];
    const [nx, ny] = n.y >= OUTDOOR_H && nb >= 0 ? B[nb].door : [n.x, n.y];
    const dx = Math.round((nx - sx) * scale);
    const dy = Math.round((ny - sy) * scale);
    if (dx < 0 || dy < 0 || dx >= MINIMAP_VIEW || dy >= MINIMAP_VIEW) continue;
    ctx.fillStyle = n.job === '경비병' || n.job === '경비대장' ? '#6cb8ff' : n.job === '낚시꾼' ? '#6ef2d6' : '#a8f078';
    ctx.fillRect(vx + dx, vy + dy, 1, 1);
  }
  for (const f of G.foes) {
    if (f.hidden || f.y >= OUTDOOR_H) continue;
    const dx = Math.round((f.x - sx) * scale);
    const dy = Math.round((f.y - sy) * scale);
    if (dx < 0 || dy < 0 || dx >= MINIMAP_VIEW || dy >= MINIMAP_VIEW) continue;
    ctx.fillStyle = '#ff4a4a';
    ctx.fillRect(vx + dx, vy + dy, 1, 1);
  }
  // 플레이어 위치
  const px = vx + Math.max(1, Math.min(MINIMAP_VIEW - 2, Math.round((pOut[0] - sx) * scale)));
  const py = vy + Math.max(1, Math.min(MINIMAP_VIEW - 2, Math.round((pOut[1] - sy) * scale)));
  ctx.fillStyle = '#000000';
  ctx.fillRect(px - 1, py - 1, 3, 3);
  ctx.fillStyle = '#ffe24d';
  ctx.fillRect(px, py, 2, 2);
  ctx.restore();

  nine('minimapFrame', mx, my, MINIMAP_SIZE, MINIMAP_SIZE);
  addHit('minimap', mx, my, MINIMAP_SIZE, MINIMAP_SIZE, openTownMap);
}

function drawObjective() {
  if (G.dead) return;
  if (CB) return paintObjective();
  cached('objective', String(!!hungryArm()), BASE_W - 90, MINIMAP_SIZE + 2, 90, 28, paintObjective);
}

function paintObjective() {
  const label = '목표';
  const w = textWidth(label, 7) + 18;
  const x = CB ? 3 : BASE_W - 2 - Math.round((MINIMAP_SIZE + w) / 2);
  const y = CB ? 62 : MINIMAP_SIZE + 4;
  darkBox(x, y, w, 11);
  sprite('iconScroll', x + 3, y + 2);
  text(label, x + 13, y + 2, 7, INK);
  addHit('objective', x, y, w, 11, openObjectives);
  if (!CB && hungryArm()) {
    const hint = '오른팔 먹이';
    const hintW = textWidth(hint, 7) + 8;
    const hx = BASE_W - 2 - Math.round((MINIMAP_SIZE + hintW) / 2);
    darkBox(hx, y + 12, hintW, 11);
    text(hint, hx + 4, y + 14, 7, GOLD);
    addHit('objective-arm', hx, y + 12, hintW, 11, openObjectives);
  }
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
  pillText(`라운드 ${CB.round}`, x, y + 17, 7, INK);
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
  const mine = u === P;
  const look = 'kind' in u ? foeSprite(u) : mine && pMonster() ? null : personSprite(u, mine);
  // 새 사람 그림은 한 칸 반 키라 막대를 더 올린다. 투구나 모자를 쓴 사람은 조금 더
  const by = Y - 5 - (look?.beast ? Math.max(0, (look.foot - look.top - 15) / 2) : look?.doll ? (mine ? 6 : 8) : mine && look?.cell ? 6 : 0) * cam.zoom;
  nine('hpFrame', bx, by, bw, 4);
  const fw = Math.max(0, Math.round((bw - 4) * hpOf(u)));
  if (fw) sprite(friendly ? 'hpFillGreen' : 'hpFillRed', bx + 2, by + 1, fw, 2);
}

function drawHpBars() {
  if (CB) {
    for (const f of CB.fighters) if (!f.dead && !f.fled) hpBar(f.ref, f.side === 'p');
    return;
  }
  // 탐험 중: 다친 것만 머리 위에 표시 (주인공은 초록 막대)
  if (!P.gone && !G.dead && hpOf(P) < 1) hpBar(P, true);
  for (const n of G.npcs) if (hpOf(n) < 1) hpBar(n, attitudeOf(n) !== '적대');
  for (const f of G.foes) if (!outOfSight(f) && f.hp < f.max) hpBar(f, attitudeOf(f) === '우호');
}

// ───────── 미니맵 왼쪽 맨 위: 최근 사건 기록 ─────────
function drawToast() {
  if (dialogOpen()) return; // 대화창이 떠 있으면 숨긴다
  const now = performance.now();
  const recent = toastLines(logLines, now);
  if (!recent.length) return;
  const rightEdge = BASE_W - MINIMAP_SIZE - 4;
  const leftLimit = CB ? 118 : G.sel ? Math.max(clockRightX + 4, 184) : clockRightX + 4;
  const maxW = Math.max(64, rightEdge - leftLimit - 12);
  const maxLines = CB ? 2 : 4;
  const lines: { s: string; age: number }[] = [];
  for (let i = recent.length - 1; i >= 0; i--) {
    const l = recent[i];
    const wrapped = wrap(l.t, 7, maxW).slice(0, maxLines);
    if (lines.length && lines.length + wrapped.length > maxLines) break;
    const age = now - l.at;
    lines.unshift(...wrapped.map((s) => ({ s, age })));
  }
  const lh = lineH(7) + 3;
  let y = CB ? 27 : 3;
  for (const l of lines) {
    const a = l.age > 3700 ? Math.max(0, 1 - (l.age - 3700) / 800) : 1;
    ctx.globalAlpha = a;
    const bw = Math.min(maxW + 12, Math.max(36, textWidth(l.s, 7) + 12));
    const bx = rightEdge - bw;
    darkBox(bx, y - 2, bw, 13);
    clipRect(bx + 4, y, bw - 8, 10, () => {
      text(clip(l.s, 7, bw - 12), bx + 6, y + 1, 7, INK);
    });
    y += lh;
  }
  ctx.globalAlpha = 1;
}

// ───────── 고른 유닛 정보 ─────────
export function selectionSpeechLine(npc: Pick<Npc, 'speech' | 'x' | 'y'>, now: number, maxWidth: number): string {
  const speech = activeSpeech(npc, now);
  if (!speech || awareOf(npc.x, npc.y, 'sight') !== 'seen') return '';
  return clip(`방금 한 말: ${speech.text.replace(/\s+/g, ' ').trim()}`, 7, maxWidth);
}

function drawSelection() {
  const u = G.sel as Unit | null;
  if (!u || CB) return;
  const x = 3;
  const y = 25;
  const W = 178;
  // 쉬는 시간에 성향으로 고른 일이면 그 이유도 한 줄 (units/leisure.ts)
  const npc = isFoeUnit(u) ? null : u;
  const why = npc && 'why' in npc && npc.why && npc.pastime && npc.plan === npc.pastime.plan ? `왜: ${npc.why.split(' → ')[0]}` : '';
  const hasHome = !!npc && !!npc.home && !npc.home.visitor;
  const hSum = hasHome ? houseEconomySummary(npc.home) : null;
  const workNote = npc ? npcWorkSummary(npc) : '';
  const homeLine = hSum && npc ? `금고 ${npc.home.money}닢 · 품 ${pocketCashOf(npc)}닢 · 식량 ${hSum.days}일분${npc.home.hunger > 0 ? ` · 굶음(${npc.home.hunger})` : ''}` : '';
  // 기분과 그 까닭, 최근 겪은 일 (units/mood.ts). 기억은 길어서 두 줄까지 접는다
  const mood = npc ? moodLine(npc) : '';
  const speechLine = npc ? selectionSpeechLine(npc, G.mins, W - 12) : '';
  const memRows = npc ? wrap(recentMemoryLine(npc), 7, W - 12).slice(0, 2) : [];
  // 알아챈 위험 (units/perception.ts). 읽기만 한다
  const threat = npc ? threatLine(npc) : '';
  const extraRows = (why ? 1 : 0) + (homeLine ? 1 : 0) + (workNote ? 1 : 0) + (mood ? 1 : 0) + (speechLine ? 1 : 0) + (threat ? 1 : 0) + memRows.length;
  const H = 37 + extraRows * 9;
  // 고른 주민 카드는 말을 건 적이 없어도 이름을 보여 준다
  const name = isFoeUnit(u) ? (u.origin ? `${u.origin}이었던 것` : u.name) : u.isPlayer ? who(u) : u.name;
  const now = isFoeUnit(u) ? u.desc : `지금: ${u.label ?? ''}`;
  const aware = `${attitudeOf(u)} · 시야 ${sightOf(u)}칸 · ${canSee(u, P) ? '너를 보고 있다' : '너를 못 봤다'}`;
  const recW = Math.max(30, buttonWidth('정보', { dark: true }));
  const houseW = hSum && npc ? Math.max(30, buttonWidth('사정', { dark: true })) : 0;
  const recX = hSum && npc ? x + W - houseW - recW - 6 : x + W - recW - 3;
  darkBox(x, y, W, H);
  clipRect(x + 2, y + 2, W - 4, H - 4, () => {
    text(clip(name, 9, Math.max(24, recX - (x + 6) - 4)), x + 6, y + 4, 9, GOLD);
    let rowY = y + 18;
    text(clip(now, 7, W - 12), x + 6, rowY, 7, INK);
    rowY += 9;
    if (mood) {
      text(clip(`기분: ${mood}`, 7, W - 12), x + 6, rowY, 7, INK);
      rowY += 9;
    }
    if (speechLine) {
      text(speechLine, x + 6, rowY, 7, INK);
      rowY += 9;
    }
    if (threat) {
      text(clip(threat, 7, W - 12), x + 6, rowY, 7, '#e8a060');
      rowY += 9;
    }
    for (const [i, row] of memRows.entries()) {
      text(clip(i === 0 ? `최근 ${row}` : `  ${row}`, 7, W - 12), x + 6, rowY, 7, DIM);
      rowY += 9;
    }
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
  });
  addHit('sel-info', x, y, W, H, () => (G.sel = null));
  button('sel-rec', recX, y + 2, '정보', () => openRecord(u as Npc | Foe), { dark: true }, recW);
  if (npc && devViewEnabled()) {
    // 개발 서버에서만: 이 사람의 속 (ui/devView.ts). 카드 아래에 붙인다
    button('sel-dev', x + 3, y + H + 2, '속', openDevView, { dark: true }, Math.max(30, buttonWidth('속', { dark: true })));
  }
  if (hSum && npc) {
    button('sel-house', x + W - houseW - 3, y + 2, '사정', () => {
      const wLine = workNote ? `\n오늘 한 일: ${workNote}` : '';
      say(`${houseName(npc.home)} 집 사정`, hSum.lines.join('\n') + wLine);
    }, { dark: true }, houseW);
  }
}

/** 선택한 전투원의 카드. 선택이 없으면 첫 적을 보여 준다. */
function drawCombatTargetCard() {
  if (!CB || panelOpen() || dialogOpen() || endingOpen()) {
    placePortraitOverlay('combatTarget', null, 0, 0, 0, 0);
    return;
  }
  const enemies = CB.fighters.filter((f) => f.side === 'e' && !f.dead && !f.fled);
  const target = (CB.inspected && !CB.inspected.dead && !CB.inspected.fled ? CB.inspected : enemies[0]) ?? null;
  if (!target || target.isP) {
    placePortraitOverlay('combatTarget', null, 0, 0, 0, 0);
    return;
  }

  const ref = target.ref as Npc | Foe;
  const x = 3;
  const y = 25;
  const W = 112;
  const H = 34;
  darkBox(x, y, W, H);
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
  corners(target.side === 'e' ? 'Red' : 'White', x + 4, y + 4, ps, ps);

  const tx = x + 34;
  const title = isFoeUnit(ref) && ref.kind === 'tw' && ref.life ? `${ref.life.humanName} · 뒤틀림` : isFoeUnit(ref) && ref.life ? ref.life.humanName : target.name;
  const hpTxt = isFoeUnit(ref)
    ? `HP ${Math.max(0, ref.hp)}/${ref.max}`
    : `몸 ${Math.max(0, ref.body.몸통.hp)}/${ref.body.몸통.max} · 머 ${Math.max(0, ref.body.머리.hp)}/${ref.body.머리.max}`;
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
  darkBox(x, y, W, H);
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
/** 핫바 판: Mock_Up_3 그림은 152×20에 칸 9개(8 + 가방)가 16픽셀 간격이다.
 *  칸이 더 많으면 새로 그리지 않고 가운데 칸 조각을 되풀이해 늘린다 (drawHotbarArt) */
const HOTBAR_ART_W = 152;
const HOTBAR_ART_SLOTS = 8;
const HOTBAR_STEP = 16;
const HOTBAR_W = HOTBAR_ART_W + (HOTBAR_SLOTS - HOTBAR_ART_SLOTS) * HOTBAR_STEP;
const HOTBAR_H = 20;

/** 핫바 판 그리기: 왼쪽(칸 8개) + 가운데 한 칸 조각을 모자란 만큼 + 오른쪽 끝(가방 칸) */
function drawHotbarArt(art: CanvasImageSource, x: number, y: number) {
  const cut = 5 + HOTBAR_ART_SLOTS * HOTBAR_STEP - 1; // 가방 칸 상자 바로 왼쪽 틈
  ctx.drawImage(art, 0, 0, cut, HOTBAR_H, x, y, cut, HOTBAR_H);
  let dx = x + cut;
  for (let i = HOTBAR_ART_SLOTS; i < HOTBAR_SLOTS; i++, dx += HOTBAR_STEP) {
    ctx.drawImage(art, cut - HOTBAR_STEP, 0, HOTBAR_STEP, HOTBAR_H, dx, y, HOTBAR_STEP, HOTBAR_H);
  }
  ctx.drawImage(art, cut, 0, HOTBAR_ART_W - cut, HOTBAR_H, dx, y, HOTBAR_ART_W - cut, HOTBAR_H);
}

/**
 * 아이템 칸 줄 (핫바). 1~10칸(물건이든 끼운 유물이든) + [가방 I] 칸. 칸을 누르거나 숫자 키로 고른다.
 * (x, y)는 판의 왼쪽 위. 돌려주는 값은 줄의 오른쪽 끝 x
 */
function drawHotbar(x: number, y: number): number {
  const S = 14; // 칸 상자 14×14
  const slots = HOTBAR_SLOTS;
  const art = hudArtImage();
  if (art) drawHotbarArt(art, x, y);
  else nine('hotbarPanel', x, y, HOTBAR_W, HOTBAR_H + 4);
  const slotX = (i: number) => x + 5 + i * HOTBAR_STEP;
  y += 5;
  for (let i = 0; i < slots; i++) {
    const sx = slotX(i);
    if (!art) nine('hotbarSlot', sx, y, S, S);
    let n = 0;
    let showN = false;
    let empty = false;
    const relicId = relicOfSlot(P.inv[i]);
    if (!relicId) {
      const item = P.inv[i];
      if (item && !slotEmpty(item)) {
        drawItemIcon(item.id, sx + 3, y + 3);
        const seeds = item.id === 'seed' ? SEED_ITEMS.reduce((s, id) => s + countItem(P.inv, id), 0) : 0;
        n = item.id === 'seed' ? seeds : item.id === 'wateringCan' ? P.canWater : item.n;
        showN = item.id === 'wateringCan' ? !P.endlessCan : n !== 1; // 마르지 않는 물뿌리개는 남은 물을 세지 않는다
      }
    } else {
      const id = relicId;
      if (RELICS[id]) {
        n = RELICS[id].count();
        empty = n <= 0; // 다 쓴 유물은 흐리게
        if (empty) ctx.globalAlpha = 0.4;
        drawItemIcon(id, sx + 3, y + 3);
        ctx.globalAlpha = 1;
        showN = id === 'dew' || id === 'wand'; // 병 수, 남은 번개 수
      }
    }
    if (showN) text(String(n), sx + S - textWidth(String(n), 7), y + S - 7, 7, empty ? DIM : INK, SHADOW);
    if (P.hand === i) {
      if (art) ctx.drawImage(art, 0, HOTBAR_H, 18, 18, sx - 2, y - 2, 18, 18);
      else sprite('selectGreen', sx - 2, y - 2);
    }
    addHit(`slot-${i}`, sx, y, S, S, () => { P.hand = i; });
  }
  // 소지품 빠른 칸 (가방에 든 물건 표시 + 클릭 시 소지품 창 열기)
  const bx = slotX(slots);
  if (!art) nine('hotbarSlot', bx, y, S, S);
  const extra = P.inv.slice(BAG_FIRST).filter((it) => it.n > 0);
  const topExtra = extra[extra.length - 1];
  const extraTotal = extra.reduce((s, it) => s + it.n, 0);
  if (topExtra) drawItemIcon(topExtra.id, bx + 3, y + 3);
  else sprite('iconBag', bx + 3, y + 3);
  if (extraTotal > 0) {
    const cnt = extraTotal > 99 ? '99+' : String(extraTotal);
    text(cnt, bx + S - textWidth(cnt, 7), y + S - 7, 7, GOLD, SHADOW);
  }
  addHit('slot-bag', bx, y, S, S, openBag);
  // 손에 든 것의 이름 (줄 위에)
  const carried = carriedCorpse();
  const relic = heldRelic();
  const held = heldItemId(P) && !slotEmpty(P.inv[P.hand]) ? P.inv[P.hand] : null;
  let name = '';
  if (carried) name = `운반 중: ${corpseName(carried)}`;
  else if (relic) name = `${RELICS[relic].name} (${RELICS[relic].grade})`;
  else if (held) name = (held.id === 'seed' ? '씨앗' : tieredName(P, held.id)) + (held.id === 'wateringCan' && !P.endlessCan ? ` ${P.canWater}/${CAN_CAPACITY}` : '');
  if (name) pillText(carried ? name : `${slotKey(P.hand)} ${name}`, x + 2, y - 18, 7, carried ? GOLD : INK);
  return x + HOTBAR_W;
}

/** 오른쪽 아래 세로 말린 양피지 두루마리 독. Mock_Up_3 좌표: (296, 112), 아이콘 톱니·지도·책·얼굴·주머니 */
function drawScrollDock() {
  const dx = BASE_W - 24;
  const dy = BASE_H - 68;
  nine('scrollVert', dx, dy, 16, 80);
  const quick: { id: string; icon: 'iconGear' | 'iconMapScroll' | 'iconBook' | 'iconBody' | 'iconBag'; ox: number; oy: number; fn: () => void }[] = [
    { id: 'dock-menu', icon: 'iconGear', ox: 3, oy: 11, fn: openMenu },
    { id: 'dock-map', icon: 'iconMapScroll', ox: 4, oy: 20, fn: openTownMap },
    { id: 'dock-log', icon: 'iconBook', ox: 4, oy: 32, fn: openLog },
    { id: 'dock-stats', icon: 'iconBody', ox: 4, oy: 44, fn: openStats },
    { id: 'dock-bag', icon: 'iconBag', ox: 4, oy: 57, fn: openBag },
  ];
  for (const q of quick) {
    sprite(q.icon, dx + q.ox, dy + q.oy);
    addHit(q.id, dx + 1, dy + q.oy - 2, 14, 12, q.fn);
  }
}

/**
 * 계단 안내: 가게 2층·대장간 지하로 이어지는 계단 칸(또는 그 바로 아래 칸)에 서면 '위로 걸으면 …',
 * 지하·2층 방의 출구(계단 구멍)에 서면 '아래로 걸으면 1층'을 띄운다. 계단 그림이 작아 지나치기 쉬워서다
 */
function stairsHint(): string {
  const thing = dungeonHint(); // 회관의 레버·비밀 벽, 던전의 궤짝 (village/hallDungeon.ts)
  if (thing) return thing;
  const pb = bidA[I(P.x, P.y)];
  const b = pb >= 0 ? B[pb] : undefined;
  if (!b) return '';
  for (const [r, where] of [[b.upper, '2층'], [b.cellar, '지하']] as const) {
    if (!r) continue;
    const [sx, sy] = r.stairs, [ex, ey] = r.exit;
    if (P.x === sx && (P.y === sy || P.y === sy + 1)) return `위로 걸으면 ${where}`;
    if (P.x === ex && P.y === ey) return '아래로 걸으면 1층';
  }
  return '';
}

/** 핫바 모양을 바꾸는 값 모두: 물건과 수, 유물의 남은 횟수, 고른 칸, 물뿌리개 물, 연장 단계, 업은 시신 */
function hotbarKey(): string {
  const inv = P.inv.map((it) => {
    const relic = relicOfSlot(it);
    return `${it?.id}:${it?.n}${relic ? `:${RELICS[relic]?.count()}` : ''}`;
  }).join(',');
  const carried = carriedCorpse();
  return `${inv}|${P.hand}|${P.canWater}|${P.endlessCan}|${JSON.stringify(P.toolTier)}|${carried ? corpseName(carried) : ''}`;
}

/** 아래 띠(두루마리·핫바·행동 버튼) 높이. 가장 높이 뜨는 계단 안내까지 들어간다 */
const EXPLORE_H = 76;

function drawExploreBar() {
  const canRest = canSleep();
  const stairs = stairsHint();
  const label = farmActionLabel();
  const key = `${hotbarKey()}|${press.id}|${joystickVisible()}|${canRest}|${stairs}|${label}`;
  cached('explore', key, 0, BASE_H - EXPLORE_H, BASE_W, EXPLORE_H, () => paintExploreBar(canRest, stairs, label));
}

function paintExploreBar(canRest: boolean, stairs: string, label: string) {
  drawScrollDock();

  const hotX = joystickVisible() ? Math.max(JOY_W + 2, Math.round((BASE_W - HOTBAR_W) / 2)) : Math.round((BASE_W - HOTBAR_W) / 2);
  const hotY = BASE_H - HOTBAR_H;
  drawHotbar(hotX, hotY);

  const actY = hotY - BTN_H - 14; // 핫바 위 손에 든 물건 이름 줄 위
  // 행동 버튼(잠자기·말 걸기·공격·기다리기·밭일). 키(R 잠자기 · T 말 걸기 · F 공격 · 스페이스 기다리기 · E 밭일)도 그대로 쓴다.
  // 터치 화면은 글자 없이 그림만 있는 작은 버튼, PC는 글자가 있는 버튼이다
  // (2026-12-10에 PC에서는 버튼을 숨겼다가, 2026-12-12 사용자 요청으로 PC 버튼을 되살렸다)
  const items: [string, string, () => void, Parameters<typeof button>[5]][] = [
    ['talk', '말 걸기', talkButton, { icon: 'iconMessage', dark: true }],
    ['atk', '공격', attackButton, { icon: 'iconSwords', dark: true }],
    ['wait', '기다리기', waitButton, { icon: 'iconCheck', dark: true }],
  ];
  if (canRest) items.unshift(['sleep', '잠자기', sleep, { icon: 'iconStamina', dark: true }]);
  let rx = BASE_W - 26; // 두루마리 독 왼쪽
  const waitRight = rx - 2; // 기다리기 버튼 오른쪽 끝 (밭일 버튼을 그 밑에 붙인다)
  for (let i = items.length - 1; i >= 0; i--) {
    const [id, name, fn, base] = items[i];
    const label = TOUCH_UI ? '' : name;
    const o: Parameters<typeof button>[5] = TOUCH_UI ? base : { ...base, font: 7 as const };
    rx -= buttonWidth(label, o) + 2;
    button(id, rx, actY, label, fn, { ...o, quiet: true });
  }

  if (stairs) pillText(stairs, BASE_W - 28 - textWidth(stairs, 7), actY - BTN_H - 4, 7, INK);
  if (label) {
    // 기다리기 버튼 바로 밑, 오른쪽 끝을 맞춘다. 화면이 좁아 핫바와 겹치면 기다리기 버튼 위로 올린다
    const farmText = TOUCH_UI ? label : `${label} E`;
    const fw = buttonWidth(farmText, { font: 7 });
    const fx = waitRight - fw;
    const below = fx >= hotX + HOTBAR_W + 2;
    button('farm', fx, below ? actY + BTN_H + 1 : actY - BTN_H - 1, farmText, farmButton, { font: 7, dark: true, quiet: true });
  }
}

/** 지금 E(밭일 버튼)로 할 수 있는 일의 이름. 없으면 빈 문자열. 헤엄치는 중이거나 뒤틀린 몸이면 손일을 못 한다 */
function farmActionLabel(): string {
  if (pMonster() || tile[I(P.x, P.y)] === LAKE) return '';
  const horse = horseLabel();
  if (horse) return corpseActionLabel() ?? downedActionLabel() ?? horse;
  const dine = dineLabel();
  if (dine !== null) return dine;
  const tool = heldItemId(P);
  const labels: Record<string, string> = {
    hoe: '땅 갈기', wateringCan: tile[farmTarget(P)] === WELL ? '물 긷기' : '물 주기', seed: '씨 뿌리기', sickle: isDead(farmTarget(P)) ? '걷어내기' : '수확',
  };
  const debris = fieldDebris[tile[farmTarget(P)]];
  const relic = heldRelic();
  // 유물을 들었으면 그 유물의 쓰기 버튼, 시신을 들고 있으면 묻기/태우기/내려놓기 버튼, 호숫가면 낚시 버튼
  const carryLabel = corpseActionLabel() ?? downedActionLabel();
  const fishLabel = fishingActive()
    ? fishing.phase === 'bite'
      ? '당겨!'
      : fishing.phase === 'reel'
        ? '당기기'
        : fishing.phase === 'cast'
          ? '던지기'
          : '걷기'
    : fishingSpot() && bestRodOf(P) && (tile[farmTarget(P)] === LAKE || tile[farmTarget(P)] === RIVER || (!tool && !relic))
      ? '낚시'
      : '';
  const nearAni = animalNearP();
  const animalLabel = nearAni?.hasProduct
    ? (nearAni.kind === 'cow' ? '우유 짜기' : nearAni.kind === 'sheep' ? '양털 깎기' : '달걀 줍기')
    : '';
  const chopLabel = gatherLabelAhead(P);
  return carryLabel ?? (fishLabel || (relic ? RELICS[relic].useLabel : animalLabel || chopLabel || (debris && debris.tool === tool ? debris.action : tool ? labels[tool] : '')));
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
    button(it.id, x, BASE_H - BTN_H - 2 - row * (BTN_H + 2), it.label, it.fn, { ...it.o, dark: true, quiet: true });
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
  pillText(hint, left + 1, BASE_H - BTN_H - 2 - (row + 1) * (BTN_H + 2) + 6, 7, INK);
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
    pillText('투척 힘 (떼면 던짐)', gx - 12, gy - 9, 7, INK);
    return;
  }
  if (fishing.phase === 'bite') {
    pillText('!', sx - 2, sy - 16, 11, '#ffeb59');
    pillText('입질! 지금 E/클릭', Math.max(8, sx - 32), Math.max(26, sy - 26), 7, GOLD);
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
    pillText(title, Math.max(4, Math.round(BASE_W / 2 - textWidth(title, 7) / 2)), by + barBoxH + 16, 7, GOLD, BASE_W - 8);
  }
}

/** 지도 위 정보 전부 */
export function drawHud() {
  drawHpBars();
  if (!dialogOpen() && !panelOpen()) drawJoystick();
  drawClock();
  drawMinimap();
  drawObjective();
  drawOrderBar();
  drawFishingHud();
  if (CB) {
    drawCombatTargetCard();
    drawCombatPlayerCard();
    drawCombatBar();
    drawToast();
  } else {
    placePortraitOverlay('combatTarget', null, 0, 0, 0, 0);
    placePortraitOverlay('combatPlayer', null, 0, 0, 0, 0);
    if (!P.gone && !G.dead) {
      drawSelection();
      drawExploreBar();
    }
    drawToast();
  }
}
