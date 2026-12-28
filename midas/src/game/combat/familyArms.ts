// 식구로 만든 영웅 유물을 대열 전투에 들고 나간다 (docs/despair-devotion.md, 2026-12-28).
// 새 수치를 두지 않는다: 검·방패·활은 비슷한 직업의 기술을 빌리고, 세기는 주인공이 들 수 있는 가장 센 무기의 등급이다.
// 힘은 번개 지팡이처럼 세 번이고, 다 쓰면 잠든다. 깨우는 마법사가 마을에 없어 잠든 채 남는다.
import { fullTier, grown } from '../battle-dd/growth';
import { HEIRLOOM, heirloomLeft } from '../battle-dd/heirloom';
import type { Battle, Unit } from '../battle-dd/engine';
import { HEROES, type Profile, type Skill } from '../battle-dd/roster';
import { G } from '../core/state';
import type { FamilyRelic, Npc } from '../core/types';
import { WAND_CHARGES } from '../units/wand';

const FORMS: Record<FamilyRelic['form'], { from: [job: string, skill: string]; name: string }> = {
  sword: { from: ['smith', 'hammer'], name: '[임시] 유물 검으로 베기' },
  shield: { from: ['captain', 'ram'], name: '[임시] 유물 방패로 밀치기' },
  bow: { from: ['archer', 'snipe'], name: '[임시] 유물 활로 쏘기' },
};
/** 살아서 도와준 사람이 쥐면 이만큼 더 버틴다 (버릇의 세기와 같은 25%) */
const THANKS = 1.25;

export const heldFamilyRelic = (n: Npc) => G.familyRelics.find((r) => r.state.kind === 'held' && r.state.holderId === n.id);
/** 쓸 수 있는 횟수. 고마움이 남은 유물은 그 사람 손에서 더 오래 버틴다 */
export const relicCharges = (r: FamilyRelic, holderId: number) =>
  (r.relation?.kind === 'gratitude' && r.relation.targets.includes(holderId) ? Math.round(WAND_CHARGES * THANKS) : WAND_CHARGES);

/** 깨어 있는 유물을 쥔 사람이면 기술 하나를 맨 앞에 더한다 */
export function withFamilyRelic(p: Profile, n: Npc, rank: number): Profile {
  const relic = heldFamilyRelic(n);
  if (!relic || relic.asleep || relic.grudges.includes(n.id)) return p;
  const form = FORMS[relic.form];
  const level = [0, 1, 2, 3, 4, 5, 6].find((l) => fullTier(l).weapon >= rank)!;
  const lender = grown(HEROES.find((h) => h.key === form.from[0])!, fullTier(level));
  const lent = lender.skills.find((s) => s.id === form.from[1])!;
  const skill: Skill = { ...lent, id: HEIRLOOM, name: form.name, range: [...lender.dmg], limit: relicCharges(relic, n.id) - (relic.used ?? 0) };
  const hates = relic.relation?.kind === 'grudge' ? relic.relation.targets : undefined;
  return { ...p, heirloom: { habit: relic.habit, hates }, skills: [skill, ...p.skills] };
}

/**
 * 이번 판에서 유물이 쓴 횟수. 의리 깊은 유물은 쥔 사람이 동료를 잃고 달아나면 남은 힘까지 거둔다.
 * leftBehind: 우리 편 가운데 돌아오지 못한 사람이 있다
 */
export function relicSpent(b: Battle, u: Unit, leftBehind: boolean): number {
  if (!u.profile.heirloom) return 0;
  const abandoned = u.profile.heirloom.habit === 'loyal' && b.outcome === 'fled' && u.hero && b.heroes.includes(u) && leftBehind;
  return (u.used[HEIRLOOM] ?? 0) + (abandoned ? heirloomLeft(u) : 0);
}

/** 끝난 판의 몫을 유물에 적는다. 다 쓰면 잠든다 */
export function spendFamilyRelic(n: Npc, times: number) {
  const relic = times > 0 ? heldFamilyRelic(n) : undefined;
  if (!relic) return;
  relic.used = (relic.used ?? 0) + times;
  if (relic.used >= relicCharges(relic, n.id)) relic.asleep = true;
}
