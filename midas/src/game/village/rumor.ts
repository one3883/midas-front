// 소문. 마을에 일이 생기면 소문이 되고, 사람들이 말 걸 때 꺼낸다.

import { dayOf } from '../core/time';

export interface Rumor {
  t: string;
  day: number;
}

/** 최근 소문 12개까지 */
export const rumors: Rumor[] = [];

export function rumor(t: string) {
  rumors.push({ t, day: dayOf() });
  if (rumors.length > 12) rumors.shift();
}
