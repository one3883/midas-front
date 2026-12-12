// NPC끼리 이야기할 때 서로 마주보고 잠깐 선다.
// 평소 만남(village/lifeStories.ts meetChat)은 둘 다 쉬는 중일 때만 startChat을 부르고, 아니면 돌아보기만 한다.
// 시비·누설·따지기·사과·화해(village/socialDrama.ts)는 일하던 중이어도 늘 startChat을 부른다.
// 평소 일과로 걷기 직전에 units/npcAI.ts stepNpc가 holdChat을 본다. 도망·싸움·잠·밭일처럼 먼저 처리되는 일은 그대로 우선한다.
// 난수를 쓰지 않는다. 다만 facing은 시야(앞쪽 반)에도 쓰이므로, 돌아서면 무엇을 보는지가 바뀐다.

import { G } from '../core/state';
import type { Npc } from '../core/types';
import { cheb } from '../map/path';

/** 이야기하는 동안 서 있는 시간 (분) */
export const CHAT_MINS = 10;
/** 상대가 이만큼 멀어지면 이야기를 그만둔다 */
const CHAT_RANGE = 3;

/** n이 상대 쪽을 본다. 같은 칸이면 그대로 둔다 */
export function faceToward(n: Npc, other: { x: number; y: number }) {
  const dx = Math.sign(other.x - n.x);
  const dy = Math.sign(other.y - n.y);
  if (dx || dy) n.facing = [dx, dy];
}

/** 두 사람이 이야기를 시작한다: 서로 돌아보고 mins분 동안 제자리에 선다 */
export function startChat(a: Npc, b: Npc, mins = CHAT_MINS) {
  if (a === b) return;
  const until = G.mins + mins;
  a.chat = { withId: b.id, until };
  b.chat = { withId: a.id, until };
  faceToward(a, b);
  faceToward(b, a);
}

/**
 * 이야기하는 중이면 상대 쪽을 보고 true (이번 턴은 걷지 않는다).
 * 시간이 다 됐거나 상대가 없어졌거나 멀어졌으면 이야기를 끝내고 false
 */
export function holdChat(n: Npc): boolean {
  const c = n.chat;
  if (!c) return false;
  const other = G.mins < c.until ? G.npcs.find((o) => o.id === c.withId) : undefined;
  if (!other || cheb(n, other) > CHAT_RANGE) {
    delete n.chat;
    return false;
  }
  faceToward(n, other);
  return true;
}
