// 저택 앞마당의 번개 마법사 (2026-12-27). 유물이 아니라 제 전기 재질을 쓴다. 솜씨가 익어 쓰는 순간에만 잠깐 번쩍인다(세계관 58번).
// 아침부터 밤까지 마법진 가에 서서 한가운데로 번개를 부른다(units/schedule.ts 'bolt'). 누가 안에 들어서면 멈춘다.
// 마을 사람에게는 늘 보는 일이라 놀라지도 소문내지도 않는다. 번개는 눈에 보일 뿐 아무도 다치지 않는다. 때는 시각으로만 정한다(난수 없음).

import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Npc, Pos } from '../core/types';
import { MAGIC_CIRCLE } from '../map/townProps';
import { P } from '../player/player';

export const isLightningMage = (n: Npc) => n.job === '마법사' && n.mat.startsWith('전기');
/** 서는 자리: 마법진 남쪽 가 */
export const CIRCLE_SPOTS: Pos[] = [[187, 122]];
/** 이만큼(칸) 안에 누가 있으면 번개를 부르지 않는다 */
const KEEP_OUT = 5;
const EVERY_MS = 6000, FLASH_MS = 520;
/** 번개를 부르기 전 손을 드는 시간 */
const RAISE_MS = 900;

/** 지금 마법진 가에서 번개를 부르고 있는 마법사 */
export const circleMage = (): Npc | undefined => G.npcs.find((n) => n.key === 'bolt' && isLightningMage(n) && n.path.length === 0 && CIRCLE_SPOTS.some(([x, y]) => x === n.x && y === n.y));
/** 누가 마법진 안에 들어와 있나 */
export const circleBusy = () => [P, ...G.npcs, ...G.foes].some((u) => (u.x + 0.5 - MAGIC_CIRCLE.x) ** 2 + (u.y + 0.5 - MAGIC_CIRCLE.y) ** 2 < KEEP_OUT ** 2);

/** 지금 보일 번개. raise = 손을 들고 있다 */
export function summonedBolt(now: number): { raise: boolean; strike: { bolt: number; alpha: number } | null } | null {
  if (!circleMage() || circleBusy()) return null;
  const slot = Math.floor(now / EVERY_MS), t = now - slot * EVERY_MS;
  const first = hash01(slot, 3, 922) < 0.5 ? 0 : 1;
  return { raise: t >= EVERY_MS - RAISE_MS || t < FLASH_MS, strike: t < FLASH_MS ? { bolt: t < 130 ? first : 1 - first, alpha: t < 260 ? 1 : 1 - (t - 260) / 260 } : null };
}
