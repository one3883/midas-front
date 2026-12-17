// 본편의 큰 목표: 클라라 되돌리기 (docs/clara-restore.md, 2026-12-17 사용자 결정).
//
// 떠돌이 학자가 계절마다 재료 네 칸(채집 둘·사람 하나·위험 하나)을 주문하고,
// 주인공이 모아 학자에게 가져가 바치면 학자가 사람 마음을 키우는 약을 키운다.
// 네 번째 주문(겨울)을 다 채우면 오른팔의 친구가 사람으로 돌아온다(엔딩은 5단계에서).
//
// 1단계: 주문 자료, 학자에게 주문 받기·바치기, [목표] 창에 네 칸.
// 2단계: 계절 끝 판정(새 계절 첫날 자정, world.ts → restoreTurn). 다 채웠으면 다음 주문으로 넘어가고
//   그날 아침 오른팔이 하나를 되찾는 장면이 나온다. 못 채웠으면 벌 없이 같은 주문이 다음 계절로 밀린다(바친 것은 그대로).
// 3단계: 사람 칸. 그 직업 주민과 인연이 PERSON_BOND 이상이면 말 걸기 [약 재료를 부탁한다]로 재료를 받는다(restorePersonOptions).
//   가을 숲 사냥꾼은 큰사슴 자리만 알려 주고(told), 그 뒤 큰사슴을 쓰러뜨리면 뿔이 나온다(combat.ts claimKills → restoreHuntKill).
//   받은 것은 다른 재료처럼 학자에게 가져가 바친다.
// 4단계: 위험 칸. 봄 동쪽 광산 철광석·가을 숲의 왕의 핵은 있던 아이템, 여름 큰문어는 쓰러뜨리면 먹물주머니가 나온다
//   (combat.ts claimKills → restoreHuntKill, 위험 칸은 미리 들을 것 없이 바로). 겨울 영주 저택 깊은 곳은 저택 던전
//   3~5단계(docs/manor-dungeon-request.md, 사용자가 시작을 정한다)가 생기면 잇는다. 그때까지 "준비 중".
// 아직 없는 것: 겨울 저택 칸, 엔딩(5단계. 겨울 주문을 다 채우면 done만 켠다).
// 칸에 `item`이 없으면 아직 받을 길이 없는 칸이다(목표 창에 "준비 중"으로 보인다).
//
// 상태: G.restore (저장, 선택 필드. 옛 저장에는 없어서 null로 시작한다).
// 난수를 쓰지 않는다. 바치기는 학자에게 말을 걸 때(player/actions.ts talk → scholarTalk)만 일어난다.

import { CB } from '../combat/combat';
import { J } from '../core/korean';
import { G } from '../core/state';
import { SEASONS, SEASON_DAYS } from '../core/time';
import type { ChoiceOption, Npc } from '../core/types';
import { ITEM_NAMES, addStoryItem, countItem, removeItem } from '../player/inventory';
import { P } from '../player/player';
import { dialogOpen, say } from '../ui/choice';
import { log } from '../ui/log';
import { FOREST_KING_CORE } from '../units/forestKing';

export type RestoreSlotKind = 'gather' | 'person' | 'risk';

export interface RestoreSlot {
  kind: RestoreSlotKind;
  /** 바칠 아이템 id. 없으면 아직 받을 길이 없는 칸 (사람 칸은 3단계, 큰문어·던전은 4단계) */
  item?: string;
  /** 바칠 개수 */
  n: number;
  /** item이 없을 때 목표 창에 보일 이름 */
  name?: string;
  /** 사람 칸: 이 직업 주민에게 부탁한다 (Npc.job) */
  job?: string;
  /** 이 짐승을 쓰러뜨리면 재료가 나온다 (Foe.kind). 사람 칸이면 주민에게 자리를 먼저 들어야 하고(told), 위험 칸이면 바로 */
  hunt?: string;
  /** 어디서 나는지 (지역 이름만 잇는다) */
  where: string;
}

/** 계절별 주문 (docs/clara-restore.md "계절별 주문" 표 그대로). 순서는 봄 → 여름 → 가을 → 겨울 */
export const RESTORE_ORDERS: readonly (readonly RestoreSlot[])[] = [
  [
    { kind: 'gather', item: 'herbHenbane', n: 5, where: '성 안·바이킹 영지' },
    { kind: 'gather', item: 'herbMushroom', n: 5, where: '성 안·요정의 심연' },
    { kind: 'person', item: 'driedHerbs', n: 1, job: '의원', where: '의원' },
    { kind: 'risk', item: 'oreIron', n: 3, where: '동쪽 광산' },
  ],
  [
    { kind: 'gather', item: 'herbPoppy', n: 3, where: '가을빛 구릉' },
    { kind: 'gather', item: 'fiberCotton', n: 5, where: '가을빛 구릉' },
    { kind: 'person', item: 'moatFish', n: 1, job: '낚시꾼', where: '해자 낚시꾼의 집' },
    { kind: 'risk', item: 'krakenInk', n: 1, hunt: 'kraken', where: '요정의 심연 호수 · 해자' },
  ],
  [
    { kind: 'gather', item: 'herbMandrake', n: 3, where: '고대 단풍 숲' },
    { kind: 'gather', item: 'logAncient', n: 2, where: '고대 단풍 숲' },
    { kind: 'person', item: 'mooseAntler', n: 1, job: '숲 사냥꾼', hunt: 'moose', where: '숲 사냥꾼 · 가을빛 구릉' },
    { kind: 'risk', item: FOREST_KING_CORE, n: 1, where: '가을빛 구릉 바위고원' },
  ],
  [
    { kind: 'gather', item: 'logPine', n: 3, where: '바이킹 영지' },
    { kind: 'gather', item: 'oreTin', n: 2, where: '요정의 심연' },
    { kind: 'person', item: 'potionBowl', n: 1, job: '대장장이', where: '대장간' },
    // 저택 던전 3~5단계가 생기면 12번 방에서 나오는 것을 item으로 잇는다 (docs/manor-dungeon-request.md)
    { kind: 'risk', n: 1, name: '[임시] 영주 저택 깊은 곳', where: '마을 회관' },
  ],
];

export interface RestoreState {
  /** 지금 받은 주문 (0 봄 · 1 여름 · 2 가을 · 3 겨울 주문). 달력 계절과 따로 간다(밀리면 늦어진다) */
  order: number;
  /** 칸마다 이미 바친 개수 */
  given: number[];
  /** 이 주문을 받은(또는 넘겨받은) 계절 번호 (seasonNo). 이 계절이 끝나는 자정에 판정한다. 옛 1단계 저장에는 없다 */
  since?: number;
  /** 다 채워서 넘어간 주문 번호: 그날 아침 오른팔이 되찾는 장면을 보여 줄 차례 */
  scene?: number;
  /** 못 채워 다음 계절로 밀린 횟수 (모두 합친 것) */
  late?: number;
  /** 겨울 주문까지 다 채웠다 (엔딩은 5단계) */
  done?: boolean;
  /** 이번 주문 동안 사냥꾼이 짐승 자리를 알려 주었다 (사람 칸 hunt). 다음 주문으로 넘어가면 지운다 */
  told?: boolean;
}

/** 사람 칸 재료를 부탁할 수 있는 인연 (말 걸기 하루 +2, 선물로 더 오른다) */
export const PERSON_BOND = 20;

/** 첫날부터 센 계절 번호 (30일마다 1씩) */
export const seasonNo = (d: number) => Math.floor(d / SEASON_DAYS);
/** 되찾는 장면을 보여 주는 때 (아침 7시 ~ 저녁 9시, 대화·싸움이 없을 때) */
const SCENE_FROM = 7 * 60;
const SCENE_TO = 21 * 60;

/**
 * 본편에서 학자에게 주문을 받을 수 있나: 약의 원리를 들었고(학자 6단계) 오른팔이 말을 하게 되었다(존중 단계).
 * 십자회 입단(8단계)은 묻지 않는다. 입단 권유는 프롤로그(ch6)에서만 일어나므로, 그 전에 해가 바뀌어도 막히지 않게
 */
export const restoreOpen = () => P.story === 'main' && (G.scholarStage ?? 0) >= 6 && (P.arm?.stage ?? 1) >= 4;

export function slotName(s: RestoreSlot): string {
  return s.item ? ITEM_NAMES[s.item] ?? s.item : s.name ?? '';
}

/** 지금 주문의 칸들. 주문을 아직 안 받았으면 null */
export function currentOrder(): readonly RestoreSlot[] | null {
  const r = G.restore;
  return r ? RESTORE_ORDERS[r.order] ?? null : null;
}

/** 다 채운 칸 수 */
export function filledSlots(): number {
  const order = currentOrder();
  if (!order || !G.restore) return 0;
  return order.filter((s, i) => (G.restore!.given[i] ?? 0) >= s.n).length;
}

/** 가방에 있어 지금 바칠 수 있는 것: [칸 번호, 개수] */
function offerable(): [number, number][] {
  const order = currentOrder();
  const r = G.restore;
  if (!order || !r) return [];
  const out: [number, number][] = [];
  order.forEach((s, i) => {
    if (!s.item) return;
    const want = s.n - (r.given[i] ?? 0);
    const have = countItem(P.inv, s.item);
    if (want > 0 && have > 0) out.push([i, Math.min(want, have)]);
  });
  return out;
}

/** 학자가 이번 계절 주문을 준다 (처음 한 번. 다음 주문으로 넘어가는 것은 2단계) */
function giveOrder(n: Npc) {
  G.restore = { order: 0, given: [0, 0, 0, 0], since: seasonNo(Math.floor(G.mins / 1440)) };
  const kid = P.arm?.name ?? '그것';
  say(n, `[임시] “${kid}의 마음은 자랐다. 이제 사람으로 되돌릴 약을 키운다. 계절마다 재료를 가져와라.”`);
  say(n, '[임시] “이번 계절에 필요한 것은 넷이다. 적어 두었다.”');
  log(`[임시] 떠돌이 학자에게 ${SEASONS[0]} 주문을 받았다. [목표]에서 네 칸을 볼 수 있다.`);
}

/** 가방에 있는 주문 재료를 모두 바친다 */
function offer(n: Npc, list: [number, number][]) {
  const order = currentOrder()!;
  const r = G.restore!;
  const parts: string[] = [];
  for (const [i, k] of list) {
    const s = order[i];
    if (!s.item || !removeItem(P.inv, s.item, k)) continue;
    r.given[i] = (r.given[i] ?? 0) + k;
    parts.push(`${slotName(s)} ${k}`);
  }
  say(n, '[임시] “받았다. 이것도 약에 들어간다.”');
  const done = filledSlots();
  if (done >= order.length) say(n, '[임시] “이번 계절 몫은 다 모였다. 약이 자라기를 기다려라.”');
  log(`[임시] 떠돌이 학자에게 바쳤다: ${parts.join(', ')} (${SEASONS[r.order]} 주문 ${done}/${order.length}칸)`);
}

/** 본편에서 학자에게 말을 걸었을 때. 처리했으면 true (prologue/scholar.ts scholarTalk) */
export function restoreTalk(n: Npc): boolean {
  if (!restoreOpen()) return false;
  if (!G.restore) {
    giveOrder(n);
    return true;
  }
  const list = offerable();
  if (list.length) {
    offer(n, list);
    return true;
  }
  const order = currentOrder();
  if (G.restore.done) say(n, '[임시] “재료는 다 모였다. 이제 약이 다 자라기를 기다린다.”');
  else if (order && filledSlots() >= order.length) say(n, '[임시] “이번 계절 몫은 다 모였다. 약이 자라기를 기다려라.”');
  else say(n, '[임시] “아직 모자라다. 적어 준 것을 가져와라.”');
  return true;
}

/** [목표] 창: 칸마다 한 줄 (ui/objective.ts) */
export function restoreLines(): string[] {
  const order = currentOrder();
  const r = G.restore;
  if (!order || !r) return [];
  return order.map((s, i) => {
    const got = Math.min(r.given[i] ?? 0, s.n);
    const ready = s.item ? `${got}/${s.n}` : '[임시] 준비 중';
    return `${slotName(s)} ${ready} · ${s.where}`;
  });
}

// ───────── 2단계: 계절 끝 판정 ─────────

/** 매 분 (world.ts). 새 계절 첫날 자정에 판정하고, 다 채웠으면 그날 아침 되찾는 장면을 보인다 */
export function restoreTurn(d: number, t: number) {
  const r = G.restore;
  if (!r || P.story !== 'main') return;
  if (t === 0 && d % SEASON_DAYS === 0) judgeSeason(r, seasonNo(d));
  if (r.scene !== undefined && t >= SCENE_FROM && t < SCENE_TO && !CB && !dialogOpen() && !G.paused && P.arm) {
    const k = r.scene;
    r.scene = undefined;
    regainScene(k);
  }
}

/** 지난 계절 동안 들고 있던 주문을 판정한다 */
function judgeSeason(r: RestoreState, now: number) {
  if (r.done) return;
  if (r.since === undefined) r.since = now - 1; // 1단계 때 받은 주문 (받은 계절을 몰라 바로 판정한다)
  if (now <= r.since) return; // 이번 계절에 받은 주문은 다음 계절 끝에 판정한다
  const order = RESTORE_ORDERS[r.order];
  const full = order.every((s, i) => (r.given[i] ?? 0) >= s.n);
  r.since = now;
  if (full) {
    r.scene = r.order;
    r.order++;
    r.given = [0, 0, 0, 0];
    r.told = undefined;
    if (r.order >= RESTORE_ORDERS.length) r.done = true;
    return;
  }
  // 벌은 없다. 같은 주문이 다음 계절로 넘어가고, 이미 바친 것은 그대로 쳐 준다
  r.late = (r.late ?? 0) + 1;
  log(`[임시] ${SEASONS[r.order]} 주문을 다 채우지 못한 채 계절이 바뀌었다. 같은 주문이 이번 계절로 밀린다. (${filledSlots()}/${order.length}칸)`);
}

/**
 * 다 채운 주문마다 오른팔이 하나를 되찾는다 (docs/clara-restore.md 표 맨 오른쪽 칸).
 * k: 넘어간 주문 번호 (0 봄 · 1 여름 · 2 가을 · 3 겨울)
 */
function regainScene(k: number) {
  const name = P.arm?.name ?? '그것';
  if (k === 0) {
    say('나레이션', '[임시] 아침, 오른팔이 손목의 짙은 회색 머리끈을 한참 들여다본다.');
    say('오른팔', '[임시] “이거. 내 거.”');
    log(`[임시] ${J(name, '이', '가')} 손목의 머리끈이 제 것임을 알아보았다.`);
  } else if (k === 1) {
    say('나레이션', '[임시] 오른팔이 하늘을 올려다보다가, 제 갑옷 틈을 비추는 빛을 오래 본다.');
    say('오른팔', '[임시] “하늘빛. 나…… 이 색이었어.”');
    log(`[임시] ${J(name, '이', '가')} 제 몸 바꾸기 빛이 하늘빛이었음을 기억했다.`);
  } else if (k === 2) {
    say('나레이션', '[임시] 학교 쪽에서 심판 날의 웅성거림이 들린다. 오른팔이 몸을 떤다.');
    say('오른팔', `[임시] “${P.name}. 그날 밤. 같이 뛰었지.”`);
    log(`[임시] ${J(name, '이', '가')} 심판 날 밤 함께 뛰던 일을 기억했다.`);
  } else {
    say('나레이션', '[임시] 오른팔이 처음으로 제 이름을 입에 올린다.');
    say('오른팔', `[임시] “${name}. 내 이름.”`);
    log(`[임시] ${J(name, '이', '가')} 제 이름을 기억했다. (사람으로 돌아오는 장면은 아직 없다)`);
  }
}

// ───────── 3단계: 사람 칸 ─────────

/** 지금 주문에서 이 주민에게 부탁할 사람 칸 (이미 채웠거나 재료를 들고 있으면 없다) */
function personSlotFor(job: string): { s: RestoreSlot; i: number } | null {
  const order = currentOrder();
  const r = G.restore;
  if (!order || !r || r.done || !restoreOpen()) return null;
  const i = order.findIndex((s) => s.kind === 'person' && s.job === job);
  if (i < 0) return null;
  const s = order[i];
  if ((r.given[i] ?? 0) >= s.n || (s.item && countItem(P.inv, s.item) > 0)) return null;
  if (s.hunt && r.told) return null; // 이미 들었다. 이제 잡으러 간다
  return { s, i };
}

/** 말 걸기 선택지 (player/actions.ts openNormalTalk). 인연이 모자라면 까닭을 붙여 막아 둔다 */
export function restorePersonOptions(n: Npc): ChoiceOption[] {
  const hit = personSlotFor(n.job);
  if (!hit) return [];
  const bond = n.bond ?? 0;
  const ok = bond >= PERSON_BOND;
  return [{
    label: ok ? '[임시] 약 재료를 부탁한다' : `[임시] 약 재료를 부탁한다 (인연 ${PERSON_BOND} 필요, 지금 ${bond})`,
    disabled: !ok,
    fn: () => askPerson(n, hit.s),
  }];
}

function askPerson(n: Npc, s: RestoreSlot) {
  const r = G.restore!;
  if (s.hunt) {
    r.told = true;
    say(n, '[임시] “큰사슴이라면 가을빛 구릉 들판 끝에 다닌다. 뿔이 필요하면 쓰러뜨려야 한다. 들이받으면 뼈가 나가니 조심해라.”');
    log('[임시] 숲 사냥꾼이 큰사슴이 다니는 자리를 알려 주었다. 큰사슴을 쓰러뜨리면 뿔을 얻는다. (가을빛 구릉)');
    return;
  }
  addStoryItem(P.inv, s.item!, 1);
  const line: Record<string, string> = {
    의원: '[임시] “약초를 말려 달라고? 그늘에서 말린 게 있다. 가져가라. 무엇에 쓰는지는 묻지 않으마.”',
    낚시꾼: '[임시] “해자에서 건진 놈이다. 귀한 데 쓴다니 하나 떼어 주지.”',
    대장장이: '[임시] “약 달일 그릇이라. 쇠로 두드려 두었다. 불에 올려도 금이 안 간다.”',
  };
  say(n, line[s.job!] ?? '[임시] “가져가라.”');
  log(`[임시] ${J(n.name, '이', '가')} ${J(slotName(s), '을', '를')} 건넸다. 떠돌이 학자에게 가져간다.`);
}

/**
 * 짐승을 쓰러뜨렸을 때 (combat/combat.ts claimKills). 지금 주문에 그 짐승 칸이 있으면 재료를 얻는다.
 * 사람 칸(큰사슴)은 사냥꾼에게 자리를 들은 뒤에만, 위험 칸(큰문어)은 바로. 얻은 것 이름 또는 null
 */
export function restoreHuntKill(kind: string): string | null {
  const order = currentOrder();
  const r = G.restore;
  if (!order || !r || r.done || !restoreOpen()) return null;
  const i = order.findIndex((s) => s.hunt === kind);
  if (i < 0) return null;
  const s = order[i];
  if (s.kind === 'person' && !r.told) return null;
  if ((r.given[i] ?? 0) >= s.n || countItem(P.inv, s.item!) > 0) return null;
  addStoryItem(P.inv, s.item!, 1);
  return slotName(s);
}
