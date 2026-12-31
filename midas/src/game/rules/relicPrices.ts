// 유물이 도는 값 (2026-12-29 사용자 결정, docs/relic-economy-plan.md 2단계). 계산만 한다
import type { BodyGrade } from '../core/types';
import type { GameRelic } from './gameRelics';

/** 재료마다: 집이 받는 값, 대장장이 가공비, 잡화점에 재료로 놓인 하루 동안의 값 */
export const ARM = { sell: 10, craft: 5, raw: 15 } as const;
export const WHOLE = { sell: 40, craft: 30, raw: 60 } as const;
/** 뒤틀린 자의 굳은 몸을 잡화점이나 상인에게 넘기고 받는 값 (2026-12-30 사용자 결정). 전설은 팔지 않는다 */
export const BODY_SELL: Readonly<Partial<Record<BodyGrade, number>>> = { 일반: 40, 희귀: 75, 영웅: 175 };
/** 다 만든 유물 값. 전설은 팔지 않으므로 없다 */
export const FINISHED: Readonly<Partial<Record<GameRelic['grade'], number>>> = { 일반: 45, 희귀: 150, 영웅: 350 };
/**
 * 잡화점에 놓인 뒤틀린 자의 굳은 몸 값 (2026-12-31). 팔·온몸처럼 산 값의 1.5배를 받되,
 * 가공비를 더해 완성 유물보다 비싸지지는 않는다: 일반 40, 희귀 112, 영웅 262. 넘긴 값보다 싸지 않아 되팔아 남길 수 없다
 */
export const bodyShelfPrice = (grade: BodyGrade): number | undefined => {
  const sell = BODY_SELL[grade], made = FINISHED[grade];
  return sell && made && Math.min(Math.floor(sell * ARM.raw / ARM.sell), made - (grade === '일반' ? ARM : WHOLE).craft);
};
/** 만든 집에서 영주가 사들이는 값: 완성 값의 절반 */
export const buyback = (grade: string) => Math.floor((FINISHED[grade] ?? 0) / 2);
/** 가공하면 이 확률로 한 등급 위가 나온다: 팔은 희귀, 온몸은 전설 */
export const RARE_ARM = 1 / 10;
export const LEGEND_WHOLE = 1 / 50;
/** 집이 가공비를 구하는 시간, 재료·전설을 진열하는 시간 (분) */
export const RELIC_WAIT = 1440;
/** 상단이 들여오는 바깥 유물 값 */
export const CARAVAN_PRICE = { 일반: 90, 희귀: 300, 은폐: 210 } as const;
/** 새 판의 영주 금고와 잡화점 진열 */
export const LORD_START_MONEY = 10_000;
export const FIRST_SHELF: readonly [grade: string, count: number][] = [['일반', 8], ['희귀', 2], ['영웅', 1]];
