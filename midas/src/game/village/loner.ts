// 혼자 다니는 싸움꾼 라그나 (2026-12-28 사용자 결정, docs/residents.md "라그나"). 고정 인물이다.
//
//   하루  정거장 숙소에서 자고, 8시 반에 게시판 의뢰 하나를 혼자 들고 나간다(venture.ts). 저녁은 여관 노름판이다
//   돈    제 지갑(Npc.purse)으로만 산다. 밤마다 오늘 방값만 남기고 다 잃는다. 방값이 모자라도 토벌대처럼 쫓겨나지 않는다(lodging.ts)
//   사이  동료로 부를 수 없고 연인도 되지 않는다. 주인공이 싸우는 곁에 있으면 끼어든다(combat/combat.ts combatSides)
// 재질의 비밀(한 번도 실수하지 않았다)은 화면에 적지 않는다. 주민은 근육 재질의 싸움꾼으로만 안다.
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Npc, Plan } from '../core/types';
import { I, bidA, innH } from '../map/map';
import { LODGE_NIGHT } from '../rules/lodging';
import { addNpcLog } from './farmEconomy';

export const LONER_NAME = '라그나', LONER_MAT = '근육 (2단계)';
/** 숙소 식구 번호. 혼자 묵는다 */
export const LONER_LODGE_GROUP = -41202;
/** 노름판에 앉는 때 (그날 몇 분째). 21시 방값보다 앞이다 */
const GAMBLE_FROM = 20 * 60, GAMBLE_TO = 21 * 60;

export const lonerOf = (): Npc | undefined => G.npcs.find((n) => n.loner);

/** 의뢰를 나가지 않은 때의 일과 (units/schedule.ts plan). 의뢰 길은 bondPlanFor가 먼저 본다 */
export function lonerPlanFor(n: Npc, h: number): Plan | null {
  if (!n.loner) return null;
  if (h < 7 || h >= 21) return { key: 'sleep', label: '정거장 숙소 객실에서 잔다', zone: 'lodge' };
  if (h >= 18) return { key: 'tavern', label: '여관 구석에서 주사위를 굴린다', zone: 'inn', wander: 1 };
  if (h < 8.5) return { key: 'lonerWake', label: '숙소에서 굳은 어깨를 푼다', zone: 'lodge' };
  return { key: 'lonerIdle', label: '할 일 없이 광장에서 시간을 죽인다', zone: 'square', wander: 1 };
}

/** 노름: 여관에 와 있으면 오늘 방값만 남기고 다 잃는다. 돈은 여관 금고로 간다 */
export function gambleTurn(t: number) {
  const n = t >= GAMBLE_FROM && t < GAMBLE_TO ? lonerOf() : undefined;
  if (!n || n.key !== 'tavern' || bidA[I(n.x, n.y)] !== innH.id) return;
  const lost = (n.purse ?? 0) - LODGE_NIGHT;
  if (lost <= 0) return;
  n.purse = LODGE_NIGHT;
  innH.money += lost;
  innH.dailyEarned = (innH.dailyEarned ?? 0) + lost;
  addNpcLog(n, `여관 노름판에서 ${lost}닢을 잃었다`);
}

/** 사용자가 쓴 대사와 소문 (2026-12-29). 대검을 쓰게 되어 '주먹'은 '칼', '맨손으로'는 '대검 하나로' 바꿨다 */
const ALONE = '뒤치다꺼리할 시간 없다. 혼자 가면 반나절이면 끝날 일을 왜 넷이서 기어가나.';
export const LONER_CLAIM = '숨통 끊은 건 내 칼이다. 닢은 내가 챙긴다. 억울하면 먼저 눕히든가.';
export const LONER_RUMOR = '정거장 숙소에 묵는 외지인. 쓸모없다는 근육 재질로 외곽 괴물을 대검 하나로 때려잡고, 번 돈은 밤마다 여관 노름판에 다 쏟아붓는다.';
const LINES = {
  out: ['비켜. 일하는 중이다.', '따라오지 마. 발소리가 시끄럽다.', ALONE],
  inn: ['돈? 있으면 뭐 해. 오늘 다 쓸 거다.', '앉을 거면 걸어. 아니면 가.', '오늘치 방값 세 닢은 따로 뺐다. 나머지 전부 걸지. 판 돌려.'],
  idle: ['할 말 없으면 가라.', '이 동네엔 때릴 게 모자라.', '같이 가자는 소리면 하지 마. 난 혼자 간다.', ALONE],
};
/** 말을 걸었을 때 (units/dialogue.ts) */
export function lonerLine(n: Npc): string {
  const list = LINES[n.key?.startsWith('bond') ? 'out' : n.key === 'tavern' ? 'inn' : 'idle'];
  return list[Math.floor(hash01(n.id, dayOf() * 24 + Math.floor(hourOf()), 1231) * list.length)];
}
