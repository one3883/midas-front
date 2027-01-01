// 가방 속 장비: 받은 무기·갑옷·장신구는 모두 여기에 먼저 들어가고, 가방에서 골라 끼운다 (2027-01-01 사용자 결정).
// 보통 장비는 가방 칸(P.inv), 장신구는 P.relicBag, 유물 무기와 갑옷은 armsOf에 있다. 여기서는 그것을 한 목록으로 모으고 알맞은 규칙을 부르기만 한다.
// 그리기는 ui/gearBag.ts

import { playerJobs } from '../combat/rowDuel';
import { J } from '../core/korean';
import type { RelicArm } from '../core/types';
import { ARMOR, gearDur } from '../rules/gearWear';
import { fitsJob, gameRelic, relicJobName, wearGameRelic } from '../rules/gameRelics';
import { gearItemName } from '../rules/gearStages';
import { weaponRank } from '../rules/experience';
import { armOrigin, armsOf, dropRelic, holdRelic, isPlate, relicArmLine, relicArmName, relicWorn } from '../rules/relicArms';
import { originOf } from '../rules/relicOrigin';
import { RELIC_MAX } from '../rules/relicWear';
import { changeBlock, equipGear, equippedIn, gearInfo, spareGear, unequipGear, type GearSlot } from '../rules/weapons';
import { relicDurLabel } from './relicUse';
import { P } from './player';

export type WearSlot = GearSlot | 'trinket';
export const WEAR_SLOTS: readonly WearSlot[] = ['weapon', 'body', 'trinket'];
/** 가방의 장비 하나. key는 목록 안에서 하나뿐이다 */
export type BagGear = { key: string; slot: WearSlot; name: string; desc: string } & (
  { kind: 'gear'; id: string } | { kind: 'arm'; arm: RelicArm } | { kind: 'trinket'; id: string });

export const NOT_MINE = '[임시] 지금 쥔 무기로는 이 장신구가 힘을 내지 않는다.';

const gear = (id: string): BagGear => {
  const slot = gearInfo(id)!.slot, relic = gameRelic(id);
  return {
    key: `gear:${id}`, kind: 'gear', id, slot, name: gearItemName(P, id),
    desc: relic ? `${relic.desc} ${relicDurLabel(id)}` : `${weaponRank(P, id) + 1}등급 · 내구도 ${gearDur(P, slot === 'body' ? ARMOR : id)}/${RELIC_MAX}${gearInfo(id)!.hands === 2 ? ' · 양손' : ''}`,
  };
};
const arm = (a: RelicArm): BagGear => ({
  key: `arm:${a.key}`, kind: 'arm', arm: a, slot: isPlate(a) ? 'body' : 'weapon', name: relicArmName(a),
  desc: `${relicArmLine(a)}${isPlate(a) ? ` · 끼운 장신구: ${gameRelic(a.trinket ?? '')?.name ?? '없음'}` : ''}\n${armOrigin(a)}`,
});
const trinket = (id: string): BagGear => {
  const r = gameRelic(id)!, job = relicJobName(id);
  return { key: `trinket:${id}`, kind: 'trinket', id, slot: 'trinket', name: r.name, desc: `${r.grade}${job ? ` · ${job}` : ''} · ${r.lines.map((l) => l.text).join(' · ')}\n${originOf(id)}` };
};

/** 지금 그 칸에 끼운 것 */
export function wornGear(slot: WearSlot): BagGear | null {
  if (slot === 'trinket') return P.wornRelics?.[0] ? trinket(P.wornRelics[0]) : null;
  const relic = relicWorn(P, slot), id = equippedIn(P, slot);
  return relic ? arm(relic) : id ? gear(id) : null;
}

/** 어디에도 끼지 않은 장신구 */
export const looseTrinkets = () => (P.relicBag ?? []).flatMap((id) => {
  const r = gameRelic(id);
  return r?.gear && !r.weapon && !P.wornRelics?.includes(id) && !armsOf(P).some((a) => a.trinket === id) ? [r] : [];
});

/** 가방에 있고 끼지 않은 장비 모두: 무기, 갑옷, 장신구 순서 */
export function bagGear(): BagGear[] {
  const of = (slot: GearSlot) => {
    const held = relicWorn(P, slot), under = held && equippedIn(P, slot); // 유물을 들면 들고 있던 보통 장비는 유물에 가려진다
    return [...(under ? [gear(under)] : []), ...spareGear(P, slot).map(gear),
      ...armsOf(P).filter((a) => isPlate(a) === (slot === 'body') && a !== held).map(arm)];
  };
  return [...of('weapon'), ...of('body'), ...looseTrinkets().map((r) => trinket(r.id))];
}

/** 가방의 장비를 끼운다. 그 칸에 있던 것은 가방으로 돌아온다. 돌려주는 것은 알릴 말 */
export function putOnGear(g: BagGear, busy: boolean): string {
  if (g.slot === 'trinket') {
    if (busy) return changeBlock(P, 'weapon', true)!;
    if (g.kind !== 'trinket' || !fitsJob(g.id, playerJobs())) return NOT_MINE;
    return wearGameRelic(P, g.id, 0) ? `${J(g.name, '을', '를')} 끼웠다.` : NOT_MINE;
  }
  if (g.kind === 'gear' && equippedIn(P, g.slot) !== g.id) return equipGear(P, g.id, busy).msg;
  const why = changeBlock(P, g.slot, busy) ?? (g.kind === 'arm' ? holdRelic(P, g.arm) : null);
  if (why) return why;
  if (g.kind === 'gear') dropRelic(P, g.slot); // 유물에 가려져 있던 보통 장비로 돌아간다
  return `${J(g.name, '을', '를')} ${g.slot === 'weapon' ? '들었다' : '입었다'}.`;
}

/** 그 칸에 낀 것을 빼서 가방에 넣는다 */
export function takeOffGear(slot: WearSlot, busy: boolean): string {
  const g = wornGear(slot);
  if (!g) return '비어 있다.';
  if (slot === 'trinket') {
    if (busy) return changeBlock(P, 'weapon', true)!;
    wearGameRelic(P, null, 0);
    return `${J(g.name, '을', '를')} 뺐다.`;
  }
  if (g.kind !== 'arm') return unequipGear(P, slot, busy).msg;
  const why = changeBlock(P, slot, busy);
  if (why) return why;
  dropRelic(P, slot);
  return `${J(g.name, '을', '를')} ${slot === 'weapon' ? '내려놓았다' : '벗었다'}.`;
}
