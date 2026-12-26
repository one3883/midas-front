// Mana Seed 시험판의 성 안 자료: 어느 건물을 무슨 팩으로 짓는지, 성벽·성채·저택·정원을 어떤 조각으로 쌓는지.
// manaPlace.ts처럼 순수 자료와 계산만 둔다. 묶는 스크립트(scripts/pack-mana.mjs)가 그림을 만들고 게임(render/mana.ts)이 세운다.
// 지도 칸 자리는 그대로고 그림만 얹는다. 칸은 모두 야외 지도 좌표다.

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
/** 첫 집은 늘 주인공 집이다 (방 안 그림이 이 집을 쓴다). 정거장 숙소와 현자의 집은 아래 BIGS에 있다 */
export const MANA_HOUSES: readonly ManaHouse[] = [
  // 살림집
  { name: '주인공 집', x: 178, y: 153, w: 7, door: 2, pack: 'thatch', v: 1, shape: (b) => { b.walls('gDEf=>'); b.chimney(5, -7); b.side(0, 7, -2, 4, [3]); } },
  { name: '골목 동쪽 집', x: 157, y: 151, w: 11, door: 5, pack: 'half', v: 1, shape: (b) => { b.walls('<-oeDEfo=>'); b.chimney(6, -7); b.side(0, 11, -2, 4, [3, 9]); } },
  { name: '강둑집', x: 160, y: 163, w: 8, door: 2, pack: 'timber', v: 1, shape: (b) => { b.walls('gDEfo=>'); b.flat(5, 8, -2, 4); b.chimney(4, -8); b.side(0, 5, -2, 5); } },
  { name: '낚시꾼의 집', x: 191, y: 158, w: 9, door: 4, pack: 'stone', v: 1, shape: (b) => { b.walls('<-eDEf=>'); b.side(0, 9, -2); b.front(5, -2, 2, 1); } },
  { name: '목수의 집', x: 104, y: 126, w: 9, door: 5, pack: 'timber', v: 3, shape: (b) => { b.walls('<-oeDEf)'); b.flat(0, 3, -2, 4); b.side(3, 9, -2, 5); b.dormer(6, -2); } },
  { name: '부모님 집', x: 105, y: 137, w: 9, door: 4, pack: 'thatch', v: 1, shape: (b) => { b.walls('<-eDEf=>'); b.side(0, 9, -2); b.dormer(7, -2); b.sideStack(8); } },
  { name: '농가', x: 120, y: 143, w: 11, door: 5, pack: 'thatch', v: 3, shape: (b) => { b.walls('<-oeDEfo=>'); b.side(7, 11, -2, 3); b.chimney(5, -8); b.side(0, 8, -2, 5); b.dormer(3, -2); } },
  { name: '골목 서쪽 집', x: 104, y: 152, w: 11, door: 6, pack: 'half', v: 3, shape: (b) => { b.walls('<-34eDEf=>'); b.chimney(10, -7); b.side(0, 11, -2, 4, [7]); b.dormer(3, -2); } },
  { name: '재봉사 집', x: 133, y: 152, w: 9, door: 4, pack: 'half', v: 1, shape: (b) => { b.walls('<-eDEf=>'); b.attic(0, 9, -2, []); b.flat(0, 9, -3, 4); b.front(5, -2, 2, 1); } },
  { name: '남문 농가', x: 119, y: 154, w: 9, door: 5, pack: 'thatch', v: 2, shape: (b) => { b.walls('<-oeDEf)'); b.chimney(1, -7); b.side(0, 9, -2); b.front(6, -2, 1, 2); } },
  { name: '약초꾼의 집', x: 104, y: 163, w: 9, door: 4, pack: 'timber', v: 3, shape: (b) => { b.walls('<-eDEf=>'); b.chimney(2, -8); b.side(0, 9, -2, 5); b.dormer(5, -2); } },
  { name: '창고지기의 집', x: 134, y: 165, w: 10, door: 5, pack: 'timber', v: 2, shape: (b) => { b.walls('(b3eDEf=>'); b.flat(0, 3, -2, 4); b.chimney(9, -7); b.side(3, 10, -2, 4, [6]); } },
  // 두 층 집
  { name: '철의 기사 집', x: 119, y: 119, w: 11, door: 5, pack: 'stone', v: 3, shape: (b) => { b.walls('<-oeDEfo=>'); b.walls('<-5gOPh6=>', 1); b.side(0, 11, -4); b.front(3, -4, 1, 1); b.front(9, -4, 1, 1); } },
  { name: '과수원지기 집', x: 134, y: 140, w: 11, door: 5, pack: 'half', v: 2, shape: (b) => { b.walls('<-eDEf=>', 0, 2); b.bracket(1, 10); b.walls('[o12xy12o]', 1); b.chimney(6, -9); b.side(0, 11, -4); b.dormer(3, -4); b.dormer(9, -4); } },
  { name: '남쪽 이층집', x: 152, y: 136, w: 11, door: 5, pack: 'half', v: 4, shape: (b) => { b.walls('<-oeDEfo=>'); b.walls('<-1234oo=>', 1); b.chimney(2, -9); b.side(0, 11, -4); b.front(9, -4, 2, 1); } },
  // 가게와 일터
  { name: '의원', x: 104, y: 92, w: 9, door: 5, pack: 'half', v: 2, sign: [9, 0], shape: (b) => { b.walls('<-oeDEf)'); b.chimney(8, -7); b.side(0, 9, -2); b.front(3, -2, 2, 1); } },
  { name: '경비 초소', x: 117, y: 83, w: 9, door: 4, pack: 'stone', v: 2, sign: [6, 0], shape: (b) => { b.walls('<-eDEf=>'); b.walls('<-1212=>', 1); b.attic(0, 9, -4, [5]); b.flat(0, 9, -5, 3); } },
  { name: '무상 학교', x: 118, y: 93, w: 9, door: 5, pack: 'half', v: 1, sign: [10, 0], shape: (b) => { b.foundation('<-oeDEf)'); b.walls('<-oeDEf)'); b.side(0, 9, -3, 4); b.dormer(3, -3); b.dormer(7, -3); } },
  { name: '방앗간', x: 106, y: 106, w: 5, door: 2, pack: 'timber', v: 1, shape: (b) => { b.walls('gDEh'); b.walls('<-=>', 1); b.front(3, -4, 1, 2); } },
  { name: '대장간', x: 117, y: 104, w: 11, door: 6, pack: 'stone', v: 2, sign: [11, 0], shape: (b) => { b.walls('(b34gOPh=>'); b.side(0, 11, -2, 5); b.stack(2, 10); } },
  { name: '직물점', x: 105, y: 115, w: 11, door: 5, pack: 'half', v: 4, sign: [5, 0], shape: (b) => { b.walls('<-xeDEfy=>'); b.chimney(2, -7); b.side(0, 11, -2, 4, [9]); b.dormer(5, -2); } },
  { name: '의수상점', x: 168, y: 121, w: 10, door: 7, pack: 'half', v: 1, sign: [4, 0], shape: (b) => { b.walls('<-12oeDEh'); b.chimney(2, -7); b.side(0, 7, -2); b.walls('<-=>', 1, 6); b.front(8, -4, 1, 1); } },
  { name: '수레 공방', x: 118, y: 131, w: 9, door: 4, pack: 'timber', v: 1, shape: (b) => { b.walls('(bgOPhd)'); b.attic(0, 9, -2, [5]); b.flat(0, 9, -3, 5); } },
  { name: '빵집', x: 168, y: 131, w: 9, door: 5, pack: 'half', v: 3, sign: [6, 1], shape: (b) => { b.walls('(boeDEf)'); b.side(0, 9, -2, 4, [6]); b.stack(1, 9); } },
  { name: '보온석 창고', x: 168, y: 141, w: 11, door: 5, pack: 'stone', v: 1, shape: (b) => { b.foundation('(bIeDEfId)'); b.walls('(bIeDEfId)'); b.chimney(2, -8); b.chimney(9, -8); b.side(0, 11, -3, 4); } },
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
function lodge(v: number, upper: number, x: number, door = 4): Part[] {
  const F = v === 1 ? 'Iconic Homestead 2.1/iconic_homestead v1' : `Iconic Homestead 2.1/alt palettes/iconic_homestead v${v}`;
  const out: Part[] = [];
  const row = (cells: readonly number[], sy: number, h: number, x0: number, y: number) => cells.forEach((c, k) => { if (c >= 0) out.push([F, c, sy, 1, h, x0 + k, y]); });
  for (let f = 0; f < upper; f++) row([5, 6, 16, 12, 14, 16, 7, 8], 14, 2, x + 1, 8 + f * 2);
  const g = 8 + upper * 2;
  row(door === 4 ? [0, 1, 6, 7, 16, 17, 7, 6, 2, 3] : [0, 1, 6, 7, 5, 6, 7, 8, 2, 3], 16, 2, x, g);
  row([0, 1, 5, 6, 5, 6, 5, 6, 2, 3], 18, 1, x, g + 2);
  row([16, 17], 16, 3, x + door, g);
  // 박공 위 네 줄은 시트의 안내선이 섞이지 않게 지붕 너비만큼만 오린다
  out.push([F, 4, 0, 2, 1, x + 4, 0], [F, 3.5, 1, 3, 1, x + 3.5, 1], [F, 3, 2, 4, 1, x + 3, 2], [F, 2.125, 3, 5.75, 1, x + 2.125, 3], [F, 0, 4, 10, 4, x, 4]);
  return out;
}
const V1 = 'Iconic Homestead 2.1/iconic_homestead v1';
const inn: Part[] = [[V1, 26, 7, 2, 4, 0, 5], [V1, 26, 10, 2, 1, 0, 9], [V1, 26, 11, 2, 1, 0, 10], [V1, 26, 11, 2, 1, 0, 11], [V1, 26, 11, 2, 3, 0, 12], ...lodge(1, 2, 0.5), [GOODS, 8, 1, 1, 1, 7.5, 11.4]];
const store: Part[] = [...lodge(3, 1, 0), [GOODS, 15, 0, 1, 1, 7, 9.4]];
/** 정거장 숙소: 문이 오른쪽으로 치우친 큰 박공집. 1층은 통나무 벽에 짐 부리는 판자 문을 낸다 */
const hotel: Part[] = (() => {
  const F = 'Iconic Homestead 2.1/alt palettes/iconic_homestead v2';
  return [...lodge(2, 1, 0, 6.5), [F, 24, 14, 2, 2, 4, 5.8], [GOODS, 8, 1, 1, 1, 4.5, 9.4]];
})();
/** 현자의 집: 큰 박공집 앞에 팔각 탑이 붙고 그 가운데가 문이다 */
const sage: Part[] = [
  ...lodge(1, 1, 0),
  [V1, 6, 21, 6, 1, 2, 5], [V1, 4, 22, 10, 6, 0, 6], [V1, 6, 16, 1, 2, 3, 10], [V1, 6, 16, 1, 2, 6, 10], [V1, 4, 18, 2, 1, 3, 12], [V1, 5, 18, 2, 1, 5, 12],
  [V1, 5, 28, 2, 1, 1, 12], [V1, 11, 28, 2, 1, 7, 12], [V1, 16, 16, 2, 3, 4, 10],
];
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
/** 분수 광장과 정원처럼 통째로 한 장인 큰 건물. at = 왼쪽 위 칸, base = 앞뒤를 가르는 줄, solid = 막힌 칸을 가리는 네모, door = 문 칸, glow = 밤에 불 켜지는 창 (그림 안 칸), snowRows = 눈 덮는 지붕이 끝나는 줄, eaves = 뾰족한 지붕 옆이 비어 그림자를 넣지 않는 위쪽 줄 수 */
export interface Big { name: string; w: number; h: number; at: readonly (readonly [x: number, y: number])[]; parts: readonly Part[]; solid: readonly [x: number, y: number, w: number, h: number]; door?: readonly [number, number]; glow?: readonly (readonly [number, number])[]; snowRows?: number; eaves?: number }
export const BIGS: readonly Big[] = [
  { name: 'wallNW', w: 28, h: 7, at: [[104, 69]], parts: rampart(28), solid: [0, 1, 28, 6] },
  { name: 'wallNE', w: 29, h: 7, at: [[171, 69]], parts: rampart(29), solid: [0, 1, 29, 6] },
  { name: 'wallSW', w: 44, h: 7, at: [[104, 171]], parts: rampart(44), solid: [0, 0, 44, 7] },
  { name: 'wallSE', w: 45, h: 7, at: [[155, 171]], parts: rampart(45), solid: [0, 0, 45, 7] },
  // 옆 성벽 위에 선 탑은 앞면이 성벽에 가려 윗부분만 보인다
  { name: 'sideTower', w: 5, h: 7, at: [[100, 67], [199, 67], [100, 98], [199, 98], [100, 134], [199, 134]], parts: tower(0, 0, 5, 1, 7), solid: [0, 0, 5, 7] },
  { name: 'tower', w: 5, h: 10, at: [[126, 67], [173, 67]], parts: tower(0, 0, 5, 1, 10), solid: [0, 0, 5, 10] },
  { name: 'southTower', w: 5, h: 11, at: [[100, 168], [126, 168], [173, 168], [199, 168]], parts: tower(0, 0, 5, 1, 11), solid: [0, 0, 5, 11] },
  // 옆 성벽 한 줄: 양쪽 성가퀴와 돌 순찰길. 자리는 SIDE_WALLS가 정한다
  { name: 'sideWall', w: 3, h: 1, at: [], parts: [[KEEP, 7, 3, 1, 1, 0, 0], [KEEP, 7, 3, 1, 1, 1, 0], [KEEP, 7, 3, 1, 1, 2, 0], [KEEP, 10, 6, 1, 1, 0, 0], [KEEP, 11, 6, 1, 1, 2, 0]], solid: [0, 0, 3, 1] },
  { name: 'gateTower', w: 5, h: 14, at: [[144, 165], [154, 165]], parts: [...tower(0, 0, 5, 2, 14), banner(4, 2, 9)], solid: [0, 0, 5, 14] },
  // 문루: 양 끝 한 칸은 문탑과 성벽 사이를 메우는 벽이고, 가운데 세 칸이 길이다
  { name: 'gate', w: 7, h: 7, at: [[148, 171]], parts: [...fill(KEEP, [7, 0, 1, 2], 0, 0, 7, 2), ...fill(KEEP, [7, 7, 1, 1], 0, 2, 7, 1), ...[0, 6].map((x): Part => [KEEP, 7, 7, 1, 4, x, 3]), ...[2, 3, 4].map((x): Part => [KEEP, 4, 3, 1, 1, x, 3.6]), [KEEP, 0, 4, 5, 1, 1, 3], ...[4, 5, 6].flatMap((y): Part[] => [[KEEP, 0, 5, 1, 1, 1, y], [KEEP, 4, 5, 1, 1, 5, y]])], solid: [0, 0, 7, 7] },
  { name: 'hall', w: 35, h: 40, at: [[134, 44]], parts: hall, solid: [1, 2, 33, 38], door: [151, 83], glow: [[10.5, 16.5], [12.5, 16.5], [17.5, 16.5], [22.5, 16.5], [24.5, 16.5]] },
  { name: 'manor', w: 31, h: 31, at: [[171.4375, 76.5]], parts: manor, solid: [1, 0, 29, 26], door: [186, 106], glow: [[7.6, 25], [9.6, 25], [20.6, 25], [22.6, 25], [15, 11.5]], eaves: 14 },
  { name: 'inn', w: 11, h: 15, at: [[136, 110]], parts: inn, solid: [0, 0, 11, 15], door: [141, 124], glow: [[3, 13], [8, 13], [4, 9], [7, 9]], snowRows: 8, eaves: 7 },
  { name: 'store', w: 10, h: 13, at: [[152.5, 106]], parts: store, solid: [0, 0, 10, 13], door: [157, 118], glow: [[2.5, 11], [7.5, 11]], snowRows: 8, eaves: 7 },
  { name: 'hotel', w: 10, h: 13, at: [[184, 109]], parts: hotel, solid: [0, 0, 10, 13], door: [191, 121], glow: [[2.5, 11], [3, 9], [7, 9]], snowRows: 8, eaves: 7 },
  { name: 'sage', w: 10, h: 13, at: [[103.5, 70]], parts: sage, solid: [0, 0, 9, 13], door: [108, 82], glow: [[3.5, 11], [6.5, 11]], snowRows: 10, eaves: 5 },
  { name: 'garden', w: 16, h: 16, at: [[184, 126]], parts: garden, solid: [0, 0, 16, 16] },
  // 성 밖
  { name: 'treehouse', w: 19, h: 26, at: [[17, 177]], parts: treehouse, solid: [1, 19, 18, 7], door: [24, 202], glow: [[3.5, 23], [14.5, 23], [9.5, 21.4]], snowRows: 15, eaves: 7 },
  { name: 'worldTree', w: 23, h: 28, at: [[231, 5]], parts: worldTree, solid: [2, 22, 19, 5], snowRows: 18, eaves: 5 },
];
/** 동·서 옆 성벽 (세 칸 너비): 위에서 본 순찰길과 양쪽 성가퀴. 줄마다 제 줄을 앞뒤 기준으로 쓴다. 막는 칸은 map.ts THICK_WALLS */
export const SIDE_WALLS = [{ x: 101, w: 3, y0: 74, y1: 168 }, { x: 200, w: 3, y0: 74, y1: 168 }] as const;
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
/** 축사 터 너비 (livestock.ts BARN_SIZES, map.ts BARN_LOTS) */
export const BARN_WIDTHS = [5, 7] as const;
/** 게임이 불러오는 mana-seed/place/ 그림 이름. 배포 검사(scripts/check-plaza-assets.mjs)도 이 목록을 본다 */
export const PLACE_FILES: readonly string[] = ['place', 'sails', 'weather', ...[...MANA_HOUSES.map((_, k) => `house${k}`), ...WILD_HOUSES.map((_, k) => `wild${k}`), ...LOT_HOUSES.map((_, k) => `lot${k}`), ...BARN_WIDTHS.map((n) => `barn${n}`), ...BIGS.map((b) => `big-${b.name}`)].flatMap((n) => [n, `${n}-snow`])];
/** 마을 축사 그림: 터 너비 w칸, 문은 가운데 */
export const BARN_HOUSE = (w: number): ManaHouse => ({ name: '축사', x: 0, y: 0, w, door: w >> 1, pack: 'timber', v: 1, shape: (b) => { b.walls(w === 5 ? 'gOPh' : '(gOPh)'); if (w === 5) b.front(3, -2); else b.side(0, w, -2, 4, [(w >> 1) + 1]); } });
