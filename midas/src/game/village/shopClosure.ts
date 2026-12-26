// 닫힌 가게 (6단계 2c): 일과가 깨지는 날이 지도에 보이게 한다.
// 가게 집 어른 일꾼이 모두 일을 못 하는 날(다침·틀어박힘·수감·쓰러짐 등 farmEconomy.ts canWorkNpc)에는
// 영업시간이어도 문이 잠기고(주인공), 그 집 물건을 마을 사람도 사 가지 못한다(tradeEconomy.ts buyGoodFromVillage).
// 주인공에게 원한이 깊은 가게 사람은 주인공에게 팔지 않는다(엘린식: 관계는 일에 벌칙으로만 작동한다).
// 상태를 새로 두지 않고 이미 있는 상태(부상·트라우마·기억)를 읽기만 한다. 난수를 쓰지 않는다.

import { testOn } from '../player/creatorMode';
import type { Building, Npc } from '../core/types';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import { innH } from '../map/map';
import { P } from '../player/player';
import { lockedShopDoor, shopOf } from '../rules/shops';
import { family } from '../units/people';
import { PLAYER_ID, thoughtsAbout } from '../units/thoughts';
import { canWorkNpc } from './farmEconomy';
import { REVENGE_THRESHOLD } from './socialDrama';

/** 가게를 보는 어른 (아이·학생 제외) */
const keepersOf = (b: Building) => family(b).filter((n) => n.job !== '아이' && n.job !== '학생');

/** 오늘 가게를 못 보는 사람. 잠깐 놀라 달아나거나 싸우는 중인 것(canWorkNpc가 막는 순간 상태)은 문을 잠글 까닭이 아니다 */
const outToday = (n: Npc) => !canWorkNpc(n) && !(n.alarm || n.key === 'fight' || n.key === 'flee2');

/**
 * 오늘 이 가게가 일손이 없어 닫혔나. 가게가 아니거나, 가게 사람이 아무도 없거나(빈집은 원래 규칙대로), 여관이면 false.
 * 여관은 밤낮 여는 큰 집이라 한 식구가 빠져도 닫지 않는다
 */
export function shopShut(b: Building | undefined): boolean {
  if (!b || !shopOf(b) || b === innH) return false;
  const keepers = keepersOf(b);
  return keepers.length > 0 && keepers.every(outToday);
}

/**
 * 장사하는 사람 n이 주인공에게 팔지도 사지도 않나: 주인공을 향한 기억 합이 앙갚음 문턱 이하 (비켜 가기·앙갚음과 같은 문턱).
 * player/actions.ts talk의 거래 길목(지명수배 거절과 같은 자리)에서만 부른다
 */
export function refusesPlayerTrade(n: Npc): boolean {
  if (!n.thoughts?.length) return false;
  return thoughtsAbout(n.thoughts, PLAYER_ID, dayOf()).sum <= REVENGE_THRESHOLD;
}

/** 닫힌 까닭을 주인공이 볼 수 있는 말로 (문 쪽지). 다친 사람이 있으면 다쳐서, 아니면 그냥 쉰다 */
export function shutNote(b: Building): string {
  const hurt = keepersOf(b).some((n) => n.injuredUntil !== undefined && G.mins < n.injuredUntil);
  return hurt ? '문에 쪽지가 붙어 있다: 몸을 다쳐 며칠 문을 닫습니다.' : '문에 쪽지가 붙어 있다: 오늘은 문을 열지 않습니다.';
}

/** 주인공이 밖에서 이 칸(가게 문)으로 들어가려 할 때 잠겨 있으면 그 가게. 테스트 판에서는 어느 문도 잠기지 않는다 */
export const playerLockedDoor = (x: number, y: number, h = hourOf()) => (testOn() ? undefined : lockedShopDoor(x, y, P.x, P.y, h, shopShut));
