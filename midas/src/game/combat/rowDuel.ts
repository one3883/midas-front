// 마을의 평소 싸움을 대열 전투(battle-dd/, 다키스트 던전 1 규칙)로 연다.
//
// 어느 싸움을 넘길지, 시작 기록과 끝난 뒤의 뒷정리(시간·의원·전리품·생포)는 combat/duel.ts가 정한다. 여기서는
//   세계 사람·적 → 대열 전투의 직업·적 (수치는 원작 그대로, 이름과 그림만 세계 것)
//   말 걸기 단추에 올릴 일 (rules/combatPeace.ts와 combat/pacify.ts의 규칙 그대로)
//   끝난 판 → 세계의 몸·긴장·물건·적의 결과
// 만 맡는다. 짝을 고른 까닭과 표는 docs/combat.md 10장.
//
// 몸: 세계 부위 체력을 모두 더한 비율로 들어가고, 잃은 비율만큼 여러 부위가 다쳐 나온다. 팔다리를 잃지는 않는다(2026-12-25 사용자 결정).
// 결정성: 판은 세계 시각으로 정한 시드로만 굴린다. 세계 난수(chance·rpick)를 부르지 않는다.

import { J } from '../core/korean';
import { G } from '../core/state';
import { hourOf } from '../core/time';
import type { Body, Foe, Npc, PartName, RelicArm } from '../core/types';
import '../battle-dd/battle-dd.css';
import { armsReady, armUsed, battleSnapshot, canRetry, chooseArm, grip, joinWorldBattle, mkUnit, newBattle, resumeBattle, shellUp, type BagItem, type Battle, type Offer, type Rescue, type Script, type Talk, type Arm, type ArmForm, type Unit as Fighter } from '../battle-dd/engine';
import { capOf, forgeOf, fullTier, grown, type Tier } from '../battle-dd/growth';
import { FOES as ROW_FOES } from '../battle-dd/monsters';
import { HEROES, LONG, type Profile, type Skill } from '../battle-dd/roster';
import { mountBattle, type Kit } from '../battle-dd/view';
import { FOES, twistedFoe, type FoeId, type FoeProfile } from '../battle/foes';
import { twistedArtKey } from '../battle/twistedArt';
import { indoor, parentsH } from '../map/map';
import { leftArmAttackMul } from '../player/limbLoss';
import { creatorAttackMul, creatorOn } from '../player/creatorMode';
import { ITEM_NAMES, countItem, removeItem } from '../player/inventory';
import { P, pname } from '../player/player';
import { RELICS, equipped, legendGear } from '../player/relics';
import { spendRelic } from '../player/relicUse';
import { asleepText, RELIC_ARM_WEAR, RELIC_MAX, relicDur, usesLeft } from '../rules/relicWear';
import { armDur, armsAtHand, armsOf, heldKind, jobNow, jobOfKind, kindName, relicArmName, relicWorn, wearArm } from '../rules/relicArms';
import { gainStamina, MAX_STAMINA } from '../player/stamina';
import { outingLunch, takeLunch } from './outing';
import { bondAppealChance, bribeFoodChance, bribeSilverCost, scareChance, surrenderChance, type ScareMethod } from '../rules/combatPeace';
import { armorIcon, armorName, gearIcon, gearItemName } from '../rules/gearStages';
import { plainMat } from '../rules/materials';
import { ARM_JOB, armorRank, expLevel, expLine, jobGrowth, jobName, learnLevel, tierNow, weaponRank } from '../rules/experience';
import { equippedIn, readyWeapon } from '../rules/weapons';
import { paintItem } from '../ui/itemIcons';
import { portraitUrl } from '../ui/portrait';
import { log } from '../ui/log';
import type { Unit } from '../units/awareness';
import { isFoeUnit } from '../units/awareness';
import { isCrafted } from '../units/crafted';
import { IRON_KNIGHT } from '../units/dialogue';
import { addTension, isOliver, npcDie, who } from '../units/people';
import { PLAYER_ID } from '../units/thoughts';
import { twistNpc } from '../village/economy';
import { devoteCompanion, offerBody } from '../village/familyDevotion';
import { recoverBattleRelics } from '../village/relicTrade';
import { foughtTogether } from '../village/gifts';
import { lostOnMyWatch, thankSaver } from '../village/traces';
import { isCompanion } from './combat';
import { gearEndLine, allyFighterKey, applyForestKing, applyOther, duelFoeId, npcCastId, ownCast, personFate, tallyFoes, type DuelScript, type FoeEnd } from './duel';
import { duelBackdrop, duelNight } from './duelBackdrop';
import { withCraft } from './materialSkills';
import { armHidden } from './rightArm';
import { mateTension } from './mateTension';
import { ENDLESS, armUses, habitOfArm, wearHeld, withRelics } from './familyArms';
import { battleRelicGear, battleRelicSkills, SCYTHE } from '../rules/gameRelics';
import { DINNER, famish, warnArmFull } from '../player/hunger';
import { rungOf, spared } from './firstLadder';
import { playerRelicStrikes } from './attacks';
import { postById, postSpec } from '../units/postZones';
import { roadPackById } from '../map/southwestRoadPacks';
import { syncPostFoeState } from '../village/southwestPosts';
import { baitInBag, isNamedTwisted, negotiateFoodName, negotiateFoodsInBag } from './pacify';

// ───────── 세계 사람 → 직업 ─────────

/** 마을 싸움꾼(duel.ts ALLY_JOB의 값) → 대열 전투 직업 */
const JOB: Record<string, string> = {
  lord: 'captain', blacksmith: 'smith', tailor: 'tailor', physician: 'physician', miller: 'smith', innkeeper: 'innkeeper', scout: 'scout',
  earthWorker: 'captain', farmer: 'guard', riverWorker: 'captain', forestHunter: 'archer', hunter: 'hunter', guard: 'guard', knight: 'knight',
  teacherKnight: 'captain', official: 'merchant', stoneKeeper: 'herbalist', merchant: 'merchant', youth: 'scout', elder: 'herbalist',
  frostMage: 'frost', braceletMage: 'scout',
};
/** 이 사람의 대열 전투 직업. 새 판부터는 저마다 정해져 있고(village/townRoles.ts), 없으면 하는 일로 정한다 */
export const fightKey = (n: Npc): string => n.fightJob ?? JOB[allyFighterKey(n)] ?? 'scout';
const ODD_JOB = '괴인', BOLT_JOB = '번개 마법사', GLASS_JOB = '[임시] 유리 마법사', SHED_JOB = '[임시] 허물 마법사';
/** 주민 정보에 적는 싸움 직업과 경험 단계 */
export const fightLine = (n: Npc): string => `${withOwnNames({ job: HEROES.find((h) => h.key === fightKey(n))!.name, skills: [] as Skill[] } as Profile, n).job} · 경험 ${n.exp?.have ? expLine(n.exp) : `${levelOf(n)}단계`}`;
/** 빌린 직업의 기술에 제 몸에 맞는 이름을 단다. 수치는 그대로다 */
function withOwnNames(p: Profile, n: Npc): Profile {
  if (n.odd) return { ...p, job: ODD_JOB, skills: renamed(p.skills, n.odd === 'tail' ? TAIL : CAP) };
  if (n.fightJob !== 'frost' || /냉기|얼음/.test(n.mat)) return p;
  if (/전기|번개/.test(n.mat)) return { ...p, job: BOLT_JOB, skills: thunder(p.skills) };
  const shed = n.mat.startsWith('허물');
  return { ...p, job: shed ? SHED_JOB : GLASS_JOB, skills: renamed(p.skills, shed ? SHED : GLASS).map((s) => ({ ...s, el: undefined })) };
}
/** 싸우는 일을 하는 사람이 처음부터 지닌 경험 단계. 나머지는 갓 나선 사람(0) */
const TRAINED: Record<string, number> = { 기사: 3, 교사: 3, 경비대장: 3, 헌터: 2, '상단 호위': 2, 경비병: 1, '숲 사냥꾼': 1 };
/** 이터널 던전 최종보스도 혼자 잡는 두 사람: 라그나와 경비대장 올리버 (2026-12-28 사용자 결정). 자리를 이어받은 다른 경비대장은 아니다 */
export const isAce = (n: Npc) => !!n.loner || isOliver(n);
export const levelOf = (n: Npc) => (n.name === IRON_KNIGHT || isAce(n) ? 5 : Math.max(TRAINED[n.job] ?? 0, n.exp?.level ?? 0));
/** 이 사람의 갑옷 단계(0~4). 처음에는 경험 단계에 맞는 것을 입고 있고, 그 뒤로는 대장간에서 돈을 내야 오른다 (village/armorer.ts, 2027-01-01 사용자 결정) */
export const armorOf = (n: Npc) => n.armorTier ?? capOf(levelOf(n));
const tierOf = (n: Npc): Tier => ({ ...fullTier(levelOf(n)), armor: armorOf(n) });
/** 라그나는 제 키만 한 대검을 쓴다 (2026-12-29 사용자 결정). 빌린 기술의 이름만 바꾼다 */
const GREATSWORD = { crush: '대검 내려찍기', counter: '대검으로 받아치기', far: '대검으로 맨 뒤 꿰뚫기' };
/** 올리버가 숨이 끊어질 동료 앞에 끼어들 때의 말 (사용자가 쓴 대사) */
export const OLIVER_GUARD = '아직 쓰러질 때가 아니다. 내 등 뒤로 물러나.';
/** 몸을 바꿨다 되돌리는 것이 워낙 빨라 보스처럼 한 라운드에 두 번 움직인다. 배수는 혼자 네 보스와 붙여 재고 골랐다 (docs/combat.md 14장) */
const ACE = { turns: 2, times: 2.5 };
function withAce(p: Profile, n: Npc): Profile {
  if (!isAce(n)) return p;
  const [lo, hi] = p.dmg.map((x) => Math.round(x * ACE.times));
  // 라그나는 맨 뒤에 선 적에게도 파고든다. 경비병의 기술을 그대로 빌린다
  const far = n.loner ? grown(HEROES.find((h) => h.key === 'guard')!, fullTier(levelOf(n))).skills.filter((s) => s.id === 'far') : [];
  return { ...p, turns: ACE.turns, hp: Math.round(p.hp * ACE.times), dmg: [lo, hi], skills: n.loner ? renamed([...far, ...p.skills], GREATSWORD) : p.skills };
}

const DOLPHIN: Record<string, string> = {
  thrust: '머리로 들이받기', far: '물살로 치기', shout: '높은 울음', gash: '이빨로 물기', break: '휘젓고 지나가기', fire: '숨 고르기', rend: '세게 물어뜯기',
};
/** 아직 아무것도 들지 않은 주인공(새 1장·4장): 맨손 길잡이의 기술 넷에 이름만 바꿔 단다 */
const BARE = { slice: '주먹질', close: '돌 던지기', aim: '숨 고르고 노리기', vein: '할퀴기' };
export const renamed = (skills: Skill[], names: Record<string, string>): Skill[] => skills.map((s) => (names[s.id] ? { ...s, name: names[s.id] } : s));
export const heroOf = (key: string, tier: Tier, name: string, art: string | undefined): Profile => {
  const p = grown(HEROES.find((h) => h.key === key)!, tier);
  return { ...p, name, art: art ?? p.art, forge: forgeOf(tier) };
};

/** 우리 편으로 싸우는 마을 사람: 직업마다 정해 둔 기술과 수치 */
const captainArt = 'knight-m-01';
/** 제 전투 그림이 따로 있는 사람 (art/combat/cast/, scripts/build-four.mjs). 자리를 이어받은 다른 경비대장은 기사 그림이다 */
const ownArt = (n: Npc) => (n.loner ? 'ragna' : isOliver(n) ? 'oliver' : undefined);
const captainSword = (p: Profile): Profile => ({ ...p, skills: renamed(p.skills, { thrust: '칼 베기' }) });
/** 유물 무기를 지닐 형편이 안 되는 일. 싸움 직업이 정해지지 않은 옛 저장에서만 본다 */
const POOR_JOBS = new Set(['농부', '흙꾼', '운반꾼', '품꾼', '농사 품꾼', '강꾼', '학생']);
/**
 * 서민과 주인공 식구가 아니면 누구나 기본 유물 무기를 든다 (2027-01-02 사용자 결정). 그 사람에게 붙은 것이라 팔거나 물려받지 못하고, 닳지 않고, 버릇이 없다.
 * 세기는 경험이 정하는 제 무기 등급 그대로이고, 재질 갑옷을 뚫는 것만 다르다. 빈자리를 채운 사람(Npc.filled)도 든다
 */
export const ownsRelicArm = (n: Npc): boolean => !n.common && n.home !== parentsH && n.home !== P.home && n !== G.students[0] && (!!n.fightJob || !POOR_JOBS.has(n.job));
/** 무기 자체가 유물이거나 재질로 싸우는 주민: 기본 유물 무기, 냉기 재질, 때릴 때마다 몸을 근육으로 바꿨다 되돌리는 라그나 */
const strongArm = (n: Npc) => (ownsRelicArm(n) || isOliver(n) || n.loner || fightKey(n) === 'frost' ? { power: true as const } : {});
export function mateProfile(n: Npc, art?: string): Profile {
  const tier = tierOf(n);
  const captain = n === G.captain && n.job === '경비대장';
  const portrait = art ?? ownArt(n) ?? (captain ? captainArt : ownCast(n) ?? npcCastId(n));
  return withRelics(n, fightKey(n), tier, (t) => {
    const armed = withCraft(withOwnNames(withAce(heroOf(fightKey(n), t, who(n), portrait), n), n), n, t);
    const p = { ...armed, worldGear: npcGear(n), ...strongArm(n) };
    if (captain) {
      const riposte = HEROES.find((h) => h.key === 'captain')!.riposte;
      return { ...captainSword(p), lethalGuard: true, riposte, ...(isOliver(n) && { guardSay: OLIVER_GUARD }) };
    }
    return n.loner ? { flash: true, job: n.job, ...p } : p;
  });
}
/** 주민이 낀 장신구 */
const npcGear = (n: Npc) => battleRelicGear(n, [fightKey(n)]);

/** 칸마다 쓸 수 있는 자리로 본, 서기 좋은 칸 */
export const likes = (p: Profile) => {
  const all = p.skills.filter((s) => s.side === 'enemy').flatMap((s) => s.launch);
  return all.length ? all.reduce((n, r) => n + r, 0) / all.length : 2.5;
};
/** 자리가 정해진 적(남서 구역)은 자료에 적힌 차례대로 선다 */
export const slotOf = (u: Unit) => (isFoeUnit(u) && u.post ? u.slot ?? 0 : 0);
/** 그 칸에서 쓸 수 있는 기술부터 넷. 오른팔을 쓰는 사람은 모두 들고 나간다 */
export const pickSkills = (p: Profile, rank: number) => (p.key === 'mika' ? p.skills : [...p.skills].sort((x, y) => Number(y.launch.includes(rank)) - Number(x.launch.includes(rank))).slice(0, 4));

// ───────── 세계 적 → 원작 적 ─────────

/** 적마다: 수치를 빌리는 원작 적, 그림, 기술 이름 */
const LOOK: Partial<Record<FoeId, { base: string; art?: string; names?: Record<string, string> }>> = {
  bear: { base: 'ghoul_A', art: 'bear', names: { rend: '할퀴기', skull_toss: '흙더미 끼얹기', howl: '포효' } },
  moose: { base: 'formless_melee_A', art: 'moose', names: { formless_melee_attack: '뿔로 들이받기' } },
  dog: { base: 'rabid_dog_A', art: 'dog' },
  fox: { base: 'rabid_dog_A', art: 'fox' },
  snake: { base: 'spider_spitter_A', art: 'snake' },
  sixleg: { base: 'carrion_eater_A', art: 'sixleg' },
  beast: { base: 'carrion_eater_A', art: 'sixleg' }, // 가시등 도마뱀: 제 그림이 나올 때까지 같은 알둥지 짐승의 그림과 수치를 빌린다
  shark: { base: 'fishman_crabby_A', art: 'shark', names: { the_pinch: '물어뜯기', pincer_smack: '꼬리로 후려치기' } },
  kraken: { base: 'octotank_A', art: 'kraken', names: { octo_cestus: '다리로 후려치기', octo_guard: '다리 오므리기' } },
  tentacle: { base: 'shambler_tentacle_A', art: 'tentacle' },
  forestKing: { base: 'unclean_giant_B', art: 'forest-king', names: { club_smack: '내려찍기', confusion_spores: '땅울림', poison_spores: '이끼 뿌리기' } },
  frogfolk: { base: 'fishman_harpoon_A', art: 'frogfolk', names: { fish_cutlass: '앞발로 후려치기', fish_harpoon: '혀로 낚아채기' } },
};
/** 지팡이 도적은 얼음 마법사의 기술을 번개로 부린다. 젖은 상대에게는 25% 더 아프다 (2026-12-28 사용자 결정) */
const WAND = { freeze: '상처 지져 막기', shard: '지팡이로 지지기', hail: '번개 흩뿌리기', chill: '겁주는 속삭임', rime: '번개로 찍기', grip: '번개로 굳히기', drag: '번개로 끌기' };
const thunder = (skills: Skill[]): Skill[] => renamed(skills, WAND).map((s) => (s.el ? { ...s, el: 'spark' as const, shock: 25 } : s));
/** 냉기도 전기도 아닌 저택 사람: 재질을 모르므로 이름만 바꾸고 속성은 뗀다 */
const GLASS = { freeze: '[임시] 상처 덮어 막기', shard: '[임시] 유리 손톱', hail: '[임시] 유리 조각 퍼붓기', chill: '[임시] 눈부신 빛', rime: '[임시] 유리로 찍기', grip: '[임시] 발밑 굳히기', drag: '[임시] 유리 줄로 끌기' };
/** 저택 당주 (village/manorMaster.ts). 유리와 같이 이름만 바꾸고 속성은 뗀다 */
const SHED = { freeze: '[임시] 새 껍질 덮기', shard: '[임시] 껍질 조각 날리기', hail: '[임시] 껍질 비늘 퍼붓기', chill: '[임시] 차가운 눈길', rime: '[임시] 굳은 껍질로 찍기', grip: '[임시] 허물로 감싸기', drag: '[임시] 껍질 실로 끌기' };
/** 약초꾼의 집 네 사람 (village/oddHouse.ts): 미카의 기술에 이름만 바꾼다 */
const TAIL = { wake: '[임시] 꼬리 풀기', sleep: '[임시] 꼬리 감추기', bind: '[임시] 꼬리로 감기', spew: '[임시] 독니 뿜기', hold: '[임시] 숨 고르기', smash: '[임시] 꼬리로 내려치기', dash: '[임시] 미끄러져 덮치기', back: '[임시] 몸 틀어 빠지기', rake: '[임시] 꼬리로 휩쓸기', claw: '[임시] 있는 힘껏 조르기' };
const CAP = { wake: '[임시] 갓 펼치기', sleep: '[임시] 갓 접기', bind: '[임시] 균사로 묶기', spew: '[임시] 포자 뿜기', hold: '[임시] 숨 고르기', smash: '[임시] 갓으로 들이받기', dash: '[임시] 머리로 밀치기', back: '[임시] 포자 뒤로 숨기', rake: '[임시] 타는 포자 흩뿌리기', claw: '[임시] 포자 한꺼번에 터뜨리기' };
/** 뒤틀린 자는 재질과 상관없이 모두 원작 버섯 거인의 3레벨 수치로 싸운다. 재질은 그림만 가른다 (2026-12-31 사용자 결정) */
const TWISTED = 'unclean_giant_B';
/** 뒤틀린 자는 주민처럼 따져 보고 기술과 상대를 고른다 (2026-12-31 사용자 결정). 보스 자리는 부르기·표식 같은 저마다의 순서가 있어 원작 두뇌를 그대로 쓴다 */
const wise = (p: Profile): Profile => ({ ...p, foe: { ...p.foe!, wise: true } });
const TWISTED_NAMES = { club_smack: '굳은 팔로 내려찍기', confusion_spores: '찢어지는 비명', poison_spores: '갑옷 가루 뿌리기' };
/**
 * 굳은 팔로 휩쓸기: 앞 두 칸을 함께 친다 (2026-12-31 사용자 결정). 내려찍는 그 팔이라 명중과 치명은 내려찍기와 같고,
 * 피해는 한 명에 14, 쓰고 나면 한 라운드 쉰다 (둘 다 사용자가 정한 값)
 */
function sweeping(p: Profile): Profile {
  const smack = p.skills.find((s) => s.id === 'club_smack')!, brain = p.foe!.brain;
  return {
    ...p, skills: [...p.skills, { ...smack, id: 'arm_sweep', name: '굳은 팔로 휩쓸기', all: true, range: [14, 14], fx: [] }],
    foe: { ...p.foe!, brain: { ...brain, cd: { ...brain.cd, arm_sweep: 1 } } },
  };
}
/** 여느 뒤틀린 자의 몸 */
function twistedBody(f: Parameters<typeof twistedArtKey>[0] & { name: string }): Profile {
  const p = shellUp(sweeping(wise(ROW_FOES[TWISTED])));
  return { ...p, name: f.name, art: `twisted/${twistedArtKey(f)}`, tint: 0, skills: renamed(p.skills, TWISTED_NAMES) };
}
/** 긴장 200에서 뒤틀리지 않고 온몸을 바칠 확률(%). 인연이 0이거나 그보다 나빠도 25이고, 인연 100의 95까지 고르게 오른다 (2027-01-02 사용자 결정) */
export const devoteChance = (bond: number) => Math.round(25 + 0.7 * Math.max(0, Math.min(100, bond)));
/**
 * 주인공을 따라나선 주민이 긴장 200에서 뒤틀리면 설 몸. 직접 만든 주민도 뒤틀린다 (2027-01-01 사용자 결정).
 * 지나가다 끼어든 주민과 짐승은 전처럼 심장이 멎는다
 */
const breaksInto = (ref: Npc | Foe): Pick<Fighter, 'into' | 'devote'> => (isFoeUnit(ref) || !isCompanion(ref) ? {}
  : { devote: devoteChance(ref.bond ?? 0), into: { ...twistedBody({ name: '뒤틀린 자', life: ref.life, origin: ref.name, mat: plainMat(ref.mat) }), ...(spared(ref) && { spared: true as const }) } });
/** 도적 무리: 몇 번째 도적인지에 따라 직업이 갈린다. 혼자면 첫째다 [직업, 그림] */
const BANDITS: [job: string, art: string][] = [['scout', 'hunter-m-03'], ['archer', 'scout-m-02'], ['hunter', 'hunter-m-01']];
/** 사람인 적: 우리 편과 같은 직업·기술로 싸운다. 문턱과 긴장은 없고 체력이 0이면 쓰러진다 (engine.ts jobTurn) */
const rival = (job: string, tier: Tier, name: string, art?: string): Profile => ({
  ...heroOf(job, tier, name, art), tint: 0, foe: { brain: { pick: [], aim: [] }, corpse: ROW_FOES.brigand_cutthroat_A.foe!.corpse, job: true },
});

const foeInfo = (u: Unit): FoeProfile | null => {
  const id = duelFoeId(u);
  if (!isFoeUnit(u) || !id || id === 'person') return null;
  if (u.gate) return { id }; // 돌문 안의 것은 먹이도 겁주기도 받지 않는다
  return id === 'twisted' ? twistedFoe(u.mat, isNamedTwisted(u)) : FOES[id];
};
/** i는 적 가운데 몇째인지, nth는 도적 가운데 몇째인지 */
export function foeOf(u: Unit, script?: DuelScript, i = 0, nth = 0): Profile {
  // 대본이 사람으로 세운 적: 이름과 그림은 대본이 정하고, 수치는 갓 나선 사람(0단계)과 맞서는 도적이다
  if (script?.foeName) {
    const p = ROW_FOES.brigand_cutthroat_A;
    return { ...p, name: script.foeName, art: [script.foeCast, ...script.packCasts ?? []][i] ?? p.art, tint: 0 };
  }
  if (!isFoeUnit(u)) {
    const captain = u === G.captain && u.job === '경비대장';
    return withRelics(u, fightKey(u), tierOf(u), (t) => {
      const p = withCraft(withOwnNames(withAce(rival(fightKey(u), t, who(u), ownArt(u) ?? (captain ? captainArt : npcCastId(u))), u), u), u, t);
      return { ...(captain ? captainSword(p) : p), person: u.id, worldGear: npcGear(u), ...strongArm(u) };
    });
  }
  // 남서 구역의 적: 수치는 원작 적, 이름과 그림은 우리 자료 (map/southwestPosts.ts)
  const post = postSpec(u);
  if (post) {
    const plain = ROW_FOES[script?.postRows?.[post.row] ?? post.row], tw = post.kind === 'tw';
    const row = tw ? shellUp(plain) : plain; // 뒤틀린 자는 어디에 있든, 보스도 재질 갑옷이다. 큰길의 버섯 무리는 짐승이라 아니다
    const p = tw && !roadPackById(u.post) && !postById(u.post)!.foes.some((x) => x.boss) ? wise(row) : row;
    // 문을 지키는 보스와 졸개의 체력은 우리 자료가 정한다 (난이도 조절)
    return { ...p, name: post.name, art: post.art ?? p.art, tint: post.tint, hp: u.gate ? post.hp : p.hp, skills: renamed(p.skills, post.skills ?? {}), ...(post.brood ? { brood: post.brood } : {}) };
  }
  const info = foeInfo(u)!;
  if (info.id === 'bandit') {
    const [job, art] = BANDITS[nth % BANDITS.length];
    return rival(script?.foeJob?.[0] ?? job, fullTier(script?.foeJob?.[1] ?? 0), u.name, art);
  }
  if (info.id === 'wandBandit') { const p = rival('frost', fullTier(0), u.name, 'wandMage-m-01'); return { ...p, skills: thunder(p.skills) }; }
  if (info.twisted) return twistedBody(u as Foe);
  const look = LOOK[info.id]!;
  const p = ROW_FOES[look.base];
  // 산송장의 수치를 빌린 짐승은 짐승으로 친다 (장신구·기술의 상대 종류)
  return { ...p, name: u.name, art: look.art ?? p.art, tint: look.art ? 0 : undefined, kinds: info.surrenders ? p.kinds : ['beast'], skills: renamed(p.skills, look.names ?? {}) };
}

// ───────── 몸 ─────────

/** 다칠 수 있는 부위: 붙어 있고 굳지 않은 살. 묶인 친구의 팔은 세지 않는다 */
const flesh = (body: Body, friendArm = false) => (['머리', '몸통', '왼팔', '오른팔', '왼다리', '오른다리'] as PartName[]).filter((n) => body[n].hp > 0 && !body.trans?.[n] && !(friendArm && n === '오른팔'));
export function bodyRatio(body: Body, friendArm = false): number {
  const parts = flesh(body, friendArm);
  const max = parts.reduce((n, k) => n + body[k].max, 0);
  return max ? parts.reduce((n, k) => n + body[k].hp, 0) / max : 0;
}
/** 잃은 비율만큼 성한 부위부터 한 점씩 다친다. 어느 부위도 1 밑으로 내려가지 않는다. 판에서 아문 것은 세계의 상처를 낫게 하지 않는다 */
export function hurtBody(body: Body, lost: number, friendArm = false) {
  const parts = flesh(body, friendArm);
  for (let n = Math.round(Math.max(0, lost) * parts.reduce((s, k) => s + body[k].max, 0)); n > 0; n--) {
    const k = parts.filter((x) => body[x].hp > 1).sort((x, y) => body[y].hp / body[y].max - body[x].hp / body[x].max)[0];
    if (!k) return;
    body[k].hp--;
  }
}

// ───────── 판 ─────────

export interface Mate { ref: Npc | Foe; unit: Fighter; from: number; /** 지도에서 싸우는 동안 이미 닳은 몫 */ wornUses?: number; /** 함께 싸우기 시작한 때의 긴장. 대본 싸움에는 없고, 없으면 오른 긴장을 세계에 남기지 않는다 */ stress?: number }
export interface FoeSlot { ref: Unit; unit: Fighter; peace?: FoeEnd['peace']; gearEnd?: FoeEnd['gearEnd']; from?: number }
type Relic = 'dew' | 'soap' | 'rubberBand';
export interface RowDuel {
  battle: Battle;
  hero: Fighter;
  /** 시작할 때의 체력 비율과 긴장 */
  from: number;
  stress: number;
  friendArm: boolean;
  joinedAfter?: number;
  mates: Mate[];
  /** 동료가 뒤틀리면 끼어들 사람 (대본 mateBreaks.helper) */
  helper?: Mate;
  foes: FoeSlot[];
  /** 말 걸기로 내준 것 */
  script?: DuelScript;
  spent: { silver: number; foods: string[]; bracelet: number; relics: Relic[]; /** 짐승마다 이번에 겁준 횟수 */ scares: Record<string, number> };
}

const lightNow = () => {
  const h = hourOf();
  if (h >= 6 && h < 18) return 100;
  return countItem(P.inv, 'torch') > 0 || indoor(P.x, P.y) || (h >= 5 && h < 20) ? 75 : 40;
};
const relicCount = (id: Relic) => (!equipped(id) ? 0 : id === 'dew' ? G.pdew : (id === 'soap' ? P.soap : P.rubberBand) ?? 0);

function legacyRelicSkills(): Skill[] {
  return playerRelicStrikes().map((atk) => ({
    id: `item:${atk.relic}`, item: atk.relic, name: atk.n, launch: [1, 2, 3, 4],
    side: 'enemy', ranks: atk.range === 1 ? [1, 2] : [1, 2, 3, 4],
    dmg: 0, acc: atk.acc, crit: 0, range: atk.dmg, pierce: atk.ignore, power: true, ranged: atk.range > 1,
    limit: 1, fx: atk.push ? [{ to: 'it', do: 'shove', n: 1 }] : atk.rung ? [{ to: 'it', do: 'strip' }] : [], rung: atk.rung,
    ...(atk.relic === 'wand' ? { el: 'spark' as const } : {}),
  }));
}

/** 싸움 밖에서 쌓인 긴장. 들어서자마자 무너지지 않게 99까지만 들고 간다 */
const startStress = () => Math.min(99, P.stress || 0);

/** 손에 든 무기가 직업을, 경험과 벼린 등급이 세기를 정한다. 경험이 허락하지 않는 등급은 힘이 나지 않지만, 유물은 늘 제 등급이다 (growth.ts grown) */
function playerJob(bare = false): { job: string; tier: Tier } {
  if (bare) return { job: 'scout', tier: fullTier(0) };
  return { job: jobNow(P), tier: tierNow(P) };
}

/** 주인공이 지금 쓸 수 있는 직업: 쥔 무기의 직업, 오른팔이 있으면 오른팔도 (전용 장신구 고르기) */
export const playerJobs = (): string[] => [playerJob().job, ...(P.arm ? ['mika'] : [])];

/** 싸움에 들고 나가는 기술 수 (원작과 같다) */
export const ROW_SKILLS = 4;
/** 주인공이 그 직업에서 골라 둔 기술 id. 이제 없는 기술은 버리고, 남은 것이 없으면 자동이다 */
const chosenSkills = (job: string, all: Skill[]): string[] =>
  (P.rowSkills?.[job] ?? []).filter((id) => all.some((s) => s.id === id)).slice(0, ROW_SKILLS);

/** 그 직업의 경험으로 배운 기술만 (2027-01-01 사용자 결정) */
const learnedSkills = (job: string, all: Skill[]) => all.filter((s) => learnLevel(job, s.id) <= expLevel(P, job));
const withChosen = (job: string, p: Profile): Profile => {
  const known = learnedSkills(job, p.skills), ids = chosenSkills(job, known);
  return { ...p, skills: ids.length ? known.filter((s) => ids.includes(s.id)) : known };
};

// ───────── 서는 순서 ─────────

interface InLine { id: number; p: Profile }
/** 순서를 정할 수 없는 사람의 번호. 곁을 따라다니지 않는 주민과 짐승은 제 방식대로 선다 */
const STRANGER = -2;
const orderId = (ref: Npc | Foe | number | null) => (ref === null ? PLAYER_ID : typeof ref === 'number' ? ref : !isFoeUnit(ref) && isCompanion(ref) ? ref.id : STRANGER);
/**
 * 이미 선 사람들 사이에 새로 설 자리(0부터). 주인공이 순서를 정해 둔 사람끼리(P.rowOrder)는 그 순서를 지키고,
 * 지나가다 끼어든 사람처럼 정하지 않은 사람은 서기 좋은 칸(likes)대로 선다
 */
function placeAt(line: InLine[], who: InLine): number {
  const auto = line.filter((x) => likes(x.p) <= likes(who.p)).length;
  const order = P.rowOrder ?? [];
  const mine = order.indexOf(who.id);
  if (mine < 0) return auto;
  let lo = 0, hi = line.length;
  line.forEach((x, i) => {
    const at = order.indexOf(x.id);
    if (at < 0) return;
    if (at < mine) lo = i + 1;
    else hi = Math.min(hi, i);
  });
  return Math.max(lo, Math.min(hi, auto));
}
/** 앞부터 선 순서. 정한 것이 없으면 서기 좋은 칸 순서와 같다 */
function lineUp<T extends InLine>(crew: T[]): T[] {
  const line: T[] = [];
  // 정한 사람끼리 먼저 세워야, 정하지 않은 사람이 그 사이 알맞은 자리에 든다
  const set = (x: T) => Number(!!P.rowOrder?.includes(x.id));
  for (const c of [...crew].sort((x, y) => set(y) - set(x))) line.splice(placeAt(line, c), 0, c);
  return line;
}

/** 함께 다니는 동료(mates)와 주인공이 앞부터 서는 순서 */
export function rowParty(mates: Npc[]): { id: number; name: string; level: number }[] {
  const { job, tier } = playerJob();
  const me = { id: PLAYER_ID, name: pname(), p: withChosen(job, heroOf(job, tier, pname(), undefined)), level: tier.level };
  return lineUp([me, ...mates.map((n) => ({ id: n.id, name: who(n), p: mateProfile(n), level: levelOf(n) }))]).map(({ id, name, level }) => ({ id, name, level }));
}
/** 파티 창에 세울 사람들. 앞부터이고, skills는 그 칸에서 들고 나가는 기술이다 */
export interface Seat { id: number; name: string; profile: Profile; skills: Skill[] }
export function rowSeats(mates: Npc[]): Seat[] {
  return rowParty(mates).map(({ id, name }, i) => {
    if (id !== PLAYER_ID) { const profile = mateProfile(mates.find((n) => n.id === id)!); return { id, name, profile, skills: pickSkills(profile, i + 1) }; }
    const { profile, picked } = rowLoadout(mates);
    return { id, name, profile: { ...profile, art: P.gender === 'F' ? 'heroine' : 'mika' }, skills: profile.skills.filter((s) => picked.includes(s.id)) };
  });
}
/** 앞에서 at번째 사람과 to번째 사람(없으면 바로 뒷사람)의 자리를 바꾼다. 지금 곁에 없는 사람의 자리는 그대로 둔다 */
export function swapRow(mates: Npc[], at: number, to = at + 1): boolean {
  const next = rowParty(mates).map((x) => x.id);
  if (at === to || !(at in next) || !(to in next)) return false;
  [next[at], next[to]] = [next[to], next[at]];
  const here = new Set(next);
  const kept = (P.rowOrder ?? []).map((id) => (here.has(id) ? next.shift()! : id));
  P.rowOrder = [...kept, ...next];
  return true;
}
export function resetRowOrder() {
  delete P.rowOrder;
}

/** 싸움 기술 창(ui/skillPanel.ts)이 보여 줄 것. locked = 아직 배우지 못한 기술과 배우는 경험 단계. 자동이면 함께 다니는 사람들과 섰을 때의 칸에서 들고 나가는 넷이다 */
export function rowLoadout(mates: Npc[] = []): { job: string; jobName: string; profile: Profile; picked: string[]; auto: boolean; locked: Record<string, number> } {
  const { job, tier } = playerJob();
  const profile = heroOf(job, tier, pname(), undefined);
  const known = learnedSkills(job, profile.skills), mine = chosenSkills(job, known);
  const locked = Object.fromEntries(profile.skills.filter((s) => !known.includes(s)).map((s) => [s.id, learnLevel(job, s.id)]));
  return { job, jobName: jobName(job), profile, locked, auto: !mine.length, picked: mine.length ? mine : pickSkills({ ...profile, skills: known }, rowParty(mates).findIndex((x) => x.id === PLAYER_ID) + 1).map((s) => s.id) };
}
/** 기술 하나를 넣거나 뺀다. 넷이 찼을 때 더 넣거나 마지막 하나를 빼지는 못한다 */
export function toggleRowSkill(id: string, mates: Npc[] = []): boolean {
  const { job, profile, picked, locked } = rowLoadout(mates);
  const on = picked.includes(id);
  if (on ? picked.length <= 1 : picked.length >= ROW_SKILLS || id in locked || !profile.skills.some((s) => s.id === id)) return false;
  P.rowSkills = { ...P.rowSkills, [job]: on ? picked.filter((x) => x !== id) : [...picked, id] };
  return true;
}
/** 지금 무기의 기술을 다시 자동으로 고르게 한다 */
export function resetRowSkills() {
  const { job } = rowLoadout();
  if (P.rowSkills) P.rowSkills = Object.fromEntries(Object.entries(P.rowSkills).filter(([k]) => k !== job));
}

/**
 * 무기로 싸우다 깨우는 오른팔 (2026-12-31 사용자 결정: 기술 하나마다 배부름을 10씩 쓰는 대신 세다).
 * 새 수치는 짓지 않았다. 세기는 무기·훈련과 상관없이 오른팔로 쌓은 경험 단계의 미카 등급(growth.ts)이다. 0단계에서 시작한다 (2027-01-02 사용자 결정, 전에는 늘 마지막 등급)
 * 팔이 잠든 동안에는 어느 무기를 들었든 [팔을 달래기]를 함께 쓴다 (2027-01-02 사용자 결정)
 */
function armForm(own: Profile): Skill[] {
  const arm = grown(HEROES.find((h) => h.key === ARM_JOB)!, fullTier(expLevel(P, ARM_JOB)));
  return arm.skills.filter((s) => s.id === 'wake' || s.id === 'hold' || s.mode === 'awake')
    .map((s) => (s.side === 'enemy' ? { ...s, power: true, range: [...arm.dmg] as [number, number], crit: s.crit + arm.crit - own.crit } : s));
}
/** 이 판에서 깨어난 오른팔의 기술을 썼나. 이기면 오른팔도 배운다 */
export const armFought = (row: RowDuel) => row.hero.skills.some((s) => s.mode === 'awake' && s.fullCost && row.hero.used[s.id]);

/** 처음 나서는 판과 이어받는 판에서 주인공이 들고 나오는 몸과 기술 */
function playerForRow(foes: Unit[], script?: DuelScript) {
  const bare = !!script?.bareHands;
  const friendArm = !!P.arm && !bare;
  // 대본 싸움은 보는 눈과 상관없이 정해진 대로 오른팔로만 싸운다. 그 밖에는 무기로 싸우고, 감출 자리가 아니면 오른팔을 깨울 수 있다
  const armUp = !!P.arm && !bare && (!!script || !armHidden(foes));
  const armOnly = armUp && !!script;
  const { job, tier } = playerJob(bare);
  const scythe = !bare && heldKind(P) === SCYTHE;
  const gear = bare ? undefined : [...battleRelicGear(P, armOnly ? ['mika'] : armUp ? [job, 'mika'] : [job]), ...legendGear()];
  /** 그 등급의 무기를 쥔 몸. free = 유물이라 경험 한도를 받지 않고 재질 갑옷을 뚫는다, thirst = 낫이 아직 피를 마신다, relic = 버릇이 남은 유물 무기 */
  const holding = (weapon: number, free: boolean, thirst: boolean, relic?: RelicArm, as = { job, tier }): Profile => {
    const base = heroOf(armOnly ? 'mika' : as.job, { ...as.tier, weapon, relic: { weapon: free } }, pname(), P.gender === 'F' ? 'heroine' : 'mika');
    // 골라 둔 기술이 있으면 그것만 남긴다. 서는 칸도 남은 기술로 셈한다 (likes)
    const self = armOnly || bare ? base : withChosen(as.job, base);
    const me = bare ? { ...self, skills: renamed(self.skills.filter((s) => s.id in BARE), BARE) } : thirst ? { ...self, thirst: true as const } : self;
    return { ...me, ...(!bare && (free || armOnly) && { power: true as const }), heirloom: relic && habitOfArm(relic), worldGear: gear };
  };
  const profile = holding(tier.weapon, !!tier.relic?.weapon, scythe);
  const from = bodyRatio(P.body, friendArm);
  const unit = (rank: number, id: number, stress: number) => {
    const fit = (profile: Profile): ArmForm => {
      const extra = bare ? [] : [...battleRelicSkills(P).map((s) => ({ ...s, power: true as const })), ...legacyRelicSkills()];
      const own = pickSkills(profile, rank);
      // 팔이 깨어 있는 동안은 무기 기술 대신 오른팔 기술이 나온다
      const kit = armUp && !armOnly ? [...own.map((s) => ({ ...s, mode: 'calm' as const })), ...armForm(profile)] : own;
      return { profile, skills: [...kit, ...extra] };
    };
    const arm = (key: string, item: string, name: string, dur: number, rank: number, thirst: boolean, relic?: RelicArm): Arm => {
      // 보통 무기는 경험이 허락하는 만큼만 세므로, 고를 때 견주는 등급도 그만큼이다
      const free = !!relic || thirst;
      // 보통 무기는 닳지 않는다 (2027-01-01 사용자 결정)
      const wear = free && !creatorOn() ? RELIC_ARM_WEAR : 0;
      const halfWear = thirst ? P.scytheHalfWear : relic?.halfWear;
      return {
        id: key, item, name, dur, wear, halfWear, rank: free ? rank : Math.min(rank, capOf(tier.level)), uses: wear ? usesLeft(dur, wear, halfWear) : ENDLESS,
        fresh: fit(holding(rank, free, thirst, relic)),
      };
    };
    const kind = heldKind(P), relics = bare || armOnly ? [] : armsAtHand(P).map((a) => arm(a.key, a.of, relicArmName(a), armDur(a), a.rank, false, a));
    const owned: Arm[] = bare || armOnly ? [] : equippedIn(P, 'weapon') === kind
      ? [arm(kind, gearIcon(P, kind), gearItemName(P, kind), scythe ? relicDur(P, SCYTHE) : RELIC_MAX, weaponRank(P, kind), scythe)]
      // 늘 지닌 단검은 유물 단검이 있을 때만 골라 쥘 일이 있다
      : kind === 'dagger' && relics.length ? [arm(kind, kind, kindName(kind), RELIC_MAX, 0, false)] : [];
    // 유물의 힘이 싸움 중에 다하면 쥘 것: 유물에 가려진 보통 무기, 없으면 늘 지닌 단검. 그 무기의 직업으로 싸운다
    const plain = readyWeapon(P), under = plain && plain !== SCYTHE ? plain : 'dagger';
    const backup = (): Arm => {
      const as = { job: jobOfKind(under), tier: { ...tier, level: expLevel(P, jobOfKind(under)), skill: jobGrowth(P, jobOfKind(under)).skill } }, rank = weaponRank(P, under);
      return { id: under, item: under === 'dagger' ? under : gearIcon(P, under), name: under === 'dagger' ? kindName(under) : gearItemName(P, under), dur: RELIC_MAX, wear: 0, rank: Math.min(rank, capOf(as.tier.level)), uses: ENDLESS, backup: true, fresh: fit({ ...holding(rank, false, false, undefined, as), hp: held[0].fresh.profile.hp }) }; // 몸은 그대로라 체력은 바뀌지 않는다
    };
    // 칸에 든 것부터 쥔다
    const held = relicWorn(P) ? [...relics, ...owned] : [...owned, ...relics];
    const arms = held.length && held.every((a) => a.wear) ? [...held, backup()] : held;
    const first = arms.length ? arms[0].fresh : fit(profile);
    const u = mkUnit(first.profile, 'hero', id, first.skills);
    if (arms.length) { u.arms = arms; grip(u, 0); }
    const actor = P;
    Object.defineProperty(u, 'attackMul', { enumerable: true, get: () => leftArmAttackMul(actor) });
    if (armUp) u.full = P.full;
    u.hp = Math.max(1, Math.round(u.max * from));
    u.stress = stress;
    // 제작자 모드의 기존 몸 보호와 피해 규칙
    if (creatorOn()) u.buffs.push({ buff: { dmgTaken: -100, stressTaken: -100, bleedRes: 999, blightRes: 999, dmg: (creatorAttackMul() - 1) * 100 }, turns: LONG, from: 'skill' });
    return u;
  };
  return { profile, from, friendArm, unit };
}

/** 세계에서 판을 만든다. 화면도 세계 기록도 건드리지 않는다 */
export function makeRowDuel(foe: Unit, pack: Unit[], mates: Npc[], beast: Foe | null, script?: DuelScript): RowDuel {
  const player = playerForRow([foe, ...pack], script);
  const crew: { ref: Npc | Foe | null; p: Profile; from: number }[] = [{ ref: null, p: player.profile, from: player.from }];
  for (const n of mates) crew.push({ ref: n, p: mateProfile(n, script?.allyCast), from: bodyRatio(n.body) });
  if (beast) {
    const p = heroOf('guard', fullTier(0), beast.name, 'dolphin');
    crew.push({ ref: beast, p: { ...p, kinds: ['beast'], skills: renamed(p.skills, DOLPHIN) }, from: Math.min(1, beast.hp / beast.max) });
  }
  const breaks = script?.mateBreaks && mates.length ? script.mateBreaks : undefined;
  // 동료가 무너지는 대본에서는 동료가 1번, 주인공이 2번 칸이다
  const help = breaks?.helper && rescuer(breaks.helper);
  // 대본 싸움은 정해 둔 순서를 보지 않는다. 짐승 동료는 순서를 정하지 못한다
  const standing = crew.map((c, i) => ({ ...c, i, id: orderId(c.ref) }));
  const line = script ? standing.sort((x, y) => (breaks ? y.i - x.i : likes(x.p) - likes(y.p) || x.i - y.i)) : lineUp(standing);
  const stress = startStress();
  const party = line.map((c, at) => {
    if (!c.ref) return player.unit(at + 1, c.i, stress);
    const u = mkUnit(c.p, 'hero', c.i, pickSkills(c.p, at + 1));
    u.hp = Math.max(1, Math.round(u.max * c.from));
    if (script) return breaks && c.i === 1 ? Object.assign(u, { stress: breaks.stress }) : u;
    return Object.assign(u, breaksInto(c.ref), isFoeUnit(c.ref) ? {} : { stress: mateTension(c.ref) });
  });
  // 판은 party 배열을 그대로 대열로 쓴다. 첫 차례 전에 쓰러져 대열에서 빠져도 찾을 수 있게 따로 적어 둔다
  const all = [...party];
  const unitOf = (i: number) => all.find((u) => u.id === `hero${i}`)!;

  const bandits = [foe, ...pack].filter((u) => duelFoeId(u) === 'bandit');
  let foes = [foe, ...pack].map((ref, i) => ({ ref, p: { ...foeOf(ref, script, i, Math.max(0, bandits.indexOf(ref as Foe))), rung: rungOf(ref), ...(spared(ref) && { spared: true as const }) } })).sort((x, y) => slotOf(x.ref) - slotOf(y.ref) || likes(x.p) - likes(y.p));
  // 네 칸을 넘으면 큰 적도 한 칸씩 선다
  if (foes.reduce((n, f) => n + f.p.size, 0) > 4) foes = foes.map((f) => ({ ...f, p: { ...f.p, size: 1 } }));

  // 직업으로 싸우는 적도 우리 편처럼 서는 칸에 맞는 기술 넷만 들고 나온다
  let rank = 1;
  for (const f of foes) {
    if (f.p.foe!.job) f.p = { ...f.p, skills: pickSkills(f.p, rank) };
    rank += f.p.size;
  }

  const slots: FoeSlot[] = [];
  const spent: RowDuel['spent'] = { silver: 0, foods: [], bracelet: 0, relics: [], scares: {} };
  const battle = newBattle((Math.imul(G.mins | 0, 2654435761) ^ G.tick) | 0, party, foes.map((f) => f.p), {
    light: lightNow(),
    heroHp: Object.fromEntries(crew.map((c, i) => [`hero${i}`, c.from])),
    // 의뢰 자리의 적과 숲의 왕도 지금 체력으로 맞는다 (상처 규칙: 더디게 아무는 적만 상처가 남는다)
    foeHp: foes.map(({ ref }) => (isFoeUnit(ref) ? ref.hp / ref.max : bodyRatio(ref.body))),
    talk: script?.noParley ? undefined : talkOf(slots, spent),
    script: script && { ...ruleOf(script), ...(breaks && { prey: 'hero1', breaks: { who: 'hero1', say: breaks.say, into: twistedMate(), cries: breaks.cries, rescue: help } }) },
    ...(breaks && { surprise: false }), // 기습은 대열을 뒤섞으므로 이 대본에서는 어느 쪽도 하지 못한다
  });
  foes.forEach((f, i) => slots.push({ ref: f.ref, unit: battle.foes.find((u) => u.id === `foe${i}`)! }));
  crew.forEach((c, i) => { const u = c.ref && battle.heroes.find((x) => x.id === `hero${i}`); if (u) firstGrip(battle, c.ref!, u); });
  return {
    battle, hero: unitOf(0), from: player.from, stress, friendArm: player.friendArm, foes: slots, spent, script,
    helper: help && { ref: breaks!.helper!.npc, unit: help.unit, from: help.ratio },
    mates: crew.slice(1).map((c, i) => ({ ref: c.ref!, unit: unitOf(i + 1), from: c.from, stress: script || isFoeUnit(c.ref!) ? undefined : mateTension(c.ref!) })),
  };
}

/** 주인공이 끼워 준 유물 무기를 쥔다. 없으면 false */
export function gripGift(ref: Npc | Foe, u: Fighter): boolean {
  const i = isFoeUnit(ref) ? undefined : armsReady(u).find((k) => ref.giftRelics?.includes(u.arms![k].id));
  if (i !== undefined) grip(u, i);
  return i !== undefined;
}
/** 싸움을 시작하며 쥐는 무기: 끼워 준 것이 있으면 그것, 없으면 상대를 보고 알아서 고른다 (2027-01-02 사용자 결정) */
const firstGrip = (b: Battle, ref: Npc | Foe, u: Fighter) => { if (!gripGift(ref, u)) chooseArm(b, u); };

export const joiningRank = (battle: Battle, profile: Profile) => battle.heroes.filter((u) => likes(u.profile) <= likes(profile)).length + 1;
export const rowRounds = (row: RowDuel) => row.battle.round - (row.joinedAfter ?? 0);

/** 라운드 사이의 같은 엔진을 주인공 전투로 넘긴다. */
export function makeJoinedRow(battle: Battle, mates: Mate[], foes: FoeSlot[], companions: Npc[], nextHero: number): RowDuel {
  const player = playerForRow(foes.map((s) => s.ref));
  const stress = startStress();
  const id = mates.some((m) => m.unit.id === 'hero0') ? nextHero++ : 0;
  // 먼저 싸우던 사람들 사이에 든다. 그 가운데 함께 다니던 동료가 있으면 정해 둔 순서를 지킨다
  const line = (self?: Fighter) => battle.heroes.map((u) => ({ id: u === self ? PLAYER_ID : orderId(mates.find((m) => m.unit === u)?.ref ?? STRANGER), p: u.profile }));
  const rank = placeAt(line(), { id: PLAYER_ID, p: player.profile }) + 1;
  const hero = joinWorldBattle(battle, player.unit(rank, id, stress), player.from, rank - 1);
  for (const n of companions) {
    const p = mateProfile(n), at = placeAt(line(hero), { id: orderId(n), p }) + 1;
    const unit = joinWorldBattle(battle, mkUnit(p, 'hero', nextHero++, pickSkills(p, at)), bodyRatio(n.body), at - 1);
    unit.stress = mateTension(n);
    mates.push({ ref: n, unit, from: unit.hp / unit.max });
  }
  for (const m of mates) { Object.assign(m.unit, breaksInto(m.ref)); m.stress = m.unit.stress; }
  const spent: RowDuel['spent'] = { silver: 0, foods: [], bracelet: 0, relics: [], scares: {} };
  battle.talk = talkOf(foes, spent, hero.id);
  delete battle.worldRounds;
  delete battle.noRetreat;
  for (const m of mates) if (companions.includes(m.ref as Npc)) firstGrip(battle, m.ref, m.unit);
  battle.events = [{ t: 'round', snap: battleSnapshot(battle) }];
  return { battle, hero, from: hero.hp / hero.max, stress, friendArm: player.friendArm, foes, mates, spent, joinedAfter: battle.round };
}

/** 동료가 뒤틀린 뒤 끼어들 사람. 주인공 대신 맞으러 왔으므로 늘 1번 칸에 선다 */
function rescuer({ npc, say }: { npc: Npc; say: string[] }): Rescue {
  const p = mateProfile(npc);
  return { unit: mkUnit(p, 'hero', 2, pickSkills(p, 1)), ratio: bodyRatio(npc.body), at: 0, say };
}
/** 길잡이의 동창이 뒤틀리면 서는 몸: 수정 날개가 돋은 기사. 여느 뒤틀린 자와 달리 제 수치와 그림이 있다 (2027-01-01 사용자 결정, docs/combat.md 17장) */
const twistedMate = (): Profile => ({ ...shellUp(ROW_FOES.thing_from_the_stars_A), name: '뒤틀린 자' });
/** 대본 → 판의 규칙. 대본 싸움은 주인공이 쓰러지면 거기서 끝난다 */
const ruleOf = (s: DuelScript): Script => ({ lead: 'hero0', rounds: s.unbeatable?.rounds ?? s.surviveRounds, unbeatable: !!s.unbeatable, noFlee: s.noFlee ?? true });
/** 대본 싸움의 끝 카드 */
export function scriptEnding(row: RowDuel): { title: string; note: string } | null {
  const s = row.script;
  const b = row.battle;
  if (s?.unbeatable && b.outcome === 'lose') return { title: '혼자서는 이길 수 없었다', note: s.unbeatable.text };
  if (canRetry(b)) return { title: '쓰러졌다', note: `${J(row.helper ? who(row.helper.ref as Npc) : '구하러 온 사람', '이', '가')} 앞을 막고 서 있다. 아직 끝나지 않았다.` };
  if (b.broke && b.outcome === 'lose') return { title: '쓰러졌다', note: '뒤틀린 동창의 팔이 머리 위로 떨어진다. 그 뒤로는 기억이 없다.' };
  if (s?.surviveText && b.ranOut) return { title: '끝까지 버텨 냈다', note: s.surviveText };
  return null;
}
/** 주인공이 한 번이라도 제 차례에 기술을 쓰거나 움직였다 */
export const heroActed = (row: RowDuel) => Object.values(row.hero.used).some((n) => n > 0);

// ───────── 말 걸기 ─────────

/** 굶주려 지치기까지 걸리는 라운드. 날뛸수록 배가 고파지고, 지치면 먹이를 받는다 */
const HUNGRY_AT = 3;
const RELIC_CHANCE = 0.85;

function talkOf(slots: FoeSlot[], spent: RowDuel['spent'], playerId = 'hero0'): Talk {
  const slot = (t: Fighter) => slots.find((s) => s.unit.id === t.id);
  const given = (id: string) => spent.foods.filter((x) => x === id).length;
  const cost = (u: Unit, ratio: number) => bribeSilverCost(u.tr!, ratio);
  // 외출 중에는 가방의 먹을 것 대신 도시락만 건넨다 (outing.ts)
  const foodLeft = (id: string) => { const lunch = outingLunch(); return (lunch ? lunch.filter((x) => x === id).length : countItem(P.inv, id)) - given(id); };
  /** 건넬 먹을 것. 고른 것(item)이 있으면 그것만 보고, 받지 않는 상대면 없다 */
  const food = (u: Unit, item?: string) => (outingLunch() ?? (duelFoeId(u) === 'twisted' || !isFoeUnit(u) || foeInfo(u)!.surrenders ? negotiateFoodsInBag() : baitInBag()))
    .find((id) => (!item || id === item) && foodLeft(id) > 0);
  const relicsLeft = (id: Relic) => Number(relicCount(id) > 0 && !spent.relics.includes(id));

  const offers = (b: Battle, t: Fighter, item?: string): Offer[] => {
    const s = slot(t);
    if (!s) return [];
    const u = s.ref;
    const ratio = t.hp / t.max;
    const info = foeInfo(u);
    const meal = food(u, item);
    const refuse = item ? '이건 거들떠보지 않는다' : undefined;
    const list: Offer[] = [];
    const talks = !info || info.surrenders;
    if (talks) {
      const money = G.money - spent.silver;
      const price = cost(u, ratio);
      list.push(
        { id: 'surrender', name: '항복 권하기', chance: surrenderChance(u.tr!, ratio), end: 'calm' },
        { id: 'bond', name: '정에 호소하기', chance: bondAppealChance(u.tr!, isFoeUnit(u) ? undefined : u.bond ?? 0), end: 'calm' },
        { id: 'silver', name: '돈 건네기', note: `${price}닢 (가진 돈 ${money}닢)`, chance: 1, end: 'calm', why: money < price ? `${price}닢이 모자라다` : undefined },
        { id: 'food', name: '먹을 것 건네기', note: meal && negotiateFoodName(meal), chance: bribeFoodChance(u.tr!, ratio), end: 'calm', item: true, why: meal ? undefined : refuse ?? '건넬 것이 없다' },
      );
    } else if (info.hungry || info.twisted) {
      // 이름을 아는 뒤틀린 자는 바로 받아먹고, 나머지는 날뛰다 지쳐야 받는다
      const ready = info.twisted?.named || b.round >= HUNGRY_AT;
      list.push({ id: 'feed', name: '먹이 주기', note: meal && negotiateFoodName(meal), chance: 1, end: 'calm', item: true, why: !meal ? refuse ?? '줄 먹이가 없다' : ready ? undefined : `아직 날뛴다 (${HUNGRY_AT}라운드부터)` });
    }
    if (info?.scare && isFoeUnit(u)) {
      const scare = (method: ScareMethod, name: string, why?: string) => list.push({ id: method, name, chance: scareChance(method, info.scare === 'large', (u.scares ?? 0) + (spent.scares[t.id] ?? 0) + 1, ratio), end: 'calm', item: true, why });
      scare('torch', '횃불로 겁주기', countItem(P.inv, 'torch') > 0 ? undefined : '횃불이 없다');
      if (equipped('bracelet') && P.bracelet && !spent.bracelet && !b.heroes.find((u) => u.id === playerId)?.used['item:bracelet']) scare('bracelet', '팔찌로 겁주기');
    }
    if (relicsLeft('dew') > 0) list.push({ id: 'dew', name: '사흘 이슬 뿌리기', chance: RELIC_CHANCE, end: 'subdued', item: true });
    if (talks && relicsLeft('soap') > 0) list.push({ id: 'soap', name: '힘 씻는 비누 바르기', chance: RELIC_CHANCE, end: 'subdued', item: true, why: ratio > 0.75 ? '아직 힘이 남아 있어 바를 수 없다' : undefined });
    if (talks && relicsLeft('rubberBand') > 0) list.push({ id: 'rubberBand', name: '고무줄로 묶기', chance: RELIC_CHANCE, end: 'subdued', item: true });
    return list;
  };
  const used: Talk['used'] = (t, id, ok, item) => {
    const s = slot(t)!;
    const name = isFoeUnit(s.ref) ? s.ref.name : who(s.ref);
    const calm = (kind: NonNullable<FoeEnd['peace']>['kind'], text: string) => { if (ok) s.peace = { kind, text }; };
    switch (id) {
      case 'surrender': calm('surrender', `${name}: “목숨만 살려주면 물러나겠다!” 무기를 거두고 뒤로 빠진다.`); break;
      case 'bond': calm('bond', `${name}: “우리 사이에 칼까지 겨눌 필요는 없지.” 싸움을 멈춘다.`); break;
      case 'silver': {
        const n = cost(s.ref, t.hp / t.max);
        spent.silver += n;
        calm('silver', `${n}닢을 건네자 ${J(name, '이', '가')} 고개를 끄덕이고 물러난다.`);
        break;
      }
      case 'food': case 'feed': {
        const meal = food(s.ref, item)!;
        spent.foods.push(meal);
        // 먹이로 물러난 짐승·뒤틀린 자는 applyOther가 제 문장을 남긴다
        if (id === 'food') calm('food', `${negotiateFoodName(meal)} 한 개를 건네자 ${J(name, '이', '가')} 허기를 달래며 순순히 물러난다.`);
        break;
      }
      case 'torch': case 'bracelet':
        spent.scares[t.id] = (spent.scares[t.id] ?? 0) + 1;
        if (id === 'bracelet') spent.bracelet++;
        calm('scare', `${id === 'torch' ? '타오르는 횃불' : '공기포 폭음'}에 겁을 먹은 ${J(name, '이', '가')} 수풀 속으로 달아난다!`);
        if (!ok) t.stunned = true;
        break;
      case 'dew': case 'soap': case 'rubberBand':
        spent.relics.push(id);
        if (ok) s.gearEnd = id;
        break;
    }
  };
  /** 아이템 칸: 아이템 줄에 끼운 유물(판에서 쓰지 못하는 것도 보인다), 횃불, 건넬 수 있는 먹을 것 */
  const bag = (): BagItem[] => {
    const relics = Object.keys(RELICS).filter(equipped).map((id): BagItem => {
      const usable = id === 'dew' || id === 'soap' || id === 'rubberBand';
      const n = usable ? relicsLeft(id) : id === 'bracelet' ? (P.bracelet || 0) - spent.bracelet : RELICS[id].count();
      return { id, name: G.craftedRelics[id]?.name ?? RELICS[id].name, n, relic: true, uses: usable || id === 'bracelet' ? [id] : [] };
    });
    const foods = [...new Set(outingLunch() ?? [...negotiateFoodsInBag(), ...baitInBag()])]
      .map((id): BagItem => ({ id, name: negotiateFoodName(id), n: foodLeft(id), uses: ['food', 'feed'] }));
    return [...relics, { id: 'torch', name: ITEM_NAMES.torch, n: countItem(P.inv, 'torch'), uses: ['torch'] }, ...foods].filter((x) => x.n > 0);
  };
  return { who: playerId, offers, used, bag };
}

// ───────── 화면 ─────────

type RowView = (row: RowDuel, onDone: () => void) => { destroy: () => void };
/** 주인공이 든 무기와 입은 방어구. 동료의 것은 세계에 물건으로 있지 않아 단계만 보인다 */
const kitOf = (row: RowDuel, id: string): Kit => {
  if (id !== row.hero.id || row.script?.bareHands) return {};
  const relic = relicWorn(P);
  const weapon = readyWeapon(P), armor = armorRank(P);
  return { weapon: relic ? { id: relic.of, name: relicArmName(relic) } : weapon ? { id: gearIcon(P, weapon), name: gearItemName(P, weapon) } : { id: 'dagger', name: '단검' }, armor: { id: armorIcon(armor), name: armorName(armor) } };
};
const domView: RowView = (row, onDone) => {
  const el = document.createElement('div');
  el.className = 'dd-overlay';
  document.body.appendChild(el);
  if (row.joinedAfter !== undefined) resumeBattle(row.battle);
  const h = mountBattle(el, {
    backdrop: postById(row.foes.map((s) => s.ref).find((u) => isFoeUnit(u))?.post)?.backdrop ?? duelBackdrop(P.x, P.y, row.foes.some((s) => isFoeUnit(s.ref) && !!s.ref.forestKing)) ?? null,
    night: duelNight(P.y), torch: countItem(P.inv, 'torch') > 0,
    world: {
      battle: row.battle, playerId: row.hero.id, onDone, ending: () => scriptEnding(row), icon: paintItem, kit: (id) => kitOf(row, id),
      face: row.joinedAfter === undefined ? undefined : (id) => {
        const n = row.mates.find((m) => m.unit.id === id)?.ref;
        return n && !isFoeUnit(n) ? portraitUrl(n) : undefined;
      },
    },
  });
  return { destroy() { h.destroy(); el.remove(); } };
};
let view = domView;
/** 테스트용: 대열 전투 화면 대신 쓸 것 (null이면 게임 화면) */
export function setRowView(v: RowView | null) { view = v ?? domView; }
export const showRow: RowView = (row, onDone) => view(row, onDone);

// ───────── 끝난 판 → 세계 ─────────

/** 주인공이 쓰러졌다. 남은 동료가 이겼어도 의원에서 깨어난다 */
export const heroFell = (row: RowDuel) => !row.battle.heroes.includes(row.hero);

/** 적마다의 결과. duel.ts의 뒷정리가 읽는 모양으로 준다 */
export function rowEnds(row: RowDuel): FoeEnd[] {
  const b = row.battle;
  return row.foes.map((s) => {
    const id = s.unit.id;
    const over = b.left[id] ?? (id in b.slain ? 'win' : b.outcome);
    const ratio = Math.max(0, s.unit.hp) / s.unit.max;
    return {
      over, ratio, peace: s.peace, gearEnd: s.gearEnd,
      ...(b.broke && b.slain[id] !== row.hero.id && { mine: false as const }),
      profile: foeInfo(s.ref) ?? { id: 'person' },
    };
  });
}

/** 싸움 중에 쥔 유물 무기가 때린 만큼 닳는다 */
function wearWeapon(u: Fighter, a: Arm) {
  const n = armUsed(u, a);
  if (!a.wear || !n) return;
  const relic = armsOf(P).find((x) => x.key === a.id);
  if (relic) { if (wearArm(relic, n)) log(asleepText(relicArmName(relic))); }
  else if (a.id === SCYTHE) spendRelic(SCYTHE, n);
}
/** 판에서 쓴 유물의 값을 치르고, 쥔 유물 무기가 닳는다 */
function wearUsed(row: RowDuel) {
  if (!creatorOn()) {
    for (const [id, n] of Object.entries(row.hero.used)) {
      if (id.startsWith('item:')) spendRelic(id.slice(5), n);
    }
    for (const a of row.hero.arms ?? []) wearWeapon(row.hero, a);
  }
  for (const m of row.mates) if (!isFoeUnit(m.ref)) wearHeld(m.ref, fightKey(m.ref), Math.max(0, armUses(m.unit) - (m.wornUses ?? 0)));
  for (const m of row.foes) if (!isFoeUnit(m.ref)) wearHeld(m.ref, fightKey(m.ref), armUses(m.unit));
}

/** 따라나선 주민이 싸움에서 뒤틀렸다. 죽었을 때처럼 남은 식구와의 인연이 내려간다 (units/people.ts npcDie) */
function twistCompanion(n: Npc): Foe {
  const foe = twistNpc(n, { wholeBody: true, aggr: true, away: true });
  lostOnMyWatch(n);
  foe.ledOut = true;
  return foe;
}
/** 몸·긴장·물건·동료·적의 결과를 세계에 적는다 (화면 없이 테스트에서도 부른다) */
export function applyRow(row: RowDuel) {
  const b = row.battle;
  const fell = heroFell(row);
  // 뒤틀린 동료를 세계에 세운다. 구하러 온 사람과 싸웠으면 그 결과도 여느 동료와 적처럼 아래에서 적는다
  const lost = b.broke ? row.mates.find((m) => m.unit.id === b.script!.breaks!.who) : undefined;
  if (lost && b.save) row.mates.push(row.helper!);
  // 먼저 내구도를 적고, 주민이 마을에서 빠지며 상속이 시작되기 전에 주인공이 준 유물을 옮긴다.
  wearUsed(row);
  const casualties = row.mates.flatMap((m) => {
    const { ref, unit } = m;
    if (isFoeUnit(ref)) return [];
    const gone = m === lost || b.turned?.[unit.id] || b.devoted?.includes(unit.id) || (!b.heroes.includes(unit) && !isCrafted(ref));
    return gone ? [ref] : [];
  });
  // 함께 싸운 사람과는 가까워진다. 잃은 동료의 식구도 이 자리에 있었으면 그 뒤에 인연이 내려간다
  if (!row.script) for (const { ref } of row.mates) if (!isFoeUnit(ref) && !casualties.includes(ref)) foughtTogether(ref);
  const recovered = recoverBattleRelics(casualties, b.heroes.length > 0);
  if (lost) {
    const ref = row.script!.mateBreaks!.twist(lost.ref as Npc);
    if (b.save) row.foes.push({ ref, unit: b.save.foe[0] });
  }
  // 긴장을 못 이겨 뒤틀린 동료도 세계의 뒤틀린 자가 된다. 아래에서 여느 적처럼 결과를 적는다
  const turned = new Set<Unit>();
  for (const m of row.mates) {
    const unit = b.turned?.[m.unit.id];
    if (!unit || isFoeUnit(m.ref)) continue;
    const ref = twistCompanion(m.ref);
    turned.add(ref);
    row.foes.push({ ref, unit });
  }
  const gifts = row.mates.flatMap((m) => (b.devoted?.includes(m.unit.id) && !isFoeUnit(m.ref) ? [devoteCompanion(m.ref)] : []));
  const foes = row.foes.map((s) => s.ref);
  const lead = foes[0];
  const leadName = isFoeUnit(lead) ? lead.name : who(lead);
  if (!creatorOn()) hurtBody(P.body, row.from - (fell ? 0 : row.hero.hp / row.hero.max), row.friendArm);
  P.stress = Math.max(0, Math.min(200, (P.stress || 0) + row.hero.stress - row.stress));
  if (P.stress < 100) P.affl = null;
  P.stamina = Math.max(0, P.stamina - Math.round((MAX_STAMINA * 2 * rowRounds(row)) / 100));
  // 유물이 채운 기력은 싸움에 든 기력을 뺀 뒤에 찬다. 낫이 피를 마셨으면 저녁 한 끼만큼 배고프다
  if (row.hero.vigor) gainStamina(row.hero.vigor, '');
  const spent = row.hero.skills.reduce((n, s) => n + (s.fullCost ?? 0) * (row.hero.used[s.id] ?? 0), 0);
  if (P.arm && spent) {
    const before = P.full;
    P.full -= spent;
    warnArmFull(before);
  }
  if (row.hero.drank) famish(DINNER);

  // 동료: 숨이 끊어졌으면 세계에서도 죽는다. 살았으면 다친 몸으로 일과에 돌아간다
  const alive: Npc[] = [];
  for (const m of row.mates) {
    if (m === lost || b.turned?.[m.unit.id] || b.devoted?.includes(m.unit.id)) continue;
    const dead = !b.heroes.includes(m.unit);
    const part = m.unit.hp / m.unit.max;
    if (isFoeUnit(m.ref)) {
      const beast = m.ref;
      if (dead) {
        log(`${J(beast.name, '이', '가')} 쓰러진다.`);
        G.foes = G.foes.filter((x) => x !== beast);
        if (G.sel === beast) G.sel = null;
      } else beast.hp = Math.max(1, Math.min(beast.hp, Math.round(beast.max * part)));
    } else if (dead) npcDie(m.ref, `${leadName}에게 당해`, true);
    else {
      hurtBody(m.ref.body, m.from - part);
      if (m.stress !== undefined) addTension(m.ref, m.unit.stress - m.stress); // 오르내린 긴장이 다음 싸움까지 남는다
      m.ref.key = null;
      m.ref.path = [];
      alive.push(m.ref);
      const saver = m.unit.savedBy === row.hero.id ? PLAYER_ID : row.mates.find((x) => x.unit.id === m.unit.savedBy)?.ref;
      if (typeof saver === 'number') thankSaver(m.ref, saver);
      else if (saver && !isFoeUnit(saver)) thankSaver(m.ref, saver.id);
    }
  }

  // 말 걸기로 내준 것
  G.money -= row.spent.silver;
  for (const id of row.spent.foods) if (!takeLunch(id)) removeItem(P.inv, id, 1);

  const ends = rowEnds(row);
  const kills: Foe[] = [];
  const road = isFoeUnit(lead) && !!roadPackById(lead.post);
  const roadWon = road && !fell && b.outcome === 'win';
  ends.forEach((e, i) => {
    const f = foes[i];
    if (isFoeUnit(f)) {
      if (road && !turned.has(f)) {
        // 무리가 남는 판에서는 개별 처치·제압을 세계에 적지 않는다.
        if (roadWon && e.over === 'win' && applyOther(e, f, true)) kills.push(f);
        else if (roadWon && e.over === 'subdued') {
          if (e.gearEnd) log(gearEndLine(f.name, e.gearEnd));
          else applyOther(e, { ...f }, true);
        }
        return;
      }
      const scared = row.spent.scares[row.foes[i].unit.id];
      if (scared) f.scares = (f.scares ?? 0) + scared;
      if (e.over !== 'win' && !f.post && !f.forestKing) {
        const from = row.foes[i].from;
        f.hp = from === undefined ? Math.min(f.hp, Math.max(1, Math.ceil(f.max * e.ratio))) :
          Math.max(1, f.hp - Math.round(Math.max(0, from - e.ratio) * f.max));
        if (from !== undefined) e.ratio = f.hp / f.max;
      }
      if (e.over === 'subdued' && e.gearEnd) {
        // 유물 제압은 때려눕힌 것이 아니라 체력을 1로 깎지 않는다. 사람은 처분 창이 뒤를 정한다
        if (e.gearEnd === 'dew' && !e.profile.surrenders) {
          f.sleep = 300;
          f.provoked = true;
        }
        log(gearEndLine(f.name, e.gearEnd));
      } else if (f.forestKing) applyForestKing(e.over, f);
      else if (applyOther(e, f, foes.length > 1)) kills.push(f);
      if (f.post || f.forestKing) {
        // 제압으로 체력이 1이 되는 처리까지 끝난 뒤 상처 규칙을 적용한다.
        if (e.over !== 'win') {
          if (f.slowHeal) f.hp = Math.min(f.hp, Math.max(1, Math.ceil(f.max * e.ratio)));
          else f.hp = f.max;
        }
        if (f.post) syncPostFoeState(f, e.over === 'win');
      }
      return;
    }
    if (e.over !== 'win') hurtBody(f.body, bodyRatio(f.body) - e.ratio);
    const by = b.slain[row.foes[i].unit.id];
    const mate = row.mates.find((m) => m.unit.id === by)?.ref;
    const others = ends.flatMap((x, j) => { const u = foes[j]; return u !== f && !isFoeUnit(u) && x.over === 'subdued' ? [u] : []; });
    personFate(e, f, !by ? null : mate && !isFoeUnit(mate) ? mate : by === row.hero.id ? 'hero' : null, [...alive, ...others]);
  });
  const breaks = lost && row.script!.mateBreaks!;
  if (breaks && b.save) breaks.after?.(b.outcome === 'win'); // 구하러 온 사람은 말을 남기고 돌아간다. 몸을 고르는 창은 그 뒤에 뜬다
  const recorded = road && !roadWon ? ends.map((e, i) => e.over === 'win' && !turned.has(foes[i]) ? { ...e, over: null } : e) : ends;
  tallyFoes(foes, recorded, kills, leadName, fell, breaks && { by: b.save && who(row.helper!.ref as Npc), say: breaks.spoils });
  if (!fell && b.outcome === 'win') for (const r of gifts) offerBody(r);
  if (recovered.length) log(`[임시] 동료의 유물을 가방에 넣었다. ${recovered.join(', ')}`);
}
