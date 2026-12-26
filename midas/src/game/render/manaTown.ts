// Mana Seed 시험판의 성 안 자료: 어느 건물을 무슨 팩으로 짓는지, 성벽·성채·저택·정원을 어떤 조각으로 쌓는지.
// manaPlace.ts처럼 순수 자료와 계산만 둔다. 묶는 스크립트(scripts/pack-mana.mjs)가 그림을 만들고 게임(render/mana.ts)이 세운다.
// 지도 칸 자리는 그대로고 그림만 얹는다. 칸은 모두 야외 지도 좌표다.

/** 막힌 칸에 맞춘 집. x·y = 맨 아랫줄 왼쪽 칸, w = 너비, door = 문이 왼쪽에서 몇째 칸인가, gable = 문 위에 앞 박공을 올리나, floors = 층수, sign = 벽에 다는 가게 표지(시트 칸) */
export interface ManaHouse { name: string; x: number; y: number; w: number; door: number; gable: boolean; pack: PackName; v: 1 | 2 | 3 | 4; floors?: 1 | 2; sign?: readonly [number, number] }
/** 집 팩 넷은 시트의 칸 배치가 모두 같다. [평소, 눈 쌓인 겨울] 뒤에 색 번호가 붙는다 */
export const HOUSE_PACKS = {
  thatch: ['Thatch Roof Home 4.1/home exteriors, thatch roof v', 'Thatch Roof Home 4.1/snowy version/snowy update, thatch roof (snowy) v'],
  timber: ['Timber Roof Home 4.2b/home exteriors, timber roof v', 'Timber Roof Home 4.2b/snowy version/home exteriors, timber roof (snowy) v'],
  half: ['Half-Timber Home 4.2/home exteriors, half-timber v', 'Half-Timber Home 4.2/snowy version/home exteriors, half-timber (snowy) v'],
  stone: ['Stonework Home 3.2/home exteriors, stonework v', 'Stonework Home 3.2/snowy version/home exteriors, stonework (snowy) v'],
} as const;
export type PackName = keyof typeof HOUSE_PACKS;
/** 첫 집은 늘 주인공 집이다 (방 안 그림이 이 집을 쓴다) */
export const MANA_HOUSES: readonly ManaHouse[] = [
  { name: '주인공 집', x: 178, y: 153, w: 7, door: 2, gable: true, pack: 'thatch', v: 1 },
  { name: '골목 동쪽 집', x: 157, y: 151, w: 11, door: 5, gable: true, pack: 'half', v: 1 },
  { name: '강둑집', x: 160, y: 163, w: 8, door: 2, gable: false, pack: 'timber', v: 1 },
  { name: '낚시꾼의 집', x: 191, y: 158, w: 9, door: 4, gable: true, pack: 'stone', v: 1 },
  { name: '현자의 집', x: 104, y: 82, w: 9, door: 4, gable: true, pack: 'stone', v: 3 },
  { name: '의원', x: 104, y: 92, w: 9, door: 5, gable: true, pack: 'half', v: 2, sign: [9, 0] },
  { name: '경비 초소', x: 117, y: 83, w: 9, door: 4, gable: true, pack: 'stone', v: 2, sign: [6, 0] },
  { name: '무상 학교', x: 118, y: 93, w: 9, door: 5, gable: true, pack: 'half', v: 1, sign: [10, 0] },
  { name: '방앗간', x: 106, y: 106, w: 5, door: 2, gable: true, pack: 'timber', v: 1, floors: 2 },
  { name: '대장간', x: 117, y: 104, w: 11, door: 6, gable: true, pack: 'stone', v: 2, sign: [11, 0] },
  { name: '직물점', x: 105, y: 115, w: 11, door: 5, gable: true, pack: 'half', v: 4, sign: [5, 0] },
  { name: '철의 기사 집', x: 119, y: 119, w: 11, door: 5, gable: true, pack: 'stone', v: 3, floors: 2 },
  { name: '의수상점', x: 168, y: 121, w: 10, door: 7, gable: true, pack: 'half', v: 1, floors: 2, sign: [4, 0] },
  { name: '정거장 숙소', x: 184, y: 121, w: 10, door: 7, gable: true, pack: 'half', v: 2, floors: 2, sign: [8, 1] },
  { name: '목수의 집', x: 104, y: 126, w: 9, door: 5, gable: true, pack: 'timber', v: 3 },
  { name: '수레 공방', x: 118, y: 131, w: 9, door: 4, gable: false, pack: 'timber', v: 1 },
  { name: '부모님 집', x: 105, y: 137, w: 9, door: 4, gable: true, pack: 'thatch', v: 1 },
  { name: '빵집', x: 168, y: 131, w: 9, door: 5, gable: true, pack: 'half', v: 3, sign: [6, 1] },
  { name: '과수원지기 집', x: 134, y: 140, w: 11, door: 5, gable: true, pack: 'half', v: 2, floors: 2 },
  { name: '남쪽 이층집', x: 152, y: 136, w: 11, door: 5, gable: true, pack: 'half', v: 4, floors: 2 },
  { name: '보온석 창고', x: 168, y: 141, w: 11, door: 5, gable: false, pack: 'stone', v: 1 },
  { name: '농가', x: 120, y: 143, w: 11, door: 5, gable: true, pack: 'thatch', v: 3 },
  { name: '골목 서쪽 집', x: 104, y: 152, w: 11, door: 6, gable: true, pack: 'half', v: 3 },
  { name: '재봉사 집', x: 133, y: 152, w: 9, door: 4, gable: true, pack: 'half', v: 1 },
  { name: '남문 농가', x: 119, y: 154, w: 9, door: 5, gable: true, pack: 'thatch', v: 1 },
  { name: '약초꾼의 집', x: 104, y: 163, w: 9, door: 4, gable: true, pack: 'timber', v: 3 },
  { name: '창고지기의 집', x: 134, y: 165, w: 10, door: 5, gable: true, pack: 'timber', v: 2 },
];
/** 집 그림의 줄 수: 굴뚝 2 + 지붕 4 + 처마 1 + 층마다 벽 2 */
export const houseRows = (h: Pick<ManaHouse, 'floors'>) => 7 + 2 * (h.floors ?? 1);
/** 굴뚝이 서는 열 (앞 박공을 피한다). 좁은 집은 없다 */
export const chimneyAt = ({ w, door, gable }: Pick<ManaHouse, 'w' | 'door' | 'gable'>) => (!gable || w - 2 > door + 2 ? w - 2 : door > 3 ? 1 : -1);
type Stamp = readonly [sx: number, sy: number, w: number, h: number, dx: number, dy: number];
/**
 * 집 조각표. 문이 두 칸 너비라 그림을 반 칸 왼쪽에서 시작한다(너비 w + 1칸): 문 가운데가 지도의 문 칸 가운데에 온다.
 * 지붕 양 끝 반 칸은 비어 있어 보이는 지붕은 막힌 칸 너비와 꼭 맞고, 벽은 그보다 반 칸씩 안쪽이다.
 * walls = 맨 아래층 벽 열마다 [시트 열, 시트 줄], windows = 창 가운데 (집 그림 안의 칸)
 */
export function houseStamps(h: Pick<ManaHouse, 'w' | 'door' | 'gable' | 'floors'>): { stamps: Stamp[]; walls: (readonly [number, number])[]; windows: number[] } {
  const { w, door, gable } = h, ground = houseRows(h) - 2;
  const walls: (readonly [number, number])[] = Array.from({ length: w + 1 }, (_, x) => [13 + (x % 4), 25] as const);
  const windows: number[] = [];
  walls[door] = [23, 25];
  walls[door + 1] = [24, 25];
  walls[door - 1] = door === 2 ? [27, 25] : [22, 25];
  walls[door + 2] = door + 2 === w - 1 ? [30, 25] : [25, 25];
  if (door > 3) { walls[1] = [0, 27]; walls[2] = [1, 27]; windows.push(2); } else if (door === 3) walls[1] = [0, 25];
  if (w - 1 - (door + 2) > 1) { walls[w - 2] = [19, 27]; walls[w - 1] = [20, 27]; windows.push(w - 1); } else if (door + 3 === w - 1) walls[w - 1] = [20, 25];
  // 다락 벽은 가운데 기둥(시트 5·6열 사이)이 박공 꼭대기 아래에 온다
  const atticAt = (k: number) => (k >= -1 && k <= 2 ? 5 + k : 7);
  const chimney = chimneyAt(h);
  const stamps: Stamp[] = chimney < 0 ? [] : [[18, 0, 1, 3, chimney, 0]];
  for (let x = 1; x < w; x++) {
    stamps.push([walls[x][0], walls[x][1], 1, 2, x, ground], [atticAt(x - door), 12, 1, 1, x, 6]);
    if (h.floors !== 2) continue;
    // 위층은 아래층과 같은 열을 쓰되 (시트에서 여섯 줄 위) 문 자리에는 창을 낸다
    const [c, r] = walls[x];
    const up = x === door ? 11 : x === door + 1 ? 12 : x === 1 && door <= 3 ? 0 : x === w - 1 && c > 20 ? 20 : c > 20 ? 15 : c;
    stamps.push([up, up === c ? r - 6 : 19, 1, 2, x, 7]);
  }
  const peak = (x: number) => gable && x >= door - 1 && x <= door + 3; // 앞 박공이 덮는 칸
  for (let x = 0; x <= w; x++) {
    const end = x === 0 ? 0 : x === w ? 8 : -1;
    if (!peak(x)) stamps.push([end < 0 ? 1 + ((x + 1) % 2) : end, 4, 1, 4, x, 2], [end < 0 ? 1 : end, 8, 1, 1, x, 6]);
  }
  // 박공 꼭대기(시트 4·5열 사이)를 문 가운데에 맞춘다. 맨 아랫줄은 벽 위로 드리운 처마 끝이다
  // 박공이 지붕 끝에 닿으면 마지막 열은 지붕 끝 조각으로 마무리한다
  const last = door + 3 === w ? 4 : 5;
  if (gable) stamps.push([3, 4, last, 5, door - 1, 2], [2, 9, 2, 1, door - 2, 7], [6, 9, last === 4 ? 1 : 2, 1, door + 2, 7]);
  if (gable && last === 4) stamps.push([8, 4, 1, 4, w, 2], [8, 8, 1, 1, w, 6]);
  return { stamps, walls: walls.slice(1, w), windows };
}

// ───────── 큰 건물 ─────────
/** 시트에서 오려 붙이는 조각. 칸 단위이고 16점보다 잘게(1/16칸) 쓸 수 있다 */
export type Part = readonly [file: string, sx: number, sy: number, w: number, h: number, dx: number, dy: number];
const KEEP = 'Fortified Keep 1.3/fortified keep, exterior v01';
const BANNER = 'Fortified Keep 1.3/fortified keep 16x64';
const CASTLE = 'Iconic Castle 2.0/extras/mockup 01';
const GARDEN = 'Royal Garden 1.1/royal sheets/royal garden v01';
const BRIDGE = 'Bridges & More 2.2/bridges & more v1';
/** 시트의 sw×sh칸 무늬로 네모를 채운다 */
function fill(file: string, [sx, sy, sw, sh]: readonly [number, number, number, number], x: number, y: number, w: number, h: number): Part[] {
  const out: Part[] = [];
  for (let b = 0; b < h; b += sh) for (let a = 0; a < w; a += sw) out.push([file, sx, sy, Math.min(sw, w - a), Math.min(sh, h - b), x + a, y + b]);
  return out;
}
/** 앞을 보는 성벽: 맨 윗줄은 들쭉날쭉한 성가퀴, 아래 두 줄은 그늘진 밑돌 */
function curtain(x: number, y: number, w: number, h: number): Part[] {
  return [...fill(KEEP, [3, 7, 2, 1], x, y, w, 1), ...fill(KEEP, [3, 8, 2, 1], x, y + 1, w, 1), ...fill(KEEP, [13, 12, 2, 2], x, y + 2, w, h - 4), ...fill(KEEP, [13, 14, 2, 2], x, y + h - 2, w, 2)];
}
/** 네모난 탑: 위에서 내려다본 꼭대기(양옆 반 칸이 튀어나온다) roof줄 + 앞 벽. 몸통은 w - 2칸 */
function tower(x: number, y: number, w: number, roof: number, h: number): Part[] {
  const out: Part[] = [], mid = w - 2;
  const row = (sy: number, dy: number, sides: boolean) => {
    if (sides) out.push([KEEP, 5, sy, 1, 1, x, dy], [KEEP, 9, sy, 1, 1, x + w - 1, dy]);
    out.push([KEEP, 6, sy, 1, 1, x + 1, dy], ...fill(KEEP, [7, sy, 1, 1], x + 2, dy, mid - 2, 1), [KEEP, 8, sy, 1, 1, x + mid, dy]);
  };
  row(0, y, true);
  row(1, y + 1, true);
  for (let k = 0; k < roof; k++) row(k ? 3 : 2, y + 2 + k, true);
  const top = y + 2 + roof;
  for (const sy of [4, 5, 6]) row(sy, top + sy - 4, true);
  for (let dy = top + 3; dy < y + h; dy++) row(dy >= y + h - 2 ? 10 + dy - (y + h - 2) : 8 + ((dy - top) % 2), dy, false);
  // 넓은 채는 같은 돌이 줄지어 보이지 않게 가운데를 성벽 돌로 덮는다
  if (mid > 5) out.push(...fill(KEEP, [13, 12, 2, 2], x + 2, top + 3, mid - 2, y + h - 2 - top - 3), ...fill(KEEP, [13, 14, 2, 2], x + 2, y + h - 2, mid - 2, 2));
  return out;
}
const slit = (x: number, y: number): Part => [KEEP, 9, 10, 1, 2, x, y];
const banner = (k: number, x: number, y: number): Part => [BANNER, 10 + k, 0, 1, 4, x, y];
const pane = (x: number, y: number): Part => [KEEP, 5, 8, 1, 3, x, y];

/** 회관 성채. 그림 왼쪽 위 = 칸 (134, 44), 35×40칸 */
const hall: Part[] = [
  ...fill(KEEP, [3, 10, 2, 3], 2, 6, 31, 31),
  ...curtain(1, 6, 33, 6),
  ...tower(1, 1, 5, 1, 13), ...tower(29, 1, 5, 1, 13),
  ...fill(KEEP, [5, 3, 5, 1], 1, 13, 5, 12), ...fill(KEEP, [5, 3, 5, 1], 29, 13, 5, 12), // 옆 성벽 위 길
  // 가운데 큰 채와 그 위의 뾰족지붕 탑 둘
  ...tower(8, 2, 19, 6, 24),
  [CASTLE, 25 / 16, 66 / 16, 93 / 16, 100 / 16, 9, 0], [CASTLE, 31 / 16, 166 / 16, 73 / 16, 60 / 16, 9 + 6 / 16, 100 / 16],
  [CASTLE, 424 / 16, 66 / 16, 93 / 16, 100 / 16, 20, 0], [CASTLE, 438 / 16, 166 / 16, 73 / 16, 60 / 16, 20 + 14 / 16, 100 / 16],
  ...fill(KEEP, [7, 4, 1, 2], 9, 10, 17, 2),
  pane(10, 15), pane(12, 15), pane(22, 15), pane(24, 15), pane(17, 15),
  slit(10, 20), slit(24, 20), banner(3, 13, 17), banner(5, 21, 17),
  [KEEP, 1, 0, 2, 1, 16.5, 22], [KEEP, 0, 1, 4, 3, 15.5, 23],
  // 앞 성벽과 두 탑, 도개교 문루
  ...curtain(5, 29, 25, 8), slit(8, 32), slit(11, 32), slit(23, 32), slit(26, 32),
  ...tower(1, 22, 5, 3, 16), ...tower(29, 22, 5, 3, 16), slit(3, 33), slit(31, 33),
  ...curtain(15, 26, 5, 11),
  ...tower(11, 24, 5, 1, 14), ...tower(19, 24, 5, 1, 14), banner(3, 13, 32), banner(5, 21, 32),
  ...fill(KEEP, [2, 5, 1, 1], 16, 34, 3, 3), [KEEP, 4, 2, 1, 1, 16, 34], [KEEP, 4, 2, 1, 1, 17, 34], [KEEP, 4, 2, 1, 1, 18, 34],
  [KEEP, 0, 4, 5, 2, 15, 33], [KEEP, 0, 5, 1, 1, 15, 35], [KEEP, 4, 5, 1, 1, 19, 35], [KEEP, 0, 5, 1, 1, 15, 36], [KEEP, 4, 5, 1, 1, 19, 36],
  [BRIDGE, 20, 0, 3, 3, 16, 37],
];
/** 마법사 저택: 팩의 완성본에서 양 날개의 빈 벽 한 칸씩을 들어내 지도 너비에 맞춘다 */
const manor: Part[] = [
  [CASTLE, 14 / 16, 8 / 16, 108 / 16, 30.5, 0, 0], [CASTLE, 138 / 16, 8 / 16, 266 / 16, 30.5, 108 / 16, 0], [CASTLE, 420 / 16, 8 / 16, 108 / 16, 30.5, 374 / 16, 0],
];
/** Iconic Homestead의 큰 박공집 (너비 10칸): 박공 8줄 + 나무 벽 두 줄씩 + 돌벽 3줄 */
function lodge(v: number, upper: number, x: number): Part[] {
  const F = v === 1 ? 'Iconic Homestead 2.1/iconic_homestead v1' : `Iconic Homestead 2.1/alt palettes/iconic_homestead v${v}`;
  const out: Part[] = [];
  const row = (cells: readonly number[], sy: number, h: number, x0: number, y: number) => cells.forEach((c, k) => { if (c >= 0) out.push([F, c, sy, 1, h, x0 + k, y]); });
  for (let f = 0; f < upper; f++) row([5, 6, 16, 12, 14, 16, 7, 8], 14, 2, x + 1, 8 + f * 2);
  const g = 8 + upper * 2;
  row([0, 1, 6, 7, 16, 17, 7, 6, 2, 3], 16, 2, x, g);
  row([0, 1, 5, 6, 16, 17, 5, 6, 2, 3], 18, 1, x, g + 2);
  // 박공 위 네 줄은 시트의 안내선이 섞이지 않게 지붕 너비만큼만 오린다
  out.push([F, 4, 0, 2, 1, x + 4, 0], [F, 3.5, 1, 3, 1, x + 3.5, 1], [F, 3, 2, 4, 1, x + 3, 2], [F, 2.125, 3, 5.75, 1, x + 2.125, 3], [F, 0, 4, 10, 4, x, 4]);
  return out;
}
const V1 = 'Iconic Homestead 2.1/iconic_homestead v1';
const SIGNS = 'Village Accessories 2.3/village accessories 16x16';
const inn: Part[] = [[V1, 26, 7, 2, 4, 0, 5], [V1, 26, 10, 2, 1, 0, 9], [V1, 26, 11, 2, 1, 0, 10], [V1, 26, 11, 2, 1, 0, 11], [V1, 26, 11, 2, 3, 0, 12], ...lodge(1, 2, 0.5), [SIGNS, 8, 1, 1, 1, 7.5, 11.4]];
const store: Part[] = [...lodge(3, 1, 0), [SIGNS, 15, 0, 1, 1, 7, 9.4]];
/** 4분면 정원 16×16칸: 생울타리 둘레, 가운데 작은 분수, 네 꽃밭 */
const garden: Part[] = (() => {
  const out: Part[] = [...fill(GARDEN, [1, 0, 3, 3], 7, 0, 2, 16), ...fill(GARDEN, [1, 0, 3, 3], 0, 7, 16, 2)];
  for (const [x, y, w, h] of [[0, 0, 7, 7], [9, 0, 7, 7], [0, 9, 7, 7], [9, 9, 7, 7]]) {
    out.push([GARDEN, 6, 0.5, 1, 1, x, y], ...fill(GARDEN, [7, 0.5, 1, 1], x + 1, y, w - 2, 1), [GARDEN, 9, 0.5, 1, 1, x + w - 1, y]);
    for (let k = 1; k < h - 2; k++) out.push([GARDEN, 6, 2, 1, 1, x, y + k], [GARDEN, 9, 2, 1, 1, x + w - 1, y + k]);
    out.push([GARDEN, 6, 3, 1, 2, x, y + h - 2], ...fill(GARDEN, [7, 3, 1, 2], x + 1, y + h - 2, w - 2, 2), [GARDEN, 9, 3, 1, 2, x + w - 1, y + h - 2]);
  }
  // 꽃밭 안: 두 칸짜리 덤불 넷씩, 울타리 앞줄보다 뒤에 심는다
  const beds = [[23, 0], [21, 2], [23, 4], [23, 2], [21, 0], [23, 0], [21, 4], [23, 2], [23, 4], [21, 2], [23, 2], [21, 4], [23, 0], [23, 4], [21, 0], [23, 2]] as const;
  [[1.5, 1], [10.5, 1], [1.5, 10], [10.5, 10]].forEach(([x, y], q) => { for (let k = 0; k < 4; k++) out.push([GARDEN, ...beds[q * 4 + k], 2, 2, x + (k % 2) * 2, y + (k >> 1) * 1.6]); });
  out.push([GARDEN, 2, 7, 2, 3, 7, 6.2], [GARDEN, 23, 6, 2, 4, 7, 0], [GARDEN, 1, 5, 3, 2, 2, 7], [GARDEN, 1, 5, 3, 2, 11, 7]);
  return out;
})();
/** 분수 광장과 정원처럼 통째로 한 장인 큰 건물. at = 왼쪽 위 칸, base = 앞뒤를 가르는 줄, solid = 막힌 칸을 가리는 네모, door = 문 칸, glow = 밤에 불 켜지는 창 (그림 안 칸), snowRows = 눈 덮는 지붕이 끝나는 줄, eaves = 뾰족한 지붕 옆이 비어 그림자를 넣지 않는 위쪽 줄 수 */
export interface Big { name: string; w: number; h: number; at: readonly (readonly [x: number, y: number])[]; parts: readonly Part[]; solid: readonly [x: number, y: number, w: number, h: number]; door?: readonly [number, number]; glow?: readonly (readonly [number, number])[]; snowRows?: number; eaves?: number }
const TOWER_AT = [[128, 67], [102, 67], [175, 67], [201, 67], [102, 98], [201, 98], [102, 134], [201, 134], [102, 167], [128, 167], [175, 167], [201, 167]] as const;
export const BIGS: readonly Big[] = [
  { name: 'wallNW', w: 29, h: 5, at: [[103, 71]], parts: curtain(0, 0, 29, 5), solid: [0, 0, 29, 5] },
  { name: 'wallNE', w: 31, h: 5, at: [[171, 71]], parts: curtain(0, 0, 31, 5), solid: [0, 0, 31, 5] },
  { name: 'wallSW', w: 48, h: 5, at: [[101, 171]], parts: curtain(0, 0, 48, 5), solid: [0, 0, 48, 5] },
  { name: 'wallSE', w: 49, h: 5, at: [[154, 171]], parts: curtain(0, 0, 49, 5), solid: [0, 0, 49, 5] },
  { name: 'tower', w: 5, h: 10, at: TOWER_AT.map(([x, y]) => [x - 2, y] as const), parts: [...tower(0, 0, 5, 1, 10)], solid: [0, 0, 5, 10] },
  { name: 'gateTower', w: 5, h: 14, at: [[144, 163], [154, 163]], parts: [...tower(0, 0, 5, 2, 14), banner(4, 2, 9)], solid: [0, 0, 5, 14] },
  { name: 'gate', w: 5, h: 7, at: [[149, 169]], parts: [...fill(KEEP, [3, 7, 2, 1], 0, 0, 5, 1), ...fill(KEEP, [3, 8, 2, 1], 0, 1, 5, 1), ...fill(KEEP, [13, 12, 2, 2], 0, 2, 5, 1), [KEEP, 4, 3, 1, 1, 1, 3.6], [KEEP, 4, 3, 1, 1, 2, 3.6], [KEEP, 4, 3, 1, 1, 3, 3.6], [KEEP, 0, 4, 5, 1, 0, 3], [KEEP, 0, 5, 1, 1, 0, 4], [KEEP, 4, 5, 1, 1, 4, 4], [KEEP, 0, 5, 1, 1, 0, 5], [KEEP, 4, 5, 1, 1, 4, 5], [KEEP, 0, 5, 1, 1, 0, 6], [KEEP, 4, 5, 1, 1, 4, 6]], solid: [0, 0, 5, 7] },
  { name: 'hall', w: 35, h: 40, at: [[134, 44]], parts: hall, solid: [1, 2, 33, 38], door: [151, 83], glow: [[10.5, 16.5], [12.5, 16.5], [17.5, 16.5], [22.5, 16.5], [24.5, 16.5]] },
  { name: 'manor', w: 31, h: 31, at: [[171.4375, 76.5]], parts: manor, solid: [1, 0, 29, 26], door: [186, 106], glow: [[7.6, 25], [9.6, 25], [20.6, 25], [22.6, 25], [15, 11.5]], eaves: 14 },
  { name: 'inn', w: 11, h: 15, at: [[136, 110]], parts: inn, solid: [0, 0, 11, 15], door: [141, 124], glow: [[3, 13], [8, 13], [4, 9], [7, 9]], snowRows: 8, eaves: 7 },
  { name: 'store', w: 10, h: 13, at: [[152.5, 106]], parts: store, solid: [0, 0, 10, 13], door: [157, 118], glow: [[2.5, 11], [7.5, 11]], snowRows: 8, eaves: 7 },
  { name: 'garden', w: 16, h: 16, at: [[184, 126]], parts: garden, solid: [0, 0, 16, 16] },
];
/** 동·서 옆 성벽: 한 칸 너비라 위에서 본 성가퀴만 보인다. 칸마다 제 줄을 앞뒤 기준으로 쓴다 */
export const SIDE_WALLS = [{ x: 102, y0: 76, y1: 167 }, { x: 201, y0: 76, y1: 167 }] as const;
/** 두 칸짜리 팻말 자리 (왼쪽 위 칸)와 판자 종류. 가게 영업시간 팻말과 광장 게시판이다 */
export const BOARDS: readonly (readonly [x: number, y: number, kind: 'hours' | 'notice'])[] = [
  [152, 102, 'notice'], [106, 93, 'hours'], [120, 105, 'hours'], [105, 107, 'hours'], [107, 116, 'hours'], [154, 120, 'hours'], [177, 120, 'hours'], [138, 125, 'hours'], [170, 132, 'hours'], [192, 159, 'hours'],
];
/** 광장 분수: 네 칸 너비 자리 가운데에 세 칸 너비 분수 */
export const FOUNTAIN = { x: 150, y: 92, w: 4, h: 3 } as const;
/** 광장에서 돌판을 까는 자리 */
export const PLAZA = { x: 131, y: 87, w: 39, h: 18 } as const;
/** 방앗간 날개: 축이 놓이는 자리(칸)와 그림 한 장 크기(칸)·장 수. 90도마다 같은 모양이라 여덟 장이면 한 바퀴 돈다 */
export const SAILS = { x: 108.5, y: 100.6, size: 7, frames: 8 } as const;
/** 새 그림을 입히는 땅: 성벽 안쪽과 회관 해자 (x, y, 너비, 높이) */
export const TOWN_GROUND = [[102, 72, 100, 104], [131, 50, 41, 34]] as const;
/** 옛 건물 그림을 걷어내는 자리 (성벽 탑이 땅보다 넓다) */
export const TOWN_WALLS = [[100, 67, 104, 110], [131, 44, 41, 40]] as const;
/** 축사 터 너비 (livestock.ts BARN_SIZES, map.ts BARN_LOTS) */
export const BARN_WIDTHS = [5, 7] as const;
/** 마을 축사 그림: 터 너비 w칸, 문은 가운데 */
export const BARN_HOUSE = (w: number): ManaHouse => ({ name: '축사', x: 0, y: 0, w, door: w >> 1, gable: true, pack: 'timber', v: 1 });
