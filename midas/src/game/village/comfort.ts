// 위로하기: 트라우마가 쌓인 사람에게 주인공이 다가가는 방법.
//
// 사람마다 버티는 법(units/coping.ts)이 다르고, 맞는 위로도 다르다.
//   털어놓음·분노 → 곁에서 들어 준다
//   틀어박힘     → 마주치지 않고 먹을 것을 두고 간다 (억지로 말을 걸면 오히려 더 괴로워한다)
//   술          → 여관에서 곁에 앉아 잔을 채워 준다
//   일에 몰두    → 대신 일을 거든다
// 맞으면 크게 풀리고(트라우마 -12, 인연 +5), 안 맞으면 조금만 풀린다(-4, +1).
// 온몸을 바꾸기로 마음먹은 사람(familyDevotion.ts wholeGlow)은 마음이 까닭이면 트라우마가 낮아도 위로할 수 있다.
// 맞는 위로는 고마움으로 남아 괴로움을 덜고, 다른 까닭이 없으면 그날은 마음을 접는다.
// 그 사람을 알아야 도울 수 있게 하려는 것이다. 한 사람에게 하루 한 번.
//
// 이 파일은 상태를 바꾸고 결과 문장을 돌려준다. 메뉴는 player/actions.ts가 띄운다.

import { fill, J } from '../core/korean';
import { rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc } from '../core/types';
import { B, I, bidA, innH } from '../map/map';
import { countItem, removeItem } from '../player/inventory';
import { P } from '../player/player';
import { type Coping, COPING, copingOf, griefLabel } from '../units/coping';
import { addTrauma } from '../units/people';
import { addBond } from '../units/relations';
import { PLAYER_ID } from '../units/thoughts';
import { addChronicle, findHouseChronicle } from './chronicle';
import { easeWhole, wholeGlow, wholeReasons } from './familyDevotion';
import { ensureHouseFields } from './farmEconomy';
import { GOODS } from './goods';
import { recordHouseholdHelp, recordPlayerBond } from './lifeStories';
import { setCallback } from './callbacks';

/** 위로하는 방법 */
export type ComfortWay = 'listen' | 'food' | 'drink' | 'work';

/** 마음과 싸움에서 남은 긴장을 합쳐 이만큼 쌓인 사람에게 [위로한다]가 보인다 */
export const COMFORT_MIN_TRAUMA = 40;
const DRINK_PRICE = 4;
const WORK_STAMINA = 15;
const COMFORT_FOODS = ['stew', 'bread', 'meat'] as const;

/** 버티는 법마다 맞는 위로 */
const MATCH: Record<Coping, ComfortWay> = {
  털어놓음: 'listen',
  분노: 'listen',
  틀어박힘: 'food',
  술: 'drink',
  '일에 몰두': 'work',
};

/** 오늘 이 사람을 위로할 수 있는지 */
export function canComfortToday(n: Npc): boolean {
  if (n.comfortDay === dayOf()) return false;
  return (n.trauma ?? 0) + (n.tension ?? 0) >= COMFORT_MIN_TRAUMA || (wholeGlow(n) && !n.transforming && wholeReasons(n).mind);
}

/** 가방에서 두고 갈 수 있는 먹을 것 (없으면 undefined) */
function comfortFood(): (typeof COMFORT_FOODS)[number] | undefined {
  return COMFORT_FOODS.find((id) => countItem(P.inv, id) > 0);
}

/** 주인공과 이 사람이 둘 다 여관 안에 있는지 */
function bothInInn(n: Npc): boolean {
  const bid = B.indexOf(innH);
  return bidA[I(P.x, P.y)] === bid && bidA[I(n.x, n.y)] === bid;
}

/** 지금 고를 수 있는 위로 방법 목록 (메뉴용) */
export function comfortWays(n: Npc): { way: ComfortWay; label: string; disabled: boolean }[] {
  const food = comfortFood();
  const ways: { way: ComfortWay; label: string; disabled: boolean }[] = [
    { way: 'listen', label: '곁에서 이야기를 들어 준다', disabled: false },
    {
      way: 'food',
      label: food ? `말없이 ${GOODS[food].name}을(를) 두고 간다` : '먹을 것을 두고 간다 (가진 먹을 것이 없다)',
      disabled: !food,
    },
  ];
  if (bothInInn(n)) ways.push({ way: 'drink', label: `곁에 앉아 잔을 채워 준다 (${DRINK_PRICE}닢)`, disabled: G.money < DRINK_PRICE });
  ways.push({ way: 'work', label: `대신 일을 거든다 (기력 ${WORK_STAMINA})`, disabled: P.stamina < WORK_STAMINA });
  return ways;
}

export interface ComfortResult {
  matched: boolean;
  worse: boolean; // 틀어박힌 사람에게 억지로 말을 걸어 더 괴롭게 했다
  text: string;
  before: number;
  after: number;
  eased: boolean; // 온몸을 바꾸려던 마음을 접었다
}

/** 위로한다. 비용을 치르고, 트라우마·인연을 바꾸고, 결과 문장을 돌려준다 */
export function comfort(n: Npc, way: ComfortWay): ComfortResult {
  const before = n.trauma ?? 0;
  const coping = copingOf(n);
  const reason = griefLabel(n); // 트라우마가 20 아래로 내려가면 지워지므로 미리 읽는다
  const griefWho = n.grief?.name; // 위로로 트라우마가 내려가면 grief가 지워질 수 있어 먼저 잡아 둔다
  n.comfortDay = dayOf();

  // 비용: 먹을 것은 실제로 그 집 곳간으로, 술값은 여관 금고로, 일손은 주인공 기력으로
  let foodName = '먹을 것';
  if (way === 'food') {
    const food = comfortFood();
    if (food) {
      removeItem(P.inv, food, 1);
      ensureHouseFields(n.home);
      n.home.goods![food] = (n.home.goods![food] ?? 0) + 1;
      foodName = GOODS[food].name;
    }
  } else if (way === 'drink') {
    G.money -= DRINK_PRICE;
    innH.money += DRINK_PRICE;
  } else if (way === 'work') {
    P.stamina = Math.max(0, P.stamina - WORK_STAMINA);
  }

  const worse = coping === '틀어박힘' && way === 'listen';
  const matched = !worse && MATCH[coping] === way;
  if (worse) {
    addTrauma(n, 2);
    addBond(n, -1);
  } else if (matched) {
    addTrauma(n, -12);
    addBond(n, 5);
  } else {
    addTrauma(n, -4);
    addBond(n, 1);
  }
  const after = n.trauma ?? 0;

  // 무너지기 직전(50)에서 내려온 날은 고마움으로 기억한다. 며칠 뒤 대사에 나온다 (dialogue.ts helped)
  if (before >= 50 && after < 50) {
    recordPlayerBond(n, `${reason ?? '괴로운 일'}로 힘들던 때 ${J(P.name, '이', '가')} 곁을 지켜 주었다.`, undefined, true);
    setCallback(n, 'comfort', { who: griefWho }); // 며칠 뒤 그 일을 먼저 꺼낸다 (village/callbacks.ts)
  }

  let eased = false;
  if (matched && wholeGlow(n) && wholeReasons(n).mind) {
    const houseIdx = B.indexOf(n.home);
    const text = `[임시] ${P.name} 편에서 온몸을 바꾸려던 ${n.name}의 곁을 지켰다.`;
    const aid = addChronicle({ kind: 'aid', text, who: [n.id], houses: [houseIdx], causeId: findHouseChronicle(houseIdx, 'wholePressure')?.id, witnessed: true });
    recordHouseholdHelp(n.home, PLAYER_ID, aid.id, undefined, n);
    eased = easeWhole(n, true);
  }

  return { matched, worse, text: comfortText(n, way, matched, worse, foodName), before, after, eased };
}

/** 위로한 뒤의 반응 (data/dialogue/coping.json comfort) */
function comfortText(n: Npc, way: ComfortWay, matched: boolean, worse: boolean, foodName: string): string {
  const c = COPING.comfort;
  const lines = worse ? c.listen.worse : matched ? c[way].matched : c[way].plain;
  return fill(rpick(lines), { name: n.name, item: foodName });
}
