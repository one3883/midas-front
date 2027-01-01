// 전투 모드 (지도 위 칸 이동, SRPG식).
//
// 전투는 startCombat(참가자, 이유) 하나로 시작한다. 부르는 곳:
//   - 발견: 적대 유닛이 주인공 일행을 봤을 때 (units/awareness.ts checkDiscovery)
//   - 선제공격: 플레이어가 먼저 때렸을 때 (player/actions.ts playerAttack)
//              상대가 플레이어를 못 봤으면(등 뒤, 잠듦) 기습 → 첫 라운드에 행동하지 못한다
//   - 대화: 대화 선택지 결과로 (아직 부르는 곳 없음. 대화에서 startCombat([상대], '대화')만 부르면 된다)
//
// 흐름
//   startCombat: 근처 8칸 안의 같은 편이 합류 → 이니셔티브(속도 + 주사위 1~6) 순서
//   nextTurn: 차례가 오면 이동(최대 move칸) + 행동 1번. 행동하면 차례가 끝난다
//   한쪽이 전멸(또는 달아남)하면 endCombat → 탐험으로 돌아간다
// 전투 중에는 G.paused = true라서 세계 시간이 멈춘다.

import { gainStamina } from '../player/stamina';
import { DINNER, famish } from '../player/hunger';
import { rungOf } from './firstLadder';
import { endFieldBattle, foeFieldBattle, npcFieldBattle } from './fieldRow';
import { rememberPlayerFight } from '../village/playerGrudge';
import { J } from '../core/korean';
import { R, chance, rint } from '../core/random';
import { G, glowers } from '../core/state';
import { finishTurn } from '../core/turn';
import { START_YEAR, calOf, dayOf } from '../core/time';
import type { Body, Foe, Npc, Person, RGB, Thought } from '../core/types';
import { H, I, W, pass, tile } from '../map/map';
import { LAKE } from '../map/tiles';
import { D8, cheb } from '../map/path';
import { addDecal } from '../map/traces';
import { dropCarriedCorpse } from '../map/corpses';
import { ITEM_NAMES } from '../player/inventory';
import { grantHuntedForestCore, forestKingFell } from '../units/forestKing';
import { restoreHuntKill } from '../prologue/restore';
import { P, pMonster, pname } from '../player/player';
import { leftArmAttackMul } from '../player/limbLoss';
import { creatorAttackMul, creatorOn } from '../player/creatorMode';
import { resolveSupplyCrisis } from '../rules/trade';
import { transformChance, twistPlayer } from '../player/transform';
import { render } from '../render/render';
import { die } from '../ui/endings';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { stopObserve } from '../ui/observe';
import { noteRecent } from '../village/recent';
import { rumor, rumorOf } from '../village/rumor';
import { recordCombatEncounter } from '../village/lifeStories';
import { smallGame } from '../units/unnoticed';
import { type Unit, allUnits, attitudeOf, canSee, face, factionOf, isFoeUnit, partyMembers } from '../units/awareness';
import { hurt, legSlow, lostParts } from '../units/body';
import { LIMBS, breakLimbAt, holdingIronLeg, limbTargets, springMoveBonus, wearDown, type LimbId } from '../player/limbs';
import { spendRelic } from '../player/relicUse';
import { wearRelic } from '../rules/relicWear';
import { missingLegs } from '../player/limbLoss';
import { equipped } from '../player/relics';
import { plainMat } from '../rules/materials';
import { FIGHTERS, MAT_COLOR, crimeHook, family, npcDie, who } from '../units/people';
import { IRON_KNIGHT } from '../units/dialogue';
import { addBond } from '../units/relations';
import { combatClock } from '../world';
import { aiTurn } from './ai';
import { burst, clearCombatEffects, impact, startSwing } from './effects';
import { type Attack, defaultMelee } from './attacks';
import { unitAt, walkable } from './grid';
import { equipRelic } from '../player/relics';
import { aimAttack } from './combatInput';
import { handleCapturedEnemies, isHumanEnemy } from './pacify';
import { receive } from '../player/pickup';
import { forestKingWon } from '../village/questBoard';
import { takeSpoils, type SpoilSay } from '../village/bodySpoils';
import { postLoot } from '../village/southwestPosts';
import { roadPackById } from '../map/southwestRoadPacks';
import { seedDropOf } from '../rules/seedDrops';
import { MAX_MATES, duelAllies, duelBeastAlly, duelOpen, duelPack, duelTarget, joinFieldDuel, startDuel } from './duel';
import { LIMB_HOOK, LIMB_SHIELD, SHOT_COOL, SHOT_LIMBS, type ShotLimb } from '../battle/gear';
import { cannonNoise, shieldTakes, spendShots, wornArmLimb } from './limbArms';
import { isSchoolmate, schoolmateFight } from '../prologue/schoolmate';
import { armorBonus } from '../rules/weapons';
import { gratitudeObserver, isDebtThought, PLAYER_ID, thoughtsAbout } from '../units/thoughts';
import { addChronicle } from '../village/chronicle';
import { privateParticipant } from '../village/secrets';

export type CombatReason = '발견' | '선제공격' | '대화' | '대본';

/** 전투가 끝난 까닭. down = 죽지 않는 판에서 쓰러짐, escape = 탈출 칸 도착 */
export type CombatResult = 'win' | 'defeat' | 'flee' | 'twist' | 'down' | 'escape';

/** 이기는 조건: 적 전멸 / N라운드 버티기 / 이 칸에 도착하기 */
export type CombatGoal = { kind: 'kill' } | { kind: 'survive'; rounds: number } | { kind: 'reach'; x: number; y: number };

/**
 * 대본 전투(프롤로그 같은 정해진 판)의 규칙.
 * 이 값을 주면 근처 사람이 저절로 끼어들지 않고, 정해 둔 참가자끼리만 싸운다.
 */
export interface ScriptOpts {
  noTwist?: boolean; // 플레이어의 변환이 실수로 뒤틀리지 않는다 (프롤로그 5장)
  allies?: Unit[]; // 플레이어 편으로 함께 싸울 유닛 (없으면 혼자)
  goal?: CombatGoal; // 없으면 적 전멸
  noDeath?: boolean; // 쓰러져도(죽음의 문턱) 죽지 않고 'down'으로 끝난다
  noFlee?: boolean; // 도망치기 버튼을 없앤다
  noHurt?: boolean; // 주인공이 맞아도 몸이 닳지 않는다
  onLow?: () => void; // 주인공이 처음으로 크게 다친 순간 한 번 (프롤로그 5장: 오른팔이 깨어난다)
  lowFired?: boolean; // onLow를 이미 불렀는지 (combat.ts가 적는다)
  onEnd?: (res: CombatResult) => void; // 끝난 뒤 다음 장면을 이어 붙이는 곳
}

export const JOIN_RANGE = 8; // 이 거리 안의 같은 편이 함께 싸운다
const MAX_ENEMY = 6;
const MAX_ALLY = 4;

/** 전투에 선 한 명 */
export interface Fighter {
  relicUsed?: string[];
  drank?: true; // 갈증의 낫이 피를 마셨다. 싸움이 끝나면 배고프다
  ref: Person | Foe; // 지도 위의 원래 대상 (위치·체력은 여기 그대로 있다)
  side: 'p' | 'e'; // p = 우리 편, e = 적
  isP: boolean;
  isFoe: boolean;
  name: string;
  init: number; // 이니셔티브 (클수록 먼저)
  speed: number;
  moveMax: number; // 한 차례에 걸을 수 있는 칸 수
  dodge: number;
  armor: number;
  status: { bleed: { d: number; n: number }[]; stun: number; sleep: number; guard: number; bound: number; subdued?: boolean };
  surprised: boolean; // 기습당함 → 첫 라운드 쉰다
  door: boolean; // 죽음의 문턱
  dead: boolean;
  fled: boolean;
  glowed?: boolean;
  killer?: string;
  charge: Charge | null; // 변환을 모으는 중 (서툰 자: 한 차례 빛난 뒤 다음 차례에 들어간다)
  limbCool?: Partial<Record<ShotLimb, number>>; // 팔 의수 장전: 쏜 바로 다음 제 차례는 못 쏜다 (combat/limbArms.ts)
}

/**
 * 모으는 중인 변환.
 * 공격이면 atk/tgt, 팔 굳히기면 arm. due = 이번 차례가 터뜨릴 차례 (안 쓰면 흩어진다)
 */
export interface Charge {
  atk?: Attack;
  tgt?: Fighter;
  arm?: '왼팔' | '오른팔';
  due: boolean;
}

interface Combat {
  fighters: Fighter[];
  order: Fighter[]; // 이니셔티브 순서
  idx: number; // order에서 지금 차례 번호
  round: number;
  reason: CombatReason;
  turn: Fighter | null;
  movesLeft: number; // 지금 차례에 남은 걸음
  pending: Attack | null; // 플레이어가 고른 공격 (대상 고르는 중)
  busy: boolean; // 움직이는 그림을 보여주는 중 (입력을 받지 않는다)
  log: string[];
  ended: boolean;
  pc: Fighter; // 플레이어
  kills: Foe[]; // 쓰러뜨린 적 (전리품 계산용)
  script: ScriptOpts | null; // 대본 전투면 그 규칙
  settleGratitude?: () => void;
  inspected?: Fighter | null; // 전투 중 인물 기록으로 확인 중인 전투원
}

/** (x, y)가 호수 물인지 (헤엄치는 칸) */
const inLakeTile = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && tile[I(x, y)] === LAKE;

/** 지금 진행 중인 전투 (없으면 null) */
export let CB: Combat | null = null;

// ───────── 전투원 만들기 ─────────

/** 적 종류별 [속도, 이동, 회피] */
const FOE_STATS: Record<Foe['kind'], [number, number, number]> = {
  dog: [7, 6, 15],
  bandit: [5, 4, 10],
  wandbandit: [5, 4, 10],
  tw: [3, 3, 5],
  beast: [6, 5, 10],
  sixleg: [8, 6, 15],
  bear: [4, 4, 5],
  snake: [8, 5, 20],
  moose: [5, 5, 10],
  fox: [8, 6, 22],
  badger: [5, 4, 10],
  squirrel: [9, 6, 28],
  // 호수 생물 (units/lakeLife.ts). 큰문어 다리는 제자리에서 휘두르기만 한다
  shark: [7, 5, 12],
  kraken: [3, 1, 0],
  tentacle: [6, 0, 5],
  frogfolk: [7, 4, 18],
  dolphin: [8, 6, 25],
  otter: [8, 5, 25],
};

export function mkFighter(ref: Person | Foe, side: 'p' | 'e'): Fighter {
  const isP = ref === P;
  const isFoe = !isP && 'kind' in ref;
  const f: Fighter = {
    ref, side, isP, isFoe, name: '', init: 0, speed: 0, moveMax: 0, dodge: 0, armor: 0,
    status: { bleed: [], stun: 0, sleep: 0, guard: 0, bound: 0 },
    surprised: false, door: false, dead: false, fled: false, charge: null,
  };
  if (isFoe) {
    const r = ref as Foe;
    const [sp, mv, dg] = FOE_STATS[r.kind];
    f.name = r.origin ? `${J(r.origin, '이었던', '였던')} 것` : r.name;
    f.speed = sp;
    f.moveMax = r.move ?? mv;
    f.dodge = dg;
    f.armor = r.armor || 0;
    if (r.sleep > 0) f.status.sleep = 3;
  } else {
    const p = ref as Person;
    // 주인공은 다리 의수를 낀 다리를 잃은 다리로 치지 않는다 (player/limbLoss.ts missingLegs)
    const slow = isP ? missingLegs(P) : legSlow(p.body);
    const npc = !isP ? (p as Npc) : null;
    const elite = !!npc && (npc.job === '기사' || npc.job === '경비대장' || npc.name === IRON_KNIGHT);
    const guard = !!npc && !elite && FIGHTERS.includes(npc.job);
    f.name = isP ? pname() : who(p);
    f.speed = (isP ? 5 : elite ? 7 : guard ? 5 : 4) - slow * 2;
    f.moveMax = Math.max(1, (elite ? 5 : 4) - slow);
    f.dodge = Math.max(0, (isP ? 12 : elite ? 18 : guard ? 10 : 5) - slow * 6);
    if (isP) f.moveMax += springMoveBonus(); // 용수철 다리 +1칸
    if (isP && P.skyCloak && equipped('skyCloak')) {
      f.speed += 2;
      f.moveMax += 2;
      f.dodge += 25;
    }
    f.armor = isP && pMonster() ? 2 : elite ? (npc!.job === '경비대장' ? 2 : 3) : guard ? (npc!.job === '숲 사냥꾼' ? 0 : 1) : 0;
    if (isP && P.story === 'ch1') {
      // 프롤로그 1장의 장군: 노련한 능력자의 몸
      f.speed = 9;
      f.moveMax = 5;
      f.dodge = 25;
      f.armor = 2;
    }
    // 입은 방어구 (rules/weapons.ts, [내 정보] 장비 칸): 괴물 몸·프롤로그 1장 장군 몸에는 입지 않는다
    if (isP && !pMonster() && P.story !== 'ch1') {
      const ab = armorBonus(P);
      f.armor += ab.armor;
      f.dodge = Math.max(0, f.dodge + ab.dodge);
      f.moveMax = Math.max(1, f.moveMax + ab.moveMax);
    }
  }
  return f;
}

/** 곁을 따라 걷는 동료(프롤로그 클라라의 반 친구 prologue/classmate.ts, 본편 반 친구 village/classmateCompanion.ts, 길잡이의 동창 prologue/schoolmate.ts) */
export function isCompanion(u: Npc): boolean {
  return (!!u.plannedClassmate || u.mateDay === dayOf() || isSchoolmate(u)) && !!u.follow && u.attitude === '우호';
}

/** 싸울 수 있는 유닛인지 (마을 사람은 싸울 줄 아는 직업이고 크게 다치지 않아야 한다) */
export function canFight(u: Unit): boolean {
  if (isFoeUnit(u)) return u.hp > 0;
  // 곁을 따라 걷는 동료도 싸울 줄 몰라도 함께 선다
  const companion = isCompanion(u);
  return (FIGHTERS.includes(u.job) || u.name === IRON_KNIGHT || companion || !!u.loner) && u.body.몸통.hp > 4 && lostParts(u.body).length < 2 && !u.fugitive && u.key !== 'jail';
}

// ───────── 전투 시작 ─────────

/** 주인공에게 진 빚이 이만큼이면 중립 주민이 주인공 편으로 싸움에 끼어든다 */
export const COMBAT_ALLY_DEBT = 35;
/** 초반 동료 제한(반 친구·경비병만 합류)이 풀리는 해: 프롤로그(412년) + 본편 첫 해(413년) 뒤인 414년부터 모든 마을 사람이 동료로 선다 */
export const EARLY_ALLY_END_YEAR = START_YEAR + 2;

/** 지금은 초반(프롤로그 + 본편 첫 해)이라 반 친구·경비병만 동료로 싸움에 끼는 시기인가 */
export function earlyAllyOnly(day = dayOf()): boolean {
  return calOf(day).year < EARLY_ALLY_END_YEAR;
}

/** 반 친구인가 (프롤로그 동료 · 본편 동료 · 같은 반 학생 전부) */
export function isClassmateAlly(n: Npc): boolean {
  return !!n.plannedClassmate || n.mateDay === dayOf() || isSchoolmate(n) || G.students.includes(n);
}

/** 초반에 동료로 설 수 있는 사람인가: 반 친구 또는 경비병('경비병'·'경비대장') */
export function isEarlyAlly(n: Npc): boolean {
  return isClassmateAlly(n) || n.job === '경비병' || n.job === '경비대장';
}

function gratitudeForCombat(n: Npc, enemies: Unit[]): Thought | undefined {
  if (P.gone || pMonster() || (P.wantedLevel ?? 0) >= 2 || attitudeOf(n) !== '중립' || privateParticipant(n.id)) return;
  const day = dayOf();
  const towardsPlayer = thoughtsAbout(n.thoughts ?? [], PLAYER_ID, day);
  if (towardsPlayer.owe < COMBAT_ALLY_DEBT || towardsPlayer.owe + towardsPlayer.sum < COMBAT_ALLY_DEBT) return;
  if (enemies.some((u) => !isFoeUnit(u) && (u.home === n.home ||
    thoughtsAbout(n.thoughts ?? [], u.id, day).owe >= COMBAT_ALLY_DEBT))) return;
  return towardsPlayer.strongestDebt;
}

/** 이 싸움에 함께 설 적 편과 우리 편. 합류할 까닭을 읽기만 한다. */
export function combatSides(participants: Unit[], script?: ScriptOpts) {
  const near = (u: Unit, list: { x: number; y: number }[]) => list.some((m) => cheb(u, m) <= JOIN_RANGE);
  // 대본 전투면 아무도 끼어들지 않는다 (합류 후보를 비운다)
  const byDist = script ? [] : allUnits().sort((a, b) => cheb(a, P) - cheb(b, P)); // 가까운 순서로 합류

  // 1) 적 편: 처음 참가자 근처 8칸 안의 같은 편
  const enemies: Unit[] = [...participants];
  const road = participants.some((u) => isFoeUnit(u) && roadPackById(u.post));
  const factions = new Set(participants.map(factionOf));
  const villageFight = factions.has('village'); // 마을 사람과 싸우면 마을 경비가 끼어든다
  for (const u of byDist) {
    if (road || (isFoeUnit(u) && roadPackById(u.post))) continue;
    if (enemies.length >= MAX_ENEMY) break;
    if (enemies.includes(u) || smallGame(u) || !canFight(u) || !factions.has(factionOf(u))) continue;
    if (!near(u, participants)) continue;
    const a = attitudeOf(u);
    if (a === '우호') continue;
    if (!villageFight && a === '중립') continue;
    if (!isFoeUnit(u) && gratitudeForCombat(u, participants)) continue;
    enemies.push(u);
  }

  // 2) 우리 편: 플레이어나 처음 참가자 근처 8칸 안의 우호 유닛, 그리고 짐승·도적과 싸울 땐 마을 경비
  const allies: Unit[] = script?.allies ? [...script.allies] : [];
  const gratitude = new Map<Npc, Thought>();
  // 물속 싸움: 마을 사람은 헤엄치지 않으니 끼어들지 못하고, 돌고래는 주인공이 물에 있을 때만 곁에 선다
  const lakeFight = enemies.every((u) => isFoeUnit(u) && u.aquatic);
  const swimming = inLakeTile(P.x, P.y);
  const early = earlyAllyOnly();
  // 곁을 따르는 동료(셋까지)가 먼저 서고, 그때는 다른 반 친구가 끼지 않는다. 동료가 없으면 가까운 반 친구 한 사람만 선다.
  // 동료가 있으면 우리 편은 셋까지다 (duel.ts MAX_MATES)
  const mates = byDist.filter((u): u is Npc => !isFoeUnit(u) && isCompanion(u) && canFight(u) && near(u, [P, ...participants]));
  if (road) return { enemies, allies: [...allies, ...mates.slice(0, MAX_MATES)], gratitude };
  const maxAlly = mates.length ? MAX_MATES : MAX_ALLY;
  let classmateIn = false;
  for (const u of [...mates, ...byDist.filter((v) => !mates.includes(v as Npc))]) {
    if (allies.length >= maxAlly) break;
    if (enemies.includes(u) || !canFight(u)) continue;
    const classmate = !isFoeUnit(u) && isClassmateAlly(u);
    if (classmate && (mates.length ? !mates.includes(u) : classmateIn)) continue;
    if (!near(u, [P, ...participants])) continue;
    if (isFoeUnit(u) && u.aquatic && !swimming) continue;
    if (!isFoeUnit(u) && lakeFight) continue;
    // 초반(프롤로그 + 본편 첫 해)에는 반 친구와 경비병이 아닌 마을 사람을 싸움에서 뺀다 (docs/combat.md 8장 "4단계 균형")
    if (!isFoeUnit(u) && early && !isEarlyAlly(u) && !u.loner) continue;
    const a = attitudeOf(u);
    const guard = !isFoeUnit(u) && !villageFight && !pMonster() && a !== '적대';
    if (a === '우호' || guard) {
      allies.push(u);
      if (classmate) classmateIn = true;
    } else if (!isFoeUnit(u)) {
      const source = gratitudeForCombat(u, enemies);
      if (source) {
        allies.push(u);
        gratitude.set(u, source);
        if (classmate) classmateIn = true;
      }
    }
  }
  return { enemies, allies, gratitude };
}

function beginGratitude(allies: Unit[], gratitude: Map<Npc, Thought>): (() => void) | undefined {
  const repayments = allies.flatMap((u) => {
    if (isFoeUnit(u)) return [];
    const source = gratitude.get(u);
    if (!source) return [];
    const paid = new Set(u.thoughts?.filter((t) => isDebtThought(t) && t.targetId === PLAYER_ID));
    log(`마음의 빚을 떠올린 ${who(u)} — 싸움에 함께 선다.`);
    gratitudeObserver.record?.('combat');
    return [{ u, source, paid }];
  });
  if (!repayments.length) return;
  return () => {
    for (const { u, source, paid } of repayments) {
      u.thoughts = u.thoughts?.filter((t) => !paid.has(t));
      addChronicle({ kind: 'repay', tpl: 'repayCombat', roles: { actor: u.id }, text: `${u.name} 쪽에서 싸움에 나서 오래된 마음의 빚을 갚았다.`,
        who: [u.id], causeId: source.causeId ?? null, witnessed: true });
    }
  };
}

/**
 * 전투를 시작한다.
 * participants: 플레이어와 맞서는 쪽 유닛들 (처음 덤빈 / 처음 맞은 유닛)
 * reason: '발견' | '선제공격' | '대화' | '대본'
 * script: 대본 전투 규칙. 주면 참가자가 고정되고 이기는 조건이 바뀐다
 */
export function startCombat(participants: Unit[], reason: CombatReason, script?: ScriptOpts) {
  const first = participants[0];
  if (first && !script && smallGame(first)) return; // 오소리·다람쥐는 주인공과 싸우지 않는다
  const field = !script && reason === '선제공격' && participants.length === 1 && isFoeUnit(first) ? foeFieldBattle(first) : undefined;
  if (field && joinFieldDuel(field)) return;
  finishTurn(); // 나눠 돌던 턴을 끝내고 자리를 잡는다 (core/turn.ts)
  if (CB || duelOpen() || P.gone || G.dead || !participants.length) return;
  const fieldOf = (u: Unit) => isFoeUnit(u) ? foeFieldBattle(u) : npcFieldBattle(u);
  for (const u of participants) endFieldBattle(fieldOf(u));
  const { enemies, allies, gratitude } = combatSides(participants, script);
  for (const u of [...enemies, ...allies]) endFieldBattle(fieldOf(u));
  // 대열 전투로 넘기는 싸움 (대본과 주인공이 뒤틀린 몸일 때를 뺀 모두): 지도 칸 전투 대신 대열 전투 화면을 연다 (combat/duel.ts)
  const duelFoe = script ? null : duelTarget(participants);
  const tutorial = duelFoe && schoolmateFight(duelFoe); // 길잡이의 2대4 싸움. 다른 동료는 끼지 않는다
  if (tutorial) {
    startDuel(duelFoe, tutorial.mate, duelPack(duelFoe, { enemies }), undefined, tutorial.script);
    return;
  }
  if (duelFoe) {
    // 우리 편 사람은 셋까지 2~4번 칸에 선다 (docs/combat.md 8장 결정 4)
    const mates = duelAllies({ allies });
    const ally = mates[0] ?? null;
    // 사람 동료가 없으면 곁의 돌고래가 2번 칸에 선다 (물속 싸움)
    startDuel(duelFoe, ally, duelPack(duelFoe, { enemies }), ally ? beginGratitude(mates, gratitude) : undefined, undefined, ally ? null : duelBeastAlly({ allies }), mates.slice(1));
    return;
  }
  dropCarriedCorpse(true);

  // 3) 기습: 선제공격일 때, 주인공 일행을 못 보고 있던 적은 첫 라운드를 쉰다
  const party = partyMembers();
  const surprised = new Set<Unit>();
  if (reason === '선제공격') for (const u of enemies) if (!party.some((m) => canSee(u, m))) surprised.add(u);

  // 4) 적 편은 이제 적대
  for (const u of enemies) {
    if (isFoeUnit(u)) u.provoked = true;
    else u.attitude = '적대';
  }
  // 맞붙은 마을 사람과 식구는 이 싸움을 기억한다 (village/playerGrudge.ts). 대본 전투는 빼고
  if (!script) rememberPlayerFight(enemies.filter((u): u is Npc => !isFoeUnit(u)));

  // 5) 전투원과 이니셔티브 순서
  const pc = mkFighter(P, 'p');
  const fighters = [pc, ...allies.map((u) => mkFighter(u, 'p')), ...enemies.map((u) => mkFighter(u, 'e'))];
  for (const f of fighters) {
    f.init = f.speed + rint(1, 6) + (f.isP && P.tags?.includes('전투감각') ? 2 : 0); // 3장 #전투감각: 먼저 움직인다
    f.surprised = surprised.has(f.ref as Unit);
  }
  const order = fighters.slice().sort((a, b) => b.init - a.init);
  CB = { fighters, order, idx: -1, round: 1, reason, turn: null, movesLeft: 0, pending: null, busy: false, log: [], ended: false, pc, kills: [], script: script ?? null, inspected: null };
  CB.settleGratitude = beginGratitude(allies, gratitude);

  recordCombatEncounter(enemies.filter(isFoeUnit));

  G.paused = true;
  stopObserve();
  G.sel = null;
  G.inspected = null;

  const eNames = fighters.filter((f) => f.side === 'e').map((f) => f.name).join(', ');
  if (reason === '발견') blog(`들켰다. ${eNames} — 너를 발견했다. 전투가 시작된다.`);
  else if (reason === '선제공격') blog(`네가 먼저 덤벼든다. 상대: ${eNames}.`);
  else if (reason === '대화') blog(`말이 끊기고 칼이 뽑힌다. 상대: ${eNames}.`);
  else blog(`상대: ${eNames}.`);
  const goal = script?.goal;
  if (goal?.kind === 'survive') blog(`${goal.rounds}라운드를 버텨라.`);
  if (goal?.kind === 'reach') blog('표시된 칸까지 달아나라.');
  if (allies.length) blog(`${allies.map((u) => who(u as Person)).join(', ')} 곁에 선다.`);
  const sur = fighters.filter((f) => f.surprised);
  if (sur.length) blog(`기습이다! ${sur.map((f) => f.name).join(', ')} — 아직 너를 보지 못했다. 첫 라운드에 움직이지 못한다.`);
  blog(`순서: ${order.map((f) => `${f.name}(${f.init})`).join(' → ')}`);

  // 선제공격: 플레이어의 첫 일격은 순서와 상관없이 먼저 온다.
  // 바로 때리지 않고, 기본 공격으로 그 상대를 겨냥한 채 차례를 준다 (범위를 보고 [확인]. 걷기는 없다)
  if (reason === '선제공격') {
    const t = CB.fighters.find((f) => f.ref === participants[0]);
    const atk = defaultMelee(pc);
    if (t && atk && cheb(P, t.ref) <= 1) {
      blog('먼저 칠 틈이 생겼다. 범위를 보고 [확인]을 누른다.');
      CB.turn = pc;
      CB.movesLeft = 0;
      aimAttack(atk, { x: t.ref.x, y: t.ref.y });
      return; // 플레이어가 쓰거나 넘기면 endTurn → nextTurn으로 원래 순서가 시작된다
    }
  }
  render();
  setTimeout(nextTurn, 500);
}

// ───────── 도우미 ─────────

/** 전투 기록 (최근 몇 줄은 전투 칸에, 전부는 아래 기록창에) */
export function blog(t: string) {
  if (CB) {
    CB.log.push(t);
    if (CB.log.length > 4) CB.log.shift();
  }
  log(t);
}

export const aliveOf = (side: 'p' | 'e') => (CB ? CB.fighters.filter((f) => f.side === side && !f.dead && !f.fled && !f.status.subdued && f.status.bound <= 0) : []);
export const opponents = (f: Fighter) => aliveOf(f.side === 'p' ? 'e' : 'p');
export const fighterAt = (x: number, y: number) => CB?.fighters.find((f) => !f.dead && !f.fled && !f.status.subdued && f.ref.x === x && f.ref.y === y);
export const isPlayerTurn = () => !!CB && !CB.ended && !CB.busy && CB.turn === CB.pc;

/** 체력 비율 (AI가 약한 상대를 고를 때) */
export const hpRatio = (f: Fighter) => {
  if (f.isFoe) {
    const r = f.ref as Foe;
    return r.hp / r.max;
  }
  const b = (f.ref as Person).body;
  return b.몸통.hp / b.몸통.max;
};

// ───────── 변환의 빛 (58번: 서툰 자는 오래, 숙련자는 잠깐) ─────────

/** 변환을 한순간에 끝내는 숙련자인지. 플레이어는 3단계부터, 마을 사람은 기사 (1장 장군도 여기 넣는다) */
export function skilled(f: Fighter): boolean {
  if (f.isP) return P.stage >= 3 || P.story === 'ch1'; // 1장의 장군은 숙련자
  if (f.isFoe) return false; // 뒤틀린 자는 모으지 않고 본능으로 바로 쓴다(instinct). 특별한 적은 서툰 1단계로 친다
  return (f.ref as Npc).job === '기사';
}

/**
 * 본능으로 변환하는 몸인지: 뒤틀린 자, 순례자, 뒤틀린 모습의 플레이어 (57번).
 * 배워서 하는 것이 아니라 몸이 하므로 모으지 않고, 쓰는 순간 기사처럼 잠깐 번쩍인다
 */
export function instinct(f: Fighter): boolean {
  if (f.isP) return pMonster();
  return f.isFoe && (f.ref as Foe).kind === 'tw';
}

/** 이 공격을 쓰려면 한 차례 모아야 하는지 */
export const needsCharge = (f: Fighter, a: Attack) => !!a.charge && !skilled(f) && f.charge?.atk?.n !== a.n; // 공격 목록은 부를 때마다 새로 만들어지므로 이름으로 비교한다

/** 이 전투원의 변환 빛 색 */
function glowColor(f: Fighter): number[] {
  if (f.isP && P.story === 'ch1') return [255, 214, 70]; // 1장 장군의 노란 섬광
  const mat = f.isP ? P.mat : f.isFoe ? (f.ref as Foe).mat : (f.ref as Npc).mat;
  return MAT_COLOR[plainMat(mat ?? '')] || (f.isFoe ? (f.ref as Foe).color : undefined) || [220, 220, 255];
}

/** 숙련자·본능의 변환: 쓰는 순간 잠깐 반짝이고 끝 (빛 + 번쩍임 이펙트) */
export function flashGlow(f: Fighter, c = glowColor(f)) {
  playSfx('transform');
  glowers.push({ n: f.ref, c: c as RGB, until: G.mins + 2, flash: performance.now() + 700 });
  burst(f.ref, c);
}

/** 서툰 자의 변환 시작: 빛이 켜지고, 다음 자기 차례까지 꺼지지 않는다 */
export function beginCharge(f: Fighter, c: Omit<Charge, 'due'>) {
  playSfx('transform');
  f.charge = { ...c, due: false };
  glowers.push({ n: f.ref, c: glowColor(f), until: Infinity });
  const where = c.arm ? J(c.arm, '이', '가') : '손끝이';
  blog(`${f.name}의 ${where} 빛나기 시작한다. ${f.isP ? '다음 차례에 다 바뀐다.' : '무언가 온다.'}`);
}

/** 모으던 변환이 끝나거나 흩어졌다: 빛을 끈다 */
export function endCharge(f: Fighter, why?: string) {
  if (!f.charge) return;
  f.charge = null;
  for (let i = glowers.length - 1; i >= 0; i--) if (glowers[i].n === f.ref && glowers[i].until === Infinity) glowers.splice(i, 1);
  if (why) blog(why);
}

/** 시선을 상대 쪽으로 */
const faceTo = (a: Fighter, b: Fighter) => face(a.ref, b.ref.x - a.ref.x, b.ref.y - a.ref.y);

/** 차례를 끝내고 다음 사람에게 */
export function endTurn(delay = 450) {
  if (!CB || CB.ended) return;
  // 터뜨릴 차례에 쓰지 않은 변환은 흩어진다
  const t = CB.turn;
  if (t?.charge?.due) endCharge(t, `${t.name}의 빛이 흩어진다. 바꾸던 것을 놓쳤다.`);
  CB.pending = null;
  CB.turn = null;
  render();
  setTimeout(nextTurn, delay);
}

// ───────── 차례 진행 ─────────

function nextTurn() {
  if (!CB || CB.ended) return;
  if (checkEnd()) return;
  CB.idx++;
  if (CB.idx >= CB.order.length) {
    CB.idx = 0;
    // 버티기: 정한 라운드를 다 넘기면 이긴다
    const g = CB.script?.goal;
    if (g?.kind === 'survive' && CB.round >= g.rounds) {
      blog(`${g.rounds}라운드를 버텼다.`);
      endCombat('win');
      return;
    }
    CB.round++;
    combatClock(); // 전투 중에도 시간은 흐른다: 1라운드 = 세계의 한 걸음(2분)
    if (G.dead) {
      CB = null;
      G.paused = false;
      render();
      return;
    }
    blog(`— 라운드 ${CB.round} —`);
  }
  const f = CB.order[CB.idx];
  if (f.dead || f.fled) return nextTurn();
  CB.turn = f;
  CB.movesLeft = f.moveMax;
  if (f.isP && inLakeTile(P.x, P.y)) CB.movesLeft = Math.max(1, f.moveMax - 1); // 헤엄치면 한 칸 덜 간다
  CB.pending = null;

  // 출혈
  if (f.status.bleed.length) {
    const d = f.status.bleed.reduce((s, b) => s + b.d, 0);
    f.status.bleed = f.status.bleed.map((b) => ({ d: b.d, n: b.n - 1 })).filter((b) => b.n > 0);
    blog(`${J(f.name, '이', '가')} 피를 흘린다.`);
    applyDmg(f, d, null);
    if (checkEnd()) return;
    if (f.dead) return endTurn(400);
  }
  // 기습당한 쪽은 첫 라운드를 쉰다
  if (f.surprised) {
    f.surprised = false;
    if (CB.round === 1) {
      blog(`${J(f.name, '은', '는')} 기습에 놀라 아무것도 하지 못한다.`);
      return endTurn(500);
    }
  }
  if (f.status.subdued) return endTurn(200);
  if (f.status.bound > 0) {
    f.status.bound--;
    blog(`${J(f.name, '은', '는')} 고무줄에 묶여 꼼짝 못 한다.`);
    return endTurn(450);
  }
  if (f.status.sleep > 0) {
    f.status.sleep--;
    blog(`${J(f.name, '은', '는')} 잠들어 있다.`);
    return endTurn(450);
  }
  if (f.status.stun > 0) {
    f.status.stun = 0;
    blog(`${J(f.name, '은', '는')} 휘청이며 차례를 놓친다.`);
    return endTurn(450);
  }
  if (f.isP && P.affl === '흔들림' && chance(0.2)) {
    blog('손이 떨려 아무것도 하지 못한다. (흔들림)');
    return endTurn(500);
  }
  if (f.limbCool) for (const k of SHOT_LIMBS) if (f.limbCool[k]) f.limbCool[k]!--; // 팔 의수 장전
  // 모아 둔 변환: 이번 차례에 끝난다
  if (f.charge) {
    f.charge.due = true;
    if (f.charge.arm) finishHarden(f); // 팔 굳히기는 저절로 끝나고, 차례는 그대로 이어진다
    else if (f.isP && f.charge.atk) {
      CB.pending = f.charge.atk;
      blog('다 바뀐 손끝에서 빛이 떨린다. 걸어간 뒤 대상을 골라라. 다른 행동을 하면 빛이 흩어진다.');
    }
  }
  render();
  if (f.isP) return; // 플레이어 차례: 입력을 기다린다 (combatInput.ts)
  setTimeout(() => aiTurn(f), 350);
}

// ───────── 공격 ─────────

/** c가 atk로 t를 공격한다 (범위 공격이면 범위 안 모두) */
export function doAttack(c: Fighter, atk: Attack, t: Fighter) {
  if (!CB || (atk.relic && c.relicUsed?.includes(atk.relic))) return;
  if (atk.relic) {
    (c.relicUsed ??= []).push(atk.relic);
    if (c.isP) spendRelic(atk.relic);
    else if (!c.isFoe) wearRelic(c.ref as Npc, atk.relic);
  }
  faceTo(c, t);
  if (c.charge?.atk && c.charge.atk.n === atk.n) {
    // 모아 둔 변환이 끝나며 들어간다: 빛이 꺼진다
    endCharge(c);
    blog(`${J(c.name, '이', '가')} 다 바꿨다.`);
  } else if (atk.glow || atk.charge || instinct(c)) {
    // 숙련자(또는 모을 필요 없는 변환), 본능으로 변환하는 몸: 잠깐 반짝
    flashGlow(c);
    if (!c.glowed) {
      c.glowed = true;
      blog(instinct(c) ? `${J(c.name, '이', '가')} 몸이 시키는 대로 바꾼다. 빛이 번쩍였다 꺼진다. 모으는 틈이 없다.` : `${J(c.name, '이', '가')} 몸을 바꾼다. 빛이 번쩍였다 꺼진다.`);
    }
  }
  const targets =
    atk.area === 'adjacent' ? opponents(c).filter((o) => cheb(o.ref, c.ref) <= 1)
    : atk.area === 'near2' ? opponents(c).filter((o) => cheb(o.ref, c.ref) <= 2)
    : atk.blast ? [t, ...opponents(c).filter((o) => o !== t && cheb(o.ref, t.ref) <= 1)]
    : [t];
  const battle = CB;
  if (atk.motion === 'cannon') {
    playSfx('hit_blunt');
  } else if (atk.uses || atk.sleep || atk.wash || atk.bind || atk.n.includes('공기포') || atk.n.includes('엑스칼리버') || atk.n.includes('바람 도약')) {
    playSfx('relic_use');
  } else if (atk.motion === 'bow' || atk.motion === 'bolt' || atk.motion === 'throw' || atk.n.includes('활') || atk.n.includes('돌') || atk.n.includes('쏘기')) {
    playSfx('bow');
  } else if (/단검|베기|창/.test(atk.n)) {
    playSfx('blade'); // 휘두르는 순간에는 바람 소리만, 닿은 뒤에 맞는 소리 (hit)
  }
  const contactDelay = startSwing(atk.motion ?? 'strike', c.ref, t.ref, atk.n);
  for (const tg of targets) {
    setTimeout(() => {
      if (CB === battle && !tg.dead && !tg.fled) hit(c, atk, tg);
    }, contactDelay(tg.ref));
  }
  if (atk.uses === 'bolt' || atk.uses === 'cannon') {
    const kind = atk.uses === 'bolt' ? 'crossbowArm' : 'cannonArm';
    spendShots(kind);
    (c.limbCool ??= {})[kind] = SHOT_COOL;
    if (kind === 'cannonArm') cannonNoise();
  }
  if (atk.uses === 'hook') {
    const l = wornArmLimb('hookArm');
    if (l) wearDown(l, LIMB_HOOK.wear);
  }
}

/**
 * 제작자 모드의 주인공은 무엇을 맞아도 다치지 않는다. 막았으면 true.
 * 크게 다쳐야 이어지는 대본(5장: 오른팔이 깨어난다)은 처음 맞는 순간 이어 준다
 */
function creatorShrug(t: Fighter): boolean {
  if (!t.isP || !creatorOn()) return false;
  const s = CB?.script;
  if (s?.onLow && !s.lowFired) {
    s.lowFired = true;
    s.onLow();
  }
  return true;
}

/** 한 대상에게 한 번: 명중 → 피해 계산 → 부가 효과 */
export function hit(c: Fighter, atk: Attack, t: Fighter) {
  if (creatorShrug(t)) {
    impact(c.ref, t.ref, 'block');
    blog(`${c.name}의 ${atk.n}, ${t.name}에게 통하지 않는다.`);
    return;
  }
  const sleeping = t.status.sleep > 0;
  const accBonus =
    (c.isP && P.affl === '흔들림' ? -10 : 0) + (c.isP && P.affl === '결의' ? 10 : 0) + (c.isP && P.tags?.includes('전투감각') ? 5 : 0); // 3장 방과 후 태그
  if (!sleeping && !chance((atk.acc - t.dodge + accBonus) / 100)) {
    impact(c.ref, t.ref, 'miss');
    blog(`${c.name}의 ${atk.n}, 빗나간다.`);
    return;
  }
  if (atk.sleep) {
    t.status.sleep = 3;
    endCharge(t);
    blog(`${J(c.name, '이', '가')} 이슬을 뿌린다. ${J(t.name, '이', '가')} 무릎을 꿇고 잠든다.`);
    return;
  }
  if (atk.wash) {
    endCharge(t, t.charge ? `${J(t.name, '의', '의')} 변환 빛이 비누 거품에 씻겨 꺼진다!` : undefined);
    t.armor = 0;
    t.status.guard = 0;
    t.status.stun = Math.max(t.status.stun, 2);
    if (isHumanEnemy(t) && (!t.isFoe || (t.ref as Foe).hp <= Math.ceil((t.ref as Foe).max * 0.75))) {
      t.status.subdued = true;
      blog(`${J(c.name, '이', '가')} 힘 씻는 비누를 튕겨 ${J(t.name, '의', '의')} 힘을 씻어낸다. ${J(t.name, '이', '가')} 주저앉는다!`);
    } else {
      blog(`${J(c.name, '이', '가')} 힘 씻는 비누로 ${J(t.name, '의', '의')} 갑옷과 기세를 씻어낸다!`);
    }
    return;
  }
  if (atk.bind) {
    endCharge(t);
    t.status.bound = 4;
    t.status.stun = Math.max(t.status.stun, 1);
    blog(`${J(c.name, '이', '가')} 늘어나는 고무줄로 ${J(t.name, '을', '를')} 단단히 묶어 제압한다!`);
    return;
  }
  // 피해 없는 기절 공격 (포효)
  if (atk.stun && !atk.dmg[1]) {
    if (chance(atk.stun)) {
      t.status.stun = 1;
      blog(`${J(t.name, '이', '가')} ${c.name}의 ${atk.n}에 얼어붙는다.`);
    } else blog(`${J(t.name, '은', '는')} ${atk.n}에 흔들리지 않는다.`);
    return;
  }
  const rung = atk.rung ? rungOf(t.ref as Unit) : undefined;
  let d = Math.round(rint(atk.dmg[0], atk.dmg[1]) * (1 + (rung ?? 0) / 100)) * (c.isP ? creatorAttackMul() : 1);
  const crit = !sleeping && chance(0.06);
  if (c.isP && P.affl === '결의') d += 2;
  if (c.isP) d = Math.round(d * leftArmAttackMul(P));
  if (crit) d = Math.ceil(d * 1.5);
  if (sleeping) {
    d *= 2; // 잠든 몸에 두 배
    t.status.sleep = 0;
  }
  if (!atk.ignore && t.armor) d -= t.armor;
  if (t.status.guard > 0) {
    d = Math.ceil(d / 2);
    t.status.guard--;
  }
  if (atk.rung) {
    // 맞은 몸의 방어와 버티던 힘은 이 싸움이 끝날 때까지 돌아오지 않는다
    t.armor = t.status.guard = 0;
    blog('칼등에서 쉰 숨소리가 난다.');
  }
  if (d <= 0) {
    impact(c.ref, t.ref, 'block');
    playSfx('hit_blunt');
    blog(`${c.name}의 ${atk.n}, ${t.name}의 갑옷에 튕긴다.`);
    return;
  }
  blog(`${c.name}의 ${atk.n}${crit ? ' (급소!)' : ''}${sleeping ? ' (잠든 몸에 두 배)' : ''}, ${t.name}에게 ${d}.`);
  if (crit) {
    if (t.isP) addStress(12);
    if (c.isP) addStress(-8);
  }
  const isSlash = /단검|베기|창|할퀴기|물어뜯기|일격|엑스칼리버/.test(atk.n);
  const drunk = t.isFoe ? Math.min(d, (t.ref as Foe).hp) : d;
  const blocked = applyDmg(t, d, c, !!atk.nonlethal);
  if (atk.thirst && c.isP && !blocked) {
    gainStamina(drunk, '');
    c.drank = true;
  }
  if (rung === -50 && !blocked) {
    blog(`칼이 주인도 벤다. ${c.name}에게 ${d}.`);
    applyDmg(c, d, null);
  }
  impact(c.ref, t.ref, blocked ? 'block' : 'hit');
  if (blocked) playSfx('block');
  else {
    playSfx(isSlash ? 'hit_slash' : 'hit_blunt');
    if (t.isP || t.dead) playSfx('hurt');
  }
  if (t.dead || t.status.subdued) return;
  const bleedAmt = atk.nonlethal ? 0 : atk.bleed || (crit && atk.n.includes('단검') ? 1 : 0);
  if (bleedAmt && !(t.isP && CB?.script?.noHurt) && (!t.armor || d >= 2)) t.status.bleed.push({ d: bleedAmt, n: 3 });
  if (atk.stun && chance(atk.stun) && !(t.isP && ironLegHolds())) {
    t.status.stun = 1;
    blog(`${J(t.name, '이', '가')} 휘청인다.`);
  }
  if (atk.push) pushAway(c, t);
  if (atk.pull) pullIn(c, t);
}

/** 주인공의 쇠받침 다리가 밀림·휘청임을 버틴다. 버티면 내구도 -5 (player/limbs.ts) */
function ironLegHolds(): boolean {
  const l = holdingIronLeg();
  if (!l) return false;
  blog('쇠받침 다리가 땅에 박힌다. 밀려나지도 휘청이지도 않는다.');
  wearDown(l, 5);
  return true;
}

/** 쇠갈고리 팔로 끌어오지 못하는 무거운 상대: 걸면 거는 쪽이 끌려간다 */
const HEAVY_KINDS = new Set(['bear', 'moose', 'sixleg', 'shark', 'kraken', 'tentacle']);

/** 쇠갈고리 팔: 건 상대를 한 칸 끌어온다. 무겁거나 버티면(쇠받침 다리) 거는 쪽이 한 칸 다가간다. 이미 붙어 있으면 그대로 */
function pullIn(c: Fighter, t: Fighter) {
  if (cheb(c.ref, t.ref) <= 1) return;
  const heavy = t.isFoe && HEAVY_KINDS.has((t.ref as Foe).kind);
  const [mover, toward] = heavy || (t.isP && holdingIronLeg()) ? [c, t] : [t, c];
  const x = mover.ref.x + Math.sign(toward.ref.x - mover.ref.x);
  const y = mover.ref.y + Math.sign(toward.ref.y - mover.ref.y);
  if (walkable(mover.ref, x, y) && !unitAt(x, y, mover.ref)) {
    mover.ref.x = x;
    mover.ref.y = y;
    blog(mover === t ? `${J(t.name, '이', '가')} 갈고리에 걸려 이쪽으로 끌려온다.` : `${J(c.name, '이', '가')} 갈고리 줄을 당기다 오히려 ${t.name} 쪽으로 끌려간다.`);
  }
}

/** 맞은 상대를 공격한 쪽 반대로 한 칸 민다 */
function pushAway(c: Fighter, t: Fighter) {
  if (t.isP && ironLegHolds()) return;
  const x = t.ref.x + Math.sign(t.ref.x - c.ref.x);
  const y = t.ref.y + Math.sign(t.ref.y - c.ref.y);
  if (walkable(t.ref, x, y) && !unitAt(x, y, t.ref)) {
    t.ref.x = x;
    t.ref.y = y;
    blog(`${J(t.name, '이', '가')} 뒤로 밀려난다.`);
  }
}

/**
 * 피해를 준다.
 * 적은 hp가 줄고, 사람은 몸의 한 부위가 다친다. 머리·몸통이 0이 되면 "죽음의 문턱"에 서고,
 * 문턱에서 또 맞으면 1/3 확률로 죽는다.
 */
function applyDmg(t: Fighter, d: number, src: Fighter | null, nonlethal = false) {
  if (!CB) return;
  if (creatorShrug(t)) return true;
  if (t.isFoe) {
    const f = t.ref as Foe;
    if (nonlethal && f.hp - d <= 1) {
      f.hp = 1;
      t.status.subdued = true;
      endCharge(t);
      blog(`${J(t.name, '이', '가')} 힘을 조절한 타격에 정신을 잃고 쓰러진다! (생포 제압)`);
      return;
    }
    f.hp = Math.max(0, f.hp - d);
    // 전투 중 입은 피해 정도에 따라 부위·갑옷 손상 기록을 남긴다 (기록 창 표시용)
    if (d > 0) {
      f.wounds ??= [];
      const ratio = f.max > 0 ? f.hp / f.max : 0;
      const note =
        f.kind === 'tw'
          ? ratio <= 0.35
            ? '몸통 갑옷 균열 · 속살 드러남'
            : ratio <= 0.7
              ? '왼팔 갑옷 금감'
              : '다리·어깨 타박'
          : ratio <= 0.35
            ? '깊은 상처 · 비틀거림'
            : ratio <= 0.7
              ? '팔·어깨 베임'
              : '얕은 상처';
      if (!f.wounds.includes(note)) f.wounds.push(note);
    }
    addDecal(f.x, f.y, 'blood', 2880);
    if (f.hp <= 0) {
      t.dead = true;
      endCharge(t, t.charge ? `${t.name}의 빛이 꺼진다. 끝내 다 바꾸지 못했다.` : undefined);
      blog(`${J(t.name, '이', '가')} 쓰러진다.`);
      G.foes = G.foes.filter((x) => x !== f); // 지도에서 바로 치운다 (자리가 빈다)
      if (G.sel === f) G.sel = null;
      CB.kills.push(f);
      if (src && src.isP) addStress(-6);
    }
    return;
  }
  // 대본 판(프롤로그 5장 탈출): 주인공은 맞아도 몸이 닳지 않는다
  if (t.isP && CB.script?.noHurt) {
    blog(`${J(t.name, '은', '는')} 이를 악물고 버틴다.`);
    return;
  }
  if (t.door) {
    if (chance(0.33)) {
      t.dead = true;
      t.killer = src ? src.name : '출혈';
      endCharge(t, t.charge ? `${t.name}의 빛이 꺼진다. 끝내 다 바꾸지 못했다.` : undefined);
      blog(`${J(t.name, '이', '가')} 죽음의 문턱을 넘는다.`);
      if (!t.isP) {
        personDied(t, src);
        addStress(25);
      }
    } else blog(`${J(t.name, '이', '가')} 죽음의 문턱에서 버틴다.`);
    return;
  }
  const body: Body = (t.ref as Person).body;
  if (nonlethal) {
    const nextHp = Math.max(1, body['몸통'].hp - d);
    body['몸통'].hp = nextHp;
    if (nextHp <= 2 || (d >= 2 && nextHp <= Math.ceil(body['몸통'].max * 0.45))) {
      t.status.subdued = true;
      endCharge(t);
      blog(`${J(t.name, '이', '가')} 급소를 피한 일격에 기절해 쓰러진다!`);
    }
    return;
  }
  // 방패 팔이 오는 피해를 3 줄인다(최소 1). 방패 자리를 맞으면 아래에서 통째로 받는다
  const shielded = t.isP && !!wornArmLimb('shieldArm');
  if (shielded) d = Math.max(1, d - LIMB_SHIELD.cut);
  // 주인공의 의수 자리(잃은 팔다리에 낀 의수)도 맞을 수 있다. 맞으면 살 대신 의수가 부서진다
  const r = hurt(body, d, t.isP ? limbTargets() : []);
  if (r.prosthetic && shielded && wornArmLimb('shieldArm')?.on === r.part) {
    shieldTakes(d, true);
    blog(`${r.part}의 방패 팔에 맞아 쇠판이 울린다. 살은 상하지 않았다.`);
    return true;
  }
  if (shielded) shieldTakes(d, false);
  if (r.prosthetic) {
    const l = breakLimbAt(r.part);
    blog(l ? `${r.part}의 ${J(LIMBS[l.id as LimbId].name, '이', '가')} 맞아 부서진다. 쇠가 꺾였다. 의수상점에서 고쳐야 한다.` : `${r.part}의 의수가 맞는다.`);
    return true;
  }
  if (r.blocked) {
    blog(`굳은 ${J(r.part, '이', '가')} 막아낸다.`);
    return true;
  }
  if (r.dead) {
    t.door = true;
    body[r.part].hp = 0;
    blog(`${J(t.name, '이', '가')} 죽음의 문턱에 섰다. 한 번만 더 맞으면 끝일지 모른다.`);
    if (t.isP) addStress(20);
  }
  // 대본 판: 주인공이 처음으로 크게 다친 순간 (머리나 몸통이 절반 아래, 또는 죽음의 문턱) 한 번
  const s = CB.script;
  if (t.isP && s?.onLow && !s.lowFired && (t.door || body['몸통'].hp <= body['몸통'].max / 2 || body['머리'].hp <= body['머리'].max / 2)) {
    s.lowFired = true;
    s.onLow();
  }
}

/** 전투 중 NPC가 죽었다 */
export function personDied(t: Fighter, src: Fighter | null, survivors?: Npc[], besidePlayer = false) {
  const n = t.ref as Npc;
  const byPlayer = !!src?.isP;
  npcDie(n, byPlayer ? (pMonster() ? '뒤틀린 것(너)에게 당해' : '너와 싸우다') : `${src ? src.name : '피를 흘리다'}에게 당해`, besidePlayer);
  if (byPlayer && !pMonster()) {
    for (const m of family(n.home)) addBond(m, -60);
    const seen = survivors ?? (CB
      ? CB.fighters.filter((f) => !f.isP && !f.dead && !f.fled && f !== t && !isFoeUnit(f.ref)).map((f) => f.ref as Npc)
      : []);
    crimeHook.onMurder?.(n, seen);
  }
}

/** 플레이어 스트레스. 100이 넘으면 결의(25%) 또는 흔들림, 200이면 죽음의 문턱 */
export function addStress(v: number) {
  if (v > 0 && (!CB || creatorOn())) return;
  P.stress = Math.max(0, Math.min(200, (P.stress || 0) + v));
  if (P.stress >= 100 && !P.affl) {
    if (chance(0.25)) {
      P.affl = '결의';
      blog('겁이 바닥까지 내려갔다가 무언가 단단한 것에 닿는다. 결의. (적중과 피해가 오른다)');
    } else {
      P.affl = '흔들림';
      blog('더는 버틸 수 없다. 손이 떨린다. 흔들림. (가끔 차례를 놓치고 빗나간다)');
    }
  }
  if (P.stress >= 200 && CB) {
    P.stress = 150;
    if (!CB.pc.door) {
      CB.pc.door = true;
      blog('심장이 멎을 듯 조여 온다. 죽음의 문턱.');
    }
  }
}

// ───────── 플레이어 전용 행동 ─────────

/** 팔을 굳혀 막기: 1단계면 그 팔은 영영 굳는다. 실수하면 뒤틀린다 */
// ───────── 전신 헌신 · 빛나는 부위 베기 (docs/combat.md 3·4번) ─────────

/** 모아 둔 전신 헌신이 터진다: 반경 2칸 안 모두(같은 편 포함)를 치고, 쓴 자는 죽는다. 몸은 남지 않는다 */
export function devoteBlast(f: Fighter) {
  if (!CB || !f.charge?.atk) return;
  const atk = { ...f.charge.atk, acc: 999 }; // 터지는 것은 피할 수 없다. 반경 밖으로 달아났어야 했다
  endCharge(f);
  blog(`${f.name}의 온몸이 터진다.`);
  for (const o of CB.fighters) {
    if (o === f || o.dead || o.fled || cheb(o.ref, f.ref) > 2) continue;
    hit(f, atk, o);
  }
  // 쓴 자는 죽는다. 헌신한 몸은 터져서 핵도 전리품도 남지 않는다 (kills에 넣지 않는다)
  f.dead = true;
  if (f.isFoe) {
    const r = f.ref as Foe;
    r.hp = 0;
    addDecal(r.x, r.y, 'blood', 2880);
    G.foes = G.foes.filter((x) => x !== r);
    if (G.sel === r) G.sel = null;
  }
}

/**
 * 빛나는 부위 베기: 변환 중인 부위는 살과 재질의 경계가 갈라져 무르다. 그 틈을 자른다.
 * 맞으면 그 부위가 잘려 나가고 변환이 끊긴다. 대신 신경이 끊기는 것이라 20% 확률로 상대가 뒤틀린다.
 */
export function cutGlowing(c: Fighter, atk: Attack, t: Fighter) {
  if (!CB || !t.charge) return;
  faceTo(c, t);
  const battle = CB;
  const delay = startSwing('strike', c.ref, t.ref, atk.n)(t.ref);
  setTimeout(() => {
    if (CB === battle && !t.dead && t.charge) resolveCut(c, atk, t);
  }, delay);
}

function resolveCut(c: Fighter, atk: Attack, t: Fighter) {
  if (!t.charge) return;
  if (!chance((atk.acc - t.dodge) / 100)) {
    impact(c.ref, t.ref, 'miss');
    blog(`${c.name}의 칼끝이 빛나는 부위를 스치고 지나간다. 빗나갔다.`);
    return;
  }
  const charged = t.charge.atk;
  const what = charged?.finisher ? '팔' : '손가락';
  endCharge(t, `${c.name}의 칼이 빛나던 ${J(what, '을', '를')} 잘라 낸다. 빛이 꺼진다. 끝내 다 바꾸지 못했다.`);
  // 잘린 부위로 하던 공격은 다시 못 쓴다 (잘린 부위는 변환할 수 없다, 4번)
  if (t.isFoe && charged) {
    const r = t.ref as Foe;
    if (r.attacks) r.attacks = r.attacks.filter((a) => a.n !== charged.n);
    if (charged.finisher) r.finisher = undefined;
  }
  const d = rint(atk.dmg[0], atk.dmg[1]);
  const blocked = applyDmg(t, c.isP ? Math.round(d * creatorAttackMul() * leftArmAttackMul(P)) : d, c);
  impact(c.ref, t.ref, blocked ? 'block' : 'hit');
  if (t.dead || !t.isFoe) return;
  if (chance(0.2)) twistFoe(t);
}

/** 적이 그 자리에서 뒤틀린다: 온몸이 빛나며 갑옷을 두르고(57번), 더 강해져 다시 덤빈다. 이제부터는 본능으로 쓰는 변환마다 잠깐 번쩍인다 */
function twistFoe(t: Fighter) {
  playSfx('twist_roar');
  const r = t.ref as Foe;
  flashGlow(t);
  blog(`끊긴 신경에서 ${J(t.name, '이', '가')} 비명을 지른다. 온몸이 번쩍이며 ${r.mat ?? '재질'} 갑옷으로 뒤덮인다. 빛이 꺼진다.`);
  r.kind = 'tw';
  r.origin = undefined;
  r.name = `뒤틀린 ${r.name}`;
  r.max += 10;
  r.hp = Math.min(r.max, r.hp + 10);
  r.armor = 2;
  r.attacks = undefined; // 뒤틀린 자의 기본 공격 (후려치기·내려찍기·갑옷 조각)
  r.devote = false;
  r.finisher = undefined;
  r.move = undefined;
  t.name = r.name;
  t.armor = 2;
  t.moveMax = FOE_STATS.tw[1];
  addStress(15);
}

export function harden() {
  if (!CB) return;
  const L = lostParts(P.body);
  const arm = (['왼팔', '오른팔'] as const).find((a) => !L.includes(a) && !P.body.trans[a]);
  if (!arm) return;
  if (!CB.script?.noTwist && chance(transformChance() * 1.5)) {
    flashGlow(CB.pc);
    blog(`${J(arm, '을', '를')} 굳히던 신경이 끊어진다…`);
    endCombat('twist');
    setTimeout(twistPlayer, 50);
    return;
  }
  // 팔을 앞에 드는 순간부터 막는다 (반쯤 굳은 팔이 가린다)
  CB.pc.status.guard = 2;
  if (skilled(CB.pc)) {
    flashGlow(CB.pc);
    P.body.trans[arm] = true;
    blog(`${J(arm, '을', '를')} 한순간에 ${J(P.mat!, '으로', '로')} 굳혀 앞을 가린다. 다음 두 번의 공격을 반으로 막는다.`);
  } else {
    // 서툰 1단계: 빛이 켜지고, 다음 차례에야 다 굳는다
    beginCharge(CB.pc, { arm });
    blog(`${J(arm, '을', '를')} 앞에 들어 막는다. 다음 두 번의 공격을 반으로 막는다.`);
  }
  endTurn();
}

/** 모으던 팔 굳히기가 끝났다 (서툰 자의 다음 차례 시작) */
function finishHarden(f: Fighter) {
  const arm = f.charge?.arm;
  endCharge(f);
  if (!arm || !f.isP) return;
  P.body.trans[arm] = true;
  blog(`${J(arm, '이', '가')} 끝까지 ${J(P.mat!, '으로', '로')} 굳었다. 빛이 꺼진다.${P.stage >= 2 ? '' : ' 이 팔은 다시 움직이지 않는다.'}`);
}

export function breath() {
  P.stress = Math.max(0, (P.stress || 0) - 15);
  if (P.body.몸통.hp > 0 && P.body.몸통.hp < P.body.몸통.max) P.body.몸통.hp++;
  blog('숨을 고른다. 마음이 조금 가라앉는다.');
  endTurn();
}

// ───────── 전투 끝 ─────────

/** 전투가 끝났는지 보고, 끝났으면 정리한다. 플레이어가 걸은 뒤에도 부른다 (탈출 칸) */
export function checkEnd(): boolean {
  if (!CB || CB.ended) return true;
  const s = CB.script;
  // 죽지 않는 판: 죽음의 문턱에 서는 순간 쓰러진 것으로 끝난다
  if (s?.noDeath && (CB.pc.dead || CB.pc.door)) {
    endCombat('down');
    return true;
  }
  if (CB.pc.dead) {
    endCombat('defeat');
    return true;
  }
  // 탈출: 표시된 칸에 서면 끝
  if (s?.goal?.kind === 'reach' && P.x === s.goal.x && P.y === s.goal.y) {
    endCombat('escape');
    return true;
  }
  const remaining = aliveOf('e');
  // 물 밖으로 올라서면 물속 것들은 따라오지 못한다: 남은 적이 모두 호수 생물이면 싸움이 끝난다
  if (!s && remaining.length && !inLakeTile(P.x, P.y) && remaining.every((e) => e.isFoe && (e.ref as Foe).aquatic)) {
    blog('물 밖으로 올라섰다. 물속 것들은 뭍으로 따라오지 못한다.');
    endCombat('escape');
    return true;
  }
  const capturedAll = !CB.script && remaining.length > 0 && remaining.every((e) => e.status.sleep > 0 && isHumanEnemy(e));
  if (!remaining.length || capturedAll) {
    endCombat('win');
    return true;
  }
  return false;
}

/**
 * 쓰러뜨린 적에게서 얻는 것 (돈·고기·가죽·굳은 몸)과, 그 적이 막던 길(곰·도적 위기)이 풀리는지.
 * 지도 전투(endCombat)와 대열 전투(combat/duel.ts)가 함께 쓴다. 쓰러뜨린 적은 G.foes에서 이미 빠져 있어야 한다.
 * others는 주인공이 죽이지 않은 적이다: 돈은 없고, 뒤틀린 자의 죽음도 주인공이 한 일로 남지 않는다(by가 끝냈다). 몸은 그대로 고른다
 */
export function claimKills(kills: readonly Foe[], { others, by, say }: { others?: ReadonlySet<Foe>; by?: string; say?: SpoilSay } = {}): string[] {
  const loot: string[] = [];
  for (const r of kills) {
    if (others?.has(r) && r.kind !== 'tw') continue;
    if (r.post) {
      // 남서 구역의 적은 자리마다 전리품이 정해져 있다 (map/southwestPosts.ts)
      const got = postLoot(r);
      if (got) loot.push(got);
    } else if (r.kind === 'dog') addDecal(r.x, r.y, 'dog', 600);
    else if (r.kind === 'bandit') {
      const m = 10 + R(20);
      G.money += m;
      loot.push(`${m}닢`);
    } else if (r.kind === 'wandbandit') {
      const m = 10 + R(20);
      G.money += m;
      loot.push(`${m}닢`);
      if (r.charges) {
        P.wand = (P.wand || 0) + r.charges;
        equipRelic('wand');
        loot.push(`번개 지팡이`);
      }
    } else if (r.kind === 'beast' || r.kind === 'sixleg' || r.kind === 'bear' || r.kind === 'snake' || r.kind === 'moose' || r.kind === 'fox' || r.kind === 'badger' || r.kind === 'squirrel') {
      const decalKind = r.kind === 'beast' || r.kind === 'sixleg' ? 'dog' : r.kind;
      addDecal(r.x, r.y, decalKind, 600);
      const got: string[] = [];
      const meatN = r.kind === 'bear' ? 2 : r.kind === 'moose' || r.kind === 'beast' || r.kind === 'sixleg' || r.kind === 'squirrel' ? 1 : 0;
      const hideN = r.kind === 'bear' || r.kind === 'fox' || r.kind === 'badger' || r.kind === 'beast' || r.kind === 'sixleg' ? 1 : 0;
      const silver = r.kind === 'bear' || r.kind === 'moose' || r.kind === 'snake' ? 2 : r.kind === 'beast' || r.kind === 'sixleg' ? 1 : 0;
      if (meatN) { receive('meat', meatN); got.push(`고기 ${meatN}덩이`); }
      if (hideN) { receive('hide', hideN); got.push(`가죽 ${hideN}장`); }
      if (silver) { G.money += silver; got.push(`${silver}닢`); }
      const extra = restoreHuntKill(r.kind); // 클라라 되돌리기 사람 칸: 사냥꾼에게 자리를 들은 큰사슴 (prologue/restore.ts)
      if (extra) got.push(extra);
      loot.push(`${r.name}: ${got.join(', ')}`);
    } else if (r.kind !== 'tw') {
      // 호수 짐승: 몸은 물속으로 가라앉고, 건질 수 있는 것만 건진다
      const meatN = r.kind === 'shark' || r.kind === 'kraken' ? 2 : r.kind === 'frogfolk' || r.kind === 'dolphin' ? 1 : 0;
      const hideN = r.kind === 'shark' ? 1 : 0;
      if (meatN) receive('meat', meatN);
      if (hideN) receive('hide', hideN);
      const got = [meatN ? `고기 ${meatN}덩이` : '', hideN ? `가죽 ${hideN}장` : ''].filter(Boolean);
      const extra = restoreHuntKill(r.kind); // 클라라 되돌리기 위험 칸: 상어 (prologue/restore.ts)
      if (extra) got.push(extra);
      loot.push(got.length ? `${r.name}: ${got.join(', ')}` : `${r.name}: 가라앉았다`);
      if (r.kind === 'kraken') {
        // 몸통이 죽으면 다리도 함께 가라앉는다
        // 몸통 곁(닻 자리 3칸 안)의 다리만. 호수와 해자에 큰문어가 따로 있다
        G.foes = G.foes.filter((o) => o.kind !== 'tentacle' || (!!r.anchor && !!o.anchor && Math.max(Math.abs(o.anchor[0] - r.anchor[0]), Math.abs(o.anchor[1] - r.anchor[1])) > 3));
      }
    } else if (r.forestKing) {
      // 숲의 왕: 굳은 몸 대신 고유 물건 하나. 열흘 뒤 바위산에 다시 선다 (units/forestKing.ts)
      const core = grantHuntedForestCore();
      forestKingFell();
      forestKingWon();
      if (core) loot.push('숲의 왕의 핵');
      log(core ? '숲의 왕이 무너진다. 이끼 낀 갑옷 속에서 주먹만 한 핵이 굴러 나온다. 다른 핵보다 무겁고, 아직 따뜻하다.' : '숲의 왕이 무너진다.');
    } else {
      const body = takeSpoils(r, say); // 굳은 몸. 마을 사람이었으면 가져갈지 고르는 창이 뜬다
      if (body) loot.push(body);
      if (!r.origin && !r.nameless) G.twDeadDay = dayOf();
      if (r.origin && others?.has(r)) {
        rumor(`${J(r.origin, '이', '가')} 결국 뒤틀린 채 죽었대. ${by ? `${by}의 칼에.` : '그 집 식구들은 문을 닫아걸었어.'}`);
        noteRecent({ kind: 'twistedKilled', who: r.origin, byPlayer: false });
      } else if (r.origin) {
        for (const m of family(r.originHome!)) addBond(m, -40);
        rumor(`${J(r.origin, '이', '가')} 결국 뒤틀린 채 죽었대. ${P.name}의 칼에.`);
        noteRecent({ kind: 'twistedKilled', who: r.origin, byPlayer: true });
      }
    }
  }
  // 짐승과 뒤틀린 자가 주워 먹은 버려진 씨앗 (rules/seedDrops.ts)
  for (const r of kills) {
    const seed = seedDropOf(r);
    if (seed && receive(seed.item, seed.n)) loot.push(`${ITEM_NAMES[seed.item]} ${seed.n}개`);
  }
  if (kills.some((r) => r.kind === 'bear' && !r.post) && !G.foes.some((o) => o.kind === 'bear' && !o.post) && resolveSupplyCrisis('bear')) {
    log('사나운 곰을 쓰러뜨려 숲 사냥길이 다시 열렸다!');
    noteRecent({ kind: 'crisisSolved', crisis: 'bear', byPlayer: true });
    rumorOf('bearSolved');
  }
  if (kills.some((r) => !r.post && (r.kind === 'bandit' || r.kind === 'wandbandit')) && !G.foes.some((o) => !o.post && (o.kind === 'bandit' || o.kind === 'wandbandit')) && resolveSupplyCrisis('bandit')) {
    log('길목 도적들을 물리쳐 교역로가 다시 열렸다!');
    noteRecent({ kind: 'crisisSolved', crisis: 'bandit', byPlayer: true });
    rumorOf('banditSolved');
  }
  return loot;
}

/** 전투를 끝내고 탐험으로 돌아간다: 전리품, 살아남은 적, 다친 사람 정리 */
export function endCombat(res: CombatResult) {
  if (!CB) return;
  const B0 = CB;
  B0.ended = true;
  clearCombatEffects();
  for (const f of B0.fighters) endCharge(f); // 모으던 빛은 모두 꺼진다
  CB = null;
  B0.settleGratitude?.();
  if (B0.pc.drank) famish(DINNER);

  const loot = claimKills(B0.kills);
  // 살아남은 사람·적
  // 달아났거나(flee), 대본 판이 쓰러짐·탈출로 끝났으면 적이 곧바로 다시 덤비지 않게 한다
  const calm = res === 'flee' || res === 'down' || res === 'escape';
  for (const f of B0.fighters) {
    if (f.isP || f.dead) continue;
    if (f.isFoe) {
      const r = f.ref as Foe;
      if (calm) r.sleep = Math.max(r.sleep || 0, 20); // 잠깐 쫓아오지 않는다
    } else {
      const n = f.ref as Npc;
      for (const k of ['몸통', '머리'] as const) if (n.body[k].hp <= 0) n.body[k].hp = 1;
      n.key = null; // 일과로 돌아가 길을 새로 찾는다
      n.path = [];
      if (calm && n.attitude === '적대') n.attitude = '경계'; // 쫓지는 않는다
    }
  }
  G.paused = false;
  if (res === 'defeat') {
    playSfx('hurt');
    die('전투에서 쓰러졌다.');
    return;
  }
  for (const k of ['몸통', '머리'] as const) if (P.body[k].hp <= 0) P.body[k].hp = 1;
  const captured = res === 'win' && !B0.script
    ? B0.fighters.filter((e) => e.side === 'e' && !e.dead && !e.fled && isHumanEnemy(e) && (e.status.subdued || e.status.bound > 0 || e.status.sleep > 0))
    : [];
  const capNote = captured.length && !loot.length ? ' 상대를 살생 없이 제압했다.' : '';
  if (res === 'win') {
    if (loot.length) playSfx('coin');
    log(`전투가 끝났다.${loot.length ? ` 얻은 것: ${loot.join(', ')}.` : capNote}${P.stress >= 50 ? ` 마음이 무겁다 (스트레스 ${P.stress}).` : ''}`);
  }
  if (res === 'flee') {
    // 적들 한가운데서 가장 먼 쪽으로 네 걸음
    const es = B0.fighters.filter((f) => f.side === 'e' && !f.dead);
    const n = Math.max(1, es.length);
    const ax = es.reduce((s, f) => s + f.ref.x, 0) / n;
    const ay = es.reduce((s, f) => s + f.ref.y, 0) / n;
    for (let k = 0; k < 4; k++) {
      let best: [number, number] | null = null;
      let bd = -1;
      for (const [dx, dy] of D8) {
        const x = P.x + dx;
        const y = P.y + dy;
        if (!pass(x, y) || unitAt(x, y, P)) continue;
        const dd = Math.hypot(x - ax, y - ay);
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
  if (res === 'down') log('눈앞이 하얘진다. 무릎이 꺾이고, 땅이 얼굴로 다가온다.');
  if (res === 'escape') log('빠져나왔다. 등 뒤에서 고함이 멀어진다.');
  if (P.stress < 100) P.affl = null;
  render();
  // 대본 전투: 끝난 결과를 다음 장면으로 넘긴다
  if (captured.length > 0) handleCapturedEnemies(captured);
  B0.script?.onEnd?.(res);
}

