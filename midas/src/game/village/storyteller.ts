/**
 * 이야기꾼: 바깥 사건의 박자 (다음 단계 8, docs/emergent-story.md).
 *
 * 림월드 이야기꾼에서 크기가 아니라 빈도와 간격만 빌린다.
 *   - 물러섬(calm): 사망이 막 났거나 큰일이 이틀 새 몰렸으면 바깥 위협(밤 들개·공급 위기)이 오지 않는다.
 *     죽음은 드물고, 손쓸 틈이 있어야 한다(설계 원칙 2).
 *   - 잠잠함(quiet): 큰일 없이 오래 지났으면 공급 위기가 조금 더 잘 온다. 평범한 날이 길면 일과가 깨지는 날이 온다.
 *   - 그 밖(normal): 예전 확률 그대로.
 *
 * 새 상태를 두지 않는다. 연대기 창에서 그때그때 센다. 난수는 부르지 않는다(당기는 쪽은 hash01).
 * 이미 부르던 chance()는 그대로 부르고, 결과를 쓸지만 거른다. 프롤로그 대본 날(강제 사건)은 거르지 않는다.
 */
import { G } from '../core/state';
import { hash01 } from '../core/random';
import { settlerGap } from '../rules/lodging';
import { allChronicle } from './chronicleStore';

export type Pace = 'calm' | 'normal' | 'quiet';
export type PacedEvent = 'dogs' | 'crisis';

/** 박자를 정하는 큰일 */
const BIG_KINDS = new Set(['death', 'twist', 'rampage']);
/** 사망 뒤 이만큼(일) 물러선다 (그날 포함) */
export const CALM_AFTER_DEATH = 3;
/** 오늘·어제 큰일이 이만큼 몰리면 물러선다 */
export const CALM_BIG = 3;
/** 큰일 없이 이만큼(일) 지나면 잠잠하다 */
export const QUIET_DAYS = 6;
/** 잠잠할 때 공급 위기를 한 번 더 굴리는 몫 */
export const QUIET_CRISIS = 0.35;

export function paceOf(d: number): Pace {
  let bigRecent = 0;
  let sawBig = false;
  for (let i = G.chronicle.length - 1; i >= 0; i--) {
    const e = G.chronicle[i];
    if (d - e.day > QUIET_DAYS) break;
    if (!BIG_KINDS.has(e.kind)) continue;
    sawBig = true;
    if (e.kind === 'death' && d - e.day < CALM_AFTER_DEATH) return 'calm';
    if (d - e.day <= 1 && ++bigRecent >= CALM_BIG) return 'calm';
  }
  // 첫 주는 아직 박자를 잴 만큼 쌓이지 않았다
  return !sawBig && d > QUIET_DAYS ? 'quiet' : 'normal';
}

/** 시뮬 측정용: 이야기꾼이 거르거나 당긴 횟수 (scripts/village-sim.ts) */
export const paceObserver: { record?: (event: PacedEvent, how: 'held' | 'pushed') => void } = {};

/**
 * 이미 굴린 결과(rolled)를 박자에 맞춰 거른다. 물러섬이면 막고, 잠잠하면 위기만 hash01로 한 번 더 굴린다.
 */
export function paced(event: PacedEvent, rolled: boolean, d: number): boolean {
  const pace = paceOf(d);
  if (rolled && pace === 'calm') {
    paceObserver.record?.(event, 'held');
    return false;
  }
  if (!rolled && event === 'crisis' && pace === 'quiet' && hash01(d, 8803, 0) < QUIET_CRISIS) {
    paceObserver.record?.(event, 'pushed');
    return true;
  }
  return rolled;
}

/**
 * 마을이 심심한가 (2026-12-29 사용자 결정): 뒤틀림도 죽음도 없이 3~5일이 지났다.
 * 유물은 세지 않는다. 유물만 이어져도 심심한 것이다. 이야기꾼이 첫 수를 두기 전에는 늘 아니다.
 * 뒤틀린 식구가 아직 돌아다니거나 누가 온몸을 바꾸는 중이면 그 일이 끝난 뒤에 본다.
 */
export function dullTown(d: number): boolean {
  if (G.teller?.day === undefined) return false;
  const since = allChronicle().reduce((day, e) => (e.kind === 'twist' || e.kind === 'death' ? Math.max(day, e.day) : day), G.teller.day);
  return d - since >= settlerGap(since) && paceOf(d) !== 'calm' && !G.npcs.some((n) => n.transforming?.wholeBody) &&
    !G.foes.some((f) => f.kind === 'tw' && f.origin && !f.settled && !f.follow);
}
