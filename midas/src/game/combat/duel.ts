// 어느 싸움을 대열 전투(battle-dd/)로 넘길지 고르고, 판을 열고, 끝난 뒤를 치운다.
// 세계와 판 사이의 옮겨 적기(직업·적·말 걸기·몸)는 combat/rowDuel.ts가 맡는다.
//
// 넘기는 싸움: 모든 적(오소리·다람쥐는 주인공과 싸우지 않는다)과 마을 사람(경비 포함). 뒤틀린 자는 재질과 사정을 가리지 않는다. 숲의 왕은 늘 혼자다.
// 같은 편이 더 붙으면 가까운 순서로 넷까지 적 무리로 서고, 나머지는 지도에 남는다.
// 우리 편(8칸 안 우호 유닛·경비)은 사람 셋까지 함께 선다. 넷째부터와 따라오는 뒤틀린 자는 지도에서 기다린다(물속의 돌고래는 선다).
// 지도 칸 전투로 남는 것: 주인공이 뒤틀린 몸일 때, 이미 쓰러진 사람을 칠 때, 입구 없는 옛 대본(1장·코드 ch5)과 대본 시험판.
//
// 흐름
//   startCombat(combat.ts) 맨 앞에서 duelTarget이 고르면 startDuel이 대신 판을 연다 (G.paused)
//   → 끝 카드의 [돌아가기]에서 finishRow가 다친 몸·쓴 물건·흐른 시간·결과(핵·쓰러진 날·달아난 자리)를 세계로 돌려준다
//
// 결정성: 판은 제 시드로만 굴러 세계 난수(chance·rpick)를 부르지 않는다. 다만 끝난 뒤의 전리품과 생포 처분은
// 지도 전투와 같은 함수(claimKills·handleCapturedEnemies)를 써서 지도 전투가 부르던 세계 난수를 그대로 부른다.

import { rememberPlayerFight } from '../village/playerGrudge';
import { J } from '../core/korean';
import { G } from '../core/state';
import { finishTurn } from '../core/turn';
import type { Foe, Npc } from '../core/types';
import { pass } from '../map/map';
import { D8, cheb } from '../map/path';
import { dropCarriedCorpse } from '../map/corpses';
import { creatorOn } from '../player/creatorMode';
import { P, pMonster, pname } from '../player/player';
import { render } from '../render/render';
import { wakeInClinic } from '../player/debt';
import { log } from '../ui/log';
import { observing, stopObserve } from '../ui/observe';
import { dialogOpen } from '../ui/choice';
import { panelOpen } from '../ui/panels';
import { playSfx } from '../ui/sfx';
import { grantHuntedForestCore, forestKingFell } from '../units/forestKing';
import { postById, postSpec } from '../units/postZones';
import { roadPackById } from '../map/southwestRoadPacks';
import { bodyGradeOf } from '../village/bodySpoils';
import { forestKingWon, questWon, withClaim } from '../village/questBoard';
import { ARM_JOB, gainExp, gainMateExp } from '../rules/experience';
import { jobNow } from '../rules/relicArms';
import { isPartyMember } from '../village/questParty';
import { makePostFoe, postFought } from '../village/southwestPosts';
import type { Unit } from '../units/awareness';
import { attitudeOf, isFoeUnit } from '../units/awareness';
import { recordCombatEncounter } from '../village/lifeStories';
import { awareOf, samePlayerSpace } from '../village/awareness';
import { combatClock } from '../world';
import { type FoeId, type FoeProfile } from '../battle/foes';
import { armHidden } from './rightArm';
import { outingFell, outingFought } from './outing';
import { unitAt } from './grid';
import { banditSurrendered, handleCapturedEnemies, mysteryCombatHook, twistedFed, wildlifeFed, wildlifeScared } from './pacify';
import { CB, JOIN_RANGE, canFight, claimKills, isCompanion, personDied, type CombatResult, type Fighter } from './combat';
import { castFor } from '../battle/cast';
import { isClara, isClaraFriend } from '../prologue/appearance';
import { isDowned } from '../units/body';
import { IRON_KNIGHT } from '../units/dialogue';
import { FIGHTERS, oldBody, who } from '../units/people';
import { addBond } from '../units/relations';
import { addLifeMoment } from '../village/playerLife';
import { isStrongFoe, TENSE_ENEMY_COUNT } from './tension';
import { applyRow, armFought, heroActed, heroFell, hurtBody, isAce, levelOf, makeRowDuel, rowEnds, rowRounds, showRow, type RowDuel } from './rowDuel';
import type { SpoilSay } from '../village/bodySpoils';
import type { Cries } from '../battle-dd/engine';
import { fieldHasRoom, fieldParticipants, npcFieldBattle, takeFieldBattle, type FieldBattle } from './fieldRow';

/** 판이나 적 하나의 결과: 쓰러뜨림·물러남·생포·쓰러짐·주인공이 달아남·적이 달아남 */
export type Outcome = 'win' | 'calm' | 'subdued' | 'lose' | 'fled' | 'ran';
const RETREAT_SLEEP = 20; // 물러난 뒤 적이 다시 따라오기까지의 세계 턴

/** 대본 싸움 옵션 (프롤로그 새 1장 골목 싸움 등). 생략하면 평소 싸움과 완전히 같다 */
export interface DuelScript {
  /** 주인공이 아직 아무것도 들지 않았다 (주먹질·돌 던지기) */
  bareHands?: boolean;
  surviveRounds?: number;
  surviveText?: string;
  noParley?: boolean;
  noFlee?: boolean;
  /** 이길 수 없는 판 (prologue/ambush.ts) */
  unbeatable?: { rounds: number; text: string };
  /** true면 판이 끝나도 몸·시계·전리품을 세계에 적지 않는다 */
  noWriteBack?: boolean;
  /** noWriteBack이어도 주인공이 입은 상처만은 세계의 몸에 남긴다 */
  keepWounds?: boolean;
  /** 적을 모두 이 이름의 사람으로 세운다 */
  foeName?: string;
  foeCast?: string;
  /** 도적의 직업과 의지 단계를 정해 둘 때 (rowDuel.ts). 없으면 평소 도적 */
  foeJob?: [job: string, level: number];
  packCasts?: (string | undefined)[];
  /** 동료 그림을 정해 둘 때 (cast.json id 또는 'clara' 클라라·'classmate' 클라라의 반 친구 그림). 없으면 직업에 맞는 출연진 */
  allyCast?: string;
  /**
   * 함께 온 동료 한 사람이 1번 칸에 서고 적은 그 사람만 노린다. 그 사람은 긴장 stress로 시작하고, 200에 닿아 무너지면 뒤틀린 몸으로 적과 싸우다 주인공에게 달려든다 (prologue/schoolmate.ts).
   * helper가 있으면 그때 끼어들어 대신 맞고 같은 판에서 주인공과 함께 싸우며, 지면 그 순간부터 다시 한다. 없으면 거기서 진다.
   * twist는 판이 끝난 뒤 세계에서 그 사람을 뒤틀리게 한다. after는 helper가 왔던 판의 뒤끝이고, spoils는 굳은 몸을 가져가거나 두고 갈 때의 나레이션이다
   */
  mateBreaks?: { stress: number; say: string; cries?: Cries; twist: (n: Npc) => Foe; helper?: { npc: Npc; say: string[] }; after?: (won: boolean) => void; spoils?: SpoilSay };
  /** 구역의 적이 이 싸움에서만 빌릴 다른 단계의 수치 (battle-dd/monsters.ts의 열쇠끼리 잇는다). 이름과 그림은 그대로다 */
  postRows?: Record<string, string>;
  /** acted: 주인공이 한 번이라도 직접 행동을 골랐다. felled: 적을 모두 쓰러뜨려 이겼다 (버티기만 했으면 false) */
  onEnd?: (res: CombatResult, acted: boolean, felled: boolean) => void;
}

/** 지금 열린 대열 전투 (없으면 null) */
let ROW: { foe: Unit; pack: Unit[]; mates: Npc[]; row: RowDuel; handle: { destroy: () => void }; settleGratitude?: () => void; script?: DuelScript } | null = null;

/** 대열 전투 화면이 떠 있다 (세계 시계·입력이 멈춘다) */
export const duelOpen = () => !!ROW;
export const duelFighter = (ref: Unit) => ROW?.row.foes.find((slot) => slot.ref === ref)?.unit;

const isTenseUnit = (u: Unit): boolean => (
  isFoeUnit(u)
    ? !!u.forestKing || !!u.gate || isStrongFoe(u.kind)
    : FIGHTERS.includes(u.job) || u.name === IRON_KNIGHT
);

/** 대열 전투 화면이 열려 있는 동안 판을 시작한 상대를 기준으로 곡을 고른다. */
export function duelTension(): boolean | null {
  if (!ROW) return null;
  const enemies = [ROW.foe, ...ROW.pack];
  return enemies.length >= TENSE_ENEMY_COUNT || enemies.some(isTenseUnit);
}

/** 대열 전투로 넘기는 적 종류 */
const ALL_DUEL_KINDS: readonly FoeId[] = ['forestKing', 'bear', 'bandit', 'wandBandit', 'snake', 'moose', 'dog', 'shark', 'kraken', 'tentacle', 'frogfolk', 'sixleg', 'beast', 'fox', 'twisted', 'person'];
let duelKinds: readonly FoeId[] = ALL_DUEL_KINDS;
/** 테스트용: 대열 전투로 넘길 적 종류를 좁힌다 (지도 전투의 협상·포박을 시험할 때). null이면 모두 */
export function setDuelKinds(kinds: readonly FoeId[] | null) {
  duelKinds = kinds ?? ALL_DUEL_KINDS;
}

/** 대열 전투 엔진의 적 종류 (넘기지 않는 적이면 null) */
export function duelFoeId(unit: Unit): FoeId | null {
  if (!isFoeUnit(unit)) return unit.isPlayer ? null : 'person';
  if (unit.forestKing) return 'forestKing';
  // 물속 짐승도 땅에서와 똑같이 대열 전투로 싸운다 (돌고래·수달은 싸움 상대가 아니다)
  if (unit.kind === 'shark' || unit.kind === 'kraken' || unit.kind === 'tentacle' || unit.kind === 'frogfolk') return unit.kind;
  if (unit.kind === 'sixleg' || unit.kind === 'beast' || unit.kind === 'fox') return unit.kind;
  if (unit.kind === 'bear') return 'bear';
  if (unit.kind === 'bandit') return 'bandit';
  if (unit.kind === 'wandbandit') return 'wandBandit';
  if (unit.kind === 'snake') return 'snake';
  if (unit.kind === 'moose') return 'moose';
  if (unit.kind === 'dog') return 'dog';
  // 뒤틀린 자는 재질·사정(반쯤 뒤틀린 장인, 숨긴 식구, 뒤틀린 반 친구, 물속)과 상관없이 모두 넘긴다. 처음 보는 재질은 무른 갑옷으로 선다 (battle/foes.ts)
  if (unit.kind === 'tw') return 'twisted';
  return null;
}

/** 대열 전투 맞은편에 설 수 있는 적의 수 (1~4번 칸) */
const MAX_PACK = 4;
/** 대열 전투에 함께 서는 우리 편 사람 수 (2~4번 칸) */
export const MAX_MATES = 3;

/** 대열 전투로 넘길 수 있는 적 하나인지 */
function duelable(u: Unit): boolean {
  const id = duelFoeId(u);
  if (!id || !duelKinds.includes(id)) return false;
  if (isFoeUnit(u)) return u.hp > 0;
  return !u.isPlayer && u.body.몸통.hp > 0 && u.body.머리.hp > 0;
}

/**
 * 이 싸움을 대열 전투로 넘길지. 넘기면 1번 칸에 설 상대(처음 덤빈 적)를 돌려준다.
 * 인원이 넘치거나 못 서는 이가 섞여도 지도 전투로 떨어뜨리지 않는다: 설 수 있는 만큼만 duelPack·duelAllies가 가까운 순서로 고른다.
 * 지도 전투로 남는 것은 주인공이 뒤틀린 몸일 때다. 오소리·다람쥐는 combat.ts startCombat이 먼저 돌려보낸다
 */
export function duelTarget(participants: Unit[]): Unit | null {
  if (!participants.length || pMonster() || P.story === 'ch1') return null;
  const u = participants[0];
  return duelable(u) ? u : null;
}

/** 1번 칸 적 뒤에 함께 설 적들 (가까운 순서 그대로, 2~4번 칸). 숲의 왕은 늘 혼자고, 숨어 있는 식구는 남의 싸움에 끌려 나오지 않는다 */
export function duelPack(leader: Unit, sides: { enemies: Unit[] }): Unit[] {
  if (duelFoeId(leader) === 'forestKing') return [];
  // 남서 구역의 적은 그 자리의 대열끼리만 싸운다 (map/southwestPosts.ts)
  const post = isFoeUnit(leader) ? leader.post : undefined;
  const road = roadPackById(post);
  if (road && isFoeUnit(leader)) return road.foes.flatMap((_, slot) =>
    slot === leader.slot ? [] : [{ ...makePostFoe(road, slot), x: leader.x, y: leader.y }]);
  if (post) return G.foes.filter((f) => f !== leader && f.post === post && duelable(f) && !f.sleep).slice(0, MAX_PACK - 1);
  return sides.enemies.filter((u) => u !== leader && !(isFoeUnit(u) && u.post) && duelable(u) && duelFoeId(u) !== 'forestKing' && !(isFoeUnit(u) && u.hidden)).slice(0, MAX_PACK - 1);
}

/**
 * 대열 전투의 2번 칸에 설 동료: 함께 설 우리 편(combatSides)의 첫 사람. 마을 사람만 (짐승 동료는 duelBeastAlly)
 */
export function duelAlly(sides: { allies: Unit[] }): Npc | null {
  return duelAllies(sides)[0] ?? null;
}

/** 대열 전투의 2~4번 칸에 설 동료들: 함께 설 우리 편(combatSides) 순서 그대로, 마을 사람만 셋까지 */
export function duelAllies(sides: { allies: Unit[] }): Npc[] {
  return sides.allies.filter((u): u is Npc => !isFoeUnit(u) && !u.isPlayer).slice(0, MAX_MATES);
}

/** 곁에 사람 동료가 없을 때 2번 칸에 설 짐승 동료: 물속 싸움에서 주인공 편에 붙은 돌고래 (units/lakeLife.ts) */
export function duelBeastAlly(sides: { allies: Unit[] }): Foe | null {
  const d = sides.allies.find((u): u is Foe => isFoeUnit(u) && u.kind === 'dolphin' && u.hp > 0);
  return d ?? null;
}

/** 마을 사람의 직업에 맞는 싸움꾼 (대열 전투 직업은 rowDuel.ts JOB이, 출연진 그림은 battle/cast.ts가 이 키로 고른다) */
const ALLY_JOB: Record<string, string> = {
  영주: 'lord', 대장장이: 'blacksmith', '의수 장인': 'blacksmith', '목수 겸 수레공': 'blacksmith', '의수 장인 제자': 'blacksmith', '목수 제자': 'blacksmith', '의수상점 안주인': 'merchant', '목수집 안주인': 'merchant', 재봉사: 'tailor', 의원: 'physician',
  '방앗간 주인': 'miller', '방앗간 일꾼': 'miller', '여관 주인': 'innkeeper', 조리사: 'innkeeper', 제빵사: 'innkeeper',
  운반꾼: 'scout', 흙꾼: 'earthWorker', 농부: 'farmer', '농사 품꾼': 'farmer', 강꾼: 'riverWorker',
  '숲 사냥꾼': 'forestHunter', '다친 사냥꾼': 'forestHunter', 헌터: 'hunter', '상단 호위': 'hunter', 경비병: 'guard', 경비대장: 'guard',
  기사: 'knight', 교사: 'teacherKnight', '세금 실무자': 'official', 징세관: 'official', '연방 관리': 'official', '보온석 관리인': 'stoneKeeper',
  상인: 'merchant', '잡화점 주인': 'merchant', '잡화점 안주인': 'merchant', '무역주 상인': 'merchant', '외지 행상인': 'merchant',
  '다친 여행자': 'scout', 학생: 'youth', '잡화점 아들': 'youth', '현자 가문': 'youth', 현자: 'official',
};
/** 싸움 직업(Npc.fightJob, battle-dd/roster.ts의 key) → 대치 그림 키. 제 그림이 없는 직업은 가까운 그림을 빌린다. 괴인의 그림은 아직이다 */
const FIGHT_CAST: Record<string, string> = {
  scout: 'scout', physician: 'physician', knight: 'knight', captain: 'teacherKnight', guard: 'guard', hunter: 'hunter', smith: 'blacksmith', archer: 'forestHunter',
  herbalist: 'physician', tailor: 'tailor', innkeeper: 'innkeeper', merchant: 'merchant', keeper: 'forestHunter', frost: 'frostMage', mika: 'youth',
};
/** 몸과 직업으로 정하는 싸움꾼 (찬 물건은 보지 않는다) */
function allyBodyKey(n: Npc): string {
  if (n.fightJob && !oldBody(n)) return FIGHT_CAST[n.fightJob];
  if (n.mat?.includes('냉기') || n.mat?.includes('얼음')) return 'frostMage';
  if (n.loner) return 'earthWorker'; // 철의 기사와 같은 앞줄 직업. 세기는 rowDuel.ts withAce
  if (oldBody(n)) return 'elder';
  return ALLY_JOB[n.job] ?? 'youth';
}
/** 동료의 출연진 그림 키 (초상화와 같이 바람통 팔찌를 찬 사람은 팔찌 마법사 그림) */
export function allyFighterKey(n: Npc): string {
  return n.item === '바람통 팔찌' ? 'braceletMage' : allyBodyKey(n);
}

/** 제 대치 그림이 따로 있는 동료 */
export const ownCast = (n: Npc) => (isClara(n) ? 'clara' : isClaraFriend(n) ? 'classmate' : undefined);

/** 저택 당주는 싸움 직업과 상관없이 제 그림으로 선다 (2027-01-01 사용자가 고른 그림) */
export const npcCastId = (n: Npc) => castFor(n.job === '당주' ? 'manorMaster' : allyFighterKey(n), n.gender ?? 'M', n.id)?.id;

/** 대열 전투를 연다 (combat.ts startCombat 또는 대본 장면이 부른다) */
export function startDuel(foe: Unit, ally: Npc | null = null, pack: Unit[] = [], settleGratitude?: () => void, script?: DuelScript, beast: Foe | null = null, more: Npc[] = []) {
  finishTurn(); // 나눠 돌던 턴을 끝내고 싸움을 연다 (core/turn.ts)
  if (duelOpen()) return;
  dropCarriedCorpse(true);
  const foes = [foe, ...pack];
  for (const f of foes) {
    if (isFoeUnit(f)) { if (!roadPackById(f.post)) f.provoked = true; }
    else f.attitude = '적대';
  }
  if (!script?.noWriteBack) recordCombatEncounter(foes.filter(isFoeUnit));
  if (!script) rememberPlayerFight(foes.filter((u): u is Npc => !isFoeUnit(u))); // 맞붙은 마을 사람과 식구의 기억 (village/playerGrudge.ts)
  G.paused = true;
  stopObserve();
  G.sel = null;
  G.inspected = null;
  const id = duelFoeId(foe);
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
    beast: '등의 가시를 곤두세우고 이쪽을 노려본다.',
    fox: '귀를 세우고 이빨을 드러낸다.',
    person: '앞을 가로막으며 싸울 자세를 잡는다.',
  };
  const foeName = script?.foeName ?? (isFoeUnit(foe) ? foe.name : who(foe));
  const post = isFoeUnit(foe) ? postById(foe.post) : undefined;
  if (post) log(post.open);
  else log(`${J(foeName, '이', '가')} ${(id && opening[id]) ?? '바위 사이에서 몸을 일으킨다. 물러설 자리가 좁다.'}`);
  if (pack.length && !post) log(`뒤쪽에 ${pack.length} 더 붙어 서 있다.`);
  if (ally) for (const n of [ally, ...more.slice(0, 2)]) log(`${J(who(n), '이', '가')} 곁으로 와 뒤에 선다.`);
  else if (beast) log(`${J(beast.name, '이', '가')} 곁으로 와 뒤에 선다.`);
  const mates = ally ? [ally, ...more.slice(0, 2)] : [];
  const row = makeRowDuel(foe, pack, mates, ally ? null : beast, script);
  mountRow(row, foe, pack, mates, settleGratitude, script);
}

function mountRow(row: RowDuel, foe: Unit, pack: Unit[], mates: Npc[], settleGratitude?: () => void, script?: DuelScript) {
  if (!script && P.arm && armHidden([foe, ...pack])) log('보는 눈이 있다. 소매를 내려 오른팔을 감추고 손에 든 것으로 싸운다.');
  ROW = { foe, pack, mates, row, handle: { destroy() {} }, settleGratitude, script };
  ROW.handle = showRow(row, finishRow);
}

const nearPlayer = (u: Unit) => cheb(u, P) <= JOIN_RANGE && samePlayerSpace(u.x, u.y);

/** 자리 확인은 누를 때 다시 한다. 빈자리 유무는 꽉 찼을 때의 안내에 따로 쓴다. */
export function canJoinFieldDuel(field: FieldBattle): boolean {
  if (P.gone || P.spectator || G.dead || G.monthRun || G.paused || CB || duelOpen() ||
      dialogOpen() || panelOpen() || observing() || !G.fieldBattles?.includes(field)) return false;
  const crew = fieldParticipants(field);
  return !!duelTarget(crew.filter(isFoeUnit)) &&
    !crew.some((u) => !isFoeUnit(u) && (attitudeOf(u) === '적대' || u.arrest || u.key === 'arrest' || u.chaseP)) &&
    crew.some((u) => nearPlayer(u) && awareOf(u.x, u.y, 'sight') === 'seen');
}

/** 선제공격도 이 경로를 쓴다. 합류 조건이 안 맞으면 호출자가 기존 공격을 처리한다. */
export function joinFieldDuel(field: FieldBattle): boolean {
  finishTurn();
  if (!G.fieldBattles?.includes(field)) return true;
  if (!canJoinFieldDuel(field)) return false;
  if (!fieldHasRoom(field)) {
    log('엉겨 싸우고 있어 끼어들 틈이 없다.');
    return true;
  }
  const companions = G.npcs.filter((n) => isCompanion(n) && canFight(n) && !isDowned(n.body) && nearPlayer(n) && !npcFieldBattle(n))
    .sort((a, b) => cheb(a, P) - cheb(b, P));
  const row = takeFieldBattle(field, companions);
  if (!row) return true;
  const [foe, ...pack] = row.foes.map((s) => s.ref);
  dropCarriedCorpse(true);
  recordCombatEncounter([foe, ...pack].filter(isFoeUnit));
  G.paused = true;
  G.sel = null;
  G.inspected = null;
  log('싸움에 끼어들었다.');
  mountRow(row, foe, pack, row.mates.map((m) => m.ref).filter((u): u is Npc => !isFoeUnit(u)));
  return true;
}

/** 끝난 대열 전투를 세계로 돌려준다. 한 라운드가 2분이다 */
function finishRow() {
  if (!ROW) return;
  const { foe, mates, row, handle, settleGratitude, script } = ROW;
  ROW = null;
  handle.destroy();
  if (script?.noWriteBack) {
    if (script.keepWounds && !creatorOn()) hurtBody(P.body, row.from - (heroFell(row) ? 0 : row.hero.hp / row.hero.max), row.friendArm);
    G.paused = false;
    render();
    const over = row.battle.outcome;
    script.onEnd?.(over === 'lose' || heroFell(row) ? 'down' : over === 'fled' ? 'flee' : 'win', heroActed(row), over === 'win' && !row.battle.ranOut);
    return;
  }
  // 품삯은 함께 나선 사람과 나누고, 라그나가 낀 싸움이면 마지막으로 죽인 사람이 다 갖는다 (village/questBoard.ts)
  const last = Object.entries(row.battle.slain).filter(([id]) => id.startsWith('foe')).at(-1)?.[1];
  const killer = row.mates.find((m) => m.unit.id === last)?.ref;
  const grade = script ? 0 : twistedGrade(row.foes.map((s) => s.ref), rowEnds(row));
  // 함께 싸운 주민도 배운다. 정해 둔 세기의 사람(라그나·올리버·철의 기사·토벌대)은 그대로다
  const beside = row.mates.map((m) => m.ref).filter((u): u is Npc => !isFoeUnit(u));
  const teach = (points: number, only?: Npc) => {
    for (const n of only ? [only] : beside) {
      if (!G.npcs.includes(n) || isAce(n) || n.name === IRON_KNIGHT || isPartyMember(n)) continue;
      const up = gainMateExp(n, levelOf(n), points);
      if (up) log(up);
    }
  };
  const arm = armFought(row);
  withClaim({ teach, arm, mates: mates.filter((n) => n.follow), loner: mates.some((n) => n.loner), killer: killer && !isFoeUnit(killer) ? killer : null }, () => {
    const job = jobNow(P); // 유물 무기가 이 싸움에서 다해도 경험은 싸운 직업에 쌓인다
    applyRow(row);
    settleGratitude?.();
    afterDuel(row.battle.outcome, heroFell(row), rowRounds(row), row.battle.broke ? '뒤틀린 자' : isFoeUnit(foe) ? foe.name : who(foe), mates, row.foes.map((s) => s.ref), rowEnds(row), !!row.battle.broke, () => {
      for (const as of arm ? [job, ARM_JOB] : [job]) {
        const got = gainExp(P, grade, as);
        if (got) log(got);
      }
      teach(grade);
    });
  });
}

/** 이 싸움에서 쓰러뜨린 뒤틀린 자 가운데 가장 센 굳은 몸의 등급 (일반 1 ~ 전설 4). 없으면 0 */
const GRADES = ['일반', '희귀', '영웅', '전설'];
const twistedGrade = (foes: Unit[], ends: FoeEnd[]) => Math.max(0, ...foes.map((f, i) => (isFoeUnit(f) && duelFoeId(f) === 'twisted' && ends[i].over === 'win' && ends[i].mine !== false ? GRADES.indexOf(bodyGradeOf(f)) + 1 : 0)));

/** 뒷정리: 흐른 시간·의원에서 깨어나기·오른팔·생포 처분·범인. ends는 foes와 같은 순서다. broke = 뒤틀린 동료가 적을 다 죽이고 주인공을 눕힌 판 */
function afterDuel(over: Outcome | null, fell: boolean, ticks: number, foeName: string, mates: Npc[], foes: Unit[], ends: FoeEnd[], broke: boolean, learn: () => void) {
  // 주인공이 쓰러졌어도 적이 다 죽었으면 자리는 빈다 (뒤틀린 동창이 도적을 죽인 판)
  const cleared = (over === 'win' && !fell) || broke;
  postFought(foes.filter(isFoeUnit), cleared, foes.filter((f, i): f is Foe => isFoeUnit(f) && ends[i]?.over === 'calm'), over === 'fled');
  const post = foes.find((f): f is Foe => isFoeUnit(f) && !!f.post)?.post;
  const hired = cleared && questWon(post); // 여관 게시판의 의뢰 (village/questBoard.ts)
  if (cleared && !hired) learn(); // 의뢰로 이겼으면 품삯을 받을 때 쌓인다
  // 싸우는 동안 흐른 시간: 지도 전투처럼 2분씩 세계 시계를 돌린다
  for (let i = 0; i < ticks; i++) combatClock();
  if (over === 'fled') foes.forEach((f, i) => {
    if (!isFoeUnit(f) && ends[i].over === 'fled') f.retreatUntil = G.mins + 2 * RETREAT_SLEEP;
  });
  G.paused = false;
  if (G.dead) {
    render();
    return;
  }
  if (fell || over === 'lose') {
    playSfx('hurt');
    outingFell(); // 외출 중이었으면 주운 것을 잃는다 (집으로 옮기기 전에)
    const rescuer = mates.find((n) => G.students.includes(n) && G.npcs.includes(n) && n.body.몸통.hp > 0 && n.body.머리.hp > 0);
    wakeInClinic(foeName, rescuer?.name);
    render();
    return;
  }
  outingFought(foes, over === 'fled');
  render();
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
  // 마법사 살해 미스터리 4장 범인이 설득·거래로 물러난 경우 (pacify.ts finishPeacefulExit과 같다)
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
  /** 쓰러짐·물러남이면 그 결과, 판이 끝날 때 서 있었으면 판의 결과(달아남·쓰러짐) */
  over: Outcome | null;
  profile: FoeProfile;
  /** false면 동료가 뒤틀린 판에서 주인공 손에 죽지 않은 적. 돈도 소문도 주인공 몫이 아니다 */
  mine?: false;
  peace?: { kind: 'surrender' | 'silver' | 'food' | 'bond' | 'scare'; text: string };
  gearEnd?: 'dew' | 'soap' | 'rubberBand';
  /** 세계에서 입은 상처 × 판의 체력 */
  ratio: number;
}

/** 적마다의 결과를 적은 뒤: 연대기, 한 번에 거두는 전리품, 달아난 자리 */
export function tallyFoes(foes: Unit[], ends: FoeEnd[], kills: Foe[], foeName: string, lost: boolean, script?: { by?: string; say?: SpoilSay }) {
  const foe = foes[0];
  // 인생 연대기: 진 싸움, 숲의 왕과 뒤틀린 자를 쓰러뜨린 싸움은 늘, 다른 짐승·도적은 처음 한 번만
  if (lost) addLifeMoment({ kind: 'fight', text: `${foeName}에게 쓰러졌다.` });
  ends.forEach((e, i) => {
    const f = foes[i];
    if (e.over !== 'win' || e.mine === false || !f || !isFoeUnit(f)) return;
    const big = e.profile.id === 'forestKing' || (f.post ? !!postSpec(f)?.boss : e.profile.id === 'twisted');
    addLifeMoment({ kind: 'fight', key: big ? undefined : `win:${e.profile.id}`, text: `${big ? '' : '처음으로 '}${J(f.name, '을', '를')} 쓰러뜨렸다.` });
  });
  if (kills.length) {
    const others = new Set(kills.filter((f) => ends[foes.indexOf(f)].mine === false));
    const loot = claimKills(kills, { ...script, others }); // 지도 전투와 같은 전리품·길목 위기 풀림
    if (loot.length) playSfx('coin');
    if (foes.length === 1) log(`${J(isFoeUnit(foe) ? foe.name : who(foe), '이', '가')} 쓰러졌다.${loot.length ? ` 얻은 것: ${loot.join(', ')}.` : ''}`);
    else if (loot.length) log(`얻은 것: ${loot.join(', ')}.`);
  }
  if (!lost && ends.some((e, i) => e.over === 'fled' && e.profile.id !== 'forestKing' && foes[i])) {
    stepAway(foe);
    log(`${foeName}에게서 달아났다. 더 쫓아오지 않는다.`);
  }
}

/** 생포 처분 창에 넘길 최소한의 전투원 (pacify.ts는 isFoe·ref·name·dead·fled만 본다) */
const capturedFighter = (foe: Foe) => ({ isFoe: true, ref: foe, name: foe.name, dead: false, fled: false }) as unknown as Fighter;
const capturedNpcFighter = (npc: Npc) => ({ isFoe: false, ref: npc, name: who(npc), dead: false, fled: false }) as unknown as Fighter;

/** 유물로 제압한 결과 한 줄 */
export const gearEndLine = (name: string, by: NonNullable<FoeEnd['gearEnd']>) => `${J(name, '이', '가')} ${by === 'dew' ? '이슬을 맞고 잠든다' : by === 'soap' ? '힘이 빠져 주저앉는다' : '고무줄에 묶여 움직임을 멈춘다'}.`;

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
      log(gearEndLine(name, e.gearEnd));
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
  if ((e.over === 'fled' || e.over === 'lose') && n.attitude === '적대') {
    n.attitude = '경계';
  }
}

/**
 * 곰·도적·짐승·뒤틀린 자 하나의 결과. 쓰러뜨렸으면 true (전리품은 tallyFoes가 한 번에 거둔다).
 * 무리(many)에서 쓰러진 적은 저마다 한 줄씩 남긴다. 달아난 자리와 그 문장은 tallyFoes가 한 번만 남긴다
 */
export function applyOther(e: FoeEnd, foe: Foe, many: boolean): boolean {
  const p = e.profile;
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
        log('뒤틀린 자가 먹이를 움켜쥔다. 더 다가오지 않는다.');
      } else {
        wildlifeFed(foe);
        log(`${J(foe.name, '이', '가')} 먹이를 물고 돌아선다. 덤불 속으로 사라진다.`);
      }
      break;
    case 'ran':
      G.foes = G.foes.filter((x) => x !== foe);
      if (G.sel === foe) G.sel = null;
      log(`${J(foe.name, '이', '가')} 달아났다.`);
      break;
    case 'fled':
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, RETREAT_SLEEP);
      break;
    default:
      break;
  }
  return false;
}

/** 숲의 왕 판의 결과 */
export function applyForestKing(over: Outcome | null, foe: Foe) {
  switch (over) {
    case 'win': {
      G.foes = G.foes.filter((x) => x !== foe);
      if (G.sel === foe) G.sel = null;
      const core = grantHuntedForestCore();
      forestKingFell();
      forestKingWon();
      if (core) playSfx('coin');
      log(core ? '숲의 왕이 무너진다. 이끼 낀 갑옷 속에서 주먹만 한 핵이 굴러 나온다. 다른 핵보다 무겁고, 아직 따뜻하다.' : '숲의 왕이 무너진다.');
      break;
    }
    case 'subdued':
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, 120);
      log('숲의 왕이 무릎을 꿇고 쓰러진다. 돌 틈으로 숨만 오간다.');
      break;
    case 'calm':
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, 60);
      log('숲의 왕이 고기를 끌어안고 바위 그늘로 물러난다. 먹는 동안 이쪽을 보지 않는다.');
      break;
    case 'fled':
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, RETREAT_SLEEP);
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
