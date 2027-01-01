// 마을에서 쌓인 것을 안고 싸움에 나선다 (2027-01-01 사용자 결정, docs/combat.md 21장).
// 마음(n.trauma)과 요즘 겪은 괴로움(distressOf)의 합이고, 집에 돈이 떨어졌으면 마음이 무너지는 문턱만큼 더한다. 돈이 없는 것과 마음이 무너진 것을
// 같은 무게로 보는 기존 규칙(village/familyDevotion.ts atEnd)을 따른다. 굶주림은 두 값을 올리는 까닭이라 따로 더하지 않는다. 밥·위로·술은 두 값을 내린다.
// 여기에 지난 싸움에서 남은 긴장(n.tension)을 더한다. 잠·밥·술·위로가 마음을 먼저 달래고 남은 몫으로, 선물은 반긴 만큼 내린다 (units/people.ts addTrauma·addTension).
import type { Npc } from '../core/types';
import { dayOf } from '../core/time';
import { BREAK_DISTRESS } from '../units/coping';
import { distressOf } from '../units/thoughts';
import { DESPERATE_CASH } from '../village/economy';

/** 주인공처럼 들어서자마자 무너지지 않게 99까지만 들고 간다 */
export const MAX_START_TENSION = 99;
/** 집 살림과 제 지갑을 합쳐도 바닥인가. 숙소에 묵는 이주민은 지갑만 본다. 외지인은 마을 밖에 살림이 있어 세지 않는다 */
const isBroke = (n: Npc) => !n.outsider && (n.home.visitor ? 0 : n.home.money) + (n.purse ?? 0) < DESPERATE_CASH;
export const mateTension = (n: Npc): number =>
  Math.min(MAX_START_TENSION, Math.round((n.trauma ?? 0) + distressOf(n.thoughts, dayOf()) + (isBroke(n) ? BREAK_DISTRESS : 0) + (n.tension ?? 0)));
