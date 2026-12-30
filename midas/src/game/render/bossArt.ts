// 새로 그린 필드 보스의 자리표 (순수 자료). 그림은 우리 것(art/bosses/)이라 Mana Seed 묶음과 따로 읽는다. 그리기는 sprites.ts drawUnit.
import { ETERNAL_POSTS } from '../map/eternalPosts';
import { POSTS } from '../map/southwestPosts';
import type { Foe } from '../core/types';

/** 시트는 숨쉬는 장면을 가로로 늘어놓은 한 줄이다. 한 점이 땅 그림의 한 점(한 칸 16점)과 같고, 원본은 왼쪽을 본다 */
export interface BossLook {
  size: number; frames: number; ms: number;
  cx: number; foot: number; // 한 장면 안에서 발 사이 가운데 x와 발끝 y. 서 있는 칸의 바닥에 온다
  top: number; face: readonly [number, number, number]; // 머리 꼭대기 y, 얼굴 네모 (x, y, 한 변)
  shade: readonly [number, number]; // 발밑 그늘의 너비와 높이
}
export const BOSS_LOOKS = {
  // 네 시트 모두 scripts/build-boss-dot.mjs가 만든다. 크기는 넷이 같다 (2026-12-30 사용자 결정)
  obsidianKnight: { size: 128, frames: 4, ms: 250, cx: 80, foot: 121, top: 3, face: [49, 8, 32], shade: [64, 12] },
  boneHunter: { size: 128, frames: 4, ms: 250, cx: 54, foot: 127, top: 2, face: [40, 20, 30], shade: [100, 20] },
  ochreMason: { size: 128, frames: 4, ms: 300, cx: 64, foot: 124, top: 2, face: [20, 32, 28], shade: [106, 16] },
  glassFingers: { size: 128, frames: 4, ms: 250, cx: 62, foot: 124, top: 6, face: [48, 7, 30], shade: [104, 16] },
} as const satisfies Record<string, BossLook>;
export type BossName = keyof typeof BOSS_LOOKS;

/** 구역마다 새 그림으로 서는 보스 */
const AT_POST: Partial<Record<string, BossName>> = { crater: 'obsidianKnight', rocks: 'boneHunter', ochre: 'ochreMason', eternalUpper: 'glassFingers' };
export const bossOf = (f: Partial<Pick<Foe, 'post' | 'slot'>>): BossName | null =>
  (f.post && [...POSTS, ...ETERNAL_POSTS].find((p) => p.id === f.post)?.foes[f.slot ?? 0]?.boss && AT_POST[f.post]) || null;

export const bossFrame = ({ frames, ms }: BossLook, now: number, still: boolean) => (still ? 0 : Math.floor(now / ms) % frames);
/** 서 있는 칸에서 몸이 뻗는 칸 수 (왼쪽·오른쪽은 뒤집힐 수 있어 큰 쪽, 위). 발이 화면 밖이어도 몸이 보이면 그린다 */
export const bossReach = ({ size, cx, foot, top }: BossLook) => ({ side: Math.ceil(Math.max(cx, size - cx) / 16), up: Math.ceil((foot - top) / 16) });
