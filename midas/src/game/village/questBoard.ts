// 중앙 여관 의뢰 게시판의 규칙 (화면 ui/questPanel.ts, 계획 docs/quest-board-party.md).
//
//   - 의뢰는 지어내지 않는다. 남서 구역의 적(map/southwestPosts.ts)과 숲의 왕 가운데 오늘 정말 나와 있는 것만 붙는다.
//   - 고르는 것은 날짜로 정한다(hash01). 마을의 난수(chance·rpick)를 건드리지 않고, 그날 안에는 바뀌지 않는다.
//   - 품삯은 영주 금고에서 나온다. 맡을 때 떼어 두므로 돌아와서 못 받는 일이 없고, 놓거나 기한이 지나면 금고로 돌아간다.
//   - 한 번에 한 장만 맡는다. 주인공이 이긴 것만 친다. 토벌대 네 사람이 들고 나간 종이는 돌아설 때까지 맡지 못한다.
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Pos } from '../core/types';
import { lordH } from '../map/map';
import { POSTS, type Post } from '../map/southwestPosts';
import { P } from '../player/player';
import { log } from '../ui/log';
import { FOREST_KING_ANCHOR, FOREST_KING_NAME, forestKingOf, makeForestKing } from '../units/forestKing';
import { postManned } from './southwestPosts';

/** 저장에 남는 것. 지금 맡은 의뢰 한 장 (until = 이 날까지, won = 이겼고 품삯을 아직 안 받았다) */
export interface QuestBoard { taken?: { id: string; pay: number; until: number; won?: true } }
export interface Quest {
  id: string; name: string; where: string;
  /** 난이도 1~5 */
  skulls: number;
  pay: number;
  /** 기한: 오늘부터 며칠째까지 (1 = 오늘 안) */
  days: number;
  at: Pos;
  /** 대열 전투 그림을 고를 원작 자료 이름과 우리 그림 */
  art: { row?: string; art?: string; tint?: number };
  /** 쓰러뜨릴 것 한 줄과 가장 센 것의 설명 */
  foes: string; desc: string;
}

const KING = 'forestKing', ORDINARY = 3, BOSSES = 2, DAYS = 3;
/** 이만큼은 금고에 남긴다 (숙소 이주민의 품삯과 원정 호위 품삯도 같은 금고에서 나온다) */
export const LORD_RESERVE = 30;
/** 자리마다 [어디, 난이도, 품삯] */
export const TERMS: Readonly<Record<string, readonly [where: string, skulls: number, pay: number]>> = {
  pitTop: ['산 동쪽 위', 1, 12], yard: ['유적 남동쪽', 1, 12],
  pitMiddle: ['산 동쪽 가운데', 2, 20], shortcut: ['서쪽 출구 지름길', 2, 20],
  pitBottom: ['산 동쪽 아래', 3, 35], altar: ['유적 한가운데', 3, 35],
  rocks: ['돌문 너머', 4, 70], ochre: ['돌문 너머', 4, 70], [KING]: ['큰길 위 바위산', 4, 60],
  crater: ['돌문 너머', 5, 120],
};

function ofPost(p: Post): Quest {
  const [where, skulls, pay] = TERMS[p.id];
  const count = new Map<string, number>();
  for (const f of p.foes) count.set(f.name, (count.get(f.name) ?? 0) + 1);
  const top = p.foes.find((f) => f.boss) ?? p.foes[0];
  return {
    id: p.id, name: p.name, where, skulls, pay, days: p.chance === undefined ? DAYS : 1, at: [top.at[0], top.at[1]],
    art: { row: top.row, art: top.art, tint: top.tint }, foes: [...count].map(([n, k]) => (k > 1 ? `${n} ${k}` : n)).join(', '), desc: top.desc,
  };
}
// 숲의 왕의 설명은 볼 때 읽는다. 파일을 불러오는 차례에 따라 makeForestKing이 쓰는 표가 아직 없을 수 있다
const ALL: readonly Quest[] = [
  ...POSTS.map(ofPost),
  { id: KING, name: FOREST_KING_NAME, where: TERMS[KING][0], skulls: TERMS[KING][1], pay: TERMS[KING][2], days: DAYS, at: FOREST_KING_ANCHOR, art: { art: 'forest-king' }, foes: FOREST_KING_NAME, get desc() { return makeForestKing().desc; } },
];
export const questOf = (id: string) => ALL.find((q) => q.id === id);

/** 오늘 주인공(숲의 왕은 누구든)이 이미 치웠나 */
export const playerCleared = (id: string, day = dayOf()) => (id === KING ? !forestKingOf() && G.forestKingDeadDay === day : G.swPosts?.won[id] === day);
/** 토벌대가 오늘 들고 나간 의뢰인가 (village/questTrip.ts) */
const partyHas = (id: string, day = dayOf()) => G.partyTrip?.day === day && G.partyTrip.id === id && !G.partyTrip.rim;
/** 토벌대가 들고 나가 아직 결과가 없다. 돌아서면 이겼을 때는 끝난 일이고, 졌으면 다시 맡을 수 있다 */
export const partyOut = (id: string) => partyHas(id) && !G.partyTrip!.result;
/** 오늘 이미 치워졌나 */
export const clearedToday = (id: string, day = dayOf()) => playerCleared(id, day) || (partyHas(id, day) && G.partyTrip!.result === 'won');
/** 지금 그 자리에 나와 있나 */
const standing = (id: string, day: number) => (id === KING ? !!forestKingOf() : postManned(POSTS.find((p) => p.id === id)!, day));

/** 오늘 붙은 종이. 오늘 치운 것은 도장이 찍힌 채 남고, 맡은 종이는 날이 바뀌어도 맨 앞에 남는다 */
export function todaysPapers(day = dayOf()): Quest[] {
  const there = ALL.map((q, i) => ({ q, k: hash01(day, i, 7193) })).filter(({ q }) => standing(q.id, day) || clearedToday(q.id, day)).sort((a, b) => a.k - b.k).map(({ q }) => q);
  const papers = [...there.filter((q) => q.skulls < 4).slice(0, ORDINARY), ...there.filter((q) => q.skulls >= 4).slice(0, BOSSES)];
  const mine = G.questBoard?.taken && questOf(G.questBoard.taken.id);
  return mine ? [mine, ...papers.filter((q) => q !== mine)] : papers;
}

/** 맡을 수 없는 까닭. 맡을 수 있으면 null */
export function whyNot(q: Quest): 'taken' | 'cleared' | 'out' | 'poor' | null {
  if (G.questBoard?.taken) return 'taken';
  if (!standing(q.id, dayOf())) return 'cleared';
  if (partyOut(q.id)) return 'out';
  return lordH.money < q.pay + LORD_RESERVE ? 'poor' : null;
}

export function takeQuest(id: string): boolean {
  const q = questOf(id);
  if (!q || !todaysPapers().includes(q) || whyNot(q)) return false;
  lordH.money -= q.pay;
  G.questBoard = { taken: { id, pay: q.pay, until: dayOf() + q.days - 1 } };
  return true;
}

/** 이긴 의뢰의 품삯을 받는다. 받은 닢을 돌려준다 */
export function collectPay(): number {
  const t = G.questBoard?.taken;
  if (!t?.won) return 0;
  G.money += t.pay;
  lordH.dailySpent = (lordH.dailySpent ?? 0) + t.pay;
  G.questBoard = null;
  return t.pay;
}

/** 맡은 의뢰를 놓는다. 떼어 둔 품삯은 금고로 돌아간다. 이긴 뒤에는 놓지 못한다 */
export function dropQuest(): boolean {
  const t = G.questBoard?.taken;
  if (!t || t.won) return false;
  lordH.money += t.pay;
  G.questBoard = null;
  return true;
}

/** 주인공이 그 자리의 싸움에서 이겼다 (combat/duel.ts, combat/combat.ts) */
export function questWon(id: string | undefined) {
  const t = G.questBoard?.taken;
  if (!t || t.won || t.id !== id) return;
  t.won = true;
  log(`[임시] 맡은 의뢰를 끝냈다. 중앙 여관 게시판에서 품삯 ${t.pay}닢을 받는다.`);
}
export const forestKingWon = () => questWon(KING);

/** 자정 (world.ts): 기한이 지난 의뢰는 없던 일이 된다. 이긴 의뢰의 품삯은 언제든 받는다 */
export function questMidnight() {
  const t = G.questBoard?.taken;
  if (!t || t.won || dayOf() <= t.until || !dropQuest()) return;
  log(`[임시] ${questOf(t.id)?.name ?? '맡은'} 의뢰의 기한이 지났다.`);
}

/** [목표]의 서브 목표 (ui/objective.ts) */
export function questObjective(): { title: string; next: string; detail?: string } | null {
  const t = G.questBoard?.taken, q = t && questOf(t.id);
  if (!q || P.gone) return null;
  const left = t.until - dayOf();
  return t.won
    ? { title: `의뢰: ${q.name}`, next: `[임시] 중앙 여관 게시판에서 품삯 ${t.pay}닢을 받는다` }
    : { title: `의뢰: ${q.name}`, next: `[임시] 가을빛 구릉 ${q.where}에서 ${q.foes} 쓰러뜨리기 (${left <= 0 ? '오늘까지' : `${left}일 남음`})`, detail: q.desc };
}
