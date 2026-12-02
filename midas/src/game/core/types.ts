// 게임 전체에서 함께 쓰는 타입 모음.
// 여기에는 "모양"만 있고 실제 동작은 없다.

/** 지도 위 한 칸의 좌표 [x, y] */
export type Pos = [number, number];

/** 유닛이 주인공 일행을 대하는 태도 */
export type Attitude = '적대' | '경계' | '중립' | '우호';

/** 색 [빨강, 초록, 파랑] (0~255) */
export type RGB = number[];

// ───────── 몸 ─────────

export type PartName = '몸통' | '머리' | '왼팔' | '오른팔' | '왼다리' | '오른다리';
export type LimbName = '왼팔' | '오른팔' | '왼다리' | '오른다리';

export interface Part {
  hp: number;
  max: number;
}

/** 부위별 체력. trans는 1단계 변환으로 굳은 부위 표시 (플레이어만 쓴다) */
export type Body = Record<PartName, Part> & { trans?: Partial<Record<PartName, boolean>> };
export type PlayerBody = Body & { trans: Partial<Record<PartName, boolean>> };

// ───────── 성향 ─────────

export type TraitName = '세뇌' | '양심' | '생존' | '야망' | '유대';
export type Traits = Record<TraitName, number>;

// ───────── 건물 ─────────

export interface Building {
  id: number;
  name: string;
  floors: Pos[]; // 안쪽 바닥 칸들
  door: Pos;
  money: number; // 집의 냥 (집이 아니면 쓰지 않음)
  hunger: number; // 굶은 정도 (0이면 먹고 산다)
  noStone?: boolean; // 오늘 밤 보온석을 못 샀다
  coldNights?: number; // 보온석 없이 보낸 밤 수
  lastName?: string; // 식구가 다 없어진 뒤 부를 이름
  beds?: Pos[];
  desks?: Pos[];
  blanket?: RGB;
  visitor?: boolean; // 장터(외지인 숙소) 표시
}

// ───────── 일과 ─────────

/** 사람이 지금 하려는 일. zone은 어디로 갈지, wander는 그 근처를 서성일지 */
export interface Plan {
  key?: string;
  label?: string;
  zone?: string;
  wander?: number;
  free?: number; // 서성일 때 처음 자리 근처에 묶이지 않음
  duty?: number; // 경비·사냥처럼 싸울 의무가 있는 일
  to?: Building; // zone이 'to'일 때 찾아갈 건물 (이웃집, 플레이어 집, 초소)
}

// ───────── 심판 ─────────

export interface JudgeResult {
  mat: string;
  c: RGB;
  kind: string; // 'gold' | 'unknown' | 'common' | 'war' | 'sell' | 'earth'
}

// ───────── 사람 (NPC) ─────────

export interface Npc {
  isPlayer?: undefined; // 플레이어와 구별하는 표시 (NPC는 항상 비어 있다)
  id: number;
  name: string;
  job: string;
  home: Building;
  age: number;
  mat: string;
  tr: Traits;
  x: number;
  y: number;
  body: Body;
  knots: number; // 헌터가 모은 핵
  met: boolean; // 플레이어가 이름을 아는지
  bond?: number; // 플레이어와의 인연 (-50 ~ 100)
  attitude?: Attitude; // 주인공 일행을 대하는 태도 (없으면 중립)
  facing?: Pos; // 바라보는 방향 [dx, dy]. 시야는 앞쪽 반만 본다

  // 움직임
  key: string | null; // 지금 일의 이름표 (Plan.key)
  label?: string; // 지금 하는 일 설명
  plan?: Plan | null;
  pastime?: { slot: string; plan: Plan } | null; // 쉬는 시간에 고른 일 (units/leisure.ts). 칸이 끝날 때까지 유지
  why?: string; // 그 일을 고른 이유 (예: '유대 82 → 이웃집에 들른다')
  otDay?: number; // 쉬는 시간에도 일한 날 (그날 품삯 +2)
  alarm?: 'foe' | 'tw' | null; // 비상: 초소로 달려가는 중 (foe = 적이 왔다, tw = 뒤틀린 너를 봤다)
  path: number[]; // 앞으로 밟을 칸 번호들
  wait: number;
  anchor: Pos | null;
  glow: boolean;

  // 겉모습
  hair?: RGB;
  skin?: RGB;
  cloth?: RGB;

  // 직업별 정보
  shift?: 'day' | 'night';
  item?: string;
  dew?: number;
  mode?: string; // 기사: 'tax' | 'hunt'
  departAt?: number; // 외지인이 떠날 시각

  // 상태 표시들
  outsider?: boolean;
  fugitive?: boolean;
  leaving?: boolean;
  leavingWest?: boolean;
  jailedUntil?: number;
  scaredUntil?: number;
  transforming?: { until: number; fail: boolean; isEarth: boolean } | null;
  res?: JudgeResult;
  fetch?: boolean;
  arrest?: boolean;
  asked?: boolean;
  fedByPlayer?: boolean;
  stole?: boolean;
  namedTried?: boolean;
  joinAsked?: boolean;
  glowLogged?: boolean;
  taxed?: boolean;
  graveDue?: number;
}

// ───────── 플레이어 ─────────

export interface Player {
  isPlayer: true;
  name: string;
  age: number;
  home: Building;
  x: number;
  y: number;
  body: PlayerBody;
  mat: string | null;
  matKind: string | null;
  stage: number; // 변환 단계 (1, 2)
  skill: number; // 수련도 0~10
  form: 'human' | 'twisted';
  pilgrim: boolean;
  nameless: boolean;
  gone: boolean; // 이야기가 끝났다 (세계는 계속 돈다)
  registered: boolean; // 금광인 등록
  fugitive: boolean;
  doll: number;
  bracelet: number;
  hair: number; // 바꿔 둔 머리카락 줄 수
  hairCD: number;
  title: string;
  hiddenMat: string | null;
  revealed: boolean;
  bondTalk: Record<number, number>; // 사람 id → 마지막으로 말 건 날
  hunger: number;
  ateDay: number;
  stress: number;
  affl: string | null;
  offenses: number;
  jailedUntil: number;
  seenTwisted: boolean;
  envAcc: number;
  squatLog: number;
  stamina: number; // 기력 (player/stamina.ts). 손일에 들고 잠으로 찬다
  maxStamina: number;
  tiredLogDay?: number; // 기력이 바닥났다고 알린 날
  res?: JudgeResult;
  feeder?: Npc | null;
  goWithCart?: boolean;
  workDay?: number;
  workPay?: number;
  triedDay?: number;
  lastEnc?: number;
  wand?: number; // 주운 번개 지팡이에 남은 번개
}

/** 사람이면 NPC든 플레이어든 */
export type Person = Npc | Player;

// ───────── 적 ─────────

export interface Foe {
  // tw = 뒤틀린 자, sixleg = 여섯다리 짐승(무리, 경계), wandbandit = 번개 지팡이 도적(원거리)
  kind: 'dog' | 'tw' | 'bandit' | 'beast' | 'sixleg' | 'wandbandit';
  name: string;
  x: number;
  y: number;
  hp: number;
  max: number;
  armor: number;
  dmg: number;
  hit: number;
  sleep: number;
  aggr: boolean; // 먼저 덤비는지
  sight: number; // 시야 (칸)
  desc: string;
  attitude?: Attitude; // 정해 두면 이 값을 쓴다. 없으면 aggr·provoked 등으로 정한다 (awareness.ts)
  facing?: Pos;
  charges?: number; // 번개 지팡이에 남은 번개
  mat?: string;
  color?: RGB;
  slow?: boolean;
  leaveAt?: number;
  settled?: boolean;
  hidden?: boolean;
  nameless?: boolean;
  origin?: string; // 마을 사람이 뒤틀렸다면 그 이름
  originHome?: Building | null;
  born?: number;
  follow?: boolean;
  provoked?: boolean;
  fleeing?: boolean;
  hunted?: boolean;
  reported?: boolean;
}

/** 지도에 떨어진 물건 */
export interface Item {
  x: number;
  y: number;
  kind: 'coin' | 'knot';
  amt?: number;
  mat?: string;
}

/** 묻힐 차례를 기다리는 죽은 사람 */
export interface PendingGrave {
  name: string;
  job: string;
  graveDue?: number;
}

/** 변환 빛 (잠깐 동안 그 사람 주변이 빛난다) */
export interface Glow {
  n: Person;
  c: RGB;
  until: number;
}

/** 선택지 하나 */
export interface ChoiceOption {
  label: string;
  fn?: () => void;
  disabled?: boolean;
}

/** 한 달 보내기 진행 상황 */
export interface MonthRun {
  plan: string[];
  day: number;
  startDay: number;
  earned: number;
  knots: number;
  hurt: number;
  met: number;
}
