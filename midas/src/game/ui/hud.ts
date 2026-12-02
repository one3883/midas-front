// 지도 위에 늘 떠 있는 것들 (320×180 기준 좌표).
//   왼쪽 위: 날짜·시각·기온          오른쪽 위: 현재 목표 (꼬리표)
//   위 가운데: 전투 순서 표시줄 (전투 중에만)
//   유닛 머리 위: 체력바
//   왼쪽 아래: 최근 기록 몇 줄 (잠깐 떴다 사라짐)   고른 유닛 정보 (왼쪽 위 아래)
//   아래: 탐험 중 [메뉴] … [말 걸기][공격][기다리기] / 전투 중 공격·행동 버튼과 [턴 종료]

import { G } from '../core/state';
import { dayOf, dayStr, hourOf, seasonOf, tempAt } from '../core/time';
import type { Foe, Person } from '../core/types';
import { type Attack, attacksOf, playerSelfActions } from '../combat/attacks';
import { CB, type Fighter, isPlayerTurn } from '../combat/combat';
import { chooseAction, targetsFor } from '../combat/combatInput';
import { P, pMonster } from '../player/player';
import { canSleep, sleep } from '../player/stamina';
import { BASE_H, BASE_W, cam, ctx } from '../render/screen';
import { foeSprite, personSprite, playerMonsterSprite } from '../render/sprites';
import { PARTS } from '../units/body';
import { type Unit, attitudeOf, canSee, isFoeUnit, sightOf } from '../units/awareness';
import { who } from '../units/people';
import { corners, nine, sprite } from './assets';
import { addHit } from './hits';
import { logLines } from './log';
import { objective } from './objective';
import { dialogOpen, say } from './choice';
import { attackButton, talkButton, waitButton } from './input';
import { JOY_W, drawJoystick, joystickVisible } from './joystick';
import { openMenu } from './panels';
import { DARK, DIM, GOLD, INK, clip, lineH, text, textWidth, wrap } from './text';
import { BTN_H, button, buttonWidth } from './widgets';

const SHADOW = '#000000';

// ───────── 왼쪽 위: 날짜 ─────────
function drawClock() {
  const h = hourOf();
  const t = tempAt(h);
  const hh = String(Math.floor(h)).padStart(2, '0');
  const mm = String(G.mins % 60).padStart(2, '0');
  const date = dayStr(dayOf()).replace(/^미다스 \d+년 /, '');
  text(`${date} ${hh}:${mm}`, 3, 3, 7, INK, SHADOW);
  const line2 = `${seasonOf(dayOf())} · ${G.weather} · ${t}℃`;
  text(line2, 3, 12, 7, t <= 0 ? '#8ab8ff' : INK, SHADOW);
  if (!P.gone) drawStamina(3 + textWidth(line2, 7) + 6, 13);
}

// ───────── 기력 막대 (player/stamina.ts) ─────────
function drawStamina(x: number, y: number) {
  const w = 40;
  const r = Math.max(0, Math.min(1, P.stamina / P.maxStamina));
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w + 2, 6);
  ctx.fillStyle = r > 0.5 ? '#7fd36a' : r > 0.2 ? '#e8c24a' : '#e0604a';
  ctx.fillRect(x + 1, y + 1, Math.round(w * r), 4);
  text(`기력 ${Math.ceil(P.stamina)}`, x + w + 5, y - 1, 7, INK, SHADOW);
}

// ───────── 오른쪽 위: 현재 목표 ─────────
function drawObjective() {
  const full = objective();
  if (!full) return;
  const maxW = CB ? 84 : 150;
  const s = clip(full, 9, maxW);
  const w = textWidth(s, 9) + 22;
  const x = BASE_W - w - 2;
  const y = 2;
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
    else if (f.side === 'e') {
      ctx.fillStyle = '#c83828';
      ctx.fillRect(sx + 3, y + 14, 8, 1);
    }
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
  const X = (u.x - cam.camX) * S;
  const Y = (u.y - cam.camY) * S;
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
  // 탐험 중: 다친 것만
  if (!P.gone && hpOf(P) < 1) hpBar(P, true);
  for (const n of G.npcs) if (hpOf(n) < 1) hpBar(n, attitudeOf(n) !== '적대');
  for (const f of G.foes) if (!f.hidden && f.hp < f.max) hpBar(f, attitudeOf(f) === '우호');
}

// ───────── 왼쪽 아래: 최근 기록 ─────────
function drawToast(bottom: number) {
  const lx = joystickVisible() ? JOY_W : 2; // 조이스틱이 있으면 그만큼 비켜 쓴다
  if (dialogOpen()) return; // 대화창이 떠 있으면 숨긴다
  const now = performance.now();
  const recent = logLines.filter((l) => now - l.at < 6500).slice(-3);
  if (!recent.length) return;
  let lines: { s: string; age: number }[] = [];
  for (const l of recent) for (const s of wrap(l.t, 9, lx === 2 ? 196 : 170)) lines.push({ s, age: now - l.at });
  lines = lines.slice(-5);
  let y = bottom - lines.length * lineH(9);
  for (const l of lines) {
    const a = l.age > 5500 ? Math.max(0, 1 - (l.age - 5500) / 1000) : 1;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(12,8,6,.66)';
    ctx.fillRect(lx, y - 1, textWidth(l.s, 9) + 6, lineH(9));
    text(l.s, lx + 3, y, 9, INK);
    y += lineH(9);
  }
  ctx.globalAlpha = 1;
}

// ───────── 고른 유닛 정보 ─────────
function drawSelection() {
  const u = G.sel as Unit | null;
  if (!u || CB) return;
  const x = 3;
  const y = 22;
  const W = 156;
  // 쉬는 시간에 성향으로 고른 일이면 그 이유도 한 줄 (units/leisure.ts)
  const why = !isFoeUnit(u) && 'why' in u && u.why && u.pastime && u.plan === u.pastime.plan ? `왜: ${u.why.split(' → ')[0]}` : '';
  const H = why ? 43 : 34;
  const name = isFoeUnit(u) ? (u.origin ? `${u.origin}이었던 것` : u.name) : who(u);
  const now = isFoeUnit(u) ? u.desc : `지금: ${u.label ?? ''}`;
  const aware = `${attitudeOf(u)} · 시야 ${sightOf(u)}칸 · ${canSee(u, P) ? '너를 보고 있다' : '너를 못 봤다'}`;
  nine('panel', x, y, W, H);
  text(clip(name, 9, W - 12), x + 6, y + 4, 9, GOLD);
  text(clip(now, 7, W - 12), x + 6, y + 15, 7, INK);
  text(clip(aware, 7, W - 12), x + 6, y + 24, 7, DIM);
  if (why) text(clip(why, 7, W - 12), x + 6, y + 33, 7, DIM);
  addHit('sel-info', x, y, W, H, () => (G.sel = null));
}

// ───────── 아래 버튼 ─────────
function drawExploreBar() {
  const y = BASE_H - BTN_H - 2;
  button('menu', 2, y, '메뉴', openMenu, { icon: 'iconMenu' });
  const items: [string, string, () => void, Parameters<typeof button>[5]][] = [
    ['talk', '말 걸기', talkButton, { icon: 'iconMessage' }],
    ['atk', '공격', attackButton, { icon: 'iconSwords' }],
    ['wait', '기다리기', waitButton, { icon: 'iconCheck' }],
  ];
  // 집 안이고 저녁이 되었으면(또는 기력이 바닥났으면) 잠자기 버튼이 나온다
  if (canSleep()) items.unshift(['sleep', '잠자기', sleep, { icon: 'iconStamina' }]);
  let x = BASE_W - 2;
  for (let i = items.length - 1; i >= 0; i--) {
    const [id, label, fn, o] = items[i];
    x -= buttonWidth(label, o) + 2;
    button(id, x, y, label, fn, o);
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
      o: { font: 7, disabled: !targetsFor(a).length, on: cb.pending?.n === a.n, icon: a.sleep ? 'iconWater' : a.range > 1 ? 'iconLightning' : 'iconSwords' },
    });
  });
  for (const s of playerSelfActions()) {
    if (s.id === 'wait') continue;
    items.push({ id: `cs-${s.id}`, label: s.n, fn: () => chooseAction(s.id), o: { font: 7, icon: s.id === 'harden' ? 'iconShield' : s.id === 'breath' ? 'iconStamina' : 'iconArrowLeft' } });
  }
  items.push({ id: 'cs-wait', label: '턴 종료', fn: () => chooseAction('wait'), o: { icon: 'iconSkip' } });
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
  const hint = `이동 ${cb.movesLeft}칸 남음 · 파란 칸을 눌러 걷기, 적을 눌러 공격`;
  text(hint, left + 1, BASE_H - BTN_H - 2 - (row + 1) * (BTN_H + 2) + 6, 7, INK, SHADOW);
}

/** 지도 위 정보 전부 */
export function drawHud() {
  drawHpBars();
  if (!dialogOpen()) drawJoystick();
  drawClock();
  drawObjective();
  drawOrderBar();
  if (CB) {
    drawCombatBar();
    drawToast(BASE_H - 2 * (BTN_H + 2) - 14);
  } else if (!P.gone && !G.dead) {
    drawSelection();
    drawExploreBar();
    drawToast(BASE_H - BTN_H - 6);
  } else drawToast(BASE_H - 4);
}
