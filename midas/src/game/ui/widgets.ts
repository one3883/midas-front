// 버튼 하나 그리기 (높이 16) + 누르기 등록.

import { ctx } from '../render/screen';
import { type SpriteName, nine, sprite, uiDressed } from './assets';
import { addHit, press } from './hits';
import { playSfx } from './sfx';
import { type FontKey, DARK, INK, clip, clipRect, text, textWidth, lineH } from './text';

export interface ButtonOpts {
  icon?: SpriteName; // 왼쪽 아이콘 (16×16)
  disabled?: boolean;
  on?: boolean; // 골라 둔 상태
  font?: FontKey;
  minW?: number;
  maxW?: number; // 지정하면 버튼 최대 폭을 이 값으로 제한
  lines?: string[]; // 긴 글을 여러 줄로 나눠 쓴다 (label 대신 그린다). 버튼 높이는 linesHeight
  h?: number; // 높이 (보통 줄 수대로)
  quiet?: true; // 누르는 소리를 내지 않는다: 행동 버튼(땅 갈기·공격)은 그 행동의 소리만 난다
  dark?: boolean; // 지도 위 HUD 버튼: 옛 그림일 때만 테두리 안쪽에 반투명 검은 바탕을 깐다
}

export const BTN_H = 16;
/** 아이콘이 글자 앞에서 차지하는 폭 */
const ICON_W = 17;

/** 글이 n줄인 버튼의 높이 */
export const linesHeight = (n: number) => BTN_H + (Math.max(1, n) - 1) * (lineH(9) + 2);

/** 버튼 폭 (그리기 전에 줄 맞추기용) */
export function buttonWidth(label: string, o: ButtonOpts = {}): number {
  const tw = label ? textWidth(label, o.font ?? 9) : 0;
  const raw = Math.max(o.minW ?? 0, tw + (o.icon ? ICON_W : 0) + (label ? 10 : 5));
  return o.maxW ? Math.min(raw, o.maxW) : raw;
}

/** 누를 때 할 일. 조용한 버튼이 아니면 누르는 소리를 앞에 낸다 */
export const onPress = (fn: () => void, quiet?: true) => (quiet ? fn : () => { playSfx('click'); fn(); });

/** 버튼을 그리고 누르면 fn. 돌려주는 값은 버튼 폭 */
export function button(id: string, x: number, y: number, label: string, fn: () => void, o: ButtonOpts = {}, w?: number): number {
  const bw = w ?? buttonWidth(label, o);
  const down = press.id === id && !o.disabled;
  const bh = o.h ?? linesHeight(o.lines?.length ?? 1);
  const ty = y + (o.h ? Math.floor((bh - BTN_H) / 2) : 0); // 높이를 정해 준 단추는 글자를 가운데에
  nine(down ? 'buttonDown' : o.on ? 'buttonOn' : 'button', x, y, bw, bh);
  if (o.dark && !uiDressed()) {
    ctx.fillStyle = 'rgba(0,0,0,.62)';
    ctx.fillRect(Math.round(x) + 2, Math.round(y) + 2, Math.max(0, bw - 4), bh - 4);
  }
  if (o.disabled) ctx.globalAlpha = 0.45;
  let tx = x + 5;
  if (o.icon) {
    sprite(o.icon, label ? x + 6 : x + bw / 2 - 4, y + (bh - 8) / 2);
    tx = x + 3 + ICON_W;
  }
  if (label) {
    const f = o.font ?? 9;
    const availW = Math.max(4, bw - (tx - x) - 3);
    const shown = (o.lines ?? [label]).map((l) => clip(l, f, availW));
    if (!o.icon && !o.lines) tx = x + Math.max(5, Math.round((bw - textWidth(shown[0], f)) / 2)); // 폭을 정해 준 단추는 글자를 가운데에
    clipRect(x + 2, y + 1, bw - 4, bh - 2, () => {
      shown.forEach((l, i) => text(l, tx, ty + (f === 7 ? 4 : 3) + i * lineH(f), f, uiDressed() && (down || !o.on) ? DARK : INK));
    });
  }
  ctx.globalAlpha = 1;
  if (!o.disabled) addHit(id, x, y, bw, bh, onPress(fn, o.quiet));
  return bw;
}
