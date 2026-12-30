// NPC끼리 이야기할 때 말풍선이 끝날 때까지 빈 옆칸에 나란히 붙어 좌우로 마주보고 선다.
// 일상 만남(village/lifeStories.ts meetChat)에서는 밭일(f1·f2) 중인 사람이 있으면 서로 한 번 돌아보고 이동을 잇는다.
// 그 밖의 일상 만남에서는 startChat으로 멈춰 서고,
// showEncounter가 말풍선을 띄우면 둘 다 쉬는 중일 때는 40분(첫 말 10 + 답 30), 일하는 사람이 섞이면 20분(첫 말 10 + 답 10) 멈추며 못 띄우면 CHAT_MINS(10분)만 선다.
// 시비·누설·따지기·사과·화해(village/socialDrama.ts)도 말풍선이 끝날 때까지 startChat으로 멈춘다.
// 먼저 말을 건 쪽이 상대의 같은 y 바로 왼쪽이나 오른쪽(x±1) 빈칸으로 걸어가 서고(둘 다 막혔으면 그 자리에서),
// 도착한 뒤에는 걷지 않으며 대화 상대 쪽을 본다. 여관에서 앞을 보는 자리는 앉은 채 정면을 본다.
// 평소 일과로 걷기 직전에 units/npcAI.ts stepNpc가 stepChatSpot·holdChat을 보고, 턴 사이 걸음(walkTick)도 같은 chatPartner 판정으로 멈춘다. 가던 길(n.path)은 지우지 않아 이야기가 끝나면 이어 걷는다.
// 도망·싸움·잠·시신 수습처럼 먼저 처리되는 일이 그 턴을 가져가면 stepNpc가 endChat으로 이야기를 끝내며, 두 사람의 그 대화 말풍선도 함께 닫는다(사건 대화 포함).
// 두 사람 모두 앉아 있으면(units/seats.ts isSeated) 옆칸으로 옮기지 않고 앉은 채 서로를 본다. 말을 건 쪽만 앉아 있으면 서 있는 상대가 다가온다. 탁자 건너편 사람과는 네 칸 떨어져 있어도 이야기한다. 주먹다짐은 전처럼 일어나서 한다.
// 난수를 쓰지 않는다. 다만 facing은 시야(앞쪽 반)에도 쓰이므로, 돌아서면 무엇을 보는지가 바뀐다.

import { G } from '../core/state';
import type { Npc, Pos } from '../core/types';
import { I, W, bidA, pass, tile } from '../map/map';
import { bfs, canStep, cheb } from '../map/path';
import { isDowned } from './body';
import { npcAt, playerAt } from './occupancy';
import { acrossTable, isSeated, seatOf } from './seats';
import { hasOrders } from '../village/dishes';

/** 말풍선이 없을 때 이야기하는 동안 서 있는 기본 시간 (분) */
export const CHAT_MINS = 10;
/** 주먹다짐이 이어지는 시간 (분). 실제 1초가 2분이라 화면에서는 1분쯤이다 (사용자 결정 2026-12-26: 2시간은 싸워야 볼 수 있다) */
export const BRAWL_MINS = 120;
/** 싸움이 급한 일로 끊겨도 화난 표정은 처음 이만큼은 남는다 (분) */
const BRAWL_ANGER_MINS = 30;
/** 상대가 이만큼 멀어지면 이야기를 그만둔다 */
const CHAT_RANGE = 3;

/** n이 상대 쪽을 본다 (대화 밖에서 4방향으로 돌아볼 때). 같은 칸이면 그대로 둔다 */
export function faceToward(n: Npc, other: { x: number; y: number }) {
  const dx = Math.sign(other.x - n.x);
  const dy = Math.sign(other.y - n.y);
  if (dx || dy) n.facing = [dx, dy];
}

function faceChatFrom(n: Npc, from: { x: number; y: number }, other: { x: number; y: number }) {
  const seat = n.chat?.forced ? undefined : seatOf(n);
  if (seat?.face[1] === 1) {
    n.facing = seat.face;
    return;
  }
  const dx = Math.sign(other.x - from.x);
  if (dx !== 0) {
    n.facing = [dx, 0];
    return;
  }
  const prev = Math.sign(n.facing?.[0] ?? 0);
  n.facing = [prev !== 0 ? prev : 1, 0];
}

/** 대화는 좌우로 마주보고, 여관 정면 자리에 앉은 사람은 아래를 본다 */
export function faceChat(n: Npc, other: { x: number; y: number }) {
  faceChatFrom(n, n, other);
}

/** 먼저 말을 건 a가 설 상대 b의 바로 옆(같은 y, x±1) 빈칸을 난수 없이 정해진 순서로 고른다 */
function pickChatSpot(a: Npc, b: Npc): Pos | undefined {
  if (a.y === b.y && Math.abs(a.x - b.x) === 1) return undefined;
  const room = bidA[I(b.x, b.y)];
  const h = (tile.length / W) | 0;
  // a가 서 있는 쪽 옆칸을 먼저 보고(불필요하게 상대를 가로지르지 않게), 같은 x면 오른쪽 먼저
  const sides = a.x < b.x ? [-1, 1] : [1, -1];
  for (const dx of sides) {
    const tx = b.x + dx;
    const ty = b.y;
    if (tx < 0 || ty < 0 || tx >= W || ty >= h) continue;
    if (!pass(tx, ty) || bidA[I(tx, ty)] !== room) continue;
    if (npcAt(tx, ty, a) || playerAt(tx, ty)) continue;
    if (cheb(a, { x: tx, y: ty }) <= 1 && canStep(a.x, a.y, tx, ty)) return [tx, ty];
    const pth = bfs(a.x, a.y, tx, ty, (x, y) => pass(x, y) && bidA[I(x, y)] === room && !npcAt(x, y, a) && !playerAt(x, y), 4);
    if (pth && pth.length > 0) return [tx, ty];
  }
  return undefined;
}

function closeChatSpeech(n: Npc, startedAt?: number) {
  const s = n.speech;
  if (!s || (s.kind !== 'chatter' && s.kind !== 'event')) return;
  if (startedAt !== undefined && s.at !== undefined && s.at < startedAt) return;
  delete n.speech;
}

/**
 * 지금도 이어지는 이야기의 상대. 상태를 바꾸지 않는다(턴 사이 걸음 walkTick이 자주 부른다).
 * 시간이 남았고, 상대도 나를 상대하고 있고, 3칸 안이고, 둘 다 쓰러지지 않았을 때만 상대를 돌려준다
 */
export function chatPartner(n: Npc): Npc | undefined {
  const c = n.chat;
  if (!c || G.mins >= c.until || isDowned(n.body)) return undefined;
  const other = G.npcs.find((o) => o.id === c.withId);
  if (!other || other.chat?.withId !== n.id || isDowned(other.body) || (cheb(n, other) > CHAT_RANGE && !acrossTable(n, other))) return undefined;
  return other;
}

/**
 * 지금 주먹다짐 중인 상대. 이야기(chat)로 서로 묶여 있고 둘 다 서로를 상대로 싸우는 중(dramaState brawl)일 때만 돌려준다.
 * 상태를 바꾸지 않는다 (render/brawl.ts가 매 프레임 부른다)
 */
export function brawlFoe(n: Npc): Npc | undefined {
  if (n.dramaState?.kind !== 'brawl' || G.mins >= n.dramaState.until) return undefined;
  const other = chatPartner(n);
  if (!other || n.dramaState.otherId !== other.id) return undefined;
  return other.dramaState?.kind === 'brawl' && other.dramaState.otherId === n.id ? other : undefined;
}

/** 끊긴 싸움은 화난 표정도 두 시간을 채우지 않는다 */
function cutBrawl(n: Npc, otherId: number, startedAt = G.mins) {
  const d = n.dramaState;
  if (d?.kind === 'brawl' && d.otherId === otherId) d.until = Math.min(d.until, Math.max(G.mins, startedAt + BRAWL_ANGER_MINS));
}

/** 이야기를 끝내고 두 사람의 대화 말풍선도 함께 닫는다 */
export function endChat(n: Npc) {
  const c = n.chat;
  if (!c) return;
  delete n.chat;
  cutBrawl(n, c.withId, c.startedAt);
  closeChatSpeech(n, c.startedAt);
  const other = G.npcs.find((o) => o.id === c.withId);
  if (other?.chat?.withId === n.id) {
    const oc = other.chat;
    delete other.chat;
    cutBrawl(other, n.id, oc.startedAt);
    closeChatSpeech(other, oc.startedAt);
  }
}

/** 말풍선이 더 오래 남으면 두 사람의 대화 끝 시각을 거기에 맞춘다 (먼저 말을 건 자리·방향은 그대로 둔다) */
export function extendChat(a: Npc, b: Npc, until: number) {
  if (a.chat?.withId !== b.id || b.chat?.withId !== a.id) return;
  a.chat.until = Math.max(a.chat.until, until);
  b.chat.until = Math.max(b.chat.until, until);
}

/** 이야기하는 중인가 (새 일상 만남에서 뺀다) */
export const inChat = (n: Npc) => !!chatPartner(n);

/** 이야기를 거는 쉬는 일과 (이 일을 하는 사람끼리 오래 이야기한다) */
export const FREE_SOCIAL_KEYS = new Set(['noon', 'eve', 'rest', 'idle', 'play', 'hens', 'visit', 'gaze', 'porch']);

/**
 * 쉬는 일(또는 여관 모임)을 하는 중인데 지금 일과는 일이나 잠으로 바뀌었나 (Npc.overdue를 남긴다).
 * 이런 사람에게 새 이야기를 걸면 이야기가 끊이지 않아 일하러 가지 못한다. stepNpc가 일과를 고른 턴마다 부른다
 */
export function markOverdue(n: Npc, planKey: string | null | undefined) {
  const resting = FREE_SOCIAL_KEYS.has(n.key ?? '') || n.key === 'tavern';
  const planRest = FREE_SOCIAL_KEYS.has(planKey ?? '') || planKey === 'tavern';
  // 여관 주문이 밀린 조리사와 주인도 받지 않는다. 손님이 기다린다 (village/dishes.ts)
  // 저녁상을 차리고 먹는 동안에도 새 이야기를 받지 않는다. 요리한 사람이 붙들리면 온 식구가 기다린다 (village/supperService.ts)
  if ((resting && !planRest) || planKey === 'supper' || hasOrders(n)) n.overdue = true;
  else delete n.overdue;
}

/**
 * 두 사람이 이야기를 시작한다: 말을 건 a의 옆자리를 정하고 서로 좌우로 마주보며 mins분 동안 선다.
 * force = 주먹다짐처럼 일하러 갈 시간이어도 벌어지는 일
 */
export function startChat(a: Npc, b: Npc, mins = CHAT_MINS, force = false) {
  if (a === b) return;
  if (!force && (a.overdue || b.overdue)) return; // 일하러 가야 할 사람은 새 이야기를 받지 않는다 (지금 하던 이야기만 마친다)
  if (a.chat && a.chat.withId !== b.id) endChat(a);
  if (b.chat && b.chat.withId !== a.id) endChat(b);
  const startedAt = G.mins;
  const until = startedAt + mins;
  // 앉은 사람은 일어나지 않는다: 둘 다 앉아 있으면 그대로 이야기하고, 말을 건 쪽만 앉아 있으면 서 있는 상대가 다가온다
  const [comes, stays] = !force && isSeated(a) ? [b, a] : [a, b];
  const spot = !force && isSeated(comes) ? undefined : pickChatSpot(comes, stays);
  const timing = { until, startedAt, ...(force ? { forced: true as const } : {}) };
  comes.chat = { withId: stays.id, ...timing, ...(spot ? { spot } : {}) };
  stays.chat = { withId: comes.id, ...timing };
  const atPos = spot ? { x: spot[0], y: spot[1] } : comes;
  faceChatFrom(comes, atPos, stays);
  faceChatFrom(stays, stays, atPos);
}

/**
 * 이야기하는 중이면 대화 방향을 정하고 true (이번 턴은 걷지 않는다).
 * 아직 상대 옆칸(chat.spot)으로 걸어가는 중이면 false로 막지 않는다.
 * 이어지는 이야기가 아니면(chatPartner) 두 사람 기록과 대화 말풍선을 닫고 false
 */
export function holdChat(n: Npc): boolean {
  if (!n.chat) return false;
  const other = chatPartner(n);
  if (!other) {
    endChat(n);
    return false;
  }
  if (n.chat.spot && (n.x !== n.chat.spot[0] || n.y !== n.chat.spot[1])) return false;
  if (n.chat.spot) delete n.chat.spot;
  faceChat(n, other);
  return true;
}
