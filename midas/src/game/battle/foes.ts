// 적 정보: 말 걸기가 어디까지 통하는지(항복·먹이·겁주기)와 뒤틀린 자의 갑옷 계열.
// 싸움의 수치와 기술은 대열 전투(battle-dd/monsters.ts)에 있고, 여기 적은 적을 거기에 잇는 곳은 combat/rowDuel.ts다.

export type FoeId = 'forestKing' | 'bear' | 'bandit' | 'wandBandit' | 'snake' | 'moose' | 'dog' | 'shark' | 'kraken' | 'tentacle' | 'frogfolk' | 'sixleg' | 'fox' | 'twisted' | 'person';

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
  fox: { id: 'fox', hungry: true, scare: 'small' },
};

const HARD = new Set([
  '화강암', '석회석', '강철', '쇠', '금', '은', '백금', '뼈', '금강석', '보석', '흑요석', '고무', '자석쇠',
  '거울돌', '방벽 유리', '미끄럼돌', '끈끈이 고무', '용수철 쇠', '끓는 용암석', '녹이는 수정', '녹이는 수정 (산)',
  '독가시 뼈', '언 쇠', '소금 결정 칼돌', '가시 나무', '톱니뼈',
]);
const SOFT = new Set(['모래', '진흙', '점토', '소금', '기름', '연기', '근육', '잿가루', '이끼 낀 돌', '제트점토', '물']);
const RANGED = new Set(['불', '전기', '냉기', '얼음', '돌풍', '독', '꽃잎 쇠']);

export const supportedTwistedMaterial = (mat: string | undefined) =>
  !!mat && (HARD.has(mat) || SOFT.has(mat) || RANGED.has(mat));

export function twistedFoe(mat = '화강암', named = false): FoeProfile {
  return { id: 'twisted', hungry: true, twisted: { family: RANGED.has(mat) ? 'ranged' : HARD.has(mat) ? 'hard' : 'soft', named } };
}
