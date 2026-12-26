// 호수의 생물 그림 (Time Fantasy Animals 1·2). 묶은 시트 lake.png 한 장을 읽는다.
// 묶는 스크립트(scripts/pack-mana.mjs)와 함께 쓰는 순수 자료와, 시각만으로 자리를 정하는 헤엄 길이다. 아무것도 import하지 않는다.
// 상어만 세계에 사는 적(units/lakeLife.ts)이고, 나머지는 보이기만 하는 그림이라 저장되지 않고 난수도 쓰지 않는다.

/** 한 마리: 시트 안의 왼쪽 위(점), 한 칸 크기, 물에 잠겨 안 보이는 아래쪽 줄 수(sink), 물 밑이면 그 진하기(under) */
interface Look { at: readonly [number, number]; w: number; h: number; sink?: number; under?: number }
const TF1 = 'tf_animals/sheets/', TF2 = 'TimeFantasyAnimals2/1x/';
/** 원본에서 시트로 옮기는 조각: 파일, 원본의 [x, y, 너비, 높이], 시트의 자리 */
export const LAKE_CUTS: readonly (readonly [string, readonly [number, number, number, number], readonly [number, number]])[] = [
  [`${TF2}fish_8sheet`, [0, 0, 192, 128], [0, 0]],
  [`${TF2}seaturtle`, [0, 0, 126, 144], [0, 128]],
  [`${TF2}shark_finshadow_blue_1`, [0, 0, 192, 192], [0, 272]],
  [`${TF1}birds1`, [0, 144, 378, 144], [192, 0]],
  [`${TF2}turtle`, [0, 0, 126, 144], [192, 144]],
  [`${TF2}frog`, [0, 0, 60, 80], [320, 144]],
];
export const LAKE_SHEET = { w: 570, h: 464 } as const;

const fish = (k: number): Look => ({ at: [(k % 4) * 48, k < 4 ? 0 : 64], w: 16, h: 16, under: 0.8 });
/** 모두 가로 세 장면, 세로 아래·왼쪽·오른쪽·위 */
export const LAKE_LOOKS = {
  // 빨강·초록 물고기는 튀어서 갈색·은빛·노랑만 쓴다
  fishBrown: fish(2), fishSilver: fish(6), fishGold: { ...fish(5), under: 0.65 },
  seaTurtle: { at: [0, 128], w: 42, h: 36, under: 0.8 }, shark: { at: [0, 272], w: 64, h: 48 },
  duck: { at: [192, 0], w: 42, h: 36, sink: 5 }, mallard: { at: [318, 0], w: 42, h: 36, sink: 5 }, swan: { at: [444, 0], w: 42, h: 36 },
  turtle: { at: [192, 144], w: 42, h: 36 }, frog: { at: [320, 144], w: 20, h: 20 },
} as const satisfies Record<string, Look>;
export type LakeKind = keyof typeof LAKE_LOOKS;

/** 물 위아래를 도는 것: (cx, cy)를 가운데로 하는 타원 길을 한 바퀴 lap밀리초에 돈다. phase는 0~1, turn은 도는 쪽 */
export interface Swimmer { kind: LakeKind; cx: number; cy: number; rx: number; ry: number; lap: number; phase: number; turn: 1 | -1 }
/** 물가에 앉은 것: 물 쪽을 본다 */
export interface Sitter { kind: LakeKind; x: number; y: number; row: number; phase: number }

/** 움직이는 쪽 → 그림 줄 (0 아래·1 왼쪽·2 오른쪽·3 위) */
export const rowOf = (dx: number, dy: number) => (Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0);
/** 지금 자리 (칸, 소수)와 그림 줄 */
export function swimAt(s: Swimmer, now: number) {
  const a = s.turn * (now / s.lap + s.phase) * Math.PI * 2;
  return { x: s.cx + s.rx * Math.cos(a), y: s.cy + s.ry * Math.sin(a), row: rowOf(-s.turn * s.rx * Math.sin(a), s.turn * s.ry * Math.cos(a)) };
}

interface Spot { cells: readonly (readonly [number, number])[]; water: (x: number, y: number) => boolean; shore: readonly (readonly [number, number])[]; hash: (a: number, b: number, c: number) => number }
/** 무리 하나의 부탁: 무엇을 몇 무리, 한 무리에 몇 마리, 길의 반지름, 한 바퀴 시간 */
export interface School { kinds: readonly LakeKind[]; groups: number; each: number; rx: number; ry: number; lap: number }

/** 헤엄 길이 모두 물 위인지 (몸이 기슭에 걸치지 않게 사방 0.7칸까지 본다) */
export const pathInWater = (cx: number, cy: number, rx: number, ry: number, water: Spot['water']) => {
  for (let k = 0; k < 32; k++) {
    const x = cx + rx * Math.cos((k / 16) * Math.PI), y = cy + ry * Math.sin((k / 16) * Math.PI);
    for (const [dx, dy] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) if (!water(Math.floor(x + dx), Math.floor(y + dy))) return false;
  }
  return true;
};
/** 물 하나에 무리들을 앉힌다. 길이 다 물 위인 곳만 고르고, 무리끼리는 떨어뜨린다. 자리가 없으면 덜 앉힌다 */
export function settle(schools: readonly School[], { cells, water, hash }: Spot): Swimmer[] {
  const out: Swimmer[] = [], birds: [number, number][] = [];
  schools.forEach((s, n) => {
    const afloat = !('under' in LAKE_LOOKS[s.kinds[0]]); // 물 위에 뜬 것끼리는 길이 겹치지 않게 한다
    const homes: [number, number][] = [];
    const tries = cells.map(([x, y]) => [x + 0.5, y + 0.5, hash(x, y, 31 + n)] as const).sort((a, b) => a[2] - b[2]);
    for (const [cx, cy] of tries) {
      if (homes.length >= s.groups) break;
      if (homes.some(([a, b]) => Math.hypot(a - cx, b - cy) < 5) || (afloat && birds.some(([a, b]) => Math.hypot(a - cx, b - cy) < 5)) || !pathInWater(cx, cy, s.rx, s.ry, water)) continue;
      if (afloat) birds.push([cx, cy]);
      const g = homes.push([cx, cy]) - 1, r = hash(cx * 2, cy * 2, 7);
      for (let k = 0; k < s.each; k++) out.push({ kind: s.kinds[(g + k * (s.kinds.length > 2 ? 0 : 1)) % s.kinds.length], cx, cy, rx: s.rx - (k % 2) * 0.5, ry: s.ry - (k % 2) * 0.3, lap: s.lap * (0.85 + r * 0.3), phase: r + (k * 1.3) / (s.rx * 6.28), turn: r < 0.5 ? 1 : -1 });
    }
  });
  return out;
}
/** 물가에 개구리와 거북을 띄엄띄엄 앉힌다 */
export function sitBy(n: number, { shore, water, hash }: Spot): Sitter[] {
  const out: Sitter[] = [];
  for (const [x, y, r] of shore.map(([x, y]) => [x, y, hash(x, y, 53)] as const).sort((a, b) => a[2] - b[2])) {
    if (out.length >= n) break;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 6)) continue;
    const to = ([[0, 1], [-1, 0], [1, 0], [0, -1]] as const).findIndex(([dx, dy]) => water(x + dx, y + dy));
    if (to >= 0) out.push({ kind: out.length % 3 === 2 ? 'turtle' : 'frog', x, y, row: to, phase: r });
  }
  return out;
}

interface Pic { setAlpha(a: number): unknown }
interface Brush { image(src: HTMLImageElement, x: number, y: number, w: number, h: number, sx: number, sy: number, sw: number, sh: number): Pic }
/** (x, y) = 몸 가운데의 지도 자리(칸, 소수). frame 0~2 */
export function drawLakePic(stage: Brush, sheet: HTMLImageElement, kind: LakeKind, row: number, frame: number, X: number, Y: number, S: number) {
  const k: Look = LAKE_LOOKS[kind], p = S / 16, h = k.h - (k.sink ?? 0);
  // 물 위의 새는 몸이 칸 아래쪽에 그려져 있어 물에 닿는 줄을 Y에 맞춘다. 물 밑과 상어는 칸 한가운데가 몸이다
  const top = kind === 'shark' || k.under ? Y - (k.h / 2) * p : Y - h * p;
  const im = stage.image(sheet, Math.round(X - (k.w / 2) * p), Math.round(top), k.w * p, h * p, k.at[0] + frame * k.w, k.at[1] + row * k.h, k.w, h);
  if (k.under) im.setAlpha(k.under);
}
/** 걷는 장면 차례: 가운데를 거쳐 오간다 */
export const strokeFrame = (now: number, ms: number) => [0, 1, 2, 1][Math.floor(now / ms) % 4];
