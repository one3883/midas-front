/**
 * 겪은 일이 사람을 바꾸기 (다음 단계 6, docs/emergent-story.md).
 *
 * 드워프의 핵심 기억처럼, 아주 강한 기억을 며칠 품고 있으면 그 감정 쪽으로 성향 하나가 조금 옮겨 간다.
 * 겁을 먹은 일은 몸을 사리게, 분한 일은 모질게, 도움받은 일은 너그럽게 만든다.
 * 하루에 한 번(21시), 기억 하나는 한 번만 성향을 옮긴다. 난수를 쓰지 않는다.
 *
 * 새 상태는 `Npc.shifts`(기록), `Npc.trBase`(처음 값), `Thought.etched`(이미 옮김)다. 옮겨 간 성향 값 자체는
 * 성향을 읽는 모든 곳(앙갚음 문턱·여가·말투·도움·감정 갈림)이 그대로 읽는다.
 */
import type { Feel, Npc, Thought, TraitName, TraitShift } from '../core/types';
import { feelOf, thoughtStrength } from './thoughts';

/** 이 세기(처음 세기의 절댓값) 이상인 기억만 사람을 바꾼다 */
export const ETCH_MIN = 40;
/** 기억을 이만큼(일) 품고 있어야 한다. 그 사이 풀려 옅어지면 바뀌지 않는다 */
export const ETCH_HOLD = 2;
/** 품은 날 남은 세기가 이만큼은 있어야 한다 */
export const ETCH_LEFT = 20;
/** 한 번에 옮기는 양 */
export const ETCH_STEP = 2;
/** 한 성향이 처음 값에서 멀어질 수 있는 한도 */
export const ETCH_CAP = 12;
/** 한 사람이 성향을 옮긴 뒤 이만큼(일)은 다시 옮기지 않는다. 흔한 고마움으로 한 달 안에 한도까지 가던 것을 늦춘다 */
export const ETCH_GAP = 5;
/** 기록은 최근 것만 남긴다 */
const SHIFT_LIMIT = 12;

/** 감정이 옮기는 성향과 방향 */
export const FEEL_SHIFT: Record<Feel, [TraitName, 1 | -1]> = {
  fear: ['자기보호', 1],
  anger: ['인정', -1],
  sorrow: ['사교성', -1],
  hurt: ['의리', -1],
  thanks: ['인정', 1],
  sorry: ['인정', 1],
  relief: ['의리', 1],
  joy: ['사교성', 1],
};

/** 오늘 성향을 옮길 기억 (가장 센 것 하나) */
export function etchCandidate(thoughts: readonly Thought[] | undefined, day: number): Thought | undefined {
  let best: Thought | undefined;
  let bestLeft = 0;
  for (const thought of thoughts ?? []) {
    if (thought.etched || Math.abs(thought.strength) < ETCH_MIN || day < thought.day + ETCH_HOLD) continue;
    const left = Math.abs(thoughtStrength(thought, day));
    if (left < ETCH_LEFT || left <= bestLeft) continue;
    best = thought;
    bestLeft = left;
  }
  return best;
}

/** 이 성향이 처음 옮겨 가기 전 어떤 값이었나 */
export function originOf(n: Pick<Npc, 'tr' | 'trBase'>, trait: TraitName): number {
  return n.trBase?.[trait] ?? n.tr[trait];
}

/**
 * 21시: 강한 기억 하나가 성향 하나를 옮긴다. 옮겼으면 그 기록을 돌려준다.
 * 한도에 닿아 옮기지 못해도 그 기억은 다시 보지 않는다.
 */
export function stepTraitShift(n: Npc, day: number): TraitShift | undefined {
  const lastDay = n.shifts?.at(-1)?.day;
  if (lastDay !== undefined && day < lastDay + ETCH_GAP) return undefined;
  const thought = etchCandidate(n.thoughts, day);
  if (!thought) return undefined;
  n.thoughts = (n.thoughts ?? []).map((t) => (t === thought ? { ...t, etched: true } : t));
  const feel = feelOf(thought);
  const [trait, dir] = FEEL_SHIFT[feel];
  const origin = originOf(n, trait);
  const from = n.tr[trait];
  const lo = Math.max(0, origin - ETCH_CAP);
  const hi = Math.min(100, origin + ETCH_CAP);
  const to = Math.max(lo, Math.min(hi, from + dir * ETCH_STEP));
  if (to === from) return undefined;
  n.trBase = { ...n.trBase, [trait]: origin };
  n.tr = { ...n.tr, [trait]: to };
  const shift: TraitShift = { trait, from, to, day, feel, causeId: thought.causeId };
  n.shifts = [...(n.shifts ?? []), shift].slice(-SHIFT_LIMIT);
  return shift;
}

/** 시뮬 측정용: 성향이 옮겨 간 일을 센다 (scripts/village-sim.ts) */
export const traitShiftObserver: { record?: (n: Npc, shift: TraitShift) => void } = {};

/** 인물 내력에 보이는 "그 일 뒤로 달라진 것" (성향·방향마다 한 줄) */
export const SHIFT_WORDS: Record<`${TraitName}${'+' | '-'}`, string> = {
  '자기보호+': '[임시] 몸을 더 사리게 되었다',
  '자기보호-': '[임시] 제 몸을 덜 아끼게 되었다',
  '인정+': '[임시] 남의 어려움에 마음이 더 쓰이게 되었다',
  '인정-': '[임시] 남의 처지에 더 모질어졌다',
  '의리+': '[임시] 맺은 인연을 더 아끼게 되었다',
  '의리-': '[임시] 사람을 덜 믿게 되었다',
  '사교성+': '[임시] 사람들 사이에 더 끼게 되었다',
  '사교성-': '[임시] 사람을 덜 찾게 되었다',
  '야망+': '[임시] 더 높은 데를 보게 되었다',
  '야망-': '[임시] 바라는 것이 줄었다',
  '연방신뢰+': '[임시] 연방의 말을 더 믿게 되었다',
  '연방신뢰-': '[임시] 연방의 말을 덜 믿게 되었다',
};
export const shiftWord = (shift: TraitShift) => SHIFT_WORDS[`${shift.trait}${shift.to > shift.from ? '+' : '-'}`];
