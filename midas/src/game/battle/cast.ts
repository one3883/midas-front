// 전투 출연진: 마을 사람을 전투 화면에 세울 대기 그림 목록 (cast.json).
// 그림은 art/combat/idle/의 미드저니 원본을 scripts/build-cast.mjs가 오려서 art/combat/cast/<id>.png로 만든다.
// 직업 이름은 대화창 초상화 묶음(ui/portrait.ts PoolKey)과 같은 이름을 쓴다(주인공만 'hero').
// 여기는 순수한 목록·고르기만 두고, 그림 주소는 castArt.ts가 붙인다(테스트가 그림 없이 돌게).
import list from './cast.json';

export type CastGender = 'M' | 'F';
export interface CastEntry {
  /** `직업-성별-번호` (예: knight-f-01). 그림 파일 이름이기도 하다 */
  id: string;
  job: string;
  gender: CastGender;
  /** art/combat/idle/ 원본 파일 이름 */
  src: string;
  /** 원본이 왼쪽을 보고 있어 오릴 때 뒤집었다 */
  flip?: boolean;
  /** 화면 키 비율 (노인 0.92, 덩치 큰 사람 1.04 등). 없으면 1 */
  scale?: number;
  /** 사람이 아직 확인하지 않은 것 (예: 성별 확인) */
  check?: string;
  /**
   * 제 공격·피격 그림이 없을 때 먼저 빌려 쓸 사람의 id (같은 직업에서 가장 닮은 사람).
   * 적지 않아도 같은 직업·성별 그림을 함께 쓴다(poseIds). 다른 성별 그림을 빌릴 때만 꼭 적는다
   */
  poseFrom?: string;
  /**
   * 오릴 때 지울 "그림 안에 갇힌 흰 구멍"의 최소 넓이 (scripts/cutout-art.mjs --hole, 기본 0.0015).
   * 흰 머리처럼 먹선 안의 넓은 흰 부분이 배경으로 지워져 뒤가 비치면 키운다
   */
  hole?: number;
  /** 공격·피격 원본이 정사각형처럼 대기 원본과 틀이 달라 사람이 작게 그려졌을 때 오리면서 곱할 배율. 없으면 1 */
  attackScale?: number;
  /**
   * 기술마다 따로 그린 그림: 동작 이름 → 오리는 값(없는 값은 attackScale·hole을 쓴다. punch는 콕 집어 지울 구멍, cutout-art.mjs). 원본은 attack/<id>-<동작>.png,
   * 결과는 cast-skill/<id>-<동작>.png. 어느 기술에 쓰는지는 battle-dd/art.ts가 정한다
   */
  skillArt?: Record<string, { scale?: number; hole?: number; punch?: string }>;
}

export const CAST: readonly CastEntry[] = list as CastEntry[];

/** 한쪽 성별 그림만 있는 직업 → 다른 성별일 때 그림을 빌릴 비슷한 직업 (2027-01-01 사용자 결정). 제 그림이 생기면 그것을 먼저 쓴다 */
const KIN: Readonly<Record<string, string>> = {
  teacherKnight: 'knight', lord: 'official', stoneKeeper: 'official', // 여자 그림이 없다
  physician: 'official', guard: 'hunter', tailor: 'merchant', innkeeper: 'merchant', youth: 'scout', braceletMage: 'wandMage', // 남자 그림이 없다
};

/**
 * 직업·성별에 맞는 대기 그림 하나를 고른다. 같은 seed면 늘 같은 그림이다(무작위 수를 쓰지 않는다).
 * 그 성별 그림이 없으면 비슷한 직업(KIN)의 같은 성별, 그것도 없으면 다른 성별, 그 직업 그림이 아예 없으면 null.
 */
export function castFor(job: string, gender: CastGender, seed: number): CastEntry | null {
  const of = (key: string) => CAST.filter((c) => c.job === key && c.gender === gender);
  const pool = [of(job), of(KIN[job]), CAST.filter((c) => c.job === job)].find((p) => p.length) ?? [];
  if (!pool.length) return null;
  const i = ((Math.floor(seed) % pool.length) + pool.length) % pool.length;
  return pool[i];
}

export const castById = (id: string): CastEntry | null => CAST.find((c) => c.id === id) ?? null;

/** 화면에 세울 키 비율 (cast.json scale). 대기·공격·피격 그림에 똑같이 곱한다. 표에 없는 사람과 짐승은 1 */
export const statureOf = (id: string): number => castById(id)?.scale ?? 1;

/**
 * 대기 그림과 머리 크기가 어긋난 공격·기술 그림에 곱할 배율 (그림 파일 이름 → 배율, 2027-01-01에 얼굴을 나란히 놓고 쟀다).
 * 무기를 머리 위로 든 그림은 키우면 칸 위로 넘친다. 그림을 새로 뽑거나 다시 오리면 여기서 지우고 다시 잰다
 */
export const POSE_GROW: Readonly<Record<string, number>> = {
  'cast-attack/blacksmith-m-01': 1.16,
  'cast-skill/ragna-counter': 1.18,
  'cast-skill/charlotte-nails': 0.67,
  'cast-skill/charlotte-lance': 0.85,
};

/**
 * 공격·피격 그림을 찾을 순서: 제 그림 → poseFrom → 같은 직업·성별의 다른 사람(목록 순서).
 * 직업·성별이 같고 얼굴만 다른 사람들은 공격·피격 그림을 하나만 뽑아 함께 쓴다(2026-12-14 사용자 결정).
 * 다른 성별 그림은 poseFrom에 적었을 때만 빌린다
 */
export function poseIds(id: string): string[] {
  const me = castById(id);
  if (!me) return [id];
  const ids = [id];
  if (me.poseFrom) ids.push(me.poseFrom);
  for (const c of CAST) if (c.job === me.job && c.gender === me.gender && !ids.includes(c.id)) ids.push(c.id);
  return ids;
}
