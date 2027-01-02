// 가방 속 장비: 받은 무기·장신구는 모두 여기에 먼저 들어가고, 가방에서 골라 끼운다 (2027-01-01 사용자 결정).
// 보통 장비는 가방 칸(P.inv), 장신구는 P.relicBag, 유물 무기는 armsOf에 있다. 여기서는 그것을 한 목록으로 모으고 알맞은 규칙을 부르기만 한다.
// 그리기는 ui/gearBag.ts

import { playerJobs } from '../combat/rowDuel';
import { J } from '../core/korean';
import type { RelicArm } from '../core/types';
import { fitsJob, gameRelic, relicJobName, wearGameRelic } from '../rules/gameRelics';
import { armorIcon, armorName, gearItemName } from '../rules/gearStages';
import { armorPower, armorRank, weaponPower } from '../rules/experience';
import { armOrigin, armsOf, dropRelic, holdRelic, relicArmName, relicArmState, relicArmStats, relicWorn } from '../rules/relicArms';
import { originOf } from '../rules/relicOrigin';
import { changeBlock, equipGear, equippedIn, gearInfo, spareGear, unequipGear, type GearSlot } from '../rules/weapons';
import { relicDurLabel } from './relicUse';
import { P } from './player';

/** 장신구 칸은 둘이고, 차례가 P.wornRelics의 자리다 */
const TRINKETS = ['trinket', 'trinket2'] as const;
type TrinketSlot = (typeof TRINKETS)[number];
/** 갑옷은 물건이 아니라 몸에 붙은 단계라 보이기만 하고 빼지 못한다 (village/armorer.ts) */
export type WearSlot = GearSlot | 'body' | TrinketSlot;
export const WEAR_SLOTS: readonly WearSlot[] = ['weapon', 'body', ...TRINKETS];
const isTrinket = (slot: WearSlot): slot is TrinketSlot => slot === 'trinket' || slot === 'trinket2';
/** 가방의 장신구가 들어갈 칸: 빈 칸, 둘 다 찼으면 앞 칸 */
const nextTrinket = () => TRINKETS.find((_, i) => !P.wornRelics?.[i]) ?? TRINKETS[0];
/** 가방의 장비 하나. key는 목록 안에서 하나뿐이다 */
export type BagGear = { key: string; slot: WearSlot; name: string; desc: string } & (
  { kind: 'gear'; id: string } | { kind: 'arm'; arm: RelicArm } | { kind: 'trinket'; id: string } | { kind: 'armor'; icon: string });

export const NOT_MINE = '[임시] 지금 쥔 무기로는 이 장신구가 힘을 내지 않는다.';

const gear = (id: string): BagGear => {
  const relic = gameRelic(id);
  return {
    key: `gear:${id}`, kind: 'gear', id, slot: 'weapon', name: gearItemName(P, id),
    desc: relic ? `${relic.grade} · ${relicDurLabel(id)}\n${weaponPower(P, id)}\n${relic.desc}` : `${weaponPower(P, id)}${gearInfo(id)!.hands === 2 ? ' · 양손' : ''}`,
  };
};
const arm = (a: RelicArm): BagGear => ({
  key: `arm:${a.key}`, kind: 'arm', arm: a, slot: 'weapon', name: relicArmName(a),
  desc: `${relicArmState(a)}\n${relicArmStats(a)}\n${armOrigin(a)}`,
});
const trinket = (id: string, slot: TrinketSlot): BagGear => {
  const r = gameRelic(id)!, job = relicJobName(id);
  return { key: `trinket:${id}`, kind: 'trinket', id, slot, name: r.name, desc: `${r.grade}${job ? ` · ${job}` : ''} · ${r.lines.map((l) => l.text).join(' · ')}\n${originOf(id)}` };
};

const armor = (): BagGear => ({
  key: 'armor', kind: 'armor', icon: armorIcon(armorRank(P)), slot: 'body', name: armorName(armorRank(P)),
  desc: `${armorPower(P)}\n[임시] 대장간에서 돈을 내면 한 단계 오른다.`,
});

/** 지금 그 칸에 끼운 것 */
export function wornGear(slot: WearSlot): BagGear | null {
  if (isTrinket(slot)) { const id = P.wornRelics?.[TRINKETS.indexOf(slot)]; return id ? trinket(id, slot) : null; }
  if (slot === 'body') return armor();
  const relic = relicWorn(P), id = equippedIn(P, slot);
  return relic ? arm(relic) : id ? gear(id) : null;
}

/** 어디에도 끼지 않은 장신구 */
export const looseTrinkets = () => (P.relicBag ?? []).flatMap((id) => {
  const r = gameRelic(id);
  return r?.gear && !r.weapon && !P.wornRelics?.includes(id) ? [r] : [];
});

/** 가방에 있고 끼지 않은 장비 모두: 무기, 장신구 순서 */
export function bagGear(): BagGear[] {
  const held = relicWorn(P), under = held && equippedIn(P, 'weapon'); // 유물을 들면 들고 있던 보통 무기는 유물에 가려진다
  return [...(under ? [gear(under)] : []), ...spareGear(P, 'weapon').map(gear), ...armsOf(P).filter((a) => a !== held).map(arm), ...looseTrinkets().map((r) => trinket(r.id, nextTrinket()))];
}

/** 가방의 장비를 끼운다. 그 칸에 있던 것은 가방으로 돌아온다. 돌려주는 것은 알릴 말 */
export function putOnGear(g: BagGear, busy: boolean): string {
  if (isTrinket(g.slot)) {
    if (busy) return changeBlock(true)!;
    if (g.kind !== 'trinket' || !fitsJob(g.id, playerJobs())) return NOT_MINE;
    return wearGameRelic(P, g.id, TRINKETS.indexOf(g.slot)) ? `${J(g.name, '을', '를')} 끼웠다.` : NOT_MINE;
  }
  if (g.kind === 'gear' && equippedIn(P, 'weapon') !== g.id) return equipGear(P, g.id, busy).msg;
  const why = changeBlock(busy) ?? (g.kind === 'arm' ? holdRelic(P, g.arm) : null);
  if (why) return why;
  if (g.kind === 'gear') dropRelic(P); // 유물에 가려져 있던 보통 장비로 돌아간다
  return `${J(g.name, '을', '를')} 들었다.`;
}

/** 그 칸에 낀 것을 빼서 가방에 넣는다 */
export function takeOffGear(slot: WearSlot, busy: boolean): string {
  const g = wornGear(slot);
  if (!g || slot === 'body') return '비어 있다.';
  if (isTrinket(slot)) {
    if (busy) return changeBlock(true)!;
    wearGameRelic(P, null, TRINKETS.indexOf(slot));
    return `${J(g.name, '을', '를')} 뺐다.`;
  }
  if (g.kind !== 'arm') return unequipGear(P, slot, busy).msg;
  const why = changeBlock(busy);
  if (why) return why;
  dropRelic(P);
  return `${J(g.name, '을', '를')} 내려놓았다.`;
}
