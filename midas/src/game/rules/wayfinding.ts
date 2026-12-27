// 길찾기 규칙: 팻말 글과 "길 묻기" 대답에 쓰는 방향·거리·구역 계산.
// 화면과 대화는 village/wayfinding.ts가 맡는다. 여기서는 위치를 받아 결과만 돌려준다.
//
// 메뉴 [지도]는 주인공 위치를 찍고, 갈림길 팻말·광장 안내판·마을 사람 대답은 어느 길로 갈지를 알려 준다.

import type { Pos } from '../core/types';
import { B, H, I, W, crematoriumSpot, pass } from '../map/map';
import { place, places, tileSize } from '../map/town';

const displayPlaceName = (raw: string) => (raw === '기둥의 집' ? '현자의 집' : raw);

/** 이름이 붙은 곳: 건물 문, 광장, 장터, 승강장, 마을 출구, 우물, 바깥 탐험 구역 입구(type dungeon, 지금 지도에는 없다) */
export interface Landmark { name: string; kind: string; pos: Pos }
const LANDMARK_KINDS = ['door', 'square', 'market', 'landing', 'exit', 'well', 'dungeon'];
export const LANDMARKS: Landmark[] = [
  ...places
    .filter((p) => LANDMARK_KINDS.includes(p.type))
    .map((p) => {
      const name = displayPlaceName(p.name);
      return { name, kind: p.type, pos: B.find((b) => b.name === name)?.door ?? place(p.name) };
    }),
  { name: '외곽 소각로', kind: 'landmark', pos: crematoriumSpot() },
];
export const landmark = (name: string) => LANDMARKS.find((l) => l.name === name);

/** 팻말에 새겨진 곳: 누구나 찾아갈 만한 큰 자리 */
export const SIGN_DEST = ['심판과 축제 광장', '장터', '무상 학교', '경비 초소', '의원', '대장간', '방앗간',
  '낚시꾼의 집', '중앙 여관', '보온석 창고', '서쪽 교역로', '북쪽 학교길', '남쪽 농지길'];

const SIGN_PER_WAY = 3;

/** 가게·공방·학교·관공서·창고처럼 자체 기능이 있는 건물 (이름 그대로 적는다) */
const FUNCTIONAL_BUILDINGS = new Set([
  '무상 학교', '현자의 집', '경비 초소', '보온석 창고', '마을 회관', '바이킹 회관',
  '잡화점', '빵집', '직물점', '대장간', '의수상점', '의원',
  '방앗간', '낚시꾼의 집', '중앙 여관',
]);

/** 기능이 따로 없는 살림집(또는 거처). 길 안내 팻말·지표에서는 뺀다 */
export const isHome = (name: string) =>
  !FUNCTIONAL_BUILDINGS.has(name) && LANDMARKS.some((l) => l.name === name && l.kind === 'door');

/** 집에 사는 사람들의 직업에서 지도 표기용 이름('<직업>의 집')을 정한다 */
export function residentHouseLabel(residents: readonly { job: string }[]): string | null {
  if (!residents.length) return null;
  const adults = residents.filter((r) => r.job !== '아이' && r.job !== '학생');
  const pool = adults.length ? adults : residents;
  const counts = new Map<string, number>();
  for (const r of pool) counts.set(r.job, (counts.get(r.job) ?? 0) + 1);
  let bestJob = pool[0]!.job;
  let bestCount = 0;
  for (const [job, count] of counts) {
    if (count > bestCount) {
      bestJob = job;
      bestCount = count;
    }
  }
  return `${bestJob}의 집`;
}

export interface MapLabelResult { text: string; kind: 'public' | 'mine' | 'home' }

/** 메뉴 [지도]에서 장소에 적을 라벨(기능이 있으면 그대로, 없으면 사는 사람 직업 기준 '<직업>의 집') */
export function mapPlaceLabel(
  name: string,
  type: string,
  opts: { myHomeName?: string; isHideout?: boolean; parentsHomeName?: string; residents?: readonly { job: string }[] } = {},
): MapLabelResult | null {
  const labelName = displayPlaceName(name);
  if (type !== 'door') return { text: labelName, kind: 'public' };
  const mine = !!opts.myHomeName && labelName === opts.myHomeName;
  if (mine) return { text: opts.isHideout ? '내 집' : '우리 집', kind: 'mine' };
  if (opts.parentsHomeName && labelName === displayPlaceName(opts.parentsHomeName)) return { text: '부모님 집', kind: 'mine' };
  if (labelName === '주인공 집') return { text: '부모님 집', kind: 'mine' };
  if (!isHome(labelName)) return { text: labelName, kind: 'public' };
  const jobHome = residentHouseLabel(opts.residents ?? []);
  return jobHome ? { text: jobHome, kind: 'home' } : null;
}

/** 마을 구역(지도에 크게 적힌 이름) */
const DISTRICTS = places.filter((p) => p.type === 'district').map((p) => ({
  name: p.name, x: Number(p.x) / tileSize, y: Number(p.y) / tileSize, w: Number(p.width) / tileSize, h: Number(p.height) / tileSize,
}));
export const districtOf = ([x, y]: Pos) => DISTRICTS.find((d) => x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h)?.name;

// ───────── 팻말 ─────────

/** 길 팻말·광장 안내판·가게 영업시간 팻말(hours, 이름 "<가게> 영업시간")·말 우리 팻말(stable). (x, y)는 2×2 그림의 왼쪽 아래 칸 */
export type SignKind = 'sign' | 'board' | 'hours' | 'stable';
export interface Signpost { name: string; kind: SignKind; x: number; y: number }
export const SIGNPOSTS: Signpost[] = places
  .filter((p) => ['sign', 'board', 'hours', 'stable'].includes(p.type ?? ''))
  .map((p) => { const [x, y] = place(p.name); return { name: p.name, kind: p.type as SignKind, x, y }; });
const cellsOf = (s: Signpost): Pos[] => [[s.x, s.y - 1], [s.x + 1, s.y - 1], [s.x, s.y], [s.x + 1, s.y]];
/** 그 칸에 서 있는 팻말 */
export const signAt = (x: number, y: number) => SIGNPOSTS.find((s) => cellsOf(s).some(([cx, cy]) => cx === x && cy === y));
/** 바로 곁(8방향 한 칸)에 있는 팻말 */
export const signNear = (p: { x: number; y: number }) =>
  SIGNPOSTS.find((s) => cellsOf(s).some(([cx, cy]) => Math.max(Math.abs(cx - p.x), Math.abs(cy - p.y)) <= 1));
/** 팻말 앞에 설 수 있는 칸 (아래쪽부터) */
export function signFront(s: Signpost): Pos | null {
  const around: Pos[] = [[s.x, s.y + 1], [s.x + 1, s.y + 1], [s.x - 1, s.y], [s.x + 2, s.y], [s.x - 1, s.y + 1], [s.x + 2, s.y + 1], [s.x, s.y - 2], [s.x + 1, s.y - 2]];
  return around.find(([x, y]) => pass(x, y)) ?? null;
}

// ───────── 길과 방향 ─────────

/** (sx, sy)에서 갈 수 있는 모든 칸까지의 최단 길(각 칸에 직전 칸 번호). 한 번 돌려 여러 곳을 잰다 */
export function routesFrom(sx: number, sy: number): Int32Array {
  const prev = new Int32Array(W * H).fill(-1);
  const s = I(sx, sy);
  prev[s] = s;
  const q = [s];
  for (let h = 0; h < q.length; h++) {
    const c = q[h], cx = c % W, cy = (c / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || !pass(nx, ny)) continue;
      const n = I(nx, ny);
      if (prev[n] !== -1) continue;
      prev[n] = c;
      q.push(n);
    }
  }
  return prev;
}

/** 출발점에서 목적지까지 밟는 칸 (출발 칸 제외). 목적지 칸이 막혀 있으면(우물 등) 곁의 칸까지 */
export function routeTo(prev: Int32Array, [tx, ty]: Pos): number[] | null {
  const ends = [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => [tx + dx, ty + dy])
    .filter(([x, y]) => x >= 0 && y >= 0 && x < W && y < H && prev[I(x, y)] !== -1);
  if (!ends.length) return null;
  const path: number[] = [];
  let c = I(ends[0][0], ends[0][1]);
  while (prev[c] !== c) { path.push(c); c = prev[c]; }
  return path.reverse();
}

const SECTOR = ['동', '남동', '남', '남서', '서', '북서', '북', '북동'];
const ARROW = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
const sectorOf = (dx: number, dy: number) => ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
/** 방향을 말로: 동·남동·남… */
export const compass = (dx: number, dy: number) => SECTOR[sectorOf(dx, dy)];

/** 길이 처음 몇 걸음 동안 향하는 쪽 (갈림길에서 어느 길로 들어서는지) */
function headingOf(path: number[], from: Pos, steps = 10): [number, number] {
  if (!path.length) return [0, 0];
  const c = path[Math.min(steps, path.length) - 1];
  return [c % W - from[0], ((c / W) | 0) - from[1]];
}

/** 걸음 수의 단계: 0 바로 저기, 1 조금, 2 꽤, 3 한참 */
export const distanceLevel = (n: number) => (n < 25 ? 0 : n < 70 ? 1 : n < 150 ? 2 : 3);

/** 팻말 한 줄: 한 갈래 길과 그쪽으로 가는 곳들 */
export interface SignLine { dir: string; arrow: string; names: string[] }

/** 팻말 앞에서 큰 자리마다 어느 길로 들어서야 하는지 갈래별로 묶는다 */
export function readSignpost(s: Signpost): SignLine[] {
  const from = signFront(s);
  if (!from) return [];
  const prev = routesFrom(...from);
  const groups = new Map<number, { name: string; steps: number }[]>();
  for (const name of SIGN_DEST) {
    const l = landmark(name);
    if (!l) continue;
    const path = routeTo(prev, l.pos);
    if (!path || path.length < 8) continue; // 바로 앞이면 팻말에 적지 않는다
    const k = sectorOf(...headingOf(path, from));
    groups.set(k, [...(groups.get(k) ?? []), { name, steps: path.length }]);
  }
  // 북쪽부터 시계 방향으로. 한 갈래에는 가까운 곳 셋만 새긴다
  return [6, 7, 0, 1, 2, 3, 4, 5].filter((k) => groups.has(k)).map((k) => ({
    dir: SECTOR[k], arrow: ARROW[k],
    names: groups.get(k)!.sort((a, b) => a.steps - b.steps).slice(0, SIGN_PER_WAY).map((o) => o.name),
  }));
}

/** 길 묻기 대답 재료 */
export interface Directions {
  steps: number; // 걸음 수
  dir: string; // 곧장 보면 어느 쪽인지
  district?: string; // 어느 구역인지
  firstDir: string; // 여기서 처음 들어설 길
  via?: string; // 가는 길에 지나는 곳
  beside?: string; // 목적지 곁의 이름난 곳
}

/** from에서 목적지까지. 길이 없으면 null */
export function directionsTo(from: Pos, dest: Landmark): Directions | null {
  const prev = routesFrom(...from);
  const path = routeTo(prev, dest.pos);
  if (!path) return null;
  const [dx, dy] = [dest.pos[0] - from[0], dest.pos[1] - from[1]];
  // 길 설명에는 누구나 아는 곳만 쓴다 (남의 살림집·출구 제외)
  const others = LANDMARKS.filter((l) => l !== dest && l.kind !== 'exit' && !isHome(l.name));
  // 가는 길 가운데쯤(처음 15걸음과 마지막 10걸음은 뺀다)에 문이 붙은 곳
  let via: string | undefined;
  for (let k = 15; k < path.length - 10 && !via; k++) {
    const x = path[k] % W, y = (path[k] / W) | 0;
    via = others.find((l) => (l.kind === 'square' || l.kind === 'market' || l.kind === 'door') && Math.abs(l.pos[0] - x) + Math.abs(l.pos[1] - y) <= 3)?.name;
  }
  const near = others
    .map((l) => ({ l, d: Math.abs(l.pos[0] - dest.pos[0]) + Math.abs(l.pos[1] - dest.pos[1]) }))
    .filter((o) => o.d > 0 && o.d <= 14)
    .sort((a, b) => a.d - b.d)[0];
  return {
    steps: path.length,
    dir: compass(dx, dy),
    district: districtOf(dest.pos),
    firstDir: compass(...headingOf(path, from, 8)),
    via: via !== dest.name ? via : undefined,
    beside: near?.l.name,
  };
}
