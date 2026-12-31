// 식구로 만든 유물을 대열 전투에 들고 나간다 (docs/relic-economy-plan.md 3단계). 장신구 효과는 worldGear가 따로 넘긴다.
// 새 수치를 두지 않는다: 역할과 기벽은 비슷한 직업의 기술을 빌리고, 세기는 주인공이 들 수 있는 가장 센 무기의 등급이다.
// 기술은 싸움마다 처음 횟수로 다시 시작하고, 쓴 만큼 내구도가 닳는다. 다 닳으면 기술만 꺼지고 기벽은 남는다 (rules/relicWear.ts).
import { fullTier, grown } from '../battle-dd/growth';
import { HEIRLOOM } from '../battle-dd/heirloom';
import { HEROES, type Profile, type Skill } from '../battle-dd/roster';
import { G } from '../core/state';
import type { Body, FamilyRelic, Npc } from '../core/types';
import { P } from '../player/player';
import { accepts, armsFit, wornFamilyRelic } from '../rules/familyRelics';
import { familyDur, usesLeft, wearFamily } from '../rules/relicWear';
import { PLAYER_ID } from '../units/thoughts';
import { WAND_CHARGES } from '../units/wand';

type Lent = [job: string, skill: string];
const FORMS: Record<FamilyRelic['form'], { from: Lent; name: string }> = {
  sword: { from: ['smith', 'hammer'], name: '유물 검으로 베기' },
  shield: { from: ['captain', 'ram'], name: '유물 방패로 밀치기' },
  bow: { from: ['archer', 'snipe'], name: '유물 활로 쏘기' },
  scythe: { from: ['frost', 'drag'], name: '낫을 걸어 끌어내기' },
};
/** 겁쟁이가 막는 힘, 원한이 내는 피 */
const BRACE: Lent = ['captain', 'guard'], WOUND: Lent = ['guard', 'gash'];
/** 살아서 도와준 사람이 쥐면 이만큼 더 버틴다 */
const THANKS = 1.25;

export const heldFamilyRelic = (n: Npc) => G.familyRelics.find((r) => r.state.kind === 'held' && r.state.holderId === n.id);
/** 쓸 수 있는 횟수. 고마움이 남은 유물은 그 사람 손에서 더 오래 버틴다 */
export const relicCharges = (r: FamilyRelic, holderId: number) =>
  (r.relation?.kind === 'gratitude' && r.relation.targets.includes(holderId) ? Math.round(WAND_CHARGES * THANKS) : WAND_CHARGES);

function arm(p: Profile, relic: FamilyRelic | undefined, id: number, body: Body, rank: number): Profile {
  if (!relic || !accepts(relic, id) || !armsFit(relic, body)) return p;
  const tier = fullTier([0, 1, 2, 3, 4, 5, 6].find((l) => fullTier(l).weapon >= rank)!);
  const borrow = ([job, skill]: Lent) => {
    const lender = grown(HEROES.find((h) => h.key === job)!, tier);
    return { lender, lent: lender.skills.find((s) => s.id === skill)! };
  };
  const { lender, lent } = borrow(FORMS[relic.form].from);
  // 재질은 유물에 남지 않는다: 빌린 기술의 냉기는 뺀다
  const skill: Skill = { ...lent, id: HEIRLOOM, name: FORMS[relic.form].name, el: undefined, power: true, range: [...lender.dmg], limit: Math.min(relicCharges(relic, id), usesLeft(familyDur(relic))) };
  const heirloom: Profile['heirloom'] = {
    habit: relic.habit, hates: relic.relation?.kind === 'grudge' ? relic.relation.targets : undefined,
    brace: borrow(BRACE).lent.fx.find((f) => f.do === 'buff')!, wound: borrow(WOUND).lent.fx.find((f) => f.do === 'bleed')!,
  };
  return { ...p, heirloom, skills: skill.limit ? [skill, ...p.skills] : p.skills };
}

/** 판에서 쓴 만큼 주민이 쥔 유물이 닳는다 */
export function wearHeld(n: Npc, uses = 0) {
  const relic = heldFamilyRelic(n);
  if (relic) wearFamily(relic, uses);
}

/** 유물을 쥔 사람이면 기술 하나를 맨 앞에 더한다 */
export const withFamilyRelic = (p: Profile, n: Npc, rank: number): Profile => arm(p, heldFamilyRelic(n), n.id, n.body, rank);
export const withPlayerRelic = (p: Profile, rank: number): Profile => arm(p, wornFamilyRelic(), PLAYER_ID, P.body, rank);
