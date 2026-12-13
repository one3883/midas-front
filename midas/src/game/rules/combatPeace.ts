import type { Traits } from '../core/types';

export const DEFAULT_COMBAT_TRAITS: Readonly<Traits> = {
  연방신뢰: 15, 인정: 30, 자기보호: 65, 야망: 65, 의리: 40, 사교성: 35,
};

export type ScareMethod = 'torch' | 'bracelet';

export function surrenderChance(tr: Readonly<Traits>, ratio: number): number {
  if (ratio <= 0.5 && tr.자기보호 >= 50) return 1;
  return Math.max(0.1, Math.min(0.88, (1 - ratio) * 0.72 + (tr.자기보호 - 35) * 0.008 + tr.인정 * 0.003));
}

export function bribeSilverCost(tr: Readonly<Traits>, ratio: number): number {
  return Math.max(8, Math.round((tr.야망 * 0.32 + 12) * Math.max(0.5, ratio)));
}

/** bond는 주민에게만 있다. 도적은 인정과 의리를 본다. */
export function bondAppealChance(tr: Readonly<Traits>, bond?: number): number {
  if (bond !== undefined) {
    if (bond >= 20) return 1;
    return Math.max(0.12, Math.min(0.92, bond * 0.025 + tr.인정 * 0.006 + tr.의리 * 0.004));
  }
  return Math.max(0.1, Math.min(0.75, tr.인정 * 0.007 + tr.의리 * 0.003));
}

export function bribeFoodChance(tr: Readonly<Traits>, ratio: number): number {
  return tr.야망 <= 80 || tr.인정 >= 30 || ratio <= 0.75 ? 1 : 0.7;
}

/** attempts는 지금 위협을 포함한 횟수다. */
export function scareChance(method: ScareMethod, large: boolean, attempts: number, ratio: number): number {
  const base = large ? (method === 'bracelet' ? 0.65 : 0.5) : method === 'bracelet' ? 0.92 : 0.85;
  return Math.min(0.96, base + (attempts - 1) * 0.25 + (1 - ratio) * 0.35);
}
