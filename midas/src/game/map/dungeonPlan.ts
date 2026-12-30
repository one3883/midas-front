// 마을 회관 비밀 벽 안쪽의 던전 (2026-12-27, 옛 영주 저택 지하를 새 그림으로 다시 짰다). 순수 자료만 둔다.
// 회관 집무실의 레버를 당기면 벽이 열리고, 그 안이 이 방의 나가는 칸이다. 규칙(벽·적·궤짝)은 village/hallDungeon.ts에 있다.
//
//   [보물 방] [큰 방   ] [유물 방 ↑ 회관으로]      아래에서 위로 깊어진다. 경비방에서 왼쪽(감방)과 오른쪽(창고)으로 갈리고,
//   [사육장 ] [실험실  ] [서고   ]               어느 쪽으로 가도 실험실을 지나 큰 방에 닿는다.
//   [감방   ] [경비방  ] [창고   ]
//             [계단참  ]
import { at, free, idleTable, onTop, row, type Box, type Item, type NewRoom, type Spot } from './roomKit.ts';

export const DUNGEON_NAME = '영주 저택 지하';
/** 방 이름과 바닥 네모 (방 기준) */
export const DUNGEON_PARTS: readonly (readonly [name: string, box: Box])[] = [
  ['계단참', [20, 50, 14, 8]], ['감방', [2, 36, 14, 10]], ['경비방', [20, 36, 14, 10]], ['창고', [38, 36, 14, 10]],
  ['사육장', [2, 22, 14, 10]], ['실험실', [20, 22, 14, 10]], ['서고', [38, 22, 14, 10]], ['큰 방', [14, 6, 26, 12]], ['보물 방', [2, 6, 8, 12]], ['유물 방', [44, 6, 8, 12]],
];
const bars = (y: number, x0: number, x1: number, ...gaps: number[]): Item[] => Array.from({ length: x1 - x0 + 1 }, (_, k) => x0 + k).filter((x) => !gaps.includes(x)).map((x) => at('bars', x, y));
const straw = (x: number, y: number): Item => ({ ...at('bedStraw', x, y), flat: true });
/** 뒤져 볼 궤짝. loot = village/hallDungeon.ts LOOT의 번호. 비우면 뚜껑이 열린 그림이 된다 */
const loot = (k: number, x: number, y: number): Item => ({ n: 'crateLid', x, y, loot: k });
/** 유물 방에서 회관으로 곧장 올라가는 돌계단 (두 칸) */
export const DUNGEON_WAY_UP: readonly Spot[] = [[47, 6], [48, 6]];

export const DUNGEON_ROOM: NewRoom = {
  at: [91, 368], w: 54, h: 60, exit: [27, 58], pack: 'dungeon', stone: true,
  floor: [...DUNGEON_PARTS.map(([, box]) => box), [26, 46, 2, 4], [16, 40, 4, 2], [34, 40, 4, 2], [8, 32, 2, 4], [44, 32, 2, 4], [16, 26, 4, 2], [34, 26, 4, 2], [26, 18, 2, 4], [10, 11, 4, 2], [40, 11, 4, 2]],
  doors: [[16, 40, 4, 2], [34, 40, 4, 2], [16, 26, 4, 2], [34, 26, 4, 2], [10, 11, 4, 2], [40, 11, 4, 2]],
  gates: [[26, 46, 2, 4], [8, 32, 2, 4], [44, 32, 2, 4], [26, 18, 2, 4]],
  items: [
    // 계단참
    at('brazier', 24, 50), at('brazier', 29, 50), ...row(57, ['crateBrace', 20], ['crateOpen', 21], ['cask', 33]),
    // 감방: 쇠창살 두 칸이 문 자리로 비어 있다
    ...bars(39, 2, 15, 5, 12), straw(3, 37), straw(13, 37), at('pail', 7, 36), at('stoolPlain', 10, 36), ...row(45, ['stoolPlain', 2], ['crateBrace', 15]),
    // 경비방
    ...row(36, ['polearms', 20], ['swordStand', 22], ['mail', 23], ['strongbox', 29], ['dishOak', 32]), ...idleTable(22, 40, 'Oak', 'mug', 'candle', 'plate'), at('cask', 20, 45), at('candleStand', 33, 45),
    // 창고
    ...row(36, ['cask', 38], ['cask', 39], ['caskOre', 41], ['crateBrace', 46], ['crateNew', 47], ['lumber', 51]), ...row(41, ['crateBrace', 44], ['crateOpen', 45], ['crateBrace', 46]), loot(0, 51, 44), loot(1, 40, 45), at('sackTied', 38, 45), at('sackGrain', 39, 45),
    // 사육장: 붙잡아 둔 뒤틀린 자들의 우리
    ...bars(25, 2, 15, 4, 10), straw(5, 23), straw(12, 23), at('feedTrough', 6, 22), at('pail', 14, 22), at('waterTrough', 11, 31), at('brazier', 2, 31),
    // 실험실
    ...row(22, ['alchTable', 20], ['still', 22], ['curio', 30], ['slimCups', 32]), { ...at('sickHead', 29, 27), flat: true }, { ...at('sickFoot', 29, 29), flat: true, z: 28.7 }, at('drawers2', 22, 28), ...onTop(22, 28, 'flask', 'potionAmber'), at('candleStand', 20, 31), at('jar', 33, 31),
    // 서고
    ...row(22, ['oldBooks', 38], ['bookOak', 40], ['bookRed', 42], ['oldBooks', 46], ['bookOak', 48], ['bookPile', 51]), at('desk3', 47, 27), free('chairFrontOak', 48, 26), ...onTop(47, 27, 'scroll', 'candle', 'book'), at('bookPile', 38, 31), at('candleStand', 51, 31),
    // 큰 방
    at('brazierTall', 17, 6), at('brazierTall', 36, 6), ...[10, 16].flatMap((y) => [at('column', 19, y), at('column', 34, y)]), at('crystal', 21, 6), at('geode', 32, 6), at('crystal', 14, 17), at('geode', 39, 17),
    // 보물 방
    ...row(6, ['strongbox', 2], ['strongbox', 7]), loot(2, 5, 8), loot(3, 3, 13), loot(4, 9, 17), ...row(17, ['cask', 2], ['caskOre', 3]),
    // 유물 방
    at('candleStand', 44, 6), at('candleStand', 51, 6), loot(5, 48, 12), ...row(17, ['bookPile', 44], ['jar', 51]),
  ],
  glass: [], wall: [['stoneUp', 47, 5], ['bannerCross', 22, 5], ['bannerCross', 31, 5]],
  rugs: [['rugWorn', 24, 8, 6, 6], ['rugWorn', 46, 10, 5, 5]],
};
/** 던전에 도사린 뒤틀린 자: [칸, 재질 번호 (units/foes.ts TW_MATS), 덩치 큰 놈인가]. 영주가 모아 둔 것들이다 */
export const DUNGEON_FOES: readonly (readonly [at: Spot, mat: number, big?: true])[] = [
  [[6, 43], 4], [[12, 38], 2], [[47, 43], 1], [[5, 24], 0], [[11, 28], 3], [[25, 27], 4], [[26, 9], 0, true], [[21, 13], 2], [[33, 13], 1],
];
