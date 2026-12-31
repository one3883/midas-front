// 적 정보: 말 걸기가 어디까지 통하는지(항복·먹이·겁주기)와 뒤틀린 자의 갑옷 계열.
// 싸움의 수치와 기술은 대열 전투(battle-dd/monsters.ts)에 있고, 여기 적은 적을 거기에 잇는 곳은 combat/rowDuel.ts다.

export type FoeId = 'forestKing' | 'bear' | 'bandit' | 'wandBandit' | 'snake' | 'moose' | 'dog' | 'shark' | 'kraken' | 'tentacle' | 'frogfolk' | 'sixleg' | 'beast' | 'fox' | 'twisted' | 'person';

export interface FoeProfile {
  id: FoeId;
  /** 항복 설득과 거래가 가능한 사람 */
  surrenders?: boolean;
  /** 허기가 쌓여 지치고, 지치면 먹이로 달랠 수 있다 */
  hungry?: boolean;
  /** 위협을 받는 야생동물의 덩치 */
  scare?: 'large' | 'small';
  /** 갑옷 계열: 단단함·무름·쏘기. named는 이름을 아는 뒤틀린 자 */
  twisted?: { family: 'hard' | 'soft' | 'ranged'; named: boolean };
}

export const FOES: Record<Exclude<FoeId, 'twisted' | 'person'>, FoeProfile> = {
  forestKing: { id: 'forestKing', hungry: true },
  bear: { id: 'bear', hungry: true, scare: 'large' },
  bandit: { id: 'bandit', surrenders: true },
  wandBandit: { id: 'wandBandit', surrenders: true },
  snake: { id: 'snake', scare: 'small' },
  moose: { id: 'moose', scare: 'large' },
  dog: { id: 'dog', hungry: true, scare: 'small' },
  shark: { id: 'shark', hungry: true },
  kraken: { id: 'kraken' },
  tentacle: { id: 'tentacle' },
  frogfolk: { id: 'frogfolk', hungry: true, scare: 'small' },
  sixleg: { id: 'sixleg', hungry: true, scare: 'large' },
  beast: { id: 'beast', hungry: true, scare: 'large' },
  fox: { id: 'fox', hungry: true, scare: 'small' },
};

const HARD = new Set([
  '화강암', '석회석', '강철', '뻗어 나가는 강철', '쇠', '금', '은', '백금', '뼈', '금강석', '보석', '흑요석', '고무', '자석쇠',
  '거울돌', '방벽 유리', '미끄럼돌', '끈끈이 고무', '용수철 쇠', '끓는 용암석', '녹이는 수정', '녹이는 수정 (산)',
  '독가시 뼈', '언 쇠', '소금 결정 칼돌', '가시 나무', '톱니뼈',
]);
const RANGED = new Set(['불', '전기', '냉기', '얼음', '돌풍', '독', '꽃잎 쇠']);

/** 갑옷 계열은 전투 그림만 고른다. 수치는 모두 같다 (combat/rowDuel.ts TWISTED). 두 표에 없는 재질(모래·진흙·물, 심판관도 모르는 재질)은 무른 갑옷이다 */
export function twistedFoe(mat = '화강암', named = false): FoeProfile {
  return { id: 'twisted', hungry: true, twisted: { family: RANGED.has(mat) ? 'ranged' : HARD.has(mat) ? 'hard' : 'soft', named } };
}
