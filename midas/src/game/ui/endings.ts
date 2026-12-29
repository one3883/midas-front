// 엔딩 화면: 플레이어가 죽거나, 다른 길로 떠나 이야기가 끝났을 때.

import { G } from '../core/state';
import { dateStr } from '../core/time';
import { dropCarriedCorpse } from '../map/corpses';
import { P, pname } from '../player/player';
import { markDailyRelicUse } from '../player/relicUse';
import { creatorOn, creatorRevive } from '../player/creatorMode';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { nine } from './assets';
import { addHit } from './hits';
import { log } from './log';
import { stopObserve, toggleObserve } from './observe';
import { openLife } from './panels';
import { GOLD, INK, lineH, text, textWidth, wrap } from './text';
import { button, buttonWidth } from './widgets';
import { addLifeMoment, stepPlayerLife } from '../village/playerLife';

/** 지금 떠 있는 엔딩 (없으면 null) */
let ending: { title: string; body: string; canWatch: boolean } | null = null;

export const endingOpen = () => !!ending;
export function closeEnding() {
  ending = null;
}

/** 플레이어가 죽는다. 제작자 모드면 죽지 않고 몸이 다 찬다. 대역 인형이 있으면 한 번 대신 받는다 */
export function die(why: string) {
  if (creatorOn()) {
    creatorRevive();
    return;
  }
  const pbody = P.body;
  if (P.doll > 0 && markDailyRelicUse(P, 'doll')) {
    pbody.몸통.hp = Math.max(pbody.몸통.hp, 4);
    pbody.머리.hp = Math.max(pbody.머리.hp, 2);
    log('[임시] 목에 건 대역 인형이 대신 맞았다. 숨이 돌아온다.');
    return;
  }
  stepPlayerLife();
  addLifeMoment({ kind: 'end', key: 'end', text: `${why} 숨이 멎었다.` });
  G.dead = true;
  dropCarriedCorpse(true);
  stopObserve();
  G.monthRun = null;
  ending = { title: '숨이 멎었다', body: `${why}\n${dateStr()}, ${pname()}의 숨이 멎었다.`, canWatch: false };
}

/** 플레이어 이야기가 끝난다 (마차, 탈출 등). 세계는 계속 지켜볼 수 있다 */
export function endPlayer(body: string) {
  stepPlayerLife();
  addLifeMoment({ kind: 'end', key: 'end', text: body.replace(/<br>/g, ' ').split(/(?<=[.!?]) /)[0] });
  P.gone = true;
  G.sel = null;
  stopObserve();
  G.monthRun = null;
  ending = { title: '이야기의 끝', body: body.replace(/<br>/g, '\n'), canWatch: true };
}

export function drawEnding() {
  if (!ending) return;
  const e = ending;
  ctx.fillStyle = 'rgba(0,0,0,.72)';
  ctx.fillRect(0, 0, BASE_W, BASE_H);
  addHit('end-bg', 0, 0, BASE_W, BASE_H, () => {}); // 뒤를 막는다
  const W = 260;
  const lines = wrap(e.body, 9, W - 24);
  const H = 40 + lines.length * lineH(9) + 24;
  const x = (BASE_W - W) / 2;
  const y = Math.max(4, (BASE_H - H) / 2);
  nine('panel', x, y, W, H);
  text(e.title, x + (W - textWidth(e.title, 11)) / 2, y + 8, 11, GOLD);
  lines.forEach((l, i) => text(l, x + 12, y + 26 + i * lineH(9), 9, INK));
  // 버튼
  const by = y + H - 22;
  const b1 = '처음부터 다시';
  const b2 = '세계만 계속 지켜보기';
  const b3 = '살아온 날들';
  const w1 = buttonWidth(b1);
  const w3 = buttonWidth(b3);
  const w2 = e.canWatch ? buttonWidth(b2) : 0;
  let bx = x + (W - w1 - w3 - 6 - (w2 ? w2 + 6 : 0)) / 2;
  bx += button('end-life', bx, by, b3, openLife) + 6;
  bx += button('end-restart', bx, by, b1, () => location.reload()) + 6;
  if (e.canWatch)
    button('end-watch', bx, by, b2, () => {
      ending = null;
      toggleObserve();
    });
}
