// 유물 무기와 유물 갑옷 (2026-12-31 사용자 결정, docs/gear-village-plan.md 5단계).
// 스스로 바꾼 온몸이든 뒤틀린 자의 굳은 몸이든 대장간에서 무기·갑옷·장신구 가운데 하나를 골라 만든다 (village/relicTrade.ts).
//   등급  1~5 가운데 하나가 같은 확률로 나온다. 영웅·전설 몸에서는 3등급부터 나온다. 벼리지는 못한다.
//         쥔 사람의 경험 단계와 상관없이 제 등급의 힘을 모두 낸다 (2027-01-01 사용자 결정)
//   무기  몸이 되기 전 그 사람의 버릇이 남는다. 0이면 한 등급 낮아진다
//   갑옷  장신구를 하나 더 끼운다. 보통 갑옷의 절반만 닳고, 0이면 막는 힘(다음 싸움부터)과 끼운 장신구가 모두 멎는다. 버릇은 없다
// 되살리는 것은 굳은 팔이나 굳은 몸이다. 유물 하나는 한 곳에만 있다: 식구의 몸이면 FamilyRelic.gear, 나머지는 지닌 사람의 relicArms.
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import type { Body, BodyGrade, Npc, Player, RelicArm } from '../core/types';
import { ITEM_NAMES } from '../player/inventory';
import { PLAYER_ID } from '../units/thoughts';
import { SCYTHE, gameRelic } from './gameRelics';
import { worndown } from './gearWear';
import { rawOrigin } from './relicOrigin';
import { carriesHalfWear, RELIC_ARM_WEAR, RELIC_MAX, wearAfter } from './relicWear';
import { equippedIn, type GearSlot } from './weapons';

export const PLATE = 'plateArmor';
/** 유물 무기로 만들 수 있는 종류. 차례는 대장간에서 고르는 순서다 */
export const ARM_KINDS = ['longsword', 'dagger', 'spear', 'bow', 'handAxe', 'flail', 'staff', 'greatsword'] as const;
/** 싸움 직업마다 쓰는 무기. 나머지 여섯 직업에는 유물 무기가 없다 (사용자 결정) */
export const JOB_ARM: Readonly<Record<string, string>> = {
  scout: 'dagger', physician: 'staff', knight: 'longsword', captain: 'flail', guard: 'spear', hunter: 'handAxe', smith: 'greatsword', archer: 'bow',
};
/** 물건 이름과 달리 부르는 것: 가방의 사냥활과 늘 지닌 단검 */
const KIND: Record<string, string> = { dagger: '단검', bow: '활', [PLATE]: '갑옷' };
export const kindName = (of: string) => KIND[of] ?? ITEM_NAMES[of];

/** 굳은 몸의 등급이 정하는 무기·갑옷 등급 (코드는 0~4) */
export function rollArmRank(grade: BodyGrade, seed: number, day: number): number {
  const low = grade === '영웅' || grade === '전설' ? 2 : 0;
  return low + Math.floor(lot01(seed, day, 1733) * (5 - low));
}
export const isPlate = (a: RelicArm) => a.of === PLATE;
export const relicArmName = (a: RelicArm) => `유물 ${kindName(a.of)}`;
export const armDur = (a: RelicArm) => a.dur ?? RELIC_MAX;
/** 유물 무기가 지금 내는 등급. 경험은 보지 않고, 내구도가 다하면 한 등급 낮다 */
export const armRankNow = (a: RelicArm) => (armDur(a) > 0 ? a.rank : worndown(a.rank));
/** 예: 유물 장검 3등급 (희귀) · 내구도 80/100 */
export const relicArmLine = (a: RelicArm) => `${relicArmName(a)} ${a.rank + 1}등급 (${a.grade}) · 내구도 ${armDur(a)}/${RELIC_MAX}`;
/** 유물 무기와 갑옷은 보통 장비의 절반만 닳는다 */
export const armAfter = (a: RelicArm, uses: number) => wearAfter(armDur(a), uses, RELIC_ARM_WEAR, a.halfWear);
/** 닳는다. 이번에 힘이 다했으면 true */
export function wearArm(a: RelicArm, uses: number): boolean {
  if (!uses || armDur(a) <= 0) return false;
  a.dur = armAfter(a, uses);
  if (!isPlate(a)) a.halfWear = a.dur ? carriesHalfWear(uses, a.halfWear) : undefined;
  return a.dur === 0;
}
/** 유물 갑옷이 몇 번 더 맞으면 끼운 장신구가 멎나 */
export const plateHits = (a: RelicArm) => Math.ceil(armDur(a) / RELIC_ARM_WEAR);

// ───────── 누가 지녔나 ─────────
type Holder = Npc | Player;
const idOf = (who: Holder) => (who.isPlayer ? PLAYER_ID : (who as Npc).id);
/** 이 사람이 지닌 유물 무기와 갑옷 모두 */
export const armsOf = (who: Holder): RelicArm[] => [...(who.relicArms ?? []),
  ...G.familyRelics.flatMap((r) => (r.gear && r.state.kind === 'held' && r.state.holderId === idOf(who) ? [r.gear] : []))];

/** 이 무기가 그 손을 받아들이나. 원한을 산 사람은 쥐지 못한다. 갑옷은 가리지 않는다 */
export const armAccepts = (a: RelicArm, id: number) => isPlate(a) || !a.soul?.refuses.includes(id);
/** 쥘 팔이 있나. 활은 두 팔이 있어야 한다 */
export function armsFit(a: Pick<RelicArm, 'of'>, body: Body): boolean {
  if (a.of === PLATE) return true;
  const arms = (['왼팔', '오른팔'] as const).filter((arm) => body[arm].hp > 0 && !body.trans?.[arm]);
  return a.of === 'bow' ? arms.length === 2 : arms.length > 0;
}
const usable = (who: Holder, a: RelicArm) => armAccepts(a, idOf(who)) && armsFit(a, who.body);
/** 주민이 싸움에서 쥐는 유물 무기: 제 직업의 것 가운데 지금 내는 등급이 높은 것 */
export const npcArm = (n: Npc, job: string) => armsOf(n).filter((a) => a.of === JOB_ARM[job] && usable(n, a)).sort((x, y) => armRankNow(y) - armRankNow(x))[0] as RelicArm | undefined;
export const npcPlate = (n: Npc) => armsOf(n).find(isPlate);

// ───────── 주인공의 장비 칸 ─────────
/** 그 칸에 든 유물. 보통 장비보다 앞선다 */
export const relicWorn = (p: Player, slot: GearSlot) => (p.relicWorn?.[slot] === undefined ? undefined : armsOf(p).find((a) => a.key === p.relicWorn![slot]));
/** 지금 든 무기의 종류. 아무것도 들지 않았으면 늘 지닌 단검이다 */
export const heldKind = (p: Player) => relicWorn(p, 'weapon')?.of ?? equippedIn(p, 'weapon') ?? 'dagger';
/** 그 무기를 쥐면 하는 싸움 직업. 갈증의 낫은 창처럼 싸운다 */
export const jobOfKind = (of: string) => (of === SCYTHE ? 'guard' : Object.keys(JOB_ARM).find((job) => JOB_ARM[job] === of) ?? 'scout');
/** 주인공의 지금 싸움 직업. 쥔 무기가 정한다 */
export const jobNow = (p: Player) => jobOfKind(heldKind(p));
/** 지금 든 무기와 같은 종류라 싸움에서 골라 쥘 수 있는 유물 무기. 칸에 든 것이 맨 앞이다 */
export function armsAtHand(p: Player): RelicArm[] {
  const worn = relicWorn(p, 'weapon'), of = heldKind(p);
  return armsOf(p).filter((a) => a.of === of && usable(p, a)).sort((x, y) => Number(y === worn) - Number(x === worn));
}
/** 유물이 손을 거부할 때 보이는 말 (2026-12-29 사용자 결정) */
export const COLD = '날이 서늘하게 식어 쥐어지지 않는다.';
/** 유물을 그 칸에 든다. 못 들면 까닭 */
export function holdRelic(p: Player, a: RelicArm): string | null {
  if (!armAccepts(a, PLAYER_ID)) return COLD;
  if (!armsFit(a, p.body)) return '쥘 팔이 모자라다.';
  p.relicWorn = { ...p.relicWorn, [isPlate(a) ? 'body' : 'weapon']: a.key };
  return null;
}
export const dropRelic = (p: Player, slot: GearSlot) => { if (p.relicWorn) delete p.relicWorn[slot]; };

// ───────── 갑옷에 끼우는 장신구 ─────────
/** 갑옷에 장신구를 끼우거나(id) 뺀다(null). 장신구 칸에 낀 것과 같은 것은 끼우지 못한다 */
export function setTrinket(who: Holder, plate: RelicArm, id: string | null): boolean {
  if (id !== null && (!gameRelic(id)?.gear || !who.relicBag?.includes(id) || who.wornRelics?.includes(id))) return false;
  if (id === null) delete plate.trinket;
  else plate.trinket = id;
  return true;
}
/** 유물 갑옷에 끼워 지금 힘을 내는 장신구 */
export const setOf = (plate: RelicArm | undefined) => (plate && armDur(plate) > 0 ? plate.trinket : undefined);

/** 이 유물이 누구였고 어쩌다 생겼나 */
export function armOrigin(a: RelicArm): string {
  const r = G.familyRelics.find((x) => x.gear?.key === a.key);
  return rawOrigin(r ?? a);
}
