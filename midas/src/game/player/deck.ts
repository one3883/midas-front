// 걸어서만 이어지지 않는 남서 산길: 골짜기 위 나무다리와, 둘씩 이어진 동굴 (자리는 map/southwestPlan.ts).
//
//   - 다리 두 끝 칸은 지도에서 벽이다. 주인공만 옆에서 올라서고(P.onDeck), 올라선 동안은 다리 두 줄 안에서만 움직이다가 끝으로 내린다.
//     올라서지 않은 사람과 짐승은 골짜기에서 다리 밑으로 지나다닌다. 같은 칸이라도 P.onDeck이 위인지 아래인지를 가른다.
//   - 동굴은 입구 앞 칸에서 위로 걸으면 굴 방(map/caves.ts)으로 들어가고, 방의 드나드는 칸에서 어두운 쪽으로 걸으면 바깥 동굴 앞으로 나온다.
//   - 굴 방의 구덩이는 곧장 걸어 들어가면 빠져서 같은 굴 아래쪽에 떨어진다. 길찾기는 구덩이를 피한다.
//   - 주민과 적의 길찾기(map/path.ts)는 이 길을 모른다. 눌러서 걷기만 여기 hops로 이어 찾는다.
import { G } from '../core/state';
import type { Pos } from '../core/types';
import { CAVE_RECTS, caveFront, pitAt } from '../map/caves';
import { I, indoor, pass } from '../map/map';
import { bfs, cheb } from '../map/path';
import { DECKS, type Deck } from '../map/southwestPlan';
import { P } from './player';

/** 이 칸이 다리의 발판이면 그 다리 (위인지 밑인지는 P.onDeck이 정한다) */
export const deckUnder = (x: number, y: number): Deck | undefined => DECKS.find((d) => x >= d.x && x < d.x + d.w && (y === d.y || y === d.y + 1));

/**
 * (x, y)에서 (dx, dy)로 가는 걸음이 다리를 오르거나 다리 위를 걷거나 내리는 것이면 닿는 칸.
 * null = 다리 위인데 그쪽은 허공이다, undefined = 다리와 상관없는 걸음
 */
export function deckStep(x: number, y: number, on: boolean, dx: number, dy: number): { at: Pos; on: boolean } | null | undefined {
  const tx = x + dx, ty = y + dy;
  if (!on) {
    const d = deckUnder(tx, ty);
    return d && ((x === d.x - 1 && tx === d.x) || (x === d.x + d.w && tx === d.x + d.w - 1)) ? { at: [tx, ty], on: true } : undefined;
  }
  const d = deckUnder(x, y);
  if (!d) return undefined;
  if (deckUnder(tx, ty) === d) return { at: [tx, ty], on: true };
  if ((ty === d.y || ty === d.y + 1) && (tx === d.x - 1 || tx === d.x + d.w) && pass(tx, ty)) return { at: [tx, ty], on: false };
  return dx && dy ? deckStep(x, y, on, dx, 0) : null; // 난간에 비스듬히 닿으면 다리를 따라 미끄러진다
}

/** 바깥 동굴 앞 칸 → 굴 방의 드나드는 칸, 굴 방의 드나드는 칸 → 바깥 동굴 앞 칸 */
export const caveWay = new Map<number, Pos>();
/** 굴 방에서 위로 걸어 나가는 칸. 다른 드나드는 칸은 아래로 걸어 나간다 */
const upWays = new Set<number>();
for (const r of CAVE_RECTS) for (const d of r.doors) {
  const [fx, fy] = caveFront(d.cave), cells = d.cells.map(([x, y]): Pos => [r.x + x, r.y + y]);
  cells.forEach(([x, y], k) => { caveWay.set(I(x, y), [fx + k, fy]); if (d.up) upWays.add(I(x, y)); });
  if (!d.out) for (const k of [0, 1]) caveWay.set(I(fx + k, fy), cells[k] ?? cells[0]); // 나가기만 하는 틈으로는 들어오지 못한다
}
/** 이터널 던전의 문(village/eternal.ts): a에서 위로 걸으면 b로 넘어가게 잇거나 끊는다 */
export function linkWay(a: Pos, b: Pos, on: boolean) {
  const i = I(...a);
  if (on) { caveWay.set(i, b); hops.set(i, b); upWays.add(i); } else { caveWay.delete(i); hops.delete(i); upWays.delete(i); }
}
/** 드나드는 칸에서 어느 쪽으로 걸으면 넘어가나 (-1 위, 1 아래) */
export const caveDir = (x: number, y: number): -1 | 1 => (indoor(x, y) && !upWays.has(I(x, y)) ? 1 : -1);

/** (x, y)에서 곧장 (dx, dy)로 가면 구덩이에 빠지나. 빠지면 떨어질 칸: 정해진 칸에 누가 있으면 그 곁의 빈 칸이다 */
export function pitFall(x: number, y: number, dx: number, dy: number): Pos | undefined {
  const pit = (dx === 0) !== (dy === 0) && Math.abs(dx + dy) === 1 ? pitAt(x + dx, y + dy) : undefined;
  if (!pit) return undefined;
  const [lx, ly] = pit.land, taken = (a: number, b: number) => [...G.npcs, ...G.foes].some((u) => u.x === a && u.y === b);
  for (let r = 0; r <= 3; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    if (pass(lx + i, ly + j) && !taken(lx + i, ly + j) && bfs(lx, ly, lx + i, ly + j, pass, 6)) return [lx + i, ly + j];
  }
  return pit.land;
}
/** 떨어지며 두 다리를 조금 다친다. 이 일로 다리를 잃거나 죽지는 않는다. 굳힌 다리는 다치지 않는다 */
export function pitHurt() {
  for (const leg of ['왼다리', '오른다리'] as const) if (P.body[leg].hp > 1 && !P.body.trans?.[leg]) P.body[leg].hp--;
}

/** 다리 양 끝의 땅과 동굴 짝: 눌러서 걷기가 한 걸음처럼 잇는 칸 */
const hops = new Map<number, Pos>(caveWay);
for (const d of DECKS) for (const y of [d.y, d.y + 1]) {
  hops.set(I(d.x - 1, y), [d.x + d.w, y]);
  hops.set(I(d.x + d.w, y), [d.x - 1, y]);
}

/** 주인공이 밟을 칸 (출발 칸 제외). 다리는 발판 칸으로 풀어 적고, 동굴은 짝 앞 칸으로 바로 뛴다 */
export function playerPath(sx: number, sy: number, tx: number, ty: number, pf: (x: number, y: number) => boolean = pass): number[] | null {
  const land = (x: number, y: number): number[] | null => {
    const out: number[] = [];
    let was = I(x, y);
    const way = bfs(x, y, tx, ty, pf, Infinity, hops);
    if (!way) return null;
    for (const c of way) {
      const d = c - was, w = Math.abs(d);
      if (DECKS.some((k) => k.w + 1 === w) && hops.has(was) && !caveWay.has(was)) for (let k = 1; k < w; k++) out.push(was + Math.sign(d) * k);
      out.push(c);
      was = c;
    }
    return out;
  };
  const deck = P.onDeck ? deckUnder(sx, sy) : undefined;
  if (!deck) return land(sx, sy);
  if (deckUnder(tx, ty) === deck) return bfs(sx, sy, tx, ty, (x, y) => deckUnder(x, y) === deck);
  // 다리 위에서는 두 끝 가운데 가까운 쪽으로 내려 이어 간다
  const ways = [-1, deck.w].flatMap((k) => {
    const end = deck.x + k, dir = Math.sign(end - sx), walk = Array.from({ length: Math.abs(end - sx) }, (_, n) => I(sx + dir * (n + 1), sy)), rest = land(end, sy);
    return rest ? [[...walk, ...rest]] : [];
  });
  return ways.sort((a, b) => a.length - b.length)[0] ?? null;
}

/** 길이 이어지지 않는 곳으로 넘어간 뒤, 멀리 남은 일행을 곁으로 데려온다 */
export function bringParty(party: readonly (typeof G.npcs[number] | typeof G.foes[number])[] = [...G.npcs, ...G.foes]) {
  for (const u of party) {
    if (!u.follow || cheb(u, P) <= 3) continue;
    for (let r = 1, done = false; r <= 3 && !done; r++) for (let dy = -r; dy <= r && !done; dy++) for (let dx = -r; dx <= r && !done; dx++) {
      const x = P.x + dx, y = P.y + dy;
      if (!pass(x, y) || bfs(P.x, P.y, x, y, pass, 6) === null || G.npcs.some((n) => n.x === x && n.y === y) || G.foes.some((f) => f.x === x && f.y === y)) continue;
      [u.x, u.y] = [x, y];
      if ('path' in u) u.path = [];
      done = true;
    }
  }
}
