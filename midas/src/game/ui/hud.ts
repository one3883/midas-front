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
import { aimKind, aimValid, canUse, cancelPending, chooseAction, confirmAim, currentAim } from '../combat/combatInput';
import { tile } from '../map/map';
import { carriedCorpse, corpseActionLabel, corpseName } from '../map/corpses';
import { WELL, fieldDebris } from '../map/tiles';
import { CAN_CAPACITY, farmTarget } from '../rules/farming';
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
import { foeSprite, personSprite, playerMonsterSprite } from '../render/sprites';
import { drawnPos } from '../render/render';
import { PARTS } from '../units/body';
import { type Unit, attitudeOf, canSee, isFoeUnit, sightOf } from '../units/awareness';
import { who } from '../units/people';
import { houseName } from '../village/economy';
import { houseEconomySummary, npcWorkSummary } from '../village/farmEconomy';
import { corners, nine, sprite } from './assets';
import { addHit } from './hits';
import { logLines } from './log';
import { objective } from './objective';
import { dialogOpen, say } from './choice';
import { attackButton, farmButton, talkButton, waitButton } from './input';
import { JOY_W, drawJoystick, joystickVisible } from './joystick';
import { openBag, openLog, openMenu, panelOpen } from './panels';
import { endingOpen } from './endings';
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
  const line1 = `${date} ${hh}:${mm}`;
  const line2 = `${seasonOf(dayOf())} · ${G.weather} · ${t}℃`;
  const showStam = !P.gone && !CB;
  const stText = String(Math.ceil(P.stamina));
  const fullText = String(Math.ceil(P.full));
  const stamW = showStam ? 9 + 28 + 2 + textWidth(stText, 7) + 4 : 0;
  const fullW = showStam ? 9 + 28 + 2 + textWidth(fullText, 7) + 4 : 0;
  const w2 = textWidth(line2, 7);
  const boxW = Math.max(textWidth(line1, 7), w2 + stamW + fullW) + 10;
  nine('panel', 1, 1, boxW, 22);
  text(line1, 6, 4, 7, INK, SHADOW);
  text(line2, 6, 13, 7, t <= 0 ? '#8ab8ff' : INK, SHADOW);
  if (showStam) {
    drawStamina(6 + w2 + 4, 14);
    drawFull(6 + w2 + 4 + stamW, 14);
  }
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
  if (fw) sprite(P.full > 50 ? 'hpFillGreen' : P.full > 30 ? 'hpFillYellow' : 'hpFillRed', x + 11, y + 1, fw, 2);
  text(String(Math.ceil(P.full)), x + 9 + w + 2, y - 1, 7, INK, SHADOW);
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
    else if (f === CB!.inspected) corners('Red', sx + 1, y + 2, 12, 12);
    else if (f.side === 'e') {
      ctx.fillStyle = '#c83828';
      ctx.fillRect(sx + 3, y + 14, 8, 1);
    }
    if (!f.isP) {
      addHit(`ord-${i}`, sx, y + 1, slot, 14, () => {
        CB!.inspected = f;
        openRecord(f.ref as Npc | Foe);
      });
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
  const y = 25;
  const W = 178;
  // 쉬는 시간에 성향으로 고른 일이면 그 이유도 한 줄 (units/leisure.ts)
  const npc = isFoeUnit(u) ? null : u;
  const why = npc && 'why' in npc && npc.why && npc.pastime && npc.plan === npc.pastime.plan ? `왜: ${npc.why.split(' → ')[0]}` : '';
  const hasHome = !!npc && !!npc.home && !npc.home.visitor;
  const hSum = hasHome ? houseEconomySummary(npc.home) : null;
  const workNote = npc ? npcWorkSummary(npc) : '';
  const homeLine = hSum && npc ? `집: 식량 약 ${hSum.days}일분 · ${npc.home.money}냥${npc.home.hunger > 0 ? ` · 굶음(${npc.home.hunger})` : ''}` : '';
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
    if (P.hand === i) corners('White', sx, y, S, S);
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
  if (name) text(carried ? name : `${P.hand + 1} ${name}`, x + 2, y - 11, 7, carried ? GOLD : INK, SHADOW);
  return x + w;
}

function drawExploreBar() {
  const y = BASE_H - BTN_H - 2;
  let slotX = joystickVisible() ? JOY_W : 2;
  slotX = drawHotbar(slotX, y - BTN_H - 2) + 3;
  // 기다리기 위: 조이스틱 위에 잠깐 떴다 사라지는 글을 다시 읽는 [기록]
  const lo = { icon: 'iconBook' } as const;
  const logX = BASE_W - 2 - buttonWidth('기록', lo);
  button('log', logX, y - BTN_H - 2, '기록', openLog, lo);
  const tool = P.hand < RELIC_FIRST ? P.inv[P.hand]?.id : undefined;
  const labels: Record<string, string> = {
    hoe: '땅 갈기', wateringCan: tile[farmTarget(P)] === WELL ? '물 긷기' : '물 주기', seed: '씨 뿌리기', sickle: isDead(farmTarget(P)) ? '걷어내기' : '수확',
  };
  const debris = fieldDebris[tile[farmTarget(P)]];
  const relic = heldRelic();
  // 유물을 들었으면 그 유물의 쓰기 버튼, 시신을 들고 있으면 묻기/태우기/내려놓기 버튼
  const carryLabel = corpseActionLabel();
  const label = carryLabel ?? (relic ? RELICS[relic].useLabel : debris && debris.tool === tool ? debris.action : tool ? labels[tool] : '');
  if (!pMonster() && label) {
    const farmText = slotX + buttonWidth(label + ' E', { font: 7 }) < logX - 2 ? label + ' E' : label;
    if (slotX + buttonWidth(farmText, { font: 7 }) < logX - 2) {
      button('farm', slotX, y - BTN_H - 2, farmText, farmButton, { font: 7 });
    }
  }
  button('menu', 2, y, '메뉴', openMenu, { icon: 'iconMenu' });
  const items: [string, string, () => void, Parameters<typeof button>[5]][] = [
    ['talk', '말 걸기', talkButton, { icon: 'iconMessage' }],
    ['atk', '공격', attackButton, { icon: 'iconSwords' }],
    ['wait', '기다리기', waitButton, { icon: 'iconCheck' }],
  ];
  if (canSleep()) items.unshift(['sleep', '잠자기', sleep, { icon: 'iconStamina' }]);
  let x = BASE_W - 2;
  for (let i = items.length - 1; i >= 0; i--) {
    const [id, label, fn, o] = items[i];
    x -= buttonWidth(label, o) + 2;
    button(id, x, y, label, fn, o);
  }
  // 기다리기 위: 조이스틱 위에 잠깐 떴다 사라지는 글을 다시 읽는 [기록] — 위에서 그림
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
      o: { font: 7, disabled: !canUse(a), on: cb.pending?.n === a.n, icon: a.sleep ? 'iconWater' : a.range > 1 ? 'iconLightning' : 'iconSwords' },
    });
  });
  for (const s of playerSelfActions()) {
    if (s.id === 'wait') continue;
    items.push({ id: `cs-${s.id}`, label: s.n, fn: () => chooseAction(s.id), o: { font: 7, icon: s.id === 'harden' ? 'iconShield' : s.id === 'breath' ? 'iconStamina' : 'iconArrowLeft' } });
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

/** 지도 위 정보 전부 */
export function drawHud() {
  drawHpBars();
  if (!dialogOpen()) drawJoystick();
  drawClock();
  drawObjective();
  drawOrderBar();
  if (CB) {
    drawCombatTargetCard();
    drawCombatBar();
    drawToast(BASE_H - 2 * (BTN_H + 2) - 14);
  } else {
    placePortraitOverlay('combatTarget', null, 0, 0, 0, 0);
    if (!P.gone && !G.dead) {
      drawSelection();
      drawExploreBar();
      drawToast(BASE_H - 2 * BTN_H - 16);
    } else drawToast(BASE_H - 4);
  }
}
