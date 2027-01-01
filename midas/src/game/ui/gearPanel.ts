// [내 정보] 위쪽 장비 칸: 무기·갑옷·장신구 세 칸을 그리고, 한 번 누르면 그 칸에 넣을 물건을 고른다.
// 입기·벗기 규칙은 rules/weapons.ts(equipGear·unequipGear)에 있고, 여기는 그리기와 고르기 창만 한다.
// 마우스 올리기로 정보를 띄우지 않는다. 누르면 고르기 창(ui/choice.ts)이 뜬다.

import { CB } from '../combat/combat';
import { playerJobs } from '../combat/rowDuel';
import { duelOpen } from '../combat/duel';
import { WORN_SLOTS, fitsJob, gameRelic, relicJobName, wearGameRelic } from '../rules/gameRelics';
import { relicDurLabel } from '../player/relicUse';
import { originOf } from '../rules/relicOrigin';
import { drawGameRelicIcon } from './gameRelicIcons';
import type { RelicArm } from '../core/types';
import { ITEM_NAMES } from '../player/inventory';
import { NOT_MINE, looseTrinkets } from '../player/gearBag';
import { P } from '../player/player';
import { GEAR, gearInfo, spareGear, GEAR_SLOTS, SLOT_NAME, armorSummary, changeBlock, equipGear, equippedIn, unequipGear, type GearSlot } from '../rules/weapons';
import { armOrigin, armsOf, dropRelic, holdRelic, isPlate, jobNow, relicArmLine, relicArmName, relicWorn, setTrinket } from '../rules/relicArms';
import { ARMOR, gearDur } from '../rules/gearWear';
import { RELIC_MAX } from '../rules/relicWear';
import { gearIcon, gearItemName } from '../rules/gearStages';
import { kitBlock, mendWithKit, expLevel, expLine, gradeLine, jobGrowth, jobName, skillRank, weaponRank } from '../rules/experience';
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

const slotLabel = (label: string, x: number, y: number, on: boolean) => text(label, x + Math.round((S - textWidth(label, 7)) / 2), y + S + 2, 7, on ? INK : DIM);

/** 장비 칸을 그리고 쓴 높이를 돌려준다 */
export function drawGearStrip(x: number, y: number): number {
  GEAR_SLOTS.forEach((slot, i) => {
    const sx = x + i * GAP;
    nine('grimSlot', sx, y, S, S);
    const relic = relicWorn(P, slot), own = equippedIn(P, slot), id = relic?.of ?? (own && gearIcon(P, own));
    if (id && hasItemIcon(id)) drawItemIcon(id, sx + 6, y + 6);
    else if (slot === 'weapon') {
      ctx.globalAlpha = 0.35; // 비었으면 단검을 흐리게
      drawItemIcon('dagger', sx + 6, y + 6);
      ctx.globalAlpha = 1;
    }
    if (id) corners('White', sx, y, S, S);
    slotLabel(SLOT_NAME[slot], sx, y, !!id);
    addHit(`gear-slot-${slot}`, sx, y, S, S + 10, () => {
      playSfx('click');
      openGearSlot(slot);
    });
  });
  text(armorSummary(P), x, y + S + 12, 7, INK);
  text(`${jobName(jobNow(P))} 경험 ${expLine(jobGrowth(P))}${expLevel(P) > 1 ? ` · 난이도 ${expLevel(P)}부터 쌓임` : ''} · 기술 ${skillRank(P) + 1}등급`, x, y + S + 23, 7, INK);
  text(gradeLine(P), x, y + S + 34, 7, INK);
  for (let slot = 0; slot < WORN_SLOTS; slot++) {
    const sx = x + (GEAR_SLOTS.length + slot) * GAP;
    const relic = P.wornRelics?.[slot];
    nine('grimSlot', sx, y, S, S);
    if (relic) {
      if (!fitsJob(relic, playerJobs())) ctx.globalAlpha = 0.35; // 쥔 무기의 직업이 맞지 않아 쉬는 중
      drawGameRelicIcon(relic, sx + 2, y + 2);
      ctx.globalAlpha = 1;
      corners('White', sx, y, S, S);
    }
    slotLabel('장신구', sx, y, !!relic);
    addHit(`worn-relic-${slot}`, sx, y, S, S + 10, () => openWornSlot(slot));
  }
  button('row-skills', x + (GEAR_SLOTS.length + WORN_SLOTS) * GAP, y + 1, '싸움 기술', openSkillPanel);
  return S + 48;
}

/** 유물 갑옷에 장신구를 끼우거나 뺀다 (가방의 [장비]에서도 부른다) */
export function openPlateTrinket(a: RelicArm) {
  const put = (id: string | null) => {
    const why = changeBlock(P, 'body', !!CB || duelOpen());
    if (why) log(why);
    else if (setTrinket(P, a, id)) playSfx('equip');
  };
  choose(`${relicArmName(a)}에 끼울 장신구`, [
    ...looseTrinkets().map((r) => ({ label: `${r.name} (${r.grade}${relicJobName(r.id) ? ` · ${relicJobName(r.id)}` : ''})`, fn: () => put(r.id) })),
    ...(a.trinket ? [{ label: '장신구 빼기', fn: () => put(null) }] : []),
    { label: '닫기', fn: () => {} },
  ]);
}

/** 유물 무기나 갑옷 하나: 누구였는지 읽고, 들거나 입고, 갑옷이면 장신구를 끼운다 */
function openRelic(a: RelicArm, slot: GearSlot) {
  const busy = () => !!CB || duelOpen();
  const on = relicWorn(P, slot) === a, inside = a.trinket && gameRelic(a.trinket)?.name;
  /** 싸움 중이거나, 갑옷인데 성 밖이면 까닭을 적고 멈춘다 */
  const stuck = () => { const why = changeBlock(P, slot, busy()); if (why) log(why); return !!why; };
  choose(`${relicArmLine(a)}${isPlate(a) ? `\n끼운 장신구: ${inside ?? '없음'}` : ''}\n${armOrigin(a)}`, [
    on ? { label: '[벗기]', fn: () => { if (!stuck()) { dropRelic(P, slot); playSfx('equip'); } } }
      : { label: slot === 'body' ? '입는다' : '든다', fn: () => { if (stuck()) return; const why = holdRelic(P, a); if (why) log(why); else playSfx('equip'); } },
    ...(isPlate(a) ? [{ label: '장신구 끼우기', fn: () => openPlateTrinket(a) }] : []),
    { label: '닫기', fn: () => {} },
  ]);
}

export function openWornSlot(slot: number) {
  if (CB || duelOpen()) return;
  const own = looseTrinkets();
  const job = (id: string) => (relicJobName(id) ? ` · ${relicJobName(id)}` : '');
  const jobs = playerJobs();
  const set = (id: string | null) => {
    if (id && !fitsJob(id, playerJobs())) return log(NOT_MINE);
    if (!CB && !duelOpen() && wearGameRelic(P, id, slot)) playSfx('equip');
  };
  const worn = P.wornRelics?.[slot];
  choose(worn ? `${gameRelic(worn)!.name}${job(worn)}${fitsJob(worn, jobs) ? '' : `\n${NOT_MINE}`}\n${originOf(worn)}` : '장신구 칸: 비어 있다', [
    { label: '[벗기]', fn: () => set(null) },
    // 지금 쓸 수 있는 것부터
    ...own.sort((a, b) => Number(fitsJob(b.id, jobs)) - Number(fitsJob(a.id, jobs))).map((r) => ({ label: `${r.name} (${r.grade}${job(r.id)})`, fn: () => set(r.id) })),
    { label: '닫기', fn: () => {} },
  ]);
}

/** 그 칸에 넣을 수 있는 가방 속 물건을 고른다. 첫 줄은 [벗기] */
export function openGearSlot(slot: GearSlot) {
  const cur = equippedIn(P, slot);
  const report = (r: { ok: boolean; msg: string }) => {
    log(r.msg);
    if (r.ok) playSfx('equip');
  };
  const own = spareGear(P, slot);
  const named = (id: string) => `${gearItemName(P, id)} ${weaponRank(P, id) + 1}등급 · ${GEAR[id] ? `내구도 ${gearDur(P, slot === 'body' ? ARMOR : id)}/${RELIC_MAX}` : relicDurLabel(id)}`;
  const worn = relicWorn(P, slot), arms = armsOf(P).filter((a) => isPlate(a) === (slot === 'body'));
  const opts = [
    {
      label: worn ? `[벗기] ${relicArmName(worn)}` : cur ? `[벗기] ${gearItemName(P, cur)}` : slot === 'weapon' ? '[벗기] (지금 단검)' : '[벗기] (비어 있다)',
      fn: () => {
        if (!worn) return report(unequipGear(P, slot, !!CB));
        const why = changeBlock(P, slot, !!CB);
        if (why) return log(why);
        dropRelic(P, slot);
        playSfx('equip');
      },
    },
    ...own.map((id) => ({
      label: `${named(id)}${gearInfo(id)?.hands === 2 ? ' (양손)' : ''}`,
      fn: () => report(equipGear(P, id, !!CB)),
    })),
    ...arms.map((a) => ({ label: relicArmLine(a), fn: () => openRelic(a, slot) })),
    ...(slot === 'body' && !kitBlock(P, !!CB) ? [{ label: `${ITEM_NAMES.armorKit}로 고친다`, fn: () => report(mendWithKit(P, !!CB)) }] : []),
    { label: '그만둔다', fn: () => {} },
  ];
  const head = worn ? `${SLOT_NAME[slot]} 칸: ${relicArmLine(worn)}` : cur ? `${SLOT_NAME[slot]} 칸: ${named(cur)}` : `${SLOT_NAME[slot]} 칸: ${slot === 'weapon' ? '단검' : '비어 있다'}`;
  choose(own.length || arms.length ? head : `${head}. 가방에 넣을 만한 것이 없다.`, opts);
}
