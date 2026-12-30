// 전투에서 쓸 수 있는 공격과 행동 목록. (유물 공격은 아이템 줄의 유물 칸에 끼워 둔 것만 나온다)
// 유닛 종류마다 공격이 다르고, 플레이어는 남은 팔다리와 가진 물건(유물)에 따라 달라진다.

import { G } from '../core/state';
import type { Foe, Npc } from '../core/types';
import { P, pMonster } from '../player/player';
import { countItem } from '../player/inventory';
import { GEAR, weaponAttacks } from '../rules/weapons';
import { canSwingLadder } from './firstLadder';
import { IRON_KNIGHT } from '../units/dialogue';
import { friendArmHungry } from '../player/limbLoss';
import { armDmg, lostParts } from '../units/body';
import { equipped } from '../player/relics';
import { baitInBag, isHumanEnemy, isNamedTwistedEnemy, isWildlifeEnemy } from './pacify';
import { armAttacks } from './rightArm';
import { CB, type Fighter } from './combat';
import { cheb } from '../map/path';
import { I, tile } from '../map/map';
import { LAKE } from '../map/tiles';
import type { AttackMotion } from './effects';
import { LIMB_HOOK, LIMB_SHOTS, SHOT_LIMBS } from '../battle/gear';
import { LIMBS } from '../player/limbs';
import { relicAwake } from '../rules/relicWear';
import { shotsLeft, wornArmLimb, wornShotLimb } from './limbArms';

export interface Attack {
  relic?: string; // 싸움마다 한 번
  motion?: AttackMotion;
  n: string; // 이름
  range: number; // 사거리 (1 = 붙어 있어야 함)
  dmg: [number, number]; // 피해 범위
  acc: number; // 명중 (%)
  bleed?: number; // 출혈 (3차례)
  stun?: number; // 기절 확률
  sleep?: boolean; // 잠재우기 (사흘 이슬)
  nonlethal?: boolean; // 비살상 제압 (체력 1에서 멈추고 기절)
  bind?: boolean; // 결박 (늘어나는 고무줄)
  wash?: boolean; // 변환·기세 씻기 (힘 씻는 비누)
  ignore?: boolean; // 갑옷 무시
  push?: boolean; // 맞은 상대를 한 칸 밀어낸다
  pull?: boolean; // 맞은 상대를 한 칸 끌어온다 (무거운 상대면 내가 끌려간다. 쇠갈고리 팔)
  area?: 'adjacent' | 'near2'; // 붙어 있는 적 모두 / 2칸 안 적 모두
  blast?: boolean; // 맞은 상대 둘레 한 칸의 적까지 함께 맞는다 (대포 의수)
  glow?: boolean; // 변환 빛이 난다 (기사)
  charge?: boolean; // 변환을 모아야 쓴다: 서툰 자는 한 차례 빛난 뒤 다음 차례에 들어간다 (숙련자는 바로)
  arm?: 'dash' | 'slam'; // 오른팔(뒤틀린 친구)의 스킬: 모으지 않고 잠깐 번쩍임(본능), 지시 실패, 굶주림 (combat/rightArm.ts)
  devote?: boolean; // 전신 헌신: 반경 2칸 모두(같은 편 포함), 쓴 자는 죽는다
  finisher?: boolean; // 팔 내리치기 (필살기)
  cut?: boolean; // 빛나는 부위 베기 (서툰 적이 변환 중인 부위를 자른다)
  thirst?: true; // 갈증의 낫
  rung?: true; // 첫 번째 사다리 (combat/firstLadder.ts)
  uses?: 'dew' | 'ndew' | 'wand' | 'charges' | 'soap' | 'rubberBand' | 'bolt' | 'cannon' | 'hook'; // 쓰면 줄어드는 것 (bolt·cannon: 팔 의수 탄과 내구도, 쏜 뒤 한 차례 장전 — combat/limbArms.ts)
}

/** 지도와 대열이 함께 쓰는 공격 유물 수치. */
export function playerRelicStrikes(): (Attack & { relic: string })[] {
  const strikes: (Attack & { relic: 'bracelet' | 'wand' | 'excalibur' | 'skyCloak' | 'firstLadder' })[] = [
    { relic: 'bracelet', n: '공기포', range: 3, dmg: [4, 6], acc: 90, ignore: true, push: true },
    { relic: 'wand', n: '번개 지팡이', range: 3, dmg: [5, 8], acc: 85, ignore: true, uses: 'wand' },
    { relic: 'excalibur', n: '엑스칼리버 일격', range: 1, dmg: [10, 15], acc: 95, ignore: true, glow: true },
    { relic: 'skyCloak', n: '바람 도약', range: 3, dmg: [4, 7], acc: 92, push: true },
    // 세기는 대검의 내려치기를 그대로 빌린다
    ...(canSwingLadder() ? [{ relic: 'firstLadder' as const, n: '첫 번째 사다리', range: 1, dmg: GEAR.greatsword.attacks![0].dmg, acc: GEAR.greatsword.attacks![0].acc, rung: true as const }] : []),
  ];
  return strikes.filter((a) => P[a.relic] && equipped(a.relic) && relicAwake(P, a.relic));
}

/** 공격 말고 플레이어만 하는 행동 */
export interface SelfAction {
  n: string;
  id: 'harden' | 'breath' | 'talk' | 'feed' | 'scare' | 'flee' | 'wait';
}

/** 이 전투원이 가진 공격들 */
export function attacksOf(f: Fighter): Attack[] {
  const list = f.isP ? playerAttacks() : f.isFoe ? foeAttacks(f.ref as Foe) : npcAttacks(f.ref as Npc);
  return list.filter((a) => !a.relic || !f.relicUsed?.includes(a.relic));
}

function foeAttacks(r: Foe): Attack[] {
  if (r.attacks) return r.attacks; // 특별한 적은 정해 둔 공격
  switch (r.kind) {
    case 'dog':
      return [{ n: '물어뜯기', range: 1, dmg: [2, 3], acc: 85, bleed: 1 }];
    case 'bandit':
      return [
        { n: '베기', range: 1, dmg: [3, 5], acc: 85, bleed: 1 },
        { n: '돌팔매', range: 3, dmg: [2, 3], acc: 80, motion: 'throw' },
      ];
    case 'wandbandit':
      return [
        ...(r.charges ? [{ n: '번개 지팡이', range: 3, dmg: [5, 8], acc: 85, ignore: true, uses: 'charges', relic: 'wand' } as Attack] : []),
        { n: '단검', range: 1, dmg: [2, 4], acc: 80 },
      ];
    case 'beast':
      return [{ n: '들이받기', range: 1, dmg: [3, 5], acc: 80, stun: 0.25 }];
    case 'sixleg':
      return [{ n: '물어뜯기', range: 1, dmg: [3, 5], acc: 85 }];
    case 'bear':
      return [{ n: '앞발 후려치기', range: 1, dmg: [4, 7], acc: 82, bleed: 1, stun: 0.2 }];
    case 'snake':
      return [{ n: '독니 물기', range: 1, dmg: [2, 4], acc: 88, bleed: 2 }];
    case 'moose':
      return [{ n: '뿔 들이받기', range: 1, dmg: [3, 5], acc: 80, stun: 0.25 }];
    case 'fox':
    case 'badger':
      return [{ n: '물어뜯기', range: 1, dmg: [2, 3], acc: 85 }];
    case 'squirrel':
      return [{ n: '할퀴기', range: 1, dmg: [1, 2], acc: 85 }];
    // 호수 생물 (units/lakeLife.ts). 짐승이라 빛나지 않는다
    case 'shark':
      return [{ n: '물어뜯기', range: 1, dmg: [4, 6], acc: 82, bleed: 2 }];
    case 'kraken':
      return [
        { n: '휘감아 조이기', range: 1, dmg: [4, 6], acc: 80, stun: 0.3 },
        { n: '먹물 뿜기', range: 3, dmg: [1, 2], acc: 80, stun: 0.35 },
      ];
    case 'tentacle':
      return [{ n: '다리 후려치기', range: 2, dmg: [2, 4], acc: 80, push: true }];
    case 'frogfolk':
      return [
        { n: '혀 채기', range: 2, dmg: [1, 3], acc: 85 },
        { n: '물어뜯기', range: 1, dmg: [2, 3], acc: 85 },
      ];
    case 'dolphin':
      return [{ n: '주둥이 들이받기', range: 1, dmg: [3, 5], acc: 85, push: true }];
    case 'otter':
      return [{ n: '물어뜯기', range: 1, dmg: [1, 2], acc: 80 }];
    default: // 뒤틀린 자
      return [
        { n: '후려치기', range: 1, dmg: [4, 6], acc: 80 },
        { n: '내려찍기', range: 1, dmg: [5, 7], acc: 75, stun: 0.4 },
        { n: '갑옷 조각 쏘기', range: 3, dmg: [2, 4], acc: 75 },
      ];
  }
}

function npcAttacks(r: Npc): Attack[] {
  if (r.name === IRON_KNIGHT) {
    return [{ n: '단조 일격', range: 1, dmg: [7, 10], acc: 92, ignore: true, stun: 0.25 }];
  }
  switch (r.job) {
    case '기사':
      return [{ n: `${r.mat} 일격`, range: 1, dmg: [8, 11], acc: 92, ignore: true, glow: true }];
    case '숲 사냥꾼':
      return [
        { n: '활 쏘기', range: 4, dmg: [4, 6], acc: 88, motion: 'bow' },
        { n: '단검', range: 1, dmg: [2, 4], acc: 82 },
      ];
    case '헌터':
      return [
        { n: '활 쏘기', range: 4, dmg: [4, 6], acc: 88, motion: 'bow' },
        ...(r.item === '바람통 팔찌' ? [{ n: '공기포', range: 3, dmg: [4, 6], acc: 85, ignore: true, push: true } as Attack] : [{ n: '갑옷 틈 찌르기', range: 1, dmg: [2, 4], acc: 85, ignore: true } as Attack]),
        ...(r.dew && relicAwake(r, 'dew') ? [{ n: '사흘 이슬', range: 2, dmg: [0, 0], acc: 95, sleep: true, uses: 'ndew', relic: 'dew' } as Attack] : []),
      ];
    case '경비대장':
      return [
        { n: '창 찌르기', range: 2, dmg: [5, 7], acc: 88 },
        { n: '방패 치기', range: 1, dmg: [2, 4], acc: 88, stun: 0.5 },
      ];
    case '경비병':
      return [
        { n: '창 찌르기', range: 2, dmg: [4, 6], acc: 85 }, // 창이라 한 칸 떨어져서도 찌른다
        { n: '방패 밀기', range: 1, dmg: [1, 3], acc: 85, stun: 0.45 },
      ];
    case '상단 호위':
      return [{ n: '베기', range: 1, dmg: [4, 6], acc: 84 }];
    default:
      return [{ n: '주먹질', range: 1, dmg: [1, 2], acc: 80 }];
  }
}

/** 주인공이 호수에서 헤엄치는 중인지 (물속에서는 활을 당기거나 돌을 주워 던지지 못한다) */
const swimming = () => tile[I(P.x, P.y)] === LAKE;
export const canShootBow = () => countItem(P.inv, 'bow') > 0 && !swimming();

/** 성한(잃지도 굳지도 않은) 팔 수 */
const freeArms = () => (['왼팔', '오른팔'] as const).filter((a) => !lostParts(P.body).includes(a) && !P.body.trans[a]).length;

function playerAttacks(): Attack[] {
  if (pMonster()) {
    return [
      { n: '짓이기기', range: 1, dmg: [6, 9], acc: 85, ignore: true },
      { n: '휩쓸기', range: 1, dmg: [3, 5], acc: 80, area: 'adjacent' },
      { n: '포효', range: 2, dmg: [0, 0], acc: 70, stun: 0.35, area: 'near2' },
    ];
  }
  // 프롤로그 1장: 노란 장군 (완성형 능력자 세트. 숙련자라 쓰는 순간 잠깐 반짝이고 끝난다)
  if (P.story === 'ch1') {
    return [
      { n: '칼날 팔 휩쓸기', range: 1, dmg: [6, 9], acc: 90, area: 'adjacent', glow: true, motion: 'sweep' },
      { n: '등가시 솟구치기', range: 2, dmg: [4, 6], acc: 85, area: 'near2', glow: true, motion: 'spikes' },
      { n: '칼날 팔 내리꽂기', range: 1, dmg: [9, 12], acc: 90, ignore: true, glow: true },
      { n: '밀치기', range: 1, dmg: [1, 2], acc: 90, push: true },
    ];
  }
  // 프롤로그 2장: 열여섯 살. 아직 아무것도 바꾸지 못한다 (18번)
  if (P.story === 'ch2') {
    return [
      { n: '주먹질', range: 1, dmg: [1, 2], acc: 80 },
      { n: '돌 던지기', range: 3, dmg: [1, 3], acc: 75, motion: 'throw' },
    ];
  }
  const claraHolds = P.arm && P.body.오른팔.hp <= 0 && !friendArmHungry(P);
  const arms = freeArms() || Number(!!claraHolds);
  // 잃은 왼팔은 실제 타격에서 한 번만 배율을 적용한다 (combat.ts).
  const ad = armDmg(P.body) + Number(P.body.왼팔.hp <= 0);
  const s: Attack[] = [];
  // 든 무기 하나 (rules/weapons.ts, [내 정보] 장비 칸). 비었거나 양손 무기에 한 팔이면 단검, 팔이 없으면 물어뜯기
  const weapon = weaponAttacks(P, arms, ad);
  if (weapon) s.push(...weapon);
  else if (arms) s.push({ n: '단검 찌르기', range: 1, dmg: [Math.max(1, 3 + ad), Math.max(2, 5 + ad)], acc: 85 });
  else s.push({ n: '물어뜯기', range: 1, dmg: [1, 2], acc: 75 });
  if (arms && CB?.fighters.some((o) => o.side === 'e' && !o.dead && !o.fled && isHumanEnemy(o))) {
    s.push({ n: '힘 조절', range: 1, dmg: [Math.max(1, 2 + Math.floor(ad / 2)), Math.max(2, 4 + Math.floor(ad / 2))], acc: 92, nonlethal: true, stun: 0.35 });
  }
  if (arms && !swimming()) s.push({ n: '돌 던지기', range: 3, dmg: [1, 3], acc: 80, motion: 'throw' });
  if (arms && canShootBow()) s.push({ n: '활 쏘기', range: 4, dmg: [4, 6], acc: 88, motion: 'bow' });
  // 팔 의수 (잃은 팔 자리에 낀 쇠뇌 팔·화포 팔): 탄이 있고 장전 중이 아닐 때. 물속에서는 시위도 화약도 젖는다
  for (const kind of SHOT_LIMBS) {
    const rule = LIMB_SHOTS[kind];
    const left = shotsLeft(kind);
    if (swimming() || !wornShotLimb(kind) || left <= 0 || (CB?.pc.limbCool?.[kind] ?? 0) > 0) continue;
    const bolt = kind === 'crossbowArm';
    s.push({ n: `${LIMBS[kind].name} (${left})`, range: rule.range, dmg: rule.dmg, acc: rule.acc, motion: bolt ? 'bolt' : 'cannon', blast: rule.blast, uses: bolt ? 'bolt' : 'cannon' });
  }
  // 쇠갈고리 팔: 두 칸 안의 적에 걸어 서로 붙는다 (탄은 없고 걸 때마다 닳는다)
  if (!swimming() && wornArmLimb('hookArm')) s.push({ n: LIMBS.hookArm.name, range: LIMB_HOOK.range, dmg: LIMB_HOOK.dmg, acc: LIMB_HOOK.acc, pull: true, uses: 'hook' });
  // 빛나는 부위 베기: 붙어 있는 적이 서툴게 변환하는 중이면 (단검 명중 85 - 20. 전신 헌신은 벨 곳이 없다)
  if (arms && glowingNear().length) s.push({ n: '빛나는 부위 베기', range: 1, dmg: [2, 4], acc: 65, cut: true });
  // 굳혀 둔 팔: 빛 없이 둔기로 후려친다 (변환이 이미 끝난 팔이라 빛이 없다)
  if (canHarden() && (['왼팔', '오른팔'] as const).some((a) => P.body.trans[a] && !lostParts(P.body).includes(a))) {
    s.push({ n: `${P.mat} 팔 후려치기`, range: 1, dmg: [5, 7], acc: 85, stun: 0.2 });
  }
  if (arms) s.push(...playerRelicStrikes());
  if (G.pdew > 0 && equipped('dew') && relicAwake(P, 'dew')) s.push({ n: '사흘 이슬', range: 2, dmg: [0, 0], acc: 95, sleep: true, uses: 'dew', relic: 'dew' });
  if ((P.soap ?? 0) > 0 && arms && equipped('soap') && relicAwake(P, 'soap')) s.push({ n: '비누 씻기', range: 2, dmg: [0, 0], acc: 95, wash: true, nonlethal: true, uses: 'soap', relic: 'soap' });
  if ((P.rubberBand ?? 0) > 0 && arms && equipped('rubberBand') && relicAwake(P, 'rubberBand')) s.push({ n: '고무줄 포박', range: 3, dmg: [0, 0], acc: 92, bind: true, nonlethal: true, uses: 'rubberBand', relic: 'rubberBand' });
  s.push(...armAttacks()); // 오른팔에 묶인 친구의 스킬 (없으면 빈 목록)
  return s;
}

/** 플레이어의 공격 아닌 행동 */
export function playerSelfActions(): SelfAction[] {
  const s: SelfAction[] = [];
  if (canHarden() && !P.nameless && !pMonster() && freeArms() > 0 && !CB?.pc.charge) s.push({ n: '팔을 굳혀 막기', id: 'harden' }); // 굳히는 중엔 또 못 한다
  s.push({ n: '숨 고르기', id: 'breath' });
  if (CB && !CB.script?.noFlee) {
    if (CB.fighters.some((o) => o.side === 'e' && !o.dead && !o.fled && (isHumanEnemy(o) || isNamedTwistedEnemy(o)))) {
      s.push({ n: '말 걸기', id: 'talk' });
    }
    if (CB.fighters.some((o) => o.side === 'e' && !o.dead && !o.fled && isWildlifeEnemy(o))) {
      if (baitInBag().length > 0) s.push({ n: '먹이 투척', id: 'feed' });
      if (countItem(P.inv, 'torch') > 0 || (P.bracelet > 0 && equipped('bracelet') && relicAwake(P, 'bracelet'))) {
        s.push({ n: '위협 추방', id: 'scare' });
      }
    }
  }
  if (!CB?.script?.noFlee) s.push({ n: '도망치기', id: 'flee' }); // 대본 전투는 도망을 막을 수 있다
  s.push({ n: '차례 넘기기', id: 'wait' });
  return s;
}

/** 걸어 들어가며 때릴 때 쓰는 기본 공격 (붙어서 하는 첫 공격) */
export const defaultMelee = (f: Fighter) => attacksOf(f).find((a) => a.range === 1 && !a.area && !a.sleep && !a.nonlethal && !a.bind && !a.wash);

/**
 * 굳혀 막기·무기 팔을 쓸 수 있는 재질인지 (docs/combat.md 1번).
 * 무른 물질은 굳혀도 막지 못하고, 현상·폭발성 재질의 팔은 막지도 휘두르지도 못한다.
 */
const NO_HARDEN = ['불', '전기', '냉기', '열', '폭약', '독', '연기', '기름', '물', '모래', '진흙', '점토', '잿가루'];
export const canHarden = () => !!P.mat && !NO_HARDEN.includes(P.mat);

/** 붙어 있으면서 서툴게 변환하는 중인 적 (빛나는 부위 베기 대상) */
export function glowingNear(): Fighter[] {
  if (!CB) return [];
  return CB.fighters.filter((o) => o.side === 'e' && !o.dead && !o.fled && !!o.charge && !o.charge.atk?.devote && cheb(o.ref, P) <= 1);
}
