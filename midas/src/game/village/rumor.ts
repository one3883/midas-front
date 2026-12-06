// 소문. 마을에 일이 생기면 소문이 되고, 사람들이 말 걸 때 꺼낸다.
// 정해진 틀은 data/dialogue/rumors.json (Gemini 작성, docs/gemini-dialogue-handoff.md 7장 J).

import rumorData from '../../../data/dialogue/rumors.json';
import { fill } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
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

export type RumorKey = 'idle' | 'playerKilled' | 'playerPaidStone' | 'playerGaveMoney' | 'playerBuried' | 'playerLooted' | 'corpseBurned' | 'bearSolved' | 'banditSolved';
const RUMORS = rumorData as unknown as Record<RumorKey, string[]>;

/**
 * 틀에서 하나 골라 퍼뜨린다. vars는 {player} {who} 빈칸.
 * 시뮬레이션에서도 불리는 곳이 있어서 사건 난수(eventRandom) 대신 지금 시각의 해시로 고른다:
 * 문장을 고른다고 다른 사건의 난수가 밀리지 않는다.
 */
export function rumorOf(key: RumorKey, vars: Record<string, string> = {}, tail = '') {
  const lines = RUMORS[key];
  const t = lines[Math.floor(hash01(G.mins, rumors.length, key.length) * lines.length)];
  rumor(fill(t, vars) + tail);
}

/** 아무 일 없던 날 밤, 그날 소문이 하나도 없었으면 반쯤은 바깥 이야기가 돈다 (events.ts 20:00) */
export function idleRumor(d: number) {
  if (rumors.some((r) => r.day === d) || hash01(d, 412, 7) < 0.5) return;
  rumorOf('idle');
}
