// 큰 창 위쪽 탭 줄 ([내 정보] · [인연] · [기록] · [연대기] · [소지품]).
// 글 창(panels.ts)·인연 창(socialPanel.ts)·소지품 창(bagPanel.ts)이 같은 줄을 그린다.
// 인물 창(recordPanel.ts)은 제 탭([정보]·[재질]·[유물])을 같은 모양으로 그린다 (drawTabRow).

import { BASE_H, BASE_W, ctx } from '../render/screen';
import { type SpriteName, nine, sprite } from './assets';
import { addHit } from './hits';
import { playSfx } from './sfx';
import { GOLD, INK, clip, clipRect, text } from './text';
import { watching } from './watchMode';

export type GrimTab = 'stats' | 'social' | 'log' | 'chronicle' | 'bag';

export interface TabDef<T extends string> { id: T; label: string; icon: SpriteName }
const TABS: TabDef<GrimTab>[] = [
  { id: 'stats', label: '내 정보', icon: 'iconBody' },
  { id: 'social', label: '인연', icon: 'iconHeart' },
  { id: 'log', label: '기록', icon: 'iconBook' },
  { id: 'chronicle', label: '연대기', icon: 'iconScroll' },
  { id: 'bag', label: '소지품', icon: 'iconBag' },
];

/** 창(x, y) 위에 탭 줄을 그린다. 고르지 않은 탭을 누르면 onTab */
export function drawGrimTabs(x: number, y: number, active: GrimTab, onTab: (tab: GrimTab) => void) {
  const tabs = watching() ? TABS.filter((t) => t.id === 'log' || t.id === 'chronicle') : TABS; // 관전에는 주인공의 창이 없다
  drawTabRow(x, y, tabs, active, onTab, 'grim-tab');
}

/** 탭 줄 하나 */
export function drawTabRow<T extends string>(x: number, y: number, tabs: readonly TabDef<T>[], active: T, onTab: (tab: T) => void, hit: string) {
  tabs.forEach((t, idx) => {
    const tw = 50;
    const tx = x + 12 + idx * (tw + 3);
    const on = t.id === active;
    // 고르지 않은 탭도 글씨가 창 틀(y)보다 위에 오게 한다. 예전처럼 2칸 내려 그리면 창 틀이 글씨 아래를 덮었다
    const ty = on ? y - 13 : y - 12;
    // 흐리게 하는 것은 탭 바탕만. 글씨까지 흐리면 어두운 창 위에서 읽히지 않는다
    if (!on) ctx.globalAlpha = 0.72;
    nine(on ? 'tabGrimOn' : 'tabGrim', tx, ty, tw, 15);
    ctx.globalAlpha = 1;
    sprite(t.icon, tx + 6, ty + 3);
    clipRect(tx + 18, ty + 2, tw - 19, 11, () => {
      text(clip(t.label, 7, tw - 20), tx + 19, ty + 4, 7, on ? GOLD : INK);
    });
    if (!on) addHit(`${hit}-${t.id}`, tx, ty, tw, 14, () => { playSfx('click'); onTab(t.id); });
  });
}

/** 큰 창 뒤 지도·HUD를 어둡게 덮어 글이 잘 읽히게 한다 */
export function dimBehindPanel() {
  ctx.fillStyle = 'rgba(8, 5, 3, 0.86)';
  ctx.fillRect(0, 0, BASE_W, BASE_H);
}
