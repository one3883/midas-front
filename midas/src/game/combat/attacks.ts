// 전투에서 쓸 수 있는 공격과 행동 목록.
// 유닛 종류마다 공격이 다르고, 플레이어는 남은 팔다리와 가진 물건(유물)에 따라 달라진다.

import { G } from '../core/state';
import type { Foe, Npc } from '../core/types';
import { P, pMonster } from '../player/player';
import { armDmg, lostParts } from '../units/body';
import type { Fighter } from './combat';

export interface Attack {
  n: string; // 이름
  range: number; // 사거리 (1 = 붙어 있어야 함)
  dmg: [number, number]; // 피해 범위
  acc: number; // 명중 (%)
  bleed?: number; // 출혈 (3차례)
  stun?: number; // 기절 확률
  sleep?: boolean; // 잠재우기 (사흘 이슬)
  ignore?: boolean; // 갑옷 무시
  push?: boolean; // 맞은 상대를 한 칸 밀어낸다
  area?: 'adjacent' | 'near2'; // 붙어 있는 적 모두 / 2칸 안 적 모두
  glow?: boolean; // 변환 빛이 난다 (기사)
  uses?: 'dew' | 'ndew' | 'wand' | 'charges'; // 쓰면 줄어드는 것
}

/** 공격 말고 플레이어만 하는 행동 */
export interface SelfAction {
  n: string;
  id: 'harden' | 'breath' | 'flee' | 'wait';
}

/** 이 전투원이 가진 공격들 */
export function attacksOf(f: Fighter): Attack[] {
  if (f.isP) return playerAttacks();
  if (f.isFoe) return foeAttacks(f.ref as Foe);
  return npcAttacks(f.ref as Npc);
}

function foeAttacks(r: Foe): Attack[] {
  switch (r.kind) {
    case 'dog':
      return [{ n: '물어뜯기', range: 1, dmg: [2, 3], acc: 85, bleed: 1 }];
    case 'bandit':
      return [
        { n: '베기', range: 1, dmg: [3, 5], acc: 85, bleed: 1 },
        { n: '돌팔매', range: 3, dmg: [2, 3], acc: 80 },
      ];
    case 'wandbandit':
      return [
        ...(r.charges ? [{ n: '번개 지팡이', range: 3, dmg: [5, 8], acc: 85, ignore: true, uses: 'charges' } as Attack] : []),
        { n: '단검', range: 1, dmg: [2, 4], acc: 80 },
      ];
    case 'beast':
      return [{ n: '들이받기', range: 1, dmg: [3, 5], acc: 80, stun: 0.25 }];
    case 'sixleg':
      return [{ n: '물어뜯기', range: 1, dmg: [3, 5], acc: 85 }];
    default: // 뒤틀린 자
      return [
        { n: '후려치기', range: 1, dmg: [4, 6], acc: 80 },
        { n: '내려찍기', range: 1, dmg: [5, 7], acc: 75, stun: 0.4 },
        { n: '갑옷 조각 쏘기', range: 3, dmg: [2, 4], acc: 75 },
      ];
  }
}

function npcAttacks(r: Npc): Attack[] {
  switch (r.job) {
    case '기사':
      return [{ n: `${r.mat} 일격`, range: 1, dmg: [8, 11], acc: 90, ignore: true, glow: true }];
    case '헌터':
      return [
        ...(r.item === '바람통 팔찌' ? [{ n: '공기포', range: 3, dmg: [4, 6], acc: 85, ignore: true, push: true } as Attack] : [{ n: '갑옷 틈 찌르기', range: 1, dmg: [2, 4], acc: 85, ignore: true } as Attack]),
        ...(r.dew ? [{ n: '사흘 이슬', range: 2, dmg: [0, 0], acc: 95, sleep: true, uses: 'ndew' } as Attack] : []),
      ];
    case '경비병':
    case '경비대장':
      return [
        { n: '창 찌르기', range: 2, dmg: [3, 5], acc: 85 }, // 창이라 한 칸 떨어져서도 찌른다
        { n: '방패 밀기', range: 1, dmg: [1, 2], acc: 85, stun: 0.5 },
      ];
    case '상단 호위':
      return [{ n: '베기', range: 1, dmg: [3, 5], acc: 80 }];
    default:
      return [{ n: '주먹질', range: 1, dmg: [1, 2], acc: 80 }];
  }
}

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
  const arms = freeArms();
  const ad = armDmg(P.body);
  const s: Attack[] = [];
  if (arms) s.push({ n: '단검 찌르기', range: 1, dmg: [Math.max(1, 3 + ad), Math.max(2, 5 + ad)], acc: 85, bleed: arms > 1 ? 1 : 0 });
  else s.push({ n: '물어뜯기', range: 1, dmg: [1, 2], acc: 75 });
  if (arms) s.push({ n: '돌 던지기', range: 3, dmg: [1, 3], acc: 80 });
  if (P.bracelet && arms) s.push({ n: '공기포', range: 3, dmg: [4, 6], acc: 90, ignore: true, push: true });
  if (P.wand && arms) s.push({ n: `번개 지팡이 (${P.wand})`, range: 3, dmg: [5, 8], acc: 85, ignore: true, uses: 'wand' });
  if (G.pdew > 0) s.push({ n: `사흘 이슬 (${G.pdew})`, range: 2, dmg: [0, 0], acc: 95, sleep: true, uses: 'dew' });
  return s;
}

/** 플레이어의 공격 아닌 행동 */
export function playerSelfActions(): SelfAction[] {
  const s: SelfAction[] = [];
  if (P.mat && !P.nameless && !pMonster() && freeArms() > 0) s.push({ n: '팔을 굳혀 막기', id: 'harden' });
  s.push({ n: '숨 고르기', id: 'breath' });
  s.push({ n: '도망치기', id: 'flee' });
  s.push({ n: '차례 넘기기', id: 'wait' });
  return s;
}

/** 걸어 들어가며 때릴 때 쓰는 기본 공격 (붙어서 하는 첫 공격) */
export const defaultMelee = (f: Fighter) => attacksOf(f).find((a) => a.range === 1 && !a.area && !a.sleep);
