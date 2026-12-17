// [인연] 창: 이름을 아는 이웃을 초상화 카드로 보여 준다 (스타듀밸리의 이웃 목록처럼).
//   카드 하나 = 초상화 + 이름 + 하는 일 + 하트 다섯 칸(인연) + 인연 이름(bondLabel)
//   한 쪽에 6장(2열 × 3줄), 인연이 깊은 사람부터. 카드를 누르면 그 사람의 인물 카드(recordPanel)가 열린다
// 초상화는 픽셀 캔버스에 줄여 찍으면 깨지므로 대화창처럼 DOM 오버레이(placePortraitOverlay)로 올린다.

import { G } from '../core/state';
import type { Npc } from '../core/types';
import { P } from '../player/player';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { bondLabel } from '../units/relations';
import { corners, nine, sprite } from './assets';
import { dialogOpen } from './choice';
import { endingOpen } from './endings';
import { type GrimTab, drawGrimTabs } from './grimTabs';
import { drawHearts } from './hearts';
import { addHit } from './hits';
import { placePortraitOverlay, portraitOf } from './portrait';
import { openRecord } from './recordPanel';
import { playSfx } from './sfx';
import { DIM, GOLD, INK, clip, text, textWidth } from './text';
import { button } from './widgets';

const PER_PAGE = 6;
const SLOTS = Array.from({ length: PER_PAGE }, (_, i) => `social${i}`);

/** 인연 창에 오르는 사람: 이름을 아는 이웃(주인공 식구는 뺀다), 인연이 깊은 사람부터 */
export function socialList(): Npc[] {
  return G.npcs
    .filter((n) => n.met && n.home !== P.home)
    .sort((a, b) => (b.bond || 0) - (a.bond || 0) || a.name.localeCompare(b.name));
}

/** 인연 창의 초상화 오버레이를 모두 숨긴다 (창을 닫거나 다른 창으로 바꿀 때) */
export function hideSocialPortraits() {
  for (const s of SLOTS) placePortraitOverlay(s, null, 0, 0, 0, 0);
}

function drawCard(n: Npc, slot: string, cx: number, cy: number, cw: number, ch: number, overlayOk: boolean) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(cx, cy, cw, ch);
  ctx.strokeStyle = '#7a5638';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);
  const ps = ch - 6;
  const px = cx + 3;
  const py = cy + 3;
  ctx.fillStyle = '#2b2a2e';
  ctx.fillRect(px, py, ps, ps);
  const img = portraitOf(n);
  const overlaid = overlayOk && placePortraitOverlay(slot, img, px, py, ps, ps, 6);
  if (!overlaid) {
    placePortraitOverlay(slot, null, 0, 0, 0, 0);
    if (img) ctx.drawImage(img, px, py, ps, ps);
    else sprite('iconBody', px + Math.floor((ps - 8) / 2), py + Math.floor((ps - 8) / 2));
  }
  corners('White', px - 1, py - 1, ps + 2, ps + 2);
  const tx = px + ps + 5;
  const tw = cx + cw - tx - 3;
  text(clip(n.name, 9, tw), tx, cy + 3, 9, GOLD);
  text(clip(n.job, 7, tw), tx, cy + 14, 7, DIM);
  const hw = drawHearts(tx, cy + ch - 10, n.bond || 0);
  const label = bondLabel(n.bond);
  if (tx + hw + 4 + textWidth(label, 7) <= cx + cw - 3) text(label, tx + hw + 4, cy + ch - 11, 7, n.bond && n.bond < 0 ? '#c9a0a0' : INK);
  addHit(`social-card-${n.id}`, cx, cy, cw, ch, () => {
    playSfx('click');
    hideSocialPortraits();
    openRecord(n);
  });
}

/** 인연 창 그리기. page는 panels.ts의 panel.page를 그대로 쓴다 */
export function drawSocial(view: { page: number }, close: () => void, onTab: (tab: GrimTab) => void) {
  const x = 6;
  const y = 14;
  const W = BASE_W - 12;
  const H = BASE_H - 18;
  addHit('social-bg', 0, 0, BASE_W, BASE_H, () => {});
  drawGrimTabs(x, y, 'social', onTab);
  nine('grimPanel', x, y, W, H);
  text('인연', x + 12, y + 6, 11, GOLD);

  const list = socialList();
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  if (view.page < 0 || view.page >= pages) view.page = 0;
  const shown = list.slice(view.page * PER_PAGE, view.page * PER_PAGE + PER_PAGE);
  const countTxt = `${list.length}명`;
  text(countTxt, x + W - 12 - textWidth(countTxt, 7), y + 9, 7, DIM);

  const top = y + 24;
  const gap = 3;
  const cw = Math.floor((W - 24 - gap) / 2);
  const ch = 35;
  const overlayOk = !dialogOpen() && !endingOpen();
  SLOTS.forEach((slot, i) => {
    const n = shown[i];
    if (!n) {
      placePortraitOverlay(slot, null, 0, 0, 0, 0);
      return;
    }
    const col = i % 2;
    const row = Math.floor(i / 2);
    drawCard(n, slot, x + 12 + col * (cw + gap), top + row * (ch + gap), cw, ch, overlayOk);
  });
  if (!list.length) text('아직 아는 사람이 없다', x + 12, top + 4, 9, DIM);

  const by = y + H - 22;
  text(`${view.page + 1}/${pages}`, x + 12, by + 4, 7, DIM);
  let bx = x + W - 10;
  const closeLabel = '닫기';
  bx -= textWidth(closeLabel) + 10;
  button('social-close', bx, by, closeLabel, close);
  bx -= 46;
  button('social-next', bx, by, '다음', () => (view.page = Math.min(pages - 1, view.page + 1)), { disabled: view.page >= pages - 1 }, 42);
  bx -= 46;
  button('social-prev', bx, by, '이전', () => (view.page = Math.max(0, view.page - 1)), { disabled: view.page <= 0 }, 42);
}
