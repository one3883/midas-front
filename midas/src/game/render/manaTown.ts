// Mana Seed 시험판의 성 안 자료: 어느 건물을 무슨 팩으로 짓는지, 성벽·성채·저택·정원을 어떤 조각으로 쌓는지.
// manaPlace.ts처럼 순수 자료와 계산만 둔다. 묶는 스크립트(scripts/pack-mana.mjs)가 그림을 만들고 게임(render/mana.ts)이 세운다.
// 성 안 배치(집·길·물 자리)는 map/townPlan.ts가 갖는다. 칸은 모두 야외 지도 좌표다.
import { OTHER_DOORS, PLAN_HOURS, PLAN_HOUSES, PLAN_MARKS, PLAN_PLAZA, FALL_W, SHEDS, WATERFALL } from '../map/townPlan.ts';
import { JUDGE_STAGE, MAGIC_CIRCLE, VIEW_DECK } from '../map/townProps.ts';

/**
 * 막힌 칸에 맞춘 집. x·y = 맨 아랫줄 왼쪽 칸, w = 너비, door = 문이 왼쪽에서 몇째 칸인가, sign = 벽에 다는 가게 표지(시트 칸).
 * shape = 이 집만의 생김새. 집마다 다른 조각을 쌓는 설계도다
 */
export interface ManaHouse { name: string; x: number; y: number; w: number; door: number; pack: PackName; v: 1 | 2 | 3 | 4; sign?: readonly [number, number]; shape: (b: Builder) => void }
/** 집 팩 넷은 시트의 칸 배치가 모두 같다. [평소, 눈 쌓인 겨울] 뒤에 색 번호가 붙는다 */
export const HOUSE_PACKS = {
  thatch: ['Thatch Roof Home 4.1/home exteriors, thatch roof v', 'Thatch Roof Home 4.1/snowy version/snowy update, thatch roof (snowy) v'],
  timber: ['Timber Roof Home 4.2b/home exteriors, timber roof v', 'Timber Roof Home 4.2b/snowy version/home exteriors, timber roof (snowy) v'],
  half: ['Half-Timber Home 4.2/home exteriors, half-timber v', 'Half-Timber Home 4.2/snowy version/home exteriors, half-timber (snowy) v'],
  stone: ['Stonework Home 3.2/home exteriors, stonework v', 'Stonework Home 3.2/snowy version/home exteriors, stonework (snowy) v'],
} as const;
export type PackName = keyof typeof HOUSE_PACKS;
/** 시트에서 오려 붙이는 조각. 칸 단위이고 16점보다 잘게(1/16칸) 쓸 수 있다. 파일이 빈 글자면 그 집의 팩이다 */
export type Part = readonly [file: string, sx: number, sy: number, w: number, h: number, dx: number, dy: number, flip?: boolean];
const GOODS = 'Village Accessories 2.3/village accessories 16x16';
/**
 * 1층 벽 한 칸을 글자 하나로 적는다: [시트 열, 시트 줄]. 위층 벽은 시트에서 여섯 줄 위에 같은 순서로 있다.
 * < - 왼쪽 모서리 창, = > 오른쪽 모서리 창, ( b 왼쪽 민벽, d ) 오른쪽 민벽, 1 2 창, 3 4 돌판, 5 6·7 8 회벽, o n 좁은 벽, x y 빗살 벽, I 기둥,
 * [ ] 튀어나온 층의 모서리, e D E f 문과 그 옆, g O P h 활짝 열린 문과 그 옆(닫힌 문에도 쓴다)
 */
const WALLS: Record<string, readonly [number, number]> = {
  '<': [0, 27], '-': [1, 27], '=': [19, 27], '>': [20, 27], '(': [0, 25], b: [1, 25], d: [19, 25], ')': [20, 25], 1: [11, 25], 2: [12, 25], 3: [13, 25], 4: [14, 25], 5: [15, 25], 6: [16, 25], 7: [17, 25], 8: [18, 25],
  o: [4, 26], x: [5, 26], y: [6, 26], n: [7, 26], I: [8, 26], '[': [3, 26], ']': [9, 26], e: [22, 25], D: [23, 25], E: [24, 25], f: [25, 25], g: [27, 25], O: [28, 25], P: [29, 25], h: [30, 25],
};
/**
 * 집을 쌓는 손. 가로는 그림 안의 칸이다. 문이 두 칸 너비라 그림을 반 칸 왼쪽에서 시작해(너비 w + 1칸) 문 가운데 선이 door + 1에 온다.
 * 세로는 땅이 0이고 위로 갈수록 작아진다. top = 그 채의 벽 맨 윗줄 (1층이면 -2, 2층이면 -4, 돌 기초가 있으면 한 칸 더 위)
 */
export class Builder {
  readonly parts: Part[] = [];
  readonly windows: (readonly [x: number, y: number])[] = [];
  /** 1층 벽 글자 (문 자리 확인용) */
  ground = '';
  private base = 0;
  readonly w: number;
  constructor(w: number) { this.w = w; }
  put(sx: number, sy: number, w: number, h: number, dx: number, dy: number, file = '') { this.parts.push([file, sx, sy, w, h, dx, dy]); }
  /** 벽 한 층. x = 첫 글자가 서는 칸 */
  walls(row: string, floor = 0, x = 1) {
    const up = floor ? 6 : 0, dy = -this.base - 2 * (floor + 1);
    if (!floor) this.ground = ' '.repeat(x) + row;
    [...row].forEach((ch, i) => {
      const at = WALLS[ch];
      if (!at) return;
      this.put(at[0], at[1] - up, 1, 2, x + i, dy);
      if (ch === '<' || ch === '=' || ch === '1') this.windows.push([x + i + 1, dy + 1]);
    });
  }
  /** 돌 기초 한 줄. 벽보다 먼저 부른다 */
  foundation(row: string) {
    this.base = 1;
    [...row].forEach((ch, i) => { const [c, r] = WALLS[ch]; this.put(c, r === 25 ? 30 : 31, 1, 1, i + 1, -1); });
  }
  /** 다락 벽 한 줄. c = 가운데 기둥이 서는 선 (박공 꼭대기 아래) */
  attic(x0: number, x1: number, top: number, cs: readonly number[]) {
    for (let x = x0 + 1; x < x1; x++) { const c = cs.find((k) => x >= k - 2 && x <= k + 1); this.put(c === undefined ? 7 : 6 + x - c, 12, 1, 1, x, top - 1); }
  }
  /** 용마루가 가로로 놓인 지붕. x0~x1 = 양 끝 칸(반 칸씩 비어 있다), rows = 지붕 줄 수, gables = 앞 박공 가운데 선들 (네 줄 지붕에서만) */
  side(x0: number, x1: number, top: number, rows = 4, gables: readonly number[] = []) {
    this.attic(x0, x1, top, gables);
    const under = (x: number) => gables.some((c) => x >= c - 2 && x <= c + 2);
    for (let x = x0; x <= x1; x++) {
      if (under(x)) continue;
      const end = x === x0 ? 0 : x === x1 ? 8 : -1, col = end < 0 ? 1 + ((x + 1) % 2) : end;
      for (let r = 0; r < rows; r++) this.put(col, r ? 7 - ((rows - 1 - r) % 3) : 4, 1, 1, x, top - 1 - rows + r);
      this.put(end < 0 ? 1 : end, 8, 1, 1, x, top - 1);
    }
    for (const c of gables) {
      const last = c + 2 === x1 ? 4 : 5; // 박공이 지붕 끝에 닿으면 마지막 열은 지붕 끝 조각이다
      this.put(3, 4, last, 5, c - 2, top - 5);
      this.put(2, 9, 2, 1, c - 3, top);
      this.put(6, 9, 2, 1, c + 1, top);
      if (last === 4) { this.put(8, 4, 1, 4, x1, top - 5); this.put(8, 8, 1, 1, x1, top - 1); }
    }
  }
  /** 앞을 보는 박공 채 (너비 다섯 칸 남짓). c = 용마루 선, attic = 다락 벽 줄 수(2면 둥근 창이 난다), deep = 지붕을 더 늘이는 줄 수 */
  front(c: number, top: number, attic: 1 | 2 = 1, deep = 1) {
    const y = top - attic, x = c - 5;
    if (attic === 2) {
      [3, 5, 6, 8].forEach((col, i) => this.put(col, 15, 1, 2, c - 2 + i, y));
      this.windows.push([c, top - 0.8]);
    } else this.attic(c - 3, c + 2, top, [c]);
    this.put(4, 0, 2, 1, x + 4, y - 4 - deep);
    this.put(3, 1, 4, 1, x + 3, y - 3 - deep);
    this.put(2.5625, 2, 4.875, 1, x + 2.5625, y - 2 - deep);
    for (let r = 0; r <= deep; r++) this.put(2.5625, 3, 4.875, 1, x + 2.5625, y - 1 - deep + r);
    this.put(4, 7, 2, 1, x + 4, y - 1);
    this.put(2.5625, 8, 4.875, 1, x + 2.5625, y);
    this.put(2, 9, 2, 1, x + 2, y + 1);
    this.put(6, 9, 2, 1, x + 6, y + 1);
  }
  /**
   * 집 너비를 다 덮는 큰 박공 (살림집 두세 배 너비의 두 층 집). c = 용마루 선, n = 박공 반쪽 칸 수(4~6), deep = 지붕 깊이.
   * 시트의 비스듬한 처마·지붕 끝 조각을 한 칸씩 밀어 되풀이한다. 돌집 시트는 바깥쪽 비스듬한 끝 조각이 없어 안쪽 것만 쓴다 (stone)
   */
  gable(c: number, top: number, n: number, deep: number, stone = false) {
    // 다락 벽: 아래 두 줄은 둥근 창 층, 그 위는 한 줄짜리 층, 꼭대기는 세로 널
    for (let x = c - n; x < c + n; x++) {
      const k = x - c, col = k < -3 ? 13 + ((k + n) % 2) : k > 2 ? 24 + ((k - 3) % 2) : [2, 3, 5, 6, 8, 9][k + 3];
      this.put(col, 15, 1, 2, x, top - 2);
    }
    this.windows.push([c, top - 0.8]);
    for (let r = 3; r <= n; r++) for (let x = c - (n - r) - 1; x <= c + n - r; x++) this.put(r === 3 ? 6 + Math.max(-4, Math.min(3, x - c)) : x < c ? 20 : 21, r === 3 ? 12 : 14, 1, 1, x, top - r);
    const Y = top - n, T = Y - deep;
    for (const side of [0, 1]) for (let k = 0; k < n; k++) {
      const x = side ? c + k : c - 1 - k, foot = Y + k;
      this.put(side ? (k ? k > 1 && !stone ? 7 : 6 : 5) : k ? k > 1 && !stone ? 2 : 3 : 4, k ? 1 : 0, 1, 1, x, T + k);
      for (let y = T + k + 1; y < foot; y++) this.put(k ? side : 4 + side, 2, 1, 1, x, y);
      this.put(k ? (side ? 6 : 3) : 4 + side, k ? 8 : 7, 1, 1, x, foot);
      this.put(k ? (side ? 6 : 3) : 4 + side, k ? 9 : 8, 1, 1, x, foot + 1);
    }
    // 집 밖으로 나온 처마 반 칸
    for (let y = T + n; y < top; y++) {
      const row = y === T + n ? 2 : y === top - 1 ? 8 : 3, w = row === 8 ? 0.4375 : 0.75; // 맨 아랫줄은 옆 지붕이 함께 그려져 있어 좁게 오린다
      this.put(3 - w, row, w, 1, c - n - w, y);
      this.put(7, row, w, 1, c + n, y);
    }
    this.put(2, 9, 1, 1, c - n - 1, top);
    this.put(7, 9, 1, 1, c + n, top);
  }
  /** 옆 지붕에 난 작은 다락창 */
  dormer(c: number, top: number) { this.put(13, 1, 2, 3, c - 1, top - 4); this.windows.push([c, top - 1.4]); }
  /** 테두리 두른 평지붕 */
  flat(x0: number, x1: number, top: number, rows: number) {
    const n = x1 - x0;
    this.attic(Math.max(0, x0 - 1), Math.min(this.w, x1 + 1), top, []); // 본채 지붕과 만나는 칸이 비지 않게
    for (let i = 0; i < n; i++) {
      const col = i === 0 ? 9 : i === n - 1 ? 11 : 10;
      for (let r = 0; r < rows; r++) this.put(col, r === 0 ? 2 : r === rows - 1 ? 4 : 3, 1, 1, x0 + 0.5 + i, top - rows + r);
      this.put(col, 5, 1, 1, x0 + 0.5 + i, top);
    }
  }
  /** 지붕 위 굴뚝. ridge = 용마루 줄 */
  chimney(x: number, ridge: number) { this.put(18, 0, 1, 3, x, ridge - 2); }
  /** 땅에서부터 벽 앞에 선 두 칸짜리 큰 굴뚝. h = 높이 */
  stack(x: number, h: number) {
    this.put(20, 0, 2, 1, x, -h);
    for (let y = 1 - h; y < -4; y++) this.put(20, 1, 2, 1, x, y);
    this.put(20, 3, 2, 2, x, -4);
    this.put(20, 5, 2, 1, x, -2);
    this.put(20, 5, 2, 1, x, -1);
  }
  /** 왼쪽 벽에 붙은 굴뚝 */
  sideStack(h: number) {
    this.put(18, 0, 1, 1, 0, -h);
    for (let y = 1 - h; y < -3; y++) this.put(18, 1, 1, 1, 0, y);
    this.put(18, 4, 1, 1, 0, -3);
    this.put(18, 5, 1, 1, 0, -2);
    this.put(18, 5, 1, 1, 0, -1);
  }
  /** 튀어나온 2층을 받치는 까치발과 그 아래 화분 */
  bracket(left: number, right: number) {
    this.put(3, 22, 1, 1, left, -2);
    this.put(9, 22, 1, 1, right, -2);
    this.put(5, 2, 1, 1, left, -1, GOODS);
    this.put(7, 2, 1, 1, right, -1, GOODS);
  }
}
const doorOf = (name: string) => OTHER_DOORS.find(([n]) => n === name)![1];
/** 집 자리는 문 칸(map/townPlan.ts OTHER_DOORS)에서 정한다 */
const seat = (h: Omit<ManaHouse, 'x' | 'y'>): ManaHouse => ({ ...h, x: doorOf(h.name)[0] - h.door, y: doorOf(h.name)[1] });
/** 두 층과 다락에 큰 박공을 얹은 집 (잘사는 농가·의원·대장간). base·up = 1층·2층 벽 글자, chimney = 굴뚝 칸 */
const greatHouse = (base: string, up: string, chimney = 0) => (b: Builder) => { if (chimney) b.chimney(chimney, -10); b.walls(base); b.walls(up, 1); b.gable(6, -4, 5, 4); };
const greatStone = (base: string, up: string, chimney: number) => (b: Builder) => { b.chimney(chimney, -10); b.walls(base); b.walls(up, 1); b.gable(6, -4, 5, 4, true); };
const greatThatch = (base: string, up: string) => (b: Builder) => { b.foundation(base); b.walls(base); b.walls(up, 1); b.gable(6, -5, 5, 3); };
/** 집 팩 조각으로 쌓는 집. 첫 집은 늘 주인공 집이다 (방 안 그림이 이 집을 쓴다). 나머지 집은 견본 그림이라 아래 BIGS에 있다 */
export const MANA_HOUSES: readonly ManaHouse[] = [
  seat({ name: '주인공 집', w: 7, door: 2, pack: 'thatch', v: 1, shape: (b) => { b.walls('gDEf=>'); b.chimney(5, -7); b.side(0, 7, -2, 4, [3]); } }),
  seat({ name: '부모님 집', w: 9, door: 4, pack: 'thatch', v: 1, shape: (b) => { b.walls('<-eDEf=>'); b.side(0, 9, -2); b.dormer(7, -2); b.sideStack(8); } }),
  seat({ name: '의원', w: 11, door: 4, pack: 'half', v: 1, sign: [9, 0], shape: greatHouse('<-gOPh12=>', '<-12xy34=>', 8) }),
  seat({ name: '골목 동쪽 집', w: 11, door: 4, pack: 'half', v: 1, shape: greatHouse('<-gOPhxy=>', '<-12oo12=>', 3) }),
  seat({ name: '대장간', w: 11, door: 4, pack: 'stone', v: 1, sign: [11, 0], shape: greatStone('<-gOPh12=>', '<-12oo12=>', 8) }),
  seat({ name: '경비 초소', w: 11, door: 4, pack: 'stone', v: 1, sign: [6, 0], shape: greatStone('<-gOPhoo=>', '<-12oo12=>', 3) }),
  seat({ name: '농가', w: 11, door: 4, pack: 'thatch', v: 1, shape: greatThatch('<-gOPh12=>', '<-12oo12=>') }),
  seat({ name: '남문 농가', w: 11, door: 4, pack: 'thatch', v: 1, shape: greatThatch('<-gOPhoo=>', '<-12oo12=>') }),
  seat({ name: '과수원지기 집', w: 11, door: 4, pack: 'thatch', v: 1, shape: greatThatch('<-gOPh12=>', '<-oo12oo=>') }),
];
/** 성 밖 집: 바이킹 영지의 회관(뒤채와 앞채)과 집 다섯, 남문 밖 나무꾼 집. deep = 문 줄 위로 막힌 줄 수 */
export const WILD_HOUSES: readonly (ManaHouse & { deep?: number })[] = [
  { name: '바이킹 회관 뒤채', x: 37, y: 23, w: 31, door: 15, deep: 3, pack: 'timber', v: 2, shape: (b) => { b.walls('<-o12oI12oIooooooooIo12Io12o=>'); b.chimney(5, -14); b.chimney(25, -14); b.side(0, 31, -2, 11); b.dormer(6, -2); b.dormer(25, -2); } },
  { name: '바이킹 회관', x: 48, y: 28, w: 9, door: 4, deep: 5, pack: 'timber', v: 2, shape: (b) => { b.walls('<-gOPh=>'); b.walls('<-1212=>', 1); b.side(0, 9, -4, 4); b.front(5, -4, 2, 3); } },
  { name: '바이킹 이층집', x: 18, y: 27, w: 7, door: 3, pack: 'timber', v: 3, shape: (b) => { b.walls('(gOPh)'); b.walls('<-oo=>', 1); b.side(0, 7, -4, 4); b.front(4, -4, 2, 2); } },
  { name: '바이킹 작은 초가', x: 28, y: 40, w: 9, door: 4, deep: 2, pack: 'thatch', v: 2, shape: (b) => { b.walls('<-eDEf=>'); b.chimney(7, -7); b.side(0, 9, -2, 4); } },
  { name: '바이킹 긴 초가', x: 18, y: 56, w: 7, door: 3, pack: 'thatch', v: 3, shape: (b) => { b.walls('(eDEf)'); b.side(0, 7, -2, 4); b.front(4, -2, 2, 3); } },
  { name: '바이킹 돌지붕 집', x: 31, y: 60, w: 9, door: 4, deep: 2, pack: 'timber', v: 3, shape: (b) => { b.walls('<-eDEf=>'); b.chimney(2, -7); b.side(0, 9, -2, 4); b.dormer(6, -2); } },
  { name: '바이킹 십자집 뒤채', x: 60, y: 49, w: 17, door: 8, deep: 2, pack: 'timber', v: 1, shape: (b) => { b.walls('<-12oooooooo12=>'); b.chimney(3, -9); b.side(0, 17, -2, 6); } },
  { name: '바이킹 십자집', x: 65, y: 53, w: 7, door: 3, deep: 5, pack: 'timber', v: 1, shape: (b) => { b.walls('(eDEf)'); b.side(0, 7, -2, 4); b.front(4, -2, 2, 3); } },
  { name: '나무꾼 집', x: 188, y: 207, w: 9, door: 3, deep: 3, pack: 'thatch', v: 3, shape: (b) => { b.walls('(eDEfo=>'); b.chimney(7, -7); b.side(0, 9, -2, 4); b.dormer(4, -2); } },
];
/** 남문 밖 새터에 게임 중에 서는 이주민 집 (village/construction.ts). 터는 7×6칸이고 문은 가운데다. 지을 때마다 번갈아 쓴다 */
export const LOT_HOUSES: readonly ManaHouse[] = [
  { name: '새집', x: 0, y: 0, w: 7, door: 3, pack: 'thatch', v: 1, shape: (b) => { b.walls('(eDEf)'); b.chimney(1, -7); b.side(0, 7, -2, 4); b.dormer(5, -2); } },
  { name: '새집', x: 0, y: 0, w: 7, door: 3, pack: 'timber', v: 1, shape: (b) => { b.walls('(eDEf)'); b.chimney(5, -7); b.side(0, 7, -2, 4); } },
];
export interface HousePlan { rows: number; parts: readonly Part[]; windows: readonly (readonly [number, number])[]; ground: string; filled: ReadonlySet<number> }
const plans = new Map<ManaHouse, HousePlan>();
/** 설계도대로 쌓은 집. rows = 그림 줄 수, 조각과 창은 그림 왼쪽 위에서 센 칸, filled = 그림이 있는 칸 (x + y × 64) */
export function housePlan(h: ManaHouse): HousePlan {
  const known = plans.get(h);
  if (known) return known;
  const b = new Builder(h.w);
  h.shape(b);
  // 가게 표지는 문 오른쪽 벽 위, 처마 아래에 단다
  if (h.sign) b.put(...h.sign, 1, 1, h.door + 2 < h.w - 1 ? h.door + 2 : h.door - 1, -2, GOODS);
  const rows = -Math.min(...b.parts.map((p) => p[6]));
  const parts = b.parts.map(([f, sx, sy, w, hh, dx, dy]) => [f, sx, sy, w, hh, dx, dy + rows] as const);
  const filled = new Set<number>();
  for (const [, , , w, hh, dx, dy] of parts) for (let y = Math.floor(dy); y < dy + hh; y++) for (let x = Math.floor(dx); x < dx + w; x++) filled.add(x + y * 64);
  const plan = { rows, parts, windows: b.windows.map(([x, y]) => [x, y + rows] as const), ground: b.ground, filled };
  plans.set(h, plan);
  return plan;
}

// ───────── 큰 건물 ─────────
const KEEP = 'Fortified Keep 1.3/fortified keep, exterior v01';
const CASTLE = 'Iconic Castle 2.0/extras/mockup 01';
const GARDEN = 'Royal Garden 1.1/royal sheets/royal garden v01';
const BRIDGE = 'Bridges & More 2.2/bridges & more v1';
/** 시트의 sw×sh칸 무늬로 네모를 채운다 */
function fill(file: string, [sx, sy, sw, sh]: readonly [number, number, number, number], x: number, y: number, w: number, h: number): Part[] {
  const out: Part[] = [];
  for (let b = 0; b < h; b += sh) for (let a = 0; a < w; a += sw) out.push([file, sx, sy, Math.min(sw, w - a), Math.min(sh, h - b), x + a, y + b]);
  return out;
}
/** 두꺼운 성벽 (7줄): 뒤 성가퀴, 그 안쪽 면, 나무 순찰길 두 줄, 앞 성가퀴와 앞면. 양 끝에는 탑으로 오르는 나무 계단을 놓는다 */
function rampart(w: number): Part[] {
  const out: Part[] = [
    ...fill(KEEP, [7, 0, 1, 2], 0, 0, w, 2), ...fill(KEEP, [6, 13, 1, 1], 0, 2, w, 2),
  ];
  // 앞면은 두 가지 돌을 섞어 같은 무늬가 줄지어 보이지 않게 한다. 맨 아래 줄은 그늘진 밑돌
  [0, 1, 3].forEach((row, y) => { for (let x = 0; x < w; x++) out.push((x * 5 + y * 3) % 7 < 3 ? [KEEP, 14, 12 + row, 1, 1, x, 4 + y] : [KEEP, 7, 7 + row, 1, 1, x, 4 + y]); });
  for (const [x, dir] of [[1, 1], [w - 2, -1]]) for (const [col, top] of [[0, 1], [1, 2]]) for (let y = top; y < 4; y++) out.push([KEEP, 5, y === top ? 11 : 12, 1, 1, x + col * dir, y, dir < 0]);
  out.push(...fill(KEEP, [7, 4, 1, 1], 0, 3, w, 1));
  for (let x = 4; x < w - 3; x += 7) out.push([KEEP, 9, 12, 1, 2, x, 4]);
  return out;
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
  out.push(...fill(KEEP, [7, 3, 1, 1], x + 1, top, mid, 1)); // 앞 성가퀴 틈으로 땅이 아니라 탑 바닥이 보이게
  for (const sy of [4, 5, 6]) row(sy, top + sy - 4, true);
  for (let dy = top + 3; dy < y + h; dy++) row(dy >= y + h - 2 ? 10 + dy - (y + h - 2) : 8 + ((dy - top) % 2), dy, false);
  // 넓은 채는 같은 돌이 줄지어 보이지 않게 가운데를 성벽 돌로 덮는다
  if (mid > 5) out.push(...fill(KEEP, [13, 12, 2, 2], x + 2, top + 3, mid - 2, y + h - 2 - top - 3), ...fill(KEEP, [13, 14, 2, 2], x + 2, y + h - 2, mid - 2, 2));
  return out;
}
/** 성채 견본(Fortified Keep의 header map, 50×16칸)을 그린 것: 뜰을 두른 성문과 순찰길 달린 성벽 */
const SAMPLE_KEEP = '@keep';
const keep = (sx: number, sy: number, w: number, h: number, dx: number, dy: number): Part => [SAMPLE_KEEP, sx, sy, w, h, dx, dy];
/** 성문 탑 사이로 보이는 순찰길 (rampart 가운데 토막의 위 다섯 줄) */
const rampTop = (x: number, y: number, w: number): Part[] => rampart(28).filter(([, sx, , , ph, dx, dy]) => !(sx === 9 && ph === 2) /* 반만 보일 화살 구멍 */ && dy < 5 && dx >= 4 && dx < 4 + w).map(([f, sx, sy, pw, h, dx, dy, flip]) => [f, sx, sy, pw, h, x + dx - 4, y + dy, flip]);
/** 앞뜰 바닥을 비운 견본 */
const bareKeep = (...at: Parameters<typeof keep>): Part => { const [, ...rest] = keep(...at); return ['@keepBare', ...rest]; };
/** 마을 회관. 그림 왼쪽 위 = 칸 (113, 46), 50×32칸: 뒤 성벽과 탑 넷, 앞은 견본의 성문. 앞뜰은 비워 두어 게임의 돌길이 보인다.
 *  탑은 tower()의 몸통(w - 2칸)이 아래 벽 너비와 꼭 맞아야 이음새가 벌어지지 않는다: 옆 성벽 4칸, 성문 탑 5칸 */
const hall: Part[] = [
  ...fill(SAMPLE_KEEP, [21, 10, 8, 4], 11, 8, 26, 9),
  ...rampart(27).map(([f, sx, sy, w, h, dx, dy, flip]): Part => [f, sx, sy, w, h, dx + 11, dy + 2, flip]),
  ...tower(7, 0, 6, 1, 7), ...tower(36, 0, 6, 1, 7),
  ...Array.from({ length: 9 }, (_, k) => [keep(8, 1, 4, 1, 8, 7 + k), keep(37, 1, 4, 1, 37, 7 + k)]).flat(),
  ...rampTop(12, 11, 3), ...rampTop(20, 11, 9), ...rampTop(34, 11, 3),
  ...tower(14, 9, 7, 2, 7), ...tower(28, 9, 7, 2, 7),
  bareKeep(8, 0, 33, 5.625, 8, 16), bareKeep(0, 5.625, 50, 8.375, 0, 21.625), bareKeep(8, 14, 4, 2, 8, 30), bareKeep(37, 14, 4, 2, 37, 30),
];
const FULL_STRIP = keep(0, 5.625, 4, 8.375, 0, 0);
/** 회관 양옆 북쪽 성벽 41칸 (나무 순찰길이 난 견본 그대로) */
const northWall: Part[] = Array.from({ length: 11 }, (_, k): Part => [SAMPLE_KEEP, 0, 5.625, Math.min(4, 41 - k * 4), FULL_STRIP[4], k * 4, 0.625]);
/** 남문. 그림 왼쪽 위 = 칸 (127, 174), 21×14칸: 회관 성문과 같은 탑 둘과 문루. 안뜰은 비워 두어 게임의 돌길이 보인다 */
const gate: Part[] = [
  // 두 탑을 잇는 성벽 윗길: 뒤 성가퀴 두 줄과 탑과 같은 돌바닥. 탑 밑으로 반 칸씩 들어가게 먼저 깐다
  ...fill(KEEP, [7, 0, 1, 2], 6, 2, 9, 2), ...fill(KEEP, [7, 2, 1, 1], 6, 4, 9, 1), ...fill(KEEP, [7, 3, 1, 1], 6, 5, 9, 2),
  ...tower(0, 0, 7, 2, 7), ...tower(14, 0, 7, 2, 7),
  ...fill(KEEP, [7, 4, 1, 1], 6, 6, 9, 1), // 문루 위 성가퀴
  bareKeep(15, 0, 19, 7, 1, 7),
];
/** 마법사 저택: 팩의 완성본에서 양 날개의 빈 벽 한 칸씩을 들어내 지도 너비에 맞춘다 */
const manor: Part[] = [
  [CASTLE, 14 / 16, 8 / 16, 108 / 16, 30.5, 0, 0], [CASTLE, 138 / 16, 8 / 16, 266 / 16, 30.5, 108 / 16, 0], [CASTLE, 420 / 16, 8 / 16, 108 / 16, 30.5, 374 / 16, 0],
];
/** 광장 큰 분수대: 물 담은 돌 못 8×7칸과 네 귀퉁이 화분. 가운데 물줄기는 FOUNTAIN이 따로 그린다 */
const basin: Part[] = [
  ...fill('Summer Forest 4.3/summer sheets/summer forest wang tiles', [7, 8, 1, 1], 3, 2, 6, 5),
  ...Array.from({ length: 8 }, (_, k): Part[] => { const c = k === 0 ? 10 : k === 7 ? 13 : 11 + (k % 2); return [[GARDEN, c, 0, 1, 1, k + 2, 1], [GARDEN, c, 3, 1, 1, k + 2, 6], [GARDEN, c, 5, 1, 1, k + 2, 7]]; }).flat(),
  ...[2, 3, 4, 5].flatMap((y): Part[] => [[GARDEN, 10, 1, 1, 1, 2, y], [GARDEN, 13, 1, 1, 1, 9, y]]),
  ...[0, 10].flatMap((x): Part[] => [[GARDEN, 23, 6, 2, 4, x, 0], [GARDEN, 23, 6, 2, 4, x, 5]]),
];
/** 꽃밭 하나 7×7칸: 생울타리 둘레와 덤불 넷 */
const garden: Part[] = [
  [GARDEN, 6, 0.5, 1, 1, 0, 0], ...fill(GARDEN, [7, 0.5, 1, 1], 1, 0, 5, 1), [GARDEN, 9, 0.5, 1, 1, 6, 0],
  ...[1, 2, 3, 4].flatMap((k): Part[] => [[GARDEN, 6, 2, 1, 1, 0, k], [GARDEN, 9, 2, 1, 1, 6, k]]),
  ...([[23, 0], [21, 2], [23, 4], [23, 2]] as const).map(([sx, sy], k): Part => [GARDEN, sx, sy, 2, 2, 1.5 + (k % 2) * 2, 1 + (k >> 1) * 1.6]),
  [GARDEN, 6, 3, 1, 2, 0, 5], ...fill(GARDEN, [7, 3, 1, 2], 1, 5, 5, 2), [GARDEN, 9, 3, 1, 2, 6, 5],
];
const FENCE_WALL = 'Fences & Walls 3.1/high stone wall 32x96', FENCE_GATE = 'Fences & Walls 3.1/high stone wall gate 64x64';
/** 저택 돌담 조각: 가로로 선 담(높이 3칸), 세로로 뻗은 담 윗면, 기둥, 꺾이는 모서리 */
const wallRun = (x: number, y: number, w: number): Part[] => fill(FENCE_WALL, [0, 3, 2, 3], x, y, w, 3);
const wallSide = (h: number): Part[] => fill(FENCE_WALL, [6.5, 3, 1, 3], 0, 0, 1, h);
const wallPost = (x: number, y: number): Part => [FENCE_WALL, 1, 8, 1, 4, x, y];
const wallTurn = (x: number, y: number): Part => [FENCE_WALL, 4.5, 3, 1, 3, x, y];

// ───────── 견본 집 ─────────
/** 견본 집: 그림 크기(점)와 문 가운데(칸). glow = 밤에 불 켜지는 창 (그림 왼쪽 위에서 센 칸), feet = 땅에 닿는 줄이 다른 세로 띠 */
interface Sample { size: readonly [w: number, h: number]; door: number; glow?: readonly (readonly [number, number])[]; feet?: Big['feet'] }
export const SAMPLES: Readonly<Record<string, Sample>> = {
  h1: { size: [70, 128], door: 2.16 }, h2: { size: [90, 167], door: 3.34, glow: [[1.9, 8.1]] }, h3: { size: [118, 183], door: 3.34, glow: [[1.8, 9]] },
  h4: { size: [128, 183], door: 5.03, glow: [[2.5, 7], [2.5, 9]] }, h5: { size: [160, 215], door: 6, glow: [[3.4, 8], [3, 9.9]] },
  h6: { size: [140, 247], door: 4.34, glow: [[1.8, 13], [6.8, 13], [2.8, 11], [5.8, 11]] },
  h7: { size: [352, 327], door: 6.97, glow: [[2.5, 18], [5.4, 16], [8.5, 16], [12.4, 10]], feet: [[11, 18, 2], [18, 22, 5]] },
  // 여관: 문이 맨 아랫줄보다 일곱 줄 위다. 왼쪽 마구간, 가운데 문, 오른쪽 팔각 방이 저마다 다른 줄에서 땅에 닿는다
  h9: { size: [468, 621], door: 16.3, glow: [[5.7, 28.9], [10.6, 28.9], [13.7, 23.1], [14.8, 26.9], [17.7, 26.9], [18.9, 29], [24.2, 34], [9.6, 34]], feet: [[0, 4, 13], [12, 20, 7], [20, 30, 2]] },
  st: { size: [232, 208], door: 7.2 }, coopL: { size: [80, 100], door: 1.47 }, coopW: { size: [112, 68], door: 3.47 },
};
const sampleOf = (art: string) => SAMPLES[art.replace('ruin-', '').slice(0, 2)];
/** 견본 집 하나를 문 칸 가운데에 문이 오게 세운다. 그림은 칸 아래에 맞춘다 */
function sampleBig(name: string, art: string, left: number, foot: number, door?: readonly [number, number]): Big {
  const { size: [pw, ph], glow, feet } = sampleOf(art), w = Math.ceil(pw / 16), h = Math.ceil(ph / 16), drop = h - ph / 16;
  return { name, art, w, h, at: [[left, foot + 1 - h]], parts: [[`@${art}`, 0, 0, pw / 16, ph / 16, 0, drop]], solid: [0, 0, w, h], door, glow: art.startsWith('ruin') ? undefined : glow?.map(([x, y]) => [x, y + drop] as const), feet, snowRows: h, eaves: h - 6 };
}

const WORLD = 'The World Tree 1.0a/the world tree, exteriors v01';
/** 속이 빈 거대한 나무의 우듬지: 잎 뭉치를 타원 안에 겹쳐 쌓는다 (가장자리부터 가운데로) */
function crown(cx: number, cy: number, rx: number, ry: number): Part[] {
  const out: Part[] = [];
  for (const k of [1, 0.62, 0.25]) {
    const n = Math.max(3, Math.round((rx + ry) * k * 1.8));
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * 2 * Math.PI) / n; const x = cx + Math.cos(a) * rx * k - 2.5, y = cy + Math.sin(a) * ry * k - 2.5; out.push([WORLD, 30, 19, 3, 5, x + 1, y], [WORLD, 29, 20, 5, 3, x, y + 1]); } // 네 귀퉁이 칸은 다른 조각이라 뺀다
  }
  return out;
}
/** 거대한 나무의 밑동 벽: 너비 w칸, 높이 h칸 */
function bark(x: number, y: number, w: number, h: number): Part[] {
  const out: Part[] = [];
  for (let b = 0; b < h; b += 3) {
    const hh = Math.min(3, h - b);
    for (let a = 1; a < w - 1; a += 4) out.push([WORLD, 45, 19, Math.min(4, w - 1 - a), hh, x + a, y + b]);
    out.push([WORLD, 44, 19, 1, hh, x, y + b], [WORLD, 50, 19, 1, hh, x + w - 1, y + b]);
  }
  return out;
}
const CABIN = 'Timber Roof Home 4.2b/home exteriors, timber roof v1';
/** 고원 나무집: 거대한 나무 속을 파서 만든 집. 버섯이 처마와 발코니가 된다 */
const treehouse: Part[] = [
  ...bark(5, 11, 9, 9), ...bark(1, 18, 17, 8), ...crown(9.5, 7.5, 7, 5.2),
  [WORLD, 57, 11, 7, 5, 0, 15.6], [WORLD, 57, 11, 7, 5, 12, 15.6, true], [WORLD, 49.6, 0.2, 9.8, 5.6, 4.6, 14.4],
  ...[2, 13].map((x): Part => [CABIN, 11, 25, 2, 2, x + 0.5, 22]), [CABIN, 23, 25, 2, 2, 6.5, 24], [CABIN, 11, 25, 2, 2, 8.5, 20.4], [CABIN, 23, 28, 2, 0.01, 6.5, 25.9],
];
/** 요정의 심연에 선 세계수 */
const worldTree: Part[] = [
  ...bark(6, 14, 11, 13), [WORLD, 30, 13, 3, 2, 0, 23], [WORLD, 30, 15, 9, 3, 0, 25], [WORLD, 46, 13, 3, 2, 20, 23], [WORLD, 40, 15, 9, 3, 14, 25], ...crown(11.5, 9, 9, 6.4),
  [WORLD, 49, 6, 6, 4.6, 3, 17], [WORLD, 55, 6, 8.6, 5, 11, 18.4], [WORLD, 9, 22, 2, 4, 9.5, 23], [WORLD, 12, 22, 2, 4, 11.5, 23],
];
/**
 * 통째로 한 장인 큰 건물. at = 왼쪽 위 칸, solid = 그림이 덮는 네모 (막는 칸은 scripts/place-mana-town.mjs가 그림의 투명하지 않은 칸에서 정한다), door = 문 칸,
 * open = 그림 위로 걸어 다니는 네모 (그림 안 칸), glow = 밤에 불 켜지는 창 (그림 안 칸), snowRows = 눈 덮는 지붕이 끝나는 줄, eaves = 그림자를 넣지 않는 위쪽 줄 수,
 * art = 그림 이름 (없으면 name. 같은 견본을 여러 집이 나눠 쓴다)
 * 앞뒤 순서는 그림 맨 아랫줄이 기준이고, 사람이 설 수 있는 칸 둘레는 render/standRows.ts가 실제 밑동 줄로 낮춘다. feet = 다른 줄에서 땅에 닿는 세로 띠 [왼칸, 오른칸(빼고), 맨 아랫줄에서 위로 몇 줄],
 * depth 'floor' = 늘 사람 밑에 깔리는 바닥, 'rows' = 위에서 내려다본 세로 담이라 줄마다 제 줄이 기준
 */
export interface Big { name: string; /** 땅에 그늘을 드리우는 네모들 (그림 안 칸). 없으면 solid 전체. 뜰이 트인 회관은 뜰이 통째로 어두워지지 않게 따로 적는다 */ shade?: readonly (readonly [number, number, number, number])[]; art?: string; w: number; h: number; at: readonly (readonly [x: number, y: number])[]; parts: readonly Part[]; solid: readonly [x: number, y: number, w: number, h: number]; open?: readonly (readonly [x: number, y: number, w: number, h: number])[]; door?: readonly [number, number]; glow?: readonly (readonly [number, number])[]; snowRows?: number; eaves?: number; feet?: readonly (readonly [from: number, to: number, up: number])[]; depth?: 'floor' | 'rows' }
export const bigFile = (b: Big) => `big-${b.art ?? b.name}`;
export const BIGS: readonly Big[] = [
  // 바닥에 깔리는 것
  { name: 'stoneBridge', w: 7, h: 4, at: [[171.3125, 124.5]], parts: [[BRIDGE, 13, 0, 7, 4, 0, 0]], solid: [0, 0, 7, 4], open: [[0, 0, 7, 4]], depth: 'floor' },
  { name: 'judgeStage', w: 6, h: 7, at: [[JUDGE_STAGE[0], JUDGE_STAGE[1]]], parts: [[BRIDGE, 6, 4, 6, 2, 0, 0.375], [BRIDGE, 6, 4, 6, 4, 0, 2.1875]], solid: [0, 0, 6, 6], open: [[0, 0, 6, 7]], depth: 'floor' },
  { name: 'viewDeck', w: 10, h: 4, at: [[VIEW_DECK[0], VIEW_DECK[1]]], parts: [[BRIDGE, 6, 4, 5, 4, 0, 0], [BRIDGE, 7, 4, 5, 4, 5, 0]], solid: [0, 0, 10, 2], open: [[0, 0, 10, 4]], depth: 'floor' },
  { name: 'magicCircle', w: 13, h: 13, at: [[MAGIC_CIRCLE.x - 6.5, MAGIC_CIRCLE.y - 6.5]], parts: [['@magicCircle', 0, 0, 13, 13, 0, 0]], solid: [0, 0, 13, 13], open: [[0, 0, 13, 13]], depth: 'floor' },
  { name: 'pier', w: 4, h: 6, at: [[181, 143]], parts: [[BRIDGE, 1.5, 4, 4, 3, 0, 0], [BRIDGE, 1.5, 4, 4, 3, 0, 3]], solid: [0, 0, 4, 6], open: [[0, 0, 4, 6]], depth: 'floor' },
  // 성벽
  { name: 'northWall', w: 41, h: 9, at: [[72, 67], [163, 67]], parts: northWall, solid: [0, 0, 41, 9] },
  { name: 'southWest', w: 56, h: 7, at: [[72, 177]], parts: rampart(56), solid: [0, 0, 56, 7] },
  { name: 'southEast', w: 57, h: 7, at: [[147, 177]], parts: rampart(57), solid: [0, 0, 57, 7] },
  // 옆 성벽 위에 선 탑은 앞면이 성벽에 가려 윗부분만 보인다
  { name: 'sideTower', w: 5, h: 7, at: [[68, 67], [203, 67], [68, 102], [203, 102], [68, 138], [203, 138]], parts: tower(0, 0, 5, 1, 7), solid: [0, 0, 5, 7] },
  { name: 'southTower', w: 5, h: 11, at: [[68, 174], [99, 175], [175, 175], [203, 174]], parts: tower(0, 0, 5, 1, 11), solid: [0, 0, 5, 11] },
  // 옆 성벽 한 줄: 양쪽 성가퀴와 돌 순찰길. 자리는 SIDE_WALLS가 정한다
  { name: 'sideWall', w: 3, h: 1, at: [], parts: [[KEEP, 7, 3, 1, 1, 0, 0], [KEEP, 7, 3, 1, 1, 1, 0], [KEEP, 7, 3, 1, 1, 2, 0], [KEEP, 10, 6, 1, 1, 0, 0], [KEEP, 11, 6, 1, 1, 2, 0]], solid: [0, 0, 3, 1] },
  // 남문: 성문 아래 세 칸이 길이고 지나는 사람은 문루에 가린다
  { name: 'gate', w: 21, h: 14, at: [[127, 174]], parts: gate, solid: [1, 0, 19, 14], open: [[7, 0, 7, 2], [9, 2, 3, 12], [6, 13, 9, 1]], feet: [[6, 15, 2]], shade: [[1, 0, 5, 7], [15, 0, 5, 7], [6, 2, 9, 5], [1, 7, 19, 7]] },
  { name: 'hall', w: 50, h: 32, at: [[113, 46]], parts: hall, solid: [0, 0, 50, 32], open: [[13, 21, 2, 11], [15, 23, 19, 9], [20, 21, 9, 2], [34, 21, 2, 11]], door: doorOf('마을 회관'), feet: [[0, 8, 2], [12, 37, 11], [41, 50, 2]], eaves: 12, shade: [[8, 12, 33, 9], [15, 21, 5, 2], [29, 21, 5, 2], [0, 22, 8, 8], [8, 21, 4, 10], [37, 21, 4, 10], [41, 22, 9, 8]] },
  // 마법사 저택과 돌담
  { name: 'manor', w: 31, h: 31, at: [[171.4375, 78.5]], parts: manor, solid: [1, 0, 29, 31], door: doorOf('마법사 저택'), glow: [[7.6, 25], [9.6, 25], [20.6, 25], [22.6, 25], [15, 11.5]], feet: [[15, 16, 1]], eaves: 14 },
  { name: 'manorBack', w: 33, h: 3, at: [[170.875, 78.1875]], parts: [...wallRun(1, 0, 31), wallTurn(0, 0), wallTurn(31.6875, 0)], solid: [0, 0, 33, 3] },
  { name: 'manorSide', w: 1, h: 24, at: [[170.875, 81.1875], [202.5625, 81.1875]], parts: wallSide(24), solid: [0, 0, 1, 24], depth: 'rows' },
  { name: 'manorFrontL', w: 8, h: 4, at: [[170.875, 103.6875]], parts: [...wallRun(1, 1, 5.6875), wallPost(0, 0), wallTurn(6.6875, 1)], solid: [0, 0, 8, 4] },
  { name: 'manorFrontR', w: 8, h: 4, at: [[195.5625, 103.6875]], parts: [...wallRun(1, 1, 6), wallPost(7, 0), wallTurn(0, 1)], solid: [0, 0, 8, 4] },
  { name: 'manorLane', w: 1, h: 15, at: [[177.5625, 107.6875], [195.5625, 107.6875]], parts: wallSide(15), solid: [0, 0, 1, 15], depth: 'rows' },
  { name: 'manorGate', w: 19, h: 4, at: [[177.5625, 121.5]], parts: [...wallRun(1, 1, 6.4375), ...wallRun(11.4375, 1, 6.5625), wallPost(0, 0), wallPost(18, 0), [FENCE_GATE, 12, 0, 4, 4, 7.4375, 0]], solid: [0, 0, 19, 4], open: [[8, 0, 3, 4]] },
  // 광장
  { name: 'basin', w: 12, h: 9, at: [[132, 117]], parts: basin, solid: [0, 0, 12, 9] },
  { name: 'garden', w: 7, h: 7, at: [[120, 134]], parts: garden, solid: [0, 0, 7, 7] },
  ...PLAN_HOUSES.map((h) => sampleBig(h.name, h.art, h.door[0] + 0.5 - sampleOf(h.art).door, h.foot ?? h.door[1], h.door)),
  ...SHEDS.map((s) => sampleBig(`헛간 ${s.art}`, s.art, s.x, s.y)),
  // 성 밖
  { name: 'treehouse', w: 19, h: 26, at: [[17, 177]], parts: treehouse, solid: [1, 19, 18, 7], door: [24, 202], glow: [[3.5, 23], [14.5, 23], [9.5, 21.4]], snowRows: 15, eaves: 7 },
  { name: 'worldTree', w: 23, h: 28, at: [[231, 5]], parts: worldTree, solid: [2, 22, 19, 5], snowRows: 18, eaves: 5 },
];
/** 동·서 옆 성벽 (세 칸 너비): 위에서 본 순찰길과 양쪽 성가퀴. 줄마다 제 줄을 앞뒤 기준으로 쓴다 */
export const SIDE_WALLS = [{ x: 69, w: 3, y0: 74, y1: 177 }, { x: 204, w: 3, y0: 74, y1: 177 }] as const;
/** 두 칸짜리 팻말 자리 (왼쪽 위 칸)와 판자 종류. 가게 영업시간 팻말, 말 우리 팻말, 광장 게시판이다 */
export const BOARDS: readonly (readonly [x: number, y: number, kind: 'hours' | 'notice'])[] = [
  ...PLAN_MARKS.filter(([, type]) => type === 'board').map(([, , [x, y]]) => [x, y - 1, 'notice'] as const), ...PLAN_MARKS.filter(([, type]) => type === 'stable').map(([, , [x, y]]) => [x, y - 1, 'hours'] as const), ...PLAN_HOURS.map(([, [x, y]]) => [x, y - 1, 'hours'] as const),
];
/** 광장 분수대 가운데의 물줄기: 네 칸 너비 자리 가운데에 세 칸 너비 분수 */
export const FOUNTAIN = { x: 136, y: 120, w: 4, h: 3, /** 못 그림의 맨 아랫줄 */ base: 125 } as const;
/** 광장에서 돌판을 까는 자리 */
export const PLAZA = { x: PLAN_PLAZA[0], y: PLAN_PLAZA[1], w: PLAN_PLAZA[2], h: PLAN_PLAZA[3] } as const;
/** 방앗간 물레바퀴: 개울에 잠긴 왼쪽 위 칸과 그림 한 장 크기(칸)·장 수 */
export const WHEEL = { x: 172.4, y: 119.8, size: 4, frames: 4, sheet: ['Mill & Bakery/mill and bakery', 0, 12] } as const;
/** 폭포 자리와 너비 */
export const FALL = { x: WATERFALL[0], y: WATERFALL[1], w: FALL_W } as const;
/** 새 그림을 입히는 땅: 성벽 안쪽과 그 북쪽 회관 (x, y, 너비, 높이) */
export const TOWN_GROUND = [[69, 67, 138, 118], [120, 46, 35, 21]] as const;
/** 축사 터 너비 (livestock.ts BARN_SIZES, map.ts BARN_LOTS)와 견본: 닭장 둘과 노란 지붕 마구간 */
export const BARN_ART = { 5: 'coopL', 7: 'coopW', 15: 'stv4' } as const;
export const BARN_WIDTHS = [5, 7, 15] as const;
/** 게임이 불러오는 mana-seed/place/ 그림 이름. 배포 검사(scripts/check-plaza-assets.mjs)도 이 목록을 본다 */
export const PLACE_FILES: readonly string[] = ['place', 'wheel', 'weather', 'horses', 'lake', 'beasts', 'ui', 'icons', 'font', ...[...new Set([...MANA_HOUSES.map((_, k) => `house${k}`), ...WILD_HOUSES.map((_, k) => `wild${k}`), ...LOT_HOUSES.map((_, k) => `lot${k}`), ...BARN_WIDTHS.map((n) => `barn${n}`), ...BIGS.map(bigFile)])].flatMap((n) => [n, `${n}-snow`])];
