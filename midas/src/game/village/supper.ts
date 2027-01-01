// 집 저녁상: 식탁 자리와 차려진 상의 자료 (G.suppers, 저장한다). 저녁은 이 집 식구 가운데 집에 온 사람만 상에서 먹는다.
// 음식은 늘 한 곳에만 있다: 곳간(pantry·goods·mealCredit) → 요리한 사람의 손 → 식탁. 손에 든 채 멈추면 자투리 끼니(mealCredit)로 돌아간다.
// 21시 결산(farmEconomy.ts eatDinnerFromPantry)은 그대로 있고, 상에서 먹은 몫(closeSupper)만 뺀다.
// 여기는 자료와 셈만 있다. 사람을 움직이고 곳간을 여는 일은 supperService.ts, 그림은 render/render.ts가 읽기만 한다.
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Building, HomeSupper, Npc, Plan, Pos } from '../core/types';
import { HOME_TABLES, I, houses, pass, insideHome } from '../map/map';

/** 일찍 자는 사람(아이·강꾼)은 이때부터 자지 않고 저녁을 기다린다 */
const EARLY = 19;
/** 저녁에 나가 놀던 사람이 집으로 떠나는 때 */
const HOMEWARD = 19.5;
/** 여관에 갔는데 음식을 못 받은 사람이 단념하는 때 */
const INN_LAST = 20;
export const SUPPER_END = 21;

/** 집으로 돌아와 저녁을 먹으려고 그만두는 쉬는 일. 일·여관·먹을 것 구하기·틀어박히기는 그만두지 않는다 */
const LEISURE = new Set(['eve', 'tavern', 'noon', 'rest', 'idle', 'square', 'visit', 'lock', 'book', 'gaze', 'tell', 'play']);
const SUPPER: Plan = { key: 'supper', label: '저녁상에 둘러앉는다', zone: 'home' };

/** 식탁 둘레의 자리: 서거나 앉는 칸, 바라볼 쪽, 제 그릇이 놓이는 곳(칸. 식탁의 왼쪽 위 칸에서 잰다) */
export interface TablePlace { pos: Pos; face: Pos; chair: boolean; plate: Pos }
interface HomeTable { places: TablePlace[]; overflow: TablePlace[]; /** 벽난로 앞 칸 */ hearth?: Pos; /** 앞뒤를 가르는 식탁의 줄 */ row: number; origin: Pos }
const tables = new Map<number, HomeTable | null>();

/** 이 집의 식탁. 식탁이 없는 집(주인공 집·초소·관저 등)은 null이고, 그 집 식구는 예전처럼 21시 결산으로만 먹는다 */
export function tableOf(h: Building): HomeTable | null {
  const known = tables.get(h.id);
  if (known !== undefined) return known;
  const spec = HOME_TABLES[h.name], room = spec?.up ? h.upper : h.warp;
  let made: HomeTable | null = null;
  if (spec && room && houses.includes(h)) {
    const [x, y] = [room.x + spec.at[0], room.y + spec.at[1]];
    const place = (dx: number, dy: number, fx: number, fy: number, px: number, py: number): TablePlace => ({ pos: [x + dx, y + dy], face: [fx, fy], chair: fy === 0, plate: [px, py] });
    const places = [
      place(0, 0, 1, 0, 0, 0.1), place(4, 0, -1, 0, 2, 0.1), // 의자 둘
      place(2, -1, 0, 1, 1, -0.2), place(2, 2, 0, -1, 1, 0.4), // 의자가 모자란 식구는 식탁 위아래에 선다
      place(1, -1, 0, 1, 0.5, -0.25), place(3, -1, 0, 1, 1.5, -0.25), place(1, 2, 0, -1, 0.4, 0.45), place(3, 2, 0, -1, 1.6, 0.45),
    ].filter((p) => pass(...p.pos));
    const hearth: Pos | undefined = spec.hearth === undefined ? undefined : [room.x + spec.hearth + 1, room.y + 2];
    const reserved = new Set(places.map((p) => I(...p.pos)));
    if (hearth) reserved.add(I(...hearth));
    const distance = ([fx, fy]: Pos) => Math.max(Math.abs(fy - y), x + 1 - fx, fx - (x + 3));
    const overflow = h.floors.filter(([fx, fy]) =>
      fx >= room.x && fy >= room.y && fx < room.x + room.w && fy < room.y + room.h &&
      pass(fx, fy) && !reserved.has(I(fx, fy)),
    ).sort((a, b) => distance(a) - distance(b)).map(([fx, fy]) =>
      place(fx - x, fy - y, Math.sign(x + 2 - fx), Math.sign(y - fy),
        Math.max(0, Math.min(2, fx - x - 1)), fy < y ? -0.25 : 0.45),
    );
    for (const p of overflow) p.chair = false;
    if (places.length) made = { places, overflow, row: y + 1, origin: [x + 1, y], hearth };
  }
  tables.set(h.id, made);
  return made;
}

export const isHome = (n: Npc) => insideHome(n.home, n.x, n.y);
export const supperOf = (h: Building): HomeSupper | undefined => G.suppers.find((s) => s.houseId === h.id && s.day === dayOf());
/** 먼저 온 사람부터 기존 자리, 그 다음은 식탁 가까운 빈 바닥 칸을 맡는다. */
export function placeOf(n: Npc): TablePlace | undefined {
  const table = tableOf(n.home);
  const k = supperOf(n.home)?.who.indexOf(n.id) ?? -1;
  if (!table || k < 0) return undefined;
  return table.places[k] ?? table.overflow[k - table.places.length];
}
/** 저녁상 의자에 앉아 있는가. 그림이 매 프레임 묻으므로 읽기만 한다 */
export function atSupperChair(n: Npc): boolean {
  if (n.key !== 'supper' || n.path?.length) return false;
  const p = placeOf(n);
  return !!p?.chair && p.pos[0] === n.x && p.pos[1] === n.y;
}
/** 요리한 사람이 식탁으로 나르는 음식 */
export const supperCarriedBy = (id: number) => G.suppers.find((s) => s.stage === 'carry' && s.cookId === id)?.plates[0]?.item;

const GRAINS = ['lampWheat', 'torchCorn'];
const READY = ['bread', 'stew', 'egg', 'milk'];
/** 곳간에서 꺼낸 것이 상에 오르는 모습: 곡식은 빵, 다른 작물은 수프, 빵·식사·달걀·우유는 그대로, 선물한 고기는 따뜻한 식사 */
export const plateOf = (id: string) => (id === 'meat' ? 'stew' : GRAINS.includes(id) ? 'bread' : READY.includes(id) ? id : 'soup');

/** 손에 들고 있던 음식을 자투리 끼니로 되돌린다 */
export function putBackPot(h: Building, s: HomeSupper) {
  if (s.stage !== 'carry') return;
  h.mealCredit = (h.mealCredit ?? 0) + s.plates.reduce((sum, p) => sum + p.meals, 0);
  s.plates = [];
  s.stage = 'cook';
}
/** 21시 결산이 부른다: 나르다 만 음식은 되돌리고, 상에서 이미 먹은 끼니 수를 돌려준다 */
export function closeSupper(h: Building): number {
  const s = supperOf(h);
  if (!s) return 0;
  putBackPot(h, s);
  return s.plates.reduce((sum, p) => sum + p.meals, 0);
}

/**
 * 저녁에 집으로 가 상에 앉을 사람의 일과. base = 직업표, p = 성향으로 고른 일. 해당하지 않으면 null (schedule.ts plan).
 * 자료를 읽기만 한다. 여관에서 먹었거나 음식을 기다리는 사람은 여관에 남는다
 */
export function supperPlanFor(n: Npc, h: number, base: Plan, p: Plan): Plan | null {
  if (h < EARLY || h >= SUPPER_END || n.outsider || n.home.visitor || !tableOf(n.home)) return null;
  const s = supperOf(n.home);
  if (base.key === 'sleep') {
    const over = s?.stage === 'table' ? G.mins >= (s.until ?? 0) : h >= SUPPER_END - 0.25;
    return over ? null : SUPPER;
  }
  if (h < HOMEWARD || !LEISURE.has(p.key ?? '')) return null;
  // 이미 집 상에 온 사람은 여관 일과가 되어도 남는다 (요리하다 말고 나가면 온 식구가 기다린다)
  if (p.zone === 'inn' && !s?.who.includes(n.id) && (h < INN_LAST || n.ateOut === dayOf() || G.dishes.some((d) => d.guestId === n.id))) return null;
  return SUPPER;
}
