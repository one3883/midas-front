// 개발용: 대본 전투를 바로 띄워 보는 시험 장면 (npm run dev에서 콘솔로 부른다).
//
//   __midas.testScript('survive')  사내 둘과 3라운드 버티기, 쓰러져도 죽지 않음, 도망 불가
//   __midas.testScript('reach')    사내 둘을 피해 6칸 떨어진 출구까지 달아나기
//   __midas.testScript('kill')     사내 둘과 끝까지 (보통 전투와 같지만 아무도 끼어들지 않음)
//   __midas.testScript('charge')   불 손톱 사내(서툰 변환: 한 차례 전부터 빛남) + 보통 사내, 5라운드 버티기
//   __midas.testScript('arm')      오른팔(분사 돌진·내려찍기) + 사내 넷, 6라운드 버티기. 오른팔을 잃고 친구를 묶는다
//   __midas.testScript('hungry')   위와 같지만 굶주림 70에서 시작 (차례마다 몸통 -1, 말을 더 안 듣는다)
//
// 프롤로그 장면을 만들 때도 이 모양 그대로 쓴다: 적을 지도에 세우고 → startCombat(적, '대본', 규칙)

import { G } from '../core/state';
import type { Foe } from '../core/types';
import { pass } from '../map/map';
import { D8 } from '../map/path';
import { P } from '../player/player';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { type CombatGoal, type CombatResult, startCombat } from './combat';
import { unitAt } from './grid';
import { bindFriend } from './rightArm';

/** 플레이어 둘레 r칸 안의 빈 칸 하나 */
function freeNear(r: number): { x: number; y: number } | null {
  for (let d = 1; d <= r; d++) {
    for (const [dx, dy] of D8) {
      const x = P.x + dx * d;
      const y = P.y + dy * d;
      if (pass(x, y) && !unitAt(x, y)) return { x, y };
    }
  }
  return null;
}

/** 골목 사내 하나 (도적 모양을 빌린다) */
function thug(x: number, y: number): Foe {
  return { kind: 'bandit', name: '낯선 사내', x, y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: true, sight: 12, facing: [0, 1], desc: '자루를 든 낯선 사내.' };
}

/** 불 손톱 사내: 현상 재질(불). 손톱을 바꿔 튀기는데 서툴러서 한 차례 전부터 손끝이 빛난다 */
function fireNail(x: number, y: number): Foe {
  return {
    ...thug(x, y),
    name: '불 손톱 사내',
    mat: '불',
    desc: '손톱 끝이 그을린 사내. 불 재질이다.',
    attacks: [
      { n: '손톱 불꽃', range: 3, dmg: [4, 6], acc: 85, bleed: 2, charge: true },
      { n: '주먹질', range: 1, dmg: [1, 2], acc: 80 },
    ],
  };
}

export function testScript(kind: 'survive' | 'reach' | 'kill' | 'charge' | 'arm' | 'hungry' = 'survive') {
  const armMode = kind === 'arm' || kind === 'hungry';
  if (armMode) bindFriend('친구', kind === 'hungry' ? 70 : 0);
  const foes: Foe[] = [];
  for (let i = 0; i < (armMode ? 4 : 2); i++) {
    const s = freeNear(armMode ? 5 : 3);
    if (!s) break;
    const f = kind === 'charge' && i === 0 ? fireNail(s.x, s.y) : thug(s.x, s.y);
    G.foes.push(f);
    foes.push(f);
  }
  if (!foes.length) return log('시험 장면: 둘레에 빈 칸이 없다.');

  let goal: CombatGoal = { kind: 'kill' };
  if (kind === 'survive') goal = { kind: 'survive', rounds: 3 };
  if (kind === 'charge') goal = { kind: 'survive', rounds: 5 };
  if (armMode) goal = { kind: 'survive', rounds: 6 };
  if (kind === 'reach') {
    // 플레이어에게서 6칸 떨어진 빈 칸 (사내들 반대쪽이면 좋지만 시험이라 아무 데나)
    let exit: { x: number; y: number } | null = null;
    for (const [dx, dy] of D8) {
      const x = P.x + dx * 6;
      const y = P.y + dy * 6;
      if (pass(x, y) && !unitAt(x, y)) {
        exit = { x, y };
        break;
      }
    }
    if (!exit) return log('시험 장면: 출구로 쓸 칸이 없다.');
    goal = { kind: 'reach', ...exit };
  }

  startCombat(foes, '대본', {
    goal,
    noDeath: kind !== 'kill',
    noFlee: kind !== 'kill',
    onEnd: (res: CombatResult) => {
      log(`시험 장면 끝: ${res}`);
      // 프롤로그 2장처럼, 쓰러지면 선택지를 띄워 본다
      if (res === 'down') {
        choose('사내가 네 멱살을 잡아 일으킨다.', [
          { label: '침을 뱉는다', fn: () => log('사내가 칼을 치켜든다.') },
          { label: '고개를 떨군다', fn: () => log('사내가 코웃음을 친다.') },
        ]);
      }
    },
  });
}
