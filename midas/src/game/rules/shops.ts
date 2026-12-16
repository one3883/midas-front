// 가게와 영업시간: 문 곁 팻말에 적힌 시간, 문이 열렸는지, 잡화점 교대.
// 시간표 원본은 data/shopHours.json 하나다. 팻말 자리는 scripts/place-shop-hours.mjs가 tmx에 놓는다.
// 화면과 대화는 village/shops.ts가 맡는다. 여기서는 상태만 보고 결과를 돌려준다.

import hours from '../../../data/shopHours.json';
import type { Building } from '../core/types';
import { B, I, indoor, tile } from '../map/map';
import { DOOR } from '../map/tiles';

export interface Shop {
  name: string;
  open: number; // 여는 시각 (0~24)
  close: number; // 닫는 시각. open 0, close 24면 밤낮 없이 연다
  note?: string; // 팻말 아래 덧붙인 한 줄
}
export const SHOPS: Shop[] = hours;
const byName = new Map(SHOPS.map((s) => [s.name, s]));
/** 이 건물이 가게면 그 시간표 */
export const shopOf = (b: Building | undefined) => (b ? byName.get(b.name) : undefined);
export const shopNamed = (name: string) => byName.get(name);

/** h시(0~24, 분은 소수)에 문을 열었나. 자정을 넘겨 여는 가게(예: 20~2시)도 센다 */
export function isOpenAt(s: Shop, h: number): boolean {
  if (s.close - s.open >= 24) return true;
  return s.open < s.close ? h >= s.open && h < s.close : h >= s.open || h < s.close;
}

/** 팻말에 쓰는 시각 이름 */
export function hourName(h: number): string {
  if (h === 0 || h === 24) return '자정';
  if (h < 6) return `새벽 ${h}시`;
  if (h < 12) return `아침 ${h}시`;
  if (h === 12) return '정오';
  if (h < 18) return `낮 ${h - 12}시`;
  return `밤 ${h - 12}시`;
}
/** "아침 9시부터 낮 6시까지" */
export const hoursText = (s: Shop) =>
  s.close - s.open >= 24 ? '밤낮 없이 엽니다' : `${hourName(s.open)}부터 ${hourName(s.close)}까지`;

/**
 * 주인공이 (fromX, fromY)에서 (x, y)로 걸어 들어가려는데 그 칸이 닫힌 가게 문이면 그 가게.
 * 안에서 밖으로 나가는 길은 막지 않는다 (닫을 때 안에 있었어도 나올 수 있다).
 * shut이 주어지면 영업시간이어도 그날 닫은 가게(일손이 없는 날, village/shopClosure.ts shopShut)를 잠긴 것으로 본다.
 */
export function lockedShopDoor(x: number, y: number, fromX: number, fromY: number, h: number, shut?: (b: Building) => boolean): Shop | undefined {
  if (tile[I(x, y)] !== DOOR || indoor(fromX, fromY)) return undefined;
  const b = B.find((k) => k.door[0] === x && k.door[1] === y);
  const s = shopOf(b);
  return s && (!isOpenAt(s, h) || !!shut?.(b!)) ? s : undefined;
}

// ───────── 잡화점 교대 ─────────

/**
 * 잡화점 세 식구가 계산대를 지키는 시간. 영업시간을 셋으로 나눠 새벽·낮·밤 순서로 맡는다.
 * 시간표(shopHours.json)의 잡화점 줄을 고치면 교대도 함께 바뀐다 (units/schedule.ts shopPlan)
 * 지금은 4시부터 다음 날 4시(28)까지 24시간이라 [4,12] · [12,20] · [20,28]이다. 28은 자정을 넘긴 새벽 4시다.
 */
const store = byName.get('잡화점')!;
const third = (store.close - store.open) / 3;
export const SHOP_SHIFTS = {
  dawn: [store.open, store.open + third],
  day: [store.open + third, store.open + 2 * third],
  night: [store.open + 2 * third, store.close],
} as const;
