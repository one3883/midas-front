// 재질을 싸움에 쓰는 주민의 기술 하나씩 (docs/residents.md "외곽(재질)", 2026-12-28).
// 새 숫자를 두지 않는다. 비슷한 일을 하는 다른 직업의 기술에서 명중·피해·효과를 그대로 빌리고 이름과 속성만 바꾼다.
// 심판 전인 사람(반 친구)은 아직 제 재질을 모르므로, 재질이 정해진 뒤에야 이 기술이 생긴다.
// 사이러스의 가시는 맞으면 저항 없이 잠들지만 표식과 같은 세 차례가 지나야 들고, 한 차례만 잔다. 아리안과 엘로이즈는 가루와 끈적임을 만들 때 넣는다.
import type { Npc } from '../core/types';
import { fiery, plain } from '../battle-dd/elements';
import { grown, type Tier } from '../battle-dd/growth';
import { HEROES, type Profile, type Skill } from '../battle-dd/roster';
import { plainMat } from '../rules/materials';

interface Lent { name: string; /** 빌리는 직업과 기술 */ from: [job: string, skill: string]; as?: (s: Skill) => Skill }
/** kit이 있으면 직업 기술 대신 제 재질 기술만 들고 나간다 */
interface Craft extends Lent { mat: string; kit?: Lent[] }
/** 현상 재질의 2단계는 몸에서 떨어지면 꺼진다: 앞 두 칸에 서서 바로 앞 적에게만 쓴다 */
const touch = (s: Skill): Skill => ({ ...s, launch: [1, 2], ranks: [1], ranged: undefined });

/** 공중에 떠 피하는 힘: 재봉사 [옷감에 숨기]의 회피 */
const DODGE = () => HEROES.find((h) => h.key === 'tailor')!.skills.find((s) => s.id === 'fade')!.fx.filter((f) => f.buff?.dodge);

const CRAFTS: Record<string, Craft> = {
  칼렙: { mat: '불', name: '불붙은 손으로 움켜쥐기', from: ['herbalist', 'spit'], as: (s) => touch(fiery(s)) },
  벨라: { mat: '냉기', name: '붙잡아 얼리기', from: ['frost', 'grip'], as: touch },
  브루노: { mat: '무게를 바꾸는 돌', name: '무거워진 돌팔로 내려치기', from: ['smith', 'hammer'] },
  모이라: { mat: '바람을 가두는 수정', name: '손톱 깨서 돌풍 터뜨리기', from: ['archer', 'bola'] },
  노라: { mat: '단단한 것을 녹이는 식초', name: '식초 병 던지기', from: ['frost', 'chill'], as: (s) => ({ ...plain(s), fx: s.fx.filter((f) => f.buff?.prot) }) },
  사이러스: { mat: '졸음이 오는 가시', name: '졸음 가시 쏘기', from: ['tailor', 'dye'], as: (s) => ({ ...s, fx: [{ to: 'it', do: 'drowsy', turns: 3 }] }) },
  // 머리카락을 쏘아 어느 칸이나 닿는다. 묶음 창만 굵고 무거워 앞 두 칸까지다. 동료와 둘이 서도(2번 칸) 넷 다 쓸 수 있다 (2026-12-29 사용자 설정)
  샤를로트: {
    mat: '뻗어 나가는 강철', name: '바늘 화살', from: ['tailor', 'needle'], as: (s) => ({ ...s, ranks: [1, 2, 3, 4], pierce: true, vs: undefined, also: undefined, fx: [] }),
    kit: [
      { name: '하늘 갈고리', from: ['tailor', 'lunge'], as: (s) => ({ ...s, launch: [2, 3, 4], ranks: [1, 2, 3, 4], vs: undefined, fx: DODGE() }) },
      { name: '묶음 창', from: ['smith', 'shoveOff'], as: (s) => ({ ...s, launch: [1, 2, 3], ranks: [1, 2], ranged: true, fx: s.fx.filter((f) => f.do === 'shove') }) },
      { name: '못 박기', from: ['archer', 'pin'], as: (s) => ({ ...s, launch: [2, 3, 4], ranks: [1, 2, 3, 4], all: undefined, fx: [...s.fx, { to: 'it', do: 'pin', turns: 2, chance: s.fx[0].chance }] }) },
    ],
  },
  멜라니: { mat: '폭약', name: '가루 뿌리고 불꽃 튕기기', from: ['archer', 'bola'], as: (s) => ({ ...s, el: 'blast' }) },
};

/** 제 재질 기술이 있는 사람이면 맨 앞에 더한다 (rowDuel.ts pickSkills가 그 칸에서 쓸 수 있는 것부터 넷을 고른다) */
export function withCraft(p: Profile, n: Npc, tier: Tier): Profile {
  const c = Object.hasOwn(CRAFTS, n.name) ? CRAFTS[n.name] : undefined;
  if (!c || !n.mat || plainMat(n.mat) !== c.mat) return p;
  const learn = ({ name, from, as }: Lent): Skill => {
    const lent = grown(HEROES.find((h) => h.key === from[0])!, tier).skills.find((s) => s.id === from[1])!;
    return { ...(as?.(lent) ?? lent), name, power: true };
  };
  const own = learn(c);
  if (c.kit) return { ...p, skills: [own, ...c.kit.map(learn)] };
  return { ...p, skills: [own, ...p.skills.filter((s) => s.id !== own.id)] };
}
