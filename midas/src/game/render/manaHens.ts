// 학교 닭장의 닭과 병아리 그림 (Animated Livestock 4.0). 묶은 시트 hens.png 한 장을 읽는다.
// 묶는 스크립트(scripts/pack-mana.mjs)와 함께 쓰는 순수 자료다. 아무것도 import하지 않는다.

const PACK = 'Animated Livestock 4.0/';
/** 하얀 암탉, 금빛 암탉, 붉은 수탉 */
const COATS = ['BAA_v01', 'AAA_v02', 'BAB_v03'] as const;
/** 닭 한 칸은 원본 64점 칸의 가운데 32점만 쓴다. 가로 여섯 장면, 세로 걷기 넷(아래·위·오른쪽·왼쪽)과 쪼기 넷 */
const HEN = 32, HEN_COLS = 6, HEN_ROWS = 8;
export const HEN_SHEET = { w: COATS.length * HEN_COLS * HEN, h: HEN_ROWS * HEN + 16 } as const;
/** 원본에서 시트로 옮기는 조각: 파일, 원본의 [x, y, 너비, 높이], 시트의 자리 */
export const HEN_CUTS: readonly (readonly [string, readonly [number, number, number, number], readonly [number, number]])[] = [
  ...COATS.flatMap((v, k) => Array.from({ length: HEN_COLS * HEN_ROWS }, (_, n) => {
    const col = n % HEN_COLS, row = Math.floor(n / HEN_COLS);
    return [`${PACK}chicken/livestock_chicken_${v}`, [col * 64 + 16, row * 64 + 16, HEN, HEN], [(k * HEN_COLS + col) * HEN, row * HEN]] as const;
  })),
  [`${PACK}chick/livestock_chick_v01`, [0, 0, 128, 16], [0, HEN_ROWS * HEN]],
];
export type HenKind = 'white' | 'gold' | 'rooster' | 'chick';
const COAT: Record<HenKind, number> = { white: 0, gold: 1, rooster: 2, chick: -1 };
export type HenDoing = 'walk' | 'peck' | 'stand';
interface Brush { image(src: HTMLImageElement, x: number, y: number, w: number, h: number, sx: number, sy: number, sw: number, sh: number): unknown }
/** (X, Y) = 발밑의 화면 자리. dir = 0 아래·1 위·2 오른쪽·3 왼쪽, t = 그 동작을 시작한 뒤 지난 시간(ms) */
export function drawHen(stage: Brush, sheet: HTMLImageElement, kind: HenKind, doing: HenDoing, dir: number, t: number, X: number, Y: number, S: number) {
  const p = S / 16;
  if (kind === 'chick') { // 병아리는 앞뒤 그림뿐이다. 걸을 때는 폴짝이고, 멈추면 삐악거리거나 앉는다
    const col = doing === 'walk' ? (dir === 1 ? 2 : 0) + (Math.floor(t / 130) % 2) : doing === 'peck' ? 4 + (Math.floor(t / 240) % 2) : 6;
    stage.image(sheet, Math.round(X - 8 * p), Math.round(Y - 13 * p), S, S, col * 16, HEN_ROWS * HEN, 16, 16);
    return;
  }
  const col = doing === 'walk' ? 2 + (Math.floor(t / 110) % 4) : doing === 'peck' ? [0, 1, 2, 1, 2][Math.floor(t / 150) % 5] : Math.floor(t / 900) % 2;
  stage.image(sheet, Math.round(X - 16 * p), Math.round(Y - 29 * p), HEN * p, HEN * p, (COAT[kind] * HEN_COLS + col) * HEN, (dir + (doing === 'peck' ? 4 : 0)) * HEN, HEN, HEN);
}
