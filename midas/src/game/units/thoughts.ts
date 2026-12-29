import { lot01 } from '../core/lot';
import type { Feel, Npc, Thought, ThoughtKind } from '../core/types';

export const THOUGHT_LIMIT = 16;
export const PLAYER_ID = -1;
/** 상대 없는 기억의 targetId (굶주림·식구의 죽음 등). 어느 주민·주인공 id와도 겹치지 않는다 */
export const NO_TARGET = -2;

// ───────── 감정 (감정 넓히기 1차) ─────────
// 기억 종류는 "무슨 일", 감정은 "어떤 마음"이다. 기본은 종류마다 정해져 있고,
// 맞거나 털린 일은 성향에 따라 분노와 두려움으로 갈린다(자기보호가 의리보다 크면 두려움 쪽). 고르기는 hash01과 성향으로만 한다.

export const DEFAULT_FEEL: Record<ThoughtKind, Feel> = {
  brawl: 'anger', injury: 'anger', kinBrawl: 'anger', apology: 'relief', reconcile: 'relief', revengeDone: 'relief',
  fear: 'fear', oldGrudge: 'anger', remorse: 'sorry', apologyRejected: 'hurt', helped: 'thanks', robbed: 'anger', refused: 'hurt', blame: 'anger',
  hunger: 'sorrow', grief: 'sorrow', cold: 'sorrow', festive: 'joy', shaken: 'fear', failed: 'sorrow',
};
/** 성향에 따라 분노와 두려움으로 갈리는 종류 */
const SPLIT_KINDS = new Set<ThoughtKind>(['brawl', 'injury', 'kinBrawl', 'robbed']);
/** 자기보호 - 의리 (+ 사람·날마다 ±20 흔들림)가 이 값 이상이면 두려움 */
export const FEAR_SPLIT = 20;

export const feelOf = (thought: Pick<Thought, 'kind' | 'feel'>): Feel => thought.feel ?? DEFAULT_FEEL[thought.kind];

/** 이 사람이 이 일을 겪었을 때의 감정 */
export function feelFor(owner: Pick<Npc, 'id' | 'tr'>, thought: Pick<Thought, 'kind' | 'targetId' | 'day'>): Feel {
  if (!SPLIT_KINDS.has(thought.kind)) return DEFAULT_FEEL[thought.kind];
  const lean = owner.tr.자기보호 - owner.tr.의리 + (lot01(owner.id, thought.targetId, thought.day + 1531) - 0.5) * 40;
  return lean >= FEAR_SPLIT ? 'fear' : 'anger';
}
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

/**
 * 호출자가 돌려받은 목록을 주민에게 넣는다. 기존 배열이나 기록은 바꾸지 않는다.
 * owner를 주면 그 사람의 성향으로 감정을 정한다(기본 감정과 다를 때만 feel에 남긴다).
 */
export function addThought(thoughts: readonly Thought[], thought: Thought, owner?: Pick<Npc, 'id' | 'tr'>): Thought[] {
  if (owner && !thought.feel) {
    const feel = feelFor(owner, thought);
    if (feel !== DEFAULT_FEEL[thought.kind]) thought = { ...thought, feel };
  }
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
    // 두려움으로 남은 일(겁, 또는 겁 많은 사람이 맞거나 털린 일)은 원한 합이 아니라 겁에 든다
    if (thought.kind === 'fear' || feelOf(thought) === 'fear') {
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
  blame: [-34, 10], // 누구 탓에 사람을 잃거나 손해를 봤다. 묵은 원한과 같은 값 (village/traces.ts)
  // 상대 없는 기억: 원한 합(thoughtsAbout)에는 들지 않는다. 기분 카드·말 걸기가 읽는다
  hunger: [-20, 5],
  grief: [-60, 20],
  cold: [-12, 4],
  festive: [24, 6],
  // 곁에서 난동·뒤틀림·시체를 보고 섬뜩해짐 (다음 단계 7 상태 전염)
  shaken: [-16, 3],
  failed: [-20, 5], // 공들인 물건을 끝내 못 빚었다. 굶주림과 같은 값 (village/artisanMood.ts)
};

// ───────── 괴로움 두 층 (감정 넓히기 2차) ─────────
// 짧은 층: 지금 품은 기억들의 괴로운 감정(분노·두려움·슬픔·서운함) 합. 좋은 감정(기쁨·홀가분함·고마움)은 절반만큼 덜어 준다.
//          기억이 옅어지면 저절로 줄므로 따로 저장하지 않는다.
// 긴 층:   트라우마(Npc.trauma). 21시에 짧은 층이 높으면 조금 쌓이고, 큰 일 없이 지낸 날은 조금 삭는다(village/tradeEconomy.ts stepCopingRelief).
// 무너짐(난동·뒤틀림)은 두 층이 모두 높을 때만 온다(units/coping.ts breakdownOf).

const PAINFUL = new Set<Feel>(['anger', 'fear', 'sorrow', 'hurt']);
const SOOTHING = new Set<Feel>(['joy', 'relief', 'thanks']);

/** 짧은 층 괴로움 0~100 */
export function distressOf(thoughts: readonly Thought[] | undefined, day: number): number {
  let v = 0;
  for (const thought of thoughts ?? []) {
    const s = Math.abs(thoughtStrength(thought, day));
    const feel = feelOf(thought);
    if (PAINFUL.has(feel)) v += s;
    else if (SOOTHING.has(feel)) v -= s / 2;
  }
  return Math.max(0, Math.min(100, Math.round(v)));
}

/** 괴로운 감정 가운데 지금 가장 큰 것 (없으면 undefined). 무너지는 모습과 틀어박힘이 읽는다 (다음 단계 7) */
export function dominantPain(thoughts: readonly Thought[] | undefined, day: number): Feel | undefined {
  const sums = new Map<Feel, number>();
  for (const thought of thoughts ?? []) {
    const feel = feelOf(thought);
    if (PAINFUL.has(feel)) sums.set(feel, (sums.get(feel) ?? 0) + Math.abs(thoughtStrength(thought, day)));
  }
  let best: Feel | undefined;
  let bestSum = 0;
  for (const [feel, sum] of sums) if (sum > bestSum) { best = feel; bestSum = sum; }
  return best;
}

/** 상대 없는 기억을 남긴다 (굶주림·식구의 죽음·냉골·잔치). 같은 일이 겹치면 addThought가 ½·¼로 줄인다 */
export function rememberAlone(n: Npc, kind: 'hunger' | 'grief' | 'cold' | 'festive' | 'shaken' | 'failed', day: number, causeId?: number) {
  const [strength, days] = THOUGHT_VALUES[kind];
  n.thoughts = addThought(n.thoughts ?? [], { targetId: NO_TARGET, kind, strength, day, expires: day + days, causeId });
}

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
