// 대화창: 초상화 + 이름 + 글 + 선택지 버튼.
//
// choose(글, 선택지, 말하는 사람?)  → 선택지를 골라야 닫힌다
// say(말하는 사람, 글)             → 누르면 닫힌다
// 둘 다 마지막 인자로 삽화(ui/storyArt.ts)를 넘기면 그 말이 떠 있는 동안 대화창 위에 그림이 크게 뜬다
// 대화창이 떠 있는 동안 세계는 멈춘다 (G.paused). 여러 개가 쌓이면 차례로 띄운다.
// 글이 길면 쪽으로 나눠 누를 때마다 넘긴다. 선택지가 5개보다 많으면 "다음"으로 넘긴다.

import { G } from '../core/state';
import { finishTurn } from '../core/turn';
import type { ChoiceOption, Npc, Player } from '../core/types';
import { CB } from '../combat/combat';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { nine, sprite } from './assets';
import { endingOpen } from './endings';
import { drawHearts } from './hearts';
import { addHit } from './hits';
import { stopObserve } from './observe';
import { familyPortrait, portraitOf } from './portrait';
import { DIM, GOLD, INK, clip, clipRect, lineH, text, textWidth, wrap } from './text';
import { button, buttonWidth, linesHeight } from './widgets';
import { playDialogueBlips, playSfx } from './sfx';
import { type StoryArt, STORY_ART_ASPECT, storyArtUrl } from './storyArt';

/** 말하는 사람: 마을 사람·플레이어면 초상화가 나오고, 글자면 이름만 */
export type Speaker = Npc | Player | string;

interface Entry {
  text: string;
  opts?: ChoiceOption[];
  speaker?: Speaker;
  onShown?: () => void;
  art?: StoryArt;
}

const queue: Entry[] = [];
const view = { page: 0, optPage: 0, focus: 0 };

export const dialogOpen = () => queue.length > 0;
/** 맨 뒤에 쌓인 선택지 창의 단추 글 (테스트용) */
export const lastChoiceLabels = (): string[] => queue[queue.length - 1]?.opts?.map((o) => o.label) ?? [];
/** 지금 떠 있는 창의 단추 글. 한마디 창이면 빈 배열 (테스트용) */
export const frontChoiceLabels = (): string[] => queue[0]?.opts?.map((o) => o.label) ?? [];
/** 지금 떠 있는 창의 삽화 이름 (테스트용) */
export const frontArt = (): StoryArt | undefined => queue[0]?.art;
/** 지금 떠 있는 창의 말하는 이 이름과 글 (테스트용) */
export const frontSpeakerName = (): string => nameOf(queue[0]?.speaker);
export const frontText = (): string => queue[0]?.text ?? '';

function open(e: Entry) {
  finishTurn(); // 창이 뜨면 세계가 멈추므로 나눠 돌던 턴을 먼저 끝낸다 (core/turn.ts)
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
export function choose(text: string, opts: ChoiceOption[], speaker?: Speaker, art?: StoryArt) {
  open({ text, opts, speaker, art });
}

/** 한마디 (누르면 닫힘) */
export function say(speaker: Speaker, text: string, onShown?: () => void, art?: StoryArt) {
  open({ text, speaker, onShown, art });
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
const TX = 14; // 글 시작 x
// 초상화는 대화창 안 작은 칸이 아니라 대화창 왼쪽 위에 크게 세운다. 글은 창 폭을 다 쓰고, 선택지·삽화는 초상화 오른쪽에 놓는다
const PORTRAIT_FRAME = 92;
const SIDE_X = PX + PORTRAIT_FRAME + 10; // 초상화가 있을 때 선택지·삽화가 시작하는 x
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

const nameOf = (s?: Speaker) => (!s ? '' : typeof s === 'string' ? s : s.name);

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
const PORTRAIT_SIZE = PORTRAIT_FRAME - 8;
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
    left: `${bounds.left + (PX + 4) * scaleX}px`,
    top: `${bounds.top + (D.PY - PORTRAIT_FRAME + 4) * scaleY}px`,
    width: `${PORTRAIT_SIZE * scaleX}px`,
    height: `${PORTRAIT_SIZE * scaleY}px`,
  });
  image.hidden = false;
  return true;
}

// ───────── 삽화 ─────────
const artImages = new Map<string, HTMLImageElement>();
let artOverlay: HTMLImageElement | undefined;

/**
 * 대화창 위(선택지가 있으면 선택지 위, 초상화가 있으면 그 오른쪽)의 빈 곳에 삽화를 가로세로 비율대로 가운데 맞춰 띄운다.
 * 초상화처럼 캔버스 위에 얹은 <img>라 원본 해상도로 보이고, 누르는 동작은 캔버스가 받는다.
 */
function placeArtOverlay(art: StoryArt | undefined, bottom: number, left = PX) {
  const url = art && storyArtUrl(art);
  const screen = url && typeof document !== 'undefined' ? document.querySelector<HTMLCanvasElement>('canvas#screen') : null;
  if (!url || !screen) {
    if (artOverlay) artOverlay.hidden = true;
    return;
  }
  let image = artImages.get(url);
  if (!image) {
    image = new Image();
    image.src = url;
    image.alt = '';
    Object.assign(image.style, { position: 'fixed', pointerEvents: 'none', imageRendering: 'auto', border: '2px solid #2b1d12', boxSizing: 'border-box', background: '#000' });
    artImages.set(url, image);
  }
  if (artOverlay !== image) {
    if (artOverlay) artOverlay.hidden = true;
    artOverlay = image;
    if (!image.isConnected) document.body.append(image);
  }
  const bounds = screen.getBoundingClientRect();
  const scaleX = bounds.width / BASE_W;
  const scaleY = bounds.height / BASE_H;
  const aspect = image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : STORY_ART_ASPECT;
  const boxH = Math.max(20, bottom - 4);
  // 화면 칸(BASE) 단위로 맞춘 뒤 실제 픽셀로 바꾼다
  let h = boxH;
  let w = h * aspect * (scaleY / scaleX);
  const maxW = BASE_W - PX - left;
  if (w > maxW) {
    w = maxW;
    h = (w / aspect) * (scaleX / scaleY);
  }
  Object.assign(image.style, {
    left: `${bounds.left + (left + (maxW - w) / 2) * scaleX}px`,
    top: `${bounds.top + (2 + (boxH - h) / 2) * scaleY}px`,
    width: `${w * scaleX}px`,
    height: `${h * scaleY}px`,
  });
  image.hidden = false;
}

/** 대화창 판과 그 위에 선 초상화. 초상화가 없는 사람이면 false */
function drawFrame(speaker?: Speaker): boolean {
  nine('panel', PX, D.PY, D.PW, D.PH);
  const sp = speaker && (typeof speaker !== 'string' || speaker === '철의 기사') ? portraitOf(speaker) : typeof speaker === 'string' ? familyPortrait(speaker) : null;
  const overlaid = placePortraitOverlay(!endingOpen() && sp instanceof HTMLImageElement ? sp : undefined);
  if (!sp) return false;
  const top = D.PY - PORTRAIT_FRAME;
  nine('panel', PX, top, PORTRAIT_FRAME, PORTRAIT_FRAME);
  if (!overlaid) ctx.drawImage(sp, PX + 4, top + 4, PORTRAIT_SIZE, PORTRAIT_SIZE);
  return true;
}
/** 대화창 첫 줄의 이름. 이름을 아는 주민이면 옆에 인연 하트를 띄운다 (스타듀밸리 대화창처럼) */
function drawName(who?: Speaker) {
  const name = clip(nameOf(who), 11, D.TW);
  if (!name) return;
  text(name, TX, D.PY + 5, 11, GOLD);
  if (!who || typeof who === 'string' || who.isPlayer || !(who as Npc).met) return;
  const nx = TX + textWidth(name, 11) + 6;
  if (nx + 40 <= TX + D.TW) drawHearts(nx, D.PY + 8, (who as Npc).bond || 0);
}

// ───────── 상점 ─────────
/** 상점이 이번 화면에 상인의 대화창을 그렸다. 바로 뒤에 불리는 drawDialog가 초상화를 치우지 않게 한다 */
let shopSpeaking = false;
/** 물건을 고르는 창이 놓이는 자리: 상인 초상화 오른쪽, 대화창 위 */
export const shopArea = () => ({ x: PX + PORTRAIT_FRAME + 4, y: 3, w: BASE_W - PX * 2 - PORTRAIT_FRAME - 4, h: D.PY - 5 });
/**
 * 물건을 고르는 동안에도 남는 상인의 초상화와 대화창 (ui/storePanel.ts, ui/limbShop.ts).
 * said = 상인의 말이나 거래 결과, title·desc = 고른 물건, warn = 못 사는 까닭
 */
export function drawShopTalk(keeper: Npc, said: string, title = '', desc = '', warn = '') {
  if (dialogOpen()) return; // 다른 말이 떠 있으면 그 대화창이 자리를 쓴다
  shopSpeaking = true;
  drawFrame(keeper);
  clipRect(TX - 1, D.PY + 3, D.TW + 2, D.PH - 6, () => {
    drawName(keeper);
    let y = D.PY + 20;
    for (const l of said ? wrap(said, 9, D.TW).slice(0, 2) : []) {
      text(l, TX, y, 9, GOLD);
      y += lineH(9);
    }
    if (title) text(clip(title, 9, D.TW), TX, y, 9, INK);
    if (said) return; // 말이 떠 있는 동안에는 물건 이름과 값만 남긴다
    y += lineH(9) + 1;
    if (warn) {
      text(clip(warn, 7, D.TW), TX, y, 7, '#ff9c84');
      y += 8;
    }
    wrap(desc, 7, D.TW).slice(0, warn ? 2 : 3).forEach((l, i) => text(l, TX, y + i * 8, 7, DIM));
  });
}

export function drawDialog() {
  const e = queue[0];
  if (!e) {
    if (!shopSpeaking) placePortraitOverlay(); // 상점이 떠 있으면 상인 초상화를 그대로 둔다
    shopSpeaking = false;
    placeArtOverlay(undefined, 0);
    return;
  }
  const pages = pagesOf(e);
  const last = view.page >= pages.length - 1;
  // 뒤를 막는 판 (대화 중엔 지도를 못 누른다). 누르면 다음 쪽
  addHit('dlg-bg', 0, 0, BASE_W, BASE_H, () => queue[0] === e && advance(e, pages));

  const sp = drawFrame(e.speaker);
  const optX = sp ? SIDE_X : TX;
  // 이름과 글 (대화창 내부 영역으로 잘라 삐져나오지 않게 한다)
  const body = pages[Math.min(view.page, pages.length - 1)];
  clipRect(TX - 1, D.PY + 3, D.TW + 2, D.PH - 6, () => {
    drawName(e.speaker);
    body.forEach((l, i) => text(l, TX, D.PY + 20 + i * lineH(9), 9, INK));
  });
  // 다음 쪽 표시
  if (!last || !e.opts) {
    if ((performance.now() / 400) % 2 < 1.4) sprite('arrowRight', PX + D.PW - 12, D.PY + D.PH - 13);
    text(last ? '닫기' : '다음', PX + D.PW - 36, D.PY + D.PH - 13, 7, DIM);
  }
  // 선택지: 마지막 쪽에서 대화창 위로 쌓는다. 삽화는 그 위 빈 곳에 뜬다
  const optItems = last && e.opts ? visibleOpts(e) : [];
  const maxOptW = Math.max(60, BASE_W - optX - 6);
  // 한 줄에 안 들어가는 선택지는 두 줄로 쓴다. 다 쌓아 화면을 넘으면 예전처럼 한 줄로 자른다
  let optLines = optItems.map((it) => wrap(it.o.label, 9, maxOptW - 12));
  const stackH = () => optLines.reduce((h, l) => h + linesHeight(l.length) + 1, 0);
  if (stackH() > D.PY - 4) optLines = optItems.map((it) => [clip(it.o.label, 9, maxOptW - 12)]);
  const optTop = optItems.length ? Math.max(2, D.PY - 2 - stackH()) : D.PY;
  placeArtOverlay(endingOpen() ? undefined : e.art, optTop, sp ? SIDE_X : PX);
  if (last && e.opts) {
    const items = optItems;
    let y = optTop;
    items.forEach((it, i) => {
      const lines = optLines[i];
      const width = Math.max(...lines.map((l) => buttonWidth(l)));
      const focused = i === view.focus;
      if (focused) sprite('arrowRight', optX - 8, y + 4);
      button(`dlg-opt-${i}`, optX, y, it.o.label, () => queue[0] === e && pick(e, it), { disabled: it.o.disabled, on: focused, lines }, width);
      y += linesHeight(lines.length) + 1;
    });
  }
}

/** 키보드: 위아래로 고르고 Enter/스페이스로 결정, 숫자로 바로 고르기 */
/** 시뮬·테스트용: 맨 앞 창의 마지막 선택지(대개 "그만 간다")를 쪽 넘김과 상관없이 고른다. 고른 글을 돌려준다 */
export function pickLastChoice(): string {
  const e = queue[0];
  const last = e?.opts?.at(-1);
  if (!e || !last) return '';
  view.page = pagesOf(e).length - 1;
  pick(e, { o: last });
  return last.label;
}

/** 시뮬·테스트용: 맨 앞 창에서 글자가 든 선택지를 고른다. 없거나 못 고르는 것이면 false */
export function pickChoice(label: string): boolean {
  const e = queue[0];
  const at = e?.opts?.findIndex((o) => o.label.includes(label) && !o.disabled) ?? -1;
  if (!e?.opts || at < 0) return false;
  pick(e, { o: e.opts[at] });
  return true;
}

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


