// 큰 용광로 화면: 놓은 용광로를 바라보고 [E]를 누르면 열린다 (player/placeables.ts openMachineMenu).
//   왼쪽: 만들 수 있는 주괴 목록 (넣을 재료와 가진 수). 모자라면 흐리다
//   가운데: 용광로 그림, 고른 주괴의 재료 칸, [넣는다]
//   오른쪽: 지금 녹는 것과 남은 때 막대, 다 녹으면 [꺼낸다]
// 녹는 규칙은 rules/smelting.ts에 있다. 여기서는 보여 주고 버튼만 잇는다. 무엇이 녹는지는 늘 m.job에서 읽고, 이 창은 고른 줄과 마지막 말만 기억한다.
// 열려 있는 동안 시간은 멈춘다(G.paused, 예전 고르기 창과 같다). 키: 위아래·1~3 고르기, Enter·스페이스·E 넣기/꺼내기, Esc 닫기 (ui/input.ts)

import { G } from '../core/state';
import type { PlacedMachine, Player } from '../core/types';
import { ITEM_NAMES, countItem } from '../player/inventory';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { machineImg } from '../render/sprites';
import { SMELT, collectSmelt, hoursText, smeltBlockReason, smeltState, startSmelt } from '../rules/smelting';
import { nine } from './assets';
import { addHit } from './hits';
import { drawItemIcon } from './itemIcons';
import { log } from './log';
import { playSfx } from './sfx';
import { clip, text, textWidth, wrap } from './text';
import { BTN_H, button } from './widgets';

const GOLD = '#f2c45a';
const INK = '#e8dcc0';
const DIM = '#9c8c74';
const LACK = '#ff9070';

const IDS = Object.keys(SMELT);

interface FurnaceView {
  actor: Player;
  m: PlacedMachine;
  /** 빈 용광로를 들어 가방에 넣는 일 (player/placeables.ts pickUpMachine) */
  pickUp: () => { ok: boolean; msg: string };
  picked: string;
  msg: string;
}
let view: FurnaceView | null = null;

export const furnaceOpen = () => view !== null;

export function openFurnace(actor: Player, m: PlacedMachine, pickUp: FurnaceView['pickUp']) {
  // 지금 넣을 수 있는 첫 주괴를 골라 둔다. 없으면 맨 위 줄
  view = { actor, m, pickUp, picked: IDS.find((id) => !smeltBlockReason(actor, m, id)) ?? IDS[0], msg: '' };
  G.paused = true;
  playSfx('panel_open');
}

export function closeFurnace() {
  if (!view) return;
  view = null;
  G.paused = false;
  playSfx('panel_open');
}

export const furnacePicked = () => view?.picked;

function say(msg: string) {
  if (view) view.msg = msg;
  log(msg);
}

/** [넣는다] */
export function furnacePut() {
  if (view) say(startSmelt(view.actor, view.m, view.picked).msg);
}

/** [꺼낸다] */
export function furnaceTake() {
  if (view) say(collectSmelt(view.actor, view.m).msg);
}

function furnacePickUp() {
  if (!view) return;
  const r = view.pickUp();
  say(r.msg);
  if (r.ok) closeFurnace();
}

function pickRow(id: string) {
  if (!view) return;
  view.picked = id;
  view.msg = '';
}

/** 키를 썼으면 true */
export function furnaceKey(k: string): boolean {
  if (!view) return false;
  const at = IDS.indexOf(view.picked);
  if (k === 'Escape') closeFurnace();
  else if (k === 'ArrowUp' || k === 'w') pickRow(IDS[(at + IDS.length - 1) % IDS.length]);
  else if (k === 'ArrowDown' || k === 's') pickRow(IDS[(at + 1) % IDS.length]);
  else if (/^[1-9]$/.test(k) && IDS[+k - 1]) pickRow(IDS[+k - 1]);
  else if (k === 'Enter' || k === ' ' || k === 'e') {
    const st = smeltState(view.m).kind;
    if (st === 'ready') furnaceTake();
    else if (st === 'empty' && !smeltBlockReason(view.actor, view.m, view.picked)) furnacePut();
  } else return false;
  return true;
}

/** 넣을 재료와 가진 수. have는 필요한 만큼까지만 센다: "구리 광석 3/5" */
export const smeltParts = (actor: Player, id: string) =>
  Object.entries(SMELT[id].input).map(([item, need]) => ({ item, name: ITEM_NAMES[item] ?? item, need, have: Math.min(need, countItem(actor.inv, item)) }));

const center = (s: string, x: number, w: number) => x + Math.round((w - textWidth(s, 7)) / 2);

export function drawFurnace() {
  if (!view) return;
  const { actor, m, picked } = view;
  const x = 6, y = 4, W = BASE_W - 12, H = BASE_H - 8;
  addHit('fn-bg', 0, 0, BASE_W, BASE_H, () => {});
  nine('grimPanel', x, y, W, H);
  text('용광로', x + 12, y + 7, 11, GOLD);
  const st = smeltState(m);
  const top = y + 25;

  // 왼쪽: 주괴 목록
  const lx = x + 10, lw = 118, ROW = 33;
  IDS.forEach((id, i) => {
    const ry = top + i * ROW;
    const parts = smeltParts(actor, id);
    const enough = parts.every((p) => p.have >= p.need);
    if (id === picked) {
      ctx.fillStyle = 'rgba(242,196,90,.16)';
      ctx.fillRect(lx, ry, lw, ROW - 2);
      ctx.fillStyle = GOLD;
      ctx.fillRect(lx, ry, 2, ROW - 2);
    }
    if (!enough) ctx.globalAlpha = 0.55;
    drawItemIcon(id, lx + 5, ry + 3);
    text(ITEM_NAMES[id] ?? id, lx + 17, ry + 2, 9, enough ? GOLD : INK);
    wrap(parts.map((p) => `${p.name} ${p.have}/${p.need}`).join(' · '), 7, lw - 10).slice(0, 2)
      .forEach((l, k) => text(l, lx + 5, ry + 13 + k * 8, 7, INK));
    ctx.globalAlpha = 1;
    addHit(`fn-row-${id}`, lx, ry, lw, ROW - 2, () => { playSfx('click'); pickRow(id); });
  });

  // 가운데: 용광로 그림 (녹는 동안 불이 흔들린다) + 고른 주괴의 재료 칸 + [넣는다]
  const mx = lx + lw + 8, mw = 80;
  const im = machineImg('furnace', st.kind === 'busy', Math.floor(performance.now() / 120));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(im, mx + Math.round((mw - 36) / 2), top - 4, 36, 58);
  const parts = smeltParts(actor, picked);
  const step = 25;
  const sx0 = mx + Math.round((mw - (parts.length * step - 5)) / 2);
  parts.forEach((p, i) => {
    const sx = sx0 + i * step;
    nine('grimSlot', sx, top + 58, 20, 20);
    drawItemIcon(p.item, sx + 6, top + 64);
    const n = `${p.have}/${p.need}`;
    text(n, center(n, sx, 20), top + 80, 7, p.have >= p.need ? INK : LACK);
  });
  const why = smeltBlockReason(actor, m, picked);
  button('fn-put', mx + 14, top + 91, '넣는다', furnacePut, { disabled: !!why }, 52);

  // 오른쪽: 지금 녹는 것
  const rx = mx + mw + 8, rw = x + W - 10 - rx;
  if (st.kind === 'empty') {
    wrap('용광로가 비어 있다.', 7, rw).slice(0, 2).forEach((l, k) => text(l, rx, top + 6 + k * 9, 7, DIM));
  } else {
    nine('grimSlot', rx + Math.round((rw - 24) / 2), top + 2, 24, 24);
    drawItemIcon(st.out, rx + Math.round((rw - 8) / 2), top + 10);
    const name = clip(ITEM_NAMES[st.out] ?? st.out, 7, rw);
    text(name, center(name, rx, rw), top + 30, 7, GOLD);
    const total = SMELT[st.out]?.mins ?? 1;
    const done = st.kind === 'ready' ? 1 : Math.max(0, Math.min(1, 1 - st.left / total));
    ctx.fillStyle = '#14100e';
    ctx.fillRect(rx, top + 42, rw, 7);
    ctx.fillStyle = st.kind === 'ready' ? GOLD : '#d8662c';
    ctx.fillRect(rx + 1, top + 43, Math.round((rw - 2) * done), 5);
    const left = st.kind === 'ready' ? '[임시] 다 녹았다' : `${hoursText(st.left)} 남았다`;
    text(left, center(left, rx, rw), top + 53, 7, INK);
  }
  button('fn-take', rx + Math.round((rw - 52) / 2), top + 91, '꺼낸다', furnaceTake, { disabled: st.kind !== 'ready' }, 52);

  // 아래: 방금 한 일이나 못 넣는 까닭, 용광로 들기, 닫기
  const line = view.msg || (st.kind === 'empty' ? why ?? `${hoursText(SMELT[picked].mins)} 걸린다.` : '');
  if (line) text(clip(line, 7, W - 24), x + 12, top + 111, 7, view.msg ? INK : DIM);
  const by = y + H - BTN_H - 6;
  button('fn-pickup', x + 10, by, '용광로를 든다', furnacePickUp, { disabled: st.kind !== 'empty' });
  button('fn-close', x + W - 50, by, '닫기', closeFurnace, {}, 40);
}
