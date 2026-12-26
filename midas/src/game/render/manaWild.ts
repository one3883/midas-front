// 성 밖 자료: 숲·통나무 말뚝·바위·절벽·다리를 지도의 막힌 칸에서 셈해 세운다. 그리기는 render/mana.ts.
// 칸·문·막힌 자리는 바꾸지 않는다. 막힌 칸마다 무엇이든 서 있게 하고, 걸을 수 있는 칸에는 밑동을 두지 않는다.
// 무작위는 hash01만 쓴다 (세계 난수를 건드리지 않는다).

import { hash01 } from '../core/random';
import { BIG_TREES, BOULDERS, I, LOGGING_TREES, MINE, ORE_NODES, OUTDOOR_H, W, pass, stoneAt, tile } from '../map/map';
import { CREMATORIUM, LAKE, RIVER, ROAD, ROCK, STALL, TREE, WALL } from '../map/tiles';
import { places, tileSize } from '../map/town';
import { CLIFF_H, CLIFF_SIDE, PLAN_CLIFFS } from '../map/townPlan';
import { SIDE_WALLS, BIGS, TOWN_GROUND, WILD_HOUSES } from './manaTown';

type Rect = readonly [x: number, y: number, w: number, h: number];
const within = ([ax, ay, w, h]: Rect, x: number, y: number) => x >= ax && y >= ay && x < ax + w && y < ay + h;
const mix = (x: number, y: number) => hash01(x, y, 2027);
/** 지도 밖은 가장자리 칸이 이어진 것으로 본다. 야외 아래쪽은 실내 방이라 읽지 않는다 */
export const cellAt = (x: number, y: number) => I(Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(OUTDOOR_H - 1, y)));

// ───────── 자리 ─────────
/** 통나무 다리 둘과 낚시 잔교: 판자가 깔리는 세 줄 */
export const BRIDGES: readonly Rect[] = [[88, 22, 12, 3], [84, 46, 12, 3], [91, 34, 6, 3]];
/** 바이킹 영지 (말뚝 울타리 안팎) */
export const VIKING: Rect = [2, 0, 81, 70];
/** 영지 안의 낮은 나무 울타리: 빈 밭과 건조장 */
const PENS: readonly Rect[] = [[7, 33, 12, 9], [27, 13, 7, 9]];
/** 회관 앞마당으로 들어서는 통나무 문: 두 줄짜리 들보와 양쪽 다리 */
const YARD_GATE: Rect = [49, 41, 7, 5];
/** 회관 앞 돌바닥과 흙 마당 */
export const STONE_YARD: readonly Rect[] = [[37, 22, 31, 9], [45, 30, 15, 9]];
export const DIRT_YARD: readonly Rect[] = [[42, 43, 18, 15], [9, 35, 8, 5], [41, 58, 3, 13]];
/** 남서 바위고원. seed = 꼭대기 풀밭의 한 칸, steps = 오르내리는 돌계단 */
const PLATEAU: Rect = [0, 203, 61, 34];
const TOPS: readonly (readonly [number, number])[] = [[10, 212], [24, 203]];
/** 절벽으로 잇기에는 너무 잘게 끊긴 바위. 낱개 바위와 덤불을 세운다 */
const RUBBLE: readonly Rect[] = [[32, 216, 7, 11], [27, 212, 1, 4]];
export const STEPS: readonly Rect[] = [[9, 218, 3, 4], [30, 204, 3, 6], [36, 233, 3, 4]];
/** 요정의 심연 물안개 빛: 0(없음)~1. 지대 가장자리에서 옅어진다 */
export const fairyAt = (x: number, y: number) => Math.max(0, Math.min(1, (x - 146) / 22)) * Math.max(0, Math.min(1, (122 - y) / 9)) * (x < 206 ? Math.max(0, Math.min(1, (68 - y) / 6)) : 1);

/** 길목의 갈림길 팻말 (지도의 type sign 자리). 두 칸을 막는다 */
export const SIGNS: readonly (readonly [number, number])[] = places.filter((p) => p.type === 'sign').map((p) => [Math.floor(Number(p.x) / tileSize), Math.floor(Number(p.y) / tileSize)]);

export const onBridge = (x: number, y: number) => BRIDGES.some((b) => within(b, x, y));
/** 미다스 강 (무지개빛). 다리 밑으로도 흐른다 */
export const isMidas = (x: number, y: number) => x < 140 && (tile[cellAt(x, y)] === RIVER || BRIDGES.some(([bx, by, w, h]) => within([bx + 1, by, w - (w > 6 ? 2 : 3), h], x, y)));
export const isLake = (x: number, y: number) => { const t = tile[cellAt(x, y)]; return t === LAKE || (t === RIVER && x >= 140); };

// ───────── 세우는 것 ─────────
/** 칸 (x, y)를 밑동으로 세우는 그림 하나. dx = 옆으로 옮길 칸 수. seasonal = 계절마다 다른 그림(이름 뒤에 계절이 붙는다) */
export interface WildProp { x: number; y: number; name: string; dx: number; seasonal: boolean; /** 막아 선 칸 수 (밑동 너비) */ w: number; /** 이 그림이 가리는 위쪽 줄 수 */ h: number }
export interface Cliff { x: number; y: number; col: number; row: number }
export interface Wild { props: WildProp[]; /** 숲 바닥 (그늘진 짙은 풀) */ floor: Set<number>; /** 떨어진 잎이 깔린 칸 */ litter: Set<number>; cliffs: Cliff[]; /** 막혀 있어 무언가로 덮어야 하는 칸 */ bare: Set<number>; fires: { x: number; y: number }[] }

type Pick = readonly [name: string, seasonal: boolean];
const STONES: readonly Pick[] = [['stone1', true], ['stone2', true], ['stone1', true]];
const BUSHES: readonly Pick[] = [['shrub', true], ['shrub', true], ['bush', true], ['stone2', true]];
const GOODS: readonly Pick[] = [['barrel', false], ['crate', false], ['wood', false], ['plant', false]];
const GOODS_WIDE: readonly Pick[] = [['firewood', false], ['bigCrate', false], ['kegs', false], ['chopStump', false], ['fishRack', false]];

/** 성 안 언덕 끝의 절벽 (map/townPlan.ts PLAN_CLIFFS). 가운데는 두 조각을 번갈아 잇고, 오른쪽이 높은 언덕의 왼쪽 옆면을 덧댄다 */
export const TOWN_CLIFFS: readonly Cliff[] = [
  ...PLAN_CLIFFS.flatMap(([x0, x1, y0]) => Array.from({ length: (x1 - x0) * CLIFF_H }, (_, k): Cliff => ({ x: x0 + (k % (x1 - x0)), y: y0 + Math.floor(k / (x1 - x0)), col: 19 + (k % (x1 - x0)) % 2, row: 3 + Math.floor(k / (x1 - x0)) }))),
  ...Array.from({ length: CLIFF_SIDE[2] }, (_, k): Cliff => ({ x: CLIFF_SIDE[0], y: CLIFF_SIDE[1] + k, col: 22, row: 1 })),
].filter((c) => tile[I(c.x, c.y)] !== LAKE);

export function buildWild(): Wild {
  const props: WildProp[] = [], floor = new Set<number>(), cliffs: Cliff[] = [], fires: { x: number; y: number }[] = [], taken = new Set<number>();
  const block = (x: number, y: number, w: number, h: number) => { for (let b = Math.floor(y); b < y + h; b++) for (let a = Math.floor(x); a < x + w; a++) taken.add(I(a, b)); };
  const add = (x: number, y: number, [name, seasonal]: Pick, w = 1, h = 1, dx = (w - 1) / 2) => { props.push({ x, y, name, seasonal, w, h, dx }); block(x, y - h + 1, w, h); };

  for (const h of WILD_HOUSES) block(h.x, h.y - (h.deep ?? 4), h.w, (h.deep ?? 4) + 1);
  for (const b of BIGS) for (const [x, y] of b.at) block(x + b.solid[0], y + b.solid[1], b.solid[2], b.solid[3]);
  for (const t of [...LOGGING_TREES, ...ORE_NODES]) taken.add(I(t.x, t.y));
  for (const [x, y] of SIGNS) block(x, y, 2, 1);
  for (const s of SIDE_WALLS) block(s.x, s.y0, s.w, s.y1 - s.y0 + 1); // 동·서 성벽은 땅 자리(TOWN_GROUND)보다 한 칸 넓다
  for (const b of BOULDERS) block(b.x, b.y, 2, 1);
  for (const t of BIG_TREES) if (t.base) block(t.base.x, t.base.y, t.base.w, t.base.h);

  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < OUTDOOR_H;
  const blocked = (x: number, y: number) => {
    if (!inside(x, y) || TOWN_GROUND.some((r) => within(r, x, y))) return false;
    const t = tile[I(x, y)];
    return (t === WALL || t === STALL || t === TREE || t === ROCK) && !pass(x, y);
  };
  const all = new Set<number>();
  for (let y = 0; y < OUTDOOR_H; y++) for (let x = 0; x < W; x++) if (blocked(x, y)) all.add(I(x, y));
  const bare = new Set([...all].filter((i) => !taken.has(i)));
  const open = (x: number, y: number) => inside(x, y) && bare.has(I(x, y)) && !taken.has(I(x, y));

  // 고원: 꼭대기 풀밭에서 번져 나가며 맨 위 칸을 찾고, 그 둘레 막힌 칸을 절벽 조각으로 바꾼다
  const top = new Set<number>(), walk = TOPS.map(([x, y]) => [x, y] as [number, number]);
  while (walk.length) {
    const [x, y] = walk.pop()!;
    if (!within(PLATEAU, x, y) || top.has(I(x, y)) || all.has(I(x, y)) || STEPS.some((s, k) => k !== 1 && within(s, x, y))) continue;
    top.add(I(x, y));
    walk.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  const rock = (x: number, y: number) => within([0, 199, 61, 38], x, y) && !RUBBLE.some((r) => within(r, x, y)) && open(x, y);
  const isTop = (x: number, y: number) => inside(x, y) && top.has(I(x, y));
  /** 꼭대기 바로 아래로 이어진 절벽 면에서 몇째 줄인가 (0 = 면이 아니다)와 그 면의 줄 수 */
  const face = (x: number, y: number): readonly [number, number] => {
    if (!rock(x, y)) return [0, 0];
    let up = 1, down = 0;
    while (rock(x, y - up)) up++;
    if (!isTop(x, y - up)) return [0, 0];
    while (rock(x, y + down + 1)) down++;
    return [up, up + down];
  };
  const cliffAt = (x: number, y: number): readonly [number, number] | null => {
    const faceRow = (k: number, n: number) => (k === 1 ? 3 : k === n ? 6 : 4 + (k % 2));
    const [k, n] = face(x, y);
    if (k) return [isTop(x - 1, y) || face(x - 1, y)[0] || rock(x - 1, y) || STEPS.some((s) => within(s, x - 1, y)) ? (face(x + 1, y)[0] || isTop(x + 1, y) || rock(x + 1, y) || STEPS.some((s) => within(s, x + 1, y)) ? 18 + (x % 4) : 22) : 17, faceRow(k, n)];
    const [r, rn] = face(x + 1, y), [l, ln] = face(x - 1, y);
    if (isTop(x + 1, y)) return [17, 1 + (y % 2)];
    if (isTop(x - 1, y)) return [22, 1 + (y % 2)];
    if (r) return [17, faceRow(r, rn)];
    if (l) return [22, faceRow(l, ln)];
    // 뒤쪽 가장자리는 곧은 조각 둘을 번갈아 잇고, 모서리 옆만 굽은 조각을 쓴다
    for (let d = 1; d <= 2; d++) if (isTop(x, y + d)) return [!isTop(x - 1, y + d) ? 18 : !isTop(x + 1, y + d) ? 21 : 19 + (x % 2), 0];
    if (isTop(x + 1, y + 1)) return [17, 0];
    if (isTop(x - 1, y + 1)) return [22, 0];
    return null;
  };
  for (let y = 199; y < 237; y++) for (let x = 0; x < 61; x++) {
    if (!rock(x, y)) continue;
    const at = cliffAt(x, y);
    if (at) cliffs.push({ x, y, col: at[0], row: at[1] });
  }
  for (const c of cliffs) taken.add(I(c.x, c.y));
  cliffs.push(...TOWN_CLIFFS);

  // 낮은 나무 울타리
  for (const pen of PENS) for (let y = pen[1]; y < pen[1] + pen[3]; y++) for (let x = pen[0]; x < pen[0] + pen[2]; x++) {
    if (!open(x, y)) continue;
    const at = (a: number, b: number) => within(pen, a, b) && bare.has(I(a, b));
    const [l, r, u, d] = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)];
    add(x, y, [`fence|${l && r ? 'mid' : r ? 'left' : l ? 'right' : u || d ? 'up' : 'post'}`, false]);
  }

  for (let y = YARD_GATE[1]; y < YARD_GATE[1] + YARD_GATE[3]; y++) for (let x = YARD_GATE[0]; x < YARD_GATE[0] + YARD_GATE[2]; x++) {
    if (!open(x, y) || tile[I(x, y)] !== WALL) continue;
    if (y === YARD_GATE[1] + 1) add(x, y, ['gateBeam', false], 1, 2);
    else if (y > YARD_GATE[1] + 1 && !open(x, y + 1)) add(x, y, ['stake', false], 1, y - YARD_GATE[1] - 1);
  }

  // 붙어 있는 칸끼리 묶는다 (벽 칸은 벽 칸끼리)
  const seen = new Set<number>(), groups: { cells: number[]; x: number; y: number; w: number; h: number }[] = [];
  for (const i of bare) {
    if (seen.has(i) || taken.has(i)) continue;
    const cells: number[] = [], todo = [i];
    seen.add(i);
    while (todo.length) {
      const c = todo.pop()!, cx = c % W, cy = (c / W) | 0;
      cells.push(c);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (open(cx + a, cy + b) && (!within(VIKING, cx, cy) || (tile[I(cx + a, cy + b)] === WALL) === (tile[c] === WALL)) && !seen.has(I(cx + a, cy + b))) { seen.add(I(cx + a, cy + b)); todo.push(I(cx + a, cy + b)); }
    }
    const xs = cells.map((c) => c % W), ys = cells.map((c) => (c / W) | 0), x = xs.reduce((a, b) => Math.min(a, b)), y = ys.reduce((a, b) => Math.min(a, b));
    groups.push({ cells, x, y, w: xs.reduce((a, b) => Math.max(a, b)) - x + 1, h: ys.reduce((a, b) => Math.max(a, b)) - y + 1 });
  }

  /** 남은 칸을 아래 줄부터 소품으로 채운다. 옆 칸도 비었으면 두 칸짜리를 놓는다 */
  const fillWith = (cells: readonly number[], one: readonly Pick[], two: readonly Pick[], wideness: number) => {
    for (const i of [...cells].sort((a, b) => ((b / W) | 0) - ((a / W) | 0) || a - b)) {
      const x = i % W, y = (i / W) | 0;
      if (!open(x, y)) continue;
      const wide = two.length > 0 && open(x + 1, y) && mix(x, y) < wideness;
      const list = wide ? two : one, pick = list[Math.floor(mix(x + 7, y) * list.length)];
      add(x, y, pick, wide ? 2 : 1, open(x, y - 1) && (!wide || open(x + 1, y - 1)) ? 2 : 1);
    }
  };
  const ROCKS: readonly Pick[] = [['rock', true], ['rock', true], ['rock', true], ['deadStump', true]];
  for (const g of groups) {
    const cy = g.y + g.h / 2, cx = g.x + g.w / 2;
    const walls = g.cells.filter((i) => tile[i] === WALL).length > g.cells.length / 2;
    if (within(VIKING, cx, cy) && walls && (g.cells.length > 5 || g.y < 4)) {
      // 말뚝 울타리: 아래 칸부터 두 줄에 하나씩 겹쳐 세운다. 말뚝 하나가 세 줄 높이다
      const fort = new Set(g.cells);
      for (const i of g.cells) {
        const x = i % W, y = (i / W) | 0;
        let below = 0;
        while (fort.has(I(x, y + below + 1))) below++;
        if (below % 2 === 0) props.push({ x, y, name: 'stake', seasonal: false, w: 1, h: 2, dx: 0 });
      }
      for (const i of g.cells) taken.add(i);
    } else if (within(VIKING, cx, cy) && !walls && g.w === 2 && g.h >= 5) {
      for (let y = g.y + g.h - 1; y >= g.y; y -= 2) { fires.push({ x: g.x, y }); block(g.x, y - 1, 2, 2); }
    } else if (g.cells.length >= 60 && g.h >= 5 && !(MINE && within([MINE.x - 1, MINE.y - 1, MINE.w + 2, MINE.h + 2], cx, cy))) {
      // 숲: 그늘진 바닥을 깔고 나무를 어긋나게 심는다. 수관이 걸을 수 있는 칸을 덮지 않도록 위쪽 세 줄이 다 숲인 칸에만 심는다
      const wood = new Set(g.cells), deep = (x: number, y: number) => !inside(x, y) || wood.has(I(x, y));
      for (let y = g.y; y < g.y + g.h; y++) for (let k = Math.floor(g.x / 3); k <= (g.x + g.w) / 3; k++) {
        if (y % 2) continue;
        const x = k * 3 + ((y >> 1) % 2) + Math.floor(mix(k, y) * 2);
        if (!open(x, y) || !deep(x - 1, y - 1) || !deep(x + 1, y - 1) || !deep(x, y - 2) || !deep(x - 1, y - 3) || !deep(x + 1, y - 3) || !deep(x, y - 4)) continue;
        const r = mix(x, y + 300);
        add(x, y, [`forest${r < 0.42 ? 0 : r < 0.76 ? 1 : 2}`, true]);
      }
      const edge = g.cells.filter((i) => { const x = i % W, y = (i / W) | 0; return [-1, 0, 1].some((b) => [-1, 0, 1].some((a) => !deep(x + a, y + b))); });
      const rim = new Set(edge); // 가장자리 칸은 덤불이 서므로 그늘을 깔지 않는다 (네모난 그늘이 풀밭에 드러난다)
      for (const i of g.cells) if (!rim.has(i)) floor.add(i);
      fillWith(edge, BUSHES, [['rock', true], ['deadStump', true], ['roundBush', true], ['roundBush', true]], 0.3);
      for (const i of g.cells) taken.add(i);
    } else if (g.w >= 7 && g.h <= 4 && cy > 110) {
      // 남동 단풍 숲의 밑동 줄: 세 칸에 하나씩 큰 나무, 사이는 덤불
      const y = g.y + g.h - 1;
      for (let x = g.x + 1; x < g.x + g.w; x += 3) if (open(x, y)) add(x, y, [`forest${Math.floor(mix(x, y) * 2)}`, true], 1, 2);
      fillWith(g.cells, BUSHES, [], 0);
    } else if (within(VIKING, cx, cy)) fillWith(g.cells, walls ? STONES : GOODS, walls ? ROCKS : GOODS_WIDE, 0.8);
    else fillWith(g.cells, STONES, ROCKS, 0.75);
  }
  // 떨어진 잎: 큰 나무 둘레와, 남동 숲의 너른 자리
  const litter = new Set<number>();
  const drop = (cx: number, cy: number, r: number) => { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) if (inside(x, y) && ((x - cx) / (r + 1)) ** 2 + ((y - cy) / r) ** 2 < 0.55 + mix(x, y + 90) * 0.5) litter.add(I(x, y)); };
  for (const p of props) if (p.name.startsWith('forest') && !floor.has(I(p.x, p.y))) drop(p.x, p.y, 3);
  for (const t of BIG_TREES) if (t.base && t.kind !== 'deadwood') drop(t.base.x + t.base.w / 2 - 0.5, t.base.y + 0.5, 2);
  /** 여덟 칸마다 찍은 값을 부드럽게 이은 얼룩 */
  const soft = (x: number, y: number) => {
    const gx = Math.floor(x / 8), gy = Math.floor(y / 8), ease = (t: number) => t * t * (3 - 2 * t), u = ease(x / 8 - gx), v = ease(y / 8 - gy);
    const at = (a: number, b: number) => mix(gx + a + 500, gy + b);
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
  };
  for (let y = 122; y < OUTDOOR_H; y++) for (let x = 156; x < W; x++) if (soft(x, y) > 0.66) litter.add(I(x, y));
  props.sort((a, b) => a.y - b.y || a.x - b.x);
  return { props, floor, litter, cliffs, bare, fires };
}

/** 돌길: 성 안 광장·큰길과 남문 앞 길 (지도의 '광장과 뜰' 층) */
export const isStoneRoad = (x: number, y: number) => within([69, 67, 138, 133], x, y) && tile[I(x, y)] === ROAD && stoneAt(x, y);
/** 흙길: 성 밖 길과 성 안 골목 */
export const isTrail = (x: number, y: number) => (tile[cellAt(x, y)] === ROAD && !onBridge(x, y) && !isStoneRoad(x, y)) || DIRT_YARD.some((r) => within(r, x, y)) || tile[cellAt(x, y)] === CREMATORIUM
  || (!!MINE && within([MINE.x + 1, MINE.y + 1, MINE.w - 2, MINE.h - 2], x, y));
export const isStoneYard = (x: number, y: number) => STONE_YARD.some((r) => within(r, x, y));
