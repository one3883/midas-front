import type { Npc, Thought, ThoughtKind } from '../core/types';

export const THOUGHT_LIMIT = 16;
export const PLAYER_ID = -1;
export const gratitudeObserver: { record?: (kind: 'combat' | 'siding' | 'rumor' | 'mediation' | 'aid') => void } = {};
export const isDebtThought = (thought: Thought) => thought.kind === 'remorse' || thought.kind === 'helped';
const STACK_SCALE = [1, 0.5, 0.25];

export const thoughtStrength = (thought: Thought, day: number) =>
  thought.strength * Math.max(0, Math.min(1, (thought.expires - day) / (thought.expires - thought.day)));

export function expireThoughts(thoughts: readonly Thought[], day: number): Thought[] {
  return thoughts.filter((thought) => thought.expires > day);
}

export function strongestThought(thoughts: readonly Thought[], day: number): Thought | undefined {
  let strongest: Thought | undefined;
  let magnitude = 0;
  for (const thought of thoughts) {
    const next = Math.abs(thoughtStrength(thought, day));
    if (next <= magnitude) continue;
    strongest = thought;
    magnitude = next;
  }
  return strongest;
}

/** 약해진 기억부터 떨어진다. 같은 세기라면 오래된 기억을 먼저 지운다. */
function weakestIndex(thoughts: readonly Thought[], candidateIndices: number[], day: number): number {
  return candidateIndices.reduce((weakest, index) => {
    const a = thoughts[index];
    const b = thoughts[weakest];
    const delta = Math.abs(thoughtStrength(a, day)) - Math.abs(thoughtStrength(b, day));
    return delta < 0 || (delta === 0 && a.day < b.day) ? index : weakest;
  });
}

/** 호출자가 돌려받은 목록을 주민에게 넣는다. 기존 배열이나 기록은 바꾸지 않는다. */
export function addThought(thoughts: readonly Thought[], thought: Thought): Thought[] {
  const { day } = thought;
  if (!thought.strength || thought.expires <= day) return [...thoughts];
  if (thought.causeId !== undefined && thoughts.some((old) =>
    old.targetId === thought.targetId && old.kind === thought.kind && old.causeId === thought.causeId)) return [...thoughts];
  const next = [...thoughts];
  const same = next.flatMap((old, index) =>
    old.targetId === thought.targetId && old.kind === thought.kind ? [index] : []);
  const active = same.filter((index) => next[index].expires > day).length;
  next.push({ ...thought, strength: thought.strength * STACK_SCALE[Math.min(active, STACK_SCALE.length - 1)] });
  if (same.length >= STACK_SCALE.length) next.splice(weakestIndex(next, [...same, next.length - 1], day), 1);
  if (next.length > THOUGHT_LIMIT) next.splice(weakestIndex(next, next.map((_, index) => index), day), 1);
  return next;
}

/** 뉘우침과 받은 도움을 함께 읽는 행동은 owe를 쓴다. */
export function thoughtsAbout(thoughts: readonly Thought[], targetId: number, day: number) {
  let sum = 0;
  let fear = 0;
  let repair = 0;
  let strongest: Thought | undefined;
  let grudge: Thought | undefined;
  let strongestRepair: Thought | undefined;
  let remorse = 0;
  let strongestRemorse: Thought | undefined;
  let helped = 0;
  let strongestHelp: Thought | undefined;
  for (const thought of thoughts) {
    if (thought.targetId !== targetId) continue;
    const strength = thoughtStrength(thought, day);
    if (thought.kind === 'remorse') {
      remorse += strength;
      if (strength > (strongestRemorse ? thoughtStrength(strongestRemorse, day) : 0)) strongestRemorse = thought;
      continue;
    }
    if (thought.kind === 'fear') {
      fear -= strength;
      continue;
    }
    if (thought.kind === 'helped') {
      helped += strength;
      if (strength > (strongestHelp ? thoughtStrength(strongestHelp, day) : 0)) strongestHelp = thought;
      continue;
    }
    sum += strength;
    if (Math.abs(strength) > (strongest ? Math.abs(thoughtStrength(strongest, day)) : 0)) strongest = thought;
    if (strength < (grudge ? thoughtStrength(grudge, day) : 0)) grudge = thought;
    if (thought.kind === 'apology' || thought.kind === 'reconcile') {
      repair += strength;
      if (strength > (strongestRepair ? thoughtStrength(strongestRepair, day) : 0)) strongestRepair = thought;
    }
  }
  const strongestDebt = strongestRemorse && (!strongestHelp ||
    thoughtStrength(strongestRemorse, day) >= thoughtStrength(strongestHelp, day)) ? strongestRemorse : strongestHelp;
  return { sum, fear, strongest, grudge, repair, strongestRepair, remorse, strongestRemorse, helped, strongestHelp,
    owe: remorse + helped, strongestDebt };
}

export const THOUGHT_VALUES: Record<ThoughtKind, readonly [strength: number, days: number]> = {
  brawl: [-36, 8],
  injury: [-42, 4],
  kinBrawl: [-28, 8],
  apology: [38, 10],
  reconcile: [54, 12],
  revengeDone: [30, 14],
  fear: [-36, 8],
  oldGrudge: [-34, 10],
  remorse: [40, 8],
  apologyRejected: [-12, 4],
  helped: [44, 14],
  robbed: [-34, 10],
  refused: [-14, 6],
};

/** 새 저장의 빈 목록과 목록 자체가 없었던 v15를 구분해 한 번만 옮긴다. */
export function legacyThoughts(n: Npc, day: number): Thought[] {
  if (n.thoughts !== undefined) return n.thoughts;
  let thoughts: Thought[] = [];
  const [strength, days] = THOUGHT_VALUES.oldGrudge;
  const targets = new Set(n.life?.ties.filter((tie) => tie.kind === '원수').map((tie) => tie.targetId));
  for (const targetId of targets) {
    if ((n.life?.rels?.[targetId]?.score ?? 0) <= -30) {
      thoughts = addThought(thoughts, { targetId, kind: 'oldGrudge', strength, day, expires: day + days });
    }
  }
  return thoughts;
}
