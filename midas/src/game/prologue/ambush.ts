// 프롤로그 새 5장(코드 6장) 첫날: 혼자서는 이길 수 없는 도적 (2026-12-24 사용자 결정).
//
// 1) 숨어 지내기 시작한 날 처음 집 밖에 나서면 도적 하나가 반드시 길을 막는다 (난수 없음. classmate.ts visitTurn이 부른다)
// 2) 혼자 하는 판은 이길 수 없다: 무엇으로 쳐도 피해 1, 체력은 1 밑으로 내려가지 않고, 달아나지도 못한다
//    (battle-dd/engine.ts Script.unbeatable). 쓰러지거나 정해진 라운드가 지나면 진다
// 3) 지면 컷씬(art/story/classmate-rescue.webp)과 함께 클라라의 반 친구가 끼어들고, 같은 도적과 둘이서 다시 싸운다.
//    도적의 능력치(현상금 사냥꾼 3단계)는 그대로고 "이길 수 없는 규칙"만 빠진다. 져도 다시 일어서거나 친구에게 맡기고 넘어간다
// 4) 이기면 동료 튜토리얼을 말하고, 반 친구가 클라라를 묻는 장면(classmate.ts ask)으로 이어진다
//
// 두 판 모두 대본 판(noWriteBack)이라 판의 결과는 몸·물건·돈에 적지 않는다. 몇 번을 다시 해도 더 다치지 않는다.
// 대신 다 끝나면 몸이 늘 AMBUSH_BODY만큼만 남는다: 싸우면 다친 몸으로 남는다는 것을 첫 싸움에서 배운다 (2026-12-26 사용자 결정)
// 상태: P.ch6Ambush 'due' 아직 · 'done' 끝. 중간에 저장하고 나가면 'due'로 남아 처음부터 다시 한다. 옛 저장에는 없다(도적 없이 지나간다)

import { startDuel, type DuelScript } from '../combat/duel';
import { bodyRatio, hurtBody } from '../combat/rowDuel';
import { J } from '../core/korean';
import { G } from '../core/state';
import type { Foe, Npc } from '../core/types';
import { indoor, pass } from '../map/map';
import { D8 } from '../map/path';
import { creatorOn } from '../player/creatorMode';
import { P } from '../player/player';
import { choose, say } from '../ui/choice';
import { addBond } from '../units/relations';
import { besidePlayer } from './classmate';

/** 혼자 버틸 수 있는 라운드. 이만큼 지나면 도적이 끝낸다 */
export const AMBUSH_ROUNDS = 5;
/** 도적을 쫓아낸 뒤 남는 체력의 몫. 이미 이보다 다쳐 있으면 더 다치지 않는다 */
export const AMBUSH_BODY = 0.75;

/** 이 도적은 현상금을 좇던 사냥꾼이다: 끌어내고 기절시켜, 왜 혼자서는 못 이기는지 몸으로 안다 */
const SCRIPT: DuelScript = { noParley: true, noWriteBack: true, noFlee: true, foeJob: ['hunter', 3] };

/** 지도에 세우는 도적. 말이 오가는 동안 서 있기만 하고, 끝나면 사라진다 */
function placeBandit(): Foe {
  clearBandit(); // 중간에 저장하고 나갔다 온 판의 도적
  const spots = [2, 1].flatMap((r) => D8.map(([dx, dy]) => [P.x + dx * r, P.y + dy * r] as const));
  const [x, y] = spots.find(([sx, sy]) => pass(sx, sy) && !indoor(sx, sy) && !G.npcs.some((n) => n.x === sx && n.y === sy)) ?? [P.x, P.y + 1];
  const f: Foe = {
    kind: 'bandit', name: '도적', x, y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: false, sight: 0, facing: [0, 1],
    ambusher: true, desc: '칼을 뽑아 든 사내. 아까부터 네 오른팔만 보고 있다.',
  };
  G.foes.push(f);
  return f;
}

function clearBandit() {
  G.foes = G.foes.filter((f) => !f.ambusher);
}

/** 도적이 길을 막는다. friend = 끼어들 반 친구, after = 도적을 쓰러뜨린 뒤 이어질 장면 */
export function startAmbush(friend: Npc, after: () => void) {
  const bandit = placeBandit();
  say('나레이션', '문을 나서 몇 걸음 떼지 않아 사내 하나가 앞을 막아선다. 이미 칼을 뽑아 들었다.');
  say('도적', '“심판에서 금이 나왔다는 애가 너지. 팔에 달린 그것도 값을 쳐준다더라.”');
  say('도적', '“혼자군. 잘됐어.”');
  const stand = {
    label: '봉을 쥐고 맞선다',
    fn: () => startDuel(bandit, null, [], undefined, {
      ...SCRIPT,
      unbeatable: { rounds: AMBUSH_ROUNDS, text: '칼등이 관자놀이를 친다. 무릎이 꺾이고, 손에서 놓친 봉이 바닥을 구른다.' },
      onEnd: () => rescue(bandit, friend, after),
    }),
  };
  const ask = '둘레에 아무도 없다. 달아날 길은 사내가 막고 있다.';
  choose(ask, [stand, { label: '안내 보기', fn: () => { guide(); choose(ask, [stand], '나레이션'); } }], '나레이션');
}

/** 새 게임의 첫 싸움이라 요령을 볼 수 있게 한다 (문장은 1장 골목과 숲의 왕 요령에서 가져왔다) */
function guide() {
  say('나레이션', '아래 칸에서 기술을 고른 뒤, 발밑에 붉은 고리가 뜬 상대를 누르면 친다. 머리 위 숫자가 맞을 확률이다.');
  say('나레이션', '기술마다 쓸 수 있는 칸과 닿는 칸이 정해져 있다. 곁에 동료가 있으면 [옮기기]로 서로 자리를 바꾼다.');
  if (P.arm) say('나레이션', '[오른팔 깨우기]는 차례를 쓰지 않는다. 팔이 깨어 있는 동안 더 센 기술을 쓰지만, 곁에 선 동료가 긴장한다.');
}

function rescue(bandit: Foe, n: Npc, after: () => void) {
  besidePlayer(n);
  n.met = true;
  say('나레이션', '칼끝이 목으로 내려온다. 그 앞을 흰빛이 가로지른다.');
  say('나레이션', `누군가 제 머리카락 한 줌을 움켜쥐고 당긴다. 머리카락이 당긴 모양 그대로 굳어 칼을 쳐 낸다. 같은 반이던 ${J(n.name, '이다', '다')}.`, undefined, 'classmate-rescue');
  say(n, '“일어나. 저 사람, 혼자서는 못 이겨.”', undefined, 'classmate-rescue');
  choose('도적이 두 사람을 번갈아 본다. 처음으로 한 걸음 물러선다.', [
    { label: '봉을 주워 들고 함께 싸운다', fn: () => together(bandit, n, after) },
  ], '나레이션');
}

function together(bandit: Foe, n: Npc, after: () => void) {
  startDuel(bandit, n, [], undefined, {
    ...SCRIPT,
    onEnd: (res) => {
      if (res === 'win') {
        won(n, after);
        return;
      }
      choose(`다시 무릎이 꺾인다. ${J(n.name, '이', '가')} 도적의 칼을 막고 서 있다.`, [
        { label: '다시 일어선다', fn: () => together(bandit, n, after) },
        { label: `${n.name}에게 맡긴다`, fn: () => won(n, after) },
      ], '나레이션');
    },
  });
}

function won(n: Npc, after: () => void) {
  clearBandit();
  P.ch6Ambush = 'done';
  const friendArm = !!P.arm;
  if (!creatorOn()) hurtBody(P.body, bodyRatio(P.body, friendArm) - AMBUSH_BODY, friendArm);
  addBond(n, 5);
  say('나레이션', '도적이 칼을 버리고 달아난다. 발소리가 멀어질 때까지 둘 다 움직이지 않는다.');
  say('나레이션', '혼자서는 이기지 못하는 적도 동료가 있으면 이길 수 있다. 곁을 따르는 사람은 싸움이 나면 뒤 칸에 함께 서고, 그 사람 차례에 할 일도 네가 고른다.');
  after();
}
