// 이야기 묶음 (다음 단계 4): 원인(causeId)으로 이어진 연대기 줄들을 하나의 이야기로 묶는다.
// 드워프 전설 모드의 사건 모음처럼 "두 사람 사이의 원한", "○○ 집이 기운 일"에 시작·경과·결말이 있다.
// 따로 저장하지 않고 연대기에서 그때그때 계산한다(옛 저장 그대로). 난수를 쓰지 않고 상태를 바꾸지 않는다.
// 읽는 곳: 연대기 창(chronicle.ts chronicleLines, 사슬 대신 이야기 제목), 주민의 옛이야기(rumor.ts gossipOf).

import { fill } from '../core/korean';
import { dayOf } from '../core/time';
import type { ChronicleEntry, Npc } from '../core/types';
import { B } from '../map/map';
import { entryText } from './chronicleText';
import { allChronicle } from './chronicleStore';

export type StoryKind = 'grudge' | 'hardship' | 'mystery' | 'other';

export interface Story {
  /** 이야기의 첫 줄 id */
  id: number;
  kind: StoryKind;
  /** 시간 순(id 순) */
  entries: ChronicleEntry[];
  /** 끝난 이야기인가: 원한은 화해·받아들인 사과·죽음, 어려움은 도움·보답으로 끝나고, 이레 넘게 잠잠해도 끝난 것으로 본다 */
  ended: boolean;
}

/** 이야기 제목 틀 ([임시], docs/text-todo.md) */
export const STORY_TITLES: Record<StoryKind, string> = {
  grudge: '[임시] {a:과/와} {b} 사이의 원한',
  hardship: '[임시] {house} 집이 기운 일',
  mystery: '[임시] 현자 살해 사건',
  other: '[임시] {a}의 일',
};
export const STORY_ENDED = '[임시] (지난 일)';
/** 주민이 세 고리 이상 이어진 이야기를 처음부터 들려줄 때 */
export const STORY_TELL = '[임시] {title} 알지? 시작은 이랬어. {first} 그러다 {when}, {latest}';

const GRUDGE = new Set(['brawl', 'feud', 'revenge', 'rampage', 'revengeStopped', 'breakup']);
const HARDSHIP = new Set(['hunger', 'noStone', 'stoneHand', 'armSold', 'theft', 'theftLoss', 'theftCaught', 'report']);
const QUIET_DAYS = 7;

/** 연대기 id → 줄 (연대기 창이 자주 부르므로 한 번에 만든다). 영구 기록도 함께 본다 */
const indexOf = () => new Map(allChronicle().map((c) => [c.id, c] as const));

/** 이 줄이 속한 이야기의 첫 줄 (원인을 끝까지 거슬러 오른다. 밀려난 원인 앞에서 멈춘다) */
function rootOf(e: ChronicleEntry, index: ReadonlyMap<number, ChronicleEntry>): ChronicleEntry {
  let cur = e;
  const seen = new Set<number>([e.id]);
  for (let cause = cur.causeId === undefined ? undefined : index.get(cur.causeId); cause && !seen.has(cause.id);
    cause = cur.causeId === undefined ? undefined : index.get(cur.causeId)) {
    seen.add(cause.id);
    cur = cause;
  }
  return cur;
}

function kindOf(entries: readonly ChronicleEntry[]): StoryKind {
  if (entries.some((e) => e.kind === 'mystery')) return 'mystery';
  if (entries.some((e) => GRUDGE.has(e.kind))) return 'grudge';
  if (entries.some((e) => HARDSHIP.has(e.kind))) return 'hardship';
  return 'other';
}

function endedOf(kind: StoryKind, entries: readonly ChronicleEntry[], day: number): boolean {
  const last = entries.at(-1)!;
  if (day - last.day > QUIET_DAYS) return true;
  if (kind === 'grudge') return last.tpl === 'reconcile' || last.tpl === 'fightApology' || entries.some((e) => e.kind === 'death');
  if (kind === 'hardship') return last.kind === 'aid' || last.kind === 'repay';
  return false;
}

/** 연대기의 이야기들 (두 줄 이상 이어진 것만), 최근에 움직인 이야기부터 */
export function villageStories(day = dayOf()): Story[] {
  const groups = new Map<number, ChronicleEntry[]>();
  const index = indexOf();
  for (const e of allChronicle()) {
    const root = rootOf(e, index);
    const list = groups.get(root.id);
    if (list) list.push(e);
    else groups.set(root.id, [e]);
  }
  const stories: Story[] = [];
  for (const [id, entries] of groups) {
    if (entries.length < 2) continue;
    const kind = kindOf(entries);
    stories.push({ id, kind, entries, ended: endedOf(kind, entries, day) });
  }
  return stories.sort((x, y) => y.entries.at(-1)!.id - x.entries.at(-1)!.id);
}

/** 이 줄이 속한 이야기 (두 줄 이상일 때만) */
export function storyOf(e: ChronicleEntry, day = dayOf()): Story | undefined {
  const index = indexOf();
  const rootId = rootOf(e, index).id;
  const entries = allChronicle().filter((c) => rootOf(c, index).id === rootId);
  if (entries.length < 2) return undefined;
  const kind = kindOf(entries);
  return { id: rootId, kind, entries, ended: endedOf(kind, entries, day) };
}

/** 역할 이름 (지금 이름은 entryText가 쓰는 것과 같게, 기록할 때 이름으로) */
const roleName = (e: ChronicleEntry, role: 'actor' | 'target') => e.vars?.[role];

/**
 * 이야기 제목. shown은 제목을 지을 때 볼 수 있는 줄(플레이어 화면이면 주인공이 아는 줄만)이다.
 * 이름을 지을 거리가 없으면 undefined (부르는 쪽이 "사슬 N"으로 둔다).
 */
export function storyTitle(story: Story, shown: readonly ChronicleEntry[] = story.entries, markEnded = true): string | undefined {
  let title: string | undefined;
  if (story.kind === 'mystery') title = STORY_TITLES.mystery;
  else if (story.kind === 'grudge') {
    const pair = shown.find((e) => roleName(e, 'actor') && roleName(e, 'target'));
    if (pair) title = fill(STORY_TITLES.grudge, { a: roleName(pair, 'actor'), b: roleName(pair, 'target') });
  } else if (story.kind === 'hardship') {
    const house = shown.find((e) => e.vars?.house)?.vars?.house;
    if (house) title = fill(STORY_TITLES.hardship, { house });
  } else {
    const a = shown.map((e) => roleName(e, 'actor')).find(Boolean);
    if (a) title = fill(STORY_TITLES.other, { a });
  }
  return title && markEnded && story.ended ? `${title} ${STORY_ENDED}` : title;
}

/**
 * 주민이 이야기를 처음부터 들려주는 말. 세 줄 이상 이어진 이야기에서, 고른 줄이 첫 줄이 아닐 때만.
 * 들려준 첫 줄도 주인공이 들은 일이 된다 (rumor.ts notePlayerHeard가 alsoHeard로 표시).
 */
export function storyTell(e: ChronicleEntry, when: string, day = dayOf(), teller?: Pick<Npc, 'id' | 'home'>): { text: string; first: ChronicleEntry } | undefined {
  const story = storyOf(e, day);
  if (!story || story.entries.length < 3 || story.entries[0] === e) return undefined;
  // 제 이야기나 제 식구가 얽힌 이야기는 남의 소문처럼 꺼내지 않는다 (rumor.ts 연대기 길과 같은 규칙)
  const ownHouse = teller?.home ? B.indexOf(teller.home) : -2;
  if (teller && story.entries.some((c) => c.who.includes(teller.id) || c.houses.includes(ownHouse))) return undefined;
  const title = storyTitle(story, story.entries, false);
  if (!title) return undefined;
  const first = story.entries[0];
  // 제목의 [임시] 표시는 말 틀 쪽 하나만 남긴다
  return { text: fill(STORY_TELL, { title: title.replace(/^\[임시\] /, ''), first: entryText(first), when, latest: entryText(e) }), first };
}
