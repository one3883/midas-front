// 위태로운 집 (docs/emergent-story.md "위태로운 집").
// 새 상태를 두지 않는다. 이미 있는 집 형편(굶은 날·보온석 없는 밤)만 읽어서
// 몸이 낫지 않음·몸이 축남·청하러 다님·머리 위 표시·대화가 같은 잣대를 쓰게 한다.

import type { Building } from '../core/types';

/** 굶은 날이 이만큼 쌓이면 위태롭다 (연대기에 굶주림이 오르는 날과 같다: village/economy.ts settle) */
export const HARD_HUNGER = 2;
/** 보온석 없는 밤이 이만큼 쌓이면 위태롭다. 하룻밤은 흔한 일이라 티를 내지 않는다 */
export const HARD_COLD = 2;
/** 어른이 몸을 팔거나 도둑질에 나서는 굶은 날. 그 전 이틀은 청하러 다니고, 이웃과 주인공이 손쓸 틈이다 */
export const DESPERATE_HUNGER = 4;
/** 온몸을 바꾸는 굶은 날 (2026-12-29 사용자 결정). 돈이 없거나 마음이 무너졌으면 굶지 않아도 바꾼다 (village/familyDevotion.ts) */
export const DIRE_HUNGER = 3;
/** 몸이 축나기 시작하는 굶은 날 */
export const WASTING_HUNGER = 6;
/** 몸이 축나기 시작하는 보온석 없는 밤 */
export const WASTING_COLD = 3;

type Means = Pick<Building, 'hunger' | 'noStone' | 'coldNights'>;

/** 이 집이 지금 위태로운가: 이틀 넘게 굶었거나 이틀 밤 넘게 보온석이 없다 */
export const hardUp = (h: Means | null | undefined): boolean => !!h && (h.hunger >= HARD_HUNGER || (!!h.noStone && (h.coldNights ?? 0) >= HARD_COLD));
