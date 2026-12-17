// 프롤로그 5장: 스승의 배신과 오른팔 — 탈출 전투 (prologue.md 5장).
//
// 장면 순서
//   1. 짧은 이야기: 오른팔이 잘리고, 친구가 뒤틀려 그 자리에 묶인다. 벽이 무너진다
//   2. 대본 전투: 출구 칸까지 달아나기. 철의 기사는 싸우지 않고 지켜본다
//      막아서는 것은 하급 헌터 셋 (친구의 핵을 노린다, 35번. 사흘 이슬은 없다)
//        돌 팔 헌터  : 이미 굳힌 돌 팔을 몽둥이로 쓴다. 빛이 없다. 세지만 느리다
//        불 손톱 헌터: 손톱을 하나씩 불로 바꿔 튀긴다. 서툴러서 한 차례 전부터 손끝이 빛난다.
//                      편이 밀리면 "헌신해!" 소리를 듣고 온몸이 빛나기 시작한다
//        쇠 우두머리 : 궁지에 몰리면 팔 하나를 새로 바꿔 내리친다. 한 차례 전부터 팔 전체가 빛난다
//      하급이라 셋 다 약하다. 쓰러져도 죽지 않는다(다시 일어선다). 굳혀 막기를 해도 실수로 뒤틀리지 않는다
//      주인공이 처음 크게 다치면 오른팔이 깨어나 둘레 헌터를 모두 기절시키고, 그 뒤로는 엇나가지 않는다 (rightArm.ts armAwaken)
//   3. 빠져나오면 오른팔이 허기로 꿈틀댄다 → 6장 (먹여야 한다)
//
// 지금은 4장이 없어서 개발 콘솔에서 __midas.chapter5() 로 바로 연다.

import { J } from '../core/korean';
import { G } from '../core/state';
import type { Foe } from '../core/types';
import { type CombatResult, startCombat } from '../combat/combat';
import { unitAt } from '../combat/grid';
import { armAwaken, bindFriend, setArmAwake } from '../combat/rightArm';
import { inPrologue } from './ch4';
import { startHiding } from './ch6';
import { pass } from '../map/map';
import { D8 } from '../map/path';
import { P } from '../player/player';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';

type Spot = { x: number; y: number };

/** (x, y) 둘레 r칸 안의 빈 칸 하나 (가까운 칸부터) */
function freeNear(x: number, y: number, r: number): Spot | null {
  if (pass(x, y) && !unitAt(x, y)) return { x, y };
  for (let d = 1; d <= r; d++) {
    for (const [dx, dy] of D8) {
      const sx = x + dx * d;
      const sy = y + dy * d;
      if (pass(sx, sy) && !unitAt(sx, sy)) return { x: sx, y: sy };
    }
  }
  return null;
}

/** 출구: 플레이어에게서 dist칸 떨어진, 걸어갈 수 있는 빈 칸 (여러 방향을 시험한다) */
function findExit(dist: number): { exit: Spot; dir: [number, number] } | null {
  for (const [dx, dy] of D8) {
    const x = P.x + dx * dist;
    const y = P.y + dy * dist;
    if (pass(x, y) && !unitAt(x, y)) return { exit: { x, y }, dir: [dx, dy] };
  }
  return null;
}

const base = (name: string, x: number, y: number, hp: number, desc: string): Foe => ({
  kind: 'bandit', name, x, y, hp, max: hp, armor: 0, dmg: 3, hit: 0.6, sleep: 0, aggr: true, sight: 12, facing: [0, 1], desc,
});

/** 돌 팔 헌터: 예전에 1단계로 굳힌 돌 팔. 이미 변환이 끝나 빛이 없다. 세지만 느리다 */
const stoneArm = (s: Spot): Foe => ({
  ...base('돌 팔 헌터', s.x, s.y, 10, '왼팔이 통째로 잿빛 돌이다. 손가락이 주먹 쥔 모양 그대로 굳었다.'),
  mat: '화강암',
  armor: 1,
  move: 2,
  attacks: [{ n: '돌 팔 후려치기', range: 1, dmg: [3, 5], acc: 70, stun: 0.15 }],
});

/** 불 손톱 헌터: 현상 재질(불). 서툴러서 한 차례 전부터 손끝이 빛난다. 밀리면 헌신하라는 말을 듣는다 */
const fireNail = (s: Spot): Foe => ({
  ...base('불 손톱 헌터', s.x, s.y, 8, '손톱 끝이 그을린 헌터. 손가락 셋에 손톱이 없다.'),
  mat: '불',
  devote: true,
  loyal: 0.6,
  attacks: [
    { n: '손톱 불꽃', range: 3, dmg: [2, 4], acc: 75, bleed: 1, charge: true },
    { n: '주먹질', range: 1, dmg: [1, 2], acc: 80 },
  ],
});

/** 쇠 우두머리: 궁지에 몰리면 팔 하나를 새로 바꿔 내리친다. 다 바뀐 팔은 무기 팔이 된다 */
const ironBoss = (s: Spot): Foe => ({
  ...base('쇠 우두머리', s.x, s.y, 13, '하급 헌터들의 우두머리. 쇠 재질이다. 두 팔이 아직 성하다.'),
  mat: '쇠',
  armor: 1,
  attacks: [{ n: '칼 베기', range: 1, dmg: [2, 4], acc: 75, bleed: 1 }],
  finisher: { n: '쇠 팔 내리치기', range: 1, dmg: [6, 8], acc: 80, ignore: true, stun: 0.4, charge: true, finisher: true },
  weaponArm: { n: '쇠 팔 후려치기', range: 1, dmg: [4, 5], acc: 80, stun: 0.15 },
});

let hunters: Foe[] = [];

/** 5장 탈출 장면을 연다. friend = 뒤틀린 친구의 이름 */
export function chapter5(friend = '친구') {
  if (!P.mat) {
    // 프롤로그는 금 고정 (4장 심판). 4장이 생기기 전 시험용
    P.mat = '금';
    P.matKind = 'gold';
  }
  bindFriend(friend);
  say('철의 기사', '“네 살덩이는 한 푼도 안 된다. 금이 된 다음에야 값이 붙지.”');
  // 이야기 삽화 넷 (ui/storyArt.ts): 뒤틀리는 순간 → 짐승 → 사슬로 감음 → 묶인 오른팔
  say('나레이션', `[임시] 철의 기사가 구슬을 손에 쥐어 녹이고 ${friend}의 손바닥을 긋는다. 살갗이 하늘빛으로 번쩍이며 갈라진다.`, undefined, 'clara-twist-glow');
  say('나레이션', `[임시] 빛이 꺼진다. 비명이 짐승 소리로 바뀐다. ${friend}였던 것이 네 발로 웅크린다.`, undefined, 'clara-twist-beast');
  say('나레이션', `오른팔이 없다. 잘린 자리에 ${J(friend, '이', '가')} 쇠사슬로 감겨 있다. 하늘빛으로 번쩍이던 살갗은 이제 점토 갑옷으로 갈라졌다. 빛이 꺼졌다.`, undefined, 'clara-bind-chains');
  say('철의 기사', '“평생 같이 있어라.”', undefined, 'clara-bind-arm');
  say('나레이션', `${J(friend, '이', '가')} 몸부림친다. 쇠가 휘고, 벽이 무너진다. 무너진 틈으로 밤공기가 들어온다.`);
  choose('철의 기사는 물러서서 지켜본다. 무너진 벽 너머로 헌터 셋이 들어선다. 노리는 것은 네 오른팔의 핵이다.', [
    { label: '무너진 틈으로 달린다', fn: startFight },
  ]);
}

function startFight() {
  clearHunters();
  setArmAwake(false); // 다시 하기면 오른팔도 처음부터 (크게 다치면 또 깨어난다)
  const ex = findExit(8);
  if (!ex) return log('4장: 둘레에 출구로 쓸 칸이 없다. 넓은 곳에서 다시 열어라.');
  const [dx, dy] = ex.dir;
  // 헌터는 출구로 가는 길목에 선다: 돌 팔은 바로 앞, 우두머리는 가운데, 불 손톱은 뒤에서 쏜다
  const spots = [
    freeNear(P.x + dx * 2, P.y + dy * 2, 2),
    freeNear(P.x + dx * 4, P.y + dy * 4, 2),
    freeNear(P.x + dx * 6 - dy, P.y + dy * 6 + dx, 2),
  ];
  const makers = [stoneArm, ironBoss, fireNail];
  hunters = [];
  spots.forEach((s, i) => {
    if (!s) return;
    const f = makers[i](s);
    G.foes.push(f);
    hunters.push(f);
  });
  log('오른팔은 모으지 않고 몸이 시키는 대로 움직인다. 잠깐 번쩍이면 끝이다. 왼손은 금이다. 서툴러서 한 차례 내내 빛난다. 굳히면 막을 수 있지만, 그 손은 평생 금으로 남는다.');
  startCombat(hunters, '대본', {
    goal: { kind: 'reach', ...ex.exit },
    noDeath: true,
    onLow: armAwaken, // 처음 크게 다치면 오른팔이 깨어나 둘레 헌터를 기절시킨다. 그 뒤로는 엇나가지 않는다
    noFlee: true,
    noTwist: true,
    onEnd: afterFight,
  });
}

function afterFight(res: CombatResult) {
  setArmAwake(false);
  if (res === 'down') {
    choose('무릎이 꺾인다. 헌터의 손이 오른팔의 사슬을 잡아챈다. 그 순간 오른팔이 꿈틀한다.', [
      { label: '다시 일어선다', fn: startFight },
    ]);
    return;
  }
  clearHunters();
  if (res === 'escape' || res === 'win') {
    // 6장: 새벽, 성 안 남동쪽 제 집에 숨어든다 (prologue/ch6.ts). 대본 시험(__midas.chapter5)으로 열었으면 건너뛴다
    log(`무너진 담장을 넘었다. 등 뒤에서 철의 기사의 목소리가 들린다. “어디까지 가나 보자.”`);
    if (inPrologue()) startHiding();
  }
}

/** 남은 헌터를 지도에서 치운다 (다시 하기, 끝난 뒤) */
function clearHunters() {
  G.foes = G.foes.filter((f) => !hunters.includes(f));
  hunters = [];
}
