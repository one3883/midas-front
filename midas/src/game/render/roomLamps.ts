// 방 안의 등불: 밤에 방을 고르게 밝히지 않고, 벽난로·촛불·벽 촛대 둘레를 밝히고 구석은 조금 어둑하게 남긴다.
// 자리는 방 자료(map/roomPlan.ts)에서 저절로 나온다: 난로, 탁자 위 촛불과 바닥 촛대, 침대 곁 걸상과 저녁 식탁의 촛불, 창과 장을 피한 빈 벽의 벽 촛대.
// 따로 적지 않으므로 가구를 옮기면 등불도 따라가고, 더한 것은 모두 벽이나 가구 위라 막히는 칸(지도 파일)은 바뀌지 않는다.
// 창이 있는 방은 낮에 볕이 드니 꺼 두고, 창이 없는 방(지하실·던전)은 낮에도 밤에도 켜 둔다.
// 그리기만 한다: 일렁임은 화면 시각으로만 정하고 세계 난수를 쓰지 않는다. 바닥 명암은 light.ts computeLight, 그림은 mana.ts drawMana가 맡는다.

import { hash01 } from '../core/random';
import { LAMP_FRAMES, LAMP_KINDS, lampStyle, type LampMetal, type LampName } from './lampArt';
import { DUNGEON_NAME } from '../map/dungeonPlan';
import type { ManaRoom } from './mana';
import { ATLAS } from './manaPlace';
import { wallRows, type Item } from './manaRooms';

/** 등불 하나. x·y = 방 왼쪽 위에서 센 빛 가운데(칸), r = 닿는 거리(칸), peak = 가운데 밝기 0~1, sway = 일렁이는 폭 0~1. 난로는 그림이 따로 있어 art가 없다 */
export interface Lamp { x: number; y: number; r: number; peak: number; sway: number; art?: LampPic }
/** 등불 그림: left·top = 왼쪽 위 칸, z = 앞뒤를 가르는 줄 (벽에 걸린 것은 없다), order = 같은 탁자 위의 순서 */
export interface LampPic { kind: LampName; metal: LampMetal; left: number; top: number; z?: number; order: number }

/** 등불이 닿지 않는 구석의 밝기. 사람과 가구를 알아볼 만큼은 남긴다. lift = 어둠이 걷히는 정도, warm = 주황빛 */
export const ROOM_DIM = { lift: 0.62, warm: 0.26 };
/** 이번 화면에 불이 켜진 방 (light.ts computeLight가 채운다) */
export const litRooms = new Set<ManaRoom>();

const isLamp = (n: string): n is LampName => n in LAMP_KINDS;
/** 이 조각이 등불인가. 'candle'은 방에 어울리는 탁자 촛불이 된다 */
export const lampItem = (n: string) => n === 'candle' || isLamp(n);
/** 창이 하나도 없는 방 */
export const windowless = ({ plan: p }: ManaRoom) => !(p.windows.length || p.slits?.length || p.glass?.length || p.gothic?.length);
/** 지금 등불이 타는가. night = 창밖이 어두운 정도 0~1 */
export const lampsBurn = (r: ManaRoom, night: number) => windowless(r) || (night > 0 && litRooms.has(r));

/** 살림집에 더하는 촛불: 침대 곁 걸상 위와, 아무것도 없는 저녁 식탁 한가운데 */
function homeCandles(items: readonly Item[]): Item[] {
  const beds = items.filter((f) => f.n.startsWith('head'));
  return items.flatMap((f): Item[] => {
    if (f.z !== undefined || f.free) return [];
    if (/^stool/.test(f.n) && beds.some((b) => b.y + 1 === f.y && (b.x === f.x + 1 || b.x + ATLAS[`in|${b.n}`][2] === f.x))) return [{ n: 'candle', x: f.x, y: f.y - 0.6, z: f.y }];
    if (/^table(Plain|Oak|Red)$/.test(f.n) && !items.some((o) => o.z === f.y && o.x >= f.x && o.x < f.x + 3)) return [{ n: 'candle', x: f.x + 1, y: f.y - 1.1, z: f.y }];
    return [];
  });
}

/** 벽에 등을 거는 줄: 창과 그림을 거는 줄이고, 벽이 높은 방은 장 위로 한 줄 더 높다 */
const lampRow = (r: ManaRoom, y: number) => y - (wallRows(r.pack) > 3 ? 3 : 2);
/** x칸의 벽 바로 아래 바닥 줄 */
const floorTop = (r: ManaRoom, x: number) => { let y = 0; while (y < r.h && !r.floor.has(y * 64 + x)) y++; return y; };
/** 벽 앞의 무엇에도 가리지 않고 무엇도 가리지 않는 칸에, 벽 너비에 맞춰 고르게 건다 */
function wallSpots(r: ManaRoom): [x: number, floorRow: number][] {
  const { plan } = r, taken: { x: number; w: number; from: number; to: number }[] = [];
  const block = (x: number, w: number, from: number, to: number) => taken.push({ x, w, from, to });
  for (const f of plan.items) { const [, , w, h] = ATLAS[`in|${f.n}`]; block(f.x, w, f.y - h + 1, f.y); if (f.z === undefined && lampItem(f.n)) block(f.x - 1, 3, f.y - 4, f.y); } // 벽 앞에 선 촛대 바로 위에는 걸지 않는다
  for (const [n, x, y] of plan.wall ?? []) { const [, , w, h] = n === 'quest' ? [0, 0, 3, 2] : ATLAS[n === 'door' ? `in|door|${r.pack}` : `in|${n}`]; block(x, w, y - h + 1, y); }
  const boxes = plan.floor ?? [[1, 2, r.w - 2, r.exit[1] - 2] as const];
  for (const [x, y] of plan.glass ?? []) block(x, 1, y - 4, y - 1);
  for (const x of plan.windows) block(x, 2, floorTop(r, x) - 4, floorTop(r, x) - 1);
  for (const x of plan.slits ?? []) block(x, 1, floorTop(r, x) - 4, floorTop(r, x) - 1);
  for (const [x, y] of plan.gothic ?? []) block(x, 2, y - 4, y);
  if (plan.hearth !== undefined) block(plan.hearth - 1, 5, floorTop(r, plan.hearth + 1) - 4, floorTop(r, plan.hearth + 1));
  if (plan.fireplace) block(plan.fireplace[0] - 1, 5, plan.fireplace[1] - 6, plan.fireplace[1]);
  const stairs = (x: number, y: number, right: boolean) => block(right ? x : x - 3, 4, y - 5, y);
  if (plan.climb) stairs(plan.climb[0], plan.climb[1], !!plan.climbRight);
  if (plan.stair === 'up' || plan.stair === 'upRight') stairs(r.exit[0], r.exit[1], plan.stair === 'upRight');
  if (plan.slope) block(plan.slope[0] - 1, 8, plan.slope[1] - 7, plan.slope[1]);
  if (plan.hatch) block(plan.hatch[0] - 1, 2, plan.hatch[1] - 3, plan.hatch[1]);
  if (r.name === '마을 회관') block(3, 3, 0, 3); // 집무실의 레버와 열리는 벽 (mana.ts drawSecretWall)
  const out: [number, number][] = [];
  for (const [x0, y, w, h] of boxes) {
    if (w < 4 || h < 2) continue;
    const row = lampRow(r, y), n = r.name === DUNGEON_NAME ? Math.ceil(w / 14) : w >= 20 ? 4 : w >= 14 ? 3 : w >= 9 ? 2 : 1; // 던전은 어둑하게 둔다
    const free = (x: number) => {
      for (let k = row; k < y; k++) if ([x - 1, x, x + 1].some((c) => r.floor.has(k * 64 + c))) return false; // 문틀 곁도 비운다
      return !taken.some((t) => x < t.x + t.w && x + 1 > t.x && row >= Math.floor(t.from) && row <= t.to);
    };
    for (let k = 0; k < n; k++) {
      const want = x0 + ((k + 0.5) * w) / n - 0.5, reach = w / n / 2;
      const spot = Array.from({ length: w }, (_, d) => x0 + d).filter((x) => Math.abs(x - want) <= reach && free(x) && !out.some(([a, b]) => b === y && Math.abs(a - x) < 3)).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
      if (spot !== undefined) out.push([spot, y]);
    }
  }
  return out;
}

const made = new WeakMap<ManaRoom, readonly Lamp[]>();
/** 이 방의 등불 모두. 방마다 한 번만 셈한다 */
export function lampsOf(r: ManaRoom): readonly Lamp[] {
  let lamps = made.get(r);
  if (!lamps) made.set(r, lamps = findLamps(r));
  return lamps;
}
function findLamps(r: ManaRoom): Lamp[] {
  const { plan } = r, style = lampStyle(r.name), lamps: Lamp[] = [];
  if (plan.fireplace) lamps.push({ x: plan.fireplace[0] + 1, y: plan.fireplace[1] + 0.6, r: 9, peak: 1, sway: 0.1 });
  if (plan.hearth !== undefined) lamps.push({ x: plan.hearth + 1, y: floorTop(r, plan.hearth + 1) + 0.6, r: 7.5, peak: 0.95, sway: 0.1 });
  for (const f of [...plan.items, ...homeCandles(plan.items)]) {
    if (!lampItem(f.n)) continue;
    const kind = isLamp(f.n) ? f.n : style.table, { h, r: far, peak, sway } = LAMP_KINDS[kind];
    lamps.push({ x: f.x, y: f.y, r: far, peak, sway, art: { kind, metal: isLamp(f.n) ? style.metal : style.tableMetal, left: f.x, top: f.y + 1 - h, z: f.z ?? f.y, order: f.z === undefined ? 0 : 1 + f.x } });
  }
  for (const [x, y] of wallSpots(r)) {
    const { h, r: far, peak, sway } = LAMP_KINDS[style.wall];
    // 두 칸 높이 벽 촛대는 위아래가 비어 있어 반 칸 올려야 몸통이 제 줄에 든다
    lamps.push({ x, y: y - 0.2, r: far, peak, sway, art: { kind: style.wall, metal: style.metal, left: x, top: lampRow(r, y) - (h - 1) / 2, order: 0 } });
  }
  return lamps;
}

/** 일렁이는 불 하나. 바깥 가로등도 이것만 넘긴다 (render/mana.ts) */
type Flame = Pick<Lamp, 'x' | 'y' | 'sway'>;
const phaseOf = (lamp: Flame) => hash01(Math.round(lamp.x * 2), Math.round(lamp.y * 2), 761);
/** 지금 이 등불의 세기 (1 - sway ~ 1). 빠르기가 다른 물결 둘을 겹쳐 규칙이 눈에 띄지 않게 한다. 등불마다 어긋나게 흔들린다 */
export function flicker(lamp: Flame, now: number): number {
  const phase = phaseOf(lamp) * Math.PI * 2;
  const wave = 0.6 * Math.sin(now / 310 + phase) + 0.4 * Math.sin(now / 127 + phase * 3);
  return 1 - lamp.sway * (0.5 + 0.5 * wave);
}
/** 지금 보일 장: 0 = 꺼진 모습, 1~4 = 불꽃. 등불마다 어긋나게 돈다 */
export const lampFrame = (lamp: Lamp, burning: boolean, now: number) => (burning ? 1 + (Math.floor(now / 140 + phaseOf(lamp) * 97) % LAMP_FRAMES) : 0);
