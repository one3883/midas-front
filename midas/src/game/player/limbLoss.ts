// 팔다리를 잃었을 때의 불이익.
//
//   팔: 잃었거나 굳힌(1단계 변환, 규칙 5) 팔은 일에 못 쓴다. 손일이 오래 걸린다
//       한 팔 3배, 두 팔 5배 (ARM_WORK_MUL). 잃은 팔에 낀 움직이는 쇠갈고리 팔은 자루를 걸어 쥐므로 못 쓰는 팔로 치지 않는다
//   다리: 잃었거나 굳힌 다리. 마을에서 한 칸 걷는 시간이 한 다리 2배, 두 다리 3배 (LEG_STEP_MUL).
//         움직이는 다리 의수를 낀 다리는 잃은 다리로 치지 않는다 (내구도 0이거나 부서지면 다시 불이익)
//         전투 이동 칸은 combat.ts가 다리 수만큼 줄인다 (moveMax = 4 - 다리 수)
//   오른팔 친구(combat/rightArm.ts): 잘린 오른팔 자리에 묶인 뒤틀린 친구는 배부르면 팔 노릇을 한다.
//       굶주림이 FRIEND_ARM_HUNGRY 이상이면 말을 듣지 않아 잃은 팔로 친다
//
// 이 파일은 개수와 배수만 센다. 실제로 시간을 더 흘리는 일(act·step)은 부르는 쪽이 한다
// (세계 시계 world.ts를 여기서 부르면 world → 마을 → 여기 → world로 import가 돌기 때문이다).

import { J } from '../core/korean';
import { dayOf } from '../core/time';
import type { Player } from '../core/types';
import { legSlow, lostParts } from '../units/body';
import { log } from '../ui/log';
import { workingLegs, wornOn, working } from './limbs';

/** 오른팔 친구가 이만큼 굶주리면 말을 듣지 않는다 (rightArm.ts에서 몸통을 갉아먹기 시작하는 값과 같다) */
export const FRIEND_ARM_HUNGRY = 60;

/** 못 쓰는 팔 수에 따른 손일 시간 배수 [멀쩡, 한 팔, 두 팔] */
export const ARM_WORK_MUL = [1, 3, 5] as const;
/** 못 쓰는 다리 수에 따른 한 칸 걷는 시간 배수 [멀쩡, 한 다리, 두 다리] */
export const LEG_STEP_MUL = [1, 2, 3] as const;

/** 오른팔 친구가 굶주려 말을 안 듣는 중인가 */
export const friendArmHungry = (a: Player) => !!a.arm && a.arm.hunger >= FRIEND_ARM_HUNGRY;

/** 지금 찰 수 있는 기력. 오른팔이 허기로 제 주인을 갉는 동안(FRIEND_ARM_HUNGRY부터) 더 굶주린 만큼 줄고, 먹이면 돌아온다 */
export const staminaCap = (a: Player) => Math.max(1, a.maxStamina - Math.max(0, (a.arm?.hunger ?? 0) - FRIEND_ARM_HUNGRY));

/** 잃은 팔 자리에 움직이는 쇠갈고리 팔을 끼웠다 (괭이·낫 같은 자루를 걸어 쥔다) */
const hookHolds = (a: Player, arm: '왼팔' | '오른팔') => {
  const l = wornOn(arm, a);
  return !!l && l.id === 'hookArm' && working(l);
};

/** 일에 못 쓰는 팔 수 (0~2) */
export function missingArms(a: Player): number {
  const lost = lostParts(a.body);
  let n = 0;
  for (const arm of ['왼팔', '오른팔'] as const) {
    if (a.body.trans[arm]) n++; // 굳힌 팔은 기능을 잃었다
    else if (lost.includes(arm) && !(arm === '오른팔' && a.arm && !friendArmHungry(a)) && !hookHolds(a, arm)) n++; // 배부른 친구·쇠갈고리 팔은 팔 노릇을 한다
  }
  return n;
}

/** 못 쓰는 다리 수 (0~2). 잃었거나 굳힌 다리에서, 움직이는 다리 의수를 낀 다리는 뺀다 (player/limbs.ts) */
export const missingLegs = (a: Player) => Math.max(0, Math.min(2, legSlow(a.body) - workingLegs(a)));

export const armWorkMul = (a: Player) => ARM_WORK_MUL[missingArms(a)];
export const legStepMul = (a: Player) => LEG_STEP_MUL[missingLegs(a)];

// 이유는 같은 일마다 하루에 한 번만 알린다. 괭이질마다 띄우면 기록창이 그 말로 덮인다
const toldDay: Record<string, number> = {};
function tellOnce(key: string, msg: string) {
  const d = dayOf();
  if (toldDay[key] === d) return;
  toldDay[key] = d;
  log(msg);
}

/** 팔 불이익의 이유 한 줄 (불이익이 없으면 null). what = '괭이질' 같은 일 이름 */
export function armWorkWhy(a: Player, what: string): string | null {
  const m = missingArms(a);
  if (!m) return null;
  if (m === 2) return `두 팔을 다 못 쓰니 ${J(what, '이', '가')} 몹시 오래 걸린다.`;
  if (a.arm && friendArmHungry(a) && !a.body.trans['왼팔'] && !lostParts(a.body).includes('왼팔')) {
    return `오른팔의 ${J(a.arm.name, '이', '가')} 굶주려 말을 듣지 않는다. 한 팔로 ${J(what, '을', '를')} 하니 한참 걸린다.`;
  }
  return `한 팔로 ${J(what, '을', '를')} 하니 한참 걸린다.`;
}

/**
 * 손일 하나에 더 들 턴 수를 돌려주고, 이유를 (하루 한 번) 기록창에 띄운다.
 * baseTurns = 멀쩡한 팔로 할 때 드는 턴(한 턴 2분). 이미 시간이 드는 일은 그 턴, 즉시 끝나는 일은 1턴으로 친다.
 */
export function armWorkExtra(a: Player, what: string, baseTurns = 1): number {
  const why = armWorkWhy(a, what);
  if (why) tellOnce(`arm:${what}`, why);
  return baseTurns * (armWorkMul(a) - 1);
}

/** 걷기 불이익의 이유를 하루 한 번 띄운다 (걸음마다 부른다) */
export function noteLegSlow(a: Player) {
  const m = missingLegs(a);
  if (!m) return;
  tellOnce('leg', m === 2 ? '두 다리를 다 못 쓰니 한 걸음 떼기가 고역이다. 걸음이 아주 느리다.' : '한 다리로 절뚝이며 걷는다. 걸음이 느리다.');
}
