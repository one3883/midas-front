// 이야기 묶음 (다음 단계 4): 원인(causeId)으로 이어진 연대기 줄들을 하나의 이야기로 묶는다.
// 드워프 전설 모드의 사건 모음처럼 "두 사람 사이의 원한", "○○ 집이 기운 일"에 시작·경과·결말이 있다.
// 따로 저장하지 않고 연대기에서 그때그때 계산한다(옛 저장 그대로). 난수를 쓰지 않고 상태를 바꾸지 않는다.
// 읽는 곳: 연대기 창(chronicle.ts chronicleLines, 사슬 대신 이야기 제목).

import { fill } from '../core/korean';
import { dayOf } from '../core/time';
import type { ChronicleEntry } from '../core/types';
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

/** 이야기 제목 틀 (docs/text-todo.md 채운 문장) */
export const STORY_TITLES: Record<StoryKind, string> = {
  grudge: '{a:과/와} {b} 사이의 원한',
  hardship: '{house} 집이 기운 일',
  mystery: '마법사가 죽은 밤',
  other: '{a}의 일',
};
export const STORY_ENDED = '(지난 일)';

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
