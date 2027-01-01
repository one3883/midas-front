// 소지품 창의 [장비] 보기: 위에는 지금 낀 무기·갑옷·장신구, 아래에는 가방에 있는 장비.
// 한 번 누르면 설명이 나오고 [끼우기]·[빼기]로 바꾼다. 규칙은 player/gearBag.ts

import { CB } from '../combat/combat';
import { duelOpen } from '../combat/duel';
import { WEAR_SLOTS, bagGear, putOnGear, takeOffGear, wornGear, type BagGear, type WearSlot } from '../player/gearBag';
import { P } from '../player/player';
import { gearIcon } from '../rules/gearStages';
import { isPlate } from '../rules/relicArms';
import { corners, nine } from './assets';
import { drawGameRelicIcon, hasGameRelicIcon } from './gameRelicIcons';
import { openPlateTrinket } from './gearPanel';
import { addHit } from './hits';
import { drawItemIcon, hasItemIcon } from './itemIcons';
import { log } from './log';
import { playSfx } from './sfx';
import { DIM, GOLD, INK, clip, text, textWidth, wrap } from './text';
import { button } from './widgets';

const S = 20, GAP = 1, ROWS = 2;
const LABEL: Record<WearSlot, string> = { weapon: '무기', body: '갑옷', trinket: '장신구' };
let picked = '', page = 0;

function icon(g: BagGear, x: number, y: number) {
  const id = g.kind === 'arm' ? g.arm.of : g.id;
  if (g.kind !== 'arm' && hasGameRelicIcon(id)) drawGameRelicIcon(id, x + 2, y + 2);
  else if (hasItemIcon(id)) drawItemIcon(g.kind === 'arm' ? id : gearIcon(P, id), x + 6, y + 6);
  if (g.kind === 'arm') text('유물', x + 1, y + 1, 7, GOLD, '#000000');
}

/** 장비를 바꾸고 결과를 적는다. 정말 바뀌었을 때만 쇠붙이 소리가 나고, 못 바꿨으면 버튼 소리다 */
export function changeGear(slot: BagGear['slot'], change: () => string) {
  const was = wornGear(slot)?.key;
  log(change());
  playSfx(wornGear(slot)?.key === was ? 'click' : 'equip');
}

/** (x, y)부터 w 너비로 그린다. bottom = 아래 단추 줄의 높이 */
export function drawGearBag(x: number, y: number, w: number, bottom: number) {
  const cell = (g: BagGear | null, hit: string, sx: number, sy: number) => {
    nine('grimSlot', sx, sy, S, S);
    if (!g) return;
    icon(g, sx, sy);
    if (picked === g.key) corners('White', sx, sy, S, S);
    addHit(hit, sx, sy, S, S, () => { playSfx('click'); picked = g.key; });
  };

  const third = Math.floor(w / WEAR_SLOTS.length);
  const worn = WEAR_SLOTS.map((slot) => wornGear(slot));
  WEAR_SLOTS.forEach((slot, i) => {
    const sx = x + i * third;
    cell(worn[i], `bag-worn-${slot}`, sx, y);
    text(LABEL[slot], sx + S + 4, y + 1, 7, DIM);
    text(clip(worn[i]?.name ?? (slot === 'weapon' ? '단검' : '없음'), 7, third - S - 8), sx + S + 4, y + 11, 7, INK);
  });

  const list = bagGear(), cols = Math.max(1, Math.floor((w + GAP) / (S + GAP))), per = cols * ROWS, pages = Math.max(1, Math.ceil(list.length / per));
  page = Math.min(page, pages - 1);
  const gy = y + S + 6;
  for (let i = 0; i < per; i++) cell(list[page * per + i] ?? null, `bag-gear-${i}`, x + (i % cols) * (S + GAP), gy + Math.floor(i / cols) * (S + GAP));

  const dy = gy + ROWS * (S + GAP) + 4;
  const on = worn.find((g) => g?.key === picked), g = on ?? list.find((e) => e.key === picked);
  if (g) {
    text(clip(g.name, 9, w), x, dy, 9, GOLD);
    g.desc.split('\n').flatMap((l) => wrap(l, 7, w)).slice(0, Math.max(1, Math.floor((bottom - dy - 14) / 9))).forEach((l, i) => text(l, x, dy + 12 + i * 9, 7, DIM));
    const busy = !!CB || duelOpen();
    button('bag-gear-wear', x + w - 86, bottom, on ? '빼기' : '끼우기', () => changeGear(g.slot, () => (on ? takeOffGear(g.slot, busy) : putOnGear(g, busy))), {}, 42);
    if (g.kind === 'arm' && isPlate(g.arm)) button('bag-gear-trinket', x + w - 168, bottom, '장신구 끼우기', () => openPlateTrinket(g.arm), {}, 78);
  } else text(list.length ? '장비를 누르면 설명이 나온다.' : '가방에 장비가 없다.', x, dy, 7, DIM);

  if (pages > 1) {
    const c = `${page + 1}/${pages}`;
    button('bag-gear-prev', x, bottom, '◀', () => { playSfx('click'); page = Math.max(0, page - 1); }, { disabled: page === 0 }, 20);
    text(c, x + 24, bottom + 4, 7, DIM);
    button('bag-gear-next', x + 28 + textWidth(c, 7), bottom, '▶', () => { playSfx('click'); page = Math.min(pages - 1, page + 1); }, { disabled: page >= pages - 1 }, 20);
  }
}
