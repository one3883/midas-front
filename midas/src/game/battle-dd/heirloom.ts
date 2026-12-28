// 온몸을 바꾼 사람으로 만든 유물의 버릇 (docs/despair-devotion.md "성격이 남기는 버릇").
// 유물은 한 판에 남은 횟수만큼만 쓰는 기술 하나다. 버릇은 그 기술에만 붙고, 쥔 사람의 다른 기술은 건드리지 않는다.
// 화면은 버릇을 설명하지 않는다. 이 파일은 세계를 모르고 판의 사람만 본다. 세계와 잇는 곳은 combat/familyArms.ts다.
import type { Unit } from './engine';
import type { Skill } from './roster';

export const HEIRLOOM = 'heirloom';
/** 버릇의 세기 %. 지팡이 도적의 번개가 젖은 상대에게 더하는 값에서 빌렸다 (2026-12-28 사용자 결정) */
const QUIRK = 25;
/** 대열 한 줄에서 나를 뺀 자리 */
const MATES = 3;

export interface Heirloom {
  habit: 'cautious' | 'ambitious' | 'loyal' | 'unloyal' | 'kind' | 'sociable';
  /** 깊은 원한을 품은 사람들의 번호 */
  hates?: number[];
}

const held = (u: Unit) => u.profile.heirloom;
export const heirloomLeft = (u: Unit) => Math.max(0, (u.skills.find((s) => s.id === HEIRLOOM)?.limit ?? 0) - (u.used[HEIRLOOM] ?? 0));

/** 이 상대에게 유물이 잠잠한가. 잠잠하면 겨눌 수 없다 */
export function heirloomQuiet(u: Unit, t: Unit): boolean {
  const habit = held(u)?.habit;
  return (habit === 'cautious' && t.max > u.max) || (habit === 'sociable' && !u.at.near?.n);
}

/** 버릇이 유물의 피해에 더하는 % */
export function heirloomPower(u: Unit, t: Unit, s: Skill): number {
  const relic = held(u);
  if (!relic || s.id !== HEIRLOOM) return 0;
  const near = u.at.near ?? { n: 0, need: false };
  let n = 0;
  if (relic.habit === 'cautious') n += QUIRK;
  if (relic.habit === 'sociable') n += Math.round((QUIRK * Math.min(near.n, MATES)) / MATES);
  if (relic.habit === 'kind') n += (near.need ? QUIRK : 0) - (t.profile.kinds.includes('man') ? QUIRK : 0);
  if (t.profile.person !== undefined && relic.hates?.includes(t.profile.person)) n += QUIRK;
  return n;
}

/** 쥔 사람이 이 일격에 쓰러질 참이면 의리 깊은 유물이 스스로 막는다 */
export const heirloomBlocks = (u: Unit, dmg: number) => held(u)?.habit === 'loyal' && !u.corpse && u.hp > 0 && dmg >= u.hp && heirloomLeft(u) > 0;
/** 욕심 많은 유물은 쥔 사람의 차례마다 저절로 나간다 */
export const heirloomRestless = (u: Unit) => held(u)?.habit === 'ambitious' && heirloomLeft(u) > 0;
