// 새로 그린 필드 보스의 자리표 (순수 자료). 그림은 우리 것(art/bosses/)이라 Mana Seed 묶음과 따로 읽는다. 그리기는 sprites.ts drawUnit.
import type { Foe } from '../core/types';

/** 시트는 숨쉬는 장면을 가로로 늘어놓은 한 줄이다. 한 점이 땅 그림의 한 점(한 칸 16점)과 같고, 원본은 왼쪽을 본다 */
export interface BossLook {
  size: number; frames: number; ms: number;
  cx: number; foot: number; // 한 장면 안에서 발 사이 가운데 x와 발끝 y. 서 있는 칸의 바닥에 온다
  top: number; face: readonly [number, number, number]; // 머리 꼭대기 y, 얼굴 네모 (x, y, 한 변)
  shade: readonly [number, number]; // 발밑 그늘의 너비와 높이
}
export const BOSS_LOOKS = {
  // 흑요석 기사와 유리 손가락은 scripts/build-boss-dot.mjs가 만든다. 크기는 넷이 같다 (2026-12-30 사용자 결정)
  obsidianKnight: { size: 128, frames: 4, ms: 250, cx: 80, foot: 121, top: 3, face: [49, 8, 32], shade: [64, 12] },
  // 아래 둘은 전투 그림에서 뽑는다 (scripts/build-boss-field.mjs)
  eyeProphet: { size: 128, frames: 4, ms: 300, cx: 61, foot: 124, top: 5, face: [48, 5, 24], shade: [64, 12] },
  verdictHand: { size: 128, frames: 4, ms: 300, cx: 58, foot: 124, top: 5, face: [38, 22, 26], shade: [72, 14] },
  // 보스 곁에 서는 적. 빈 갑옷은 발끝이 땅(foot)보다 위에 떠 있다
  armorLow: { size: 128, frames: 4, ms: 400, cx: 63, foot: 124, top: 62, face: [49, 70, 16], shade: [44, 8] },
  armorMid: { size: 128, frames: 4, ms: 420, cx: 60, foot: 124, top: 50, face: [51, 50, 14], shade: [30, 8] },
  armorTall: { size: 128, frames: 4, ms: 380, cx: 62, foot: 124, top: 40, face: [54, 42, 16], shade: [30, 8] },
  bannerSquire: { size: 128, frames: 4, ms: 250, cx: 68, foot: 124, top: 40, face: [44, 66, 22], shade: [56, 10] },
  obsidianHound: { size: 128, frames: 4, ms: 220, cx: 64, foot: 124, top: 62, face: [18, 76, 24], shade: [72, 10] },
  glassFingers: { size: 128, frames: 4, ms: 250, cx: 62, foot: 124, top: 6, face: [48, 7, 30], shade: [104, 16] },
} as const satisfies Record<string, BossLook>;
export type BossName = keyof typeof BOSS_LOOKS;

/** 구역마다 새 그림으로 서는 적 (대열 차례) */
const AT_POST: Partial<Record<string, readonly (BossName | null)[]>> = {
  crater: ['obsidianHound', 'obsidianHound', 'obsidianKnight'], rocks: ['armorLow', 'armorMid', 'armorTall', 'eyeProphet'],
  ochre: ['verdictHand', 'bannerSquire'], eternalUpper: [null, null, 'glassFingers'],
};
export const bossOf = (f: Partial<Pick<Foe, 'post' | 'slot'>>): BossName | null =>
  (f.post && AT_POST[f.post]?.[f.slot ?? 0]) || null;

export const bossFrame = ({ frames, ms }: BossLook, now: number, still: boolean) => (still ? 0 : Math.floor(now / ms) % frames);
/** 서 있는 칸에서 몸이 뻗는 칸 수 (왼쪽·오른쪽은 뒤집힐 수 있어 큰 쪽, 위). 발이 화면 밖이어도 몸이 보이면 그린다 */
export const bossReach = ({ size, cx, foot, top }: BossLook) => ({ side: Math.ceil(Math.max(cx, size - cx) / 16), up: Math.ceil((foot - top) / 16) });
