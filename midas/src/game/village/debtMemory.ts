import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc, VillageRumor } from '../core/types';
import { addThought, THOUGHT_VALUES } from '../units/thoughts';
import { privateParticipant } from './secrets';

type DebtSource = 'brawl' | 'slander' | 'theft' | 'refusal' | 'apology' | 'mediation' |
  'neighborAid' | 'playerAid' | 'clinicAid' | 'repayment' | 'lostMate' | 'savedInFight' | 'lesson' | 'carried';
export const debtMemoryObserver: { record?: (source: DebtSource) => void } = {};

export function rememberDebt(n: Npc, targetId: number, kind: 'remorse' | 'helped', day: number, causeId: number | undefined,
  strength: number, source: DebtSource) {
  const thought = { targetId, kind, strength, day, causeId, expires: day + THOUGHT_VALUES[kind][1] };
  const before = n.thoughts ?? [];
  const after = addThought(before, thought);
  n.thoughts = after;
  if (debtMemoryObserver.record && after.some((entry) => !before.includes(entry))) debtMemoryObserver.record(source);
}

export function remorseStrength(actor: Npc, target: Npc, day: number, extra = 0): number {
  if (actor === target || privateParticipant(actor.id) || privateParticipant(target.id)) return 0;
  const empathy = actor.tr.인정;
  const caution = actor.tr.자기보호;
  if (empathy < 55 || caution >= 80) return 0;
  const chanceToRegret = 0.65 + (empathy - 55) / 150 + (80 - caution) / 320;
  if (hash01(actor.id, target.id, G.mins + day + 739) >= chanceToRegret) return 0;
  return THOUGHT_VALUES.remorse[0] + Math.floor((empathy - 55) / 3) + Math.floor((80 - caution) / 8) + extra;
}

export function rememberAcceptedGesture(n: Npc, target: Npc, day: number, causeId: number, source: 'apology' | 'mediation') {
  if (n === target || privateParticipant(n.id) || privateParticipant(target.id)) return;
  rememberDebt(n, target.id, 'helped', day, causeId, 12, source);
}

/** 같은 상대에게 이 날 이후로 생긴 뉘우침이 이미 있으면 다시 쌓지 않는다 (원인 기록이 없는 기억의 중복 막기) */
export function hasRemorseSince(n: Npc, targetId: number, since: number): boolean {
  return !!n.thoughts?.some((t) => t.kind === 'remorse' && t.targetId === targetId && t.day >= since);
}

/**
 * 주민의 대면과 주인공의 역추적이 같은 소문을 짚을 수 있다.
 * 기억의 출처를 남기려고 연대기 줄을 새로 만들지 않는다(emergent-story.md). 소문이 원래 사건에 이어져 있으면 그 줄을 원인으로 쓴다.
 */
export function rememberTracedSlander(r: VillageRumor, source: Npc) {
  if (r.distortedBy !== source.id || r.secretId !== undefined || r.topic === 'secretLeak' || r.topic === 'twistedKin') return;
  const victim = G.npcs.find((n) => n.id === r.actorId);
  if (!victim) return;
  if (privateParticipant(source.id) || privateParticipant(victim.id)) return;
  if (hasRemorseSince(source, victim.id, r.day)) return;
  const day = dayOf();
  const strength = remorseStrength(source, victim, day);
  if (!strength) return;
  rememberDebt(source, victim.id, 'remorse', day, r.chronicleId, strength, 'slander');
}
