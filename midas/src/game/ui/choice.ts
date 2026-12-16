// 대화창: 초상화 + 이름 + 글 + 선택지 버튼.
//
// choose(글, 선택지, 말하는 사람?)  → 선택지를 골라야 닫힌다
// say(말하는 사람, 글)             → 누르면 닫힌다
// 대화창이 떠 있는 동안 세계는 멈춘다 (G.paused). 여러 개가 쌓이면 차례로 띄운다.
// 글이 길면 쪽으로 나눠 누를 때마다 넘긴다. 선택지가 5개보다 많으면 "다음"으로 넘긴다.

import { G } from '../core/state';
import type { ChoiceOption, Npc, Player } from '../core/types';
import { CB } from '../combat/combat';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { corners, nine, sprite } from './assets';
import { endingOpen } from './endings';
import { addHit } from './hits';
import { stopObserve } from './observe';
import { familyPortrait, portraitOf } from './portrait';
import { DIM, GOLD, INK, clip, clipRect, lineH, text, wrap } from './text';
import { BTN_H, button, buttonWidth } from './widgets';
import { playDialogueBlips, playSfx } from './sfx';

/** 말하는 사람: 마을 사람·플레이어면 초상화가 나오고, 글자면 이름만 */
export type Speaker = Npc | Player | string;

interface Entry {
  text: string;
  opts?: ChoiceOption[];
  speaker?: Speaker;
  onShown?: () => void;
  corner?: () => ChoiceOption; // 대화창 오른쪽 아래의 작은 버튼. 눌러도 창은 닫히지 않는다 (시작 창의 제작자 모드)
}

const queue: Entry[] = [];
const view = { page: 0, optPage: 0, focus: 0 };

export const dialogOpen = () => queue.length > 0;
/** 맨 뒤에 쌓인 선택지 창의 단추 글 (테스트용) */
export const lastChoiceLabels = (): string[] => queue[queue.length - 1]?.opts?.map((o) => o.label) ?? [];
/** 지금 떠 있는 창의 단추 글. 한마디 창이면 빈 배열 (테스트용) */
export const frontChoiceLabels = (): string[] => queue[0]?.opts?.map((o) => o.label) ?? [];

function open(e: Entry) {
  queue.push(e);
  if (queue.length === 1) {
    view.page = 0;
    view.optPage = 0;
    view.focus = 0;
    playSfx('panel_open');
    playDialogueBlips(e.text.length);
    e.onShown?.();
  }
  G.paused = true;
  stopObserve();
}

/** 선택지 창 */
export function choose(text: string, opts: ChoiceOption[], speaker?: Speaker, corner?: () => ChoiceOption) {
  open({ text, opts, speaker, corner });
}

/** 한마디 (누르면 닫힘) */
export function say(speaker: Speaker, text: string, onShown?: () => void) {
  open({ text, speaker, onShown });
}

function close(fn?: () => void) {
  queue.shift();
  view.page = 0;
  view.optPage = 0;
  view.focus = 0;
  if (!queue.length) {
    playSfx('panel_open');
    if (!CB) G.paused = false;
  } else {
    playDialogueBlips(queue[0]!.text.length);
    queue[0]!.onShown?.();
  }
  if (fn) fn();
}

// ───────── 배치 ─────────
const PX = 4;
const TX = 50; // 글 시작 x
// 화면 크기가 바뀔 수 있으므로(휴대폰 꽉 채우기) 그릴 때마다 계산한다
const D = {
  get PY() {
    return BASE_H - 62;
  },
  get PW() {
    return BASE_W - 8;
  },
  get PH() {
    return 60;
  },
  get TW() {
    return BASE_W - 8 - (TX - PX) - 8; // 글 폭
  },
};
const LINES = 3; // 한 쪽에 들어가는 줄
const OPT_PER_PAGE = 5;

const nameOf = (s?: Speaker) => (!s ? '' : typeof s === 'string' ? s : s.isPlayer ? s.name : s.met ? s.name : s.job);

function pagesOf(e: Entry): string[][] {
  const lines = wrap(e.text, 9, D.TW);
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += LINES) pages.push(lines.slice(i, i + LINES));
  return pages.length ? pages : [[]];
}

/** 지금 쪽의 선택지들 (넘김 버튼 포함) */
function visibleOpts(e: Entry): { o: ChoiceOption; more?: boolean }[] {
  const all = e.opts ?? [];
  if (all.length <= OPT_PER_PAGE) return all.map((o) => ({ o }));
  const start = view.optPage * (OPT_PER_PAGE - 1);
  const list: { o: ChoiceOption; more?: boolean }[] = all.slice(start, start + OPT_PER_PAGE - 1).map((o) => ({ o }));
  list.push({ o: { label: '다른 선택지 ▶' }, more: true });
  return list;
}

function pick(e: Entry, item: { o: ChoiceOption; more?: boolean }) {
  if (item.more) {
    playSfx('click');
    const n = Math.ceil((e.opts!.length) / (OPT_PER_PAGE - 1));
    view.optPage = (view.optPage + 1) % n;
    view.focus = 0;
    return;
  }
  if (item.o.disabled) return;
  playSfx('click');
  close(item.o.fn);
}

/** 누르거나 Enter: 다음 쪽 / 닫기 */
function advance(e: Entry, pages: string[][]) {
  if (view.page < pages.length - 1) {
    view.page++;
    playSfx('click');
    playDialogueBlips(pages[view.page]?.join('').length ?? 20);
  } else if (!e.opts) close();
}

// ───────── 그리기 ─────────
const PORTRAIT_SIZE = 32;
let portraitOverlay: HTMLImageElement | undefined;

function placePortraitOverlay(image?: HTMLImageElement) {
  const screen = image && document.querySelector<HTMLCanvasElement>('canvas#screen');
  if (!image || !screen) {
    if (portraitOverlay) portraitOverlay.hidden = true;
    return false;
  }
  const bounds = screen.getBoundingClientRect();
  const scaleX = bounds.width / BASE_W;
  const scaleY = bounds.height / BASE_H;
  if (portraitOverlay !== image) {
    portraitOverlay?.remove();
    portraitOverlay = image;
    image.alt = '';
    Object.assign(image.style, { position: 'fixed', pointerEvents: 'none', imageRendering: 'auto', objectFit: 'contain' });
    document.body.append(image);
  }
  // 브라우저가 원본을 화면 픽셀에 맞춰 줄인다. 대화창에서 누르는 동작은 캔버스가 받는다.
  Object.assign(image.style, {
    left: `${bounds.left + (PX + 8) * scaleX}px`,
    top: `${bounds.top + (D.PY + 10) * scaleY}px`,
    width: `${PORTRAIT_SIZE * scaleX}px`,
    height: `${PORTRAIT_SIZE * scaleY}px`,
  });
  image.hidden = false;
  return true;
}

export function drawDialog() {
  const e = queue[0];
  if (!e) {
    placePortraitOverlay();
    return;
  }
  const pages = pagesOf(e);
  const last = view.page >= pages.length - 1;
  // 뒤를 막는 판 (대화 중엔 지도를 못 누른다). 누르면 다음 쪽
  addHit('dlg-bg', 0, 0, BASE_W, BASE_H, () => queue[0] === e && advance(e, pages));

  nine('panel', PX, D.PY, D.PW, D.PH);
  // 초상화
  const sp = e.speaker && (typeof e.speaker !== 'string' || e.speaker === '철의 기사') ? portraitOf(e.speaker) : typeof e.speaker === 'string' ? familyPortrait(e.speaker) : null;
  const illustration = sp instanceof HTMLImageElement ? sp : undefined;
  const overlaid = placePortraitOverlay(endingOpen() ? undefined : illustration);
  nine('panelOrnate', PX + 4, D.PY + 6, 40, 40);
  if (!overlaid) {
    if (sp) ctx.drawImage(sp, PX + 8, D.PY + 10, PORTRAIT_SIZE, PORTRAIT_SIZE);
    else sprite('iconInfo', PX + 20, D.PY + 22);
  }
  corners('White', PX + 5, D.PY + 7, 38, 38);
  // 이름과 글 (대화창 내부 영역으로 잘라 삐져나오지 않게 한다)
  const name = nameOf(e.speaker);
  const body = pages[Math.min(view.page, pages.length - 1)];
  clipRect(TX - 1, D.PY + 3, D.TW + 2, D.PH - 6, () => {
    if (name) text(clip(name, 11, D.TW), TX, D.PY + 5, 11, GOLD);
    body.forEach((l, i) => text(l, TX, D.PY + 20 + i * lineH(9), 9, INK));
  });
  // 다음 쪽 표시
  if (!last || !e.opts) {
    if ((performance.now() / 400) % 2 < 1.4) sprite('arrowRight', PX + D.PW - 12, D.PY + D.PH - 13);
    text(last ? '닫기' : '다음', PX + D.PW - 36, D.PY + D.PH - 13, 7, DIM);
  }
  if (e.corner) {
    const c = e.corner();
    const w = buttonWidth(c.label);
    button('dlg-corner', PX + D.PW - w - 5, D.PY + D.PH - BTN_H - 5, c.label, () => queue[0] === e && c.fn?.(), { disabled: c.disabled }, w);
  }
  // 선택지: 마지막 쪽에서 대화창 위로 쌓는다
  if (last && e.opts) {
    const items = visibleOpts(e);
    const maxOptW = Math.max(60, BASE_W - TX - 6);
    let y = Math.max(2, D.PY - 2 - items.length * (BTN_H + 1));
    items.forEach((it, i) => {
      const label = clip(it.o.label, 9, maxOptW - 12);
      const focused = i === view.focus;
      if (focused) sprite('arrowRight', TX - 8, y + 4);
      button(`dlg-opt-${i}`, TX, y, label, () => queue[0] === e && pick(e, it), { disabled: it.o.disabled, on: focused, maxW: maxOptW });
      y += BTN_H + 1;
    });
  }
}

/** 키보드: 위아래로 고르고 Enter/스페이스로 결정, 숫자로 바로 고르기 */
export function dialogKey(k: string): boolean {
  const e = queue[0];
  if (!e) return false;
  const pages = pagesOf(e);
  const last = view.page >= pages.length - 1;
  if (!last || !e.opts) {
    if (k === 'Enter' || k === ' ' || k === 'Escape') advance(e, pages);
    return true;
  }
  const items = visibleOpts(e);
  if (k === 'ArrowUp' || k === 'w' || k === 'k') view.focus = (view.focus + items.length - 1) % items.length;
  else if (k === 'ArrowDown' || k === 's' || k === 'j') view.focus = (view.focus + 1) % items.length;
  else if (k === 'Enter' || k === ' ') pick(e, items[view.focus]);
  else if (/^[1-9]$/.test(k) && items[+k - 1]) pick(e, items[+k - 1]);
  return true;
}


