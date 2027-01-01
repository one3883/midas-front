// 여관 게시판 [파티 모집]에 적는 한 사람의 몸과 마음 (화면 ui/recruitPanel.ts).
// 수치는 대열 전투에 동료로 설 때와 같은 자료(rowDuel.ts mateProfile)에서 읽는다. 읽기만 하고 아무것도 바꾸지 않는다.
import { mkUnit, RULES } from '../battle-dd/engine';
import { HEROES, type Profile, type Skill, type Stat } from '../battle-dd/roster';
import type { Npc } from '../core/types';
import { armorIcon, armorName, stageIcon, stageName } from '../rules/gearStages';
import { JOB_ARM, kindName } from '../rules/relicArms';
import { isDowned } from '../units/body';
import { bodyRatio, fightKey, gripGift, levelOf, likes, mateProfile, pickSkills } from './rowDuel';

export interface Worn { slot: string; name: string; icon?: string; /** 1~5. 장신구에는 없다 */ grade?: number }
export interface RecruitSheet {
  profile: Profile;
  job: string;
  level: number;
  hp: number;
  max: number;
  /** 트라우마 0~100 */
  mind: number;
  stats: { dodge: number; prot: number; spd: number; acc: number; crit: number; dmg: [number, number] };
  res: [name: string, pct: number][];
  worn: Worn[];
  skills: { skill: Skill; /** 서기 좋은 칸에 섰을 때 들고 나가는 기술 */ picked: boolean }[];
  /** 1~4번 칸마다, 거기서 쓰거나 거기에 닿는 공격 기술의 수 */
  stands: number[];
  reaches: number[];
}

/** 체력만 필요한 목록용 */
export function recruitHp(n: Npc, p = mateProfile(n)): { hp: number; max: number } {
  const max = Math.max(1, Math.round(p.hp * (1 + worn(p, 'maxHp') / 100)));
  return { max, hp: isDowned(n.body) ? 0 : Math.max(1, Math.round(max * bodyRatio(n.body))) };
}
/** 늘 붙어 있는 장신구 효과만 더한다. 불빛·칸처럼 때를 타는 것은 싸움에서만 셈한다 */
const worn = (p: Profile, s: Stat) => (p.worldGear ?? []).flatMap((t) => t.fx).reduce((sum, f) => sum + (f.stat === s && !f.if ? f.n : 0), 0);

/** 싸울 때의 직업 이름. 마을에서 하는 일(Npc.job)과 다를 수 있다 */
export const fightJobName = (n: Npc, p = mateProfile(n)) => p.job ?? HEROES.find((h) => h.key === fightKey(n))!.name;

/** 싸움에 나설 때 실제로 쥐는 것. 주인공이 끼워 준 것이 먼저이고, 없으면 유물 무기와 제 무기 가운데 등급이 높은 쪽이다 (battle-dd/engine.ts bestArm) */
const held = (n: Npc, p: Profile) => { const u = mkUnit(p, 'hero', 0); gripGift(n, u); const arm = u.arms?.[u.arm ?? 0]; return { profile: u.profile, relic: arm && arm.id !== 'own' ? arm : undefined }; };
/** 지금 싸우면 내는 무기·갑옷 등급 (목록용) */
export const heldForge = (n: Npc, p: Profile) => held(n, p).profile.forge;

export function recruitSheet(n: Npc): RecruitSheet {
  const raw = mateProfile(n), key = fightKey(n), level = levelOf(n);
  const { profile, relic: arm } = held(n, raw);
  const rank = Math.min(4, Math.max(1, Math.round(likes(raw)))), picked = new Set(pickSkills(raw, rank).map((s) => s.id));
  const [weapon, armor] = profile.forge ?? [1, 1], own = JOB_ARM[key];
  const hits = profile.skills.filter((s) => s.side === 'enemy');
  const count = (of: (s: Skill) => readonly number[]) => [1, 2, 3, 4].map((r) => hits.filter((s) => of(s).includes(r)).length);
  const r = profile.res;
  return {
    profile, job: fightJobName(n, profile), level, mind: Math.round(n.trauma ?? 0), ...recruitHp(n, raw),
    stats: { dodge: profile.dodge + worn(raw, 'dodge'), prot: profile.prot + worn(raw, 'prot'), spd: profile.spd + worn(raw, 'spd'), acc: worn(raw, 'acc'), crit: profile.crit + worn(raw, 'crit'), dmg: profile.dmg },
    res: [
      ['기절', r.stun + worn(raw, 'stunRes')], ['이동', r.move + worn(raw, 'moveRes')], ['중독', r.blight + worn(raw, 'blightRes')],
      ['출혈', r.bleed + worn(raw, 'bleedRes')], ['약화', r.debuff + worn(raw, 'debuffRes')], ['문턱 버티기', Math.min(RULES.door.resistMax, RULES.door.resist + worn(raw, 'deathRes'))],
    ],
    worn: [
      arm ? { slot: '무기', name: arm.name, icon: arm.item, grade: weapon } : { slot: '무기', name: profile.power ? `유물 ${own ? kindName(own) : '무기'}` : own ? stageName(own, weapon - 1) : '', icon: own && stageIcon(own, weapon - 1), grade: weapon },
      { slot: '갑옷', name: armorName(armor - 1), icon: armorIcon(armor - 1), grade: armor },
      ...(raw.worldGear ?? []).map((t) => ({ slot: '장신구', name: t.name, icon: t.id })),
    ],
    skills: profile.skills.map((skill) => ({ skill, picked: picked.has(skill.id) })),
    stands: count((s) => s.launch), reaches: count((s) => s.ranks),
  };
}
