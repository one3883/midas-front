// 말 그림 (Mana Seed Hardy Horse·Friendly Foal). 묶은 시트 horses.png 한 장을 읽는다.
// 말은 두 겹이다: 몸통(bottom)을 그리고, 탄 사람을 그리고, 그 앞에 오는 머리(top)를 덮는다.
// 칸 번호·시간·사람 자리는 팩 안내 그림(hardy horse animation guide)의 값 그대로다. 묶는 스크립트와 함께 쓰는 순수 자료를 위에 둔다.

/** 한 칸 크기 (점)와 시트 너비 (칸) */
export const HORSE_CELL = 64, HORSE_COLS = 16;
/** 시트에 담는 털빛. 여관에서 파는 말(village/horses.ts STABLE)과 같아야 한다 */
export const HORSE_COATS = [1, 4, 10, 7] as const;
/** 원본 시트의 어느 줄을 담나: 서기, 걷기, 달리기, 풀 뜯기(앞 네 칸만 쓴다) */
const EAT = 76;
export const HORSE_ROWS: readonly (readonly number[])[] = [
  Array.from({ length: 16 }, (_, k) => k),
  Array.from({ length: 16 }, (_, k) => 16 + k),
  Array.from({ length: 16 }, (_, k) => 48 + k),
  Array.from({ length: 4 }, (_, k) => EAT + k),
];
/** 넷째 줄의 남는 칸에 담는 것: 그림자 넷과 망아지 셋(서기, 풀 뜯기 둘) */
export const SHADE_COL = 8, FOAL_COL = 12, FOAL_CELLS = [1, 4, 5] as const;
export const HORSE_SHEET = { w: HORSE_COLS * HORSE_CELL, h: HORSE_COATS.length * 2 * HORSE_ROWS.length * HORSE_CELL } as const;

/** 방향(0 아래·1 위·2 왼쪽·3 오른쪽) → 줄 안의 첫 칸 */
const FIRST = [0, 8, 12, 4] as const;
const GALLOP_MS = [200, 200, 150, 150] as const;
/** 탄 사람의 자리 [오른쪽 점, 위쪽 점]. 왼쪽은 오른쪽을 뒤집는다 */
const SEAT = {
  stand: [[0, -1], [0, 0], [-1, 0], [1, 0]],
  gallop: [[[0, 1], [0, 2], [0, 0], [0, -1]], [[0, 1], [0, 3], [0, 3], [0, 1]], [[-2, 1], [-1, 1], [-1, 0], [-2, 1]], [[2, 1], [1, 1], [1, 0], [2, 1]]],
} as const;

export interface HorseShot { row: number; col: number; shade: number; seat: readonly [number, number]; leap: boolean }
/** 탄 말의 지금 장면 */
export function rideShot(dir: number, moving: boolean, now: number): HorseShot {
  const side = dir >= 2 ? 2 : 0;
  if (!moving) return { row: 0, col: FIRST[dir], shade: side, seat: SEAT.stand[dir], leap: false };
  let t = now % 700, k = 0;
  while (t >= GALLOP_MS[k]) t -= GALLOP_MS[k++];
  return { row: 2, col: FIRST[dir] + k, shade: side + (k < 2 ? 1 : 0), seat: SEAT.gallop[dir][k], leap: k < 2 };
}
/** 세워 둔 말: 서서 꼬리를 흔들다가 가끔 풀을 뜯는다. 말마다 때가 다르다 */
export function idleShot(dir: 2 | 3, now: number, seed: number): HorseShot {
  const t = (now + seed * 1931) % 9000, base = { shade: 2, seat: [0, 0] as const, leap: false };
  if (t > 5200) return { ...base, row: 3, col: (dir === 3 ? 0 : 2) + (Math.floor(t / 600) % 2) };
  return { ...base, row: 0, col: FIRST[dir] + (t < 600 ? Math.floor(t / 150) : 0) };
}

interface Brush { image(src: HTMLImageElement, x: number, y: number, w: number, h: number, sx: number, sy: number, sw: number, sh: number): { setAlpha(a: number): unknown; setFlipX?(v: boolean): unknown } }
/** 칸 (X, Y)에 선 말의 한 겹. 말굽(칸의 51째 줄)이 칸 바닥에 선다 */
export function drawHorse(stage: Brush, sheet: HTMLImageElement, part: 'shade' | 'bottom' | 'top', coat: number, shot: HorseShot, X: number, Y: number, S: number) {
  const p = S / 16, C = HORSE_CELL, k = Math.max(0, HORSE_COATS.indexOf(coat as never));
  const row = part === 'shade' ? 3 : (k * 2 + (part === 'top' ? 1 : 0)) * HORSE_ROWS.length + shot.row, col = part === 'shade' ? SHADE_COL + shot.shade : shot.col;
  const im = stage.image(sheet, X + S / 2 - 32 * p, Y + S - 52 * p, C * p, C * p, col * C, row * C, C, C);
  if (part === 'shade') im.setAlpha(0.35);
}
export function drawFoal(stage: Brush, sheet: HTMLImageElement, X: number, Y: number, S: number, now: number) {
  const p = S / 16, C = HORSE_CELL, t = now % 7000, f = t < 3200 ? 0 : 1 + (Math.floor(t / 600) % 2);
  stage.image(sheet, X + S / 2 - 32 * p, Y + S - 47 * p, C * p, C * p, (FOAL_COL + f) * C, 3 * C, C, C);
}
