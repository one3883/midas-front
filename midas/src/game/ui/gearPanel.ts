// [내 정보] 위쪽 장비 칸: 무기·머리·몸·발·방패 다섯 칸을 그리고, 한 번 누르면 그 칸에 넣을 물건을 고른다.
// 입기·벗기 규칙은 rules/weapons.ts(equipGear·unequipGear)에 있고, 여기는 그리기와 고르기 창만 한다.
// 마우스 올리기로 정보를 띄우지 않는다. 누르면 고르기 창(ui/choice.ts)이 뜬다.

import { CB } from '../combat/combat';
import { duelOpen } from '../combat/duel';
import { gameRelic, wearGameRelic } from '../rules/gameRelics';
import { relicDurLabel } from '../player/relicUse';
import { SLOTS } from '../battle-dd/gear';
import { bodyRelicOf, FORM_NAME } from '../rules/familyRelics';
import { originOf } from '../rules/relicOrigin';
import { drawGameRelicIcon } from './gameRelicIcons';
import { ITEM_NAMES } from '../player/inventory';
import { P } from '../player/player';
import { gearInfo, spareGear, GEAR_SLOTS, SLOT_NAME, armorSummary, equipGear, equippedIn, unequipGear, type GearSlot } from '../rules/weapons';
import { expLevel, expLine, gradeLine, skillRank, weaponRank } from '../rules/experience';
import { ctx } from '../render/screen';
import { corners, nine } from './assets';
import { choose } from './choice';
import { addHit } from './hits';
import { drawItemIcon, hasItemIcon } from './itemIcons';
import { log } from './log';
import { playSfx } from './sfx';
import { openSkillPanel } from './skillPanel';
import { DIM, INK, text, textWidth } from './text';
import { button } from './widgets';

const S = 20; // 칸 크기
const GAP = 34; // 칸 간격 (이름표 폭)

/** 장비 칸을 그리고 쓴 높이를 돌려준다 */
export function drawGearStrip(x: number, y: number): number {
  GEAR_SLOTS.forEach((slot, i) => {
    const sx = x + i * GAP;
    nine('grimSlot', sx, y, S, S);
    const id = equippedIn(P, slot);
    if (id && hasItemIcon(id)) drawItemIcon(id, sx + 6, y + 6);
    else if (slot === 'weapon') {
      ctx.globalAlpha = 0.35; // 비었으면 단검을 흐리게
      drawItemIcon('dagger', sx + 6, y + 6);
      ctx.globalAlpha = 1;
    }
    if (id) corners('White', sx, y, S, S);
    const label = SLOT_NAME[slot];
    text(label, sx + Math.round((S - textWidth(label, 7)) / 2), y + S + 2, 7, id ? INK : DIM);
    addHit(`gear-slot-${slot}`, sx, y, S, S + 10, () => {
      playSfx('click');
      openGearSlot(slot);
    });
  });
  text(armorSummary(P), x, y + S + 12, 7, INK);
  text(`경험 ${expLine(P)}${expLevel(P) > 1 ? ` · 난이도 ${expLevel(P)}부터 쌓임` : ''} · 기술 ${skillRank(P) + 1}등급`, x, y + S + 23, 7, INK);
  text(gradeLine(P), x, y + S + 34, 7, INK);
  const row = y + S + 46;
  for (let slot = 0; slot < SLOTS; slot++) {
    const sx = x + slot * GAP;
    const relic = P.wornRelics?.[slot];
    nine('grimSlot', sx, row, S, S);
    if (relic) {
      drawGameRelicIcon(relic, sx + 2, row + 2);
      corners('White', sx, row, S, S);
    }
    addHit(`worn-relic-${slot}`, sx - 3, row - 2, S + 6, S + 6, () => openWornSlot(slot));
  }
  text('장신구', x + SLOTS * GAP, row + 5, 7, INK);
  button('row-skills', x + SLOTS * GAP + 30, row + 1, '싸움 기술', openSkillPanel);
  return 2 * S + 50;
}

export function openWornSlot(slot: number) {
  if (CB || duelOpen()) return;
  const own = (P.relicBag ?? []).flatMap((id) => {
    const r = gameRelic(id);
    return r?.gear && !P.wornRelics?.includes(id) ? [r] : [];
  });
  /** 온몸으로 만든 유물은 싸울 때의 역할도 적는다 */
  const role = (id: string) => {
    const r = bodyRelicOf(id);
    return r ? ` · ${FORM_NAME[r.form]} · ${relicDurLabel(id)}` : '';
  };
  const set = (id: string | null) => {
    if (!CB && !duelOpen() && wearGameRelic(P, id, slot)) playSfx('click');
  };
  const worn = P.wornRelics?.[slot];
  choose(worn ? `${gameRelic(worn)!.name}${role(worn)}\n${originOf(worn)}` : `장신구 ${slot + 1}`, [
    { label: '[벗기]', fn: () => set(null) },
    ...own.map((r) => ({ label: `${r.name} (${r.grade}${role(r.id)})`, fn: () => set(r.id) })),
    { label: '닫기', fn: () => {} },
  ]);
}

/** 그 칸에 넣을 수 있는 가방 속 물건을 고른다. 첫 줄은 [벗기] */
export function openGearSlot(slot: GearSlot) {
  const cur = equippedIn(P, slot);
  const report = (r: { ok: boolean; msg: string }) => {
    log(r.msg);
    if (r.ok) playSfx('click');
  };
  const own = spareGear(P, slot);
  const named = (id: string) => (slot === 'weapon' ? `${ITEM_NAMES[id]} ${weaponRank(P, id) + 1}등급` : ITEM_NAMES[id]);
  const opts = [
    {
      label: cur ? `[벗기] ${ITEM_NAMES[cur]}` : slot === 'weapon' ? '[벗기] (지금 단검)' : '[벗기] (비어 있다)',
      fn: () => report(unequipGear(P, slot, !!CB)),
    },
    ...own.map((id) => ({
      label: `${named(id)}${gearInfo(id)?.hands === 2 ? ' (양손)' : ''}`,
      fn: () => report(equipGear(P, id, !!CB)),
    })),
    { label: '그만둔다', fn: () => {} },
  ];
  const head = cur ? `${SLOT_NAME[slot]} 칸: ${named(cur)}` : `${SLOT_NAME[slot]} 칸: ${slot === 'weapon' ? '단검' : '비어 있다'}`;
  choose(own.length ? head : `${head}. 가방에 넣을 만한 것이 없다.`, opts);
}
