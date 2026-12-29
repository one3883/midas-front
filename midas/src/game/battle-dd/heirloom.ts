// 온몸을 바꾼 사람으로 만든 유물의 기벽 넷 (docs/relic-economy-plan.md 3단계, 2026-12-29 사용자 결정).
// 유물은 한 판에 정해진 횟수만큼 쓰는 기술 하나다. 기벽은 쥔 사람이 시키지 않아도 저절로 일어난다.
// 화면은 기벽의 이름과 조건을 설명하지 않고, 일어난 순간의 한마디만 보인다.
// 이 파일은 세계를 모르고 판의 사람만 본다. 세계와 잇는 곳은 combat/familyArms.ts다.
import type { Unit } from './engine';
import type { Fx } from './roster';

export const HEIRLOOM = 'heirloom';
/** 욕심쟁이가 냄새를 맡는 체력 (사용자 결정) */
const BLOOD = 0.25;
export const QUIRK_SAY = {
  cautious: '손잡이가 떨리며 뒤로 물러선다',
  ambitious: '피 냄새를 맡고 제멋대로 뛰쳐나간다',
  loyal: '누군가를 감싸듯 스스로 몸을 던진다',
} as const;

export interface Heirloom {
  /** 겁쟁이 · 욕심쟁이 · 헌신 · 원한 */
  habit: 'cautious' | 'ambitious' | 'loyal' | 'grudge';
  /** 원한을 품은 사람들의 번호 */
  hates?: number[];
  /** 물러나 막는 힘과 원한이 내는 피. 직업 기술의 수치를 빌린다 (familyArms.ts) */
  brace: Fx;
  wound: Fx;
}

/** 이번 싸움에 아직 일어나지 않은 그 기벽인가 */
const fresh = (u: Unit, habit: Heirloom['habit']) => u.profile.heirloom?.habit === habit && !u.quirk && !u.corpse;

/** 겁쟁이: 적이 제 자리를 찍거나, 최대 체력이 저보다 큰 적이 겨누면 다음 차례에 물러난다 */
export function heirloomScare(t: Unit, by: Unit, aimed = false) {
  if (t.side !== by.side && fresh(t, 'cautious') && (aimed || by.max > t.max)) t.quirk = 'due';
}
/** 욕심쟁이: 닿는 적 가운데 다 죽어 가는 적. 가장 덜 남은 적부터 */
export const heirloomPrey = (u: Unit, reach: readonly Unit[]): Unit | undefined => (fresh(u, 'ambitious')
  ? reach.filter((t) => !t.corpse && t.hp / t.max < BLOOD).sort((x, y) => x.hp - y.hp)[0] : undefined);
/** 원한: 이 상대를 보면 날이 피를 낸다 */
export const heirloomHates = (u: Unit, t: Unit) => u.profile.heirloom?.habit === 'grudge' && t.profile.person !== undefined && !!u.profile.heirloom.hates?.includes(t.profile.person);
/** 헌신: 동료 대신 몸을 던질 수 있나 */
export const heirloomWilling = (u: Unit) => fresh(u, 'loyal');
/** 헌신: 몸을 던진 뒤에는 그 싸움 동안 힘이 꺼진다 */
export const heirloomSpent = (u: Unit) => u.profile.heirloom?.habit === 'loyal' && u.quirk === 'done';
