// 중앙 여관 의뢰 게시판 화면: 화면 가득 나무판에 종이가 비뚤게 붙어 있다. 종이를 누르면 크게 펼쳐 맡거나 놓는다.
// 규칙은 village/questBoard.ts. 여기서는 보여 주고 누른 것만 넘긴다.
import { idleUrl, tintOf } from '../battle-dd/art';
import { FOES as ROW_FOES } from '../battle-dd/monsters';
import { hash01 } from '../core/random';
import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import { render } from '../render/render';
import { boardPapers, clearedToday, collectPay, dropQuest, isHunt, partyOut, playerShare, questOf, takeQuest, turnInGoods, whyNot, type Quest } from '../village/questBoard';
import { tutorialQuest } from '../prologue/tutorial';
import { goodsHeld } from '../village/questErrands';
import { paintItem } from './itemIcons';
import { log } from './log';
import { drawRecruits } from './recruitPanel';
import { playSfx } from './sfx';

const REFUSED = {
  taken: '이미 맡은 의뢰가 있다. 한 번에 한 장만 맡을 수 있다.',
  cleared: '이미 끝난 의뢰다.',
  out: '다른 일행이 먼저 들고 나간 의뢰다.',
  poor: '영주 금고에 돈이 모자라 지금은 맡을 수 없다.',
  short: '가진 물건이 아직 모자란다.',
};
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, ...kids: (Node | string)[]) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids);
  return e;
};
const skulls = (n: number) => { const s = el('span', 'skulls', '☠'.repeat(n)); s.append(el('i', '', '☠'.repeat(5 - n))); s.setAttribute('aria-label', `난이도 ${n}`); return s; };
function picture(q: Quest) {
  if (q.art.item) {
    const cv = el('canvas', '');
    cv.width = cv.height = 16;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', q.foes);
    paintItem(q.art.item, cv);
    return cv;
  }
  const im = el('img', '');
  const row = q.art.row ? ROW_FOES[q.art.row] : ROW_FOES.unclean_giant_B;
  const p = { ...row, art: q.art.art ?? row.art, tint: q.art.tint };
  im.src = idleUrl(p);
  im.alt = q.foes;
  im.style.setProperty('--tint', `${tintOf(p)}deg`);
  return im;
}
const mine = (q: Quest) => (G.questBoard?.taken?.id === q.id ? G.questBoard.taken : null);
const stampOf = (q: Quest) => (mine(q) ? (mine(q)!.won ? '품삯' : '맡음') : clearedToday(q.id) ? '끝남' : partyOut(q.id) ? '나감' : '');

export function openQuestBoard() {
  playSfx('panel_open');
  const panel = el('dialog', 'quest-board');
  panel.setAttribute('aria-label', '의뢰 게시판');
  panel.addEventListener('close', () => { playSfx('panel_open'); panel.remove(); render(); });
  const close = el('button', '', '닫기');
  close.onclick = () => panel.close();
  const wood = el('div', 'wood');
  // 위쪽 [의뢰]·[토벌]·[파티 모집]: 맡은 종이가 있는 쪽을 먼저 펼치고, 없으면 토벌부터 보인다
  const held = G.questBoard?.taken && questOf(G.questBoard.taken.id);
  type Side = 'errand' | 'hunt' | 'crew';
  const sideOf = (q: Quest): Side => (isHunt(q) ? 'hunt' : 'errand');
  let open: Side = held ? sideOf(held) : 'hunt';
  const tabs = el('nav', 'tabs');
  tabs.setAttribute('aria-label', '의뢰 갈래');
  panel.append(el('header', '', el('b', '', '의뢰 게시판'), tabs, close), wood);

  const draw = () => {
    const all = boardPapers(), papers = all.filter((q) => sideOf(q) === open);
    tabs.replaceChildren(...([['의뢰', 'errand'], ['토벌', 'hunt'], ['파티 모집', 'crew']] as const).map(([name, side]) => {
      const b = el('button', '', side === 'crew' ? name : `${name} ${all.filter((q) => sideOf(q) === side).length}`);
      b.setAttribute('aria-pressed', String(side === open));
      b.onclick = () => { if (side === open) return; playSfx('click'); open = side; draw(); wood.scrollLeft = 0; tabs.querySelector<HTMLElement>('[aria-pressed=true]')?.focus(); };
      return b;
    }));
    wood.classList.toggle('crew', open === 'crew');
    if (open === 'crew') return drawRecruits(wood);
    wood.replaceChildren(...papers.map((q, i) => {
      const paper = el('button', 'paper', el('strong', '', q.name), picture(q), el('span', '', q.where), skulls(q.skulls), el('b', '', `${mine(q)?.pay ?? q.pay}닢`));
      // 비뚤게 붙은 정도는 의뢰마다 늘 같다
      paper.style.setProperty('--tilt', `${(hash01(q.skulls, q.pay, q.name.length) * 7 - 3.5).toFixed(1)}deg`);
      paper.style.setProperty('--drop', `${Math.round(hash01(i, q.name.length, 31) * 26)}px`);
      if (stampOf(q)) paper.append(el('em', '', stampOf(q)));
      paper.onclick = () => { playSfx('click'); unfold(q); };
      return paper;
    }));
    if (!papers.length) wood.append(el('p', '', '오늘은 붙은 의뢰가 없다.'));
  };
  /** 종이 한 장을 크게 펼친다 */
  const unfold = (q: Quest) => {
    const t = mine(q), no = t ? null : whyNot(q);
    const act = (label: string, fn: () => void, sfx: 'coin' | 'click' = 'click') => { const b = el('button', '', label); b.onclick = () => { playSfx(sfx); fn(); fold.remove(); draw(); }; return b; };
    const days = t ? t.until - dayOf() + 1 : q.days;
    const buttons = el('nav', '');
    if (q.goods) { if (!no) buttons.append(act('물건을 넘긴다', () => { const got = turnInGoods(q.id); if (got) log(`게시판에 ${J(q.foes, '을', '를')} 넘기고 ${got}닢을 받았다.`); }, 'coin')); }
    else if (t?.won) buttons.append(act(`품삯 ${playerShare(t)}닢을 받는다`, () => { const got = collectPay(); log(`게시판에서 의뢰 품삯 ${got}닢을 받았다.`); }, 'coin'));
    else if (t) buttons.append(act('의뢰를 놓는다', dropQuest));
    else if (!no) buttons.append(act('맡는다', () => { if (takeQuest(q.id)) log(`${q.name} 의뢰를 맡았다.`); }));
    const back = act('덮는다', () => {});
    buttons.append(back);
    const info = el('section', '', el('strong', '', q.name), skulls(q.skulls), el('p', '', q.desc),
      el('p', '', q.goods || q.food ? `곳: ${q.where}` : `곳: 가을빛 구릉, ${q.where}`, el('br', ''), `${q.goods ? '구할 것' : q.food ? '나를 것' : '잡을 것'}: ${q.foes}`, ...(q.goods ? [el('br', ''), `가진 것: ${goodsHeld(q.goods)}`] : []), el('br', ''), `품삯: ${t?.pay ?? q.pay}닢`, ...(t?.won || q.goods || tutorialQuest(q.id) ? [] : [el('br', ''), `기한: ${days <= 1 ? '오늘까지' : `오늘부터 ${days}일`}`])));
    if (no) info.append(el('p', 'no', REFUSED[no]));
    info.append(buttons);
    const fold = el('div', 'fold', el('article', '', picture(q), info));
    fold.onclick = (e) => { if (e.target === fold) fold.remove(); };
    panel.append(fold);
    back.focus();
  };
  draw();
  document.body.append(panel);
  panel.showModal();
  tabs.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
}
