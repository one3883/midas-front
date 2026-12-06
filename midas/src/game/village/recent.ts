// 마을에 최근 일어난 일. 며칠 동안 사람들이 그 이야기를 한다.
// 일이 생기는 곳(전투·시신·교단·들개·공급 위기)이 noteRecent()로 G.recent에 적고,
// 대화(units/dialogue.ts)와 먼저 거는 말풍선(village/npcCare.ts)이 villageLine()으로 꺼낸다.
// 대사: data/dialogue/village.json (Gemini 작성, docs/gemini-dialogue-handoff.md 7장 I). 모두 40자 이내라 말풍선에도 쓴다.

import villageData from '../../../data/dialogue/village.json';
import { fill } from '../core/korean';
import { hash01, rpick } from '../core/random';
import { G } from '../core/state';
import { calOf, dayOf, JDAY } from '../core/time';
import type { Npc, RecentEvent, SupplyCrisisKind } from '../core/types';
import { P } from '../player/player';

/** 일이 난 뒤 며칠 동안 이야기하나 (그날 포함) */
export const RECENT_DAYS = 3;
/** 기록은 최근 것 몇 개까지 */
const RECENT_MAX = 10;

type Lines = string[];
interface VillageLines {
  crisis: Record<SupplyCrisisKind, { during: Lines; solved: Lines; solvedByPlayer?: Lines }>;
  twistedSeen: Lines;
  twistedKilled: Lines;
  twistedKilledByPlayer: Lines;
  dogsNight: Lines;
  goldCorpse: Lines;
  burial: Lines;
  cultNight: Lines;
  judgment: { before: Lines; day: Lines; after: Lines };
  newYear: Lines;
  pillarMurder: Lines;
  leaving: Lines;
}
const V = villageData as unknown as VillageLines;

/** 마을에 일이 났다. 같은 날 같은 일은 한 번만 적는다 (들개가 밤새 몇 무리 와도 한 번) */
export function noteRecent(e: Omit<RecentEvent, 'day'>) {
  const day = dayOf();
  if (G.recent.some((r) => r.day === day && r.kind === e.kind && r.who === e.who && r.crisis === e.crisis)) return;
  G.recent.push({ ...e, day });
  if (G.recent.length > RECENT_MAX) G.recent.shift();
}

/** 기록 하나 → 그 일을 이야기하는 대사 틀 */
function linesOf(e: RecentEvent): Lines | null {
  switch (e.kind) {
    case 'twistedKilled':
      return e.byPlayer ? V.twistedKilledByPlayer : V.twistedKilled;
    case 'crisisSolved': {
      const c = e.crisis && V.crisis[e.crisis];
      if (!c) return null;
      return e.byPlayer && c.solvedByPlayer ? c.solvedByPlayer : c.solved;
    }
    default:
      return V[e.kind];
  }
}

/** 이야기거리 하나: 대사 틀과 그 속 사람 */
interface Topic {
  lines: Lines;
  who?: string;
}

/**
 * 지금 마을 사람이 꺼낼 만한 이야기거리.
 * 진행 중인 공급 위기, 최근 며칠 사이의 일, 심판 앞뒤, 새해 첫 사흘.
 * 기둥 살해와 떠나는 집은 늘 마음에 있는 이야기라 사람마다 날마다 15%·10%쯤만 떠올린다 (기둥이 병으로 죽었다고 지워진 뒤엔 꺼내지 않는다).
 */
export function villageTopics(n: Npc): Topic[] {
  const d = dayOf();
  const out: Topic[] = [];
  if (G.crisis) out.push({ lines: V.crisis[G.crisis.kind].during });
  for (const e of G.recent) {
    if (d - e.day >= RECENT_DAYS) continue;
    const lines = linesOf(e);
    if (lines) out.push({ lines, who: e.who });
  }
  if (d >= JDAY - 3 && d < JDAY) out.push({ lines: V.judgment.before });
  else if (d === JDAY) out.push({ lines: V.judgment.day });
  else if (d > JDAY && d <= JDAY + 3) out.push({ lines: V.judgment.after });
  const cal = calOf(d);
  if (cal.month === 1 && cal.day <= 3) out.push({ lines: V.newYear });
  if (!G.clues.includes('erased') && hash01(d, n.id, 52) < 0.15) out.push({ lines: V.pillarMurder });
  if (hash01(d, n.id, 54) < 0.1) out.push({ lines: V.leaving });
  return out;
}

/** 마을 일 이야기 한 줄. 이야기거리가 없으면 null (대화와 말풍선이 함께 쓴다) */
export function villageLine(n: Npc): string | null {
  const topics = villageTopics(n);
  if (!topics.length) return null;
  const t = rpick(topics);
  return fill(rpick(t.lines), { player: P.name, who: t.who });
}
