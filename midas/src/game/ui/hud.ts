// 지도 위에 늘 떠 있는 것들 (320×180 기준 좌표).
//   왼쪽 위: 날짜·시각·기온          오른쪽 위: 현재 목표 (꼬리표)
//   위 가운데: 전투 순서 표시줄 (전투 중에만)
//   유닛 머리 위: 체력바
//   왼쪽 아래: 최근 기록 몇 줄 (잠깐 떴다 사라짐)   고른 유닛 정보 (왼쪽 위 아래)
//   아래: 탐험 중 [메뉴] … [말 걸기][공격][기다리기] / 전투 중 공격·행동 버튼과 [턴 종료]

import { outOfSight } from '../map/cellars';
import { watchFoes } from '../village/southwestPosts';
import { eternalHint } from '../village/eternal';
import { dungeonHint } from '../village/hallDungeon';
import { signNear } from '../rules/wayfinding';
import { southwestHint } from '../village/southwest';
import { G } from '../core/state';
import { dayOf, dayStr, hourOf, seasonOf, tempAt, type Season } from '../core/time';
import type { Foe, LimbName, Person } from '../core/types';
import { type Attack, attacksOf, playerSelfActions } from '../combat/attacks';
import { fightLine } from '../combat/rowDuel';
import { CB, type Fighter, isPlayerTurn } from '../combat/combat';
import { aimKind, aimValid, canUse, cancelPending, chooseAction, confirmAim, currentAim } from '../combat/combatInput';
import { B, I, OUTDOOR_H, W, bidA, stairWay, tile } from '../map/map';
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
import { askGiveUpTrip, canGiveUpTrip } from '../player/giveUpTrip';
import { staminaCap } from '../player/limbLoss';
import { tieredName } from '../rules/tools';
import { gearIcon } from '../rules/gearStages';
import { canJoinFight, canWatchFight, joinFight, openFightWatch } from './fightWatch';
import { BASE_H, BASE_W, cam, ctx, fingerDots, smallDots } from '../render/screen';
import { MINIMAP_SEASON_COLORS } from '../render/seasons';
import { BODY_LEFT, drawBodyPic } from './bodyLeft';
import { bubbleReason } from '../render/moments';
import { awareOf } from '../village/awareness';
import { foeSprite, personSprite, playerMonsterSprite } from '../render/sprites';
import { openTownMap } from './townMap';
import { PLAYER_CARRIER } from '../village/downedHelp';
import { drawnPos } from '../render/render';
import { PARTS, lostParts } from '../units/body';
import { type Unit, attitudeOf, isFoeUnit } from '../units/awareness';
import { who, MAT_COLOR } from '../units/people';
import { houseName } from '../village/economy';
import { houseEconomySummary, npcWorkSummary } from '../village/farmEconomy';
import { animalNearP } from '../village/livestock';
import { pocketCashOf } from '../village/storage';
import { corners, nine, oldArt, sprite } from './assets';
import { addHit, press } from './hits';
import { cached } from './hudCache';
import { logLines, spoken, TALK_MS, toastLines } from './log';
import { hungryArm } from './objective';
import { materialPower, plainMat } from '../rules/materials';
import { dialogOpen, say } from './choice';
import { attackButton, farmButton, talkButton, waitButton } from './input';
import { JOY_W, drawJoystick, joystickVisible } from './joystick';
import { openBag, openChronicle, openLog, openMenu, openObjectives, openStats, openTextPanel, panelOpen } from './panels';
import { endingOpen } from './endings';
import { DIM, GOLD, INK, clip, clipRect, lineH, text, textWidth, wrap } from './text';
import { WATCH_SPEEDS, canZoomEye, followed, leaveClose, lookingClose, openRoom, setWatchSpeed, toggleFollow, toggleWatchStop, viewSpot, watchFloors, watchSpeed, watchTitle, watching, zoomEye } from './watchMode';
import { chronicleIdOf } from './watchNews';
import { involvedLines } from '../village/chronicle';
import { BTN_H, button, buttonWidth } from './widgets';
import { bodyGrade, bodyName, carriedBody, ladenWith } from '../player/bodyCarry';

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

// ───────── 왼쪽 위: 날짜·시각 (배부름·기력은 오른쪽에 위아래 두 줄) ─────────
// 창틀·아이콘·막대는 옛 그림, 글씨만 새 글꼴이다 (ui/assets.ts oldArt)
let clockRightX = 140;
const CLOCK_H = 22;
const GAUGE_W = 28;

function drawClock() {
  const h = hourOf();
  const t = tempAt(h);
  const hh = String(Math.floor(h)).padStart(2, '0');
  const mm = String(G.mins % 60).padStart(2, '0');
  const date = dayStr(dayOf()).replace(/^미다스 \d+년 /, '');
  const line1 = `${date} ${hh}:${mm}`;
  const line2 = `${seasonOf(dayOf())} · ${G.weather} · ${t}℃`;
  const showStam = !P.gone && !CB && !G.dead;
  const textMaxW = Math.max(textWidth(line1, 7), textWidth(line2, 7));
  const numW = Math.max(...[P.stamina, P.full].map((v) => textWidth(String(Math.ceil(v)), 7)));
  const boxW = textMaxW + (showStam ? 4 + 9 + GAUGE_W + 2 + numW + 4 : 0) + 10;
  clockRightX = 1 + boxW;
  cached('clock', `${line1}|${line2}|${showStam}|${P.stamina}|${staminaCap(P)}|${P.full}`, 0, 0, boxW + 4, CLOCK_H + 2, () => oldArt(() => {
    nine('panel', 1, 1, boxW, CLOCK_H);
    text(line1, 6, 4, 7, INK, SHADOW);
    text(line2, 6, 12, 7, t <= 0 ? '#8ab8ff' : INK, SHADOW);
    if (showStam) {
      const gx = 6 + textMaxW + 4, cap = staminaCap(P), r = P.stamina / cap;
      drawGauge(gx, 5, 'iconFood', P.full, FULL_MAX, P.full > 50 ? 'hpFillBlue' : P.full > 30 ? 'hpFillYellow' : 'hpFillRed');
      drawGauge(gx, 13, 'iconStamina', P.stamina, cap, r > 0.5 ? 'hpFillGreen' : r > 0.2 ? 'hpFillYellow' : 'hpFillRed');
      addHit('hud-top-stats', 1, 1, boxW, CLOCK_H, openStats);
    }
  }));
}

// ───────── 배부름(player/hunger.ts)·기력(player/stamina.ts) 막대 ─────────
/** 한 줄에 아이콘, 막대, 숫자 */
function drawGauge(x: number, y: number, icon: 'iconFood' | 'iconStamina', value: number, max: number, fill: 'hpFillBlue' | 'hpFillGreen' | 'hpFillYellow' | 'hpFillRed') {
  sprite(icon, x, y - 2);
  nine('hpFrame', x + 9, y, GAUGE_W, 4);
  const fw = Math.round((GAUGE_W - 4) * Math.max(0, Math.min(1, value / max)));
  if (fw) sprite(fill, x + 11, y + 1, fw, 2);
  text(String(Math.ceil(value)), x + 9 + GAUGE_W + 2, y - 1, 7, INK, SHADOW);
}

// ───────── 오른쪽 상단 맨 위: 둥근 액자 미니맵 + 현재 목표 ─────────
const MINIMAP_SIZE = 50;
const MINIMAP_VIEW = 42;
const MINIMAP_SPAN = 84; // 미니맵에 보이는 타일 폭 (주변 84×84칸)
let mmCanvas: HTMLCanvasElement | null = null;
let mmSeason: Season | null = null;
let mmBuildings = -1;

function ensureMinimapTerrain(): HTMLCanvasElement {
  const s = seasonOf(dayOf());
  if (mmCanvas && mmSeason === s && mmBuildings === B.length) return mmCanvas;
  mmSeason = s;
  mmBuildings = B.length;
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
  return mmCanvas;
}

/** 미니맵에 찍히는 것(주인공·가축·주민·적)의 자리를 한 숫자로 뭉친 값. 누가 한 칸이라도 옮기면 달라진다 */
function minimapDots(): number {
  const [vx, vy] = viewSpot();
  let h = vy * W + vx;
  const add = (v: number) => { h = (Math.imul(h, 31) + v) | 0; };
  for (const a of G.animals) add(a.y * W + a.x);
  for (const n of G.npcs) add(n.y * W + n.x);
  for (const f of [...G.foes, ...watchFoes()]) add(outOfSight(f) ? -1 : f.y * W + f.x);
  return h;
}

function drawMinimap() {
  // G.tick: 직업·축사·공사처럼 자리 말고 바뀌는 것은 턴마다 한 번 본다
  cached('minimap', `${G.tick}|${G.mins}|${minimapDots()}|${B.length}|${G.barns.length}|${watching() ? cam.cell : ''}`, BASE_W - MINIMAP_SIZE - 2, 2, MINIMAP_SIZE, MINIMAP_SIZE, paintMinimap);
}

function paintMinimap() {
  const mx = BASE_W - MINIMAP_SIZE - 2;
  const my = 2;
  const vx = mx + Math.floor((MINIMAP_SIZE - MINIMAP_VIEW) / 2);
  const vy = my + Math.floor((MINIMAP_SIZE - MINIMAP_VIEW) / 2);
  const ter = ensureMinimapTerrain();
  const pOut = viewSpot();
  const sx = Math.max(0, Math.min(W - MINIMAP_SPAN, pOut[0] - Math.floor(MINIMAP_SPAN / 2)));
  const sy = Math.max(0, Math.min(OUTDOOR_H - MINIMAP_SPAN, pOut[1] - Math.floor(MINIMAP_SPAN / 2)));

  // 팔각 나무 액자 안쪽 모양에 맞춰 자른다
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
  for (const f of [...G.foes, ...watchFoes()]) {
    if (f.hidden || f.y >= OUTDOOR_H) continue;
    const dx = Math.round((f.x - sx) * scale);
    const dy = Math.round((f.y - sy) * scale);
    if (dx < 0 || dy < 0 || dx >= MINIMAP_VIEW || dy >= MINIMAP_VIEW) continue;
    ctx.fillStyle = '#ff4a4a';
    ctx.fillRect(vx + dx, vy + dy, 1, 1);
  }
  if (watching()) {
    // 관전 모드: 주인공 점 대신 지금 화면에 보이는 네모
    const w = Math.round((BASE_W / cam.cell) * scale), h = Math.round((BASE_H / cam.cell) * scale);
    ctx.strokeStyle = '#ffe24d';
    ctx.lineWidth = 1;
    ctx.strokeRect(vx + Math.round((pOut[0] - sx) * scale - w / 2) + 0.5, vy + Math.round((pOut[1] - sy) * scale - h / 2) + 0.5, w - 1, h - 1);
    ctx.restore();
    nine('minimapFrame', mx, my, MINIMAP_SIZE, MINIMAP_SIZE);
    addHit('minimap', mx, my, MINIMAP_SIZE, MINIMAP_SIZE, openTownMap);
    return;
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
  if (G.dead || watching()) return;
  if (CB) return paintObjective();
  cached('objective', String(!!hungryArm()), BASE_W - 90, MINIMAP_SIZE + 2, 90, 32, paintObjective);
}

function paintObjective() {
  const label = '목표';
  const w = textWidth(label, 7) + 24;
  const x = CB ? 3 : BASE_W - 2 - Math.round((MINIMAP_SIZE + w) / 2);
  const y = CB ? 64 : MINIMAP_SIZE + 4;
  darkBox(x, y, w, 16);
  sprite('iconScroll', x + 5, y + 4);
  text(label, x + 20, y + 4, 7, INK);
  addHit('objective', x, y, w, 16, openObjectives);
  if (!CB && hungryArm()) {
    const hint = '오른팔 먹이';
    const hintW = textWidth(hint, 7) + 8;
    const hx = BASE_W - 2 - Math.round((MINIMAP_SIZE + hintW) / 2);
    darkBox(hx, y + 17, hintW, 11);
    text(hint, hx + 4, y + 19, 7, GOLD);
    addHit('objective-arm', hx, y + 17, hintW, 11, openObjectives);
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

/** bearer = 이 사람을 머리 위로 들고 가는 사람. 막대는 들린 몸 위에 띄운다 */
function hpBar(u: Person | Foe, friendly: boolean, bearer?: Person) {
  const S = cam.cell;
  const d = drawnPos(bearer ?? u); // 걸어가는 중이면 그려진 자리를 따라간다
  const X = Math.round((d.x - cam.camX) * S) - cam.ox;
  const Y = Math.round((d.y - cam.camY) * S) - cam.oy;
  if (X < -S || Y < -S || X > BASE_W || Y > BASE_H) return;
  // 칸이 작아도(확대 1) 읽을 수 있게 막대는 최소 12픽셀. 머리 위(칸 위 4픽셀)에 둔다
  const bw = Math.max(12, S - 2);
  const bx = Math.round(X + S / 2 - bw / 2);
  const mine = u === P;
  const look = 'kind' in u ? foeSprite(u) : mine && pMonster() ? null : personSprite(u, mine);
  // 새 사람 그림은 한 칸 반 키라 막대를 더 올린다. 투구나 모자를 쓴 사람은 조금 더
  const by = Y - 5 - (bearer && look?.doll ? 16 : look?.beast ? Math.max(0, (look.foot - look.top - 15) / 2) : look?.doll ? (mine ? 6 : 8) : mine && look?.cell ? 6 : 0) * cam.zoom;
  const fw = Math.max(0, Math.round((bw - 4) * hpOf(u)));
  oldArt(() => {
    nine('hpFrame', bx, by, bw, 4);
    if (fw) sprite(friendly ? 'hpFillGreen' : 'hpFillRed', bx + 2, by + 1, fw, 2);
  });
}

export function drawHpBars() {
  if (CB) {
    for (const f of CB.fighters) if (!f.dead && !f.fled) hpBar(f.ref, f.side === 'p');
    return;
  }
  // 탐험 중: 다친 것만 머리 위에 표시 (주인공은 초록 막대)
  // 사람을 머리 위로 든 이의 막대는 들린 몸을 가리므로 그리지 않고, 들린 사람의 막대만 그 위에 띄운다
  const lifted = G.npcs.filter((n) => n.carriedBy !== undefined);
  const bearing = new Set(lifted.map((n) => n.carriedBy));
  if (!P.gone && !G.dead && hpOf(P) < 1 && !ladenWith()) hpBar(P, true);
  for (const n of G.npcs) if (hpOf(n) < 1 && !bearing.has(n.id)) hpBar(n, attitudeOf(n) !== '적대', n.carriedBy === undefined ? undefined : n.carriedBy === PLAYER_CARRIER ? P : G.npcs.find((o) => o.id === n.carriedBy));
}

// ───────── 미니맵 왼쪽 맨 위: 스치는 말과 방금 한 행동의 결과 (ui/log.ts) ─────────
function drawToast() {
  if (dialogOpen()) return; // 대화창이 떠 있으면 숨긴다
  const now = performance.now();
  const recent = toastLines(logLines, now, spoken);
  if (!recent.length) return;
  const rightEdge = BASE_W - MINIMAP_SIZE - 4;
  const leftLimit = CB ? 118 : G.sel ? Math.max(clockRightX + 4, 184) : clockRightX + 4;
  const maxW = Math.max(64, rightEdge - leftLimit - 12);
  const maxLines = CB ? 2 : 4;
  const lines: { s: string; left: number }[] = [];
  for (let i = recent.length - 1; i >= 0; i--) {
    const l = recent[i];
    const wrapped = wrap(l.t, 7, maxW).slice(0, maxLines);
    if (lines.length && lines.length + wrapped.length > maxLines) break;
    const left = (l.kind === 'talk' ? TALK_MS : 4500) - (now - l.at);
    lines.unshift(...wrapped.map((s) => ({ s, left })));
  }
  const lh = lineH(7) + 3;
  let y = CB ? 27 : 3;
  for (const l of lines) {
    const a = Math.min(1, Math.max(0, l.left / 800));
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
/** 몸 그림 왼쪽에 두 줄로 적는 이름표 */
const BODY_LABEL = ['남은', '신체'], BODY_LABEL_W = 19;
/** 남은 몸: 잃은 부위는 테두리만, 재질로 굳어 못 쓰는 부위는 재질 색으로 보인다 (ui/bodyLeft.ts) */
function drawBodyLeft(n: Npc, x: number, y: number) {
  BODY_LABEL.forEach((s, i) => text(s, x - BODY_LABEL_W, y + BODY_LEFT.h / 2 - 9 + i * 9, 7, DIM));
  const lost = lostParts(n.body).filter((p) => p !== '머리' && p !== '몸통');
  const hard = (Object.keys(n.body.trans ?? {}) as LimbName[]).filter((p) => n.body.trans![p] && !lost.includes(p));
  drawBodyPic(x, y, lost, hard, MAT_COLOR[plainMat(n.mat)] ?? [200, 200, 200]);
}

const REASON = '#ffc9a3'; // 말풍선이 뜬 까닭
function drawSelection() {
  const u = G.sel as Unit | null;
  if (!u || CB) return;
  const x = 3;
  const y = 25;
  const W = 178;
  // 말풍선이 뜬 까닭, 하는 일, 재질만 보인다. 기분·겪은 일·위험·태도는 [정보](ui/recordPanel.ts), 집안 형편은 [사정]에 있다
  const npc = isFoeUnit(u) ? null : u;
  const hasHome = !!npc && !!npc.home && !npc.home.visitor;
  const hSum = hasHome ? houseEconomySummary(npc.home) : null;
  const workNote = npc ? npcWorkSummary(npc) : '';
  const watch = watching();
  // 고른 주민 카드는 말을 건 적이 없어도 이름을 보여 준다
  const name = isFoeUnit(u) ? (u.origin ? `${u.origin}이었던 것` : u.name) : u.isPlayer ? who(u) : u.name;
  const recW = Math.max(30, buttonWidth('정보', { dark: true }));
  const houseW = hSum && npc ? Math.max(30, buttonWidth('사정', { dark: true })) : 0;
  const recX = hSum && npc ? x + W - houseW - recW - 6 : x + W - recW - 3;
  // 이름 옆에 직업. 자리가 모자라면 다음 줄로 내린다
  const nameRoom = Math.max(24, recX - (x + 6) - 4), job = npc ? npc.job : '';
  const jobX = x + 6 + textWidth(name, 9) + 5, jobBeside = jobX + textWidth(job, 7) <= x + 6 + nameRoom;
  const mat = isFoeUnit(u) ? u.mat : u.mat || '아직 모름';
  const textW = W - 12 - (npc ? BODY_LEFT.w + 4 + BODY_LABEL_W : 0);
  const reason = npc && (watch || awareOf(npc.x, npc.y, 'sight') === 'seen') ? bubbleReason(npc, G.mins) : '';
  const rows = [
    ...(job && !jobBeside ? [{ s: job, c: DIM }] : []),
    ...(reason ? wrap(reason, 7, textW).slice(0, 5).map((s) => ({ s, c: REASON })) : []),
    ...wrap(isFoeUnit(u) ? u.desc : `지금: ${u.label ?? ''}`, 7, textW).slice(0, 2).map((s) => ({ s, c: INK })),
    ...(mat ? wrap(`재질: ${mat}`, 7, textW).slice(0, 2).map((s) => ({ s, c: GOLD })) : []),
    ...(npc ? [{ s: `싸움: ${fightLine(npc)}`, c: DIM }] : []),
    ...(npc ? wrap(materialPower(npc.mat), 7, textW).slice(0, 2).map((s) => ({ s, c: DIM })) : []),
  ];
  const H = Math.max(21 + rows.length * 9, npc ? 21 + BODY_LEFT.h + 3 : 0);
  darkBox(x, y, W, H);
  clipRect(x + 2, y + 2, W - 4, H - 4, () => {
    text(clip(name, 9, nameRoom), x + 6, y + 4, 9, GOLD);
    if (job && jobBeside) text(job, jobX, y + 6, 7, DIM);
    rows.forEach((r, i) => text(r.s, x + 6, y + 18 + i * 9, 7, r.c));
    if (npc) drawBodyLeft(npc, x + W - BODY_LEFT.w - 4, y + H - BODY_LEFT.h - 3);
  });
  addHit('sel-info', x, y, W, H, () => (G.sel = null));
  const big = watch && smallDots(), h = big ? watchBtnH() : undefined; // 세로로 든 휴대폰: 카드 안의 작은 단추도 아래 줄에 크게 놓는다
  if (!big) button('sel-rec', recX, y + 2, '정보', () => openRecord(u as Npc | Foe), { dark: true }, recW);
  let followW = watch ? button('sel-follow', x + 3, y + H + 2, '따라가기', () => toggleFollow(u), { on: followed() === u, quiet: true, h }) + 2 : 0;
  if (big) followW += button('sel-rec', x + 3 + followW, y + H + 2, '정보', () => openRecord(u as Npc | Foe), { h }, 42) + 2;
  // 의뢰 나온 일행이 맞붙어 있으면 이미 치른 판을 지금 시각만큼 보여 준다 (ui/fightWatch.ts)
  if (canWatchFight(u)) followW += button('sel-fight', x + 3 + followW, y + H + 2, '구경한다', () => openFightWatch(u), { h: smallDots() ? watchBtnH() : undefined }) + 2;
  if (canJoinFight(u)) followW += button('sel-fight-join', x + 3 + followW, y + H + 2, '끼어든다', () => joinFight(u), { h: smallDots() ? watchBtnH() : undefined }) + 2;
  // 관전: 이 사람이 얽힌 일과 그 원인 (village/chronicle.ts involvedLines)
  const told = watch ? chronicleIdOf(u) : undefined;
  if (told !== undefined) {
    followW += button('sel-story', x + 3 + followW, y + H + 2, '얽힌 일', () => openTextPanel(`${name} · 얽힌 일`, involvedLines(told)), { quiet: true, h }) + 2;
  }
  if (npc && devViewEnabled()) {
    // 개발 서버에서만: 이 사람의 속 (ui/devView.ts). 카드 아래에 붙인다
    button('sel-dev', x + 3 + followW, y + H + 2, '속', openDevView, { dark: true, h }, Math.max(30, buttonWidth('속', { dark: true })));
  }
  if (hSum && npc) {
    const [hx, hy] = big ? [x + 3, y + H + h! + 4] : [x + W - houseW - 3, y + 2];
    button('sel-house', hx, hy, '사정', () => {
      const wLine = workNote ? `\n오늘 한 일: ${workNote}` : '';
      const purse = `품 ${pocketCashOf(npc)}닢${npc.home.hunger > 0 ? ` · 굶음(${npc.home.hunger})` : ''}\n`;
      say(`${houseName(npc.home)} 집 사정`, purse + hSum.lines.join('\n') + wLine);
    }, { dark: true, h }, big ? 42 : houseW);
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
/** 핫바 판: 18점 칸 열하나(물건 10 + 가방)를 빈틈없이 붙이고 얇은 틀을 두른다 */
const HOTBAR_STEP = 18;
const HOTBAR_EDGE = 3; // 판 테두리 굵기
const HOTBAR_W = (HOTBAR_SLOTS + 1) * HOTBAR_STEP + HOTBAR_EDGE * 2;
const HOTBAR_H = HOTBAR_STEP + HOTBAR_EDGE * 2;

/**
 * 아이템 칸 줄 (핫바). 1~10칸(물건이든 끼운 유물이든) + [가방 I] 칸. 칸을 누르거나 숫자 키로 고른다.
 * (x, y)는 판의 왼쪽 위. 돌려주는 값은 줄의 오른쪽 끝 x
 */
function drawHotbar(x: number, y: number): number {
  const S = HOTBAR_STEP;
  const slots = HOTBAR_SLOTS;
  nine('hotbarPanel', x, y, HOTBAR_W, HOTBAR_H);
  const slotX = (i: number) => x + HOTBAR_EDGE + i * HOTBAR_STEP;
  y += HOTBAR_EDGE;
  for (let i = 0; i < slots; i++) {
    const sx = slotX(i);
    nine('hotbarSlot', sx, y, S, S);
    let n = 0;
    let showN = false;
    let empty = false;
    const relicId = relicOfSlot(P.inv[i]);
    if (!relicId) {
      const item = P.inv[i];
      if (item && !slotEmpty(item)) {
        drawItemIcon(gearIcon(P, item.id), sx + 5, y + 5);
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
        drawItemIcon(id, sx + 5, y + 5);
        ctx.globalAlpha = 1;
        showN = id === 'dew' || id === 'wand'; // 병 수, 남은 번개 수
      }
    }
    if (showN) text(String(n), sx + S - textWidth(String(n), 7), y + S - 9, 7, empty ? DIM : INK, SHADOW);
    addHit(`slot-${i}`, sx, y, S, S, () => { P.hand = i; });
  }
  // 고른 칸의 꺾쇠는 옆 칸에 가리지 않게 칸을 다 그린 뒤에 얹는다
  if (P.hand >= 0 && P.hand < slots) nine('selectGreen', slotX(P.hand) - 1, y - 1, S + 2, S + 2);
  // 소지품 빠른 칸 (가방에 든 물건 표시 + 클릭 시 소지품 창 열기)
  const bx = slotX(slots);
  nine('hotbarSlot', bx, y, S, S);
  const extra = P.inv.slice(BAG_FIRST).filter((it) => it.n > 0);
  const topExtra = extra[extra.length - 1];
  const extraTotal = extra.reduce((s, it) => s + it.n, 0);
  if (topExtra) drawItemIcon(gearIcon(P, topExtra.id), bx + 5, y + 5);
  else sprite('iconBag', bx + 5, y + 5);
  if (extraTotal > 0) {
    const cnt = extraTotal > 99 ? '99+' : String(extraTotal);
    text(cnt, bx + S - textWidth(cnt, 7), y + S - 9, 7, GOLD, SHADOW);
  }
  addHit('slot-bag', bx, y, S, S, openBag);
  // 손에 든 것의 이름 (줄 위에)
  const carried = carriedName();
  const relic = heldRelic();
  const held = heldItemId(P) && !slotEmpty(P.inv[P.hand]) ? P.inv[P.hand] : null;
  let name = '';
  if (carried) name = `운반 중: ${carried}`;
  else if (relic) name = `${RELICS[relic].name} (${RELICS[relic].grade})`;
  else if (held) name = (held.id === 'seed' ? '씨앗' : tieredName(P, held.id)) + (held.id === 'wateringCan' && !P.endlessCan ? ` ${P.canWater}/${CAN_CAPACITY}` : '');
  if (name) pillText(carried ? name : `${slotKey(P.hand)} ${name}`, x + 2, y - 16, 7, carried ? GOLD : INK);
  return x + HOTBAR_W;
}

/** 오른쪽 아래에 세로로 선 단추 다섯: 메뉴·지도·기록·내 정보·소지품 */
const DOCK_W = 20, DOCK_STEP = 18;
function drawDock() {
  const dx = BASE_W - DOCK_W;
  const dy = BASE_H - DOCK_STEP * 5;
  const quick: { id: string; icon: 'iconGear' | 'iconMapScroll' | 'iconBook' | 'iconBody' | 'iconBag'; fn: () => void }[] = [
    { id: 'dock-menu', icon: 'iconGear', fn: openMenu },
    { id: 'dock-map', icon: 'iconMapScroll', fn: openTownMap },
    { id: 'dock-log', icon: 'iconBook', fn: openLog },
    { id: 'dock-stats', icon: 'iconBody', fn: openStats },
    { id: 'dock-bag', icon: 'iconBag', fn: openBag },
  ];
  quick.forEach((q, i) => {
    const y = dy + i * DOCK_STEP;
    nine(press.id === q.id ? 'buttonDown' : 'button', dx, y, DOCK_W, DOCK_STEP);
    sprite(q.icon, dx + 6, y + 5);
    addHit(q.id, dx, y, DOCK_W, DOCK_STEP, q.fn);
  });
}

/** 관전 모드 단추의 높이 (기준 점) */
const watchBtnH = () => (smallDots() ? Math.ceil(fingerDots(36)) : BTN_H);

/** 관전 모드의 단추: 가까이·멀리·지도·연대기·메뉴, 그 왼쪽에 멈춤·1배·3배·10배 (ui/watchMode.ts). 자리와 크기는 drawDock과 같고, 세로로 든 휴대폰에서는 손끝만 하게 키운다 */
function drawWatchDock() {
  const big = smallDots(), h = watchBtnH(), dockW = big ? Math.ceil(fingerDots(42)) : DOCK_W, step = big ? h + 3 : DOCK_STEP;
  const x = BASE_W - dockW, top = BASE_H - step * 5;
  const zoom = (id: string, label: string, i: number, by: number) =>
    button(id, x, top + i * step, label, () => zoomEye(by), { disabled: !canZoomEye(by), quiet: true, h }, dockW);
  zoom('watch-in', '+', 0, 1);
  zoom('watch-out', '-', 1, -1);
  button('dock-map', x, top + 2 * step, '', openTownMap, { icon: 'iconMapScroll', quiet: true, h }, dockW);
  button('dock-log', x, top + 3 * step, '', openChronicle, { icon: 'iconBook', quiet: true, h }, dockW);
  button('dock-menu', x, top + 4 * step, '', openMenu, { icon: 'iconGear', quiet: true, h }, dockW);
  const speeds = [
    { id: 'watch-stop', label: '멈춤', on: watchSpeed() === 0, fn: toggleWatchStop },
    ...WATCH_SPEEDS.map((n) => ({ id: `watch-x${n}`, label: `${n}배`, on: watchSpeed() === n, fn: () => setWatchSpeed(n) })),
  ];
  const w = Math.max(big ? Math.ceil(fingerDots(44)) : 0, ...speeds.map((s) => buttonWidth(s.label, { font: 7 })));
  speeds.forEach((s, i) => button(s.id, x - 2 - (speeds.length - i) * (w + 1), top + 4 * step, s.label, s.fn, { font: 7, on: s.on, quiet: true, h }, w));
  // 왼쪽 아래: 따라가거나 집 안을 보는 동안 바깥으로 물러나는 [닫기]와 그 집의 층들
  if (!lookingClose()) return;
  const y = top + (big ? 3 : 4) * step; // 세로 화면은 좁아 빠르기 단추 위에 둔다
  pillText(watchTitle(), 4, y - 13, 7, GOLD, 120);
  let bx = 3 + button('watch-back', 3, y, '닫기', leaveClose, { font: 7, quiet: true, h, minW: big ? w : 0 }) + 2;
  for (const f of watchFloors()) bx += button(`watch-floor-${f.label}`, bx, y, f.label, () => openRoom(f.cell), { font: 7, on: f.on, quiet: true, h, minW: big ? w : 0 }) + 1;
}

/**
 * 계단 안내: 2층 계단의 첫 단이나 지하실 문의 사다리 칸(또는 그 바로 아래 칸)에 서면 '왼쪽으로 걸으면 2층'처럼,
 * 지하·2층 방의 계단에 서면 '○쪽으로 걸으면 1층'을 띄운다. 어느 쪽으로 걸을지는 map.ts stairWay가 안다
 */
function stairsHint(): string {
  const thing = dungeonHint() || eternalHint() || southwestHint(); // 회관의 레버·비밀 벽, 던전의 궤짝 (village/hallDungeon.ts)
  if (thing) return thing;
  if (signNear(P)?.kind === 'quest') return '말 걸기: 의뢰 게시판';
  const pb = bidA[I(P.x, P.y)];
  const b = pb >= 0 ? B[pb] : undefined;
  if (!b) return '';
  for (const [r, where] of [[b.upper, '2층'], [b.cellar, '지하']] as const) {
    if (!r) continue;
    const [sx, sy] = r.stairs, [ex, ey] = r.exit;
    const way = (x: number, y: number, plain: string) => { const w = stairWay.get(I(x, y)); return w ? (w[0][0] < 0 ? '왼쪽으로' : '오른쪽으로') : plain; };
    if (P.x === sx && P.y === sy) return `${way(sx, sy, '위로')} 걸으면 ${where}`;
    if (P.x === sx && P.y === sy + 1 && r === b.cellar) return `위로 걸으면 ${where}`;
    if (P.x === ex && P.y === ey) return `${way(ex, ey, '아래로')} 걸으면 1층`;
  }
  return '';
}

/** 들고 있는 시신이나 굳은 몸의 이름. 없으면 빈 글 */
function carriedName(): string {
  const corpse = carriedCorpse(), body = carriedBody();
  return corpse ? corpseName(corpse) : body ? bodyName(bodyGrade(body)!) : '';
}

/** 핫바 모양을 바꾸는 값 모두: 물건과 수, 유물의 남은 횟수, 고른 칸, 물뿌리개 물, 연장 단계, 업은 시신 */
function hotbarKey(): string {
  const inv = P.inv.map((it) => {
    const relic = relicOfSlot(it);
    return `${it?.id}:${it?.n}${relic ? `:${RELICS[relic]?.count()}` : ''}`;
  }).join(',');
  return `${inv}|${P.hand}|${P.canWater}|${P.endlessCan}|${JSON.stringify(P.toolTier)}|${JSON.stringify(P.weaponTier)}|${carriedName()}`;
}

/** 아래 띠(세로 단추·핫바·행동 버튼) 높이. 세로 단추 다섯과 가장 높이 뜨는 계단 안내까지 들어간다 */
const EXPLORE_H = 96;

function drawExploreBar() {
  const canRest = canSleep();
  const canReturn = canGiveUpTrip();
  const stairs = stairsHint();
  const label = farmActionLabel();
  const key = `${hotbarKey()}|${press.id}|${joystickVisible()}|${canRest}|${canReturn}|${stairs}|${label}`;
  cached('explore', key, 0, BASE_H - EXPLORE_H, BASE_W, EXPLORE_H, () => paintExploreBar(canRest, canReturn, stairs, label));
}

function paintExploreBar(canRest: boolean, canReturn: boolean, stairs: string, label: string) {
  drawDock();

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
    ['wait', '기다리기', waitButton, { icon: 'iconSkip', dark: true }],
  ];
  if (canRest) items.unshift(['sleep', '잠자기', sleep, { icon: 'iconSleep', dark: true }]);
  if (canReturn) items.unshift(['give-up-trip', '원정 포기', askGiveUpTrip, { dark: true }]);
  let rx = BASE_W - DOCK_W - 1; // 세로 단추 왼쪽
  const waitRight = rx - 2; // 기다리기 버튼 오른쪽 끝 (밭일 버튼을 그 밑에 붙인다)
  for (let i = items.length - 1; i >= 0; i--) {
    const [id, name, fn, base] = items[i];
    const label = TOUCH_UI && base?.icon ? '' : name;
    const o: Parameters<typeof button>[5] = label ? { ...base, font: 7 as const } : base;
    rx -= buttonWidth(label, o) + 2;
    button(id, rx, actY, label, fn, { ...o, quiet: true });
  }

  if (stairs) pillText(stairs, waitRight - textWidth(stairs, 7), actY - BTN_H - 13, 7, INK);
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
  const carryLabel = corpseActionLabel() ?? downedActionLabel() ?? (carriedBody() ? '굳은 몸 내려놓기' : null);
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
    : `이동 ${cb.movesLeft}칸 남음 · 파란 칸을 눌러 걷기, 적을 눌러 겨냥${P.arm ? ` · 배부름 ${Math.ceil(P.full)}` : ''}`;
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
    darkBox(gx, gy, 36, 9);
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
    const bx = Math.round(BASE_W / 2) - 22;
    const by = 28;
    nine('panel', bx, by, 44, barBoxH + 14);
    const trackX = bx + 7;
    const trackY = by + 7;
    const trackH = barBoxH;
    // 물기둥 배경
    ctx.fillStyle = '#1b3554';
    ctx.fillRect(trackX, trackY, 18, trackH);
    ctx.fillStyle = '#31628f';
    ctx.fillRect(trackX + 1, trackY + 1, 16, trackH - 2);
    // 초록 막대 (barY는 0=아래 .. 100=위)
    const barTop = trackY + Math.round(trackH - ((fishing.barY + fishing.rod.barH) / 100) * trackH);
    const barPxH = Math.max(4, Math.round((fishing.rod.barH / 100) * trackH));
    const hitFish = fishing.fishY >= fishing.barY - 3 && fishing.fishY <= fishing.barY + fishing.rod.barH + 3;
    ctx.fillStyle = hitFish ? '#77eb5d' : '#4fa84b';
    ctx.fillRect(trackX + 1, barTop, 16, barPxH);
    // 보물 상자
    if (fishing.treasure && !fishing.treasure.got) {
      const ty = trackY + Math.round(trackH - (fishing.treasure.y / 100) * trackH) - 3;
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(trackX + 6, ty, 6, 6);
      ctx.fillStyle = '#ffe585';
      ctx.fillRect(trackX + 8, ty + 2, 2, 2);
    }
    // 물고기 위치
    const fy = trackY + Math.round(trackH - (fishing.fishY / 100) * trackH) - 4;
    drawItemIcon(fishing.fish.id, trackX + 5, fy);
    // 오른쪽 포획 진행 게이지
    const pxX = bx + 28;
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
    } else if (watching()) {
      drawSelection();
      drawWatchDock();
    }
    drawToast();
  }
}
