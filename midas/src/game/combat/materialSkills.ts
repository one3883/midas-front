// 재질을 싸움에 쓰는 주민의 기술 하나씩 (docs/residents.md "외곽(재질)", 2026-12-28).
// 새 숫자를 두지 않는다. 비슷한 일을 하는 다른 직업의 기술에서 명중·피해·효과를 그대로 빌리고 이름과 속성만 바꾼다.
// 심판 전인 사람(반 친구)은 아직 제 재질을 모르므로, 재질이 정해진 뒤에야 이 기술이 생긴다.
// 사이러스의 가시는 맞으면 저항 없이 잠들지만 표식과 같은 세 차례가 지나야 들고, 한 차례만 잔다. 아리안과 엘로이즈는 가루와 끈적임을 만들 때 넣는다.
import type { Npc } from '../core/types';
import { fiery, plain } from '../battle-dd/elements';
import { grown, type Tier } from '../battle-dd/growth';
import { HEROES, type Profile, type Skill } from '../battle-dd/roster';
import { plainMat } from '../rules/materials';

interface Craft { mat: string; name: string; /** 빌리는 직업과 기술 */ from: [job: string, skill: string]; as?: (s: Skill) => Skill }
/** 현상 재질의 2단계는 몸에서 떨어지면 꺼진다: 앞 두 칸에 서서 바로 앞 적에게만 쓴다 */
const touch = (s: Skill): Skill => ({ ...s, launch: [1, 2], ranks: [1], ranged: undefined });

const CRAFTS: Record<string, Craft> = {
  칼렙: { mat: '불', name: '[임시] 불붙은 손으로 움켜쥐기', from: ['herbalist', 'spit'], as: (s) => touch(fiery(s)) },
  벨라: { mat: '냉기', name: '[임시] 붙잡아 얼리기', from: ['frost', 'grip'], as: touch },
  브루노: { mat: '무게를 바꾸는 돌', name: '[임시] 무거워진 돌팔로 내려치기', from: ['smith', 'hammer'] },
  모이라: { mat: '바람을 가두는 수정', name: '[임시] 손톱 깨서 돌풍 터뜨리기', from: ['archer', 'bola'] },
  노라: { mat: '단단한 것을 녹이는 식초', name: '[임시] 식초 병 던지기', from: ['frost', 'chill'], as: (s) => ({ ...plain(s), fx: s.fx.filter((f) => f.buff?.prot) }) },
  사이러스: { mat: '졸음이 오는 가시', name: '[임시] 졸음 가시 쏘기', from: ['tailor', 'dye'], as: (s) => ({ ...s, fx: [{ to: 'it', do: 'drowsy', turns: 3 }] }) },
  샤를로트: { mat: '끊어지지 않는 실', name: '[임시] 실로 옭아매기', from: ['mika', 'bind'], as: (s) => ({ ...s, mode: undefined }) },
  멜라니: { mat: '폭약', name: '[임시] 가루 뿌리고 불꽃 튕기기', from: ['archer', 'bola'], as: (s) => ({ ...s, el: 'blast' }) },
};

/** 제 재질 기술이 있는 사람이면 맨 앞에 더한다 (rowDuel.ts pickSkills가 그 칸에서 쓸 수 있는 것부터 넷을 고른다) */
export function withCraft(p: Profile, n: Npc, tier: Tier): Profile {
  const c = Object.hasOwn(CRAFTS, n.name) ? CRAFTS[n.name] : undefined;
  if (!c || !n.mat || plainMat(n.mat) !== c.mat) return p;
  const lent = grown(HEROES.find((h) => h.key === c.from[0])!, tier).skills.find((s) => s.id === c.from[1])!;
  const own = { ...(c.as?.(lent) ?? lent), name: c.name };
  return { ...p, skills: [own, ...p.skills.filter((s) => s.id !== own.id)] };
}
