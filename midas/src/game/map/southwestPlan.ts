// 남서 지역(남문 밖 네 계절 땅)의 자리. 칸 종류는 지도 파일이 정하고(scripts/place-southwest.mjs), 여기에는 눌러서 쓰는 것만 적는다.
// 쓰는 곳: 돌문·경고판·동굴은 village/southwest.ts, 나무다리는 player/deck.ts, 그림은 render/southwest.ts. 설명은 docs/southwest.md.

type Spot = readonly [x: number, y: number];

export const SW_TOP = 102;
/** 남서 지역의 칸인가 (성벽 마을 자리는 뺀다) */
export const inSouthwest = (x: number, y: number) => x >= 0 && x < 179 && y >= SW_TOP && y < 240 && !(x >= 68 && y < 188);

/** 보스 자리를 막는 돌문. gate = 네 칸짜리 문의 왼쪽 칸(가운데 두 칸으로 드나든다), sign = 경고판 왼쪽 칸(세 칸), into = 문 안쪽이 위(-1)인지 아래(1)인지 */
export interface StoneGate { id: string; name: string; gate: Spot; sign: Spot; into: -1 | 1; warn: string }
export const STONE_GATES: readonly StoneGate[] = [
  { id: 'rocks', name: '바위 무더기', gate: [66, 203], sign: [65, 207], into: -1, warn: '위험. 이 문 너머 바위 사이에 산길을 막은 것이 있다. 산에 오르려면 서쪽 숲길로 돌아가시오.' },
  { id: 'ochre', name: '황토 바위밭', gate: [67, 213], sign: [71, 209], into: 1, warn: '위험. 유적으로 가는 길은 이 문 하나뿐이다. 문 너머의 것은 지나는 사람을 그냥 보내지 않는다. 혼자 들어가지 마시오.' },
  { id: 'crater', name: '크레이터', gate: [25, 224], sign: [31, 217], into: 1, warn: '위험. 싸울 사람만 문 안으로 내려가시오. 구경하는 사람은 양옆 계단으로 올라가 턱 위에 머무르시오.' },
];

/** 산과 산을 잇는 나무다리: 왼쪽 끝 칸과 윗줄, 길이. 두 줄 너비다. 양 끝 칸은 산 위이고, 그 사이 밑으로 골짜기가 지난다 */
export interface Deck { x: number; y: number; w: number }
export const DECKS: readonly Deck[] = [{ x: 11, y: 118, w: 8 }, { x: 37, y: 124, w: 8 }, { x: 37, y: 160, w: 8 }];

/** 동굴 입구 (두 칸 너비 굴의 왼쪽 위 칸). 번호는 배열 차례 + 1 */
export const CAVES: readonly Spot[] = [[52, 134], [56, 134], [12, 138], [54, 140], [8, 146], [14, 146], [54, 146], [24, 148], [18, 154], [2, 160], [10, 174], [51, 176]];
/** 서로 이어진 동굴 번호 */
export const CAVE_PAIRS: readonly Spot[] = [[1, 12], [2, 11], [3, 8], [4, 7], [5, 10], [6, 9]];
