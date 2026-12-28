// 기록이 다시 원인이 되기 (다음 단계 5): 드워프의 오래 묵은 원한.
// 기억(Npc.thoughts)은 길어야 열나흘이면 사라지지만, 연대기와 영구 기록(village/chronicleStore.ts)에는 남는다.
// 누군가에게 새로 서운한 일을 겪으면(새 원한 기억), 그 사람이 예전에 저지른 일이 기록에 남아 있는지 다시 읽고,
// 있으면 묵은 앙금(oldGrudge)이 함께 되살아난다. 작은 일도 옛일과 겹치면 무거워진다.
// 사건 종류를 다음 행동에 잇지 않는다: 새 원한 기억이 생기는 모든 길(몸싸움·식구 싸움·다침·털림·거절·사과 물리침·탓)이 출처이고,
// 되살아난 앙금은 원한 합(앙갚음·비켜 감·장사 거절·말 걸기 첫마디·기분 카드)이 읽는다(AGENTS.md 체크리스트 11).
// 난수를 쓰지 않는다.

import type { ChronicleEntry, Npc, Thought, ThoughtKind } from '../core/types';
import { B } from '../map/map';
import { addThought, THOUGHT_VALUES } from '../units/thoughts';
import { allChronicle } from './chronicleStore';

/** 기억이 이미 사라졌을 만큼 오래된 일만 다시 읽는다 (가장 긴 기억이 14일) */
export const OLD_DAYS = 14;
/** 되살아난 앙금의 세기는 처음 원한(oldGrudge)의 절반: 혼자로는 앙갚음 문턱(-22)에 못 미치고, 새 일에 얹힌다 */
export const REOPEN_SCALE = 0.5;
/** 새로 생기면 옛일을 다시 떠올리게 하는 원한 기억 */
const SLIGHTS = new Set<ThoughtKind>(['brawl', 'kinBrawl', 'injury', 'robbed', 'refused', 'apologyRejected', 'blame']);

/** 측정용 (scripts/village-sim.ts) */
export const oldWoundObserver: { record?: (victimId: number, doerId: number, recordId: number) => void } = {};

const pairOf = (e: ChronicleEntry, a: number, b: number) =>
  (e.roles?.actor === a && e.roles?.target === b) || (e.roles?.actor === b && e.roles?.target === a);

/** 이 기록에서 doerId가 victim에게 잘못을 했는가 (몸싸움·원수 집안은 서로에게, 앙갚음·시비·도둑질은 한쪽이) */
function wronged(e: ChronicleEntry, victim: Npc, doerId: number): boolean {
  switch (e.tpl) {
    case 'brawl':
    case 'feud':
      return pairOf(e, victim.id, doerId);
    case 'revenge':
    case 'breakup':
      return e.roles?.actor === doerId && e.roles?.target === victim.id;
    case 'theftAt':
      return e.roles?.actor === doerId && !!victim.home && e.houses[1] === B.indexOf(victim.home);
    default:
      return false;
  }
}

/** 두 사람이 풀었다고 남은 기록 (화해·받아들인 사과) */
const settled = (e: ChronicleEntry, a: number, b: number) =>
  (e.tpl === 'reconcile' || e.tpl === 'fightApology') && pairOf(e, a, b);

/**
 * doerId가 victim에게 저지른 일 가운데 기억에서는 사라졌지만 기록에 남은 가장 최근 일.
 * 그 뒤에 둘이 풀었다는 기록이 있으면 없는 것으로 본다.
 */
export function oldWrongBy(victim: Npc, doerId: number, day: number): ChronicleEntry | undefined {
  const all = allChronicle();
  for (let i = all.length - 1; i >= 0; i--) {
    const e = all[i];
    if (settled(e, victim.id, doerId)) return undefined;
    if (day - e.day >= OLD_DAYS && wronged(e, victim, doerId)) return e;
  }
  return undefined;
}

/**
 * 새 원한 기억을 남긴 직후 부른다. 상대가 예전에 저지른 일이 기록에 있으면 묵은 앙금을 되살린다.
 * 같은 옛일은 그 앙금이 기억에 남아 있는 동안 다시 얹히지 않는다(addThought가 causeId로 거른다).
 * 비밀을 가진 사람(AGENTS.md 체크리스트 4)은 부르는 쪽이 거른다: 이 파일이 village/secrets.ts를 import하면
 * playerGrudge.ts를 거쳐 모듈 순환이 생긴다.
 */
export function reopenOldWound(victim: Npc, thought: Pick<Thought, 'targetId' | 'kind' | 'day'>) {
  if (!SLIGHTS.has(thought.kind)) return;
  const old = oldWrongBy(victim, thought.targetId, thought.day);
  if (!old) return;
  const before = victim.thoughts ?? [];
  const [strength, days] = THOUGHT_VALUES.oldGrudge;
  const next = addThought(before, { targetId: thought.targetId, kind: 'oldGrudge', strength: strength * REOPEN_SCALE, day: thought.day, expires: thought.day + days, causeId: old.id });
  victim.thoughts = next;
  if (next.some((t) => !before.includes(t))) oldWoundObserver.record?.(victim.id, thought.targetId, old.id);
}
