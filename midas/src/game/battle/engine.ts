// 대치 전투 규칙 (시험장: 숲의 왕 대 싸움꾼). 화면·DOM·Phaser를 모른다.
//
// 다키스트 던전식 판정을 미다스 규칙에 맞췄다 (docs/combat.md "대치 전투 시험장").
// - 거리 3칸(붙음·한 걸음·멀리)이 1대1의 대열이다. 기술마다 쓸 수 있는 거리가 정해져 있고, 밀고 당겨 흐트러진다.
// - 순서: 라운드마다 속도 + d8. 숲의 왕은 느리고 한 라운드에 한 번, 성나면(몸통 절반 아래) 두 번 움직인다.
// - 부위 5곳(머리·몸통·왼팔·오른팔·다리)을 골라 노린다. 부서진 부위는 그 부위로 하던 행동을 못 한다.
// - 긴장(스트레스) 100이면 버티기 판정: 이를 악물거나(강해짐) 무너진다(굳거나 뒷걸음질).
// - 머리·몸통이 0이면 죽음의 문턱. 그 뒤로 맞을 때마다 버티기 판정을 하고, 버틸수록 어렵다.
// - 숲의 왕은 큰 행동마다 허기가 쌓여 지친다(세계관: 날뛸수록 굶주리고, 굶주리면 얌전해진다).
//   지쳤을 때 먹이를 던지면 싸움을 거둔다. 지치지 않았을 때 먹이면 배가 차서 더 날뛴다.
// - 숲의 왕은 뒤틀린 자라 모으는 빛 없이 바로 쓴다(세계관 57번). 예고는 빛이 아니라 자세로만 보인다.
// - 행동 하나마다 1~2분이 흐르고(고르는 동안은 멈춤), 행동마다 기력을 쓴다. 기력이 바닥나면 흔들린다.
// - 동료(있으면)는 주인공 바로 뒤 2번 칸에 서서 숲의 왕과 늘 한 걸음 더 떨어져 있다. 플레이어가 직접 고른다.
//   대열(거리)은 1번 칸 주인공이 정하므로 동료는 다가가기·물러서기·도망·파고들기·찌르고 빠지기를 못 한다.
//   숲의 왕의 내려찍기는 1번만 닿고, 뿌리는 둘 중 하나를, 휩쓸기·땅울림은 둘 다 친다. 동료가 문턱에서 쓰러지면 싸움에서 빠지고
//   싸움은 이어진다. 동료가 없으면 난수를 부르는 순서까지 예전과 똑같다.
// - 남자 주인공(직업 키 protagonist)은 오른팔에 묶인 뒤틀린 친구(제트점토)의 분사로 싸운다. 기력 대신 팔이 굶주리고,
//   굶주릴수록 말을 안 듣는다. 60을 넘으면 차례마다 몸통을 갉아먹고 100이면 멈춘다 (지도 전투 combat/rightArm.ts와 같은 규칙).
//   본능으로 바로 뿜으므로 모으는 차례가 없다(세계관 57번). 오른팔이 없는 싸움꾼은 난수 순서가 예전과 똑같다.
//
// - 적은 숲의 왕·곰·도적 (battle/foes.ts). 이름·부위·능력치·행동 고르기·문장이 적마다 다르고, 판정 규칙은 같다.
//   코드 안의 king은 "맞은편 적"이라는 뜻으로 그대로 쓴다. 숲의 왕 싸움은 난수 순서와 기록이 예전과 똑같다.
// - 적 무리 (다키스트 던전식, b.pack): 맞은편에 적이 여럿 서면 1번 칸부터 차례로 선다. 뒤 칸 적은 앞 적보다 한 걸음씩 멀다.
//   b.king·b.foe는 "지금 노리거나 움직이는 적"을 가리키고(focus), 주인공 차례에는 플레이어가 고른 적(b.target)을 가리킨다.
//   한 마리가 쓰러지거나 물러나도 남은 적이 있으면 판은 이어진다. 적이 하나면 난수 순서와 기록이 예전과 똑같다.
//
// 우연은 모두 전투 안의 시드 난수(b.rng)로 굴린다. 세계의 난수(core/rng)를 건드리지 않는다.

import { fighterFor, FIGHTER_PROFILES, type FighterProfile } from './fighters';
import { FOES, foeFor, type FoeProfile, type PersonFoeOptions, type TwistedOptions } from './foes';
import { DAGGER_BASE, WEAPON_REACH, WEAPON_SKILLS, inferWeaponKind, type WeaponKind } from './weaponSkills';
import type { Traits } from '../core/types';
import { ARM_KEYS, LIMB_HOOK, LIMB_SHIELD, LIMB_SHOTS, SHOT_COOL, SHOT_LIMBS, isLeg, workingLimb, type ArmKey, type BattleGear, type BattleGearOptions, type BattleLimb, type BattleRelic, type ShotLimb } from './gear';
import {
  DEFAULT_COMBAT_TRAITS, bondAppealChance, bribeFoodChance, bribeSilverCost, scareChance, surrenderChance, type ScareMethod,
} from '../rules/combatPeace';
export { HERO } from './fighters';
export { FOES, type FoeId, type FoeProfile, type PersonFoeOptions } from './foes';

export type Dist = 0 | 1 | 2;
export const DIST_NAME = ['붙음', '한 걸음', '멀리'] as const;

export type PartKey = 'head' | 'torso' | 'larm' | 'rarm' | 'legs';
export const PART_KEYS: PartKey[] = ['head', 'torso', 'larm', 'rarm', 'legs'];

export interface Part {
  name: string;
  hp: number;
  max: number;
  armor: number;
}

export type Outcome = 'win' | 'subdued' | 'calm' | 'fled' | 'lose' | 'twist';
export type Side = 'hero' | 'ally' | 'ally2' | 'ally3' | 'king';
/** 차례표의 한 칸: king은 1번 적, king1~king3은 2~4번 적 */
export type Turn = Side | 'king1' | 'king2' | 'king3';
const slotOf = (t: Turn): number => (t === 'king' ? 0 : t === 'king1' ? 1 : t === 'king2' ? 2 : t === 'king3' ? 3 : -1);
const turnOf = (i: number): Turn => (i === 0 ? 'king' : (`king${i}` as Turn));
/** 플레이어가 고르는 쪽: 주인공과 동료 셋까지 (ally = 처음 2번 칸 동료, ally2·ally3 = 3·4번 칸 동료). 칸은 lineOf가 정한다 */
export type Who = 'hero' | 'ally' | 'ally2' | 'ally3';
/** 동료 쪽 이름 (들어온 순서) */
export const MATES: readonly Who[] = ['ally', 'ally2', 'ally3'];
const isWho = (t: unknown): t is Who => t === 'hero' || t === 'ally' || t === 'ally2' || t === 'ally3';
export type KingMove =
  | 'smash' | 'sweep' | 'quake' | 'roots' | 'moss' | 'approach' | 'rest'
  // 곰
  | 'claw' | 'bite' | 'charge' | 'roar'
  // 도적
  | 'cut' | 'chop' | 'sling' | 'feint' | 'backoff'
  // 지팡이 도적
  | 'bolt' | 'stab'
  // 독사
  | 'fangs' | 'coil' | 'slither'
  // 큰사슴
  | 'antler' | 'kick'
  // 들개: 붙으면 물고, 뒤 칸에서도 뛰어들어 문다
  | 'dogBite' | 'dogLunge'
  // 짐승이 크게 다쳐 달아난다 (독사·큰사슴)
  | 'runoff'
  | 'twSwipe' | 'twSmash' | 'twShot'
  // 마을 사람 적 (동료와 같은 직업별 기술)
  | 'pSlash' | 'pCleave' | 'pThrust' | 'pLunge' | 'pSpear' | 'pBow' | 'pStone' | 'pBracelet' | 'pWand' | 'pFrost' | 'pBite'
  // 팔다리 자르기 (칼·단검을 든 적의 큰 한 수)
  | 'sever'
  // 무리(우리 편 셋 이상) 상대 기술
  | 'thrash'
  | 'flurry';
export type Resolve = 'none' | 'steeled' | 'shaken';

export interface HeroState {
  name: string;
  parts: Record<PartKey, Part>;
  stress: number;
  stamina: number;
  staminaMax: number;
  resolve: Resolve;
  guard: boolean;
  bound: number;
  knocked: boolean;
  atDoor: boolean;
  doorHits: number;
  food: number;
  bracelet: number;
  bandage: number;
  wand: number;
  nails: number;
  frostTarget: PartKey | null;
  /** 얼음 손톱을 모으며 노린 적 칸 (적 무리일 때) */
  frostSlot?: number;
  gentle: boolean;
  /** 분사 비행으로 떠 있다 (다음 내 차례가 올 때까지 숲의 왕의 공격이 닿지 않는다) */
  airborne: boolean;
  /** 독사 독: 남은 차례만큼 내 차례가 올 때마다 몸통이 1씩 상한다. 천으로 동여매면 짜낸다 */
  poison: number;
  /** 3단계(2026-12-18): 몸통 깊은 상처 출혈 (남은 차례만큼 내 차례마다 몸통 1 피해, 천으로 막는다) */
  bleed?: number;
  /** 3단계: 팔이 부서져 무기를 떨어뜨림 */
  disarmed?: boolean;
  /** 자르기(sever)로 다리가 잘렸다: 세계로 돌아갈 때 두 다리 중 하나만 잃는다 */
  severedLegs?: boolean;
}

export interface AllyState extends HeroState {
  /** 문턱에서 쓰러져 싸움에서 빠졌다 */
  down: boolean;
}

export interface KingState {
  name: string;
  parts: Record<PartKey, Part>;
  hunger: number;
  tired: number;
  enraged: number;
  soft: boolean;
  stuck: boolean;
  stunned: number;
  phase2: boolean;
  intent: KingMove;
  intentHidden: boolean;
  last: KingMove | null;
  /** 번개 지팡이에 남은 번개 (지팡이 도적·지팡이 마법사) */
  charges: number;
  /** 사람 적의 남은 바람통 팔찌·얼음 손톱 */
  bracelets?: number;
  nails?: number;
  /** 사람 적의 죽음의 문턱·사망 여부 */
  atDoor?: boolean;
  doorHits?: number;
  dead?: boolean;
  killer?: Who | 'bleed';
  /** 출혈 상처 (by: 상처를 낸 쪽. 출혈로 숨이 끊기면 그쪽이 죽인 것이다) */
  bleeding?: { damage: number; turns: number; by?: Who }[];
  sleep?: number;
  bound?: number;
  /** 자르기(sever)가 노리는 우리 편 부위·대상 (예고할 때 정한다) */
  severPart?: 'larm' | 'rarm' | 'legs';
  severTarget?: Who;
  /** 3단계(2026-12-18): 팔이 부서져 무기를 떨어뜨림 */
  disarmed?: boolean;
}

export type BattleEvent =
  | { t: 'round'; n: number }
  | { t: 'turn'; who: Side }
  | { t: 'act'; who: Side; name: string; text: string; strike: boolean; glow?: boolean }
  | { t: 'hit'; who: Side; part: PartKey; dmg: number; crit: boolean; hp: number; max: number }
  | { t: 'miss'; who: Side; text: string }
  | { t: 'pos' }
  | { t: 'call'; text: string; tone: 'bad' | 'good' | 'info' }
  | { t: 'stress'; who: Who; value: number; delta: number }
  | { t: 'frost'; who: Who; charging: boolean; nails: number }
  | { t: 'harden'; arm: ArmKey | null }
  | { t: 'down'; who: Who }
  /** 적 무리에서 한 마리가 쓰러지거나 물러났다. 남은 적이 있으면 판은 이어진다 */
  | { t: 'foeOut'; slot: number; outcome: Outcome; text: string }
  | { t: 'air'; who: Who; on: boolean }
  | { t: 'arm'; hunger: number }
  | { t: 'log'; text: string }
  | { t: 'swap'; front: Who }
  | { t: 'end'; outcome: Outcome; text: string };

interface ParleyFood { id: string; name: string; count: number }

type PeaceRoute =
  | { kind: 'surrender' | 'bond' }
  | { kind: 'silver'; cost: number }
  | { kind: 'food'; food: Pick<ParleyFood, 'id' | 'name'> }
  | { kind: 'scare'; method: ScareMethod };

interface PeaceOffer {
  route: PeaceRoute;
  chance: number;
  detail?: string;
  why?: string;
}

interface HardenOptions {
  material: string;
  skilled: boolean;
  risk: number;
  wounded?: { torsoHp: number; risk: number };
  color?: readonly number[];
}

/** 적 행동 결과의 개별 피격 한 건 (결과 창 표시용, 저장 안 함) */
export interface FoeResultHit {
  who: Who;
  /** 맞은 시점의 우리 편 칸 번호 (1~4) */
  slot: number;
  name: string;
  part?: PartKey;
  partName?: string;
  outcome: 'hit' | 'miss' | 'guard' | 'broken' | 'severed' | 'blocked';
  dmg?: number;
}

/** 적이 방금 실행한 행동 하나의 결과 (결과 창 표시용, 저장 안 함) */
export interface FoeActionResult {
  slot: number;
  foeName: string;
  move: KingMove;
  moveName: string;
  tier: Tier;
  uses?: string;
  hits: FoeResultHit[];
  note?: string;
}

/** 적 정보판에 표시할 기술 한 줄 */
export interface FoeMoveInfo {
  id: KingMove;
  name: string;
  tier: Tier;
  uses: PartKey[];
  usesText: string;
  ranges: Dist[];
  /** 지금 서 있는 우리 편 수로 실제 닿는 칸 (혼자면 1번 칸뿐이다) */
  slots?: readonly number[];
  aims?: PartKey;
  aimsText?: string;
  /** 우리 편이 둘 이상일 때부터 쓰는 무리 대응 기술 */
  crowd: boolean;
  /** 이 기술을 쓰기 시작하는 우리 편 수 (foe.options에서 계산, 보통 1) */
  minParty: number;
  usable: boolean;
}

/** 적 무리의 한 마리. 지금 가리키는 적의 값은 b.king·b.foe 등에 올라가 있다 (focus) */
export interface PackFoe {
  foe: FoeProfile;
  king: KingState;
  startHp: number;
  maxHp?: number;
  parley?: Battle['parley'];
  scare?: Battle['scare'];
  peace?: Battle['peace'];
  gearEnd?: Battle['gearEnd'];
  /** 쓰러지거나 물러난 결과. 아직 서 있으면 null */
  out: Outcome | null;
  outText?: string;
  /** 이 적이 마지막으로 실행한 행동 결과 (결과 창 표시용) */
  lastResult?: FoeActionResult;
}

/** 동료 하나 (판 안의 몸·싸움꾼·기술·유물·굳은 팔) */
export interface Mate {
  state: AllyState;
  fighter: FighterProfile;
  skills: readonly HeroActId[];
  relics?: Partial<Record<BattleRelic, number>>;
  stone: ArmKey[];
}

/** 3·4번 칸 동료를 판에 세울 때 (BattleOptions.more) */
export interface MateOptions {
  ally: string;
  name?: string;
  stamina?: number;
  extraSkills?: HeroActId[];
  items?: Partial<{ food: number; bracelet: number; bandage: number; wand: number; nails: number }>;
  relics?: Partial<Record<BattleRelic, number>>;
  stoneArms?: ArmKey[];
  body?: Partial<Record<PartKey, { hp: number; max: number }>>;
}

export interface Battle {
  rng: number;
  round: number;
  order: Turn[];
  /** 맞은편 적 무리 (1번 칸부터). 적이 하나면 한 칸 */
  pack: PackFoe[];
  /** b.king·b.foe가 가리키는 적 칸 */
  focus: number;
  /** 주인공·동료가 노리는 적 칸 (플레이어가 고른다) */
  target: number;
  /** 우리 편 1~4번 칸 배치 (0 = 1번 칸 … 3 = 4번 칸, 빈 칸은 null) */
  heroSlots: (Who | null)[];
  /** 적 편 1~4번 칸 배치 (0 = 1번 칸 … 3 = 4번 칸, 값은 pack 인덱스, 빈 칸은 null) */
  foeSlots: (number | null)[];
  clock: number;
  fighter: FighterProfile;
  /** 맞은편 적 (숲의 왕·곰·도적) */
  foe: FoeProfile;
  hero: HeroState;
  /** 2번 칸 동료. 없으면 null */
  ally: AllyState | null;
  allyFighter: FighterProfile | null;
  /** 동료 메뉴의 기술 (직업 기술 + 세계에서 들고 온 물건 기술) */
  allySkills: readonly HeroActId[];
  /** 동료가 세계에서 들고 온 유물 (사흘 이슬). 쓴 만큼 줄고 끝나면 세계로 돌려준다 */
  allyRelics?: Partial<Record<BattleRelic, number>>;
  /** 동료의 굳은 팔 (강꾼 돌손). 맞아도 다치지 않고 무기를 쥐지 못하며, 돌 팔뚝 기술은 이 팔로 친다 */
  allyStone: ArmKey[];
  /** 3·4번 칸 동료 (ally2·ally3, docs/combat.md 8장 결정 4). 2번 칸 동료는 위 ally 필드다 */
  more: Mate[];
  /** 우리 편이 적보다 많으면 적마다 라운드에 한 번 더 움직인다 */
  tempo?: boolean;
  /** 칸 순서 (자리를 바꾸면 정해진다). 없으면 주인공 → ally → ally2 → ally3 (front가 있으면 그쪽이 맨 앞) */
  line?: Who[];
  /** 주인공 메뉴의 기술 (직업 기술 + 더한 기술) */
  heroSkills: readonly HeroActId[];
  /** 주인공 오른팔(뒤틀린 친구)의 굶주림. 오른팔 기술이 없는 싸움꾼이면 null */
  arm: { hunger: number } | null;
  king: KingState;
  over: Outcome | null;
  events: BattleEvent[];
  log: string[];
  /** 이 판에서 주인공이 실행한 행동 기록 (60줄 한도인 log와 달리 판이 끝날 때까지 유지, 튜토리얼 완료 판정용) */
  usedActs?: { id: HeroActId; part: PartKey }[];
  /** 대본 대치 목표: 이 라운드가 끝나면 버텨 낸 것으로 판을 마친다 */
  surviveRounds?: number;
  surviveText?: string;
  /** 대본 대치: 이길 수 없는 판 (BattleOptions.unbeatable) */
  unbeatable?: { rounds: number; text: string };
  noFlee?: boolean;
  /** 제작자 모드 배율 (BattleOptions.creatorAttack) */
  creatorAttack?: number;
  /** surviveRounds를 채워 끝났는지 (끝 화면 제목 분기용) */
  survived?: boolean;
  foeStartHp: number;
  foeMaxHp?: number;
  parley?: { traits: Readonly<Traits>; bond?: number; money: number; foods: ParleyFood[]; spentFoods: string[] };
  scare?: { torch: boolean; bracelet: boolean; attempts: number };
  peace?: PeaceRoute & { text: string };
  gear?: BattleGear;
  harden?: HardenOptions & { charging: ArmKey | null; blocks: number; completed: ArmKey[] };
  gearEnd?: 'dew' | 'soap' | 'rubberBand';
  /** 방벽 유리판이 남은 동안 막아 내는 적의 공격 수 */
  wallBlocks?: number;
  /** 1번 칸에 선 쪽 (docs/combat.md 8장 "자리 바꾸기"). 없으면 주인공. 동료가 쓰러지면 주인공이 다시 1번이다 */
  front?: Who;
  /** 마지막으로 행동한 적 칸 번호 (결과 창 기본 표시용, 저장 안 함) */
  lastFoeSlot?: number;
  /** 현재 kingTurn 실행 중 수집 중인 결과 (내부용) */
  activeResult?: FoeActionResult;
}

/** 무리에 더 서는 적 하나 */
export interface PackOptions {
  foe: string;
  twisted?: TwistedOptions;
  person?: PersonFoeOptions;
  parley?: { traits?: Readonly<Traits>; bond?: number; money?: number; foods?: readonly ParleyFood[] };
  /** 세계에서 입은 상처 (체력 비율) */
  hpRatio?: number;
  maxHp?: number;
  charges?: number;
}

export interface BattleOptions {
  seed?: number;
  /** 싸움을 시작할 때의 기력 (세계에서는 주인공의 그날 기력) */
  stamina?: number;
  staminaMax?: number;
  /** 시작 시각 (하루 분) */
  clock?: number;
  heroName?: string;
  /** 적 (forestKing·bear·bandit·wandBandit·snake·moose·person). 생략하면 숲의 왕 */
  foe?: string;
  twisted?: TwistedOptions;
  person?: PersonFoeOptions;
  /** 지팡이 도적의 남은 번개 (생략하면 적 정보의 기본값) */
  foeCharges?: number;
  /** 세계에서 입은 상처는 협상과 위협의 체력 비율에 반영한다 */
  foeHpRatio?: number;
  foeMaxHp?: number;
  parley?: { traits?: Readonly<Traits>; bond?: number; money?: number; foods?: readonly ParleyFood[] };
  scare?: { torch?: boolean; bracelet?: boolean; attempts?: number };
  gear?: BattleGearOptions;
  harden?: HardenOptions;
  /** 출연진의 직업 키. 생략하거나 알 수 없는 직업이면 주인공 */
  fighter?: string;
  /** 2번 칸 동료의 직업 키. 생략하면 혼자 싸운다 */
  ally?: string;
  allyName?: string;
  /** 동료의 시작 기력 (생략하면 70) */
  allyStamina?: number;
  /** 동료 직업 기술에 더할 기술 (세계에서 찬 바람통 팔찌 등) */
  allyExtraSkills?: HeroActId[];
  /** 1번 적 뒤에 함께 서는 적들 (2~4번 칸). 생략하면 혼자다 */
  pack?: PackOptions[];
  /** 동료 소지품 (생략한 것은 직업 그대로) */
  allyItems?: Partial<{ food: number; bracelet: number; bandage: number; wand: number; nails: number }>;
  /** 동료가 들고 온 유물 (사흘 이슬) */
  allyRelics?: Partial<Record<BattleRelic, number>>;
  /** 동료의 굳은 팔 (세계의 돌손). 생략하면 없다 */
  allyStoneArms?: ArmKey[];
  /** 3·4번 칸 동료 (2번 칸 ally가 있을 때만, 둘까지) */
  more?: MateOptions[];
  /** 우리 편 한 사람이 늘 때마다 적 부위 체력에 더하는 비율 (생략하면 PARTY_HP. 승률 재기용) */
  partyHp?: number;
  /** 우리 편이 적보다 많으면 적마다 라운드에 한 번 더 움직인다 (생략하면 PARTY_TEMPO. 승률 재기용) */
  partyTempo?: boolean;
  // ── 마을에서 넘어온 싸움 (combat/duel.ts): 세계의 몸·물건·긴장을 그대로 들고 들어온다 ──
  /** 주인공 부위별 지금 체력과 최대 체력 (생략한 부위는 직업 그대로) */
  body?: Partial<Record<PartKey, { hp: number; max: number }>>;
  /** 2번 칸 동료의 부위별 지금 체력과 최대 체력 (마을에서 함께 싸우러 들어온 사람) */
  allyBody?: Partial<Record<PartKey, { hp: number; max: number }>>;
  /** 입은 방어구가 더하는 몸통 갑옷 */
  armorBonus?: number;
  /** 주인공 소지품 (생략한 것은 직업 그대로) */
  items?: Partial<{ food: number; bracelet: number; bandage: number; wand: number; nails: number }>;
  /** 직업 기술에 더할 기술 (가진 유물: 바람통 팔찌·번개 지팡이) */
  extraSkills?: HeroActId[];
  /** 시작 긴장 */
  stress?: number;
  /** 오른팔 굶주림. null이면 오른팔이 없다 (오른팔 기술이 메뉴에서 빠진다). 생략하면 직업대로 */
  armHunger?: number | null;
  /** 대본 대치: N라운드가 끝나면 버텨 낸 것으로 종료 */
  surviveRounds?: number;
  surviveText?: string;
  /** 제작자 모드: 주인공은 다치지도 긴장하지도 않고, 주는 피해에 이 값을 곱한다 (player/creatorMode.ts) */
  creatorAttack?: number;
  /** 대본 대치: 항복·뇌물·호소 갈래를 끈다 */
  noParley?: boolean;
  /** 대본 대치: 달아날 수 없다 */
  noFlee?: boolean;
  /**
   * 대본 대치: 무엇을 해도 이길 수 없는 판 (prologue/ambush.ts). 적이 받는 피해는 늘 1이고 어느 부위도 1 밑으로 내려가지 않는다.
   * rounds 라운드가 끝날 때까지 버텨도 text와 함께 진다
   */
  unbeatable?: { rounds: number; text: string };
}

// ───────── 난수 (전투 안에서만) ─────────

function rnd(b: Battle): number {
  let t = (b.rng = (b.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pct = (b: Battle, p: number) => rnd(b) * 100 < p;
const rint = (b: Battle, lo: number, hi: number) => lo + Math.floor(rnd(b) * (hi - lo + 1));
function pickWeighted<T>(b: Battle, items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rnd(b) * total;
  for (const [item, w] of items) {
    r -= w;
    if (r < 0) return item;
  }
  return items[items.length - 1][0];
}

// ───────── 수치 ─────────

const HERO_PART_NAMES: Record<PartKey, string> = { head: '머리', torso: '몸통', larm: '왼팔', rarm: '오른팔', legs: '다리' };
/** 노리는 부위에 따른 명중 보정 (머리는 작고 높다) */
export const AIM_MOD: Record<PartKey, number> = { head: -15, torso: 5, larm: -5, rarm: -5, legs: 0 };

/** 숲의 왕 능력치 (화면·테스트용. 싸움 안에서는 b.foe.stats) */
export const KING = FOES.forestKing.stats;

/**
 * 기술 성격 (피해 배율). 기본 공격 4~6을 100%로 두고 모든 공격 기술이 넷 가운데 하나를 고른다.
 * - 기본: 명중이 안정적이고 기력이 적게 든다
 * - 상태이상: 피해는 절반인 대신 기절·묶기·갑옷 틈 같은 효과를 남긴다 (큰 피해와 효과를 한꺼번에 주지 않는다)
 * - 강타: 피해가 크고 부위를 부수지만 명중이 낮거나 기력이 크게 든다
 * - 지원: 피해 없음. 막기·응급 지혈·숨 고르기·거리 바꾸기처럼 판을 다룬다
 */
export type Tier = 'basic' | 'status' | 'heavy' | 'support';
export const TIERS: Record<Tier, { name: string; pct: number; dmg: [number, number] }> = {
  basic: { name: '기본 공격', pct: 100, dmg: [4, 6] },
  status: { name: '상태이상', pct: 50, dmg: [2, 3] },
  heavy: { name: '강타·부위 파괴', pct: 140, dmg: [6, 8] },
  support: { name: '방어·치유·지원', pct: 0, dmg: [0, 0] },
};

interface FoeMoveDef {
  name: string;
  tell: string;
  hunger: number;
  mins: number;
  tier: Tier;
  /** 이 부위들 가운데 하나라도 성해야 쓴다 */
  needs?: PartKey[];
  /** 맞는 쪽 부위 (하나면 고정, 목록이면 가중치로 고른다. 없으면 보통 분포) */
  hits?: PartKey | [PartKey, number][];
  /** 이 기술이 노리는 우리 편 칸 (1~4번 칸, 실제 kingTurn 타격 대상과 일치) */
  slots?: readonly number[];
  /** 우리 편이 셋 이상일 때만 쓰는 무리 대응 기술 */
  crowd?: boolean;
}

export const KING_MOVES: Record<KingMove, FoeMoveDef> = {
  // 5단계(2026-12-18): 적도 우리 편과 같은 규칙으로 기술마다 노리는 부위(hits)를 고정한다. 팔(rarm)을 노리는 기술은 오른팔이 부서지면 왼팔로 자동 전환한다
  // 숲의 왕
  smash: { name: '내려찍기', tell: '주먹을 높이 치켜든다', hunger: 9, mins: 2, tier: 'heavy', needs: ['rarm'], hits: 'head', slots: [1] },
  sweep: { name: '휩쓸기', tell: '왼팔을 옆으로 크게 젖힌다', hunger: 6, mins: 1, tier: 'basic', needs: ['larm'], hits: 'larm', slots: [1, 2] },
  quake: { name: '땅울림', tell: '몸을 낮추고 땅을 짚는다', hunger: 12, mins: 2, tier: 'status', needs: ['legs'], hits: 'legs', slots: [1, 2, 3, 4] },
  roots: { name: '뿌리 당기기', tell: '뿌리가 땅을 더듬는다', hunger: 6, mins: 1, tier: 'status', needs: ['larm'], hits: 'legs', slots: [2, 3, 4] },
  moss: { name: '이끼 덮기', tell: '나무 관이 술렁인다', hunger: 8, mins: 1, tier: 'support', needs: ['head'] },
  approach: { name: '다가서기', tell: '무겁게 한 걸음 내딛는다', hunger: 3, mins: 1, tier: 'support' },
  rest: { name: '숨 몰아쉬기', tell: '어깨가 들썩인다. 지쳤다', hunger: 0, mins: 1, tier: 'support' },
  // 곰: 붙으면 앞발(팔)과 이빨(머리), 떨어지면 들이받기(다리). 이빨은 물러서면 헛문다
  claw: { name: '할퀴기', tell: '앞발을 치켜든다', hunger: 5, mins: 1, tier: 'basic', needs: ['larm', 'rarm'], hits: 'rarm', slots: [1, 2] },
  bite: { name: '물어뜯기', tell: '머리를 낮추고 이빨을 드러낸다', hunger: 9, mins: 2, tier: 'heavy', needs: ['head'], hits: 'head', slots: [1] },
  charge: { name: '들이받기', tell: '뒷다리에 힘을 모은다', hunger: 10, mins: 1, tier: 'status', needs: ['legs'], hits: 'legs', slots: [1] },
  roar: { name: '포효', tell: '가슴을 크게 부풀린다', hunger: 4, mins: 1, tier: 'support', slots: [1, 2, 3, 4] },
  // 도적: 붙으면 칼(몸통)·내려베기(머리)·발 걸기(다리), 떨어지면 돌팔매(머리)
  cut: { name: '칼 베기', tell: '칼을 비껴 든다', hunger: 0, mins: 1, tier: 'basic', needs: ['rarm', 'larm'], hits: 'torso', slots: [1] },
  chop: { name: '내려베기', tell: '칼을 머리 위로 치켜든다', hunger: 0, mins: 2, tier: 'heavy', needs: ['rarm'], hits: 'head', slots: [1] },
  sling: { name: '돌팔매', tell: '돌팔매를 빙빙 돌린다', hunger: 0, mins: 1, tier: 'basic', needs: ['larm'], hits: 'head', slots: [1, 2, 3, 4] },
  feint: { name: '발 걸기', tell: '발을 슬쩍 내민다', hunger: 0, mins: 1, tier: 'status', needs: ['legs'], hits: 'legs', slots: [1] },
  backoff: { name: '물러서기', tell: '뒤를 흘끔 본다', hunger: 0, mins: 1, tier: 'support', needs: ['legs'] },
  // 지팡이 도적: 떨어져서 번개(몸통), 붙으면 단검(팔)
  bolt: { name: '번개 지팡이', tell: '지팡이 끝을 이쪽으로 겨눈다', hunger: 0, mins: 1, tier: 'heavy', needs: ['rarm'], hits: 'torso', slots: [1, 2, 3, 4] },
  stab: { name: '단검 찌르기', tell: '단검을 거꾸로 쥔다', hunger: 0, mins: 1, tier: 'basic', needs: ['larm', 'rarm'], hits: 'rarm', slots: [1] },
  // 독사: 붙으면 독니(다리+독)와 휘감기(다리), 떨어지면 기어 오거나 똬리를 튼다
  fangs: { name: '독니 물기', tell: '고개를 S자로 접는다', hunger: 0, mins: 1, tier: 'status', needs: ['rarm'], hits: 'legs', slots: [1] },
  coil: { name: '휘감기', tell: '꼬리를 땅에 끈다', hunger: 0, mins: 1, tier: 'status', needs: ['legs'], hits: 'legs', slots: [1] },
  slither: { name: '똬리 틀기', tell: '몸을 둥글게 만다', hunger: 0, mins: 1, tier: 'support' },
  // 큰사슴: 뿔은 몸통, 앞발 차기는 팔, 멀면 들이받기(다리)
  antler: { name: '뿔 들이받기', tell: '뿔을 낮게 숙인다', hunger: 0, mins: 2, tier: 'heavy', needs: ['head'], hits: 'torso', slots: [1] },
  kick: { name: '앞발 차기', tell: '앞다리를 들어 올린다', hunger: 0, mins: 1, tier: 'basic', needs: ['larm', 'rarm'], hits: 'rarm', slots: [1] },
  // 들개: 물어뜯기는 다리(도망·이동 봉쇄), 뛰어들어 물기는 팔(반격 약화)
  dogBite: { name: '물어뜯기', tell: '목덜미를 낮추고 이빨을 드러낸다', hunger: 4, mins: 1, tier: 'basic', needs: ['head'], hits: 'legs', slots: [1] },
  dogLunge: { name: '뛰어들어 물기', tell: '뒷다리를 웅크리고 틈을 노린다', hunger: 6, mins: 1, tier: 'status', needs: ['legs'], hits: 'rarm', slots: [1, 2, 3] },
  runoff: { name: '달아나기', tell: '뒤쪽 덤불을 힐끔 본다', hunger: 0, mins: 1, tier: 'support', needs: ['legs'] },
  twSwipe: { name: '후려치기', tell: '어깨를 비틀며 몸을 튼다', hunger: 9, mins: 1, tier: 'basic', needs: ['larm', 'rarm'], hits: 'torso', slots: [1] },
  twSmash: { name: '갑옷 내리치기', tell: '몸을 뒤로 젖힌다', hunger: 13, mins: 2, tier: 'heavy', hits: 'head', slots: [1] },
  twShot: { name: '갑옷 조각 쏘기', tell: '갑옷이 덮인 쪽을 이쪽으로 돌린다', hunger: 12, mins: 1, tier: 'basic', hits: 'rarm', slots: [1, 2, 3, 4] },
  // 마을 사람 적 (우리 편 기술과 같은 부위 규칙)
  pSlash: { name: '베기', tell: '손에 쥔 무기를 고쳐 쥔다', hunger: 0, mins: 1, tier: 'basic', hits: 'torso', slots: [1] },
  pCleave: { name: '내려베기', tell: '무기를 어깨 위로 높이 든다', hunger: 0, mins: 2, tier: 'heavy', hits: 'head', slots: [1] },
  pThrust: { name: '찌르고 빠지기', tell: '갑옷 틈을 노리며 발을 뺀다', hunger: 0, mins: 1, tier: 'status', hits: 'rarm', slots: [1] },
  pLunge: { name: '파고들기', tell: '몸을 숙여 파고들 틈을 잰다', hunger: 0, mins: 2, tier: 'basic', hits: 'legs', slots: [1] },
  pSpear: { name: '창 찌르기', tell: '창끝을 앞으로 겨눈다', hunger: 0, mins: 1, tier: 'basic', hits: 'torso', slots: [1] },
  pBow: { name: '활 쏘기', tell: '시위를 당겨 이쪽을 겨눈다', hunger: 0, mins: 1, tier: 'basic', hits: 'head', slots: [1, 2, 3, 4] },
  pStone: { name: '돌 팔뚝 내려치기', tell: '굳은 팔뚝을 머리 위로 든다', hunger: 0, mins: 2, tier: 'heavy', hits: 'head', slots: [1] },
  pBracelet: { name: '바람통 팔찌', tell: '팔찌 낀 주먹을 치켜든다', hunger: 0, mins: 1, tier: 'status', hits: 'torso', slots: [1, 2, 3, 4] },
  pWand: { name: '유물 지팡이', tell: '지팡이 끝을 이쪽으로 들어 올린다', hunger: 0, mins: 1, tier: 'heavy', hits: 'torso', slots: [1, 2, 3, 4] },
  pFrost: { name: '얼음 손톱', tell: '손끝이 푸른빛을 띤다', hunger: 0, mins: 1, tier: 'basic', hits: 'rarm', slots: [1, 2, 3, 4] },
  pBite: { name: '물어뜯기', tell: '이를 악물고 고개를 들이민다', hunger: 0, mins: 1, tier: 'basic', hits: 'rarm', slots: [1] },
  sever: {
    name: '팔다리 자르기',
    tell: '칼날을 비스듬히 낮추고 팔다리를 노린다',
    hunger: 0,
    mins: 2,
    tier: 'heavy',
    needs: ['larm', 'rarm'],
    hits: [['larm', 1], ['rarm', 1], ['legs', 1]],
    slots: [1],
  },
  thrash: {
    name: '마구 휘두르기',
    tell: '두 팔을 크게 벌리고 사방을 노려본다',
    hunger: 10,
    mins: 2,
    tier: 'basic',
    needs: ['larm', 'rarm'],
    hits: 'torso',
    slots: [1, 2, 3, 4],
    crowd: true,
  },
  flurry: {
    name: '몰아 베기',
    tell: '칼을 낮게 쥐고 이쪽저쪽 빈틈을 살핀다',
    hunger: 0,
    mins: 1,
    tier: 'basic',
    needs: ['rarm'],
    hits: 'rarm',
    slots: [1, 2, 3, 4],
    crowd: true,
  },
};

/** 붙어서만 닿는 큰 공격: 물러서거나 떠 있으면 빈 바닥을 치고 틈이 난다 */
const OPENING_MOVES: Partial<Record<KingMove, { act: string; whiff: string; gap: string }>> = {
  smash: { act: '숲의 왕이 주먹을 내리찍는다.', whiff: '주먹이 빈 바닥을 부순다.', gap: '주먹이 땅에 박혔다 — 지금이 틈!' },
  bite: { act: '곰이 머리를 들이밀며 물어뜯는다.', whiff: '이빨이 허공을 문다.', gap: '곰이 앞으로 쏠렸다 — 지금이 틈!' },
  chop: { act: '도적이 칼을 내려벤다.', whiff: '칼이 빈 바닥을 찍는다.', gap: '칼이 땅에 박혔다 — 지금이 틈!' },
  antler: { act: '큰사슴이 뿔을 들이민다.', whiff: '뿔이 덤불을 헤집는다.', gap: '뿔이 덤불에 걸렸다 — 지금이 틈!' },
  twSmash: { act: '뒤틀린 자가 갑옷으로 덮인 몸을 내리친다.', whiff: '갑옷이 빈 바닥을 친다.', gap: '뒤틀린 자가 앞으로 쏠렸다 — 지금이 틈!' },
  pCleave: { act: '상대가 힘껏 내려친다.', whiff: '무기가 허공을 가르고 빈 바닥을 친다.', gap: '무게가 앞으로 쏠렸다 — 지금이 틈!' },
  pStone: { act: '상대가 굳은 팔뚝을 내리친다.', whiff: '돌 팔뚝이 빈 바닥을 부순다.', gap: '팔뚝 무게에 중심이 쏠렸다 — 지금이 틈!' },
};

export type HeroActId =
  | 'slash'
  | 'punch'
  | 'throwStone'
  | 'cleave'
  | 'thrust'
  | 'lunge'
  | 'bow'
  | 'spear'
  | 'stoneArm'
  | 'wand'
  | 'frost'
  | 'bracelet'
  | 'feed'
  | 'bandage'
  | 'bandageMate'
  | 'talk'
  | 'gearBow' | 'hardenedStrike' | 'dew' | 'soap' | 'rubberBand' | 'excalibur' | 'skyLeap'
  | 'rulerStrike' | 'glassWall' | 'farStride'
  | 'limbBolt' | 'limbCannon' | 'limbHook'
  | 'harden'
  | 'bribeSilver' | 'bribeFood' | 'appeal' | 'scareTorch' | 'scareBracelet'
  | 'gentle'
  | 'guard'
  | 'breathe'
  | 'swap'
  | 'swapBack'
  | 'advance'
  | 'retreat'
  | 'flee'
  | 'jetDash'
  | 'jetSlam'
  | 'jetShot'
  | 'jetFly';

export type MenuGroup = 'attack' | 'relic' | 'act';
export const MENU_GROUPS: [MenuGroup, string][] = [
  ['attack', '공격'],
  ['relic', '유물'],
  ['act', '행동'],
];

interface SkillDef {
  name: string;
  group: MenuGroup;
  ranges: Dist[];
  stamina: number;
  mins: number;
  /** 기술 성격. 지원이 아니면 피해는 TIERS에서 온다 */
  tier: Tier;
  /** 부위를 노리는 공격이면 명중 보정 */
  aim?: boolean;
  acc?: number;
  desc: string;
  dmg?: [number, number];
  accuracy?: number;
  ignore?: boolean;
  stun?: number;
  bleed?: number;
  critBonus?: number;
  knock?: number;
  push?: number;
  pull?: number;
  shred?: number;
  disarm?: number;
  retreat?: boolean;
  area?: boolean;
  weaponKind?: WeaponKind;
  /** 잘 쓰는 우리 편 칸 (1~4번 칸). 여기 없는 칸(예: 1번 칸)에서 쏘면 명중이 깎인다 */
  bestSlots?: readonly number[];
  /** bestSlots 밖에서 쓸 때 깎이는 명중 (기본 15) */
  slotPenalty?: number;
  /** 4단계(2026-12-18): 이 기술이 노리는 적 부위 (고정, 임의 부위 선택 폐지) */
  targetPart?: PartKey;
}

/** 무기를 떨어뜨렸을 때(disarmed) 막히는 우리 편 무기 기술 */
const DISARMED_HERO_SKILLS: ReadonlySet<HeroActId> = new Set(['slash', 'cleave', 'thrust', 'lunge']);
/** 무기를 떨어뜨렸을 때(disarmed) 막히는 비인간·도적 적의 무기 기술 */
const DISARMED_FOE_MOVES: ReadonlySet<KingMove> = new Set(['cut', 'chop', 'flurry', 'sever', 'stab']);

export const HERO_SKILLS: Record<HeroActId, SkillDef> = {
  slash: { name: '베기', group: 'attack', tier: 'basic', aim: true, targetPart: 'torso', ranges: [0], stamina: 2, mins: 1, acc: 0, desc: '붙어서 몸통을 벤다. 잘 맞고 기력이 적게 든다.' },
  punch: { name: '주먹질', group: 'attack', tier: 'basic', aim: true, targetPart: 'torso', ranges: [0], stamina: 1, mins: 1, dmg: [1, 2], accuracy: 75, desc: '붙어서 맨주먹으로 친다. 무기를 놓쳤을 때 쓴다.' },
  throwStone: { name: '돌 던지기', group: 'attack', tier: 'basic', aim: true, targetPart: 'head', ranges: [0, 1, 2], stamina: 2, mins: 1, dmg: [1, 3], accuracy: 75, bestSlots: [2, 3, 4], slotPenalty: 15, desc: '발밑의 돌을 주워 상대의 머리로 던진다.' },
  cleave: {
    name: '내려베기', group: 'attack', tier: 'heavy', aim: true, targetPart: 'head', ranges: [0], stamina: 6, mins: 2, acc: -15,
    desc: '칼을 크게 들어 머리를 내려벤다. 부위를 부수기 좋지만 잘 빗나가고 기력이 많이 든다.',
  },
  thrust: {
    name: '찌르고 빠지기', group: 'attack', tier: 'status', aim: true, targetPart: 'rarm', ranges: [0], stamina: 3, mins: 1, acc: 5,
    desc: '적의 팔 갑옷 틈을 찔러 갑옷을 1 깎고 뒤 칸으로 물러선다.',
  },
  lunge: {
    name: '파고들기', group: 'attack', tier: 'basic', aim: true, targetPart: 'legs', ranges: [0, 1, 2], stamina: 4, mins: 2, acc: -5,
    desc: '앞 칸으로 파고들며 다리를 벤다. 이미 맞붙어 있어도 다리를 노릴 수 있다.',
  },
  bow: {
    name: '활 쏘기', group: 'attack', tier: 'basic', aim: true, targetPart: 'torso', ranges: [0, 1, 2], stamina: 2, mins: 1, acc: 0, bestSlots: [2, 3, 4], slotPenalty: 15,
    desc: '몸통으로 화살을 쏜다. 2~4번 칸에서 잘 맞는다.',
  },
  spear: {
    name: '창 찌르기', group: 'attack', tier: 'basic', aim: true, targetPart: 'torso', ranges: [0, 1], stamina: 3, mins: 1, acc: 0,
    desc: '붙어 있거나 한 칸 떨어진 자리에서 창으로 몸통을 찌른다.',
  },
  stoneArm: {
    name: '돌 팔뚝 내려치기', group: 'attack', tier: 'heavy', aim: true, targetPart: 'head', ranges: [0], stamina: 5, mins: 2, acc: -8,
    desc: '붙어서 이미 굳은 오른쪽 팔뚝으로 머리를 내려친다. 팔뚝을 잃으면 쓸 수 없다.',
  },
  wand: {
    name: '유물 지팡이', group: 'relic', tier: 'heavy', aim: true, targetPart: 'torso', ranges: [0, 1, 2], stamina: 2, mins: 1, acc: 8, bestSlots: [2, 3, 4], slotPenalty: 15,
    desc: '지팡이에 담긴 힘을 몸통에 쏜다. 한 번 쓰면 지팡이가 사라진다.',
  },
  frost: {
    name: '얼음 손톱', group: 'attack', tier: 'basic', aim: true, targetPart: 'rarm', ranges: [0, 1, 2], stamina: 3, mins: 1, acc: 5, bestSlots: [2, 3, 4], slotPenalty: 15,
    desc: '손끝이 빛나며 손톱 하나를 얼음으로 바꾼다. 맞으면 끊기고, 버티면 다음 차례에 적의 팔로 튕긴다.',
  },
  bracelet: {
    name: '바람통 팔찌', group: 'relic', tier: 'status', ranges: [0, 1], stamina: 1, mins: 1,
    desc: '공기포 한 발. 몸통을 치고 한 걸음 밀어내며, 다음 행동 하나를 끊는다. 한 번 쓰면 사라진다.',
  },
  feed: {
    name: '먹이 투척', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 1, mins: 2,
    desc: '말린 고기를 던진다. 지쳤을 때면 싸움을 거둘 수 있다. 아니면 배가 차서 더 날뛴다.',
  },
  bandage: {
    name: '응급 지혈', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 2, mins: 2,
    desc: '천을 감아 가장 다친 부위를 5 되살린다. 쓰러진 머리·몸통이면 문턱에서 끌어낸다. 잃은 팔다리는 되돌리지 못한다.',
  },
  bandageMate: {
    name: '옆 사람 감기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 2, mins: 2,
    desc: '바로 앞이나 뒤 칸에서 가장 크게 다친 사람에게 천을 감아 준다. 천이 넉넉한 의원과 재봉사만 쓴다.',
  },
  talk: { name: '말 걸기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 1, desc: '낮은 목소리로 말을 건다. 생존만 남은 뒤틀린 자에게 말은 잘 닿지 않는다.' },
  gearBow: { name: '활 쏘기', group: 'attack', tier: 'basic', ranges: [0, 1, 2], stamina: 2, mins: 1, aim: true, targetPart: 'torso', accuracy: 88, dmg: [4, 6], bestSlots: [2, 3, 4], slotPenalty: 15, desc: '몸통에 화살을 쏜다. 2~4번 칸에서 잘 맞는다.' },
  // 팔 의수: 탄을 쓰고 의수가 닳는다. 쏜 바로 다음 차례는 장전(포신 식히기)이라 못 쏜다 (gear.ts LIMB_SHOTS)
  limbBolt: { name: '쇠뇌 팔', group: 'attack', tier: 'basic', ranges: [0, 1, 2], stamina: 1, mins: 1, aim: true, targetPart: 'head', accuracy: LIMB_SHOTS.crossbowArm.acc, dmg: LIMB_SHOTS.crossbowArm.dmg, bestSlots: [2, 3, 4], slotPenalty: 15, desc: '먼 거리에서도 화살 한 발을 머리로 쏘고, 다음 한 차례 동안 장전한다.' },
  limbCannon: { name: '화포 팔', group: 'attack', tier: 'heavy', targetPart: 'torso', ranges: [0, 1], stamina: 2, mins: 1, accuracy: LIMB_SHOTS.cannonArm.acc, dmg: LIMB_SHOTS.cannonArm.dmg, desc: '앞 범위를 화포로 터뜨린다. 큰 소리에 둘레의 잠든 자들도 깬다.' },
  limbHook: { name: '쇠갈고리 팔', group: 'attack', tier: 'basic', targetPart: 'legs', ranges: [1, 2], stamina: 1, mins: 1, accuracy: LIMB_HOOK.acc, dmg: LIMB_HOOK.dmg, desc: '떨어진 적의 다리에 갈고리를 걸어 앞 칸으로 끌어낸다.' },
  hardenedStrike: { name: '굳힌 팔 후려치기', group: 'attack', tier: 'heavy', ranges: [0], stamina: 5, mins: 2, aim: true, targetPart: 'head', accuracy: 85, dmg: [5, 7], stun: 0.2, desc: '이미 굳힌 팔로 머리를 후려친다. 맞으면 상대가 휘청일 수 있다.' },
  harden: { name: '팔을 굳혀 막기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 1, desc: '앞에 든 팔로 다음 두 공격의 피해를 반으로 줄인다. 굳은 팔은 무기나 활을 쥘 수 없다.' },
  dew: { name: '사흘 이슬', group: 'relic', tier: 'support', ranges: [0, 1], stamina: 0, mins: 1, accuracy: 95, desc: '맞으면 적을 잠재우고 싸움이 끝난다.' },
  soap: { name: '비누 씻기', group: 'relic', tier: 'support', ranges: [0, 1], stamina: 0, mins: 1, accuracy: 95, desc: '갑옷을 씻어 내고 두 행동을 끊는다. 체력이 75% 이하인 도적은 제압한다.' },
  rubberBand: { name: '고무줄 포박', group: 'relic', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 1, accuracy: 92, desc: '도적을 묶어 제압한다.' },
  excalibur: { name: '엑스칼리버 일격', group: 'relic', tier: 'heavy', ranges: [0], stamina: 6, mins: 2, accuracy: 95, dmg: [10, 15], aim: true, targetPart: 'torso', ignore: true, desc: '성검이 한 번 번쩍인다. 갑옷을 무시하고 몸통을 내리벤다.' },
  rulerStrike: { name: '약점 자', group: 'relic', tier: 'heavy', ranges: [0, 1], stamina: 3, mins: 1, accuracy: 99, dmg: [7, 11], aim: true, targetPart: 'head', ignore: true, desc: '자를 대고 잰 머리의 약한 자리를 찌른다. 갑옷을 무시하며 한 번 쓰면 사라진다.' },
  glassWall: { name: '방벽 유리판', group: 'relic', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 1, desc: '투명한 유리판을 세워 적의 다음 공격 둘을 막는다. 한 번 쓰면 사라진다.' },
  farStride: { name: '천리 신발', group: 'relic', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 1, desc: '한 걸음에 열 걸음을 접어 싸움터에서 벗어난다. 한 번 쓰면 사라진다.' },
  skyLeap: { name: '바람 도약', group: 'relic', tier: 'basic', ranges: [0, 1, 2], stamina: 4, mins: 2, accuracy: 92, dmg: [4, 7], aim: true, targetPart: 'torso', desc: '바람을 타고 붙어 몸통을 친다. 맞힌 상대는 뒤 칸으로 밀린다.' },
  bribeSilver: { name: '돈 건네기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 1, desc: '값을 치르면 도적이 물러난다.' },
  bribeFood: { name: '음식 건네기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 1, desc: '음식을 받아도 싸움을 계속할 수 있다.' },
  appeal: { name: '정에 호소', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 1, desc: '도적의 인정과 의리에 호소한다.' },
  scareTorch: { name: '횃불로 겁주기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 1, desc: '횃불을 흔들어 짐승을 쫓는다. 실패하면 짐승이 한 차례 움찔한다.' },
  scareBracelet: { name: '팔찌로 겁주기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 1, desc: '팔찌 하나를 써 공기포 소리로 쫓는다. 실패하면 짐승이 한 차례 움찔한다.' },
  gentle: { name: '힘 조절', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 0, desc: '켜면 피해가 줄고, 마지막 일격이 죽이지 않고 쓰러뜨린다. 차례를 쓰지 않는다.' },
  guard: { name: '칼 세워 막기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 1, mins: 1, desc: '다음 피해를 반으로 줄인다. 긴장 -5.' },
  breathe: { name: '숨 고르기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 1, desc: '긴장 -20.' },
  swapBack: { name: '뒤로 자리 바꾸기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 1, mins: 1, desc: '바로 뒷사람과 자리를 바꾼다. 가운데 칸에서만 쓴다.' },
  swap: { name: '자리 바꾸기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 1, mins: 1, desc: '옆 칸 사람과 자리를 바꾼다. 1번 칸에 선 사람이 대열을 움직이고 맨 앞에서 맞는다.' },
  advance: { name: '다가가기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 2, mins: 1, desc: '앞 칸으로 옮긴다. 동료가 있으면 자리를 바꾼다.' },
  retreat: { name: '물러서기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 2, mins: 1, desc: '뒤 칸으로 옮긴다. 동료가 있으면 자리를 바꾼다.' },
  flee: { name: '도망치기', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 3, mins: 2, desc: '어느 칸에서든 달아나 본다. 다리가 성할수록, 적이 느릴수록 잘 된다.' },
  // 오른팔(뒤틀린 친구) 기술: 기력 대신 팔이 굶주린다 (ARM 참고)
  jetDash: {
    name: '분사 돌진', group: 'attack', tier: 'basic', aim: true, targetPart: 'legs', ranges: [1, 2], stamina: 0, mins: 1, acc: -5,
    desc: '오른팔이 뒤로 하늘빛 점토를 뿜어 몸째 날아들어 다리를 친다. 끝나면 붙음. 팔이 굶주린다.',
  },
  jetSlam: {
    name: '팔 내려찍기', group: 'attack', tier: 'heavy', aim: true, targetPart: 'head', ranges: [0], stamina: 0, mins: 1, acc: -10,
    desc: '팔꿈치로 분사해 오른 주먹으로 머리를 내리찍는다. 맞으면 절반쯤 다음 행동을 끊는다. 팔이 굶주린다.',
  },
  jetShot: {
    name: '분사 쏘기', group: 'attack', tier: 'basic', aim: true, targetPart: 'rarm', ranges: [0, 1, 2], stamina: 0, mins: 1, acc: 0,
    desc: '손바닥에서 점토를 적의 팔로 곧게 쏜다. 맞으면 적이 뒤 칸으로 밀린다. 팔이 굶주린다.',
  },
  jetFly: {
    name: '분사 비행', group: 'act', tier: 'support', ranges: [0, 1, 2], stamina: 0, mins: 1,
    desc: '아래로 뿜어 몸을 띄운다. 다음 내 차례까지 적의 공격이 닿지 않는다. 팔이 굶주린다.',
  },
};

/** 오른팔 기술 */
export const ARM_SKILLS: ReadonlySet<HeroActId> = new Set<HeroActId>(['jetDash', 'jetSlam', 'jetShot', 'jetFly']);
/** 오른팔 굶주림: 한 번 쓸 때마다 오르고, 이만큼이면 차례마다 몸통을 갉아먹고, 이만큼이면 멈춘다 */
export const ARM = { perUse: 12, bite: 60, stop: 100 };
/** 오른팔이 말을 안 들을 확률 (%) */
export const armDisobey = (hunger: number) => 10 + Math.floor(hunger / 4);

// ───────── 만들기 ─────────

function partsOf(src: Record<PartKey, [string, number, number?]>): Record<PartKey, Part> {
  const out = {} as Record<PartKey, Part>;
  for (const k of PART_KEYS) {
    const [name, max, armor = 0] = src[k];
    out[k] = { name, hp: max, max, armor };
  }
  return out;
}

/** 싸움꾼 정보로 판 위의 몸 하나를 만든다 (주인공·동료 공통) */
function memberState(fighter: FighterProfile, name: string, stamina: number, staminaMaxOpt?: number): HeroState {
  const staminaMax = staminaMaxOpt ?? fighter.staminaMax;
  const parts = {} as Record<PartKey, Part>;
  for (const key of PART_KEYS) {
    const [max, armor] = fighter.parts[key];
    parts[key] = { name: HERO_PART_NAMES[key], hp: max, max, armor };
  }
  return {
    name,
    parts,
    stress: 0,
    stamina: Math.max(0, Math.min(staminaMax, stamina)),
    staminaMax,
    resolve: 'none',
    guard: false,
    bound: 0,
    knocked: false,
    atDoor: false,
    doorHits: 0,
    ...fighter.items,
    frostTarget: null,
    gentle: false,
    airborne: false,
    poison: 0,
  };
}

/** 우리 편이 늘 때 적 부위 체력에 더하는 비율 (2026-12-17 결정: 적 기본 능력치를 올려 0으로 끈다) */
export const PARTY_HP = 0;
/** 우리 편이 적보다 많을 때 적이 한 번 더 움직이나 (끔) */
export const PARTY_TEMPO = false;

/** 이 싸움꾼이 지금 노린 적(b.target)을 잘 잡는다면 보너스(명중·피해)를 돌려준다 */
export function favoredBonus(b: Battle, w: Who = actor(b)) {
  const fav = profileOf(b, w).favored;
  if (!fav) return null;
  const targetFoe = b.pack[b.target]?.foe ?? b.foe;
  return fav.foes.includes(targetFoe.id) ? fav : null;
}

export function newBattle(opts: BattleOptions = {}): Battle {
  const gear = opts.gear;
  const fighter = fighterFor(opts.fighter);
  const foe = foeFor(opts.foe, opts.twisted, opts.person);
  const allyFighter = opts.ally ? fighterFor(opts.ally) : null;
  const withExtra = (f: FighterProfile, extra?: readonly HeroActId[]) => extra?.length ? [...f.skills, ...extra.filter((id) => !f.skills.includes(id))] : f.skills;
  const heroSkills = withExtra(fighter, opts.extraSkills);
  const b: Battle = {
    rng: (opts.seed ?? 412) | 0,
    round: 0,
    order: [],
    heroSlots: ['hero', null, null, null],
    foeSlots: [0, null, null, null],
    clock: opts.clock ?? 17 * 60 + 30,
    fighter,
    foe,
    hero: memberState(fighter, opts.heroName ?? fighter.name, opts.stamina ?? 70, opts.staminaMax),
    ally: allyFighter
      ? { ...memberState(allyFighter, opts.allyName ?? allyFighter.name, opts.allyStamina ?? 70), ...opts.allyItems, down: false }
      : null,
    allyFighter,
    allySkills: allyFighter ? withExtra(allyFighter, opts.allyExtraSkills) : [],
    allyRelics: allyFighter && opts.allyRelics ? { ...opts.allyRelics } : undefined,
    allyStone: allyFighter ? [...(opts.allyStoneArms ?? [])] : [],
    more: allyFighter ? (opts.more ?? []).slice(0, 2).map((m) => {
      const f = fighterFor(m.ally);
      return {
        state: { ...memberState(f, m.name ?? f.name, m.stamina ?? 70), ...m.items, down: false },
        fighter: f,
        skills: withExtra(f, m.extraSkills),
        relics: m.relics ? { ...m.relics } : undefined,
        stone: [...(m.stoneArms ?? [])],
      };
    }) : [],
    heroSkills,
    arm: heroSkills.some((id) => ARM_SKILLS.has(id)) && opts.armHunger !== null ? { hunger: opts.armHunger ?? 0 } : null,
    king: kingState(foe, opts.foeCharges),
    pack: [],
    focus: 0,
    target: 0,
    over: null,
    events: [],
    log: [],
    usedActs: [],
    surviveRounds: opts.surviveRounds,
    surviveText: opts.surviveText,
    creatorAttack: opts.creatorAttack,
    unbeatable: opts.unbeatable,
    noFlee: opts.noFlee || !!opts.unbeatable,
    foeStartHp: opts.foeHpRatio ?? 1,
    foeMaxHp: opts.foeMaxHp,
    parley: parleyOf(foe, opts.parley, opts.noParley),
    scare: scareOf(foe, opts),
    gear: gear || opts.harden ? {
      ...gear, hardenedMaterial: opts.harden?.material ?? gear?.hardenedMaterial,
      fixedArms: [...(gear?.fixedArms ?? [])], relics: { ...gear?.relics }, limbs: (gear?.limbs ?? []).map((limb) => ({ ...limb })),
      ammo: { ...gear?.ammo }, cool: {},
    } : undefined,
    harden: opts.harden ? { ...opts.harden, charging: null, blocks: 0, completed: [] } : undefined,
  };
  if (foe.twisted && opts.twisted?.hpRatio !== undefined) {
    const torso = b.king.parts.torso;
    torso.hp = Math.max(1, Math.min(torso.max, Math.ceil(torso.max * opts.twisted.hpRatio)));
  }
  const setKingBody = (k: KingState, body?: BattleOptions['body']) => {
    if (!body) return;
    for (const key of PART_KEYS) {
      const p = body[key];
      if (p) {
        k.parts[key].max = Math.max(1, p.max);
        k.parts[key].hp = Math.max(0, Math.min(p.max, p.hp));
      }
    }
  };
  setKingBody(b.king, opts.person?.body);
  b.pack.push({ foe, king: b.king, startHp: b.foeStartHp, maxHp: b.foeMaxHp, parley: b.parley, scare: b.scare, out: null });
  for (const extra of (opts.pack ?? []).slice(0, 3)) {
    const f = foeFor(extra.foe, extra.twisted, extra.person);
    const king = kingState(f, extra.charges);
    if (f.twisted && extra.twisted?.hpRatio !== undefined) {
      king.parts.torso.hp = Math.max(1, Math.min(king.parts.torso.max, Math.ceil(king.parts.torso.max * extra.twisted.hpRatio)));
    }
    setKingBody(king, extra.person?.body);
    b.pack.push({
      foe: f, king, startHp: extra.hpRatio ?? 1, maxHp: extra.maxHp,
      parley: parleyOf(f, extra.parley ?? opts.parley, opts.noParley), scare: scareOf(f, opts), out: null,
    });
  }
  // 양쪽이 1번 칸부터 마주 붙어서 시작한다 (주인공은 늘 1번 칸 = 0)
  const crewInit = presentOf(b);
  b.heroSlots = [0, 1, 2, 3].map((i) => crewInit[i] ?? null);
  b.foeSlots = [0, 1, 2, 3].map((i) => (i < b.pack.length ? i : null));
  b.tempo = mates0(b) > 0 && (opts.partyTempo ?? PARTY_TEMPO);
  // PARTY_HP가 0이 아닐 때만(시험 옵션 partyHp 등) 적 체력을 늘린다. 기본은 0이라 동료를 데려가도 적이 세지지 않는다
  const outnumber = Math.max(0, presentOf(b).length - b.pack.length);
  const hpBonus = opts.partyHp ?? PARTY_HP;
  if (outnumber > 0 && hpBonus > 0) {
    const grow = 1 + hpBonus * outnumber;
    for (const { king } of b.pack) {
      for (const key of PART_KEYS) {
        const p = king.parts[key];
        const ratio = p.max > 0 ? p.hp / p.max : 1;
        p.max = Math.max(1, Math.round(p.max * grow));
        p.hp = Math.max(p.hp > 0 ? 1 : 0, Math.round(p.max * ratio));
      }
    }
  }
  // 마을에서 넘어온 몸·물건·긴장 (시험장에서는 쓰지 않는다)
  const h = b.hero;
  const setBody = (m: HeroState, body: BattleOptions['body']) => {
    for (const k of PART_KEYS) {
      const p = body?.[k];
      if (p) {
        m.parts[k].max = Math.max(1, p.max);
        m.parts[k].hp = Math.max(0, Math.min(p.max, p.hp));
      }
    }
  };
  setBody(h, opts.body);
  if (b.ally) setBody(b.ally, opts.allyBody);
  b.more.forEach((m, i) => setBody(m.state, opts.more?.[i]?.body));
  if (opts.armorBonus) h.parts.torso.armor += opts.armorBonus;
  if (opts.items) Object.assign(h, opts.items);
  if (opts.stress) h.stress = Math.max(0, Math.min(99, opts.stress));
  planKing(b);
  // 뒤 칸 적들도 첫 행동을 정한다 (적이 하나면 난수를 더 부르지 않는다)
  for (let i = 1; i < b.pack.length; i++) {
    focus(b, i);
    planKing(b);
  }
  focus(b, 0);
  advance(b);
  return b;
}

function kingState(foe: FoeProfile, charges?: number): KingState {
  return {
    name: foe.name,
    parts: partsOf(foe.parts),
    hunger: 0,
    tired: 0,
    enraged: 0,
    soft: false,
    stuck: false,
    stunned: 0,
    phase2: false,
    intent: 'approach',
    intentHidden: false,
    last: null,
    charges: charges ?? foe.charges ?? foe.person?.wands ?? 0,
    bracelets: foe.person?.bracelets,
    nails: foe.person?.nails,
  };
}

function parleyOf(foe: FoeProfile, parley?: BattleOptions['parley'], noParley?: boolean): Battle['parley'] {
  return !noParley && foe.surrenders ? {
    traits: { ...(parley?.traits ?? DEFAULT_COMBAT_TRAITS) },
    bond: parley?.bond,
    money: parley?.money ?? 0,
    foods: (parley?.foods ?? []).map((food) => ({ ...food })),
    spentFoods: [],
  } : undefined;
}

function scareOf(foe: FoeProfile, opts: BattleOptions): Battle['scare'] {
  return foe.scare ? {
    torch: opts.scare?.torch ?? false,
    bracelet: opts.scare?.bracelet ?? true,
    attempts: opts.scare?.attempts ?? 0,
  } : undefined;
}

// ───────── 적 무리 ─────────

/** b.king·b.foe가 i번 적을 가리키게 한다 (지금 가리키던 적의 값은 무리에 돌려 둔다) */
function focus(b: Battle, i: number) {
  if (i === b.focus || !b.pack[i]) return;
  const cur = b.pack[b.focus];
  if (cur) Object.assign(cur, { startHp: b.foeStartHp, maxHp: b.foeMaxHp, parley: b.parley, scare: b.scare, peace: b.peace, gearEnd: b.gearEnd });
  const n = b.pack[i];
  b.focus = i;
  b.king = n.king;
  b.foe = n.foe;
  b.foeStartHp = n.startHp;
  b.foeMaxHp = n.maxHp;
  b.parley = n.parley;
  b.scare = n.scare;
  b.peace = n.peace;
  b.gearEnd = n.gearEnd;
}

/** 덩치가 커서 두 칸을 차지하는 적 (단독 숲의 왕: 최대 앞칸 2 → 3·4번 칸) */
export const isBigFoe = (b: Battle) => b.pack.length === 1 && b.pack[0].foe.id === 'forestKing';

/** i번 적이 서 있는 실제 칸 (0 = 1번 칸 … 3 = 4번 칸) */
export function foeRank(b: Battle, i: number = b.focus): number {
  const idx = b.foeSlots.indexOf(i);
  return idx >= 0 ? idx : 0;
}

/** 서 있는 적 중 가장 앞 칸 (0 = 1번 칸 … 3 = 4번 칸) */
export function minFoeRank(b: Battle): number {
  for (let s = 0; s < 4; s++) {
    const idx = b.foeSlots[s];
    if (idx !== null && !b.pack[idx]?.out) return s;
  }
  return 0;
}

/** 서 있는 우리 편 중 가장 앞 칸 (0 = 1번 칸 … 3 = 4번 칸) */
export function minHeroRank(b: Battle): number {
  for (let s = 0; s < 4; s++) {
    const w = b.heroSlots[s];
    if (w !== null && upOf(b, w)) return s;
  }
  return 0;
}

/** 우리 맨 앞 사람과 i번 적 사이의 칸 간격 (0 = 맞붙음, 1 = 한 칸, 2+ = 멀리) */
export function foeDist(b: Battle, i: number = b.focus): Dist {
  return Math.min(2, minHeroRank(b) + foeRank(b, i)) as Dist;
}

/** 아직 서 있는 적 칸들 (앞 칸부터 순서대로) */
export const standingFoes = (b: Battle): number[] =>
  b.foeSlots.filter((i): i is number => i !== null && !b.pack[i]?.out);

/** 노릴 적을 고른다 (서 있는 적만). 주인공·동료 차례의 메뉴와 공격이 이 적을 본다 */
export function setTarget(b: Battle, i: number) {
  if (!b.pack[i] || b.pack[i].out) return;
  b.target = i;
  if (!b.over && isHeroTurn(b)) focus(b, i);
}

/** 노리던 적이 빠졌으면 서 있는 맨 앞 적으로 바꿔 가리킨다 */
function focusTarget(b: Battle) {
  if (b.pack[b.target]?.out) b.target = standingFoes(b)[0] ?? b.target;
  focus(b, b.target);
}

/** 이번에 쌓인 화면용 사건을 꺼낸다 (화면이 차례로 연출한다) */
export function drainEvents(b: Battle): BattleEvent[] {
  const ev = b.events;
  b.events = [];
  return ev;
}

// ───────── 작은 도움 ─────────

/** 받침에 맞춰 '이/가'를 붙인다 (주인공이, 다리가) */
export function iga(word: string): string {
  const c = word.charCodeAt(word.length - 1);
  const batchim = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
  return word + (batchim ? '이' : '가');
}

function emit(b: Battle, e: BattleEvent) {
  // 적 쪽 사건에는 어느 칸 적인지 붙인다 (화면이 그 적 그림을 움직인다)
  if ('who' in e && e.who === 'king') (e as { slot?: number }).slot = b.focus;
  b.events.push(e);
  if (e.t === 'log' || e.t === 'act' || e.t === 'end' || e.t === 'foeOut') {
    b.log.push(e.text);
    if (b.log.length > 60) b.log.shift();
  }
}
const say = (b: Battle, text: string) => emit(b, { t: 'log', text });
const call = (b: Battle, text: string, tone: 'bad' | 'good' | 'info') => emit(b, { t: 'call', text, tone });
const broken = (p: Part) => p.hp <= 0;

// ───────── 주인공·동료 ─────────

/** 그 동료 (없으면 null). 2번 칸 동료는 Battle의 ally 필드들을 묶어 돌려준다 */
export function mateOf(b: Battle, w: Who): Mate | null {
  if (w === 'ally') return b.ally ? { state: b.ally, fighter: b.allyFighter!, skills: b.allySkills, relics: b.allyRelics, stone: b.allyStone } : null;
  const i = w === 'ally2' ? 0 : w === 'ally3' ? 1 : -1;
  return i >= 0 ? b.more[i] ?? null : null;
}
/** 그 쪽의 몸 (동료가 없으면 주인공) */
export const memberOf = (b: Battle, w: Who): HeroState => (w === 'hero' ? b.hero : mateOf(b, w)?.state ?? b.hero);
/** 그 쪽의 싸움꾼 정보 */
export const profileOf = (b: Battle, w: Who): FighterProfile => (w === 'hero' ? b.fighter : mateOf(b, w)?.fighter ?? b.fighter);
/** 2번 칸으로 들어온 동료(ally)가 판에 서 있다 */
export const allyUp = (b: Battle): boolean => !!b.ally && !b.ally.down;
/** 그 쪽이 판에 서 있다 (주인공은 늘) */
export const upOf = (b: Battle, w: Who): boolean => w === 'hero' || (!!mateOf(b, w) && !mateOf(b, w)!.state.down);
/** 판에 들어온 우리 편 (들어온 순서) */
const mates0 = (b: Battle) => (b.ally ? 1 : 0) + b.more.length;
export const presentOf = (b: Battle): Who[] => ['hero', ...(b.ally ? ['ally' as Who] : []), ...b.more.map((_, i) => (i ? 'ally3' : 'ally2') as Who)];
/** 서 있는 우리 편의 칸 순서 (앞 칸부터) */
export const upLine = (b: Battle): Who[] =>
  b.heroSlots.filter((w): w is Who => w !== null && upOf(b, w));
/** 칸 순서 (쓰러진 사람은 서 있는 사람 뒤에 붙인다) */
export function lineOf(b: Battle): Who[] {
  const up = upLine(b);
  return [...up, ...presentOf(b).filter((w) => !up.includes(w))];
}
/** 가장 앞 칸에 선 우리 편 */
export const frontOf = (b: Battle): Who => upLine(b)[0] ?? 'hero';
/** 둘째로 앞에 선 우리 편 (아무도 없으면 1번 칸이 아닌 쪽) */
export const backOf = (b: Battle): Who => upLine(b)[1] ?? (frontOf(b) === 'hero' ? 'ally' : 'hero');
/** 그 쪽이 서 있는 실제 칸 (0 = 1번 칸 … 3 = 4번 칸). 쓰러진 사람은 뒤로 센다 */
export function rankOf(b: Battle, w: Who): number {
  if (!upOf(b, w)) {
    const up = upLine(b);
    return Math.min(3, up.length + lineOf(b).filter((x) => !upOf(b, x)).indexOf(w));
  }
  const idx = b.heroSlots.indexOf(w);
  if (idx < 0) return 3;
  // 테스트에서 ally.down = true를 직접 켠 경우 앞쪽 쓰러진 자리를 건너뛴다
  let downBefore = 0;
  for (let i = 0; i < idx; i++) {
    const m = b.heroSlots[i];
    if (m !== null && !upOf(b, m)) downBefore++;
  }
  return idx - downBefore;
}
/** w와 i번 적 사이의 칸 간격 (0 = 1번 vs 1번 맞붙음) */
export const gapOf = (b: Battle, w: Who, i: number = b.focus): number => rankOf(b, w) + foeRank(b, i);
/** 그 쪽과 지금 노린 적 사이 간격 (0·1·2로 묶음) */
export const distOf = (b: Battle, w: Who): Dist => Math.min(2, gapOf(b, w, b.focus)) as Dist;
/** 지금 고를 차례인 쪽 (차례가 아니면 주인공) */
export const actor = (b: Battle): Who => (isWho(b.order[0]) && upOf(b, b.order[0]) ? b.order[0] : 'hero');
/** 동료에게 일어난 알림은 이름을 붙여 누구 일인지 보이게 한다 (주인공 알림은 예전 그대로) */
const whose = (b: Battle, w: Who, text: string) => (w !== 'hero' ? `${memberOf(b, w).name} — ${text}` : text);
/** 판에 선 모두에게 (주인공 먼저) */
function eachMember(b: Battle, fn: (w: Who) => void) {
  fn('hero');
  for (const w of MATES) if (upOf(b, w) && !b.over) fn(w);
}

function addStress(b: Battle, delta: number, w: Who = 'hero') {
  if (w === 'hero' && b.creatorAttack && delta > 0) return;
  const h = memberOf(b, w);
  const before = h.stress;
  h.stress = Math.max(0, Math.min(100, h.stress + delta));
  if (h.stress === before) return;
  emit(b, { t: 'stress', who: w, value: h.stress, delta: h.stress - before });
  if (h.stress >= 100 && before < 100 && h.resolve === 'none') resolveCheck(b, w);
  if (h.resolve === 'shaken' && h.stress <= 50) {
    h.resolve = 'none';
    call(b, whose(b, w, '겨우 마음을 붙잡는다'), 'good');
  }
}

/** 긴장이 100에 닿았다: 이를 악물거나 무너진다 */
function resolveCheck(b: Battle, w: Who) {
  const h = memberOf(b, w);
  if (pct(b, 25)) {
    h.resolve = 'steeled';
    h.stress = 50;
    emit(b, { t: 'stress', who: w, value: h.stress, delta: -50 });
    call(b, whose(b, w, '이를 악문다 — 손끝이 오히려 차가워졌다'), 'good');
  } else {
    h.resolve = 'shaken';
    call(b, whose(b, w, '무너진다 — 손이 떨려 칼끝이 흔들린다'), 'bad');
  }
}

/** 응급 지혈할 부위: 쓰러진 머리·몸통이 먼저, 아니면 가장 많이 다친 부위. 잃은 팔다리(0)는 되돌리지 못한다 */
function bandageTarget(h: HeroState): PartKey | null {
  for (const k of ['torso', 'head'] as PartKey[]) if (h.parts[k].hp <= 0) return k;
  let best: PartKey | null = null;
  for (const k of PART_KEYS) {
    const p = h.parts[k];
    if (p.hp <= 0 || p.hp >= p.max) continue;
    if (!best || p.hp / p.max < h.parts[best].hp / h.parts[best].max) best = k;
  }
  return best;
}

/** 그 사람의 상처를 천으로 감는다: 독을 짜내고 가장 다친 부위를 5 되살리고, 문턱에서 끌어낸다 */
function tend(b: Battle, w: Who) {
  const h = memberOf(b, w);
  if (h.poison > 0) {
    h.poison = 0;
    call(b, whose(b, w, '독을 짜냈다'), 'good');
  }
  if (h.bleed && h.bleed > 0) {
    h.bleed = 0;
    call(b, whose(b, w, '출혈을 막았다'), 'good');
  }
  if (h.disarmed) {
    h.disarmed = false;
    call(b, whose(b, w, '무기를 다시 쥐었다'), 'good');
  }
  const key = bandageTarget(h);
  if (key) {
    const p = h.parts[key];
    const heal = Math.min(p.max - p.hp, 5);
    p.hp += heal;
    emit(b, { t: 'hit', who: w, part: key, dmg: -heal, crit: false, hp: p.hp, max: p.max });
  }
  if (h.atDoor && h.parts.head.hp > 0 && h.parts.torso.hp > 0) {
    h.atDoor = false;
    h.doorHits = 0;
    call(b, whose(b, w, '문턱에서 물러섰다'), 'good');
  }
}

/** 옆 사람 감기에 필요한 직업 천 (의원 6·재봉사 4) */
const MATE_BANDAGE_KIT = 4;

/** 옆 사람 감기의 대상: 바로 앞·뒤 칸에 서 있는 사람 가운데 문턱 → 가장 많이 다친 사람 (난수 없이). 없으면 null */
function mateToTend(b: Battle, w: Who): Who | null {
  const up = upLine(b);
  const r = up.indexOf(w);
  const near = [up[r - 1], up[r + 1]].filter((x): x is Who => !!x);
  const need = (x: Who) => {
    const h = memberOf(b, x);
    if (h.atDoor) return 2;
    const k = bandageTarget(h);
    if (!k && !h.poison && !(h.bleed && h.bleed > 0)) return -1;
    return k ? 1 - h.parts[k].hp / h.parts[k].max : 0.01;
  };
  let best: Who | null = null;
  for (const x of near) if (need(x) >= 0 && (!best || need(x) > need(best))) best = x;
  return best;
}

function spend(b: Battle, s: Pick<SkillDef, 'mins' | 'stamina'>, w: Who) {
  b.clock += s.mins;
  if (!s.stamina) return;
  const h = memberOf(b, w);
  if (h.stamina <= 0) {
    addStress(b, 5, w);
    return;
  }
  h.stamina = Math.max(0, h.stamina - s.stamina);
  if (h.stamina === 0) call(b, whose(b, w, '기력이 바닥났다 — 팔이 무겁다'), 'bad');
}

// ───────── 주인공 행동 ─────────

export interface ActInfo {
  id: HeroActId;
  name: string;
  group: MenuGroup;
  ok: boolean;
  why?: string;
  stamina: number;
  mins: number;
  desc: string;
  aim: boolean;
  tier: Tier;
  peace?: PeaceOffer;
  ranges: Dist[];
  damage?: [number, number];
  uses?: number;
  /** 쓸 수 있는 우리 편 칸 (1~4) */
  usableSlots: number[];
  /** 잘 쓰는 우리 편 칸 (쏘는 기술 2~4번 등) */
  bestSlots?: readonly number[];
  /** 공격이 닿는 적 칸 (1~4) */
  foeSlots?: number[];
  /** 지금 칸이 bestSlots 밖일 때 깎이는 명중 */
  slotPenalty?: number;
  /** 지금 칸에서 깎이는 까닭 한 줄 */
  slotNote?: string;
  /** 4단계(2026-12-18): 이 기술이 노리는 적 부위 (고정) */
  targetPart?: PartKey;
  /** 노리는 적 부위 이름 (기술 칸·설명 표시용) */
  targetPartName?: string;
}

const RELIC_SKILLS = {
  dew: 'dew', soap: 'soap', rubberBand: 'rubberBand', excalibur: 'excalibur', skyCloak: 'skyLeap',
  weakRuler: 'rulerStrike', glassWall: 'glassWall', farShoes: 'farStride',
} as const satisfies Record<BattleRelic, HeroActId>;
/** 기술 → 그 기술을 내는 유물 */
const RELIC_OF = Object.fromEntries(Object.entries(RELIC_SKILLS).map(([relic, id]) => [id, relic])) as Partial<Record<HeroActId, BattleRelic>>;
/** 쓰면 없어지는 유물 기술 (가진 수를 하나 줄인다) */
const SPENT_RELIC_SKILLS = new Set<HeroActId>(['rulerStrike', 'glassWall', 'farStride']);

function freeArmKeys(b: Battle): ArmKey[] {
  return ARM_KEYS.filter((arm) => !broken(b.hero.parts[arm]) && !b.gear?.fixedArms.includes(arm)
    && !(arm === 'rarm' && b.gear?.friendArm));
}

function freeArms(b: Battle): number {
  return freeArmKeys(b).length;
}

/** 동료가 쓸 수 있는 팔 수 (잃었거나 부서진 팔은 못 쓴다) */
function mateArms(b: Battle, w: Who): number {
  const m = mateOf(b, w);
  return m ? ARM_KEYS.filter((arm) => !broken(m.state.parts[arm]) && !m.stone.includes(arm)).length : 0;
}

/** 돌 팔뚝 기술을 쓰는 팔: 동료는 세계의 돌손, 없으면 직업 그대로 오른팔 */
const stoneArmOf = (b: Battle, w: Who): ArmKey => (w !== 'hero' && mateOf(b, w)?.stone.length ? mateOf(b, w)!.stone[0] : 'rarm');

/** 그 쪽이 들고 온 유물 (주인공은 장비, 동료는 세계에서 가져온 것) */
const relicsOf = (b: Battle, w: Who) => (w === 'hero' ? b.gear?.relics : mateOf(b, w)?.relics);

const BITE = { name: '물어뜯기', dmg: [1, 2] as [number, number], accuracy: 75, desc: '붙어서 물어뜯는다.' };

function hardenRisk(b: Battle): number {
  const h = b.harden!;
  return h.wounded && b.hero.parts.torso.hp <= h.wounded.torsoHp ? h.wounded.risk : h.risk;
}

function legsBroken(b: Battle, w: Who): boolean {
  return broken(memberOf(b, w).parts.legs) && !(w === 'hero' && b.gear?.limbs.some((l) => isLeg(l) && workingLimb(l)));
}

/** 4단계(2026-12-18): 기술의 고정 노리는 부위를 정한다 (오른팔이 부서졌고 왼팔이 성하면 왼팔로 자동 전환) */
export function resolveTargetPart(b: Battle, targetPart?: PartKey): PartKey {
  if (!targetPart) return 'torso';
  if (targetPart === 'rarm' && broken(b.king.parts.rarm) && !broken(b.king.parts.larm)) return 'larm';
  return targetPart;
}

const WEAPON_SLOTS: readonly HeroActId[] = ['slash', 'cleave', 'thrust', 'lunge'];

/** 지금 그 쪽이 쓰는 무기 종류 (4개 무기 기술표 적용 대상). null이면 직업 기본 기술 그대로 */
function activeWeaponKind(b: Battle, w: Who): WeaponKind | null {
  if (w !== 'hero') return null;
  const g = b.gear;
  if (g) {
    const arms = freeArms(b);
    if (arms === 0) return null;
    if (g.weapon && arms >= g.weapon.hands) return inferWeaponKind(g.weapon.id, g.weapon.attacks[0]?.n);
    return 'dagger';
  }
  if (b.fighter === FIGHTER_PROFILES.protagonist) return 'staff';
  return null;
}

function heroSkill(b: Battle, id: HeroActId, w: Who): SkillDef {
  const s = HERO_SKILLS[id];
  // 팔이 다 없는 동료는 칼 대신 물어뜯는다
  if (w !== 'hero' && id === 'slash' && mateArms(b, w) === 0) return { ...s, ...BITE };
  const g = w === 'hero' ? b.gear : undefined;
  if (g && id === 'hardenedStrike') return { ...s, name: `${g.hardenedMaterial} 팔 후려치기` };
  const slotIdx = WEAPON_SLOTS.indexOf(id);
  if (slotIdx < 0) return s;
  const wk = activeWeaponKind(b, w);
  if (!wk) {
    if (g && id === 'slash' && freeArms(b) === 0) return { ...s, ...BITE };
    return s;
  }
  const spec = WEAPON_SKILLS[wk][slotIdx];
  const reach = WEAPON_REACH[wk];
  const weaponRanges: Dist[] = reach >= 2 ? [0, 1, 2] : reach >= 1 ? [0, 1] : [0];
  let baseDmg: [number, number];
  let baseAcc: number;
  let penalty = 0;
  if (g && g.weapon && freeArms(b) >= g.weapon.hands) {
    const base = g.weapon.attacks[0];
    baseDmg = base.dmg;
    baseAcc = base.acc;
    penalty = 2 - freeArms(b);
  } else if (wk === 'dagger') {
    baseDmg = DAGGER_BASE.dmg;
    baseAcc = DAGGER_BASE.acc;
  } else {
    // 시험장 남자 주인공(protagonist, 봉): 기본 공격 [4, 6]·직업 명중을 기준으로 봉 4기술 배율을 적용
    baseDmg = TIERS.basic.dmg;
    baseAcc = profileOf(b, w).acc;
  }
  const dmg: [number, number] = [
    Math.max(1, Math.round(baseDmg[0] * spec.dmgMul) - penalty),
    Math.max(2, Math.round(baseDmg[1] * spec.dmgMul) - penalty),
  ];
  return {
    ...s,
    name: spec.name,
    tier: spec.tier,
    targetPart: spec.targetPart,
    stamina: spec.stamina,
    mins: spec.mins,
    ranges: weaponRanges,
    dmg,
    accuracy: Math.max(50, Math.min(95, baseAcc + spec.accMod)),
    critBonus: spec.critBonus,
    bleed: spec.bleed,
    stun: spec.stun,
    knock: spec.knock,
    push: spec.push,
    pull: spec.pull,
    shred: spec.shred,
    disarm: spec.disarm,
    retreat: spec.retreat,
    area: spec.area,
    weaponKind: wk,
    desc: spec.desc,
  };
}

/**
 * 휘두르는 근접 기술의 무기 길이 (docs/combat.md 8장 "무기 길이"). undefined면 기술의 ranges로 판정한다.
 * 칼·망치처럼 싸움꾼이 쥔 무기를 쓰는 베기·내려치기는 싸움꾼의 reach, 대장장이 무기는 창이 아니면 1,
 * 단검·물어뜯기·굳힌 팔은 0이다. 창은 붙지 않아도 닿으므로 지금처럼 ranges로 본다.
 */
function meleeReach(b: Battle, id: HeroActId, w: Who, s: SkillDef): number | undefined {
  if (id === 'stoneArm' || id === 'hardenedStrike' || id === 'punch') return 0;
  if (id === 'excalibur') return 1;
  if (s.weaponKind) return WEAPON_REACH[s.weaponKind];
  if (id !== 'slash' && id !== 'cleave') return undefined;
  if (s.name === BITE.name || s.name === '단검 찌르기') return 0;
  return profileOf(b, w).reach ?? 0;
}

/** 파고들기(lunge)로 앞 칸(1번 칸)까지 옮긴 뒤 닿는 무기 길이 */
function lungeReach(b: Battle, w: Who): number {
  return meleeReach(b, 'slash', w, heroSkill(b, 'slash', w)) ?? 1;
}

/** 도망치기 성공 확률 (%). 다리 상태와 서 있는 적의 최고 속도가 정한다 */
export function fleeChance(b: Battle, w: Who = 'hero'): number {
  const h = memberOf(b, w);
  const mySpeed = profileOf(b, w).speed + (w === 'hero' && b.gear?.relics.skyCloak ? 2 : 0);
  const standing = standingFoes(b);
  const maxFoeSpeed = standing.length ? Math.max(...standing.map((i) => b.pack[i].foe.stats.speed)) : b.foe.stats.speed;
  const hasLegProsthetic = w === 'hero' && (b.gear?.limbs.some((l) => isLeg(l) && workingLimb(l)) ?? false);
  const legsRatio = hasLegProsthetic ? 1 : h.parts.legs.max > 0 ? Math.max(0, h.parts.legs.hp) / h.parts.legs.max : 0;
  const spring = w === 'hero' && hasSpring(b);
  const p = 70 + (mySpeed - maxFoeSpeed) * 4 - (1 - legsRatio) * 35 + (spring ? 15 : 0) + rankOf(b, w) * 5
    - (h.resolve === 'shaken' ? 15 : 0) - (h.stamina <= 0 ? 20 : 0);
  return Math.max(10, Math.min(95, Math.round(p)));
}

/**
 * 이 기술이 지금 노린 적에게 닿나 (닿으면 undefined, 아니면 까닭).
 * 2단계(2026-12-18): 거리 축을 없애고 양쪽 1~4번 칸의 간격(gap = 내 칸 + 적 칸)만으로 판정한다.
 */
function reachWhy(b: Battle, id: HeroActId, w: Who, s: SkillDef): string | undefined {
  const myRank = rankOf(b, w);
  const gap = gapOf(b, w, b.focus);
  if (id === 'advance') return myRank === 0 && minFoeRank(b) === 0 ? '이미 맨 앞 칸이다' : undefined;
  if (id === 'retreat') return myRank >= 3 ? '이미 맨 뒤 칸이다' : undefined;
  if (id === 'flee') return undefined;
  if (id === 'lunge' && !s.weaponKind) {
    // 파고들기는 앞 칸(1번 칸)으로 옮긴 뒤의 칸 간격(foeRank)이 무기 길이(meleeReach) 안일 때만 쓸 수 있다
    const len = lungeReach(b, w);
    if (foeRank(b, b.focus) <= len) return undefined;
    return '맨 앞 적에게만 닿는다';
  }
  if (id === 'jetDash') return gap < 1 ? '이미 맞붙어 있다' : undefined;
  if (id === 'limbHook') return gap >= 1 && gap <= 3 ? undefined : gap < 1 ? '이미 맞붙어 있다' : '너무 멀어 갈고리가 닿지 않는다';
  const len = meleeReach(b, id, w, s);
  if (len !== undefined) {
    if (gap <= len) return undefined;
    if (myRank > len) return '앞 칸으로 옮겨야 닿는다';
    return '맨 앞 적에게만 닿는다';
  }
  if (id === 'thrust' || id === 'jetSlam') return gap <= 1 ? undefined : '앞 칸으로 옮겨야 닿는다';
  const d = distOf(b, w);
  return s.ranges.includes(d) ? undefined : '칸이 멀어 닿지 않는다';
}

export function foeHealthRatio(b: Battle) {
  const torso = b.king.parts.torso;
  return b.foeStartHp * (torso.hp / torso.max);
}

/** 무리의 i번 적이 남긴 체력 비율 (세계에서 입은 상처 × 판의 몸통) */
export function packHealthRatio(b: Battle, i: number) {
  const p = b.pack[i];
  if (!p) return 0;
  if (i === b.focus) return foeHealthRatio(b);
  const torso = p.king.parts.torso;
  return p.startHp * (torso.hp / torso.max);
}

function peaceOffer(b: Battle, id: HeroActId): PeaceOffer | undefined {
  const p = b.parley;
  if (p && id === 'talk') return { route: { kind: 'surrender' }, chance: surrenderChance(p.traits, foeHealthRatio(b)) };
  if (p && id === 'appeal') return { route: { kind: 'bond' }, chance: bondAppealChance(p.traits, p.bond) };
  if (p && id === 'bribeSilver') {
    const cost = bribeSilverCost(p.traits, foeHealthRatio(b));
    return { route: { kind: 'silver', cost }, chance: 1, detail: `${cost}닢 · 가진 돈 ${p.money}닢`, why: p.money < cost ? '돈이 모자라다' : undefined };
  }
  if (p && id === 'bribeFood') {
    const food = p.foods.find((item) => item.count > 0);
    if (food) return {
      route: { kind: 'food', food: { id: food.id, name: food.name } },
      chance: bribeFoodChance(p.traits, foeHealthRatio(b)),
      detail: `${food.name} 1개 · 가진 것 ${food.count}개`,
    };
  }
  const s = b.scare;
  if (s && (id === 'scareTorch' || id === 'scareBracelet')) {
    const method = id === 'scareTorch' ? 'torch' : 'bracelet';
    const ready = method === 'torch' ? s.torch : s.bracelet && b.hero.bracelet > 0;
    const chance = scareChance(method, b.foe.scare === 'large', s.attempts + 1, foeHealthRatio(b));
    return { route: { kind: 'scare', method }, chance, detail: `위협 ${s.attempts + 1}회`, why: ready ? undefined : '쓸 수 있는 도구가 없다' };
  }
}

/** 지금 거리·상태에서 그 쪽(기본: 지금 차례인 쪽)이 고를 수 있는 행동들 (화면 메뉴용) */
export function heroActions(b: Battle, w: Who = actor(b)): ActInfo[] {
  const h = memberOf(b, w);
  const f = profileOf(b, w);
  let skills = w !== 'hero' ? (mateOf(b, w)?.skills ?? []).filter((id) => !ARM_SKILLS.has(id) && id !== 'flee') : b.heroSkills.filter((id) => b.arm || !ARM_SKILLS.has(id));
  // 2단계(2026-12-18): advance·retreat가 빈 칸 이동과 옆 동료 자리 바꾸기를 함께 맡는다 (swap·swapBack 중복 제거)
  // 천이 넉넉한 직업(의원·재봉사, 직업 천 넷 이상)은 옆 사람도 감는다 (docs/combat.md 8장 결정 4)
  if (presentOf(b).length > 1 && (f.items.bandage ?? 0) >= MATE_BANDAGE_KIT) skills.push('bandageMate');
  const gear = w === 'hero' ? b.gear : undefined;
  const arms = gear ? freeArms(b) : w !== 'hero' ? mateArms(b, w) : 2;
  const relics = relicsOf(b, w);
  if (gear) {
    if (b.harden && arms > 0) skills.push('harden');
    // 무기 칸이 비었어도(단검) 팔이 하나 이상이면 4개 무기 기술이 모두 열린다 (골라 끼우기 없음)
    skills = skills.filter((id) => id !== 'cleave' && id !== 'thrust' && id !== 'lunge');
    if (arms >= 1) skills.push('cleave', 'thrust', 'lunge');
    if (gear.bow) skills.push('gearBow');
    if (gear.hardenedMaterial && gear.fixedArms.some((key) => !broken(h.parts[key]))) skills.push('hardenedStrike');
    for (const kind of SHOT_LIMBS) if (armShotLimb(gear, kind)) skills.push(SHOT_SKILL[kind]);
    if (armShotLimb(gear, 'hookArm')) skills.push('limbHook');
  }
  // 동료는 팔을 다 잃으면 무기를 크게 휘두르지 못한다 (주인공의 맨손 규칙과 같다)
  if (w !== 'hero' && arms === 0) skills = skills.filter((id) => id !== 'cleave' && id !== 'thrust' && id !== 'lunge');
  if (relics) {
    for (const [relic, id] of Object.entries(RELIC_SKILLS) as [BattleRelic, HeroActId][]) {
      if (relic in relics) skills.push(id);
    }
  }
  if (w === 'hero' && b.parley) skills.push('bribeSilver', 'bribeFood', 'appeal');
  if (w === 'hero' && b.scare && (b.scare.torch || (b.scare.bracelet && h.bracelet > 0))) {
    if (b.scare.torch) skills.push('scareTorch');
    if (b.scare.bracelet && h.bracelet > 0) skills.push('scareBracelet');
  }
  if (h.disarmed && !skills.includes('punch')) skills.push('punch');
  return skills.map((id) => {
    const s = heroSkill(b, id, w);
    const label = f.labels?.[id];
    let why: string | undefined;
    const far = reachWhy(b, id, w, s);
    if (id === 'flee' && b.noFlee) why = '달아날 길이 막혔다';
    else if (h.disarmed && DISARMED_HERO_SKILLS.has(id)) why = '무기를 놓쳤다';
    else if (far) why = far;
    else if (id === 'bracelet' && h.bracelet <= 0) why = '이미 썼다';
    else if (id === 'wand' && h.wand <= 0) why = '이미 썼다';
    else if (id === 'frost' && h.nails <= 0) why = '남은 손톱이 없다';
    else if (id === 'frost' && broken(h.parts.larm) && broken(h.parts.rarm)) why = '손을 쓸 수 없다';
    else if (id === 'stoneArm' && broken(h.parts[stoneArmOf(b, w)])) why = '돌 팔뚝을 쓸 수 없다';
    else if (id === 'feed' && !b.foe.hungry) why = '먹이로 달랠 상대가 아니다';
    else if (id === 'feed' && h.food <= 0) why = '먹이가 없다';
    else if (id === 'feed' && b.foe.twisted && w !== 'hero') why = '주인공이 먹이를 건넨다';
    else if (id === 'talk' && b.foe.twisted && (!b.foe.twisted.named || w !== 'hero')) why = '말을 건넬 수 없다';
    else if (id === 'talk' && b.foe.twisted && h.food <= 0) why = '건넬 먹이가 없다';
    else if (id === 'bandage' && h.bandage <= 0) why = '천이 없다';
    else if (id === 'bandage' && !bandageTarget(h) && !h.poison && !(h.bleed && h.bleed > 0) && !h.disarmed) why = '다친 데가 없다';
    else if (id === 'bandageMate' && h.bandage <= 0) why = '천이 없다';
    else if (id === 'bandageMate' && !mateToTend(b, w)) why = '곁에 다친 사람이 없다';
    else if (ARM_SKILLS.has(id) && broken(h.parts.rarm)) why = '오른팔이 부서졌다';
    else if (ARM_SKILLS.has(id) && (b.arm?.hunger ?? ARM.stop) >= ARM.stop) why = '오른팔이 굶주려 움직이지 않는다';
    else if ((id === 'advance' || id === 'retreat' || (id === 'lunge' && !s.weaponKind) || id === 'flee' || id === 'jetDash' || id === 'jetFly' || id === 'swap' || id === 'swapBack') && h.bound > 0) why = '다리가 묶였다';
    else if ((id === 'swap' || id === 'swapBack') && upLine(b).length < 2) why = '바꿀 사람이 없다';
    else if ((id === 'advance' || id === 'retreat' || id === 'flee' || (id === 'lunge' && !s.weaponKind) || id === 'jetDash') && legsBroken(b, w)) why = '다리를 못 쓴다';
    // 동료의 손 수: 활은 두 손, 창·팔찌·지팡이는 한 손이 있어야 쓴다
    else if (w !== 'hero' && (id === 'bow' ? arms < 2 : (id === 'spear' || id === 'bracelet' || id === 'wand') && arms === 0)) why = '쓸 수 있는 팔이 없다';
    const relic = RELIC_OF[id];
    const uses = relic ? relics?.[relic] : undefined;
    if (uses !== undefined && uses <= 0) why = '남은 유물이 없다';
    else if ((uses !== undefined && id !== 'dew' || id === 'gearBow') && arms === 0) why = '쓸 수 있는 팔이 없다';
    else if (id === 'rubberBand' && !b.foe.surrenders) why = '사람에게만 쓸 수 있다';
    const shot = SHOT_OF[id];
    const armLimbKind = shot ?? (id === 'limbHook' ? 'hookArm' : undefined);
    const shotLimb = armLimbKind && gear ? armShotLimb(gear, armLimbKind) : undefined;
    if (armLimbKind && gear) {
      if (!shotLimb || shotLimb.broken) why = '의수가 부서졌다';
      else if (shotLimb.dur <= 0) why = '의수가 닳아 움직이지 않는다';
      else if (shot && (gear.ammo[shot] ?? 0) <= 0) why = '남은 탄이 없다';
      else if (shot && (gear.cool[shot] ?? 0) > 0) why = '장전 중이다';
    }
    const peace = peaceOffer(b, id);
    if (peace?.why) why = peace.why;
    if (id === 'bribeFood' && !peace) why = '건넬 음식이 없다';
    if (id === 'harden') {
      if (!gear || !b.harden || arms === 0) why = '굳힐 수 있는 팔이 없다';
      else if (b.harden.charging) why = '이미 팔을 굳히고 있다';
    }
    if (id === 'talk' && b.parley && w !== 'hero') why = '주인공이 말을 건넨다';
    const surrender = id === 'talk' && b.parley;
    const name = id === 'gentle' ? (h.gentle ? '힘 조절 끄기' : '힘 조절 켜기') : surrender ? '항복 설득' : s === HERO_SKILLS[id] ? label?.name ?? s.name : s.name;
    const desc = id === 'harden' && b.harden ? `${s.desc} ${b.harden.skilled ? '즉시 굳는다.' : '다음 차례에 굳는다. 빛나는 팔을 맞으면 끊긴다.'} 뒤틀림 위험 ${Math.round(hardenRisk(b) * 100)}%.`
      : surrender ? (b.foe.person ? '무기를 거두고 물러나라고 낮게 설득한다.' : '도적에게 무기를 거두고 물러나라고 설득한다.')
      : id === 'talk' && b.foe.twisted ? '먹이 하나를 건넨다. 먹이를 받아들이면 싸움을 거둔다.' : s === HERO_SKILLS[id] ? label?.desc ?? s.desc : s.desc;
    const mySlot = rankOf(b, w) + 1;
    const len = meleeReach(b, id, w, s);
    const usableSlots =
      id === 'jetSlam'
        ? [1, 2]
        : len !== undefined
          ? Array.from({ length: Math.min(4, len + 1) }, (_, i) => i + 1)
          : id === 'thrust' || id === 'spear' || id === 'rulerStrike' || id === 'dew' || id === 'soap' || id === 'limbCannon' || id === 'bracelet'
            ? [1, 2]
            : [1, 2, 3, 4];
    const isAttack = s.tier !== 'support' || id === 'dew' || id === 'soap' || id === 'rubberBand';
    const foeSlots = !isAttack
      ? undefined
      : id === 'lunge' && !s.weaponKind
        ? Array.from({ length: Math.min(4, lungeReach(b, w) + 1) }, (_, i) => i + 1)
        : len !== undefined
          ? Array.from({ length: Math.min(4, len + 1) }, (_, i) => i + 1)
          : id === 'thrust' || id === 'jetSlam' || id === 'spear' || id === 'rulerStrike' || id === 'dew' || id === 'soap' || id === 'limbCannon'
            ? [1, 2]
            : [1, 2, 3, 4];
    const pen = s.bestSlots && !s.bestSlots.includes(mySlot) ? (s.slotPenalty ?? 15) : undefined;
    const slotNote = pen ? `${mySlot}번 칸에서는 명중 -${pen} (${s.bestSlots![0]}~${s.bestSlots![s.bestSlots!.length - 1]}번 칸에서 잘 맞는다)` : undefined;
    const resolvedPart = s.targetPart ? resolveTargetPart(b, s.targetPart) : undefined;
    const targetPartName = resolvedPart ? b.king.parts[resolvedPart].name : undefined;
    return {
      id, name, group: s.group, ok: !why, why, stamina: s.stamina, mins: s.mins, desc, aim: !!s.aim, tier: s.tier, peace, ranges: s.ranges, damage: s.dmg,
      uses: shot && gear ? gear.ammo[shot] ?? 0 : uses,
      usableSlots, bestSlots: s.bestSlots, foeSlots, slotPenalty: pen, slotNote,
      targetPart: resolvedPart, targetPartName,
    };
  });
}

/** 노린 부위에 이 공격이 맞을 확률 (%) */
export function hitChance(b: Battle, id: HeroActId, part: PartKey, w: Who = actor(b)): number {
  const s = heroSkill(b, id, w);
  const h = memberOf(b, w);
  const k = b.king;
  const aimMod = s.accuracy !== undefined && !s.aim ? 0 : AIM_MOD[part];
  // 3단계(2026-12-18): 적 다리가 부서지면 잘 못 피하고(회피 -15), 우리 머리가 부서지면 명중이 떨어진다(-15)
  const foeDodge = broken(k.parts.legs) ? Math.max(0, b.foe.stats.dodge - 15) : b.foe.stats.dodge;
  let p = (s.accuracy ?? profileOf(b, w).acc + (s.acc ?? 0)) + aimMod - foeDodge;
  if (broken(h.parts.head)) p -= 15;
  const mySlot = rankOf(b, w) + 1;
  if (s.bestSlots && !s.bestSlots.includes(mySlot)) p -= s.slotPenalty ?? 15;
  const fav = favoredBonus(b, w);
  if (fav) p += fav.acc;
  if (h.stamina <= 0) p -= 15;
  if (h.resolve === 'shaken') p -= 10;
  if (h.resolve === 'steeled') p += 5;
  if (k.stuck) p += 30;
  if (k.tired > 0) p += 15;
  return Math.max(5, Math.min(95, p));
}

export function act(b: Battle, id: HeroActId, part?: PartKey, target?: number) {
  if (!isHeroTurn(b)) return;
  if (target !== undefined) setTarget(b, target);
  const w = actor(b);
  const info = heroActions(b, w).find((a) => a.id === id);
  if (!info?.ok) return;
  // 4단계(2026-12-18): 기술에 노리는 부위가 고정되어 있으면 그 부위를 자동으로 노린다 (임의 부위 선택 폐지)
  part = info.targetPart ?? part ?? 'torso';
  if (w === 'hero') (b.usedActs ??= []).push({ id, part });
  const h = memberOf(b, w);
  if (id === 'gentle') {
    h.gentle = !h.gentle;
    call(b, whose(b, w, h.gentle ? '힘 조절 — 죽이지 않고 쓰러뜨린다' : '힘 조절을 거둔다'), 'info');
    return;
  }
  b.order.shift();
  h.guard = false;
  const { name } = info;
  if (info.peace) {
    b.clock += info.mins;
    resolvePeace(b, name, info.peace);
    if (!b.over) advance(b);
    return;
  }
  spend(b, info, w);
  if (ARM_SKILLS.has(id) && b.arm) {
    const disobey = pct(b, armDisobey(b.arm.hunger));
    if (disobey) {
      emit(b, { t: 'act', who: w, name, text: `${h.name}의 오른팔이 말을 듣지 않는다. 손끝만 떨린다.`, strike: false });
      advance(b);
      return;
    }
    b.arm.hunger = Math.min(ARM.stop, b.arm.hunger + ARM.perUse);
    emit(b, { t: 'arm', hunger: b.arm.hunger });
    if (b.arm.hunger >= ARM.stop) call(b, '오른팔이 굶주려 멈췄다', 'bad');
    else if (b.arm.hunger >= ARM.bite) call(b, `오른팔이 굶주린다 (${b.arm.hunger}) — 몸통을 갉아먹기 시작한다`, 'bad');
  }
  switch (id) {
    case 'harden':
      startHarden(b);
      if (b.over) return;
      break;
    case 'slash':
    case 'punch':
    case 'throwStone':
    case 'cleave':
    case 'gearBow':
    case 'hardenedStrike':
    case 'excalibur':
    case 'skyLeap':
    case 'rulerStrike':
    case 'thrust':
    case 'bow':
    case 'spear':
    case 'stoneArm':
    case 'wand':
    case 'lunge': {
      const sk = heroSkill(b, id, w);
      if (id === 'lunge' && !sk.weaponKind && gapOf(b, w, b.focus) > 0) walkAlly(b, w, -gapOf(b, w, b.focus));
      if (id === 'skyLeap') moveAlly(b, w, -gapOf(b, w, b.focus));
      if (id === 'wand') h.wand--;
      if (SPENT_RELIC_SKILLS.has(id)) spendRelic(b, w, id);
      emit(b, { t: 'act', who: w, name, text: `${h.name}의 ${name}.`, strike: true, ...(id === 'excalibur' ? { glow: true } : {}) });
      if (sk.area) {
        // 대검 휩쓸기: 1·2번 칸의 서 있는 적 몸통을 모두 친다
        const targets = standingFoes(b).filter((i) => foeRank(b, i) <= 1);
        const orig = b.focus;
        for (const ti of targets) {
          if (b.over) break;
          focus(b, ti);
          heroStrike(b, id, part, w);
        }
        if (!b.over) focus(b, b.pack[orig] && !b.pack[orig].out ? orig : (standingFoes(b)[0] ?? orig));
      } else {
        const hit = heroStrike(b, id, part, w);
        if ((sk.retreat || (id === 'thrust' && !sk.weaponKind)) && !b.over) walkAlly(b, w, 1);
        if (id === 'skyLeap' && hit && !b.over) pushFoe(b, b.focus, 1);
      }
      break;
    }
    case 'limbBolt':
    case 'limbCannon': {
      const kind = SHOT_OF[id]!;
      const g = b.gear!;
      const limb = armShotLimb(g, kind)!;
      const rule = LIMB_SHOTS[kind];
      g.ammo[kind] = Math.max(0, (g.ammo[kind] ?? 0) - 1);
      g.cool[kind] = SHOT_COOL;
      limb.dur = Math.max(0, limb.dur - rule.wear);
      if (kind === 'cannonArm') g.loud = true;
      emit(b, { t: 'act', who: w, name, text: `${h.name}의 ${name}.`, strike: true });
      const aimed = b.focus;
      heroStrike(b, id, part, w);
      if (rule.blast && !b.over) blastAround(b, aimed, w);
      if (!b.over && limb.dur <= 0) call(b, '의수가 닳아 멈췄다', 'bad');
      break;
    }
    case 'limbHook': {
      const limb = armShotLimb(b.gear!, 'hookArm')!;
      limb.dur = Math.max(0, limb.dur - LIMB_HOOK.wear);
      emit(b, { t: 'act', who: w, name, text: `${h.name}의 ${name}.`, strike: true });
      // 걸리면 노린 적을 앞 칸으로 최대 2칸 끌어낸다
      if (heroStrike(b, id, part, w) && !b.over && pullFoe(b, b.focus, 2)) {
        call(b, `${iga(b.foe.name)} 앞 칸으로 끌려 나왔다`, 'good');
      }
      if (!b.over && limb.dur <= 0) call(b, '의수가 닳아 멈췄다', 'bad');
      break;
    }
    case 'dew':
    case 'soap':
    case 'rubberBand':
      applyControlRelic(b, id, name, w);
      if (b.over) return;
      break;
    case 'jetDash':
      emit(b, { t: 'act', who: w, name, text: `${h.name}의 오른팔이 하늘빛 점토를 뒤로 뿜는다. 몸째 날아든다.`, strike: true });
      moveAlly(b, w, -gapOf(b, w, b.focus));
      heroStrike(b, id, part, w);
      break;
    case 'jetSlam':
      emit(b, { t: 'act', who: w, name, text: `팔꿈치에서 점토가 뿜어지며 ${h.name}의 오른 주먹이 내리꽂힌다.`, strike: true });
      if (heroStrike(b, id, part, w) && !b.over && pct(b, 50)) {
        b.king.stunned = 1;
        call(b, `${iga(b.foe.name)} 휘청인다 — 다음 행동이 끊긴다`, 'good');
      }
      break;
    case 'jetShot':
      emit(b, { t: 'act', who: w, name, text: `${h.name}의 손바닥에서 하늘빛 점토가 곧게 뿜어진다.`, strike: true });
      if (heroStrike(b, id, part, w) && !b.over && pushFoe(b, b.focus, 1)) {
        call(b, `${iga(b.foe.name)} 한 걸음 밀려난다`, 'good');
      }
      break;
    case 'jetFly':
      h.airborne = true;
      emit(b, { t: 'air', who: w, on: true });
      emit(b, { t: 'act', who: w, name, text: `${h.name}의 오른팔이 아래로 뿜는다. 몸이 떠오른다.`, strike: false });
      call(b, '공중 — 다음 차례까지 공격이 닿지 않는다', 'info');
      break;
    case 'frost':
      h.frostTarget = part;
      h.frostSlot = b.focus;
      emit(b, { t: 'frost', who: w, charging: true, nails: h.nails });
      emit(b, { t: 'act', who: w, name: '손톱 바꾸기', text: `${h.name}의 손끝이 푸르게 빛난다.`, strike: false });
      break;
    case 'bracelet': {
      h.bracelet--;
      emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} 주먹을 내지른다. 팔찌가 터지며 공기포가 나간다.`, strike: true });
      const dmg = rint(b, ...TIERS.status.dmg);
      damageKing(b, 'torso', dmg, false, w);
      if (!b.over) {
        b.king.stunned = 1;
        call(b, `${iga(b.foe.name)} 휘청인다 — 다음 행동이 끊긴다`, 'good');
        pushFoe(b, b.focus, 1);
      }
      break;
    }
    case 'feed':
      h.food--;
      feedKing(b, w);
      break;
    case 'bandage': {
      h.bandage--;
      emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} 천을 찢어 상처를 동여맨다.`, strike: false });
      tend(b, w);
      break;
    }
    case 'bandageMate': {
      const t = mateToTend(b, w);
      if (!t) break;
      h.bandage--;
      emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} ${memberOf(b, t).name}의 상처에 천을 단단히 감아 준다.`, strike: false });
      tend(b, t);
      break;
    }
    case 'talk':
      if (b.foe.twisted) {
        h.food--;
        emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} 낮게 말을 걸며 먹이를 건넨다.`, strike: false });
        finish(b, 'calm', b.foe.texts.calmTalk);
        return;
      }
      emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} 낮게 말을 건다.`, strike: false });
      if (b.king.tired > 0) {
        b.king.tired++;
        say(b, b.foe.texts.talkTired);
        addStress(b, -5, w);
      } else {
        say(b, b.foe.texts.talkNo);
      }
      break;
    case 'guard': {
      h.guard = true;
      const posture = name === HERO_SKILLS.guard.name ? '칼을 세운다' : name === '봉 세워 막기' ? '봉을 세운다' : name === '방패 막기' ? '방패를 들어 막는다' : '몸을 낮추고 막을 자세를 잡는다';
      emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} ${posture}.`, strike: false });
      addStress(b, -5, w);
      break;
    }
    case 'breathe':
      emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} 숨을 길게 내쉰다.`, strike: false });
      addStress(b, -20, w);
      break;
    case 'advance': {
      emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} 한 걸음 다가간다.`, strike: false });
      const spring = w === 'hero' && hasSpring(b); // 용수철 다리는 주인공 것
      (spring ? walkAlly : moveAlly)(b, w, -(spring ? 2 : 1));
      break;
    }
    case 'retreat': {
      emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} 한 걸음 물러선다.`, strike: false });
      const spring = w === 'hero' && hasSpring(b);
      (spring ? walkAlly : moveAlly)(b, w, spring ? 2 : 1);
      break;
    }
    case 'swap':
    case 'swapBack': {
      // 호환용: advance·retreat로 통합되었다
      const up = upLine(b);
      const r = up.indexOf(w);
      const other = id === 'swapBack' || r === 0 ? up[r + 1] : up[r - 1];
      if (other) swapPlaces(b, w, other);
      emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} ${iga(memberOf(b, other ?? w).name)} 자리를 바꾼다. ${iga(memberOf(b, frontOf(b)).name)} 1번 칸에 선다.`, strike: false });
      emit(b, { t: 'swap', front: frontOf(b) });
      break;
    }
    case 'glassWall':
      spendRelic(b, w, id);
      b.wallBlocks = 2;
      emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} 투명한 유리판을 땅에 세운다.`, strike: false });
      call(b, '유리벽이 다음 공격 둘을 막는다', 'good');
      break;
    case 'farStride':
      spendRelic(b, w, id);
      emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} 신발 끈을 당긴다. 한 걸음에 열 걸음이 접힌다.`, strike: false });
      finish(b, 'fled', '눈 깜짝할 새 싸움터가 뒤로 멀어진다.');
      return;
    case 'flee': {
      emit(b, { t: 'act', who: w, name, text: `${iga(h.name)} ${b.foe.texts.fleeRun}`, strike: false });
      if (pct(b, fleeChance(b, w))) {
        finish(b, 'fled', b.foe.texts.fled);
        return;
      }
      say(b, b.foe.texts.fleeFail);
      break;
    }
  }
  if (b.king.soft && id !== 'frost' && HERO_SKILLS[id].aim) b.king.soft = false;
  advance(b);
}

function resolvePeace(b: Battle, name: string, { route, chance }: PeaceOffer) {
  const foe = b.foe.name;
  const player = iga(b.hero.name);
  let action: string;
  let success: string;
  let failure = '';
  switch (route.kind) {
    case 'surrender':
      action = `${player} 무기를 거두라고 설득한다.`;
      success = `${foe}: “목숨만 살려주면 물러나겠다!” 무기를 거두고 뒤로 빠진다.`;
      failure = `${foe}: “아직 물러설 때가 아니다!” 설득이 통하지 않았다.`;
      break;
    case 'bond':
      action = `${player} 인정과 의리에 호소한다.`;
      success = `${foe}: “우리 사이에 칼까지 겨눌 필요는 없지.” 싸움을 멈춘다.`;
      failure = `${foe}: “지금은 사정을 봐줄 수 없다.” 호소를 뿌리쳤다.`;
      break;
    case 'silver':
      b.parley!.money -= route.cost;
      action = `${player} ${route.cost}닢을 내민다.`;
      success = `${route.cost}닢을 건네자 ${iga(foe)} 고개를 끄덕이고 물러난다.`;
      break;
    case 'food': {
      const p = b.parley!;
      p.foods.find((item) => item.id === route.food.id)!.count--;
      p.spentFoods.push(route.food.id);
      action = `${player} ${route.food.name} 한 개를 건넨다.`;
      success = `${route.food.name} 한 개를 건네자 ${iga(foe)} 허기를 달래며 순순히 물러난다.`;
      failure = `${route.food.name} 한 개를 건넸지만 ${iga(foe)} 적의를 거두지 않는다.`;
      break;
    }
    case 'scare': {
      b.scare!.attempts++;
      if (route.method === 'bracelet') b.hero.bracelet--;
      const torch = route.method === 'torch';
      action = `${player} ${torch ? '횃불을 휘두른다' : '팔찌로 공기포 폭음을 낸다'}.`;
      success = `${torch ? '타오르는 횃불' : '공기포 폭음'}에 겁을 먹은 ${iga(foe)} 수풀 속으로 달아난다!`;
      failure = `${iga(foe)} 흠칫했지만 아직 물러서지 않았다. (위협 ${b.scare!.attempts}회)`;
      break;
    }
  }
  emit(b, { t: 'act', who: 'hero', name, text: action, strike: false });
  const certainOffer = route.kind === 'silver' || (route.kind === 'food' && chance === 1);
  if (certainOffer || rnd(b) < chance) {
    if (route.kind !== 'scare') addStress(b, -3);
    b.peace = { ...route, text: success };
    finish(b, 'calm', success);
  } else {
    if (route.kind === 'scare') b.king.stunned = Math.max(b.king.stunned, 1);
    say(b, failure);
  }
}

/** 쓰면 없어지는 유물 하나를 줄인다 (약점 자·방벽 유리판·천리 신발) */
function spendRelic(b: Battle, w: Who, id: HeroActId) {
  const relic = RELIC_OF[id];
  const relics = relicsOf(b, w);
  if (relic && relics) relics[relic] = (relics[relic] ?? 0) - 1;
}

/** 주인공·동료의 공격 한 번. 맞혔으면 true */
function applyControlRelic(b: Battle, id: 'dew' | 'soap' | 'rubberBand', name: string, w: Who = 'hero') {
  const relics = relicsOf(b, w)!;
  relics[id] = (relics[id] ?? 0) - 1;
  const move = id === 'dew' ? '이슬을 뿌린다' : id === 'soap' ? '비누를 튕긴다' : '고무줄을 튕긴다';
  emit(b, { t: 'act', who: w, name, text: `${iga(memberOf(b, w).name)} ${move}.`, strike: true });
  if (!pct(b, hitChance(b, id, 'torso', w))) {
    emit(b, { t: 'miss', who: 'king', text: '빗나갔다' });
    return;
  }
  if (id === 'soap') {
    for (const key of PART_KEYS) b.king.parts[key].armor = 0;
    b.king.stunned = Math.max(b.king.stunned, 2);
    const max = b.foeMaxHp ?? b.king.parts.torso.max;
    if (!b.foe.surrenders || Math.ceil(foeHealthRatio(b) * max) > Math.ceil(max * 0.75)) {
      call(b, '비누가 갑옷을 씻어 냈다 — 상대가 두 행동을 놓친다', 'good');
      return;
    }
  }
  if (id === 'dew') b.king.sleep = 3;
  if (id === 'rubberBand') {
    b.king.bound = 4;
    b.king.stunned = Math.max(b.king.stunned, 1);
  }
  b.gearEnd = id;
  const result = id === 'dew' ? '잠든다' : id === 'soap' ? '힘이 풀려 주저앉는다' : '고무줄에 단단히 묶인다';
  finish(b, 'subdued', `${iga(b.foe.name)} ${result}.`);
}

// ───────── 팔 의수 공격 ─────────

const SHOT_SKILL: Record<ShotLimb, HeroActId> = { crossbowArm: 'limbBolt', cannonArm: 'limbCannon' };
const SHOT_OF: Partial<Record<HeroActId, ShotLimb>> = { limbBolt: 'crossbowArm', limbCannon: 'cannonArm' };

/** 팔 자리에 낀 이 종류의 의수 (부서졌어도 돌려준다: 메뉴에 이유와 함께 흐리게 보인다) */
function armShotLimb(g: BattleGear, kind: ShotLimb | 'hookArm' | 'shieldArm'): BattleLimb | undefined {
  return g.limbs.find((limb) => limb.kind === kind && !isLeg(limb));
}

/** 화포 팔: 노린 적 바로 옆 칸(서 있는 차례로 앞뒤 한 칸)의 적도 터진 쇳조각에 몸통을 맞는다. 명중 판정 없이 절반 피해 */
function blastAround(b: Battle, aimed: number, w: Who) {
  const rank = foeRank(b, aimed);
  const near = standingFoes(b).filter((i) => i !== aimed && Math.abs(foeRank(b, i) - rank) === 1);
  const [lo, hi] = LIMB_SHOTS.cannonArm.dmg;
  for (const i of near) {
    if (b.over) break;
    focus(b, i);
    const torso = b.king.parts.torso;
    damageKing(b, 'torso', Math.max(1, Math.round(rint(b, lo, hi) / 2) - torso.armor), false, w);
  }
  if (!b.over) focus(b, b.pack[aimed] && !b.pack[aimed].out ? aimed : (standingFoes(b)[0] ?? aimed));
}

function heroStrike(b: Battle, id: HeroActId, part: PartKey, w: Who): boolean {
  const s = heroSkill(b, id, w);
  const h = memberOf(b, w);
  const f = profileOf(b, w);
  const k = b.king;
  const wasStuck = k.stuck;
  k.stuck = false;
  if (!pct(b, hitChance(b, id, part, w))) {
    emit(b, { t: 'miss', who: 'king', text: '빗나갔다' });
    say(b, f === FIGHTER_PROFILES.hero && !s.dmg
      ? `칼끝이 ${k.parts[part].name}의 ${b.foe.texts.surface}을 스치고 지나간다.`
      : `공격이 ${k.parts[part].name}의 ${b.foe.texts.surface}을 스치고 지나간다.`);
    return false;
  }
  const [lo, hi] = s.dmg ?? TIERS[s.tier].dmg;
  let dmg = rint(b, lo, hi);
  const fav = favoredBonus(b, w);
  if (fav) dmg += fav.dmg;
  // 3단계(2026-12-18): 팔이 부서지면 힘이 약해진다 (한 팔 ×0.75, 두 팔 ×0.55)
  const brokenArms = (broken(h.parts.larm) ? 1 : 0) + (broken(h.parts.rarm) ? 1 : 0);
  if (!s.ignore && id !== 'frost' && !ARM_SKILLS.has(id) && brokenArms > 0) {
    dmg *= brokenArms >= 2 ? 0.55 : 0.75;
  }
  if (h.resolve === 'steeled') dmg *= 1.25;
  if (h.gentle) dmg *= 0.7;
  const crit = pct(b, f.crit + (s.critBonus ?? 0) + (h.resolve === 'steeled' ? 5 : 0) + (wasStuck ? 10 : 0));
  if (crit) dmg *= 1.5;
  const armor = crit || k.soft || s.ignore ? 0 : k.parts[part].armor;
  dmg = Math.max(1, Math.round(dmg - armor));
  damageKing(b, part, dmg, crit, w);
  if (crit && !b.over) {
    call(b, '치명타!', 'good');
    addStress(b, -10, w);
  }
  const shred = s.shred ?? (id === 'thrust' && !s.weaponKind ? 1 : 0);
  if (shred > 0 && !b.over && k.parts[part].armor > 0) {
    k.parts[part].armor = Math.max(0, k.parts[part].armor - shred);
    call(b, `${k.parts[part].name} 갑옷에 틈 (갑옷 ${k.parts[part].armor})`, 'good');
  }
  if (!b.over && s.bleed && !h.gentle && (!armor || dmg >= 2)) {
    (k.bleeding ??= []).push({ damage: s.bleed, turns: 3, by: w });
    call(b, '출혈 (3차례)', 'good');
  }
  if (!b.over && s.stun && rnd(b) < s.stun) {
    k.stunned = Math.max(k.stunned, 1);
    call(b, `${iga(b.foe.name)} 휘청인다 — 다음 행동이 끊긴다`, 'good');
  }
  if (!b.over && s.knock && rnd(b) < s.knock) {
    k.stunned = Math.max(k.stunned, 1);
    call(b, '다리가 꺾여 넘어졌다 — 다음 행동을 못 한다', 'good');
  }
  if (!b.over && s.push && pushFoe(b, b.focus, s.push)) {
    call(b, '뒤 칸으로 밀어냈다', 'good');
  }
  if (!b.over && s.pull && pullFoe(b, b.focus, s.pull)) {
    call(b, '앞 칸으로 끌어당겼다', 'good');
  }
  if (!b.over && s.disarm && !k.disarmed && (b.foe.id === 'bandit' || b.foe.id === 'wandBandit' || !!b.foe.person) && rnd(b) < s.disarm) {
    k.disarmed = true;
    call(b, '무기를 떨어뜨렸다!', 'good');
  }
  return true;
}

/** 숲의 왕이 맞는다. by: 친 쪽 (힘 조절은 친 사람 것을 본다) */
function damageKing(b: Battle, part: PartKey, dmg: number, crit: boolean, by: Who, gentle = memberOf(b, by).gentle, killer: Who | 'bleed' = by) {
  const k = b.king;
  let p = k.parts[part];
  let target = part;
  if (by === 'hero' && b.creatorAttack) dmg *= b.creatorAttack;
  if (b.foe.person && (part === 'larm' || part === 'rarm') && !k.atDoor && b.foe.person.stoneArms.includes(part) && !broken(p)) {
    call(b, `굳은 ${iga(p.name)} 막아냈다`, 'good');
    return;
  }
  if (broken(p) && part !== 'torso') {
    // 부서진 부위를 또 치면 절반이 몸통으로 간다
    target = 'torso';
    p = k.parts.torso;
    dmg = Math.max(1, Math.ceil(dmg / 2));
  }
  const before = p.hp;
  if (b.unbeatable) dmg = p.hp > 1 ? 1 : 0;
  p.hp = Math.max(0, p.hp - dmg);
  emit(b, { t: 'hit', who: 'king', part: target, dmg, crit, hp: p.hp, max: p.max });
  if (b.foe.person) {
    if (k.atDoor) {
      if (gentle) {
        finish(b, 'subdued', b.foe.texts.subdued);
        return;
      }
      const resist = Math.max(20, 70 - 15 * (k.doorHits ?? 0));
      if (!pct(b, resist)) {
        k.dead = true;
        k.killer = killer;
        finish(b, 'win', b.foe.texts.win);
        return;
      }
      k.doorHits = (k.doorHits ?? 0) + 1;
      call(b, `${k.name} 버텼다 (다음 버티기 ${Math.max(20, 70 - 15 * k.doorHits)}%)`, 'info');
      return;
    }
    if (target === 'torso' || target === 'head') {
      if (target === 'torso' && !gentle && before > p.max / 2 && p.hp <= p.max / 2 && p.hp > 0) {
        (k.bleeding ??= []).push({ damage: 1, turns: 3, by });
        call(b, '깊은 상처에서 피가 흐른다 (3차례)', 'good');
      }
      if (p.hp <= 0) {
        if (gentle) {
          finish(b, 'subdued', b.foe.texts.subdued);
          return;
        }
        if (before > 0) {
          k.atDoor = true;
          if (target === 'head') k.stunned = Math.max(k.stunned, 1);
          call(b, `${k.name} — 죽음의 문턱`, 'bad');
        }
      }
      return;
    }
    if (before > p.max / 2 && p.hp <= p.max / 2 && p.hp > 0) call(b, `${p.name}에 금이 갔다!`, 'good');
    if (before > 0 && p.hp <= 0) {
      call(b, b.foe.texts.broke[target], 'good');
      applyFoePartBreak(b, target);
      brokeLinks(b, target);
      eachMember(b, (w) => addStress(b, -8, w));
      planKing(b, true);
    }
    return;
  }
  if (target === 'torso') {
    if (p.hp <= 0) {
      if (gentle) finish(b, 'subdued', b.foe.texts.subdued);
      else finish(b, 'win', b.foe.texts.win);
      return;
    }
    if (!gentle && before > p.max / 2 && p.hp <= p.max / 2) {
      (k.bleeding ??= []).push({ damage: 1, turns: 3, by });
      call(b, '깊은 상처에서 피가 흐른다 (3차례)', 'good');
    }
    if (b.foe.phase2 && !k.phase2 && p.hp <= p.max / 2) {
      k.phase2 = true;
      call(b, b.foe.texts.phase2, 'bad');
      eachMember(b, (w) => addStress(b, 10, w));
    }
    return;
  }
  if (before > p.max / 2 && p.hp <= p.max / 2 && p.hp > 0) call(b, `${p.name}에 금이 갔다!`, 'good');
  if (before > 0 && p.hp <= 0) {
    call(b, b.foe.texts.broke[target], 'good');
    applyFoePartBreak(b, target);
    brokeLinks(b, target);
    eachMember(b, (w) => addStress(b, -8, w));
    planKing(b, true);
  }
}

/** 3단계(2026-12-18): 적 부위가 부서질 때의 즉각 효과 (머리 휘청임 · 다리 넘어짐 · 무기 팔 떨어뜨림) */
function applyFoePartBreak(b: Battle, target: PartKey) {
  const k = b.king;
  if (target === 'head') {
    k.stunned = Math.max(k.stunned, 1);
    call(b, '머리를 맞고 휘청인다 — 명중 하락', 'good');
  } else if (target === 'legs') {
    k.stunned = Math.max(k.stunned, 1);
    call(b, '다리가 꺾여 주저앉았다 — 이동 불가·회피 하락', 'good');
  } else if (target === 'rarm' && (b.foe.id === 'bandit' || b.foe.id === 'wandBandit' || !!b.foe.person)) {
    k.disarmed = true;
    call(b, '무기를 떨어뜨렸다!', 'good');
  }
}

function feedKing(b: Battle, w: Who) {
  const k = b.king;
  const food = b.foe.twisted ? '먹이를' : '말린 고기를';
  emit(b, { t: 'act', who: w, name: '먹이 투척', text: `${iga(memberOf(b, w).name)} ${food} 던진다.`, strike: false });
  if (k.tired > 0) {
    finish(b, 'calm', b.foe.texts.calmFeed);
    return;
  }
  k.hunger = Math.max(0, k.hunger - 40);
  k.enraged = 2;
  call(b, '배가 차자 더 사나워졌다', 'bad');
}

const hasSpring = (b: Battle) => b.gear?.limbs.some((limb) => limb.kind === 'springLeg' && workingLimb(limb));

function pullFoesForward(b: Battle, steps: number): number {
  let moved = 0;
  for (let n = 0; n < steps; n++) {
    if (minFoeRank(b) <= 0) break;
    b.foeSlots = [b.foeSlots[1], b.foeSlots[2], b.foeSlots[3], null];
    moved++;
  }
  return moved;
}

function pullAlliesForward(b: Battle, steps: number): number {
  let moved = 0;
  for (let n = 0; n < steps; n++) {
    if (minHeroRank(b) <= 0) break;
    b.heroSlots = [b.heroSlots[1], b.heroSlots[2], b.heroSlots[3], null];
    moved++;
  }
  return moved;
}

/** 우리 편 w를 앞(음수) 또는 뒤(양수)로 옮긴다. 빈 칸이면 옮기고 동료가 있으면 자리를 바꾼다 */
function moveAlly(b: Battle, w: Who, steps: number): number {
  if (!steps) return 0;
  const beforeFront = frontOf(b);
  const dir = steps < 0 ? -1 : 1;
  let moved = 0;
  for (let n = 0; n < Math.abs(steps); n++) {
    const i = b.heroSlots.indexOf(w);
    if (i < 0) break;
    if (dir < 0) {
      if (i > 0) {
        [b.heroSlots[i], b.heroSlots[i - 1]] = [b.heroSlots[i - 1], b.heroSlots[i]];
        moved++;
      } else if (pullFoesForward(b, 1)) {
        moved++;
      } else break;
    } else {
      if (i < 3) {
        [b.heroSlots[i], b.heroSlots[i + 1]] = [b.heroSlots[i + 1], b.heroSlots[i]];
        moved++;
      } else break;
    }
  }
  if (moved > 0) {
    emit(b, { t: 'pos' });
    if (frontOf(b) !== beforeFront) emit(b, { t: 'swap', front: frontOf(b) });
  }
  return moved;
}

function walkAlly(b: Battle, w: Who, steps: number): number {
  const moved = moveAlly(b, w, steps);
  if (moved > 0 && w === 'hero') {
    for (const limb of b.gear?.limbs ?? []) {
      if (limb.kind === 'springLeg' && workingLimb(limb)) limb.dur = Math.max(0, limb.dur - moved);
    }
  }
  return moved;
}

/** 적 idx를 앞(음수) 또는 뒤(양수)로 옮긴다. 빈 칸이면 옮기고 다른 적이 있으면 자리를 바꾼다 */
function moveFoe(b: Battle, idx: number, steps: number): number {
  if (!steps) return 0;
  const maxSlot = isBigFoe(b) ? 2 : 3;
  const dir = steps < 0 ? -1 : 1;
  let moved = 0;
  for (let n = 0; n < Math.abs(steps); n++) {
    const i = b.foeSlots.indexOf(idx);
    if (i < 0) break;
    if (dir < 0) {
      if (i > 0) {
        [b.foeSlots[i], b.foeSlots[i - 1]] = [b.foeSlots[i - 1], b.foeSlots[i]];
        moved++;
      } else if (pullAlliesForward(b, 1)) {
        moved++;
      } else break;
    } else {
      if (i < maxSlot) {
        [b.foeSlots[i], b.foeSlots[i + 1]] = [b.foeSlots[i + 1], b.foeSlots[i]];
        moved++;
      } else break;
    }
  }
  if (moved > 0) emit(b, { t: 'pos' });
  return moved;
}

/** 적 idx를 뒤로 밀어낸다 (빈 칸이면 뒤로 밀리고, 뒤에 적이 있으면 자리를 바꾼다) */
function pushFoe(b: Battle, idx: number, steps = 1): number {
  return moveFoe(b, idx, Math.abs(steps));
}

/** 적 idx를 앞 칸(최대 1번 칸)으로 끌어낸다 (우리 편 칸은 움직이지 않는다) */
function pullFoe(b: Battle, idx: number, steps = 1): number {
  let moved = 0;
  for (let n = 0; n < steps; n++) {
    const i = b.foeSlots.indexOf(idx);
    if (i <= 0) break;
    [b.foeSlots[i], b.foeSlots[i - 1]] = [b.foeSlots[i - 1], b.foeSlots[i]];
    moved++;
  }
  if (moved > 0) emit(b, { t: 'pos' });
  return moved;
}

/** 우리 편 w를 앞 칸(최대 1번 칸)으로 끌어낸다 (적 칸은 움직이지 않는다) */
function pullAllyToFront(b: Battle, w: Who): number {
  const beforeFront = frontOf(b);
  let moved = 0;
  while (true) {
    const i = b.heroSlots.indexOf(w);
    if (i <= 0) break;
    [b.heroSlots[i], b.heroSlots[i - 1]] = [b.heroSlots[i - 1], b.heroSlots[i]];
    moved++;
  }
  if (moved > 0) {
    emit(b, { t: 'pos' });
    if (frontOf(b) !== beforeFront) emit(b, { t: 'swap', front: frontOf(b) });
  }
  return moved;
}

/** 쓰러진 동료를 칸에서 빼고 뒤 동료들을 한 칸씩 당긴다 */
function removeAllySlot(b: Battle, w: Who) {
  const i = b.heroSlots.indexOf(w);
  if (i < 0) return;
  for (let k = i; k < 3; k++) b.heroSlots[k] = b.heroSlots[k + 1];
  b.heroSlots[3] = null;
}

/** 빠진 적을 칸에서 빼고 뒤 적들을 한 칸씩 당긴다 */
function removeFoeSlot(b: Battle, idx: number) {
  const i = b.foeSlots.indexOf(idx);
  if (i < 0) return;
  for (let k = i; k < 3; k++) b.foeSlots[k] = b.foeSlots[k + 1];
  b.foeSlots[3] = null;
}

/** 두 사람의 칸을 맞바꾼다 */
function swapPlaces(b: Battle, a: Who, c: Who) {
  const i = b.heroSlots.indexOf(a), j = b.heroSlots.indexOf(c);
  if (i < 0 || j < 0) return;
  [b.heroSlots[i], b.heroSlots[j]] = [b.heroSlots[j], b.heroSlots[i]];
}

/** 적이 노리는 사람: 앞에서부터 칸마다 가중치 (닿는 칸만 적는다). 우리 편이 하나뿐이면 난수 없이 그 사람 */
function pickMember(b: Battle, weights: readonly number[]): Who {
  const up = upLine(b).slice(0, weights.length);
  if (up.length < 2) return up[0] ?? 'hero';
  const list = up.map((w, i) => [w, weights[i]] as [Who, number]).filter(([, wt]) => wt > 0);
  if (!list.length) return up[up.length - 1];
  if (list.length === 1) return list[0][0];
  return pickWeighted<Who>(b, list);
}

function ironLegHolds(b: Battle, w: Who = frontOf(b)): boolean {
  if (w !== 'hero') return false; // 쇠받침 다리는 주인공 것
  const iron = b.gear?.limbs.find((limb) => limb.kind === 'ironLeg' && workingLimb(limb));
  if (!iron) return false;
  iron.dur = Math.max(0, iron.dur - 5);
  call(b, '쇠받침 다리가 땅에 박혀 버텼다', 'good');
  return true;
}

/** 맞은 우리 편 w를 뒤로 밀어낸다 (쇠받침 다리면 버틴다) */
function pushAlly(b: Battle, w: Who = frontOf(b), steps = 1) {
  if (!ironLegHolds(b, w)) moveAlly(b, w, Math.abs(steps));
}

const armName = (arm: ArmKey) => arm === 'larm' ? '왼팔' : '오른팔';

function stopHarden(b: Battle) {
  if (!b.harden?.charging) return;
  b.harden.charging = null;
  emit(b, { t: 'harden', arm: null });
}

function finishHarden(b: Battle) {
  const arm = b.harden?.charging;
  if (!arm) return;
  stopHarden(b);
  b.gear!.fixedArms.push(arm);
  b.harden!.completed.push(arm);
  say(b, `${iga(armName(arm))} 끝까지 굳었다. 빛이 꺼진다.`);
}

function startHarden(b: Battle) {
  const h = b.harden!;
  const arm = freeArmKeys(b)[0];
  if (!arm) return;
  h.charging = arm;
  emit(b, { t: 'harden', arm });
  if (rnd(b) < hardenRisk(b)) {
    emit(b, { t: 'act', who: 'hero', name: '팔 굳히기', text: `${armName(arm)}을 굳히던 신경이 끊어진다.`, strike: false });
    finish(b, 'twist', '갑옷이 온몸으로 번진다.');
    return;
  }
  h.blocks = 2;
  emit(b, { t: 'act', who: 'hero', name: '팔을 굳혀 막기', text: `${iga(armName(arm))} ${h.material} 빛으로 빛난다.`, strike: false });
  if (h.skilled) finishHarden(b);
}

const FOE_ENDS: ReadonlySet<Outcome> = new Set(['win', 'subdued', 'calm']);

function finish(b: Battle, outcome: Outcome, text: string) {
  // 적 무리: 한 마리가 쓰러지거나 물러나도 남은 적이 있으면 판은 이어진다
  if (FOE_ENDS.has(outcome) && b.pack.length > 1 && !b.survived) {
    const cur = b.pack[b.focus];
    if (!cur.out) {
      Object.assign(cur, { out: outcome, outText: text, peace: b.peace, gearEnd: b.gearEnd });
      removeFoeSlot(b, b.focus);
      b.order = b.order.filter((t) => slotOf(t) !== b.focus);
      // 노리던 적이 빠지면 남은 맨 앞 적을 노린다 (화면의 적 판도 곧바로 바뀐다)
      if (b.target === b.focus) b.target = standingFoes(b)[0] ?? b.target;
      emit(b, { t: 'foeOut', slot: b.focus, outcome, text });
      if (standingFoes(b).length) return;
    }
  }
  // 판을 끝낸 적의 결과도 무리에 적어 둔다 (세계로 돌려줄 때 적마다 본다)
  const last = b.pack[b.focus];
  if (last && !last.out && FOE_ENDS.has(outcome)) Object.assign(last, { out: outcome, outText: text, peace: b.peace, gearEnd: b.gearEnd });
  stopHarden(b);
  b.over = outcome;
  b.order = [];
  emit(b, { t: 'end', outcome, text });
}

// ───────── 적 (숲의 왕·곰·도적) ─────────

const SEVER_PARTS: readonly ('larm' | 'rarm' | 'legs')[] = ['larm', 'rarm', 'legs'];
const SEVER_PARTS_NO_RARM: readonly ('larm' | 'legs')[] = ['larm', 'legs'];

/** 다음 행동을 정해 둔다 (화면이 자세로 예고한다). 거리가 바뀌어도 정한 행동은 그대로 한다 */
function planKing(b: Battle, keepIfValid = false) {
  const k = b.king;
  const p = k.parts;
  if (keepIfValid && canDo(b, k.intent)) return;
  if (k.tired > 0) {
    k.intent = 'rest';
    k.intentHidden = false;
    k.severPart = undefined;
    k.severTarget = undefined;
    return;
  }
  const hurt = PART_KEYS.some((key) => p[key].hp > 0 && p[key].hp < p[key].max * 0.6);
  const opts = b.foe.options(foeDist(b), (m) => canDo(b, m), hurt, k.last, upLine(b).length);
  if (!opts.length) opts.push([canDo(b, 'approach') ? 'approach' : 'rest', 1]);
  k.intent = pickWeighted(b, opts);
  if (k.intent === 'sever') {
    k.severTarget = frontOf(b);
    // 주인공 오른팔이 묶인 친구(friendArm)면 쇠사슬·점토 갑옷이라 자르기 대상에서 뺀다
    const pool = k.severTarget === 'hero' && b.gear?.friendArm ? SEVER_PARTS_NO_RARM : SEVER_PARTS;
    k.severPart = pool[rint(b, 0, pool.length - 1)];
  } else {
    k.severPart = undefined;
    k.severTarget = undefined;
  }
  // 성난 뒤에는 큰 공격 예고가 절반쯤 읽히지 않는다
  k.intentHidden = k.phase2 && KING_MOVES[k.intent].tier === 'heavy' && pct(b, 50);
}

const PERSON_HERO_SKILL: Partial<Record<KingMove, HeroActId>> = {
  pSlash: 'slash',
  pCleave: 'cleave',
  pThrust: 'thrust',
  pLunge: 'lunge',
  pSpear: 'spear',
  pBow: 'bow',
  pStone: 'stoneArm',
  pBracelet: 'bracelet',
  pWand: 'wand',
  pFrost: 'frost',
};

/** 행동 문장: 그 적이 따로 정한 문장(texts.acts, 물속 짐승 등)이 있으면 그것, 없으면 기본 */
const actText = (b: Battle, m: KingMove, fallback: string) => b.foe.texts.acts?.[m] ?? fallback;

function personMoveName(foe: FoeProfile, m: KingMove): string {
  const id = PERSON_HERO_SKILL[m];
  if (id && foe.person) return fighterFor(foe.person.fighter).labels?.[id]?.name ?? HERO_SKILLS[id].name;
  return KING_MOVES[m].name;
}

/**
 * 이 기술을 쓰기 시작하는 우리 편 수. 적의 기술 고르기(foe.options)에 1~4명을 차례로 넣어 처음 나오는 수를 찾는다.
 * 정보판·부위 안내·자동 플레이가 기술 고르기와 같은 기준을 읽도록 따로 표를 두지 않는다 (난수를 부르지 않는다)
 */
export function moveMinParty(foe: FoeProfile, m: KingMove): number {
  for (let party = 1; party <= 4; party++) {
    for (const d of [0, 1, 2] as const) {
      for (const last of [null, 'approach'] as const) {
        if (foe.options(d, () => true, true, last, party).some(([x]) => x === m)) return party;
      }
    }
  }
  return 1;
}

/**
 * 기술이 노리는 칸 가운데 지금 서 있는 우리 편 수로 실제 닿는 칸.
 * pickMember는 서 있는 사람 수만큼만 가중치를 보고, 혼자면 1번 칸, 닿는 칸이 비면 맨 뒤 사람을 친다
 */
export function reachableSlots(slots: readonly number[] | undefined, standing: number): number[] | undefined {
  if (!slots?.length) return undefined;
  if (standing < 2) return [1];
  const inLine = slots.filter((s) => s <= standing);
  return inLine.length ? inLine : [standing];
}

function personFreeArms(b: Battle): ArmKey[] {
  const stone = b.foe.person?.stoneArms ?? [];
  return ARM_KEYS.filter((arm) => !broken(b.king.parts[arm]) && !stone.includes(arm));
}

/**
 * 부위가 부서졌을 때, 부위-기술 표(foes.ts needs)로 새로 막힌 기술과 어지러움을 알린다.
 * 부위 문장(texts.broke)에 이미 적힌 연결(KING_MOVES needs가 그 부위 하나뿐인 기술)은 되풀이하지 않는다
 */
function brokeLinks(b: Battle, target: PartKey) {
  const names = (Object.entries(b.foe.needs ?? {}) as [KingMove, readonly PartKey[]][])
    .filter(([m, parts]) => moveMinParty(b.foe, m) <= upLine(b).length && parts.includes(target) && !(KING_MOVES[m].needs?.length === 1 && KING_MOVES[m].needs?.[0] === target))
    .map(([m]) => KING_MOVES[m].name);
  if (names.length) call(b, `${names.join('·')}를 못 한다`, 'good');
  if (target === 'head' && b.foe.dizzyHead) call(b, '어지러워 덜 맞힌다 (명중 -10)', 'good');
}

export function canDo(b: Battle, m: KingMove): boolean {
  if (m === 'approach' && broken(b.king.parts.legs)) return false;
  if (b.king.disarmed && DISARMED_FOE_MOVES.has(m)) return false;
  if (b.foe.person) {
    const pf = b.foe.person;
    const arms = personFreeArms(b);
    const has = (id: HeroActId) => pf.skills.includes(id);
    const armed = !b.king.disarmed;
    switch (m) {
      case 'pSlash': return armed && has('slash') && arms.length >= 1;
      case 'pCleave': return armed && has('cleave') && arms.length >= 1;
      case 'pThrust': return armed && has('thrust') && arms.length >= 1;
      case 'pLunge': return armed && has('lunge') && arms.length >= 1 && !broken(b.king.parts.legs);
      case 'pSpear': return armed && has('spear') && arms.length >= 1;
      case 'pBow': return armed && has('bow') && arms.length >= 2;
      case 'pStone': return has('stoneArm') && !broken(b.king.parts[pf.stoneArms[0] ?? 'rarm']);
      case 'pBracelet': return has('bracelet') && arms.length >= 1 && (b.king.bracelets ?? 0) > 0;
      case 'pWand': return has('wand') && arms.length >= 1 && b.king.charges > 0;
      case 'pFrost': return has('frost') && arms.length >= 1 && (b.king.nails ?? 0) > 0;
      case 'pBite': return true;
      case 'sever': return armed && has('slash') && has('thrust') && arms.length >= 1;
      case 'backoff': return pf.skills.some((id) => id === 'bow' || id === 'wand' || id === 'frost' || id === 'spear' || id === 'bracelet') && !broken(b.king.parts.legs);
      case 'approach': return !broken(b.king.parts.legs);
    }
  }
  if (m === 'bolt' && b.king.charges <= 0) return false;
  if (m === 'twSmash' || m === 'twShot') return !!b.foe.twisted && !broken(b.king.parts[b.foe.twisted.source]);
  // 적 부위-기술 표: 이 적은 적은 부위가 모두 성해야 그 기술을 쓴다 (foes.ts FoeProfile.needs)
  const all = b.foe.needs?.[m];
  if (all) return all.every((key) => !broken(b.king.parts[key]));
  const needs = KING_MOVES[m].needs;
  return !needs || needs.some((key) => !broken(b.king.parts[key]));
}

/** 5단계(2026-12-18): 적이 팔을 노릴 때 오른팔이 이미 부서지고 왼팔이 성하면 왼팔로 자동 전환한다 */
export function resolveHeroTargetPart(b: Battle, w: Who, target: PartKey): PartKey {
  const h = memberOf(b, w);
  if (target === 'rarm' && broken(h.parts.rarm) && !broken(h.parts.larm)) return 'larm';
  if (target === 'larm' && broken(h.parts.larm) && !broken(h.parts.rarm)) return 'rarm';
  return target;
}

function heroPartFor(b: Battle, m: KingMove, w: Who = frontOf(b)): PartKey {
  const hits = KING_MOVES[m].hits;
  if (typeof hits === 'string') return resolveHeroTargetPart(b, w, hits);
  if (hits) return pickWeighted<PartKey>(b, hits);
  return pickWeighted<PartKey>(b, [
    ['torso', 45],
    ['legs', 25],
    ['head', 15],
    ['larm', 8],
    ['rarm', 7],
  ]);
}

/** 적의 차례. 2단계(2026-12-18): 적마다 실제 칸(foeSlots)이 있으므로 같은 규칙으로 움직인다 */
function foeTurn(b: Battle) {
  kingTurn(b);
}

function moveUsesOf(foe: FoeProfile, m: KingMove): PartKey[] {
  if (m === 'twSmash' || m === 'twShot') return foe.twisted ? [foe.twisted.source] : [];
  if (foe.person) {
    if (m === 'pStone') return [foe.person.stoneArms[0] ?? 'rarm'];
    if (m === 'pBite') return ['head'];
    if (m === 'pLunge' || m === 'backoff') return ['legs'];
    if (m === 'pBow') return ['larm', 'rarm'];
    if (m === 'pSlash' || m === 'pCleave' || m === 'pThrust' || m === 'pSpear' || m === 'pBracelet' || m === 'pWand' || m === 'pFrost' || m === 'sever') {
      return ['larm', 'rarm'];
    }
    return [];
  }
  return [...(foe.needs?.[m] ?? KING_MOVES[m].needs ?? [])];
}

function moveUsesText(foe: FoeProfile, m: KingMove): string {
  const parts = moveUsesOf(foe, m);
  if (!parts.length) return '';
  return parts.map((p) => foe.parts[p][0]).join(foe.needs?.[m] || m === 'pBow' ? '·' : ' 또는 ');
}

function moveDisplayName(foe: FoeProfile, m: KingMove): string {
  if (m === 'twShot' && foe.twisted?.shot) return foe.twisted.shot.name;
  return foe.person ? personMoveName(foe, m) : KING_MOVES[m].name;
}

function recordHit(b: Battle, w: Who, hit: Omit<FoeResultHit, 'who' | 'slot' | 'name' | 'partName'>) {
  if (!b.activeResult) return;
  const h = memberOf(b, w);
  b.activeResult.hits.push({
    who: w,
    slot: rankOf(b, w) + 1,
    name: h.name,
    partName: hit.part ? h.parts[hit.part].name : undefined,
    ...hit,
  });
}

function finishFoeResult(b: Battle, note?: string) {
  const r = b.activeResult;
  if (!r) return;
  if (note && !r.note) r.note = note;
  b.pack[r.slot].lastResult = r;
  b.lastFoeSlot = r.slot;
  b.activeResult = undefined;
}

function kingTurn(b: Battle) {
  const k = b.king;
  if (k.bleeding?.length) {
    const damage = k.bleeding.reduce((sum, wound) => sum + wound.damage, 0);
    // 출혈로 죽으면 상처를 낸 쪽이 죽인 것이다 (주인공이 낸 상처가 하나라도 있으면 주인공)
    const bledBy: Who | 'bleed' = k.bleeding.some((wound) => wound.by === 'hero') ? 'hero' : k.bleeding.find((wound) => wound.by)?.by ?? 'bleed';
    k.bleeding = k.bleeding.map((wound) => ({ ...wound, turns: wound.turns - 1 })).filter((wound) => wound.turns > 0);
    damageKing(b, 'torso', damage, false, 'hero', false, bledBy);
    if (b.over) return;
  }
  if (k.stunned > 0) {
    k.stunned--;
    emit(b, { t: 'act', who: 'king', name: '휘청임', text: b.foe.texts.stunned, strike: false });
    b.pack[b.focus].lastResult = {
      slot: b.focus,
      foeName: b.foe.name,
      move: 'rest',
      moveName: '휘청임',
      tier: 'support',
      hits: [],
      note: b.foe.texts.stunned,
    };
    b.lastFoeSlot = b.focus;
    planKing(b);
    return;
  }
  const m = canDo(b, k.intent) ? k.intent : canDo(b, 'approach') ? 'approach' : 'rest';
  const mv = KING_MOVES[m];
  const shot = m === 'twShot' ? b.foe.twisted?.shot : undefined;
  b.activeResult = {
    slot: b.focus,
    foeName: b.foe.name,
    move: m,
    moveName: moveDisplayName(b.foe, m),
    tier: shot?.effect ? 'status' : mv.tier,
    uses: moveUsesText(b.foe, m) || undefined,
    hits: [],
  };
  b.clock += mv.mins;
  k.soft = false;
  switch (m) {
    case 'smash':
    case 'bite':
    case 'chop':
    case 'antler':
    case 'twSmash':
    case 'pCleave':
    case 'pStone': {
      const o = { ...OPENING_MOVES[m]!, ...b.foe.texts.openings?.[m] };
      const label = b.foe.person ? personMoveName(b.foe, m) : mv.name;
      emit(b, { t: 'act', who: 'king', name: label, text: actText(b, m, o.act), strike: true });
      if (foeDist(b) > 0 || memberOf(b, frontOf(b)).airborne) {
        k.stuck = true;
        say(b, o.whiff);
        call(b, o.gap, 'good');
        if (b.activeResult) b.activeResult.note = o.whiff;
      } else {
        const fw = frontOf(b);
        kingStrike(b, m, TIERS.heavy.dmg, m === 'pCleave' ? -15 : m === 'pStone' ? -8 : 0, undefined, fw);
        if (!b.over && (m === 'smash' || m === 'antler')) pushAlly(b, fw, 1);
      }
      break;
    }
    case 'pSlash': {
      const label = personMoveName(b.foe, m);
      emit(b, { t: 'act', who: 'king', name: label, text: `${iga(k.name)} 쥔 것을 크게 휘두른다.`, strike: true });
      kingStrike(b, m, TIERS.basic.dmg, 0);
      break;
    }
    case 'pThrust': {
      const label = personMoveName(b.foe, m);
      emit(b, { t: 'act', who: 'king', name: label, text: `${iga(k.name)} 빈틈을 찌르고 한 걸음 빠진다.`, strike: true });
      const part = kingStrikePart(b, m, TIERS.status.dmg, 5);
      const fw = frontOf(b);
      const fp = part ? memberOf(b, fw).parts[part] : null;
      if (fp && !b.over && fp.armor > 0) {
        fp.armor--;
        call(b, whose(b, fw, `${fp.name} 갑옷에 틈 (갑옷 ${fp.armor})`), 'bad');
      }
      if (!b.over) moveFoe(b, b.focus, 1);
      break;
    }
    case 'pLunge': {
      const label = personMoveName(b.foe, m);
      emit(b, { t: 'act', who: 'king', name: label, text: `${iga(k.name)} 거리를 좁히며 파고든다.`, strike: true });
      moveFoe(b, b.focus, -(minHeroRank(b) + foeRank(b)));
      kingStrike(b, m, TIERS.basic.dmg, -5);
      break;
    }
    case 'pSpear': {
      const label = personMoveName(b.foe, m);
      emit(b, { t: 'act', who: 'king', name: label, text: `${iga(k.name)} 창을 곧게 내질러 찌른다.`, strike: true });
      kingStrike(b, m, TIERS.basic.dmg, 0);
      break;
    }
    case 'pBow': {
      const label = personMoveName(b.foe, m);
      emit(b, { t: 'act', who: 'king', name: label, text: `${iga(k.name)} 시위를 놓아 화살을 쏜다.`, strike: true });
      const w = pickMember(b, [1, 1, 2, 2]); // 쏘는 적은 뒤 칸을 즐겨 노린다
      kingStrike(b, m, TIERS.basic.dmg, 0, undefined, w);
      break;
    }
    case 'pBracelet': {
      const label = personMoveName(b.foe, m);
      k.bracelets = Math.max(0, (k.bracelets ?? 1) - 1);
      emit(b, { t: 'act', who: 'king', name: label, text: `${iga(k.name)} 팔찌를 울려 공기포를 쏜다.`, strike: true });
      const w = pickMember(b, [1, 1, 2, 2]); // 쏘는 적은 뒤 칸을 즐겨 노린다
      if (kingStrike(b, m, TIERS.status.dmg, 0, undefined, w) && !b.over) {
        pushAlly(b, w, 1);
      }
      break;
    }
    case 'pWand': {
      const label = personMoveName(b.foe, m);
      k.charges = Math.max(0, k.charges - 1);
      emit(b, { t: 'act', who: 'king', name: label, text: `${iga(k.name)} 지팡이 끝으로 힘을 쏜다.`, strike: true });
      const w = pickMember(b, [1, 1, 2, 2]); // 쏘는 적은 뒤 칸을 즐겨 노린다
      kingStrike(b, m, TIERS.heavy.dmg, 8, undefined, w);
      break;
    }
    case 'pFrost': {
      const label = personMoveName(b.foe, m);
      k.nails = Math.max(0, (k.nails ?? 1) - 1);
      emit(b, { t: 'act', who: 'king', name: label, text: `${iga(k.name)} 얼음 손톱을 튕겨 날린다.`, strike: true });
      const w = pickMember(b, [1, 1, 2, 2]); // 쏘는 적은 뒤 칸을 즐겨 노린다
      kingStrike(b, m, TIERS.basic.dmg, 5, undefined, w);
      break;
    }
    case 'pBite':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: `${iga(k.name)} 덤벼들어 거칠게 물어뜯는다.`, strike: true });
      kingStrike(b, m, BITE.dmg, -5);
      break;
    case 'sever': {
      const part = k.severPart ?? 'rarm';
      const target = k.severTarget && upOf(b, k.severTarget) ? k.severTarget : frontOf(b);
      emit(b, { t: 'act', who: 'king', name: mv.name, text: actText(b, 'sever', '칼날을 가로로 눕혀 팔다리를 베어 온다.'), strike: true });
      // 노린 사람이 1번 칸이 아니거나 맞붙어 있지 않으면 닿지 않아 빗나간다 (뒤로 옮기기로 회피)
      if (foeDist(b) > 0 || rankOf(b, target) > 0 || memberOf(b, target).airborne) {
        emit(b, { t: 'miss', who: target, text: '닿지 않았다' });
        say(b, '칼날이 허공을 가른다. 노리던 사람은 그 자리에 없다.');
        if (b.activeResult) b.activeResult.note = '칼날이 허공을 가른다. 노리던 사람은 그 자리에 없다.';
      } else {
        kingSever(b, target, part);
      }
      break;
    }
    case 'thrash': {
      emit(b, { t: 'act', who: 'king', name: mv.name, text: actText(b, 'thrash', '두 팔을 휘둘러 닿는 대로 후려친다.'), strike: true });
      if (foeDist(b) >= 2) {
        say(b, '거친 팔이 빈자리만 훑고 지나간다.');
        if (b.activeResult) b.activeResult.note = '거친 팔이 빈자리만 훑고 지나간다.';
      } else {
        kingStrike(b, m, TIERS.heavy.dmg, 5, undefined, frontOf(b));
        for (let i = 0; i < 2 && !b.over; i++) {
          const w = pickMember(b, [1, 1, 1, 1]);
          kingStrike(b, m, TIERS.basic.dmg, 0, undefined, w);
        }
      }
      break;
    }
    case 'flurry': {
      emit(b, { t: 'act', who: 'king', name: mv.name, text: actText(b, 'flurry', '도적이 틈으로 파고들며 연달아 칼을 긋는다.'), strike: true });
      if (foeDist(b) >= 2) {
        say(b, '칼날이 빈자리만 긋는다.');
        if (b.activeResult) b.activeResult.note = '칼날이 빈자리만 긋는다.';
      } else {
        kingStrike(b, m, TIERS.heavy.dmg, 5, undefined, frontOf(b));
        for (let i = 0; i < 2 && !b.over; i++) {
          const w = pickMember(b, [1, 1, 1, 1]);
          kingStrike(b, m, TIERS.basic.dmg, 0, undefined, w);
        }
      }
      break;
    }
    case 'twSwipe':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: '뒤틀린 자가 팔을 옆으로 휘두른다.', strike: true });
      if (foeDist(b) === 0) kingStrike(b, m, TIERS.basic.dmg, 0);
      else {
        say(b, '팔이 허공을 가른다.');
        if (b.activeResult) b.activeResult.note = '팔이 허공을 가른다.';
      }
      break;
    case 'twShot': {
      const shot = b.foe.twisted?.shot;
      if (!shot) break;
      const projectile = shot.name.replace(/ (쏘기|뿜기)$/, '');
      emit(b, { t: 'act', who: 'king', name: shot.name, text: `${k.name}의 갑옷이 잠깐 번쩍이며 ${iga(projectile)} 바로 날아든다.`, strike: true });
      const w = pickMember(b, [1, 1, 2, 2]); // 쏘는 적은 뒤 칸을 즐겨 노린다
      if (kingStrike(b, m, TIERS[shot.effect ? 'status' : 'basic'].dmg, 0, undefined, w) && !b.over) {
        const target = memberOf(b, w);
        if (shot.effect === 'cold') {
          target.bound = Math.max(target.bound, 2);
          call(b, whose(b, w, '서리가 발에 엉겼다 — 이동 불가'), 'bad');
        } else if (shot.effect === 'poison') {
          target.poison = Math.max(target.poison, 3);
          call(b, whose(b, w, '독이 퍼진다 (3차례)'), 'bad');
        } else if (shot.effect === 'push') pushAlly(b, w, 1);
      }
      break;
    }
    case 'bolt': {
      k.charges--;
      emit(b, { t: 'act', who: 'king', name: mv.name, text: `${iga(k.name)} 지팡이를 겨눈다. 번개가 뻗어 온다.`, strike: true });
      // 번개는 뒤 칸을 즐겨 노린다. 멀리 떨어져 있으면 맞히기 어렵다 (지팡이는 유물이라 쏘는 사람은 빛나지 않는다)
      const w = pickMember(b, [1, 1, 2, 2]);
      kingStrike(b, m, TIERS.basic.dmg, gapOf(b, w, b.focus) >= 2 ? -20 : 5, undefined, w);
      if (!b.over) call(b, k.charges > 0 ? `지팡이에 번개 ${k.charges}번 남음` : '지팡이의 번개가 다했다 — 이제 단검뿐', k.charges > 0 ? 'bad' : 'good');
      break;
    }
    case 'stab':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: `${iga(k.name)} 단검으로 파고든다.`, strike: true });
      kingStrike(b, m, TIERS.basic.dmg, 0);
      break;
    case 'fangs': {
      emit(b, { t: 'act', who: 'king', name: mv.name, text: '독사가 튀어 올라 문다.', strike: true });
      const fw = frontOf(b);
      if (kingStrike(b, m, TIERS.status.dmg, 5) && !b.over) {
        memberOf(b, fw).poison = 3;
        call(b, whose(b, fw, '독이 들었다 — 3차례 몸통이 상한다 (천으로 짜낸다)'), 'bad');
      }
      break;
    }
    case 'coil': {
      emit(b, { t: 'act', who: 'king', name: mv.name, text: actText(b, m, '독사가 발목을 휘감는다.'), strike: true });
      const cw = frontOf(b);
      if (kingStrike(b, m, TIERS.status.dmg, 0) && !b.over) {
        memberOf(b, cw).bound = 1;
        call(b, whose(b, cw, '다리가 감겼다 (1차례)'), 'bad');
      }
      break;
    }
    case 'slither':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: '독사가 똬리를 틀고 혀를 날름거린다. 다가오지 않는다.', strike: false });
      break;
    case 'kick':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: actText(b, m, '큰사슴이 앞다리로 내리찬다.'), strike: true });
      kingStrike(b, m, TIERS.basic.dmg, 0);
      break;
    case 'dogBite':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: actText(b, m, '들개가 달려들어 물어뜯는다.'), strike: true });
      kingStrike(b, m, TIERS.basic.dmg, 0);
      break;
    case 'dogLunge': {
      // 뒤 칸에서도 앞사람 틈으로 뛰어든다 (대열은 그대로). 동료가 있으면 3번 칸까지 노린다
      emit(b, { t: 'act', who: 'king', name: mv.name, text: actText(b, m, '들개가 빈틈으로 뛰어들어 문다.'), strike: true });
      const w = pickMember(b, [2, 1, 1]);
      kingStrike(b, m, TIERS.status.dmg, -5, undefined, w);
      break;
    }
    case 'runoff':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: b.foe.texts.runOff ?? '', strike: false });
      finishFoeResult(b, b.foe.texts.runOff ?? '');
      finish(b, 'calm', b.foe.texts.runOff ?? '');
      return;
    case 'claw':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: actText(b, m, '곰이 앞발로 후려친다.'), strike: true });
      {
        // 큰 앞발을 옆으로 크게 후려쳐 1번 칸과 2번 칸을 함께 친다 (혼자일 때는 1번 칸만)
        const back = upLine(b)[1];
        kingStrike(b, m, TIERS.basic.dmg, 0, undefined, frontOf(b));
        if (!b.over && back && upLine(b).length >= 2 && upOf(b, back)) kingStrike(b, m, TIERS.basic.dmg, 0, undefined, back);
      }
      break;
    case 'charge': {
      emit(b, { t: 'act', who: 'king', name: mv.name, text: `${iga(k.name)} 땅을 박차고 들이받는다.`, strike: true });
      moveFoe(b, b.focus, -(minHeroRank(b) + foeRank(b)));
      const kw = frontOf(b);
      if (kingStrike(b, m, TIERS.status.dmg, 0, 10, kw) && !b.over && !ironLegHolds(b, kw)) {
        memberOf(b, kw).knocked = true;
        call(b, whose(b, kw, '나동그라졌다 — 다음 라운드에 늦게 일어선다'), 'bad');
        if (upOf(b, kw) && moveAlly(b, kw, 1)) {
          call(b, whose(b, kw, '뒤로 밀려나 2번 칸으로 물러났다'), 'bad');
        }
      }
      break;
    }
    case 'roar':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: '곰이 뒷발로 일어서며 포효한다. 숲이 떨린다.', strike: false });
      eachMember(b, (w) => addStress(b, memberOf(b, w).airborne ? 6 : 12, w));
      break;
    case 'cut':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: '도적의 칼이 비스듬히 들어온다.', strike: true });
      kingStrike(b, m, TIERS.basic.dmg, 0);
      break;
    case 'sling': {
      emit(b, { t: 'act', who: 'king', name: mv.name, text: '도적이 돌팔매를 놓는다. 돌이 날아든다.', strike: true });
      // 돌은 대열 너머로도 날아간다. 뒤 칸을 즐겨 노린다
      const w = pickMember(b, [1, 1, 2, 2]);
      kingStrike(b, m, TIERS.basic.dmg, -5, undefined, w);
      break;
    }
    case 'feint': {
      emit(b, { t: 'act', who: 'king', name: mv.name, text: '도적이 발을 걸어 넘어뜨리려 한다.', strike: true });
      const tw = frontOf(b);
      if (kingStrike(b, m, TIERS.status.dmg, 5) && !b.over && !ironLegHolds(b)) {
        memberOf(b, tw).knocked = true;
        call(b, whose(b, tw, '발이 걸렸다 — 다음 라운드에 늦게 일어선다'), 'bad');
      }
      break;
    }
    case 'backoff':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: b.foe.texts.backoff ?? '도적이 한 걸음 물러서며 돌팔매를 꺼낸다.', strike: false });
      moveFoe(b, b.focus, 1);
      break;
    case 'sweep':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: actText(b, m, '돌 팔이 옆에서 크게 휩쓸어 온다.'), strike: true });
      {
        // 휩쓸기는 돌 팔을 옆으로 크게 돌려 1번 칸, 이어 2번 칸까지 친다. 맞은 1번 칸은 뒤 칸으로 밀린다
        const fw = frontOf(b);
        const back = upLine(b)[1];
        const heroHit = kingStrike(b, m, TIERS.basic.dmg, 0, undefined, fw);
        if (!b.over && back && upLine(b).length >= 2 && upOf(b, back)) kingStrike(b, m, TIERS.basic.dmg, 0, undefined, back);
        if (heroHit && !b.over) pushAlly(b, fw, 1);
      }
      break;
    case 'quake':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: '숲의 왕이 땅을 내려친다. 이끼빛이 잠깐 번쩍인다.', strike: true });
      // 땅울림은 판 전체를 흔든다: 1번 칸, 이어 2번 칸
      {
        const [qf, ...rest] = upLine(b);
        kingStrike(b, m, TIERS.status.dmg, 10, 0, qf);
        if (!b.over && !memberOf(b, qf).airborne) {
          addStress(b, 10, qf);
          if (!ironLegHolds(b, qf)) memberOf(b, qf).knocked = true;
        }
        // 이어 뒤 칸들 (2~4번)
        for (const qb of rest) {
          if (b.over || upLine(b).length < 2 || !upOf(b, qb)) continue;
          kingStrike(b, m, TIERS.status.dmg, 10, 0, qb);
          if (upOf(b, qb) && !b.over) {
            addStress(b, 10, qb);
            memberOf(b, qb).knocked = true;
          }
        }
      }
      if (!b.over) {
        k.soft = true;
        call(b, '몸을 바꾼 자리가 아직 무르다 — 갑옷 무시!', 'good');
      }
      break;
    case 'roots': {
      emit(b, { t: 'act', who: 'king', name: mv.name, text: '돌 틈에서 뿌리가 뻗어 나와 발목을 감는다.', strike: true });
      // 뿌리는 땅 밑으로 뻗어 뒤 칸(2~4번)을 우선 끌어낸다. 혼자일 때는 1번 칸 주인공
      const w = pickMember(b, [0, 1, 2, 2]);
      if (kingStrike(b, m, TIERS.status.dmg, 5, undefined, w) && !b.over) {
        memberOf(b, w).bound = 2;
        call(b, whose(b, w, '다리가 묶였다 (2차례)'), 'bad');
        // 뒤 칸이 감기면 1번 칸으로 끌려 나온다 (혼자 뒤 칸에 있어도 1번 칸으로 끌려 나온다)
        if (upOf(b, w) && rankOf(b, w) > 0 && !ironLegHolds(b, w)) {
          pullAllyToFront(b, w);
          call(b, whose(b, w, '1번 칸으로 끌려 나왔다'), 'bad');
        }
      }
      break;
    }
    case 'moss': {
      emit(b, { t: 'act', who: 'king', name: mv.name, text: '나무 관에서 이끼가 흘러내려 갈라진 돌을 덮는다.', strike: false });
      let best: PartKey | null = null;
      for (const key of PART_KEYS) {
        const p = k.parts[key];
        if (p.hp <= 0 || p.hp >= p.max) continue;
        if (!best || p.hp / p.max < k.parts[best].hp / k.parts[best].max) best = key;
      }
      if (best) {
        const p = k.parts[best];
        const heal = Math.min(p.max - p.hp, 6);
        p.hp += heal;
        say(b, `${iga(p.name)} ${heal}만큼 아문다.`);
        emit(b, { t: 'hit', who: 'king', part: best, dmg: -heal, crit: false, hp: p.hp, max: p.max });
      }
      break;
    }
    case 'approach':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: b.foe.texts.approach, strike: false });
      moveFoe(b, b.focus, -1);
      if (b.activeResult) b.activeResult.note = b.foe.texts.approach;
      break;
    case 'rest':
      emit(b, { t: 'act', who: 'king', name: mv.name, text: b.foe.texts.rest, strike: false });
      k.tired = Math.max(0, k.tired - 1);
      if (b.activeResult) b.activeResult.note = b.foe.texts.rest;
      break;
  }
  const fallbackNote = m === 'roar' ? '긴장이 올랐다' : m === 'moss' ? '상처에 이끼를 덮었다' : m === 'backoff' ? (b.foe.texts.backoff ?? '한 걸음 물러섰다') : m === 'slither' ? '똬리를 틀었다' : undefined;
  finishFoeResult(b, fallbackNote);
  if (b.over) return;
  k.last = m;
  if (k.enraged > 0 && m !== 'rest') k.enraged--;
  if (m !== 'rest' && b.foe.hungry) {
    k.hunger += mv.hunger;
    if (k.hunger >= 100) {
      k.hunger = 30;
      k.tired = 1;
      call(b, '지침 — 먹이 투척 가능', 'info');
      eachMember(b, (w) => addStress(b, -10, w));
    }
  }
  planKing(b);
}

/** 적의 공격 한 번 (w: 맞는 쪽). 맞혔으면 true */
function kingStrike(b: Battle, m: KingMove, [lo, hi]: [number, number], accBonus: number, stress?: number, w: Who = frontOf(b)): boolean {
  return !!kingStrikePart(b, m, [lo, hi], accBonus, stress, w);
}

function kingStrikePart(b: Battle, m: KingMove, [lo, hi]: [number, number], accBonus: number, stress?: number, w: Who = frontOf(b)): PartKey | null {
  const h = memberOf(b, w);
  const k = b.king;
  if (b.wallBlocks && b.wallBlocks > 0) {
    // 방벽 유리판: 난수를 부르지 않고 막는다
    b.wallBlocks--;
    emit(b, { t: 'miss', who: w, text: '유리벽' });
    say(b, '공격이 투명한 벽에 부딪혀 튕겨 나간다.');
    recordHit(b, w, { outcome: 'blocked' });
    return null;
  }
  if (h.airborne) {
    // 분사로 떠 있으면 닿지 않는다 (난수를 부르지 않는다)
    emit(b, { t: 'miss', who: w, text: '닿지 않았다' });
    say(b, `공격이 떠 있는 ${h.name}의 발밑을 지나간다.`);
    recordHit(b, w, { outcome: 'miss' });
    return null;
  }
  let dodge = profileOf(b, w).dodge + (h.resolve === 'shaken' ? -10 : 0);
  if (legsBroken(b, w)) dodge = Math.max(0, dodge - 15);
  if (w === 'hero' && b.gear?.relics.skyCloak) dodge += 25;
  if (h.bound > 0) dodge = 0;
  // 3단계(2026-12-18): 머리가 부서진 적은 어지러워 명중이 떨어진다(-15)
  const dizzy = broken(k.parts.head) ? 15 : 0;
  if (!pct(b, Math.max(5, Math.min(95, b.foe.stats.acc + accBonus - dodge - dizzy)))) {
    emit(b, { t: 'miss', who: w, text: '피했다' });
    say(b, `${iga(h.name)} 몸을 비틀어 피한다.`);
    recordHit(b, w, { outcome: 'miss' });
    return null;
  }
  const part = heroPartFor(b, m, w);
  let dmg = rint(b, lo, hi) + (b.foe.stats.dmg ?? 0) + (k.enraged > 0 ? 3 : 0);
  // 3단계: 적 팔이 부서지면 힘이 약해진다 (한 팔 ×0.8, 두 팔 ×0.65)
  const foeBrokenArms = (broken(k.parts.larm) ? 1 : 0) + (broken(k.parts.rarm) ? 1 : 0);
  if (foeBrokenArms > 0) dmg = Math.max(1, Math.round(dmg * (foeBrokenArms >= 2 ? 0.65 : 0.8)));
  const crit = pct(b, b.foe.stats.crit);
  if (crit) dmg = Math.round(dmg * 1.5);
  const hardenGuard = w === 'hero' && b.harden && b.harden.blocks > 0 ? b.harden : undefined;
  const guarded = h.guard || !!hardenGuard;
  if (guarded) {
    dmg = Math.max(1, Math.floor(dmg / 2));
    h.guard = false;
    if (hardenGuard) hardenGuard.blocks--;
  }
  damageHero(b, w, part, dmg, crit, guarded ? { guarded: true } : undefined);
  if (!b.over && upOf(b, w)) {
    addStress(b, stress ?? (crit ? 15 : dmg >= 7 ? 10 : 5), w);
    if (crit) call(b, whose(b, w, '치명타를 맞았다'), 'bad');
  }
  return part;
}

/** 팔다리 자르기(sever) 타격: 막기 중이면 깊은 상처(최소 1 남김), 아니면 노린 부위를 0으로 만든다 */
function kingSever(b: Battle, w: Who, part: 'larm' | 'rarm' | 'legs') {
  const h = memberOf(b, w);
  const k = b.king;
  if (b.wallBlocks && b.wallBlocks > 0) {
    b.wallBlocks--;
    emit(b, { t: 'miss', who: w, text: '유리벽' });
    say(b, '공격이 투명한 벽에 부딪혀 튕겨 나간다.');
    recordHit(b, w, { part, outcome: 'blocked' });
    return;
  }
  let dodge = profileOf(b, w).dodge + (h.resolve === 'shaken' ? -10 : 0);
  if (legsBroken(b, w)) dodge = Math.max(0, dodge - 15);
  if (w === 'hero' && b.gear?.relics.skyCloak) dodge += 25;
  if (h.bound > 0) dodge = 0;
  const dizzy = broken(k.parts.head) ? 15 : 0;
  if (!pct(b, Math.max(5, Math.min(95, b.foe.stats.acc - 5 - dodge - dizzy)))) {
    emit(b, { t: 'miss', who: w, text: '피했다' });
    say(b, `${iga(h.name)} 몸을 비틀어 피한다.`);
    recordHit(b, w, { part, outcome: 'miss' });
    return;
  }
  let dmg = rint(b, TIERS.heavy.dmg[0], TIERS.heavy.dmg[1]) + (b.foe.stats.dmg ?? 0) + (k.enraged > 0 ? 3 : 0);
  const foeBrokenArms = (broken(k.parts.larm) ? 1 : 0) + (broken(k.parts.rarm) ? 1 : 0);
  if (foeBrokenArms > 0) dmg = Math.max(1, Math.round(dmg * (foeBrokenArms >= 2 ? 0.65 : 0.8)));
  const crit = pct(b, b.foe.stats.crit);
  if (crit) dmg = Math.round(dmg * 1.5);
  const hardenGuard = w === 'hero' && b.harden && b.harden.blocks > 0 ? b.harden : undefined;
  const guarded = h.guard || !!hardenGuard;
  if (guarded) {
    dmg = Math.max(1, Math.floor(dmg / 2));
    h.guard = false;
    if (hardenGuard) hardenGuard.blocks--;
  }
  damageHero(b, w, part, dmg, crit, guarded ? { minHp: 1, guarded: true } : { sever: true });
  if (!b.over && upOf(b, w)) {
    if (guarded) call(b, whose(b, w, '칼날을 막아냈다 — 깊은 상처만 남았다'), 'good');
    addStress(b, guarded ? 8 : 15, w);
    if (crit) call(b, whose(b, w, '치명타를 맞았다'), 'bad');
  }
}

/** 부서진 팔이 무기를 쥔 손이고 남은 성한 팔로 그 무기를 쥘 수 없을 때만 무기를 놓친다 (0-1) */
function shouldDisarmHero(b: Battle, w: Who, part: PartKey): boolean {
  if (part !== 'larm' && part !== 'rarm') return false;
  const h = memberOf(b, w);
  const f = profileOf(b, w);
  if (w === 'hero') {
    if (b.arm && part === 'rarm') return false;
    if (f === FIGHTER_PROFILES.hero && !b.gear) return false;
    if (b.gear?.fixedArms.includes(part)) return false;
    const hands = b.gear?.weapon?.hands ?? 1;
    const left = b.gear ? freeArms(b) : ARM_KEYS.filter((k) => !broken(h.parts[k]) && !(b.arm && k === 'rarm')).length;
    return left < hands;
  }
  if (mateOf(b, w)?.stone.includes(part)) return false;
  return mateArms(b, w) < 1;
}

function damageHero(b: Battle, w: Who, part: PartKey, dmg: number, crit: boolean, opts?: { minHp?: number; sever?: boolean; guarded?: boolean }) {
  if (w === 'hero' && b.creatorAttack) {
    emit(b, { t: 'miss', who: w, text: '통하지 않는다' });
    recordHit(b, w, { part, outcome: 'blocked' });
    return;
  }
  const h = memberOf(b, w);
  const f = profileOf(b, w);
  const fixedArm = (part === 'larm' || part === 'rarm') && !broken(h.parts[part])
    && (w === 'hero' ? !!b.gear?.fixedArms.includes(part) : !!mateOf(b, w)?.stone.includes(part));
  // 방패 팔: 방패 자리를 맞으면 통째로 받고(내구도 -5), 다른 데를 맞으면 피해 -3(최소 1, 내구도 -2)
  const shield = w === 'hero' && b.gear && !h.atDoor ? b.gear.limbs.find((limb) => limb.kind === 'shieldArm' && !isLeg(limb) && workingLimb(limb)) : undefined;
  if (shield) {
    const slotHit = shield.slot === part;
    shield.dur = Math.max(0, shield.dur - (slotHit ? LIMB_SHIELD.slotWear : LIMB_SHIELD.wear));
    if (slotHit) {
      call(b, '방패 팔로 막아냈다', 'good');
      if (shield.dur <= 0) call(b, '의수가 닳아 멈췄다', 'bad');
      recordHit(b, w, { part, outcome: 'blocked' });
      return;
    }
    dmg = Math.max(1, dmg - LIMB_SHIELD.cut);
    if (shield.dur <= 0) call(b, '의수가 닳아 멈췄다', 'bad');
  }
  if (w === 'hero' && b.gear && !h.atDoor) {
    const limbs = b.gear.limbs.filter((limb) => !limb.broken && (part === 'legs' ? isLeg(limb) : limb.slot === part));
    if (limbs.length) {
      const candidates = limbs.length + (h.parts[part].hp > 0 ? 1 : 0);
      const limb = limbs[candidates === 1 ? 0 : rint(b, 0, candidates - 1)];
      if (limb) {
        limb.broken = true;
        call(b, `${iga(limb.name)} 맞아 부서졌다`, 'bad');
        recordHit(b, w, { part, outcome: 'broken' });
        return;
      }
    }
    if (fixedArm) {
      call(b, `굳은 ${iga(h.parts[part].name)} 막아냈다`, 'good');
      recordHit(b, w, { part, outcome: 'blocked' });
      return;
    }
  }
  // 묶인 오른팔(클라라)은 자르기(sever)로 잘리지 않는다
  if (opts?.sever && w === 'hero' && part === 'rarm' && b.gear?.friendArm && !h.atDoor) {
    call(b, '묶인 오른팔의 쇠사슬이 칼날을 막아냈다', 'good');
    recordHit(b, w, { part, outcome: 'blocked' });
    return;
  }
  // 동료의 돌손도 맞아도 다치지 않는다 (세계의 굳은 부위와 같다)
  if (w !== 'hero' && fixedArm && !h.atDoor) {
    call(b, whose(b, w, `굳은 ${iga(h.parts[part].name)} 막아냈다`), 'good');
    recordHit(b, w, { part, outcome: 'blocked' });
    return;
  }
  // 이미 못 쓰게 된 팔다리를 또 맞으면 몸통이 받는다
  const alreadyBroken = part !== 'head' && part !== 'torso' && broken(h.parts[part]);
  if (alreadyBroken) part = 'torso';
  const p = h.parts[part];
  dmg = Math.max(1, dmg - p.armor);
  const vital = part === 'head' || part === 'torso';
  const before = p.hp;
  const severing = !!opts?.sever && !vital && !alreadyBroken && !fixedArm && !h.atDoor;
  // 문턱에서는 버티기를 판정하되, 굳은 팔 자체는 손상되지 않는다.
  if (fixedArm) {
    call(b, `굳은 ${iga(p.name)} 막아냈다`, 'good');
    recordHit(b, w, { part, outcome: 'blocked' });
  } else if (severing) {
    p.hp = 0;
    if (part === 'legs') h.severedLegs = true;
    emit(b, { t: 'hit', who: w, part, dmg: before, crit, hp: 0, max: p.max });
    recordHit(b, w, { part, outcome: 'severed', dmg: before });
  } else if (opts?.minHp && !vital) {
    p.hp = Math.max(opts.minHp, p.hp - dmg);
    emit(b, { t: 'hit', who: w, part, dmg, crit, hp: p.hp, max: p.max });
    recordHit(b, w, { part, outcome: opts.guarded ? 'guard' : 'hit', dmg });
  } else {
    p.hp = Math.max(0, p.hp - dmg);
    emit(b, { t: 'hit', who: w, part, dmg, crit, hp: p.hp, max: p.max });
    const outcome = p.hp <= 0 && before > 0 ? 'broken' : opts?.guarded ? 'guard' : 'hit';
    recordHit(b, w, { part, outcome, dmg });
  }
  if (w === 'hero' && b.harden?.charging === part) {
    stopHarden(b);
    b.harden.blocks = 0;
    const text = '빛나던 팔을 맞았다 — 팔 굳히기가 끊겼다.';
    say(b, text);
    call(b, text, 'bad');
  }
  if (h.frostTarget !== null) {
    h.frostTarget = null;
    emit(b, { t: 'frost', who: w, charging: false, nails: h.nails });
    call(b, whose(b, w, '손끝의 빛이 꺼졌다 — 손톱 바꾸기가 끊겼다'), 'bad');
  }
  if (h.atDoor) {
    const resist = Math.max(20, 70 - 15 * h.doorHits - (h.resolve === 'shaken' ? 10 : 0));
    if (!pct(b, resist)) {
      if (w === 'hero') finish(b, 'lose', `${iga(h.name)} 무릎을 꿇는다. 시야가 ${b.foe.texts.loseSight} 번진다.`);
      else mateFalls(b, w);
      return;
    }
    h.doorHits++;
    call(b, whose(b, w, `버텼다 (다음 버티기 ${Math.max(20, 70 - 15 * h.doorHits)}%)`), 'info');
    return;
  }
  // 3단계(2026-12-18): 몸통이 절반 이하로 처음 꺾이면 출혈(3차례)이 생긴다
  if (part === 'torso' && before > p.max / 2 && p.hp <= p.max / 2 && p.hp > 0 && !fixedArm) {
    h.bleed = Math.max(h.bleed ?? 0, 3);
    call(b, whose(b, w, '몸통에서 피가 흐른다 (3차례)'), 'bad');
  }
  if (p.hp > 0 || before <= 0) return;
  if (vital) {
    h.atDoor = true;
    if (part === 'head') h.knocked = true;
    if (part === 'torso') h.bleed = Math.max(h.bleed ?? 0, 3);
    call(b, whose(b, w, part === 'head' ? '죽음의 문턱 — 휘청임·명중 하락' : '죽음의 문턱'), 'bad');
    addStress(b, 20, w);
    return;
  }
  if (severing) {
    if (part === 'legs' && legsBroken(b, w)) h.knocked = true;
    if (shouldDisarmHero(b, w, part)) h.disarmed = true;
    call(b, whose(b, w, `${iga(p.name)} 잘려 나갔다`), 'bad');
    return;
  }
  if (part === 'legs' && legsBroken(b, w)) h.knocked = true;
  const disarmedNow = shouldDisarmHero(b, w, part);
  if (disarmedNow) h.disarmed = true;
  const LOST: Partial<Record<PartKey, string>> = {
    larm: disarmedNow ? '왼팔을 못 쓴다 — 무기를 놓쳤다' : '왼팔을 못 쓴다 — 힘 약해짐',
    rarm: f === FIGHTER_PROFILES.hero ? '오른팔을 못 쓴다 — 왼손으로 칼을 쥔다' : b.arm && w === 'hero' ? '오른팔이 부서졌다 — 분사를 못 한다' : disarmedNow ? '오른팔을 못 쓴다 — 무기를 놓쳤다' : '오른팔을 못 쓴다 — 힘 약해짐',
    legs: w !== 'hero' ? '다리가 꺾여 넘어졌다 — 이동 불가·회피 하락' : '다리가 꺾여 넘어졌다 — 이동·도망 불가·회피 하락',
  };
  call(b, whose(b, w, LOST[part] ?? ''), 'bad');
}

/** 동료가 문턱에서 버티지 못했다: 싸움에서 빠지고, 지켜본 주인공이 흔들린다. 싸움은 이어진다 */
function mateFalls(b: Battle, w: Who) {
  const a = mateOf(b, w)!.state;
  a.down = true;
  a.frostTarget = null;
  removeAllySlot(b, w);
  b.order = b.order.filter((s) => s !== w);
  emit(b, { t: 'down', who: w });
  emit(b, { t: 'pos' });
  say(b, `${iga(a.name)} 무릎을 꿇고 앞으로 쓰러진다. 더는 일어서지 못한다.`);
  call(b, `${iga(a.name)} 쓰러졌다`, 'bad');
  addStress(b, 15);
}

// ───────── 순서 ─────────

function rollRound(b: Battle) {
  b.round++;
  const heroInit = b.fighter.speed + rint(b, 1, 8) - (legsBroken(b, 'hero') ? 3 : 0) + (b.gear?.relics.skyCloak ? 2 : 0);
  const slots: [Turn, number][] = [['hero', heroInit + 0.5]];
  // 적마다 속도 + d8. 숲의 왕은 한 라운드에 한 번, 성난 뒤(몸통 절반 아래)에는 두 번 움직인다
  const foeSlot = (i: number) => {
    const { king: k, foe } = b.pack[i];
    if (b.pack[i].out) return;
    const init = foe.stats.speed + rint(b, 1, 8) - (broken(k.parts.legs) ? 3 : 0) - i * 0.01;
    slots.push([turnOf(i), init]);
    // 날랜 적의 두 번째 차례는 혼자일 때만 (무리에서는 저마다 한 번씩. 성난 적은 무리에서도 두 번)
    if (k.phase2 || (foe.quick && b.pack.length === 1)) slots.push([turnOf(i), init - 6]);
    // 둘러싸인 적: 우리 편이 서 있는 적보다 많으면 한 번 더 (난수는 더 부르지 않는다)
    else if (b.tempo && upLine(b).length > b.pack.filter((p) => !p.out).length) slots.push([turnOf(i), init - 7]);
  };
  foeSlot(0);
  // 동료의 순서는 주인공·숲의 왕 다음에 굴린다 (동료가 없으면 난수 순서가 예전 그대로)
  if (allyUp(b)) {
    const a = b.ally!;
    slots.push(['ally', b.allyFighter!.speed + rint(b, 1, 8) - (broken(a.parts.legs) ? 3 : 0) + 0.25]);
  }
  // 3·4번 칸 동료 (없으면 난수 순서가 예전 그대로)
  b.more.forEach((m, i) => {
    if (m.state.down) return;
    slots.push([i ? 'ally3' : 'ally2', m.fighter.speed + rint(b, 1, 8) - (broken(m.state.parts.legs) ? 3 : 0) + 0.24 - i * 0.01]);
  });
  // 무리의 뒤 칸 적은 그다음에 굴린다 (적이 하나면 난수 순서가 예전 그대로)
  for (let i = 1; i < b.pack.length; i++) foeSlot(i);
  slots.sort((a, c) => c[1] - a[1]);
  b.order = slots.map(([s]) => s);
  for (const w of presentOf(b)) {
    if (!upOf(b, w)) continue;
    const m = memberOf(b, w);
    if (!m.knocked) continue;
    m.knocked = false;
    b.order = [...b.order.filter((s) => s !== w), w];
    say(b, `${iga(m.name)} 넘어져 늦게 일어선다.`);
  }
  emit(b, { t: 'round', n: b.round });
}

/** 플레이어가 고를 차례(주인공 또는 동료)가 올 때까지(또는 끝날 때까지) 진행한다 */
function advance(b: Battle) {
  for (let guard = 0; guard < 50 && !b.over; guard++) {
    if (!b.order.length) {
      if (b.surviveRounds && b.round >= b.surviveRounds) {
        b.survived = true;
        finish(b, 'calm', b.surviveText ?? '끝까지 버텨 냈다.');
        return;
      }
      if (b.unbeatable && b.round >= b.unbeatable.rounds) {
        finish(b, 'lose', b.unbeatable.text);
        return;
      }
      rollRound(b);
    }
    const who = b.order[0];
    if (isWho(who) && !upOf(b, who)) {
      b.order.shift();
      continue;
    }
    const slot = slotOf(who);
    if (slot >= 0) {
      b.order.shift();
      if (b.pack[slot].out) continue;
      focus(b, slot);
      emit(b, { t: 'turn', who: 'king' });
      foeTurn(b);
      continue;
    }
    // 주인공·동료 차례 시작
    const w = who as Who;
    emit(b, { t: 'turn', who: w });
    // 팔 의수 장전·포신 식히기 (쏜 바로 다음 차례가 지나야 다시 쏜다)
    if (w === 'hero' && b.gear) for (const kind of SHOT_LIMBS) if (b.gear.cool[kind]) b.gear.cool[kind]!--;
    const h = memberOf(b, w);
    if (h.bound > 0) h.bound--;
    if (h.airborne) {
      h.airborne = false;
      emit(b, { t: 'air', who: w, on: false });
      say(b, `${iga(h.name)} 땅에 내려선다.`);
    }
    if (w === 'hero' && b.arm && b.arm.hunger >= ARM.bite) {
      call(b, '굶주린 오른팔이 몸통을 갉아먹는다', 'bad');
      damageHero(b, 'hero', 'torso', 1, false);
      if (b.over) return;
    }
    if (h.poison > 0) {
      h.poison--;
      call(b, whose(b, w, `독이 돈다 (남은 ${h.poison}차례)`), 'bad');
      damageHero(b, w, 'torso', 1, false);
      if (b.over) return;
      if (w !== 'hero' && !upOf(b, w)) continue;
    }
    if (h.bleed && h.bleed > 0) {
      h.bleed--;
      call(b, whose(b, w, `상처에서 피가 흐른다 (남은 ${h.bleed}차례)`), 'bad');
      damageHero(b, w, 'torso', 1, false);
      if (b.over) return;
      if (w !== 'hero' && !upOf(b, w)) continue;
    }
    focusTarget(b);
    if (h.frostTarget !== null) {
      const part = h.frostTarget;
      h.frostTarget = null;
      if (h.frostSlot !== undefined && !b.pack[h.frostSlot]?.out) focus(b, h.frostSlot);
      h.nails--;
      b.order.shift();
      b.clock += HERO_SKILLS.frost.mins;
      emit(b, { t: 'frost', who: w, charging: false, nails: h.nails });
      emit(b, { t: 'act', who: w, name: HERO_SKILLS.frost.name, text: `${iga(h.name)} 얼음 손톱을 튕긴다.`, strike: true });
      heroStrike(b, 'frost', part, w);
      b.king.soft = false;
      continue;
    }
    if (h.resolve === 'shaken') {
      if (pct(b, 20)) {
        b.order.shift();
        b.clock += 1;
        emit(b, { t: 'act', who: w, name: '굳음', text: `${h.name}의 몸이 굳는다. 한 차례를 놓친다.`, strike: false });
        continue;
      }
    }
    if (w === 'hero') finishHarden(b);
    return;
  }
}

// ───────── 화면용 ─────────

/** 적의 마지막 행동 결과 (결과 창용). slot을 주면 그 적의 마지막 결과, 생략하면 가장 최근에 행동한 적 */
export function foeLastResult(b: Battle, slot?: number): FoeActionResult | null {
  if (slot !== undefined) return b.pack[slot]?.lastResult ?? null;
  if (b.lastFoeSlot !== undefined) return b.pack[b.lastFoeSlot]?.lastResult ?? null;
  return null;
}

/** 적 행동 결과를 결과 창 줄 목록으로 바꾼다 (여럿을 친 기술은 맞은 사람마다 한 줄씩) */
export function formatFoeResultLines(r: FoeActionResult): string[] {
  const head = `${r.foeName} · ${r.moveName}${r.uses ? ` — ${r.uses}로` : ''}`;
  if (!r.hits.length) return [`${head}${r.note ? ` · ${r.note}` : ''}`];
  return r.hits.map((h) => {
    const whoText = `${h.slot}번 칸 ${h.name}`;
    const partText = h.partName ? `의 ${h.partName}` : '';
    const res =
      h.outcome === 'miss'
        ? '빗나감'
        : h.outcome === 'blocked'
          ? '막아냄'
          : h.outcome === 'severed'
            ? '잘림'
            : h.outcome === 'broken'
              ? `${h.dmg !== undefined ? `-${h.dmg} ` : ''}(부서짐)`
              : h.outcome === 'guard'
                ? `막음(-${h.dmg ?? 0})`
                : `-${h.dmg ?? 0}`;
    return `${head} · ${whoText}${partText} ${res}`;
  });
}

const NON_CATALOG_MOVES: ReadonlySet<KingMove> = new Set(['approach', 'rest']);

/** 적 정보판에 늘 보여 주는 기술 목록 (난수 호출 없음, 상태 변경 없음) */
export function foeMoveCatalog(b: Battle, slot: number = b.target): FoeMoveInfo[] {
  const entry = b.pack[slot] ?? b.pack[b.focus];
  const { foe, king } = entry;
  const rangeMap = new Map<KingMove, Dist[]>();
  for (const d of [0, 1, 2] as const) {
    // 모든 조건(다침, 이전 행동 null, 무리 4명)을 열어 그 적이 가진 기술을 빠짐없이 수집한다
    for (const [m] of foe.options(d, () => true, true, null, 4)) {
      if (NON_CATALOG_MOVES.has(m)) continue;
      const list = rangeMap.get(m);
      if (list) {
        if (!list.includes(d)) list.push(d);
      } else {
        rangeMap.set(m, [d]);
      }
    }
    // sever는 last !== null 조건이 있어 한 번 더 조회
    for (const [m] of foe.options(d, () => true, true, 'approach', 4)) {
      if (NON_CATALOG_MOVES.has(m)) continue;
      const list = rangeMap.get(m);
      if (list) {
        if (!list.includes(d)) list.push(d);
      } else {
        rangeMap.set(m, [d]);
      }
    }
  }
  const canUse = (m: KingMove): boolean => {
    if (king.disarmed && DISARMED_FOE_MOVES.has(m)) return false;
    if (foe.person) {
      const pf = foe.person;
      const arms = ARM_KEYS.filter((arm) => !broken(king.parts[arm]) && !pf.stoneArms.includes(arm));
      const has = (id: HeroActId) => pf.skills.includes(id);
      const armed = !king.disarmed;
      switch (m) {
        case 'pSlash': return armed && has('slash') && arms.length >= 1;
        case 'pCleave': return armed && has('cleave') && arms.length >= 1;
        case 'pThrust': return armed && has('thrust') && arms.length >= 1;
        case 'pLunge': return armed && has('lunge') && arms.length >= 1 && !broken(king.parts.legs);
        case 'pSpear': return armed && has('spear') && arms.length >= 1;
        case 'pBow': return armed && has('bow') && arms.length >= 2;
        case 'pStone': return has('stoneArm') && !broken(king.parts[pf.stoneArms[0] ?? 'rarm']);
        case 'pBracelet': return has('bracelet') && arms.length >= 1 && (king.bracelets ?? 0) > 0;
        case 'pWand': return has('wand') && arms.length >= 1 && king.charges > 0;
        case 'pFrost': return has('frost') && arms.length >= 1 && (king.nails ?? 0) > 0;
        case 'pBite': return true;
        case 'sever': return armed && has('slash') && has('thrust') && arms.length >= 1;
        case 'backoff': return pf.skills.some((id) => id === 'bow' || id === 'wand' || id === 'frost' || id === 'spear' || id === 'bracelet') && !broken(king.parts.legs);
        default: return true;
      }
    }
    if (m === 'bolt' && king.charges <= 0) return false;
    if (m === 'twSmash' || m === 'twShot') return !!foe.twisted && !broken(king.parts[foe.twisted.source]);
    const all = foe.needs?.[m];
    if (all) return all.every((key) => !broken(king.parts[key]));
    const needs = KING_MOVES[m].needs;
    return !needs || needs.some((key) => !broken(king.parts[key]));
  };
  const out: FoeMoveInfo[] = [];
  for (const [m, ranges] of rangeMap) {
    const mv = KING_MOVES[m];
    const shot = m === 'twShot' ? foe.twisted?.shot : undefined;
    const hitTop =
      typeof mv.hits === 'string'
        ? mv.hits
        : mv.hits
          ? [...mv.hits].sort((x, y) => y[1] - x[1])[0][0]
          : undefined;
    out.push({
      id: m,
      name: moveDisplayName(foe, m),
      tier: shot?.effect ? 'status' : mv.tier,
      uses: moveUsesOf(foe, m),
      usesText: moveUsesText(foe, m),
      ranges,
      slots: reachableSlots(mv.slots, upLine(b).length),
      aims: hitTop,
      aimsText: hitTop ? HERO_PART_NAMES[hitTop] : undefined,
      crowd: moveMinParty(foe, m) > 1,
      minParty: moveMinParty(foe, m),
      usable: canUse(m),
    });
  }
  return out;
}

/** 적의 특정 부위가 쓰는 기술 이름 목록 (정보판 부위 줄 표시용) */
export function foePartMoves(b: Battle, slot: number, part: PartKey): string[] {
  return foeMoveCatalog(b, slot).filter((m) => m.uses.includes(part)).map((m) => m.name);
}

/** 적의 다음 행동 예고 (자세). 화면에서는 쓰지 않는다 (테스트·자동 플레이 하위 호환용) */
export function kingTell(b: Battle, slot: number = b.focus): { name: string; tell: string; tier: Tier; uses?: string; aims?: string } | null {
  const { king, foe } = b.pack[slot] ?? b.pack[b.focus];
  if (king.intentHidden || b.pack[slot]?.out) return null;
  const mv = KING_MOVES[king.intent];
  const shot = king.intent === 'twShot' ? foe.twisted?.shot : undefined;
  const name = shot?.name ?? (foe.person ? personMoveName(foe, king.intent) : mv.name);
  const tell = king.intent === 'approach' ? foe.texts.approachTell : foe.texts.tells?.[king.intent] ?? mv.tell;
  // 예고에 그 기술을 쓰는 부위(부수면 막힌다)와 노리는 우리 편 부위를 붙인다 (docs/combat.md 8장 결정 2)
  const useParts = foe.needs?.[king.intent] ?? mv.needs;
  const uses = useParts?.length ? useParts.map((p) => foe.parts[p][0]).join(foe.needs?.[king.intent] ? '·' : ' 또는 ') : undefined;
  const hitTop = king.intent === 'sever' && king.severPart
    ? king.severPart
    : typeof mv.hits === 'string'
      ? mv.hits
      : mv.hits
        ? [...mv.hits].sort((x, y) => y[1] - x[1])[0][0]
        : undefined;
  const aims = hitTop ? HERO_PART_NAMES[hitTop] : undefined;
  return { name, tell, tier: shot?.effect ? 'status' : mv.tier, uses, aims };
}

export function clockText(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** 배경 하늘: 낮·노을·밤 */
export function skyOf(min: number): 'day' | 'dusk' | 'night' {
  const m = ((min % 1440) + 1440) % 1440;
  if (m >= 6 * 60 && m < 17 * 60 + 20) return 'day';
  if (m >= 17 * 60 + 20 && m < 18 * 60 + 20) return 'dusk';
  return 'night';
}

/** 플레이어가 고를 차례다 (주인공 또는 동료) */
export const isHeroTurn = (b: Battle) => !b.over && isWho(b.order[0]) && upOf(b, b.order[0]);
