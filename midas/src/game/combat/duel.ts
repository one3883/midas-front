// 대치 전투로 넘기기: 마을에서 싸움이 나면 지도 위 칸 전투 대신 다키스트 던전식 대치 화면(battle/)을 연다.
//
// 게임의 싸움은 모두 대열 전투(battle-dd/, 세계와 잇는 곳은 combat/rowDuel.ts)로 연다 (2026-12-25 사용자 결정).
// 옛 대치 전투(battle/)로 여는 길은 테스트가 setDuelView로 화면을 바꿔 끼웠을 때만 쓴다. 무엇을 넘길지와 끝난 뒤의 뒷정리는 둘이 함께 쓴다.
//
// 넘기는 싸움: 숲의 왕(늘 혼자), 그리고 곰·도적·지팡이 도적·독사·큰사슴·들개·일반 뒤틀린 자·마을 사람(경비 포함).
// 같은 편이 더 붙어도 모두 넘길 수 있는 종류면 넷까지 적 무리로 맞은편 1~4번 칸에 선다(다키스트 던전식).
// 단 짐승(Foe)과 마을 사람(Npc)이 섞인 판은 지금처럼 지도 전투다.
// 우리 편(8칸 안 우호 유닛·경비)이 한 사람이면 그 사람이 2번 칸 동료로 함께 들어온다. 둘 이상이면 지도 전투다.
// 다른 적은 대치 전투 엔진이 아직 모르므로 지도 전투 그대로다.
// 적 종류를 엔진(battle/foes.ts)에 하나씩 넣으며 duelTarget이 넘기는 범위를 넓힌다 (docs/combat.md "마을에서 넘어오는 대치 전투").
//
// 흐름
//   startCombat(combat.ts) 맨 앞에서 duelTarget이 고르면 startDuel이 대신 판을 연다
//   → 세계의 몸·기력·긴장·오른팔 굶주림·물건을 엔진 옵션으로 바꿔 넣고, 게임 화면 위에 대치 화면을 덮는다(G.paused)
//   → 끝 카드의 [돌아가기]에서 finishDuel이 다친 몸·쓴 물건·흐른 시간·결과(핵·쓰러진 날·달아난 자리)를 세계로 돌려준다
//
// 결정성: 대치 전투는 판 안의 시드 난수만 쓴다. 시드는 세계 시각으로 정하고 세계 난수(chance·rpick)를 부르지 않는다.
// 다만 끝난 뒤의 전리품(도적의 돈 10+R(20))과 생포 처분은 지도 전투와 같은 함수(claimKills·handleCapturedEnemies)를 써서
// 지도 전투가 부르던 세계 난수를 그대로 부른다 (주인공이 싸운 판에서만).
// 몸 바꾸기(부위 변환)는 대치 전투에 아직 없다. 굳은 부위·의수는 다치지 않은 것으로 둔다.

import { rememberPlayerFight } from '../village/playerGrudge';
import '../battle/battle.css';
import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Body, Foe, Npc, PartName } from '../core/types';
import { pass } from '../map/map';
import { D8, cheb } from '../map/path';
import { dropCarriedCorpse } from '../map/corpses';
import { creatorAttackMul, creatorOn } from '../player/creatorMode';
import { addStoryItem, countItem, removeItem } from '../player/inventory';
import { P, pMonster, pname } from '../player/player';
import { equipped } from '../player/relics';
import { transformChance, twistPlayer } from '../player/transform';
import { breakLimbAt, limbOf, wearDown, wornOn } from '../player/limbs';
import { MAX_STAMINA } from '../player/stamina';
import { render } from '../render/render';
import { GEAR, armorBonus, equippedIn, weaponAttacks } from '../rules/weapons';
import { wakeInClinic } from '../player/debt';
import { log } from '../ui/log';
import { observing, stopObserve } from '../ui/observe';
import { playSfx } from '../ui/sfx';
import { ch6DuelTutEligible, onCh6DuelFinished, startDuelTutorial } from '../prologue/ch6';
import { FOREST_KING_CORE, forestKingFell } from '../units/forestKing';
import type { Unit } from '../units/awareness';
import { isFoeUnit } from '../units/awareness';
import { recordCombatEncounter } from '../village/lifeStories';
import { combatClock } from '../world';
import { mountBattle, type BattleHandle } from '../battle/view';
import { ARM_SKILLS, HERO_SKILLS, mateOf, packHealthRatio, type Battle, type Mate, type BattleOptions, type HeroActId, type KingState, type Outcome, type PackOptions, type PartKey, type PersonFoeOptions } from '../battle/engine';
import { FOES, supportedTwistedMaterial, type FoeId, type FoeProfile } from '../battle/foes';
import type { WeaponKind } from '../battle/weaponSkills';
import { sheetFoeArt } from '../battle/foeArt';
import { foeSprite } from '../render/sprites';
import { armAfterCombat } from './rightArm';
import { duelBackdrop } from './duelBackdrop';
import { unitAt } from './grid';
import {
  baitInBag, banditSurrendered, handleCapturedEnemies, isNamedTwisted, mysteryCombatHook, negotiateFoodName, negotiateFoodsInBag,
  twistedFed, wildlifeFed, wildlifeScared,
} from './pacify';
import { claimKills, personDied, type CombatResult, type Fighter } from './combat';
import { castFor } from '../battle/cast';
import { isClara, isClaraFriend } from '../prologue/appearance';
import { FIGHTER_PROFILES } from '../battle/fighters';
import { IRON_KNIGHT } from '../units/dialogue';
import { FIGHTERS, MAT_COLOR, npcDie, who } from '../units/people';
import { addBond } from '../units/relations';
import { addLifeMoment } from '../village/playerLife';
import { canHarden, canShootBow } from './attacks';
import { ITEM_RELIC, LIMB_SHOTS, SHOT_LIMBS, type ArmKey, type BattleGearOptions, type BattleRelic, type LimbKey, type ShotLimb } from '../battle/gear';
import { cannonNoise, shotsLeft } from './limbArms';
import { isStrongFoe, TENSE_ENEMY_COUNT } from './tension';
import { applyRow, heroActed, heroFell, heroTried, makeRowDuel, rowEnds, showRow, type RowDuel } from './rowDuel';

/** 대본 대치 옵션 (프롤로그 새 1장 골목 싸움 등). 생략하면 일반 대치 전투와 완전히 같다 */
export interface DuelScript {
  fighter?: string;
  surviveRounds?: number;
  surviveText?: string;
  noParley?: boolean;
  noDeath?: boolean;
  noTwist?: boolean;
  noFlee?: boolean;
  /** 이길 수 없는 판 (battle/engine.ts unbeatable, prologue/ambush.ts) */
  unbeatable?: BattleOptions['unbeatable'];
  /** true면 판이 끝나도 applyDuel·combatClock·armAfterCombat·die·claimKills를 건너뛰고 세계에 흔적을 남기지 않는다 */
  noWriteBack?: boolean;
  foeCast?: string;
  packCasts?: (string | undefined)[];
  /** 동료 그림을 정해 둘 때 (cast.json id 또는 'heroine' 예전 여주인공·'clara' 클라라·'classmate' 클라라의 반 친구 그림). 없으면 직업에 맞는 출연진 */
  allyCast?: string;
  personFoe?: PersonFoeOptions;
  personPack?: PersonFoeOptions[];
  /** acted: 주인공이 한 번이라도 직접 행동을 골랐다. felled: 적을 모두 쓰러뜨려 이겼다 (버티기만 했으면 false) */
  onEnd?: (res: CombatResult, acted: boolean, felled: boolean) => void;
}

/** 지금 열린 대치 전투 (없으면 null) */
let DUEL: { foe: Unit; pack: Unit[]; ally: Npc | null; more?: Npc[]; beast?: Foe | null; handle: BattleHandle; clock0: number; start: DuelStart; settleGratitude?: () => void; script?: DuelScript } | null = null;
/** 지금 열린 대열 전투 (없으면 null) */
let ROW: { foe: Unit; pack: Unit[]; mates: Npc[]; row: RowDuel; handle: { destroy: () => void }; settleGratitude?: () => void; script?: DuelScript } | null = null;
/** 대치 전투 직전 튜토리얼 대화창이 열려 화면 진입을 기다리는 중 */
let duelPending = false;

/** 대치 화면을 띄우는 곳. 게임은 화면 위에 덮고, 테스트는 화면 없이 바꿔 끼운다 (setDuelView) */
type DuelView = (
  battle: BattleOptions,
  weather: 'clear' | 'rain' | 'snow',
  onDone: (b: Battle) => void,
  extra?: { heroine?: boolean; foe?: Unit; allyCast?: string; moreCasts?: string[]; pack?: Unit[]; foeCast?: string; packCasts?: (string | undefined)[] },
) => BattleHandle;
const domView: DuelView = (battle, weather, onDone, { heroine, foe, allyCast, moreCasts, pack, foeCast, packCasts } = {}) => {
  const el = document.createElement('div');
  el.className = 'bt-overlay';
  document.body.appendChild(el);
  const h = mountBattle(el, {
    seed: battle.seed!,
    stamina: battle.stamina!,
    clock: battle.clock!,
    weather,
    heroCast: heroine ? 'heroine' : undefined,
    allyCast,
    moreCasts,
    foeCast,
    packCasts,
    foeArt: foe && isFoeUnit(foe) && MAP_ART_FOES.has(duelFoeId(foe)) ? mapFoeArt(foe) : undefined,
    // 뒤 칸 적: 1번 적과 종류가 다른 짐승·뒤틀린 자만 제 지도 그림을 넘긴다 (같은 종류는 1번 적 그림, 도적·사람은 화면이 고른다)
    packArt: pack?.map((f) => (
      isFoeUnit(f) && MAP_ART_FOES.has(duelFoeId(f)) && (!foe || !isFoeUnit(foe) || duelFoeId(f) !== duelFoeId(foe))
        ? mapFoeArt(f)
        : undefined
    )),
    world: { battle, onDone },
    // 싸움이 난 자리에 맞는 배경 그림 (combat/duelBackdrop.ts). 숲의 왕은 늘 바위고원
    backdrop: duelBackdrop(P.x, P.y, !!(foe && isFoeUnit(foe) && foe.forestKing)),
  });
  return {
    destroy() {
      h.destroy();
      el.remove();
    },
  };
};
let view: DuelView = domView;

/** 큰 그림이 없어 지도 그림을 키워 쓰는 적 */
const MAP_ART_FOES = new Set<FoeId | null>(['snake', 'moose', 'dog', 'shark', 'kraken', 'tentacle', 'frogfolk', 'sixleg', 'fox', 'twisted']);

/**
 * 곰·독사·큰사슴·뒤틀린 자는 지도 그림(왼쪽 아래를 보는 줄 첫 칸)을 키워 쓴다.
 * 도적·마을 사람은 시험장과 같은 출연진 그림을 view.ts가 고른다.
 * 지도 그림은 유료 에셋에서 그 자리에서 그리므로 파일로 남기지 않는다
 */
function mapFoeArt(foe: Foe): { idle: string; attack?: string; pixel?: boolean } | undefined {
  const a = foeSprite(foe);
  return a ? sheetFoeArt(a.idle, a.attack) : undefined;
}
/** 테스트용: 대치 화면 대신 쓸 것 (null이면 게임 화면). 바꿔 끼운 동안은 모든 싸움을 옛 대치 전투로 연다 */
export function setDuelView(v: DuelView | null) {
  view = v ?? domView;
}

/** 대치 전투 화면이 떠 있다 (세계 시계·입력이 멈춘다) */
export const duelOpen = () => !!DUEL || !!ROW;

const isTenseUnit = (u: Unit): boolean => (
  isFoeUnit(u)
    ? !!u.forestKing || isStrongFoe(u.kind)
    : FIGHTERS.includes(u.job) || u.name === IRON_KNIGHT
);

/** 대치 화면이 열려 있는 동안 판을 시작한 상대를 기준으로 곡을 고른다. */
export function duelTension(): boolean | null {
  const open = DUEL ?? ROW;
  if (!open) return null;
  const enemies = [open.foe, ...open.pack];
  return enemies.length >= TENSE_ENEMY_COUNT || enemies.some(isTenseUnit);
}

/** 세계 몸과 대치 전투 부위: 머리·몸통·두 팔은 두 배로 늘려 넣고(대치 전투는 큰 숫자로 맞춰 두었다), 두 다리는 합쳐 한 부위로 */
const SCALE = 2;
const ONE: [PartKey, PartName][] = [
  ['head', '머리'],
  ['torso', '몸통'],
  ['larm', '왼팔'],
  ['rarm', '오른팔'],
];
const LEGS: PartName[] = ['왼다리', '오른다리'];

/** 판을 열 때의 값 (끝난 뒤 차이만큼 세계에 돌려준다) */
export interface DuelStart {
  food: number;
  bandage: number;
  bracelet: number;
  wand: number;
  stress: number;
  /** 오른팔 자리가 묶인 친구라서 대치 전투의 오른팔 피해를 몸에 돌려주지 않는다 */
  friendArm: boolean;
  relics?: BattleGearOptions['relics'];
  /** 팔 의수 탄 (쇠뇌 화살·화약 봉지) */
  ammo?: BattleGearOptions['ammo'];
}

/** 대치 전투로 넘기는 적 종류 */
const ALL_DUEL_KINDS: readonly FoeId[] = ['forestKing', 'bear', 'bandit', 'wandBandit', 'snake', 'moose', 'dog', 'shark', 'kraken', 'tentacle', 'frogfolk', 'sixleg', 'fox', 'twisted', 'person'];
let duelKinds: readonly FoeId[] = ALL_DUEL_KINDS;
/** 테스트용: 대치 전투로 넘길 적 종류를 좁힌다 (지도 전투의 협상·포박을 시험할 때). null이면 모두 */
export function setDuelKinds(kinds: readonly FoeId[] | null) {
  duelKinds = kinds ?? ALL_DUEL_KINDS;
}

/** 대치 전투 엔진의 적 종류 (넘기지 않는 적이면 null) */
export function duelFoeId(unit: Unit): FoeId | null {
  if (!isFoeUnit(unit)) return unit.isPlayer ? null : 'person';
  if (unit.forestKing) return 'forestKing';
  // 물속 짐승도 땅에서와 똑같이 대치 전투로 싸운다 (돌고래·수달은 싸움 상대가 아니다)
  if (unit.kind === 'shark' || unit.kind === 'kraken' || unit.kind === 'tentacle' || unit.kind === 'frogfolk') return unit.kind;
  if (unit.kind === 'sixleg' || unit.kind === 'fox') return unit.kind;
  if (unit.kind === 'bear') return 'bear';
  if (unit.kind === 'bandit') return 'bandit';
  if (unit.kind === 'wandbandit') return 'wandBandit';
  if (unit.kind === 'snake') return 'snake';
  if (unit.kind === 'moose') return 'moose';
  if (unit.kind === 'dog') return 'dog';
  if (unit.kind === 'tw' && supportedTwistedMaterial(unit.mat)
    && !unit.hidden && !unit.settled && !unit.nameless && !unit.classmate && !unit.rescueNpc
    && !unit.anchor && unit.feedingSecretId === undefined && !unit.attacks && !unit.devote && !unit.finisher && !unit.weaponArm) return 'twisted';
  return null;
}

/** 대치 전투 맞은편에 설 수 있는 적의 수 (1~4번 칸) */
const MAX_PACK = 4;
/** 대치 전투에 함께 서는 우리 편 사람 수 (2~4번 칸) */
const MAX_MATES = 3;

/** 대치 전투로 넘길 수 있는 적 하나인지 */
function duelable(u: Unit): boolean {
  const id = duelFoeId(u);
  if (!id || !duelKinds.includes(id)) return false;
  if (isFoeUnit(u)) return u.hp > 0;
  return !u.isPlayer && u.body.몸통.hp > 0 && u.body.머리.hp > 0;
}

/**
 * 이 싸움을 대치 전투로 넘길지. 넘기면 1번 칸에 설 상대(처음 덤빈 적)를 돌려준다.
 * 주인공이 사람 모습이고 대본 판이 아닐 때, 숲의 왕(바위산 꼭대기라 늘 혼자다)이거나,
 * 함께 선 적(sides.enemies: combat.ts combatSides)이 모두 넘길 수 있는 종류로 넷 이하이고
 * 적과 마을 사람이 섞이지 않았으며 우리 편이 많아야 한 사람일 때. 나머지 적은 duelPack이 고른다
 */
export function duelTarget(participants: Unit[], sides: { enemies: Unit[]; allies: Unit[] } = { enemies: participants, allies: [] }): Unit | null {
  if (!participants.length || pMonster() || P.story === 'ch1') return null;
  const u = participants[0];
  if (!duelable(u)) return null;
  if (duelFoeId(u) === 'forestKing') return participants.length === 1 ? u : null;
  const enemies = sides.enemies.length ? sides.enemies : participants;
  const personFight = !isFoeUnit(u);
  if (enemies.length > MAX_PACK || !enemies.every((e) => duelable(e) && duelFoeId(e) !== 'forestKing' && !isFoeUnit(e) === personFight)) return null;
  // 돌고래(물속의 우호 짐승)는 사람 수에 세지 않는다. 사람 동료가 없으면 2번 칸에 선다(duelBeastAlly)
  const allies = sides.allies.filter((a) => !(isFoeUnit(a) && a.aquatic));
  // 우리 편은 사람 셋까지 2~4번 칸에 선다 (docs/combat.md 8장 결정 4). 넷 이상이거나 짐승이 끼면 지도 칸 전투
  if (allies.length > MAX_MATES || allies.some(isFoeUnit)) return null;
  return u;
}

/** 1번 칸 적 뒤에 함께 설 적들 (가까운 순서 그대로, 2~4번 칸). 숲의 왕은 늘 혼자다 */
export function duelPack(leader: Unit, sides: { enemies: Unit[] }): Unit[] {
  if (duelFoeId(leader) === 'forestKing') return [];
  return sides.enemies.filter((u) => u !== leader && duelable(u)).slice(0, MAX_PACK - 1);
}

/**
 * 대치 전투의 2번 칸에 설 동료: 함께 설 우리 편(combatSides)의 첫 사람. 마을 사람만 (짐승 동료는 duelBeastAlly).
 * 곰·도적은 우리 편이 한 사람일 때만 대치 전투로 넘어오므로 그 사람이고, 숲의 왕은 여럿이면 가장 가까운 사람이다
 */
export function duelAlly(sides: { allies: Unit[] }): Npc | null {
  return duelAllies(sides)[0] ?? null;
}

/** 대치 전투의 2~4번 칸에 설 동료들: 함께 설 우리 편(combatSides) 순서 그대로, 마을 사람만 셋까지 */
export function duelAllies(sides: { allies: Unit[] }): Npc[] {
  return sides.allies.filter((u): u is Npc => !isFoeUnit(u) && !u.isPlayer).slice(0, MAX_MATES);
}

/** 곁에 사람 동료가 없을 때 2번 칸에 설 짐승 동료: 물속 싸움에서 주인공 편에 붙은 돌고래 (units/lakeLife.ts) */
export function duelBeastAlly(sides: { allies: Unit[] }): Foe | null {
  const d = sides.allies.find((u): u is Foe => isFoeUnit(u) && u.kind === 'dolphin' && u.hp > 0);
  return d ?? null;
}

/** 마을 사람의 직업에 맞는 대치 전투 싸움꾼 (battle/fighters.ts 키. 출연진 그림도 이 키로 고른다) */
const ALLY_JOB: Record<string, string> = {
  영주: 'lord', 대장장이: 'blacksmith', '의수 장인': 'blacksmith', '목수 겸 수레공': 'blacksmith', 재봉사: 'tailor', 의원: 'physician',
  '방앗간 주인': 'miller', '방앗간 일꾼': 'miller', '여관 주인': 'innkeeper', 조리사: 'innkeeper', 제빵사: 'innkeeper',
  운반꾼: 'scout', 흙꾼: 'earthWorker', 농부: 'farmer', '농사 품꾼': 'farmer', 강꾼: 'riverWorker',
  '숲 사냥꾼': 'forestHunter', '다친 사냥꾼': 'forestHunter', 헌터: 'hunter', '상단 호위': 'hunter', 경비병: 'guard', 경비대장: 'guard',
  기사: 'knight', 교사: 'teacherKnight', '세금 실무자': 'official', 징세관: 'official', '연방 관리': 'official', '보온석 관리인': 'stoneKeeper',
  상인: 'merchant', '잡화점 주인': 'merchant', '잡화점 안주인': 'merchant', '무역주 상인': 'merchant', '외지 행상인': 'merchant',
  '다친 여행자': 'scout', 학생: 'youth', 아이: 'youth', '잡화점 아들': 'youth', '현자 가문': 'youth', 현자: 'elder',
};
/** 몸과 직업으로 정하는 싸움꾼 (찬 물건은 보지 않는다) */
function allyBodyKey(n: Npc): string {
  if (n.mat?.includes('냉기') || n.mat?.includes('얼음')) return 'frostMage';
  if (n.age > 55 && n.job !== '영주' && n.job !== '의원') return 'elder';
  return ALLY_JOB[n.job] ?? 'youth';
}
/** 동료의 출연진 그림 키 (초상화와 같이 바람통 팔찌를 찬 사람은 팔찌 마법사 그림) */
export function allyFighterKey(n: Npc): string {
  return n.item === '바람통 팔찌' ? 'braceletMage' : allyBodyKey(n);
}

/** 마을 사람이 세계에서 들고 오는 직업·바람통 팔찌·굳은 돌팔 설정 (동료·사람 적 공통) */
function personLoadout(n: Npc): Pick<PersonFoeOptions, 'fighter' | 'extraSkills' | 'items' | 'stoneArms'> {
  const bracelet = n.item === '바람통 팔찌';
  // 강꾼 돌손처럼 몸에 붙은 채 굳은 팔
  const stone = ARM_SLOTS.filter((slot) => !!n.body.trans?.[LIMB_SLOTS[slot]]);
  return {
    fighter: allyBodyKey(n),
    extraSkills: bracelet ? ['bracelet'] : undefined,
    items: bracelet ? { bracelet: FIGHTER_PROFILES.braceletMage.items.bracelet } : undefined,
    stoneArms: stone.length ? stone : undefined,
  };
}

/**
 * 동료가 세계에서 들고 오는 것: 싸움꾼은 직업 그대로 두고, 찬 바람통 팔찌는 기술로 더한다
 * (지도 전투에서도 팔찌 헌터는 활과 공기포를 함께 쓴다). 사흘 이슬은 가진 만큼 유물로 든다
 */
export function allyLoadout(n: Npc): Pick<BattleOptions, 'ally' | 'allyExtraSkills' | 'allyItems' | 'allyRelics' | 'allyStoneArms'> {
  const l = mateLoadout(n);
  return {
    allyStoneArms: l.stoneArms,
    ally: l.fighter,
    allyExtraSkills: l.extraSkills,
    allyItems: l.items,
    allyRelics: allyRelicsOf(n),
  };
}

/** 동료가 든 유물: 사흘 이슬과, 연방에서 돌아온 반 친구의 유물 하나 (Npc.item, battle/gear.ts ITEM_RELIC) */
function allyRelicsOf(n: Npc): Partial<Record<BattleRelic, number>> | undefined {
  const r: Partial<Record<BattleRelic, number>> = {};
  if ((n.dew ?? 0) > 0) r.dew = n.dew;
  const held = n.item ? ITEM_RELIC[n.item] : undefined;
  if (held) r[held] = 1;
  return Object.keys(r).length ? r : undefined;
}

/** 마을 사람 적의 대치 전투 옵션 (동료와 같은 직업·팔찌·돌손 규칙, 세계 몸 그대로) */
function personOption(n: Npc): PersonFoeOptions {
  return {
    ...personLoadout(n),
    name: who(n),
    sub: `${n.job} · 사람`,
    body: toBattleBody(n.body),
  };
}

/** 동료로 설 때의 싸움꾼: 클라라의 반 친구는 머리카락과 칼을 쓴다 */
const mateLoadout = (n: Npc) => {
  const l = personLoadout(n);
  return isClaraFriend(n) ? { ...l, fighter: 'classmate' } : l;
};
/** 제 대치 그림이 따로 있는 동료 */
export const ownCast = (n: Npc) => (isClara(n) ? 'clara' : isClaraFriend(n) ? 'classmate' : undefined);

export const npcCastId = (n: Npc) => castFor(allyFighterKey(n), n.gender ?? 'M', n.id)?.id;

/** 세계 몸 → 대치 전투 부위 (머리·몸통·팔 두 배, 두 다리 합침). friendArm이면 오른팔은 성한 팔로 */
function toBattleBody(body: Body, friendArm = false): NonNullable<BattleOptions['body']> {
  const out: NonNullable<BattleOptions['body']> = {};
  for (const [k, n] of ONE) {
    const p = body[n];
    out[k] = k === 'rarm' && friendArm ? { hp: p.max * SCALE, max: p.max * SCALE } : { hp: p.hp * SCALE, max: p.max * SCALE };
  }
  out.legs = { hp: LEGS.reduce((s, n) => s + body[n].hp, 0), max: LEGS.reduce((s, n) => s + body[n].max, 0) };
  return out;
}

/**
 * 대치 전투 부위 → 세계 몸 (반올림 위로, 0이면 잃음, 다리 피해는 성한 다리부터, 굳은 부위는 그대로).
 * keepVital이면 머리·몸통이 0이어도 1로 남긴다. 새로 잃은 부위 이름을 돌려준다
 */
function writeBackBody(parts: Battle['hero']['parts'], body: Body, keepVital: boolean, friendArm = false, severedLegs = false, legSeed = 0): PartName[] {
  const trans = body.trans ?? {};
  const before = Object.fromEntries([...ONE.map(([, n]) => n), ...LEGS].map((n) => [n, body[n].hp])) as Record<PartName, number>;
  for (const [k, n] of ONE) {
    if (k === 'rarm' && friendArm) continue;
    if (trans[n]) continue;
    const p = parts[k];
    body[n].hp = p.hp <= 0 ? 0 : Math.min(body[n].max, Math.max(1, Math.ceil(p.hp / SCALE)));
  }
  if (severedLegs && parts.legs.hp <= 0) {
    // 자르기로 다리가 잘리면 왼다리·오른다리 가운데 하나만 잃는다 (hash01로 고른다)
    const alive = LEGS.filter((l) => body[l].hp > 0 && !trans[l]);
    if (alive.length >= 2) {
      const lost = alive[hash01(G.mins, legSeed, 913) < 0.5 ? 0 : 1];
      body[lost].hp = 0;
    } else if (alive.length === 1) {
      body[alive[0]].hp = 0;
    }
  } else {
    let legDmg = LEGS.reduce((s, n) => s + body[n].hp, 0) - Math.max(0, parts.legs.hp);
    while (legDmg > 0) {
      // 성한 다리부터 깎는다
      const n = LEGS.filter((l) => body[l].hp > 0 && !trans[l]).sort((a, c) => body[c].hp - body[a].hp)[0];
      if (!n) break;
      body[n].hp--;
      legDmg--;
    }
  }
  if (keepVital) for (const n of ['몸통', '머리'] as const) if (body[n].hp <= 0) body[n].hp = 1;
  return [...ONE.map(([, x]) => x), ...LEGS].filter((n) => n !== '몸통' && n !== '머리' && before[n] > 0 && body[n].hp <= 0);
}

const LIMB_SLOTS = { larm: '왼팔', rarm: '오른팔', lleg: '왼다리', rleg: '오른다리' } as const;
const ARM_SLOTS: readonly ArmKey[] = ['larm', 'rarm'];

function duelGear(friendArm: boolean): BattleGearOptions {
  const held = GEAR[equippedIn(P, 'weapon') ?? ''];
  // 손 수와 팔 감점은 판에서 다시 계산한다. 싸우다 팔을 잃을 수 있다.
  const attacks = weaponAttacks(P, 2);
  const relics: NonNullable<BattleGearOptions['relics']> = {};
  const counts = { dew: G.pdew, soap: P.soap ?? 0, rubberBand: P.rubberBand ?? 0, excalibur: P.excalibur ?? 0, skyCloak: P.skyCloak ?? 0 };
  for (const id of Object.keys(counts) as (keyof typeof counts)[]) {
    if (equipped(id) && counts[id] > 0) relics[id] = counts[id];
  }
  const limbs = (Object.keys(LIMB_SLOTS) as LimbKey[]).flatMap((slot) => {
    const l = wornOn(LIMB_SLOTS[slot]);
    if (!l || (slot === 'rarm' && friendArm) || !limbOf(l)) return [];
    return [{ slot, kind: limbOf(l).id, name: limbOf(l).name, dur: l.dur, broken: !!l.broken }];
  });
  // 팔 자리에 낀 쇠뇌 팔·화포 팔이 있으면 가방의 탄을 들고 간다 (부서졌어도 메뉴에 이유와 함께 보인다)
  const ammo: NonNullable<BattleGearOptions['ammo']> = {};
  for (const kind of SHOT_LIMBS) if (limbs.some((l) => l.kind === kind && (l.slot === 'larm' || l.slot === 'rarm'))) ammo[kind] = shotsLeft(kind);
  return {
    ammo,
    weapon: attacks ? { id: held.id as WeaponKind, hands: held.hands ?? 1, attacks } : undefined,
    bow: canShootBow(),
    friendArm,
    fixedArms: ARM_SLOTS.filter((slot) => !!P.body.trans?.[LIMB_SLOTS[slot]]),
    hardenedMaterial: canHarden() ? P.mat ?? undefined : undefined,
    relics,
    limbs,
  };
}

/** 세계의 주인공을 대치 전투 옵션으로 */
export function duelOptions(foe?: Unit, ally?: Npc | null, pack: Unit[] = [], script?: DuelScript, beast?: Foe | null, more: Npc[] = []): {
  battle: BattleOptions; start: DuelStart; heroine: boolean; allyCast?: string; moreCasts?: string[]; foeCast?: string; packCasts?: (string | undefined)[];
} {
  // 묶인 친구의 팔: 살의 오른팔은 잃었지만 친구가 그 자리에서 싸운다
  const friendArm = !!P.arm && !script?.fighter;
  const body = toBattleBody(P.body, friendArm);
  const gear = script?.noWriteBack ? undefined : duelGear(friendArm);
  const foeId = script?.personFoe ? 'person' : (foe && duelFoeId(foe)) || 'forestKing';
  const foeNpc = foe && !isFoeUnit(foe) ? foe : null;
  const foeMob = foe && isFoeUnit(foe) ? foe : null;
  const profile = foeId === 'twisted' || foeId === 'person' ? undefined : FOES[foeId];
  const canParley = !script?.noParley && !!foe && (!!foeNpc || !!profile?.surrenders);
  const foodIds = foeId === 'twisted' ? negotiateFoodsInBag() : baitInBag();
  const food = script?.noWriteBack ? 0 : Math.min(3, foodIds.reduce((s, id) => s + countItem(P.inv, id), 0));
  const bandage = script?.noWriteBack ? 0 : Math.min(3, countItem(P.inv, 'cloth'));
  const bracelet = script?.noWriteBack ? 0 : P.bracelet || 0;
  const wand = script?.noWriteBack ? 0 : P.wand || 0;
  // 남자 주인공(프롤로그 주인공은 늘 남자)은 봉과 오른팔 분사, 여자 주인공은 칼(예전 여주인공 그림)에 묶인 친구가 있으면 분사를 더한다
  const heroine = P.gender === 'F';
  const extraSkills: HeroActId[] = [];
  if (bracelet > 0) extraSkills.push('bracelet');
  if (wand > 0) extraSkills.push('wand');
  if (heroine && P.arm && !script?.fighter) extraSkills.push(...ARM_SKILLS);
  const stress = Math.min(99, P.stress || 0);
  const parleyFoods = negotiateFoodsInBag().map((id) => ({ id, name: negotiateFoodName(id), count: countItem(P.inv, id) }));
  const battle: BattleOptions = {
    // 세계 시각으로 정하는 시드 (세계 난수를 부르지 않는다)
    seed: (Math.imul(G.mins | 0, 2654435761) ^ G.tick) | 0,
    foe: foeId,
    person: script?.personFoe ?? (foeNpc ? personOption(foeNpc) : undefined),
    foeMaxHp: foeMob?.max,
    foeHpRatio: foeMob && (profile?.surrenders || profile?.scare) ? foeMob.hp / foeMob.max : undefined,
    parley: canParley ? {
      traits: foe.tr,
      bond: foeNpc ? (foeNpc.bond ?? 0) : undefined,
      money: G.money,
      foods: parleyFoods,
    } : undefined,
    scare: !script?.noParley && foeMob && profile?.scare ? {
      torch: countItem(P.inv, 'torch') > 0,
      bracelet: equipped('bracelet'),
      attempts: foeMob.scares ?? 0,
    } : undefined,
    twisted: foeId === 'twisted' && foeMob ? {
      material: foeMob.mat,
      part: foeMob.twistedPart,
      named: isNamedTwisted(foeMob),
      hpRatio: foeMob.hp / foeMob.max,
    } : undefined,
    // 지팡이 도적은 지도에서 쓰고 남은 번개를 그대로 들고 온다
    foeCharges: foeMob?.kind === 'wandbandit' ? (foeMob.charges ?? 0) : undefined,
    fighter: script?.fighter ?? (heroine ? 'hero' : 'protagonist'),
    heroName: pname(),
    stamina: Math.round((P.stamina / MAX_STAMINA) * 100),
    clock: ((G.mins % 1440) + 1440) % 1440,
    body,
    gear,
    harden: !script?.noTwist && !P.nameless && !pMonster() && gear?.hardenedMaterial ? {
      material: gear.hardenedMaterial,
      skilled: P.stage >= 3,
      risk: transformChance(6) * 1.5,
      wounded: { torsoHp: 5 * SCALE, risk: transformChance(5) * 1.5 },
      color: MAT_COLOR[gear.hardenedMaterial] ?? [220, 220, 255],
    } : undefined,
    armorBonus: script?.noWriteBack ? 0 : armorBonus(P).armor,
    items: { food, bandage, bracelet, wand, nails: 0 },
    extraSkills,
    stress,
    armHunger: P.arm && !script?.fighter ? P.arm.hunger : null,
    surviveRounds: script?.surviveRounds,
    surviveText: script?.surviveText,
    noParley: script?.noParley,
    noFlee: script?.noFlee,
    unbeatable: script?.unbeatable,
    creatorAttack: creatorOn() ? creatorAttackMul() : undefined,
    pack: script?.personPack?.length
      ? script.personPack.map((person) => ({ foe: 'person', person }))
      : pack.length ? pack.map((u) => packOption(u, parleyFoods)) : undefined,
  };
  let allyCast: string | undefined;
  if (ally) {
    // 동료: 직업에 맞는 싸움꾼과 출연진 그림(사람마다 늘 같은 그림), 세계 몸과 찬 물건 그대로. 기력은 마을 사람에게 따로 없어 70으로 든다
    const key = allyFighterKey(ally);
    Object.assign(battle, allyLoadout(ally));
    battle.allyName = who(ally);
    battle.allyBody = toBattleBody(ally.body);
    battle.allyStamina = 70;
    allyCast = script?.allyCast ?? ownCast(ally) ?? castFor(key, ally.gender ?? 'M', ally.id)?.id;
  } else if (beast) {
    // 돌고래: 세계 체력 비율만큼 부위마다 다친 채로 든다
    const ratio = Math.max(0, Math.min(1, beast.hp / beast.max));
    const parts = FIGHTER_PROFILES.dolphin.parts;
    battle.ally = 'dolphin';
    battle.allyName = beast.name;
    battle.allyBody = Object.fromEntries(
      (Object.keys(parts) as (keyof typeof parts)[]).map((k) => [k, { hp: Math.max(1, Math.round(parts[k][0] * ratio)), max: parts[k][0] }]),
    );
    battle.allyStamina = 70;
    allyCast = 'dolphin';
  }
  // 3·4번 칸 동료: 2번 칸 동료와 같은 규칙 (직업 싸움꾼·찬 물건·세계 몸, 기력 70)
  let moreCasts: string[] | undefined;
  if (ally && more.length) {
    battle.more = more.slice(0, 2).map((n) => {
      const l = mateLoadout(n);
      return { ally: l.fighter, name: who(n), stamina: 70, extraSkills: l.extraSkills, items: l.items, relics: allyRelicsOf(n), stoneArms: l.stoneArms, body: toBattleBody(n.body) };
    });
    moreCasts = more.slice(0, 2).map((n) => (isClaraFriend(n) ? 'classmate' : npcCastId(n) ?? ''));
  }
  const foeCast = script?.foeCast ?? (foeNpc ? npcCastId(foeNpc) : undefined);
  const packCasts = script?.packCasts ?? (pack.length ? pack.map((u) => (!isFoeUnit(u) ? npcCastId(u) : undefined)) : undefined);
  return {
    battle,
    start: { food, bandage, bracelet, wand, stress, friendArm, relics: gear?.relics, ammo: gear?.ammo },
    heroine,
    allyCast,
    moreCasts,
    foeCast,
    packCasts,
  };
}

/** 뒤 칸 적 하나를 엔진 옵션으로 (1번 적과 같은 규칙: 세계에서 입은 상처·남은 번개·뒤틀린 자·마을 사람) */
function packOption(u: Unit, parleyFoods: readonly { id: string; name: string; count: number }[]): PackOptions {
  if (!isFoeUnit(u)) {
    return {
      foe: 'person',
      person: personOption(u),
      parley: {
        traits: u.tr,
        bond: u.bond ?? 0,
        money: G.money,
        foods: parleyFoods,
      },
    };
  }
  const id = duelFoeId(u)!;
  const profile = id === 'twisted' || id === 'person' ? undefined : FOES[id];
  return {
    foe: id,
    maxHp: u.max,
    hpRatio: profile?.surrenders || profile?.scare ? u.hp / u.max : undefined,
    charges: u.kind === 'wandbandit' ? (u.charges ?? 0) : undefined,
    twisted: id === 'twisted' ? { material: u.mat, part: u.twistedPart, named: isNamedTwisted(u), hpRatio: u.hp / u.max } : undefined,
  };
}

const weatherOf = (): 'clear' | 'rain' | 'snow' => (G.weather === '눈' ? 'snow' : G.weather === '비' || G.weather === '폭풍' ? 'rain' : 'clear');

/** 대치 전투를 연다 (combat.ts startCombat 또는 대본 장면이 부른다) */
export function startDuel(foe: Unit, ally: Npc | null = null, pack: Unit[] = [], settleGratitude?: () => void, script?: DuelScript, beast: Foe | null = null, more: Npc[] = []) {
  if (duelOpen() || duelPending) return;
  dropCarriedCorpse(true);
  const foes = [foe, ...pack];
  for (const f of foes) {
    if (isFoeUnit(f)) f.provoked = true;
    else f.attitude = '적대';
  }
  if (!script?.noWriteBack) recordCombatEncounter(foes.filter(isFoeUnit));
  if (!script) rememberPlayerFight(foes.filter((u): u is Npc => !isFoeUnit(u))); // 맞붙은 마을 사람과 식구의 기억 (village/playerGrudge.ts)
  const wasObserving = observing();
  G.paused = true;
  stopObserve();
  G.sel = null;
  G.inspected = null;
  const id = duelFoeId(foe);
  const openNow = () => {
    G.paused = true; // 튜토리얼 대화창을 닫으면 choice.ts close()가 G.paused를 풀고 나서 이 콜백을 부르므로 다시 멈춘다
    const nobody = ally ? '' : ' 끼어드는 사람은 없다.';
    const opening: Partial<Record<FoeId, string>> = {
      bear: '뒷발로 일어서며 길을 막는다. 숨결이 닿을 만큼 가깝다.',
      bandit: `칼을 뽑아 들고 앞을 막아선다.${nobody}`,
      wandBandit: `지팡이 끝을 이쪽으로 겨눈다.${nobody}`,
      snake: '풀숲에서 고개를 쳐든다. 혀가 날름거린다.',
      moose: '뿔을 낮추고 앞발로 땅을 긁는다.',
      twisted: '갑옷으로 덮인 몸을 틀어 이쪽을 향한다.',
      dog: '이빨을 드러내며 앞을 가로막는다. 으르렁거리는 소리가 낮다.',
      shark: '지느러미가 물살을 가르며 곧장 다가온다.',
      kraken: '물 밑에서 굵은 다리들이 솟아오른다.',
      tentacle: '물 밑에서 다리 하나가 솟아 몸을 노린다.',
      frogfolk: '물 위로 커다란 눈 두 개가 떠오른다.',
      sixleg: '등딱지를 낮추고 다리 여섯 개로 땅을 긁는다.',
      fox: '귀를 세우고 이빨을 드러낸다.',
      person: '앞을 가로막으며 싸울 자세를 잡는다.',
    };
    const foeName = script?.personFoe?.name ?? (isFoeUnit(foe) ? foe.name : who(foe));
    log(`${J(foeName, '이', '가')} ${(id && opening[id]) ?? '바위 사이에서 몸을 일으킨다. 물러설 자리가 좁다.'}`);
    if (pack.length) log(`뒤쪽에 ${pack.length} 더 붙어 서 있다.`);
    if (ally) for (const n of [ally, ...more.slice(0, 2)]) log(`${J(who(n), '이', '가')} 곁으로 와 뒤에 선다.`);
    else if (beast) log(`${J(beast.name, '이', '가')} 곁으로 와 뒤에 선다.`);
    const mates = ally ? more.slice(0, 2) : [];
    if (view === domView) {
      const crew = ally ? [ally, ...mates] : [];
      const row = makeRowDuel(foe, pack, crew, ally ? null : beast, script);
      ROW = { foe, pack, mates: crew, row, handle: { destroy() {} }, settleGratitude, script };
      ROW.handle = showRow(row, finishRow);
      return;
    }
    const { battle, start, heroine, allyCast, moreCasts, foeCast, packCasts } = duelOptions(foe, ally, pack, script, ally ? null : beast, mates);
    const clock0 = battle.clock!;
    DUEL = { foe, pack, ally, more: mates, beast: ally ? null : beast, handle: { destroy() {} }, clock0, start, settleGratitude, script };
    DUEL.handle = view(battle, weatherOf(), (b) => finishDuel(b), { heroine, foe, allyCast, moreCasts, pack, foeCast, packCasts });
  };
  if (!script && ch6DuelTutEligible(id) && !wasObserving) {
    duelPending = true;
    startDuelTutorial(() => {
      duelPending = false;
      openNow();
    });
    return;
  }
  openNow();
}

/** 끝난 판을 세계로 돌려준다 */
export function finishDuel(b: Battle) {
  if (!DUEL) return;
  const { foe, pack, ally, more, beast, handle, clock0, start, settleGratitude, script } = DUEL;
  DUEL = null;
  handle.destroy();
  if (script?.noWriteBack) {
    G.paused = false;
    render();
    const mapped: CombatResult = b.over === 'lose' ? 'down' : b.over === 'fled' ? 'flee' : 'win';
    script.onEnd?.(mapped, !!b.usedActs?.length, false);
    return;
  }
  applyDuel(b, foe, start, ally, pack, beast, more ?? []);
  onCh6DuelFinished(b.foe.id === 'forestKing', (b.usedActs ?? []).some(({ id, part }) => (HERO_SKILLS[id]?.aim && part !== 'torso') || ['breathe', 'guard', 'harden', 'hardenedStrike'].includes(id) || ARM_SKILLS.has(id)));
  settleGratitude?.();
  // 5장(숨어 지내는 동안) 자기 집 깨어남 시 곁에 있던 살아 있는 반 친구 동료 이름을 넘긴다
  afterDuel(b.over, Math.round(Math.max(0, b.clock - clock0) / 2), b.foe.name, [ally, ...(more ?? [])].filter((n): n is Npc => !!n), [foe, ...pack], foeEnds(b));
}

/** 끝난 대열 전투를 세계로 돌려준다. 한 라운드가 2분이다 */
function finishRow() {
  if (!ROW) return;
  const { foe, mates, row, handle, settleGratitude, script } = ROW;
  ROW = null;
  handle.destroy();
  if (script?.noWriteBack) {
    G.paused = false;
    render();
    const over = row.battle.outcome;
    script.onEnd?.(over === 'lose' || heroFell(row) ? 'down' : over === 'fled' ? 'flee' : 'win', heroActed(row), over === 'win' && !row.battle.ranOut);
    return;
  }
  applyRow(row);
  onCh6DuelFinished(row.foes.some((s) => isFoeUnit(s.ref) && !!s.ref.forestKing), heroTried(row));
  settleGratitude?.();
  afterDuel(heroFell(row) ? 'lose' : row.battle.outcome, row.battle.round, isFoeUnit(foe) ? foe.name : who(foe), mates, row.foes.map((s) => s.ref), rowEnds(row));
}

/** 두 전투 화면이 함께 쓰는 뒷정리: 흐른 시간·의원에서 깨어나기·오른팔·생포 처분·범인. ends는 foes와 같은 순서다 */
function afterDuel(over: Outcome | null, ticks: number, foeName: string, mates: Npc[], foes: Unit[], ends: FoeEnd[]) {
  // 싸우는 동안 흐른 시간: 지도 전투처럼 2분씩 세계 시계를 돌린다
  for (let i = 0; i < ticks; i++) combatClock();
  G.paused = false;
  if (over === 'lose') {
    playSfx('hurt');
    const rescuer = mates.find((n) => G.students.includes(n) && G.npcs.includes(n) && n.body.몸통.hp > 0 && n.body.머리.hp > 0);
    wakeInClinic(foeName, rescuer?.name);
    render();
    return;
  }
  render();
  armAfterCombat(); // 오른팔이 허기로 꿈틀댄다 (지도 전투와 같다)
  if (over === 'twist') {
    twistPlayer();
    return;
  }
  // 힘 조절·이슬·비누·고무줄로 쓰러뜨린 도적·마을 사람: 지도 전투의 생포와 같은 처분 창. 무리면 한 창에 함께
  const captured = ends.flatMap((e, i) => {
    const f = foes[i];
    if (!f || e.over !== 'subdued') return [];
    if (!isFoeUnit(f)) return [capturedNpcFighter(f)];
    return e.profile.id === 'bandit' || e.profile.id === 'wandBandit' ? [capturedFighter(f)] : [];
  });
  if (captured.length) {
    handleCapturedEnemies(captured);
    return;
  }
  // 현자 살해 미스터리 4장 범인이 설득·거래로 물러난 경우 (pacify.ts finishPeacefulExit과 같다)
  if (G.mystery?.stage === 4 && !G.mysteryEnd) {
    const culprit = ends.find((e, i) => {
      const f = foes[i];
      return f && !isFoeUnit(f) && e.over === 'calm' && f.id === G.mystery!.culpritId;
    });
    if (culprit) {
      const f = foes[ends.indexOf(culprit)] as Npc;
      mysteryCombatHook.onResolved?.(f);
    }
  }
}

/** 판이 끝났을 때 적 하나의 결과 */
export interface FoeEnd {
  /** 쓰러짐·물러남이면 그 결과, 판이 끝날 때 서 있었으면 판의 결과(달아남·쓰러짐·뒤틀림) */
  over: Outcome | null;
  profile: FoeProfile;
  king: KingState;
  peace?: { kind: NonNullable<Battle['peace']>['kind']; cost?: number; text: string };
  gearEnd?: Battle['gearEnd'];
  text?: string;
  /** 세계에서 입은 상처 × 판의 몸통 */
  ratio: number;
}

/** 적마다의 결과 (1번 칸부터) */
function foeEnds(b: Battle): FoeEnd[] {
  return b.pack.map((p, i) => ({
    over: p.out ?? b.over,
    profile: p.foe,
    king: p.king,
    peace: p.peace,
    gearEnd: p.gearEnd,
    text: p.outText,
    ratio: packHealthRatio(b, i),
  }));
}

/** 몸·기력·긴장·오른팔·물건·결과를 세계에 적는다 (화면 없이 테스트에서도 부른다) */
export function applyDuel(b: Battle, foe: Unit, start: DuelStart, ally: Npc | null = null, pack: Unit[] = [], beast: Foe | null = null, more: Npc[] = []) {
  const h = b.hero;
  // 몸: 대치 전투 숫자를 세계 크기로 되돌린다. 0이 된 팔은 잃은 것이다(지도 전투와 같다). 굳은 부위는 다치지 않는다
  for (const n of writeBackBody(h.parts, P.body, b.over !== 'lose', start.friendArm, !!h.severedLegs, P.x * 100 + P.y)) log(`${J(n, '이', '가')} 떨어져 나갔다. 다시는 돌아오지 않는다.`);
  if (b.harden) {
    for (const arm of b.harden.completed) {
      const part = LIMB_SLOTS[arm];
      (P.body.trans ??= {})[part] = true;
      log(`${J(part, '이', '가')} ${J(b.harden.material, '으로', '로')} 굳었다.`);
    }
  }
  // 동료(2~4번 칸): 문턱에서 쓰러졌으면 죽는다(지도 전투에서 문턱을 넘은 것과 같다). 버텼으면 다친 몸 그대로 일과로 돌아간다
  const mates: [Npc, Mate | null][] = ally ? [[ally, mateOf(b, 'ally')], ...more.map((n, i) => [n, b.more[i] ?? null] as [Npc, Mate | null])] : [];
  for (const [n, m] of mates) {
    if (!m) continue;
    if (m.state.down) npcDie(n, `${b.foe.name}에게 당해`, true); // 곁에서 함께 싸웠으니 주인공이 본다
    else {
      for (const part of writeBackBody(m.state.parts, n.body, true, false, !!m.state.severedLegs, n.id)) log(`${who(n)}의 ${J(part, '이', '가')} 떨어져 나갔다.`);
      n.key = null;
      n.path = [];
    }
    // 쓴 사흘 이슬 (팔찌는 지도 전투처럼 마을 사람 것은 닳지 않는다)
    if (m.relics?.dew !== undefined) n.dew = Math.max(0, m.relics.dew);
    // 한 번 쓰면 없어지는 유물 (연방에서 돌아온 반 친구의 약점 자·방벽 유리판·천리 신발)
    const held = n.item ? ITEM_RELIC[n.item] : undefined;
    if (held && (m.relics?.[held] ?? 1) <= 0) n.item = undefined;
  }
  // 돌고래 동료: 문턱에서 쓰러졌으면 죽어 물에서 사라지고, 버텼으면 남은 부위 체력 비율만큼 세계 체력으로 돌아간다
  if (beast && b.ally && !ally) {
    if (b.ally.down) {
      log(`${J(beast.name, '이', '가')} 쓰러진다.`);
      G.foes = G.foes.filter((x) => x !== beast);
      if (G.sel === beast) G.sel = null;
    } else {
      const parts = Object.values(b.ally.parts);
      const ratio = parts.reduce((s, p) => s + Math.max(0, p.hp), 0) / parts.reduce((s, p) => s + p.max, 0);
      beast.hp = Math.max(1, Math.min(beast.max, Math.round(beast.max * ratio)));
    }
  }
  // 기력·긴장·오른팔
  P.stamina = Math.max(0, Math.min(MAX_STAMINA, Math.round((h.stamina / 100) * MAX_STAMINA)));
  P.stress = Math.max(0, Math.min(200, (P.stress || 0) + (h.stress - start.stress)));
  if (P.stress < 100) P.affl = null;
  if (P.arm && b.arm) P.arm.hunger = b.arm.hunger;
  // 쓴 물건
  const ends = foeEnds(b);
  for (const e of ends) if (e.peace?.kind === 'silver') G.money -= e.peace.cost ?? 0;
  for (const p of b.pack) for (const id of p.parley?.spentFoods ?? []) removeItem(P.inv, id, 1);
  if (b.scare && isFoeUnit(foe) && b.scare.attempts > (foe.scares ?? 0)) foe.scares = b.scare.attempts;
  for (let used = start.food - h.food; used > 0; used--) {
    const id = (b.foe.id === 'twisted' ? negotiateFoodsInBag() : baitInBag())[0];
    if (!id) break;
    removeItem(P.inv, id, 1);
  }
  if (start.bandage > h.bandage) removeItem(P.inv, 'cloth', start.bandage - h.bandage);
  P.bracelet = Math.max(0, (P.bracelet || 0) - (start.bracelet - h.bracelet));
  if (start.wand > h.wand) P.wand = Math.max(0, (P.wand || 0) - (start.wand - h.wand));
  if (b.gear) {
    const used = (id: 'dew' | 'soap' | 'rubberBand') => Math.max(0, (start.relics?.[id] ?? 0) - (b.gear!.relics[id] ?? 0));
    if (used('dew')) G.pdew -= used('dew');
    if (used('soap')) P.soap = (P.soap ?? 0) - used('soap');
    if (used('rubberBand')) P.rubberBand = (P.rubberBand ?? 0) - used('rubberBand');
    // 팔 의수 탄: 쏜 만큼 가방에서 뺀다 (닳은 내구도는 아래 의수 줄에서 함께 돌려준다)
    for (const kind of SHOT_LIMBS) {
      const fired = Math.max(0, (start.ammo?.[kind] ?? 0) - (b.gear.ammo[kind] ?? 0));
      if (fired) removeShotAmmo(kind, fired);
    }
    if (b.gear.loud) cannonNoise();
    for (const limb of b.gear.limbs) {
      const part = LIMB_SLOTS[limb.slot];
      const l = wornOn(part);
      if (!l || l.id !== limb.kind) continue;
      wearDown(l, Math.max(0, l.dur - limb.dur));
      if (limb.broken && breakLimbAt(part)) log(`${part}의 ${J(limb.name, '이', '가')} 맞아 부서졌다.`);
    }
  }
  // 결과: 적마다 (무리면 1번 칸부터 차례로). 쓰러뜨린 적의 전리품은 지도 전투처럼 한 번에 거둔다
  const foes = [foe, ...pack];
  const kills: Foe[] = [];
  ends.forEach((e, i) => {
    const f = foes[i];
    if (!f) return;
    if (!isFoeUnit(f)) {
      const survivors = [
        ...mates.filter(([, m]) => m && !m.state.down).map(([n]) => n),
        ...ends.flatMap((e2, j) => {
          const u2 = foes[j];
          return u2 && u2 !== f && !isFoeUnit(u2) && e2.over !== 'win' && e2.over !== 'calm' && e2.over !== 'fled' ? [u2] : [];
        }),
      ];
      applyPerson(e, f, (w) => (w === 'ally' ? ally : w === 'ally2' ? more[0] ?? null : w === 'ally3' ? more[1] ?? null : null), survivors);
      return;
    }
    if (e.over === 'subdued' && e.gearEnd) {
      f.hp = Math.min(f.hp, Math.max(1, Math.ceil(f.max * e.ratio)));
      if (e.profile.charges !== undefined) f.charges = Math.max(0, e.king.charges);
      if (e.gearEnd === 'dew' && !e.profile.surrenders) {
        // 지도에서 사흘 이슬을 뿌렸을 때와 같은 잠 (player/actions.ts throwDew)
        f.sleep = 300;
        f.provoked = true;
      }
      log(`${J(f.name, '이', '가')} ${e.gearEnd === 'dew' ? '이슬을 맞고 잠든다' : e.gearEnd === 'soap' ? '힘이 빠져 주저앉는다' : '고무줄에 묶여 움직임을 멈춘다'}.`);
    } else if (e.profile.id === 'forestKing') applyForestKing(b.over, f);
    else if (applyOther(e, f, foes.length > 1)) kills.push(f);
  });
  tallyFoes(foes, ends, kills, b.foe.name, b.over === 'lose');
}

/** 적마다의 결과를 적은 뒤: 연대기, 한 번에 거두는 전리품, 달아난 자리 */
export function tallyFoes(foes: Unit[], ends: FoeEnd[], kills: Foe[], foeName: string, lost: boolean) {
  const foe = foes[0];
  // 인생 연대기: 진 싸움, 숲의 왕과 뒤틀린 자를 쓰러뜨린 싸움은 늘, 다른 짐승·도적은 처음 한 번만
  if (lost) addLifeMoment({ kind: 'fight', text: `${foeName}에게 쓰러졌다.` });
  ends.forEach((e, i) => {
    const f = foes[i];
    if (e.over !== 'win' || !f || !isFoeUnit(f)) return;
    const big = e.profile.id === 'forestKing' || e.profile.id === 'twisted';
    addLifeMoment({ kind: 'fight', key: big ? undefined : `win:${e.profile.id}`, text: `${big ? '' : '처음으로 '}${J(f.name, '을', '를')} 쓰러뜨렸다.` });
  });
  if (kills.length) {
    const loot = claimKills(kills); // 지도 전투와 같은 전리품·길목 위기 풀림
    if (loot.length) playSfx('coin');
    if (foes.length === 1) log(`${J(isFoeUnit(foe) ? foe.name : who(foe), '이', '가')} 쓰러졌다.${loot.length ? ` 얻은 것: ${loot.join(', ')}.` : ''}`);
    else if (loot.length) log(`얻은 것: ${loot.join(', ')}.`);
  }
  if (!lost && ends.some((e, i) => e.over === 'fled' && e.profile.id !== 'forestKing' && foes[i])) {
    stepAway(foe);
    log(`${foeName}에게서 달아났다. 더 쫓아오지 않는다.`);
  }
}

/** 대치 전투에서 쏜 탄만 뺀다 (내구도는 판의 의수 값으로 따로 돌려준다) */
function removeShotAmmo(kind: ShotLimb, n: number) {
  removeItem(P.inv, LIMB_SHOTS[kind].ammo, n);
}

/** 생포 처분 창에 넘길 최소한의 전투원 (pacify.ts는 isFoe·ref·name·dead·fled만 본다) */
const capturedFighter = (foe: Foe) => ({ isFoe: true, ref: foe, name: foe.name, dead: false, fled: false }) as unknown as Fighter;
const capturedNpcFighter = (npc: Npc) => ({ isFoe: false, ref: npc, name: who(npc), dead: false, fled: false }) as unknown as Fighter;

/** 마을 사람 한 명의 대치 전투 결과를 세계에 적는다 */
function applyPerson(e: FoeEnd, n: Npc, mateNpc: (w: string) => Npc | null, survivors: Npc[]) {
  const dead = e.over === 'win';
  const lost = writeBackBody(e.king.parts, n.body, !dead);
  for (const partName of lost) log(`${who(n)}의 ${J(partName, '이', '가')} 떨어져 나갔다.`);
  const killer = e.king.killer;
  personFate(e, n, killer === 'bleed' ? null : (killer && killer !== 'hero' && mateNpc(killer)) || 'hero', survivors);
}

/** 마을 사람 한 명이 죽었거나, 사로잡혔거나, 물러난 결과. 몸은 부르는 쪽이 먼저 적는다. killer: 쓰러뜨린 사람 (피를 흘리다 죽었으면 null) */
export function personFate(e: FoeEnd, n: Npc, killer: Npc | 'hero' | null, survivors: Npc[]) {
  const name = who(n);
  if (e.over === 'win') {
    const src = !killer
      ? null
      : killer !== 'hero'
        ? ({ isFoe: false, isP: false, ref: killer, name: who(killer), dead: false, fled: false } as unknown as Fighter)
        : ({ isFoe: false, isP: true, ref: P, name: pname(), dead: false, fled: false } as unknown as Fighter);
    personDied(capturedNpcFighter(n), src, survivors, true);
    P.stress = Math.min(200, (P.stress || 0) + 25);
    return;
  }
  n.key = null;
  n.path = [];
  if (e.over === 'subdued') {
    if (e.gearEnd) {
      log(`${J(name, '이', '가')} ${e.gearEnd === 'dew' ? '이슬을 맞고 잠든다' : e.gearEnd === 'soap' ? '힘이 빠져 주저앉는다' : '고무줄에 묶여 움직임을 멈춘다'}.`);
    } else {
      log(`${J(name, '이', '가')} 힘을 낮춘 타격에 정신을 잃고 쓰러진다. 목숨은 붙어 있다.`);
    }
    return;
  }
  if (e.over === 'calm' && e.peace) {
    n.attitude = '중립';
    addBond(n, 3);
    log(e.peace.text);
    return;
  }
  if ((e.over === 'fled' || e.over === 'lose' || e.over === 'twist') && n.attitude === '적대') {
    n.attitude = '경계';
  }
}

/**
 * 곰·도적·짐승·뒤틀린 자 하나의 결과. 쓰러뜨렸으면 true (전리품은 applyDuel이 한 번에 거둔다).
 * 무리(many)에서 쓰러진 적은 저마다 한 줄씩 남긴다. 달아난 자리와 그 문장은 applyDuel이 한 번만 남긴다
 */
export function applyOther(e: FoeEnd, foe: Foe, many: boolean): boolean {
  const p = e.profile;
  if (p.id === 'twisted' && (e.over === 'calm' || e.over === 'fled' || e.over === 'lose' || e.over === 'twist')) {
    const torso = e.king.parts.torso;
    foe.hp = Math.min(foe.hp, Math.max(1, Math.ceil(foe.max * torso.hp / torso.max)));
  }
  // 쏘고 남은 번개 (이기면 지팡이째 챙기고, 항복·도망이면 도적이 들고 간다)
  if (p.charges !== undefined) foe.charges = Math.max(0, e.king.charges);
  if (e.over === 'calm' && e.peace) {
    foe.hp = Math.min(foe.hp, Math.max(1, Math.ceil(foe.max * e.ratio)));
    if (e.peace.kind === 'scare') wildlifeScared(foe);
    else banditSurrendered(foe);
    log(e.peace.text);
    return false;
  }
  switch (e.over) {
    case 'win':
      G.foes = G.foes.filter((x) => x !== foe);
      if (G.sel === foe) G.sel = null;
      if (many) log(`${J(foe.name, '이', '가')} 쓰러졌다.`);
      return true;
    case 'subdued':
      foe.hp = 1;
      if (p.id === 'twisted') {
        log(`${J(foe.name, '이', '가')} 힘을 조절한 타격에 정신을 잃고 쓰러진다.`);
        break;
      }
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, 120);
      log(`${J(foe.name, '이', '가')} 쓰러져 숨만 쉰다. 죽이지는 않았다.`);
      break;
    case 'calm':
      if (p.id === 'twisted') {
        twistedFed(foe);
        log(p.texts.calmFeed);
      } else if (p.id === 'bandit' || p.id === 'wandBandit') {
        banditSurrendered(foe);
        log(p.id === 'bandit' ? `${J(foe.name, '이', '가')} 칼을 내려놓고 뒷걸음질한다. 길 밖으로 달아난다.` : `${J(foe.name, '이', '가')} 지팡이를 끌어안고 뒷걸음질한다. 길 밖으로 달아난다.`);
      } else if (p.texts.runOff && (!p.hungry || e.text === p.texts.runOff)) {
        // 독사·큰사슴·들개: 크게 다쳐 스스로 달아났다. 한동안 덤비지 않는다
        wildlifeFed(foe);
        log(p.texts.runOff);
      } else {
        wildlifeFed(foe);
        log(`${J(foe.name, '이', '가')} 먹이를 물고 돌아선다. 덤불 속으로 사라진다.`);
      }
      break;
    case 'fled':
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, 20);
      break;
    default:
      break;
  }
  return false;
}

/** 숲의 왕 판의 결과 */
export function applyForestKing(over: Outcome | null, foe: Foe) {
  switch (over) {
    case 'win':
      G.foes = G.foes.filter((x) => x !== foe);
      if (G.sel === foe) G.sel = null;
      addStoryItem(P.inv, FOREST_KING_CORE, 1);
      forestKingFell();
      playSfx('coin');
      log('숲의 왕이 무너진다. 이끼 낀 갑옷 속에서 주먹만 한 핵이 굴러 나온다. 다른 핵보다 무겁고, 아직 따뜻하다.');
      break;
    case 'subdued':
      foe.hp = 1;
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, 120);
      log('숲의 왕이 무릎을 꿇고 쓰러진다. 돌 틈으로 숨만 오간다. 핵은 몸속에 그대로 있다.');
      break;
    case 'calm':
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, 60);
      log('숲의 왕이 고기를 끌어안고 바위 그늘로 물러난다. 먹는 동안 이쪽을 보지 않는다.');
      break;
    case 'fled':
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, 20);
      stepAway(foe);
      log('바위산 계단을 굴러 내려왔다. 위에서 돌 부딪는 소리가 멎는다.');
      break;
    default:
      break;
  }
}

/** 달아난 자리: 상대로부터 가장 먼 쪽으로 네 걸음 (지도 전투의 달아나기와 같다) */
function stepAway(foe: { x: number; y: number }) {
  for (let k = 0; k < 4; k++) {
    let best: [number, number] | null = null;
    let bd = -1;
    for (const [dx, dy] of D8) {
      const x = P.x + dx;
      const y = P.y + dy;
      if (!pass(x, y) || unitAt(x, y, P)) continue;
      const dd = cheb({ x, y }, foe);
      if (dd > bd) {
        bd = dd;
        best = [x, y];
      }
    }
    if (best) {
      P.x = best[0];
      P.y = best[1];
    }
  }
}
