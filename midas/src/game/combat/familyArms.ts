// 유물 무기와 갑옷을 대열 전투에 들고 나간다 (docs/gear-village-plan.md 5단계). 장신구 효과는 worldGear가 따로 넘긴다.
// 새 수치를 두지 않는다: 버릇이 내는 힘은 비슷한 직업의 기술을 빌리고, 세기는 그 유물의 등급이다. 쥔 사람의 경험 단계는 보지 않는다 (2027-01-01 사용자 결정).
// 다 닳으면 한 등급 낮아지고 버릇은 남는다 (rules/relicArms.ts).
import type { Unit } from '../battle-dd/engine';
import { fullTier, grown, type Tier } from '../battle-dd/growth';
import { HEROES, type Profile, type ProfileArm } from '../battle-dd/roster';
import type { Npc, RelicArm } from '../core/types';
import { armDur, JOB_ARM, kindName, npcArm, npcPlate, plateHits, relicArmName, setOf, wearArm } from '../rules/relicArms';
import { RELIC_ARM_WEAR, RELIC_MAX, usesLeft } from '../rules/relicWear';

import { worndown } from '../rules/gearWear';

type Lent = [job: string, skill: string];
/** 겁쟁이가 막는 힘, 원한이 내는 피 */
const BRACE: Lent = ['captain', 'guard'], WOUND: Lent = ['guard', 'gash'];
/** 닳지 않는 무기의 횟수. 저장에 적히므로 Infinity를 쓰지 않는다 */
export const ENDLESS = 9999;

/** 이 유물 무기를 쥐었을 때의 버릇. 버릇이 없는 무기면 undefined */
export function habitOfArm(a: RelicArm): Profile['heirloom'] {
  if (!a.soul) return undefined;
  const tier = fullTier([0, 1, 2, 3, 4, 5, 6].find((l) => fullTier(l).weapon >= a.rank)!);
  const lent = ([job, skill]: Lent, fx: 'buff' | 'bleed') => grown(HEROES.find((h) => h.key === job)!, tier).skills.find((s) => s.id === skill)!.fx.find((f) => f.do === fx)!;
  return { habit: a.soul.habit, hates: a.soul.hates, brace: lent(BRACE, 'buff'), wound: lent(WOUND, 'bleed') };
}

/**
 * 주민의 판 자료. build = 무기 등급이 정해졌을 때의 몸.
 * 유물 무기가 있으면 제 보통 무기와 둘을 들고 나가 골라 쥔다. 보통 무기는 닳지 않는다.
 * 유물 갑옷은 장신구를 하나 더 끼우고, 경험이 정한 제 갑옷보다 등급이 높으면 그 등급으로 막는다. 내구도가 0이면 제 갑옷으로 돌아간다
 */
export function withRelics(n: Npc, job: string, base: Tier, build: (t: Tier) => Profile): Profile {
  const plate = npcPlate(n), a = npcArm(n, job);
  const tier: Tier = plate && armDur(plate) > 0 && plate.rank > base.armor ? { ...base, armor: plate.rank, relic: { armor: true } } : base;
  const plated = (p: Profile): Profile => (plate ? { ...p, plate: { hits: plateHits(plate), trinket: setOf(plate) } } : p);
  const own = plated(build(tier));
  if (!a) return own;
  const heirloom = habitOfArm(a);
  const holding = (weapon: number): Profile => ({ ...plated(build({ ...tier, weapon, relic: { ...tier.relic, weapon: true } })), heirloom });
  const arms: ProfileArm[] = [
    { id: 'own', item: JOB_ARM[job], name: kindName(JOB_ARM[job]), dur: RELIC_MAX, wear: 0, ranks: [tier.weapon, tier.weapon], uses: ENDLESS, fresh: own, spent: own },
    { id: a.key, item: a.of, name: relicArmName(a), dur: armDur(a), wear: RELIC_ARM_WEAR, ranks: [a.rank, worndown(a.rank)], halfWear: a.halfWear, uses: usesLeft(armDur(a), RELIC_ARM_WEAR, a.halfWear), fresh: holding(a.rank), spent: holding(worndown(a.rank)) },
  ];
  return { ...own, arms };
}

/** 이 판에서 유물 무기로 친 횟수 */
export const armUses = (u: Pick<Unit, 'used'>) => Object.entries(u.used).reduce((sum, [id, n]) => sum + (id.startsWith('arm:') && id !== 'arm:own' ? n : 0), 0);
/** 판에서 친 만큼, 맞은 만큼 주민의 유물이 닳는다. job = 싸운 직업 */
export function wearHeld(n: Npc, job: string, uses = 0, knocks = 0) {
  const a = npcArm(n, job), plate = npcPlate(n);
  if (a) wearArm(a, uses);
  if (plate) wearArm(plate, knocks);
}
