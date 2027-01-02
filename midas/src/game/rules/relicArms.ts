// 유물 무기 (2026-12-31 사용자 결정, docs/gear-village-plan.md 5단계). 유물 갑옷은 없앴다 (2027-01-01 사용자 결정, 옛 저장은 village/oldRelics.ts platesToTrinkets).
// 스스로 바꾼 온몸이든 뒤틀린 자의 굳은 몸이든 대장간에서 무기나 장신구를 골라 만든다 (village/relicTrade.ts).
//   등급  1~5 가운데 하나가 같은 확률로 나온다. 영웅·전설 몸에서는 3등급부터 나온다. 벼리지는 못한다.
//         쥔 사람의 경험 단계와 상관없이 제 등급의 힘을 모두 낸다 (2027-01-01 사용자 결정)
//   무기  뒤틀린 자의 재질 갑옷을 뚫고, 몸이 되기 전 그 사람의 버릇이 남는다. 0이면 되살릴 때까지 쥐지 못한다
// 되살리는 것은 굳은 팔이나 굳은 몸이다. 유물 하나는 한 곳에만 있다: 식구의 몸이면 FamilyRelic.gear, 나머지는 지닌 사람의 relicArms.
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import type { Body, BodyGrade, Npc, Player, RelicArm } from '../core/types';
import { ITEM_NAMES } from '../player/inventory';
import { PLAYER_ID } from '../units/thoughts';
import { SCYTHE } from './gameRelics';
import { weaponStats } from './gearStats';
import { rawOrigin } from './relicOrigin';
import { asleepText, carriesHalfWear, RELIC_ARM_WEAR, RELIC_MAX, wearAfter } from './relicWear';
import { readyWeapon } from './weapons';

/** 갑옷이 물건이던 옛 저장의 번호 (rules/weapons.ts retireOldGear, village/oldRelics.ts) */
export const PLATE = 'plateArmor';
/** 유물 무기로 만들 수 있는 종류. 차례는 대장간에서 고르는 순서다 */
export const ARM_KINDS = ['longsword', 'dagger', 'spear', 'bow', 'handAxe', 'flail', 'staff', 'greatsword'] as const;
/** 싸움 직업마다 쓰는 무기. 나머지 여섯 직업에는 유물 무기가 없다 (사용자 결정) */
export const JOB_ARM: Readonly<Record<string, string>> = {
  scout: 'dagger', physician: 'staff', knight: 'longsword', captain: 'flail', guard: 'spear', hunter: 'handAxe', smith: 'greatsword', archer: 'bow',
};
/** 물건 이름과 달리 부르는 것: 가방의 사냥활과 늘 지닌 단검 */
const KIND: Record<string, string> = { dagger: '단검', bow: '활' };
export const kindName = (of: string) => KIND[of] ?? ITEM_NAMES[of];

/** 굳은 몸의 등급이 정하는 무기 등급 (코드는 0~4) */
export function rollArmRank(grade: BodyGrade, seed: number, day: number): number {
  const low = grade === '영웅' || grade === '전설' ? 2 : 0;
  return low + Math.floor(lot01(seed, day, 1733) * (5 - low));
}
export const relicArmName = (a: RelicArm) => `유물 ${kindName(a.of)}`;
export const armDur = (a: RelicArm) => a.dur ?? RELIC_MAX;
/** 아직 쓸 힘이 남았나. 다 닳으면 되살릴 때까지 쥐지 못한다 */
export const armAwake = (a: RelicArm) => armDur(a) > 0;
/** 이 유물 무기를 쥐면 내는 수치. 쥔 사람의 경험과 상관없다 */
export const relicArmStats = (a: RelicArm) => weaponStats(jobOfKind(a.of), a.rank);
/** 예: 희귀 · 내구도 80/100 */
export const relicArmState = (a: RelicArm) => `${a.grade} · 내구도 ${armDur(a)}/${RELIC_MAX}`;
/** 예: 유물 장검 (희귀 · 내구도 80/100) · 피해 8-16 · 치명타 5% · 속도 2 */
export const relicArmLine = (a: RelicArm) => `${relicArmName(a)} (${relicArmState(a)}) · ${relicArmStats(a)}`;
/** 유물 무기는 한 번에 반 칸씩 닳는다 */
export const armAfter = (a: RelicArm, uses: number) => wearAfter(armDur(a), uses, RELIC_ARM_WEAR, a.halfWear);
/** 닳는다. 이번에 힘이 다했으면 true */
export function wearArm(a: RelicArm, uses: number): boolean {
  if (!uses || armDur(a) <= 0) return false;
  a.dur = armAfter(a, uses);
  a.halfWear = a.dur ? carriesHalfWear(uses, a.halfWear) : undefined;
  return a.dur === 0;
}

// ───────── 누가 지녔나 ─────────
type Holder = Npc | Player;
const idOf = (who: Holder) => (who.isPlayer ? PLAYER_ID : (who as Npc).id);
/** 이 사람이 지닌 유물 무기 모두 */
export const armsOf = (who: Holder): RelicArm[] => [...(who.relicArms ?? []),
  ...G.familyRelics.flatMap((r) => (r.gear && r.state.kind === 'held' && r.state.holderId === idOf(who) ? [r.gear] : []))];

/** 이 무기가 그 손을 받아들이나. 원한을 산 사람은 쥐지 못한다 */
export const armAccepts = (a: RelicArm, id: number) => !a.soul?.refuses.includes(id);
/** 쥘 팔이 있나. 활은 두 팔이 있어야 한다 */
export function armsFit(a: Pick<RelicArm, 'of'>, body: Body): boolean {
  const arms = (['왼팔', '오른팔'] as const).filter((arm) => body[arm].hp > 0 && !body.trans?.[arm]);
  return a.of === 'bow' ? arms.length === 2 : arms.length > 0;
}
const usable = (who: Holder, a: RelicArm) => armAwake(a) && armAccepts(a, idOf(who)) && armsFit(a, who.body);
/** 주민이 싸움에서 쥐는 유물 무기: 제 직업의 것 가운데 힘이 남은 것. 주인공이 준 것이 먼저이고, 그다음은 등급이 높은 것이다 */
export const npcArm = (n: Npc, job: string) => armsOf(n).filter((a) => a.of === JOB_ARM[job] && usable(n, a))
  .sort((x, y) => Number(!!n.giftRelics?.includes(y.key)) - Number(!!n.giftRelics?.includes(x.key)) || y.rank - x.rank)[0] as RelicArm | undefined;

// ───────── 주인공의 장비 칸 ─────────
/** 무기 칸에 든 유물. 보통 무기보다 앞선다. 다 닳으면 되살릴 때까지 밑에 든 보통 무기가 나온다 */
export const relicWorn = (p: Player) => (p.relicWorn?.weapon === undefined ? undefined : armsOf(p).find((a) => a.key === p.relicWorn!.weapon && armAwake(a)));
/** 지금 든 무기의 종류. 아무것도 들지 않았으면 늘 지닌 단검이다 */
export const heldKind = (p: Player) => relicWorn(p)?.of ?? readyWeapon(p) ?? 'dagger';
/** 그 무기를 쥐면 하는 싸움 직업. 갈증의 낫은 창처럼 싸운다 */
export const jobOfKind = (of: string) => (of === SCYTHE ? 'guard' : Object.keys(JOB_ARM).find((job) => JOB_ARM[job] === of) ?? 'scout');
/** 주인공의 지금 싸움 직업. 쥔 무기가 정한다 */
export const jobNow = (p: Player) => jobOfKind(heldKind(p));
/** 지금 든 무기와 같은 종류라 싸움에서 골라 쥘 수 있는 유물 무기. 칸에 든 것이 맨 앞이다 */
export function armsAtHand(p: Player): RelicArm[] {
  const worn = relicWorn(p), of = heldKind(p);
  return armsOf(p).filter((a) => a.of === of && usable(p, a)).sort((x, y) => Number(y === worn) - Number(x === worn));
}
/** 유물이 손을 거부할 때 보이는 말 (2026-12-29 사용자 결정) */
export const COLD = '날이 서늘하게 식어 쥐어지지 않는다.';
/** 유물 무기를 든다. 못 들면 까닭 */
export function holdRelic(p: Player, a: RelicArm): string | null {
  if (!armAccepts(a, PLAYER_ID)) return COLD;
  if (!armAwake(a)) return asleepText(relicArmName(a));
  if (!armsFit(a, p.body)) return '쥘 팔이 모자라다.';
  p.relicWorn = { weapon: a.key };
  return null;
}
export const dropRelic = (p: Player) => { if (p.relicWorn) delete p.relicWorn.weapon; };

/** 이 유물이 누구였고 어쩌다 생겼나 */
export function armOrigin(a: RelicArm): string {
  const r = G.familyRelics.find((x) => x.gear?.key === a.key);
  return rawOrigin(r ?? a);
}
