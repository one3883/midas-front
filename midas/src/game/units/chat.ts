// NPC끼리 이야기할 때 서로 마주보고 잠깐 선다.
// 평소 만남(village/lifeStories.ts meetChat)은 둘 다 쉬는 중일 때만 startChat을 부르고, 아니면 돌아보기만 한다.
// 시비·누설·따지기·사과·화해(village/socialDrama.ts)는 일하던 중이어도 늘 startChat을 부른다.
// 평소 일과로 걷기 직전에 units/npcAI.ts stepNpc가 holdChat을 보고, 턴 사이 걸음(walkTick)도 같은 chatPartner 판정으로 멈춘다. 가던 길은 지우지 않아 이야기가 끝나면 이어 걷는다.
// 도망·싸움·잠·밭일처럼 먼저 처리되는 일이 그 턴을 가져가면 stepNpc가 endChat으로 이야기를 끝낸다(상대도 풀린다).
// 난수를 쓰지 않는다. 다만 facing은 시야(앞쪽 반)에도 쓰이므로, 돌아서면 무엇을 보는지가 바뀐다.

import { G } from '../core/state';
import type { Npc } from '../core/types';
import { cheb } from '../map/path';
import { isDowned } from './body';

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

/**
 * 지금도 이어지는 이야기의 상대. 상태를 바꾸지 않는다(턴 사이 걸음 walkTick이 자주 부른다).
 * 시간이 남았고, 상대도 나를 상대하고 있고, 3칸 안이고, 둘 다 쓰러지지 않았을 때만 상대를 돌려준다
 */
export function chatPartner(n: Npc): Npc | undefined {
  const c = n.chat;
  if (!c || G.mins >= c.until || isDowned(n.body)) return undefined;
  const other = G.npcs.find((o) => o.id === c.withId);
  if (!other || other.chat?.withId !== n.id || isDowned(other.body) || cheb(n, other) > CHAT_RANGE) return undefined;
  return other;
}

/** 이야기를 끝낸다. 상대가 아직 n과 이야기하는 중이면 상대도 풀어 혼자 서 있지 않게 한다 */
export function endChat(n: Npc) {
  const c = n.chat;
  if (!c) return;
  delete n.chat;
  const other = G.npcs.find((o) => o.id === c.withId);
  if (other?.chat?.withId === n.id) delete other.chat;
}

/** 이야기하는 중인가 (새 일상 만남에서 뺀다) */
export const inChat = (n: Npc) => !!chatPartner(n);

/** 두 사람이 이야기를 시작한다: 서로 돌아보고 mins분 동안 제자리에 선다. 다른 사람과 하던 이야기는 먼저 끊는다 */
export function startChat(a: Npc, b: Npc, mins = CHAT_MINS) {
  if (a === b) return;
  if (a.chat && a.chat.withId !== b.id) endChat(a);
  if (b.chat && b.chat.withId !== a.id) endChat(b);
  const until = G.mins + mins;
  a.chat = { withId: b.id, until };
  b.chat = { withId: a.id, until };
  faceToward(a, b);
  faceToward(b, a);
}

/**
 * 이야기하는 중이면 상대 쪽을 보고 true (이번 턴은 걷지 않는다).
 * 이어지는 이야기가 아니면(chatPartner) 제 쪽 기록을 지우고 false
 */
export function holdChat(n: Npc): boolean {
  if (!n.chat) return false;
  const other = chatPartner(n);
  if (!other) {
    delete n.chat;
    return false;
  }
  faceToward(n, other);
  return true;
}
