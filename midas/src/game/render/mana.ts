// Mana Seed 그림: 야외 전체(성 안팎의 땅·건물·숲)와 살림집·가게·일터 방, 사람을 그린다 (사람은 render/manaPeople.ts). 짐승은 아직 옛 그림이다.
// 칸·문·막힌 자리는 하나도 바꾸지 않는다. Mana Seed 한 칸(16점)을 지도 한 칸에 맞춘다.
// 그림은 유료라 깃과 게임 빌드에 넣지 않는다. 개발 서버는 midas/mana-seed/를 그대로 내주고, 배포판은 에셋 프로젝트에서 받는다 (npm run deploy:assets, ../vercel.json).
// 땅·집·소품은 npm run mana가 유료 팩에서 묶은 mana-seed/place/에서 온다. 조각표는 render/manaPlace.ts, 건물 자리는 render/manaTown.ts, 성 밖 숲·울타리·절벽 자리는 render/manaWild.ts, 방 안은 render/manaRooms.ts.
// (import로 부르면 빌드에 그림이 실리므로 주소로만 불러온다).

import { crateEmpty } from '../map/dungeonCrates';
import { secretMovedAt } from '../map/secretWall';
import { hash01 } from '../core/random';
import { isWet, type Season } from '../core/time';
import { bigPlantOf, cropAt, cropIdAt, growthFrame, isDead, isWilted, plantStage } from '../map/crops';
import { G } from '../core/state';
import { P } from '../player/player';
import { B, BIG_TREES, BOULDERS, dynamicGround, HALL_SECRET, HERB_NODES, I, LOGGING_TREES, OUTDOOR_H, H, W, pass, structBid, tile, warpRoom, type BigTreeKind, type FiberKind, type FlowerKind, type HerbKind, type LogTreeKind, type OreKind } from '../map/map';
import { CREMATORY } from '../map/cellarRooms';
import { F_BARREL, F_CHEST, F_SACK } from '../map/furniture';
import { FIELD, FIELD_ROCK, FIELD_STUMP, FIELD_WEEDS, HOME_FIELD, GRAVE, LAKE, RIVER, ROAD, STALL, STONE, TREE, WALL, WELL } from '../map/tiles';
import { crop } from '../map/traces';
import { DECO_ART, DECO_LIGHT, DECO_TURN, fenceCut } from './manaDeco';
import { ATLAS, CROP_ART, CROP_STAGES, FOUNTAIN_FRAMES, TREES, WANG_AT, WANG_COL } from './manaPlace';
import { GATE_YARD, HALL_COURT, PLAN_LAWNS, PLAN_STEPS, waterUnder } from '../map/townPlan';
import { fenceCells, PLAN_FENCES, PLAN_PLOTS, PROP_KINDS, propCells, SHOP_POSTS, TOWN_PROPS, WORN_EARTH, type PropKind } from '../map/townProps';
import { bigFile, BIGS, BOARDS, FALL, FOUNTAIN, housePlan, MANA_HOUSES, PLACE_FILES, PLAZA, SIDE_WALLS, TOWN_GROUND, WHEEL, WILD_HOUSES, type ManaHouse } from './manaTown';
import { loadManaPeople, manaImage } from './manaPeople';
import { LAMP_KINDS, lampCut } from './lampArt';
import { flicker, lampFrame, lampItem, lampsBurn, lampsOf } from './roomLamps';
import { isInnPack, LONE_ROOMS, MANA_ROOMS, ROOM_PACK, wallRows, wornLook, type Item, type RoomPack, type RoomPlan } from './manaRooms';
import { CAVE_Y } from '../map/caves';
import { isDepleted } from '../rules/gathering';
import { drawCave } from './caves';
import { drawEternal, drawShrineDoor } from './eternal';
import { drawSouthwest, laySouthwest } from './southwest';
import { BRIDGES, buildWild, cellAt, fairyAt, SIGNS, isLake, isMidas, isStoneRoad, isStoneYard, isTrail, TOWN_CLIFFS, type Wild } from './manaWild';
import { WAGON, WARES, wagonHere } from '../village/wagon';
import { oldRow, standSlices, type Pixels, type Slice } from './standRows';
import { wheelFrame } from './watermill';
import { setArtCell } from './screen';
import { canvas } from './world';

const T = 16; // Mana Seed 한 칸
/** 새 그림을 쓰나. 그림을 다 불러와야 켜진다 */
export let manaOn = false;

type Area = readonly [x: number, y: number, w: number, h: number];
const within = (areas: readonly Area[], x: number, y: number) => areas.some(([ax, ay, w, h]) => x >= ax && y >= ay && x < ax + w && y < ay + h);
const inside = (r: { x: number; y: number; w: number; h: number }, x: number, y: number) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
/** 새 땅 그림을 까는 칸인가 (야외 전체) */
export const inManaArea = (x: number, y: number) => manaOn && x >= 0 && x < W && y >= 0 && y < OUTDOOR_H;

// ───────── 그림 불러오기 ─────────
const art = new Map<string, HTMLImageElement>();
/** 묶은 그림 한 장 (render/weather.ts가 쓴다). manaOn일 때만 부른다 */
export const manaArt = (name: string) => art.get(name)!;
/** 새 그림을 불러오고 켠다. 하나라도 없으면 옛 그림으로 둔다. 개발 서버와 폰 시험판에서만 ?old로 옛 그림을 견줘 볼 수 있다 */
export async function loadMana() {
  if ((import.meta.env.DEV || import.meta.env.MODE === 'phone') && new URLSearchParams(window.location.search).has('old')) return;
  try {
    await Promise.all([loadManaPeople(), ...PLACE_FILES.map(async (name) => { art.set(name, await manaImage(`place/${name}`)); })]);
    fillers = findFillers();
    wild = buildWild();
    manaOn = true;
    setArtCell(T); // 작게 봐도 16점이 다 보이게 캔버스를 촘촘하게 한다 (screen.ts layoutScreen)
  } catch (err) {
    console.warn('[midas] Mana Seed 그림이 없어 옛 그림으로 연다. midas/mana-seed/ 폴더를 확인하고 npm run mana를 돌린다', err);
  }
}

type Cell = readonly [number, number];
/** 묶은 그림(place.png)의 조각 하나를 찍는다. sub = 그 조각 안의 일부 (칸) */
function stamp(g: CanvasRenderingContext2D, name: string, x: number, y: number, sub?: readonly [number, number, number, number]) {
  const [ax, ay, aw, ah] = ATLAS[name];
  const [sx, sy, w, h] = sub ?? [0, 0, aw, ah];
  g.drawImage(art.get('place')!, (ax + sx) * T, (ay + sy) * T, w * T, h * T, x * T, y * T, w * T, h * T);
}
const made = new Map<string, HTMLCanvasElement>();
function once(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  let c = made.get(key);
  if (!c) {
    const [cv, g] = canvas(w * T, h * T);
    draw(g);
    made.set(key, c = cv);
  }
  return c;
}
/** 조각 하나를 그대로 한 장으로 */
const piece = (name: string) => once(name, ATLAS[name][2], ATLAS[name][3], (g) => stamp(g, name, 0, 0));
const mix = (a: number, b: number) => hash01(a, b, 1016);
/** 문 위에 얹는 그림. 문짝은 양옆으로 열려 있다: 금이 가면 문짝에 쪼개진 자국이 나고, 부서지면 문짝이 뜯겨 판자가 문간에 널린다 */
const doorHurt = (broken: boolean) => once(`doorHurt${broken}`, 2, 2, (g) => {
  const put = (c: string, ...rects: [number, number, number, number][]) => { g.fillStyle = c; for (const r of rects) g.fillRect(...r); };
  /** 비스듬히 넘어진 판자. 위는 밝고 아래는 어둡다 */
  const plank = (x: number, y: number, n: number, up: number) => {
    for (let k = 0; k < n; k++) { const py = y - Math.floor(k * up); put('#2a1a10', [x + k, py - 1, 1, 5]); put('#a87848', [x + k, py, 1, 1]); put('#7a5230', [x + k, py + 1, 1, 2]); }
  };
  if (!broken) return put('#e0b880', [3, 12, 1, 4], [4, 16, 1, 3], [5, 19, 1, 2], [27, 9, 1, 3], [26, 12, 1, 4], [27, 16, 1, 5]);
  put('#16100c', [1, 9, 6, 5], [3, 14, 4, 4], [2, 23, 5, 4], [25, 6, 5, 6], [25, 12, 3, 5], [26, 22, 4, 5]);
  put('#c89860', [1, 8, 2, 1], [6, 14, 1, 3], [2, 22, 2, 1], [25, 17, 2, 1], [29, 12, 1, 2], [28, 21, 2, 1]);
  plank(6, 27, 19, 0.75);
  plank(9, 18, 14, -0.45);
  plank(1, 29, 11, 0.1);
  plank(20, 29, 10, -0.05);
});
/** 색조 두 개를 곱한다 */
export const mulTint = (a: number, b: number) => [16, 8, 0].reduce((n, k) => n | (Math.round((((a >> k) & 255) * ((b >> k) & 255)) / 255) << k), 0);

// ───────── 건물 자리 ─────────
/** 집마다 건물 번호 (문 칸의 번호). 불 켜진 집을 가릴 때 쓴다 */
const houseBid = (h: ManaHouse) => structBid[I(h.x + h.door, h.y)];
/** 옛 타일(건물·성벽·나무·소품)을 걷어내는 칸: 야외 전체와 새 그림으로 바꾼 방 (그 그림자도 뺀다) */
export const manaHides = (i: number) => manaOn && (i < W * OUTDOOR_H || !!manaRoomAt(i % W, (i / W) | 0));
export const manaShadows = () => (manaOn ? [
  ...[...MANA_HOUSES, ...WILD_HOUSES].map((h) => ({ x: h.x, y: h.y - 5, w: h.w, h: 6, round: false })),
  ...BIGS.flatMap((b) => b.at.flatMap(([x, y]) => (b.shade ?? []).map(([a, c, w, h]) => ({ x: x + a, y: y + c, w, h, round: false })))),
  ...BIGS.filter((b) => b.name !== 'garden' && !b.depth && !b.shade).flatMap((b) => b.at.map(([x, y]) => ({ x: x + b.solid[0], y: y + b.solid[1] + (b.eaves ?? 0), w: b.solid[2], h: b.solid[3] - (b.eaves ?? 0), round: false }))),
] : []);
/** 막혀 있는데 새 건물 그림이 덮지 않는 칸에 세우는 소품. 옛 그림의 계단·기둥·처마가 막던 자리다 */
export interface Filler { x: number; y: number; name: string }
let fillers: Filler[] = [];
/** 성 밖에 세우는 것 (render/manaWild.ts) */
let wild: Wild = { props: [], floor: new Set(), litter: new Set(), cliffs: [], bare: new Set(), fires: [] };
export const manaFillers = () => fillers;
/** 저택 돌담 안의 닿지 못하는 뒤뜰: 짐짝 대신 덤불을 드문드문 세우고 나머지는 잔디로 둔다 */
export const MANOR_YARD = { x: 170, y: 78, w: 34, h: 30 };
export function findFillers(): Filler[] {
  const taken = new Set<number>();
  const block = (x: number, y: number, w: number, h: number) => { for (let b = Math.floor(y); b < y + h; b++) for (let a = Math.floor(x); a < x + w; a++) taken.add(I(a, b)); };
  for (const h of MANA_HOUSES) block(h.x, h.y - 6, h.w, 7);
  for (const b of BIGS) for (const [x, y] of b.at) block(Math.round(x) + b.solid[0], Math.round(y) + b.solid[1], b.solid[2], b.solid[3]); // 견본 집은 칸에 어긋나게 선다. 한 귀퉁이만 걸친 칸은 빈칸으로 본다
  for (const s of SIDE_WALLS) block(s.x, s.y0, s.w, s.y1 - s.y0 + 1);
  for (const [x, y] of BOARDS) block(x, y, 2, 2);
  block(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.w, FOUNTAIN.h);
  for (const t of LOGGING_TREES) taken.add(I(t.x, t.y));
  for (const b of BOULDERS) block(b.x, b.y, 2, 1);
  for (const t of BIG_TREES) if (t.base) block(t.base.x, t.base.y, t.base.w, t.base.h);
  for (const c of TOWN_CLIFFS) taken.add(I(c.x, c.y));
  for (const [, x, y] of propCells()) taken.add(I(x, y));
  const bare = (x: number, y: number) => within(TOWN_GROUND, x, y) && (tile[I(x, y)] === WALL || tile[I(x, y)] === STALL) && !taken.has(I(x, y)) && !dynamicGround.has(I(x, y)); // 축사처럼 게임이 세운 건물은 제 그림이 있다
  // 걷는 칸과 맞닿은 칸은 꼭 소품이 가린다(두 칸 높이라 바로 위 칸도 함께). 아무도 못 들어가는 속은 잔디에 덤불만 드문드문 둔다
  const edge = (x: number, y: number) => !inside(MANOR_YARD, x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => pass(x + a, y + b));
  const out: Filler[] = [], hidden = new Set<number>();
  for (const [ax, ay, w, h] of TOWN_GROUND) for (let y = ay + h - 1; y >= ay; y--) for (let x = ax; x < ax + w; x++) {
    if (!bare(x, y) || hidden.has(I(x, y))) continue;
    if (edge(x, y)) { out.push({ x, y, name: ['shrub', 'shrub', 'plant', 'wood'][Math.floor(mix(x, y) * 4)] }); hidden.add(I(x, y - 1)); }
    else if (mix(x, y) < 0.22) out.push({ x, y, name: mix(y, x) < 0.8 ? 'shrub' : 'plant' });
  }
  return out;
}

// ───────── 소품·울타리·텃밭 (자리는 map/townProps.ts, 조각은 render/manaDeco.ts) ─────────
/** 세워 두는 그림 하나. x·y = 그림 왼쪽 위 칸, z = 앞뒤를 가리는 줄, flat = 사람 밑 */
interface Deco { name: string; x: number; y: number; z: number; flat?: boolean; rug?: boolean; turn?: boolean; bloom?: boolean; prop?: string }
const PLOT_CROPS = 3;
const decos: readonly Deco[] = [
  ...TOWN_PROPS.flatMap(([name, at]) => {
    const [, [, , , h], dx = 0, dy = 0] = DECO_ART[name], kind: PropKind = PROP_KINDS[name];
    return at.map(([x, y]): Deco => ({ name: `deco|${name}`, x: x - dx, y: y + 1 + dy - h, z: y + (kind.depthOffset ?? 0), flat: kind.flat, rug: kind.rug, turn: name in DECO_TURN, bloom: kind.bloom, prop: name }));
  }),
  ...SHOP_POSTS.flatMap(({ shop, at: [x, y] }): Deco[] => [{ name: 'shopPost', x: x - 1, y: y - 4, z: y }, { name: `shopIcon|${shop}`, x: x + 1.0625, y: y - 2, z: y + 0.01 }]),
  ...PLAN_FENCES.flatMap((f) => fenceCells(f).map((c): Deco => { const name = fenceCut(f.kind, c.side, c.part, c.y); return { name, x: c.x, y: c.y + 1 - ATLAS[name][3], z: c.y }; })),
  ...PLAN_PLOTS.flatMap(({ at: [x, y, w, h], grows }): Deco[] => {
    const out: Deco[] = [], edge = (cx: number, cy: number, side: string, part: number, z: number) => out.push({ name: fenceCut('ranch', side, part, 0), x: cx, y: cy, z });
    for (let k = 0; k < w; k++) for (const [side, cy, z] of [['top', y - 0.1875, y], ['bottom', y + h - 0.8125, y + h - 0.9]] as const) if (side === 'top' || k !== w >> 1) edge(x + k, cy, side, k === 0 ? 0 : k === w - 1 ? 2 : 1, z);
    for (let k = 1; k < h - 1; k++) { edge(x, y + k, 'left', 0, y + k); edge(x + w - 1, y + k, 'right', 0, y + k); }
    for (let b = 1; b < h; b++) for (let a = 0; a < w - 1; a++) {
      const name = grows === 'herbs' || grows === 'flowers' ? `plot|${grows}|${(a + b) % 3}` : `crop|${grows}|${CROP_STAGES - 1 - ((a + b) % PLOT_CROPS)}`;
      out.push({ name, x: x + a + 0.5, y: y + b + (grows === 'herbs' ? -0.25 : -1.25), z: y + b - 0.5, bloom: true });
    }
    return out;
  }),
];
/** 작물 그림은 한 시트에 자란 차례로 나란하다. 그 밖의 소품은 조각 그대로 */
const decoPic = (name: string) => {
  if (!name.startsWith('crop|')) return piece(name);
  const [, id, step] = name.split('|');
  return once(name, 1, 2, (g) => stamp(g, `crop|${id}`, 0, 0, [Number(step), 0, 1, 2]));
};
const isPlotSoil = (x: number, y: number) => PLAN_PLOTS.some(({ at: [px, py, w, h] }) => x >= px && y >= py && x < px + w && y < py + h);

// ───────── 땅 ─────────
/** 결 하나를 얹는다. has = 그 칸에 결이 있나. 칸 가운데 넷을 귀퉁이로 보고 조각을 골라 반 칸씩 밀어 그리므로 경계가 칸 가장자리에 온다 */
function lay(g: CanvasRenderingContext2D, name: string, first: number, w: number, h: number, has: (x: number, y: number) => boolean) {
  for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) {
    const at = WANG_AT[(has(x - 1, y - 1) ? 1 : 0) + (has(x, y - 1) ? 2 : 0) + (has(x - 1, y) ? 4 : 0) + (has(x, y) ? 8 : 0)];
    if (at) stamp(g, name, x - 0.5, y - 0.5, [first + at[0], at[1], 1, 1]);
  }
}
const turf = (g: CanvasRenderingContext2D, season: Season, x: number, y: number, seedX: number, seedY: number) => stamp(g, `ground|${season}`, x, y, [1, 2 + Math.floor(mix(seedX, seedY) * 5), 1, 1]);
const at = (x: number, y: number) => tile[cellAt(x, y)];
/** 땅 그림은 24칸 네모로 나눠, 화면에 들어올 때 한 장씩 만든다 (성 안 전체를 한 장으로 만들면 첫 장면이 멈칫한다) */
const CHUNK = 24;
/** 갖고 있을 땅 그림 장 수. 넘치면 오래 안 쓴 것부터 버린다 (한 장이 0.6MB라 야외 전체를 들고 있으면 폰에 무겁다) */
const CHUNKS_KEPT = 24;
/** 지금 갖고 있을 장 수. 관전 모드로 멀리 보면 한 화면에 드는 장이 더 많다. 그보다 적게 들고 있으면 매 장면 다시 그린다 */
let chunksKept = CHUNKS_KEPT;
const chunkUse: string[] = [];
/** 말 우리와 학교 닭장에 발길로 닳은 맨흙 */
const isWorn = (x: number, y: number) => WORN_EARTH.some(([cx, cy, rx, ry]) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1);
const isPlain = (x: number, y: number) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const t = at(x + a, y + b); if (t === ROAD || t === LAKE || t === RIVER || isTrail(x + a, y + b) || isWorn(x + a, y + b) || isStoneYard(x + a, y + b)) return false; } return true; };
// 짙은 풀은 서너 칸씩 뭉쳐 난다. 길·물과 붙으면 이음새가 어긋나 한 칸 띄운다
const softness = (x: number, y: number) => { let n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) n += mix((x + a) >> 1, ((y + b) >> 1) + 40); return n / 9; };
/** 버섯이 돋는 자리에서 가장 가까운 버섯까지의 거리 (칸). 가장자리가 들쭉날쭉하게 조금 흔든다 */
const MUSHROOMS = HERB_NODES.filter((h) => h.herb === 'mushroom');
const shroomNear = (x: number, y: number) => MUSHROOMS.reduce((d, h) => Math.min(d, Math.hypot(h.x - x, h.y - y)), 9) + mix(x + 3, y + 71) * 0.7;
/** 버섯 둘레에 깔리는 숲 바닥: 가을은 낙엽, 봄·여름은 덤불 풀 */
const isShroomBed = (x: number, y: number) => shroomNear(x, y) < 1.9 && isPlain(x, y);
const DOORSTEPS = new Set([...MANA_HOUSES.map((h) => I(h.x + h.door, h.y + 1)), ...BIGS.flatMap((b) => (b.door ? [I(b.door[0], b.door[1] + 1)] : []))]);
/** 남문 문루가 선 자리와 그 앞 */
const GATE_FRONT = [133, 181, 9, 7] as const;
/** 회관과 남문의 탑이 선 칸까지 길을 깔아 탑 모서리로 풀이 비치지 않게 한다 */
const isPaved = (x: number, y: number) => isStoneRoad(x, y) || within([HALL_COURT, GATE_YARD, GATE_FRONT], x, y) || DOORSTEPS.has(cellAt(x, y)) || isStoneYard(x, y);
/** 물: 호수·개울과, 돌다리·부두 밑으로 이어지는 물 */
const isWater = (x: number, y: number) => isLake(x, y) || waterUnder(x, y);
/** 깊은 물: 둘레 여덟 칸이 모두 물 */
const isDeep = (x: number, y: number) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!isWater(x + a, y + b)) return false; return true; };
/** 강을 따라 두 바퀴 도는 무지개빛. 지도 좌표로 매겨 땅 그림이 나뉘는 자리에서도 이어진다 */
const rainbow = (g: CanvasRenderingContext2D, X: number, Y: number) => {
  const sky = g.createLinearGradient((80 - X) * T, -Y * T, (100 - X) * T, (72 - Y) * T);
  for (let k = 0; k <= 24; k++) sky.addColorStop(k / 24, `hsl(${(250 + k * 30) % 360} 85% 68%)`);
  return sky;
};
/** 미다스 강: 물결의 밝기만 남긴 물 그림에 무지개빛을 곱한다 */
function layMidas(g: CanvasRenderingContext2D, season: Season, X: number, Y: number) {
  const has = (x: number, y: number) => isMidas(X + x, Y + y);
  let any = false;
  for (let y = -1; y <= CHUNK && !any; y++) for (let x = -1; x <= CHUNK && !any; x++) any = has(x, y);
  if (!any) return;
  lay(g, `water|${season}`, 0, CHUNK, CHUNK, has);
  const [cv, m] = canvas(CHUNK * T, CHUNK * T), [mask, mg] = canvas(CHUNK * T, CHUNK * T);
  lay(mg, 'midas', 0, CHUNK, CHUNK, has);
  m.drawImage(mask, 0, 0);
  m.globalCompositeOperation = 'multiply';
  m.fillStyle = rainbow(m, X, Y);
  m.fillRect(0, 0, CHUNK * T, CHUNK * T);
  m.globalCompositeOperation = 'destination-in';
  m.drawImage(mask, 0, 0);
  g.drawImage(cv, 0, 0);
}
/** 다리·잔교, 절벽과 돌계단 */
function layStructures(g: CanvasRenderingContext2D, season: Season, X: number, Y: number) {
  const near = (x: number, y: number, w: number, h: number) => x < X + CHUNK && y < Y + CHUNK && x + w > X && y + h > Y;
  for (const [bx, by, w] of BRIDGES) if (near(bx, by - 1, w, 5)) for (let k = 0; k < w; k++) {
    if (k > 0 && k < w - 1) stamp(g, 'bridgeRail', bx + k - X, by - 1 - Y, [(k - 1) % 4, 0, 1, 1]);
    stamp(g, 'bridge', bx + k - X, by - Y, [k === 0 ? 0 : k === w - 1 ? 5 : 1 + ((k - 1) % 4), 0, 1, 4]);
  }
  for (const c of wild.cliffs) if (near(c.x, c.y, 1, 1)) stamp(g, `cliff|${season}`, c.x - X, c.y - Y, [c.col - 17, c.row, 1, 1]);
  for (const [sx, sy, w, h] of PLAN_STEPS) if (near(sx, sy, w, h)) for (let k = 0; k < h; k++) for (let c = 0; c < w; c++) stamp(g, `steps|${season}`, sx + c - X, sy + k - Y, [c === 0 ? 0 : c === w - 1 ? 2 : 1, k === h - 1 ? 3 : 2 + (k % 2), 1, 1]);
}
/** 요정의 심연은 푸른 보랏빛이 돌고, 숲 바닥은 그늘진다 */
function shadeWild(g: CanvasRenderingContext2D, X: number, Y: number) {
  for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
    if (wild.floor.has(cellAt(X + x, Y + y))) { g.fillStyle = 'rgba(16,14,40,0.42)'; g.fillRect(x * T, y * T, T, T); }
    const fairy = fairyAt(X + x, Y + y);
    if (fairy > 0) { g.fillStyle = `rgba(58,44,170,${(fairy * 0.26).toFixed(3)})`; g.fillRect(x * T, y * T, T, T); }
  }
}
function groundPic(season: Season, cx: number, cy: number) {
  const key = `ground|${season}|${cx}|${cy}`, was = chunkUse.indexOf(key);
  if (was >= 0) chunkUse.splice(was, 1);
  chunkUse.push(key);
  while (chunkUse.length > chunksKept) made.delete(chunkUse.shift()!);
  return once(key, CHUNK, CHUNK, (g) => {
    const X = cx * CHUNK, Y = cy * CHUNK;
    for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) turf(g, season, x, y, X + x, Y + y);
    lay(g, `ground|${season}`, WANG_COL.meadow, CHUNK, CHUNK, (x, y) => isPlain(X + x, Y + y) && (wild.floor.has(cellAt(X + x, Y + y)) || softness(X + x, Y + y) > 0.6 - 0.12 * fairyAt(X + x, Y + y)));
    lay(g, `ground|${season}`, WANG_COL.dirt, CHUNK, CHUNK, (x, y) => isTrail(X + x, Y + y) || isWorn(X + x, Y + y) || isPlotSoil(X + x, Y + y));
    lay(g, `ground|${season}`, WANG_COL.cobble, CHUNK, CHUNK, (x, y) => isPaved(X + x, Y + y));
    lay(g, `water|${season}`, 0, CHUNK, CHUNK, (x, y) => isWater(X + x, Y + y));
    lay(g, `deep|${season}`, 0, CHUNK, CHUNK, (x, y) => isDeep(X + x, Y + y));
    layMidas(g, season, X, Y);
    // 성 밖 풀밭: 떨어진 잎과 잔풀
    for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
      const wx = X + x, wy = Y + y, r = mix(wx + 11, wy);
      if (r < 0.07 && !within(TOWN_GROUND, wx, wy) && !isPaved(wx, wy) && isPlain(wx, wy) && !wild.litter.has(cellAt(wx, wy)) && softness(wx, wy) < 0.5) stamp(g, `speck|${season}`, x, y, [Math.floor(r * 57), wy % 2, 1, 1]);
    }
    if (season !== '겨울') lay(g, `litter|${season}`, 0, CHUNK, CHUNK, (x, y) => wild.litter.has(cellAt(X + x, Y + y)) && isPlain(X + x, Y + y) && !within(TOWN_GROUND, X + x, Y + y));
    if (season !== '겨울') {
      lay(g, `litter|${season}`, 0, CHUNK, CHUNK, (x, y) => isShroomBed(X + x, Y + y));
      for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
        const wx = X + x, wy = Y + y, r = mix(wx + 17, wy + 5);
        if (r < 0.2 && shroomNear(wx, wy) < 3.2 && !MUSHROOMS.some((h) => h.x === wx && h.y === wy) && isPlain(wx, wy) && pass(wx, wy)) stamp(g, `twigs|${season}`, x, y, [r < 0.1 ? 0 : 1, 0, 1, 1]);
      }
    }
    laySouthwest(g, manaArt, season, X, Y, CHUNK);
    layStructures(g, season, X, Y);
    shadeWild(g, X, Y);
    // 광장 가운데는 테두리 두른 돌판
    for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
      const px = X + x - PLAZA.x, py = Y + y - PLAZA.y;
      if (px < 0 || py < 0 || px >= PLAZA.w || py >= PLAZA.h || within(PLAN_LAWNS, X + x, Y + y)) continue;
      const ex = px === 0 ? 0 : px === PLAZA.w - 1 ? 2 : 1, ey = py === 0 ? 0 : py === PLAZA.h - 1 ? 2 : 1;
      stamp(g, 'pave', x, y, ex === 1 && ey === 1 && px % 6 > 3 && py % 6 > 3 ? [px % 6 - 1, py % 6 - 4, 1, 1] : [ex, ey, 1, 1]);
    }
  });
}
const AROUND: readonly Cell[] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
/** 밭 흙. look = 0 맨 흙, 1 간 흙, 2 젖은 흙. 잔해가 덮인 칸은 풀밭 그대로 둔다 (null). 이웃 여덟 칸에 맞춰 가장자리가 풀로 이어진다 */
export function manaSoil(i: number, look: number, season: Season): HTMLCanvasElement | null {
  const kind = tile[i];
  if (kind !== HOME_FIELD && kind !== FIELD) return null;
  const near = AROUND.reduce((n, [dx, dy], k) => n | (tile[i + dx + dy * W] === kind ? 1 << k : 0), 0);
  return once(`soil|${season}|${look}|${near}|${i % 5}`, 1, 1, (g) => {
    turf(g, season, 0, 0, i % 5, 7);
    lay(g, `ground|${season}`, WANG_COL.dirt, 1, 1, (x, y) => (x === 0 && y === 0) || !!(near & (1 << AROUND.findIndex(([dx, dy]) => dx === x && dy === y))));
    if (!look) return;
    // 간 고랑은 풀과 맞닿은 쪽만 두 점 들여 둘레에 맨 흙이 보이게 한다
    const inset = (dx: number, dy: number) => (near & (1 << AROUND.findIndex(([a, b]) => a === dx && b === dy)) ? 0 : 2);
    const l = inset(-1, 0), t = inset(0, -1), r = inset(1, 0), b = inset(0, 1);
    const [ax, ay] = ATLAS[look === 2 ? 'soilWet' : 'soilDry'];
    g.drawImage(art.get('place')!, ax * T + l, ay * T + t, T - l - r, T - t - b, l, t, T - l - r, T - t - b);
  });
}
/** 세워 두는 그림과 칸 너비에서 벗어난 만큼. 그림은 칸 아래 가운데에 맞춘다 */
export const manaTree = (kind: LogTreeKind, stump: boolean, season: Season) => {
  const name = TREES[kind as keyof typeof TREES];
  return name ? piece(`${stump ? 'stump' : 'tree'}|${name}|${season}`) : null;
};
export const manaRock = (broken: boolean, season: Season) => piece(`${broken ? 'rubble' : 'rock'}|${season}`);
export const manaGrass = (cut: boolean, i: number, season: Season) => piece(cut ? `grassCut|${season}` : `grass${i % 3}|${season}`);
export const manaFlower = (kind: FlowerKind, gone: boolean, season: Season) => piece(gone ? `bare|${season}` : `flower|${kind}`);
/** 약초: 이름에 꼭 맞는 그림이 팩에 없어 버섯과 잎 풀 두 가지로 나눈다. 버섯은 자리마다 다른 것이 돋는다 (가을의 붉은 것과 노란 것은 낙엽에 묻혀 뺀다) */
export const manaHerb = (kind: HerbKind, gone: boolean, season: Season, i = 0) => {
  if (gone || kind !== 'mushroom') return piece(gone ? `bare|${season}` : `herb|${season}`);
  const kinds = season === '가을' ? [0, 1, 4] : [0, 1, 2, 3, 4], k = kinds[Math.floor(mix(i, 31) * kinds.length)];
  return once(`shroom|${season}|${k}`, 1, 1, (g) => stamp(g, `shrooms|${season}`, 0, 0, [k, 0, 1, 1]));
};
export const manaBerry = (gone: boolean, season: Season) => piece(gone ? `roundBush|${season}` : `berries|${season}`);
export const manaWell = () => piece('well');
/** 광맥 한 칸과 돌 광맥 (두 칸 너비 바위). 다 캐면 잔돌이 남는다 */
export const manaOre = (kind: OreKind, gone: boolean, season: Season) => piece(gone ? `rubble|${season}` : kind === 'stone' ? `rock|${season}` : `ore|${kind}`);
/** 섬유 식물 */
export const manaFiber = (kind: FiberKind, gone: boolean, season: Season) => piece(gone ? `bare|${season}` : `fiber|${kind}`);
/** 벨 수 있는 큰 나무: 밑동 너비에 맞춰 세 칸에 하나씩 나란히 선다. 마른 고목은 부러진 밑동과 쓰러진 줄기다. x = 밑동 왼쪽 끝에서 몇째 칸 */
export function manaBigTree(t: { id: number; kind: BigTreeKind; base: { w: number } | null }, stump: boolean, season: Season): { im: HTMLCanvasElement; x: number }[] {
  if (!t.base) return []; // 밑동 칸이 없는 나무는 막지도 베지도 못한다
  const n = Math.max(1, Math.round(t.base.w / 3)), step = t.base.w / n;
  return Array.from({ length: n }, (_, k) => ({
    im: piece(`${stump ? 'bigStump' : t.kind === 'deadwood' ? (k % 2 ? 'log' : 'bigStump') : `forest${(t.id + k) % 5 === 4 ? 2 : (t.id + k) % 2}`}|${season}`),
    x: step * (k + 0.5) - 0.5,
  }));
}
/** 밭 잔해 */
export const manaDebris = (i: number, season: Season) => {
  const t = tile[i];
  return t === FIELD_ROCK ? piece(`stone${i % 3}|${season}`) : t === FIELD_WEEDS ? piece(`grass${i % 3}|${season}`) : t === FIELD_STUMP ? piece(`stump|maple|${season}`) : t === GRAVE ? piece(`stone2|${season}`) : null;
};
/** 밭 작물과 물들일 색 (시들면 누렇게, 죽으면 갈색). 팩에 없는 작물과 한 몸이 된 큰 박은 null (옛 그림) */
export function manaCrop(i: number): { im: HTMLCanvasElement; tint: number } | null {
  const crop = cropAt(i), id = cropIdAt(i);
  if (!crop || !id || !CROP_ART[id] || bigPlantOf(i) >= 0) return null;
  const last = crop.sprite.growthX.length - 1;
  const step = last > 0 ? Math.round((growthFrame(crop, plantStage[i]) / last) * (CROP_STAGES - 1)) : CROP_STAGES - 1;
  return { im: once(`crop|${id}|${step}`, 1, 2, (g) => stamp(g, `crop|${id}`, 0, 0, [step, 0, 1, 2])), tint: isDead(i) ? 0x9a7048 : isWilted(i) ? 0xe0c070 : 0xffffff };
}

/** 마을 농가 밭에 줄지어 자라는 작물. 네 줄마다 다른 것을 심는다 */
const FARM_ROWS = ['lampWheat', 'frostCabbage', 'torchCorn', 'basinPotato'] as const;
export function manaFarmCrop(i: number): HTMLCanvasElement | null {
  if (tile[i] !== FIELD || !crop[i]) return null;
  const id = FARM_ROWS[(((i / W) | 0) >> 1) % FARM_ROWS.length], step = Math.min(CROP_STAGES - 1, crop[i] + 1);
  return once(`crop|${id}|${step}`, 1, 2, (g) => stamp(g, `crop|${id}`, 0, 0, [step, 0, 1, 2]));
}
/** 들고 나르는 짐·땅에 떨어진 물건의 아이콘 (돈은 'money'). 아이콘이 따로 없는 물건은 자루에 담긴 것으로 그린다 */
export function manaCarry(id: string): HTMLCanvasElement | null {
  if (!manaOn) return null;
  const name = ATLAS[`carry|${id}`] ? `carry|${id}` : 'carry|sack';
  return once(name, 1, 1, (g) => stamp(g, name, 0, 0));
}
/** 주인공이 놓은 나무 상자·작업대·용광로 (player/placeables.ts) */
export const manaPlaced = (kind: 'chest' | 'workbench' | 'furnace') => piece(kind === 'chest' ? 'in|chest' : kind === 'workbench' ? 'in|bench3' : 'furnace');
/** 짓는 중인 집·축사: 다 지은 그림이 아래에서부터 올라온다 (주춧돌 → 벽 → 지붕 밑동). 새 그림이 없는 크기면 null */
export function manaBuilding(work: { barn: number }, pct: number, season: Season): HTMLCanvasElement | null {
  if (!manaOn) return null;
  const name = `barn${work.barn}`, key = `${name}${season === '겨울' ? '-snow' : ''}`, done = art.get(key);
  if (!done) return null;
  const step = pct < 0.34 ? 0 : pct < 0.68 ? 1 : 2, tall = Math.round(done.height * [0.16, 0.42, 0.72][step]);
  return once(`build|${key}|${step}`, done.width / T, Math.ceil(tall / T), (g) => g.drawImage(done, 0, done.height - tall, done.width, tall, 0, Math.ceil(tall / T) * T - tall, done.width, tall));
}
/** 마을 축사와 주인공 외양간 */
export const manaBarn = (w: number, season: Season) => (manaOn ? art.get(`barn${w}${season === '겨울' ? '-snow' : ''}`) ?? null : null);

// ───────── 살림집 방 (자료는 manaRooms.ts) ─────────
export interface ManaRoom { x: number; y: number; w: number; h: number; /** 나가는 칸 (방 안에서 센 칸) */ exit: Cell; /** 2층: 나가는 칸이 난간 두른 계단 구멍의 첫 단이다 */ up: boolean; pack: RoomPack; name: string; plan: RoomPlan; /** 바닥이 깔리는 칸 (y × 64 + x) */ floor: ReadonlySet<number>; /** 그림 너비. 바닥이 방 네모의 오른쪽 끝에 닿으면 테두리가 들게 한 칸 넓다 */ span: number; /** 자는 칸 */ beds: readonly Cell[] }
let rooms: ManaRoom[] | undefined;
/** 나가는 칸과 바닥 칸, 그림 너비 */
function floorOf(r: { x: number; y: number; w: number; exit: readonly number[] }, plan: RoomPlan) {
  const exit: Cell = [r.exit[0] - r.x, r.exit[1] - r.y], floor = new Set<number>([exit[1] * 64 + exit[0]]);
  for (const [fx, fy, fw, fh] of plan.floor ?? [[1, 2, r.w - 2, exit[1] - 2]]) for (let y = fy; y < fy + fh; y++) for (let x = fx; x < fx + fw; x++) floor.add(y * 64 + x);
  return { exit, floor, span: r.w + ([...floor].some((i) => i % 64 === r.w - 1) ? 1 : 0) };
}
/** 새 그림으로 그리는 방들. 자리와 크기는 지도의 워프 방 그대로다 */
export const manaRooms = () => rooms ??= Object.entries(MANA_ROOMS).flatMap(([name, plan]): ManaRoom[] => {
  const lone = LONE_ROOMS[name];
  if (lone) return lone.at.flatMap((n): ManaRoom[] => {
    const r = warpRoom(n);
    return r ? [{ x: r.x, y: r.y, w: r.w, h: r.h, pack: lone.pack, name, plan, up: false, beds: [], ...floorOf(r, plan) }] : [];
  });
  const up = name.endsWith(' 2층'), down = name.endsWith(' 지하'), home = up || down ? name.slice(0, -3) : name;
  const b = B.find((o) => o.name === home), r = up ? b?.upper : down ? b?.cellar : b?.warp;
  const pack = plan.pack ?? MANA_HOUSES.find((h) => h.name === home)?.pack ?? ROOM_PACK[home];
  if (!b || !r || !pack) return [];
  const local = ([x, y]: readonly number[]): Cell => [x - r.x, y - r.y];
  return [{
    x: r.x, y: r.y, w: r.w, h: r.h, up, pack, name, plan, ...floorOf(r, plan),
    beds: B.flatMap((o) => o.beds ?? []).filter(([x, y]) => inside(r, x, y)).map(local),
  }];
});
export const manaRoomAt = (x: number, y: number) => (manaOn ? manaRooms().find((r) => inside(r, x, y)) : undefined);
/** 아무도 살지 않아 낡은 모습으로 그리는 집인가 (render/manaRooms.ts wornLook). 이주민이 들면 곧바로 세간이 갖춰진 모습이 된다 */
export function wornHome(name: string): boolean {
  const home = name.replace(/ 지하$/, ''); // 지하실은 그 집에 사람이 있는지를 따른다
  if (!MANA_ROOMS[name]?.worn || P.home?.name === home) return false;
  return !G.npcs.some((n) => n.home?.name === home);
}
const wornPlans = new Map<string, RoomPlan>();
const wornPlan = (r: ManaRoom) => { let p = wornPlans.get(r.name); if (!p) wornPlans.set(r.name, p = wornLook(r.plan)); return p; };
/** 새 침대에서 자는 사람을 베개 가운데로 옮길 거리(칸). 새 침대의 자는 칸이 아니면 undefined */
export function manaBedShift(x: number, y: number): number | undefined {
  const r = manaRoomAt(x, y);
  if (!r || !r.beds.some(([a, b]) => a === x - r.x && b === y - r.y)) return;
  const on = (f: Item, [a, b]: Cell) => f.n.startsWith('head') && b === f.y + 1 && a >= f.x && a < f.x + ATLAS[`in|${f.n}`][2];
  const head = r.plan.items.find((f) => on(f, [x - r.x, y - r.y]));
  if (!head) return;
  const k = x - r.x - head.x; // 자는 사람 수만큼 침대 너비를 똑같이 나눈다
  return ((k + 0.5) * ATLAS[`in|${head.n}`][2]) / r.beds.filter((b) => on(head, b)).length - 0.5 - k;
}
/** 벽 그림이 방 사각형보다 두 줄 위까지 올라간다. 카메라와 방 밖 가림은 이 네모를 쓴다. 2층은 맨 아래의 계단 구멍이 화면 아래 도구칸에 가리지 않게 한 줄 더 내려 본다 */
export const manaRoomView = <R extends { x: number; y: number; w: number; h: number }>(r: R) => {
  const room = manaRoomAt(r.x, r.y);
  return room ? { x: r.x, y: r.y - 2, w: room.span, h: r.h + (room.up ? 3 : 2) } : r;
};
/** 두 칸짜리 궤짝을 옆으로 옮길 거리(칸): 벽이나 침대에 붙은 칸이면 반 칸 떼어 놓는다 */
export const manaChestShift = (r: ManaRoom, x: number, y: number) => { const i = (y - r.y) * 64 + x - r.x; return !r.floor.has(i - 1) || r.beds.some(([a, b]) => b * 64 + a === i - 1) ? 0.5 : !r.floor.has(i + 1) ? -0.5 : 0; };
/** 방 밖 어둠의 색 (벽 윗면 그림과 같은 색) */
export const MANA_DARK = 0x181820;
/** 집마다 놓인 곳간 자루와 금고 궤짝. 다른 가구는 null (옛 그림) */
export const manaFurniture = (kind: number, worn = false) => (kind === F_CHEST ? piece('in|chest') : kind === F_SACK ? piece(worn ? 'in|brokenCrate' : 'in|sackTied') : kind === F_BARREL ? piece('barrel') : null);
/** 깔개를 w×h칸으로 늘린다: 네 귀퉁이는 그대로 두고 가운데 두 칸을 되풀이한다 */
function rugPic(name: string, w: number, h: number) {
  const [, , pw, ph] = ATLAS[name];
  return once(`${name}|${w}|${h}`, w, h, (g) => {
    const from = (k: number, n: number, p: number) => (k === 0 ? 0 : k === n - 1 ? p - 1 : 1 + ((k - 1) % (p - 2)));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) stamp(g, name, x, y, [from(x, w, pw), from(y, h, ph), 1, 1]);
  });
}
/**
 * 방의 바닥·벽·창·벽걸이·깔개를 한 장으로. 그림 맨 윗줄은 방보다 두 줄 위다. sun = 낮이라 창으로 볕이 든다.
 * 벽·바닥은 반 칸 어긋난 격자(k번 칸 = 방의 k+0.5칸)에 깐다. 둘레 어둠(roomEdge)이 반 칸을 덮으므로, 이렇게 깔아야 눈에 보이는 바닥이 걸을 수 있는 칸과 꼭 맞는다
 */
const roomGrid = (r: ManaRoom) => {
  const open = (x: number, y: number) => x >= 0 && x < 64 && y >= 0 && r.floor.has(y * 64 + x);
  const isFloor = (k: number, y: number) => open(k, y) || open(k + 1, y);
  /** 바닥 위로 벽이 wallRows만큼 선다. 0 = 들보, 1·2 = 벽, -1 = 벽이 아니다 */
  const wallRow = (k: number, y: number) => {
    let n = 0;
    while (n < 7 && !isFloor(k, y + n)) n++;
    if (wallRows(r.pack) > 3) { const rows = wallRows(r.pack); return n === 0 || n > rows ? -1 : rows - n; } // 위부터 0
    return n === 0 || n > 3 ? -1 : 3 - n;
  };
  return { isFloor, wallRow };
};
/** 이 칸 위쪽 벽의 윗줄 (창을 다는 줄) */
const wallTop = (r: ManaRoom, x: number) => { let y = 0; while (y < r.h && !r.floor.has(y * 64 + x)) y++; return y - 2; };
/** 벽을 타고 비스듬히 오르는 계단들: 그림 왼쪽 칸, 첫 단의 줄, 오른쪽 위로 오르는가 (1층의 2층 계단, 지하의 1층 계단) */
const stairsOf = (r: ManaRoom) => {
  const { climb, climbRight, stair } = r.plan, out: { x: number; y: number; right: boolean }[] = [];
  const add = ([x, y]: Cell, right: boolean) => out.push({ x: right ? x : x - 3, y, right });
  if (climb) add(climb, !!climbRight);
  if (stair === 'up' || stair === 'upRight') add(r.exit, stair === 'upRight');
  return out;
};
/** 창으로 든 볕을 한 장으로: 창 아래 바닥에 창살 무늬 두 줄기가 세 칸까지 옅어지며 눕는다. 도트 결에 맞춰 점으로 찍는다 */
const sunPic = (r: ManaRoom) => once(`sun|${r.name}`, r.span, r.h + 2, (g) => {
  const open = (x: number, y: number) => r.floor.has(y * 64 + x);
  /** 창살 사이로 든 두 줄기. x·y = 칸, wide = 창 너비(점) */
  const beam = (x: number, y: number, wide: number, tall: number, from: number, to: number) => {
    const left = Math.round(x * T), pane = Math.floor((wide - 6) / 2);
    for (let d = 0; d < tall; d++) for (let k = 0; k < pane * 2; k++) {
      const px = left + 2 + k + (k >= pane ? 2 : 0), py = (y + 2) * T + d;
      if (!open(Math.floor(px / T), Math.floor(py / T) - 2) || (d % 8 === 7) || (d > tall * 0.7 && (px + py) % 2)) continue; // 가로 창살, 끝은 성기게
      g.fillStyle = `rgba(255,214,92,${(from + ((to - from) * d) / tall).toFixed(3)})`;
      g.fillRect(px, py, 1, 1);
    }
  };
  const lay = (x: number, y: number, wide: number) => beam(x, y, wide, 44, 0.55, 0.15);
  for (const x of r.plan.windows) lay(x, wallTop(r, x) + 2, 2 * T);
  for (const x of r.plan.slits ?? []) lay(x, wallTop(r, x) + 2, T);
  for (const [x, y] of r.plan.glass ?? []) lay(x, y, T);
  for (const [x, y] of r.plan.gothic ?? []) lay(x, y + 1, 2 * T);
});
/** 볕의 세기 0~1: 맑은 낮에 가장 세고, 아침저녁에 옅어지며, 비 오는 날과 밤에는 없다. 눈 오는 날은 반이다 */
export const sunshine = (litAlpha: number, weather = G.weather) => (isWet(weather) ? 0 : Math.max(0, 1 - litAlpha * 1.25) * (weather === '눈' ? 0.5 : 1));
const roomPic = (r: ManaRoom, sun: boolean) => once(`room|${r.name}|${sun}${r.plan.webs ? '|worn' : ''}`, r.span, r.h + 2, (g) => {
  const UP = 2, { isFloor, wallRow } = roomGrid(r);
  g.save();
  g.translate(T / 2, 0);
  for (let y = -UP; y < r.h; y++) for (let k = -1; k < r.span; k++) {
    const row = wallRow(k, y), bare = (n: number) => !isFloor(n, y) && wallRow(n, y) < 0;
    const zone = isFloor(k, y) && r.plan.zones?.find(([, x, top, w, h]) => k >= x - 1 && k < x + w && y >= top && y < top + h);
    if (zone) { const [, , w, h] = ATLAS[`in|${zone[0]}`]; stamp(g, `in|${zone[0]}`, k, y + UP, [(k + w) % w, y % h, 1, 1]); }
    else if (isFloor(k, y) && (r.pack === 'castle' || r.pack === 'manor')) stamp(g, 'in|floor|castle', k, y + UP, [(k + 2) % 2, y % 2, 1, 1]);
    else if (isFloor(k, y)) { const [, , w, h] = ATLAS[`in|floor|${r.pack}`]; stamp(g, `in|floor|${r.pack}`, k, y + UP, [(k + w) % w, y % h, 1, 1]); }
    else if (row >= 0) {
      const end = bare(k - 1) ? 0 : bare(k + 1) ? 2 : -1;
      if (r.pack === 'castle') stamp(g, end < 0 ? 'in|wall|castle' : 'in|corner|castle', k, y + UP, [end < 0 ? (k + 3) % 3 : end, row < 2 ? y % 2 : end < 0 ? 2 : 3, 1, 1]);
      else if (r.pack === 'manor') stamp(g, end < 0 ? 'in|wall|manor' : 'in|corner|manor', k, y + UP, [end < 0 ? (k + 3) % 3 : end, row < 4 ? y & 1 : end < 0 ? 2 : 3, 1, 1]);
      else if (r.pack === 'keep') stamp(g, end >= 0 ? 'in|corner|keep' : 'in|wall|keep', k, y + UP, [end >= 0 ? 0 : (k + 2) % 2, row, 1, 1]);
      else if (r.pack === 'library') stamp(g, end < 0 ? 'in|wall|library' : 'in|corner|library', k, y + UP, [Math.max(0, end), row, 1, 1]);
      else if (r.pack === 'dungeon') stamp(g, 'in|wall|dungeon', k, y + UP, [(k + 2) % 2, row, 1, 1]);
      else if (isInnPack(r.pack)) stamp(g, end >= 0 ? `in|corner|${r.pack}` : (k + 1) % 4 === 0 ? `in|post|${r.pack}` : `in|wall|${r.pack}`, k, y + UP, [end === 2 ? 3 : 0, row, 1, 1]);
      else if (bare(k - 1) || bare(k + 1)) stamp(g, `in|corner|${r.pack}`, k, y + UP, [bare(k - 1) ? 0 : 1, row, 1, 1]);
      // 윗줄 들보는 네 칸 무늬를 잇고, 아래 두 줄은 거의 민벽에 금 간 데가 드물게 있다
      else stamp(g, `in|wall|${r.pack}`, k, y + UP, [row === 0 ? 1 + ((k + 4) % 4) : mix(k + r.x, r.y) < 0.15 ? 2 : 0, row, 1, 1]);
    }
  }
  g.restore();
  if (r.plan.slope) { // 계단 칸은 바닥으로 깔렸으므로 뒤의 벽을 다시 세우고 계단을 얹는다
    const [x, y] = r.plan.slope;
    for (let k = 0; k < 6; k++) for (let row = 0; row < 4; row++) stamp(g, 'in|wall|library', x + k - 0.5, y - 4 + row + UP, [0, row, 1, 1]);
    stamp(g, 'in|slope', x, y - 6 + UP);
  }
  for (const [n, x, y] of r.plan.litter ?? []) stamp(g, `in|${n}`, x, y + UP);
  const win = `in|window|${r.pack}`, rows = 2; // 바닥에 든 볕은 sunPic이 따로 얹는다
  for (const x of r.plan.windows) stamp(g, win, x, wallTop(r, x) + UP, [sun ? 2 : 0, 0, 2, rows]);
  for (const x of r.plan.slits ?? []) stamp(g, win, x, wallTop(r, x) + UP, [sun ? 5 : 4, 0, 1, rows]);
  for (const [x, y] of r.plan.glass ?? []) {
    if (r.pack === 'keep') stamp(g, sun ? win : 'in|windowDark|keep', x, y - 4 + UP);
    else if (r.plan.bake) stamp(g, 'in|window|half', x, y - 2 + UP, [sun ? 5 : 4, 0, 1, rows]); // 빵집 창은 팩 견본처럼 나무틀이다
    else if (r.pack === 'library') stamp(g, sun ? win : 'in|windowDark|library', x, y - 4 + UP);
    else if (isInnPack(r.pack)) stamp(g, sun ? win : `in|windowDark|${r.pack}`, x, y - 2 + UP, [0, 0, 1, 2]);
    else stamp(g, win, x, y - 2 + UP, [sun ? 5 : 4, 0, 1, rows]);
  }
  for (const [x, y] of r.plan.gothic ?? []) stamp(g, win, x, y - 4 + UP, [sun ? 4 : 0, 0, 2, 5]);
  if (r.plan.hearth !== undefined) {
    const top = wallTop(r, r.plan.hearth + 1) + UP;
    stamp(g, 'in|hearth', r.plan.hearth, top - 1);
    stamp(g, 'in|logs', r.plan.hearth + 1, top + 1);
  }
  for (const [n, x, y] of r.plan.wall ?? []) {
    if (n === 'quest') { stamp(g, 'board|notice', x, y - 1 + UP, [0, 0.875, 3, 2]); continue; } // 의뢰 게시판: 광장 안내판 그림에서 지붕과 다리를 뺀 판
    const name = n === 'door' ? `in|door|${r.pack}` : `in|${n}`; stamp(g, name, x, y + 1 + UP - ATLAS[name][3]);
  }
  for (const { x, y, right } of stairsOf(r)) {
    if (r.pack === 'inn') stamp(g, 'in|innStairs', x, y - 5 + UP); // 여관 1층은 벽까지 그려진 돌벽 계단이다
    else g.drawImage(right ? flipped('in|wallStairs') : piece('in|wallStairs'), x * T, (y - 5 + UP) * T);
  }
  if (r.up) stamp(g, 'in|stairwell', r.exit[0], r.exit[1] - 2 + UP);
  for (const [n, x, y, w, h] of [...(r.plan.rug ? [r.plan.rug] : []), ...(r.plan.rugs ?? [])]) g.drawImage(rugPic(`in|${n}`, w, h), x * T, (y + UP) * T);
  for (const [x, y, right] of r.plan.webs ?? []) cobweb(g, (right ? x + 1 : x) * T, (y - 2 + UP) * T + 6, right ? -1 : 1);
  doorFrames(g, r, UP);
});
/** 벽 모서리의 거미줄: 모서리에서 뻗은 줄 네 가닥과 그 사이를 잇는 줄. 팩에 거미줄 그림이 없어 점으로 직접 찍는다 */
function cobweb(g: CanvasRenderingContext2D, x: number, y: number, way: 1 | -1) {
  const dot = (a: number, b: number) => g.fillRect(x + way * Math.round(a) - (way < 0 ? 1 : 0), y + Math.round(b), 1, 1);
  const line = (a: readonly number[], b: readonly number[]) => { const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); for (let k = 0; k <= n; k++) dot(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n); };
  const ends = [[17, 0], [13, 7], [7, 13], [0, 17]];
  g.fillStyle = 'rgba(226,226,236,.6)';
  for (const e of ends) line([0, 0], e);
  g.fillStyle = 'rgba(226,226,236,.42)';
  for (const far of [0.4, 0.75]) for (let k = 0; k < 3; k++) line(ends[k].map((v) => v * far), ends[k + 1].map((v) => v * far));
}
/** 돌기둥 조각에서 굽이 끝나는 높이 (점) */
const STONE_POST_FOOT = 75;
/** 던전과 지하실 통로의 돌 마감: 가로 통로는 벽 양 끝에 둥근 모서리, 세로 문은 양옆에 돌 문설주. 바닥에는 아무것도 놓지 않는다 */
function stoneFrames(g: CanvasRenderingContext2D, r: ManaRoom, UP: number) {
  const rows = wallRows(r.pack), [, , fw, fh] = ATLAS[`in|floor|${r.pack}`];
  for (const [x, y, w] of r.plan.doors ?? []) {
    const floor = (k: number, b: number) => stamp(g, `in|floor|${r.pack}`, k + 0.5, b + UP, [(k + fw) % fw, b % fh, 1, 1]); // 둥근 귀퉁이와 기둥 둘레로 바닥이 비친다
    if (w === 2) { // 벽이 한 칸뿐인 지하실은 팩의 한 칸 너비 돌기둥 하나로 선다. 굽이 통로 바닥 줄에 닿게 위를 자른다
      floor(x, y - 2); floor(x, y - 1);
      const cut = STONE_POST_FOOT / T - rows;
      stamp(g, 'in|stonePost', x, y - rows + UP, [0, cut, 2, rows]);
      continue;
    }
    for (const [name, k] of [['in|stoneEndL', x], ['in|stoneEndR', x + w - 2]] as const) { floor(k, y - 1); stamp(g, name, k + 0.5, y - rows + UP); }
  }
  // 벽은 반 칸 어긋난 격자라 문 양옆 반 칸이 비어 있다. 팩의 문설주가 꼭 그 반 칸이다
  for (const [x, y, w, h] of r.plan.gates ?? []) {
    stamp(g, 'in|stoneDoor', x - 0.5, y + UP, [0.5, 0, 0.5, h]);
    stamp(g, 'in|stoneDoor', x + w, y + UP, [3, 0, 0.5, h]);
    g.fillStyle = 'rgba(24,24,32,.45)'; g.fillRect(x * T, (y + 2 + UP) * T, w * T, 8); // 문 위 벽의 그늘
  }
}
/** 옆방으로 가는 통로의 나무 문틀: 벽 양 끝에 기둥, 벽 위에 보, 바닥에 문턱 */
function doorFrames(g: CanvasRenderingContext2D, r: ManaRoom, UP: number) {
  if (r.plan.stone) { stoneFrames(g, r, UP); return; }
  const [px, py] = ATLAS['in|doorPost'], [bx, by] = ATLAS['in|doorBeam'], im = art.get('place')!;
  const strip = (sx: number, sy: number, x: number, y: number, w: number, h: number) => { g.fillStyle = '#181820'; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.drawImage(im, sx, sy, w, h, x, y, w, h); };
  const post = (x: number, y: number, h: number) => { for (let d = 0; d < h; d += 32) strip(px * T, py * T, x, y + d, 6, Math.min(32, h - d)); };
  for (const [x, y, w, h] of r.plan.doors ?? []) {
    const wall = wallRows(r.pack), top = (y - wall + UP) * T, foot = (y + UP) * T;
    strip(bx * T, by * T + 10, x * T, top + 1, w * T, 6);
    for (const left of [x * T - 3, (x + w) * T - 3]) {
      post(left, foot, h * T);
      g.fillStyle = 'rgba(24,18,20,.45)'; // 바닥에 누운 문턱은 선 기둥보다 어둡다
      g.fillRect(left - 1, foot, 8, h * T);
      post(left, top + 1, wall * T - 1);
    }
  }
  for (const [x, y, w, h] of r.plan.gates ?? []) {
    const left = x * T, top = (y + UP) * T, wide = w * T, high = h * T, LINTEL = lintel(r.pack);
    // 벽은 반 칸 어긋난 격자라 문 양옆 반 칸이 비어 있다. 그 자리에 벽을 채운다
    const [ax, ay] = ATLAS[`in|wall|${r.pack}`];
    for (const at of [left - T / 2, left + wide]) for (let d = 0, step = r.pack === 'manor' ? 32 : high; d < high; d += step) g.drawImage(im, ax * T, ay * T, T / 2, Math.min(step, high - d), at, top + d, T / 2, Math.min(step, high - d));
    g.fillStyle = 'rgba(24,24,32,.45)'; g.fillRect(left, top + LINTEL, wide, 10); // 문 위 벽의 그늘
    strip(bx * T, by * T + 10, left, top + high - 6, wide, 6); // 문턱
    g.fillStyle = 'rgba(24,18,20,.45)'; g.fillRect(left, top + high - 6, wide, 6);
    for (const at of [left - 6, left + wide]) post(at, top + LINTEL, high - LINTEL);
  }
}
/** 세로 문 위에 남는 벽의 높이 (점). 저택은 벽이 두 줄 더 높다 */
const lintel = (p: RoomPack) => (p === 'manor' ? 52 : 20);
/** 세로 문 위의 벽과 보. 문을 지나는 사람을 잠깐 가린다 */
const lintelPic = (pack: RoomPack, w: number, x: number) => once(`lintel|${pack}|${w}|${x}`, w + 1, pack === 'manor' ? 4 : 2, (g) => {
  const LINTEL = lintel(pack);
  const [ax, ay] = ATLAS[`in|wall|${pack}`], [bx, by] = ATLAS['in|doorBeam'], im = art.get('place')!;
  for (let k = 0; k <= w; k++) for (let d = 0; d < LINTEL; d += 32) g.drawImage(im, (ax + (pack === 'manor' ? (x - 1 + k) % 3 : 0)) * T, ay * T, T, Math.min(32, LINTEL - d), k * T, d, T, Math.min(32, LINTEL - d));
  g.fillStyle = '#2d2148'; g.fillRect(0, 0, (w + 1) * T, 8); g.fillStyle = '#181820'; g.fillRect(0, 1, (w + 1) * T, 6); // 벽 윗면 (roomEdge와 같은 두께)
  g.fillRect(0, LINTEL - 1, (w + 1) * T, 8);
  for (let d = 0; d < (w + 1) * T; d += 48) g.drawImage(im, bx * T, by * T + 10, 48, 6, d, LINTEL, 48, 6);
});
/** 돌 문틀의 세로 문 위 벽 (두 칸 문만 있다) */
const stoneLintel = () => once('lintel|stone', 3, 2, (g) => {
  for (let k = 0; k < 3; k++) stamp(g, 'in|wall|dungeon', k, 0, [(k + 1) % 2, 0, 1, 1]); // 맨 윗줄은 옆 벽의 벽돌을 잇는다 (팩 그림에는 무너진 돌이 섞여 있다)
  stamp(g, 'in|stoneDoor', 0, 1, [0.5, 1, 3, 1]);
  g.fillStyle = '#2d2148'; g.fillRect(0, 0, 3 * T, 8); g.fillStyle = '#181820'; g.fillRect(0, 1, 3 * T, 6); // 벽 윗면 (roomEdge와 같은 두께)
});
/** 방을 두른 어둠과 벽 테두리. 밤빛보다 위에 얹어, 방 안이 물들어도 방 밖은 늘 같은 어둠이다 */
const roomEdge = (r: ManaRoom) => once(`edge|${r.name}`, r.span, r.h + 2, (g) => {
  const { isFloor, wallRow } = roomGrid(r);
  /** 비스듬한 계단 그림이 덮는 벽 */
  const onSlope = (k: number, y: number) => { const s = r.plan.slope; return !!s && k >= s[0] - 1 && k < s[0] + 5 && y > s[1] - 4 && y <= s[1]; };
  g.translate(T / 2, 0);
  lay(g, 'in|dark', 0, r.span, r.h + 2, (k, y) => !isFloor(k, y - 2) && wallRow(k, y - 2) < 0);
  // 이어진 방: 위쪽 방의 바닥이 아래쪽 방의 벽에 바로 닿는 곳에 벽 윗면을 얇게 두른다
  if (r.plan.doors || r.plan.gates) for (let y = 1; y < r.h; y++) for (let k = -1; k < r.span; k++) if (wallRow(k, y) >= 0 && isFloor(k, y - 1) && !onSlope(k, y)) {
    for (const [color, top, high] of [['#2d2148', 0, 8], ['#181820', 1, 6]] as const) { 
      g.fillStyle = color; // 격자가 반 칸 어긋나 있어, 위에 바닥이 있는 반 칸에만 두른다
      for (const half of [0, 1]) if (r.floor.has((y - 1) * 64 + k + half)) g.fillRect((k + half / 2) * T, (y + 2) * T + top, T / 2, high);
    }
  }
});
const flipped = (name: string) => once(`${name}|flip`, ATLAS[name][2], ATLAS[name][3], (g) => { g.scale(-1, 1); g.translate(-ATLAS[name][2] * T, 0); stamp(g, name, 0, 0); });

// ───────── 건물의 앞뒤 순서 (render/standRows.ts) ─────────
const SHUT = new Set([WALL, STALL, RIVER, LAKE, WELL, STONE, TREE]);
/** 사람이 설 수 있는 칸인가. 한 번 셈해 두고 쓰므로 짐수레·말처럼 때에 따라 막히는 것(pass)은 보지 않는다 */
const standable = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && !SHUT.has(tile[I(x, y)]);
const sliced = new Map<string, readonly Slice[]>();
/** 건물 그림을 지도 칸대로 자른 조각들. 처음 화면에 들 때 한 번만 셈한다 */
function slicesOf(file: string, left: number, top: number, old: (x: number) => number, open?: (x: number, y: number) => boolean) {
  const key = `${file}|${left}|${top}`;
  let out = sliced.get(key);
  if (!out) {
    const im = art.get(file)!, [cv, g] = canvas(im.width, im.height);
    g.drawImage(im, 0, 0);
    const pixels: Pixels = g.getImageData(0, 0, cv.width, cv.height);
    sliced.set(key, out = standSlices(pixels, left, top, old, standable, open));
  }
  return out;
}

// ───────── 그리기 (render.ts가 부른다) ─────────
/** 바깥 가로등과 촛불이 일렁이는 폭 */
const LAMP_SWAY = 0.12;
export interface Brush {
  setDepth(d: number): void;
  image(src: HTMLCanvasElement | HTMLImageElement, x: number, y: number, w: number, h: number, sx?: number, sy?: number, sw?: number, sh?: number): { setTint(a: number, b?: number, c?: number, d?: number): unknown; setAlpha(a: number): unknown };
  glow(color: number, alpha: number, x: number, y: number, size: number): void;
}
/** S = 화면에서 한 칸 크기. tintAt = 칸 귀퉁이 밤빛, lit = 불 켜진 건물, windy = 바람 센 날 */
/** 회관 집무실의 레버와 비밀 벽. 레버를 당기면 벽 한 덩이가 오른쪽으로 밀려 들어가며 뒤의 굴이 드러난다 (village/hallDungeon.ts) */
function drawSecretWall(stage: Brush, room: ManaRoom, X: number, Y: number, S: number) {
  const open = !!G.hallDungeon?.open, moved = Math.min(1, Math.max(0, (performance.now() - secretMovedAt()) / 700)), gap = open ? moved : 1 - moved;
  const at = (n: number) => HALL_SECRET[n][0] - room.x, top = HALL_SECRET[0][1] - room.y - 2;
  stage.setDepth(0.0055);
  stage.image(piece(open ? 'in|leverDown' : 'in|leverUp'), X + (at(0) - 1) * S, Y + top * S, S, 2 * S);
  if (gap <= 0) return;
  const wide = Math.max(1, Math.round(gap * 2 * T));
  stage.image(piece('in|secretWay'), X + at(0) * S, Y + top * S, (wide / T) * S, 2 * S, 0, 0, wide, 2 * T);
}
/** 등불 그림과 둘레의 둥근 빛. 바닥과 가구의 명암은 light.ts lightByLamps가 맡는다 */
function drawLamps(stage: Brush, room: ManaRoom, X: number, Y: number, S: number, litAlpha: number, tintAt: (x: number, y: number) => number) {
  const now = performance.now(), burning = lampsBurn(room, litAlpha);
  for (const l of lampsOf(room)) {
    if (!l.art) continue;
    const { kind, metal, left, top, z, order } = l.art, { h, flame, r } = LAMP_KINDS[kind], cut = lampCut(kind, metal), frame = lampFrame(l, burning, now);
    // 벽에 걸린 등은 밤빛 바로 위에 얹어 앞의 가구와 사람에게 가린다. 타는 등은 스스로 밝으니 어둠을 입히지 않는다
    stage.setDepth(z === undefined ? 0.0551 : 0.1 + (room.y + z) * 0.001 + 0.0000005 * order);
    const im = stage.image(once(`${cut}|${frame}`, 1, h, (g) => stamp(g, cut, 0, 0, [frame, 0, 1, h])), X + left * S, Y + top * S, S, h * S);
    if (!burning) { const wx = room.x + Math.floor(left), wy = room.y + Math.floor(z ?? l.y); im.setTint(tintAt(wx, wy), tintAt(wx + 1, wy), tintAt(wx, wy + 1), tintAt(wx + 1, wy + 1)); }
    else {
      // 벽 바로 곁의 등은 빛을 줄여 방 밖 어둠으로 새지 않게 한다
      const row = z === undefined ? Math.ceil(l.y) : Math.floor(z), wide = r * 0.4;
      let side = 0;
      while (side < wide && room.floor.has(row * 64 + left - side - 1 | 0) && room.floor.has(row * 64 + left + side + 1 | 0)) side++;
      stage.glow(0xff9a40, (0.16 + 0.16 * litAlpha) * flicker(l, now), X + (left + flame[0] / T) * S, Y + (top + flame[1] / T) * S, S * 2 * Math.min(wide, side + 0.8));
    }
  }
}
export function drawMana(stage: Brush, camX: number, camY: number, cols: number, rows: number, S: number, season: Season, indoors: boolean, tintAt: (x: number, y: number) => number, lit: ReadonlySet<number>, litAlpha: number, windy: boolean) {
  if (!manaOn) return;
  if (indoors) {
    if (drawEternal(stage, manaArt, camX, camY, cols, rows, S, tintAt)) return;
    if (camY + rows > CAVE_Y && drawCave(stage, manaArt, season, camX, camY, cols, rows, S, tintAt, (x, y) => isDepleted(I(x, y)))) return;
    const found = manaRoomAt(camX + (cols >> 1), camY + (rows >> 1)) ?? manaRooms().find((r) => r.x < camX + cols && r.y < camY + rows && r.x + r.w > camX && r.y + r.h > camY);
    if (!found) return;
    const worn = wornHome(found.name), room = worn ? { ...found, plan: wornPlan(found) } : found;
    const X = (room.x - camX) * S, Y = (room.y - camY) * S;
    stage.setDepth(0.005);
    const sun = worn ? 0 : sunshine(litAlpha);
    stage.image(roomPic(room, sun > 0), X, Y - 2 * S, room.span * S, (room.h + 2) * S);
    if (sun > 0) {
      stage.setDepth(0.0052);
      stage.image(sunPic(room), X, Y - 2 * S, room.span * S, (room.h + 2) * S).setAlpha(sun);
    }
    // 밤과 겨울에는 벽난로에 불을 땐다
    if (!worn && room.plan.hearth !== undefined && (litAlpha > 0 || season === '겨울' || room.plan.forge)) {
      const fy = Y + (wallTop(room, room.plan.hearth + 1) + 1) * S;
      const fire = Math.floor(performance.now() / 140) % 4, fx = X + (room.plan.hearth + 1) * S;
      stage.setDepth(0.0055);
      stage.image(once(`flame${fire}`, 1, 1, (g) => stamp(g, 'in|flames', 0, 0, [fire, 0, 1, 1])), fx, fy, S, S);
      stage.setDepth(0.055); // 어둠 위에 얹는 불빛
      stage.glow(0xff9a40, 0.35 + 0.05 * (fire % 2), fx + S / 2, fy + 0.7 * S, S * 4);
    }
    const cold = room.name === CREMATORY && (G.crematorUntil ?? -1) <= G.mins; // 소각로는 태우는 동안에만 불이 있다
    if (cold && room.plan.bake) { // 화덕 그림에 든 불씨를 꺼진 장작으로 가린다
      const [hx, hy] = room.plan.bake;
      stage.setDepth(0.1 + (room.y + hy) * 0.001 + 0.00001);
      stage.image(piece('in|logs'), X + hx * S, Y + hy * S, S, S);
    }
    if (room.plan.bake && !worn && !cold) {
      const [hx, hy] = room.plan.bake, fire = Math.floor(performance.now() / 140) % 4, fx = X + hx * S, fy = Y + hy * S;
      stage.setDepth(0.1 + (room.y + hy) * 0.001 + 0.00001); // 화덕 몸통 바로 앞
      stage.image(once(`flame${fire}`, 1, 1, (g) => stamp(g, 'in|flames', 0, 0, [fire, 0, 1, 1])), fx, fy, S, S);
      stage.setDepth(0.055);
      stage.glow(0xff9a40, 0.35 + 0.05 * (fire % 2), fx + S / 2, fy + 0.7 * S, S * 4);
    }
    if (room.plan.fireplace) {
      const [hx, hy] = room.plan.fireplace, fire = Math.floor(performance.now() / 140) % 4, fx = X + hx * S, fy = Y + (hy - 1) * S;
      stage.setDepth(0.055);
      stage.glow(0xff9a40, 0.4 + 0.05 * (fire % 2), fx + 1.5 * S, fy + 2 * S, S * 6);
      stage.setDepth(0.1 + (room.y + hy) * 0.001);
      stage.image(piece('in|innChimney'), fx, fy - 3 * S, 3 * S, 3 * S);
      stage.image(once(`innFire${fire}`, 3, 2, (g) => stamp(g, 'in|innFire', 0, 0, [0, fire * 2, 3, 2])), fx, fy, 3 * S, 2 * S);
    }
    for (const [x, y, w, h] of room.plan.gates ?? []) {
      stage.setDepth(0.1 + (room.y + y + h - 1) * 0.001 + 0.0009);
      const im = stage.image(room.plan.stone ? stoneLintel() : lintelPic(room.pack, w, x), X + (x - 0.5) * S, Y + y * S, (w + 1) * S, (room.pack === 'manor' ? 4 : 2) * S);
      im.setTint(tintAt(room.x + x, room.y + y), tintAt(room.x + x + w, room.y + y), tintAt(room.x + x, room.y + y + 1), tintAt(room.x + x + w, room.y + y + 1));
    }
    if (room.name === '마을 회관') drawSecretWall(stage, room, X, Y, S);
    stage.setDepth(0.056);
    stage.image(roomEdge(room), X, Y - 2 * S, room.span * S, (room.h + 2) * S);
    /** 방 그림 위에 서는 것: 계단 난간은 첫 단에 선 사람 앞을, 지하실 문의 뚜껑은 뒤로 지나는 사람 앞을 가린다. z = 앞뒤를 가르는 줄 */
    const standing = (im: HTMLCanvasElement, x: number, y: number, z: number) => {
      stage.setDepth(0.1 + (room.y + z) * 0.001 + 0.0005);
      const w = im.width / T, h = im.height / T, wx = room.x + x, wy = room.y + Math.floor(z);
      stage.image(im, X + x * S, Y + y * S, w * S, h * S).setTint(tintAt(wx, wy), tintAt(wx + w, wy), tintAt(wx, wy + 1), tintAt(wx + w, wy + 1));
    };
    if (room.pack !== 'inn') for (const { x, y, right } of stairsOf(room)) standing(right ? flipped('in|wallRail') : piece('in|wallRail'), x, y - 4, y);
    if (room.up) standing(piece('in|wellRail'), room.exit[0], room.exit[1], room.exit[1]);
    if (room.plan.hatch) standing(piece('in|trapdoor'), room.plan.hatch[0] - 1, room.plan.hatch[1] - 2, room.plan.hatch[1] - 1);
    const turn = litAlpha <= 0 && season !== '겨울' ? Math.floor(performance.now() / 160) % 4 : 0; // 맷돌은 물레바퀴처럼 겨울에 멎고, 밤에도 쉰다
    for (const f of room.plan.items) {
      if (lampItem(f.n)) continue; // 등불은 아래에서 불꽃과 함께 그린다
      const name = `in|${f.loot !== undefined && crateEmpty(f.loot) ? 'crateOpen' : f.n}${f.n === 'millstone' && turn ? turn : ''}`, [, , w, h] = ATLAS[name], z = room.y + (f.z ?? f.y);
      const under = f.flat && f.z === undefined; // 침대 머리 쪽은 바닥처럼 사람 밑에 깔린다
      stage.setDepth(under ? 0.006 : 0.1 + z * 0.001 + (f.z === undefined ? 0 : 0.0000005 * (1 + f.x)));
      const im = stage.image(f.flip ? flipped(name) : piece(name), X + f.x * S, Y + (f.y + 1 - h) * S, w * S, h * S);
      if (!under) { const wx = room.x + Math.floor(f.x), wy = Math.floor(z); im.setTint(tintAt(wx, wy), tintAt(wx + w, wy), tintAt(wx, wy + 1), tintAt(wx + w, wy + 1)); }
    }
    if (!worn) drawLamps(stage, found, X, Y, S, litAlpha, tintAt);
    return;
  }
  const sees = (x: number, y: number, w: number, h: number) => x < camX + cols + 2 && y < camY + rows + 2 && x + w > camX - 2 && y + h > camY - 2;
  stage.setDepth(0.005);
  chunksKept = Math.max(CHUNKS_KEPT, Math.ceil((cols + 2) / CHUNK + 2) * Math.ceil((rows + 2) / CHUNK + 2));
  for (let cy = Math.floor((camY - 1) / CHUNK); cy * CHUNK <= camY + rows + 1; cy++) for (let cx = Math.floor((camX - 1) / CHUNK); cx * CHUNK <= camX + cols + 1; cx++) {
    if (cx < 0 || cy < 0 || cx * CHUNK >= W || cy * CHUNK >= OUTDOOR_H) continue;
    stage.image(groundPic(season, cx, cy), (cx * CHUNK - camX) * S, (cy * CHUNK - camY) * S, CHUNK * S, CHUNK * S);
  }
  const snow = season === '겨울' ? '-snow' : '';
  /** 큰 그림을 칸마다 잘라 그 칸의 밤빛을 입힌다. 한 장으로 칠하면 문 앞 불빛에 지붕까지 환해진다. 화면 밖 칸은 건너뛴다 */
  const tiled = (im: HTMLImageElement, left: number, top: number, w: number, h: number, skip?: (x: number, y: number) => boolean, sx = 0) => {
    for (let y = Math.max(0, Math.floor(camY - 2 - top)); y < Math.min(h, camY + rows + 2 - top); y++) for (let x = Math.max(0, Math.floor(camX - 2 - left)); x < Math.min(w, camX + cols + 2 - left); x++) {
      if (skip?.(x, y)) continue;
      const wx = Math.round(left + x), wy = Math.round(top + y);
      stage.image(im, (left + x - camX) * S, (top + y - camY) * S, S, S, sx + x * T, y * T, T, T).setTint(tintAt(wx, wy), tintAt(wx + 1, wy), tintAt(wx, wy + 1), tintAt(wx + 1, wy + 1));
    }
  };
  /** 건물 한 채: 칸마다 제 밑동 줄로 앞뒤를 가린다 */
  const standing = (file: string, slices: readonly Slice[]) => {
    const im = art.get(file)!;
    for (const c of slices) {
      if (!sees(c.x, c.y, 1, 1)) continue;
      stage.setDepth(0.1 + c.z * 0.001);
      stage.image(im, (c.x + c.dx / T - camX) * S, (c.y + c.dy / T - camY) * S, (c.w / T) * S, (c.h / T) * S, c.sx, c.sy, c.w, c.h).setTint(tintAt(c.x, c.y), tintAt(c.x + 1, c.y), tintAt(c.x, c.y + 1), tintAt(c.x + 1, c.y + 1));
    }
  };
  const prop = (im: HTMLCanvasElement, x: number, y: number) => stage.image(im, (x + 0.5 - camX) * S - (im.width / T / 2) * S, (y + 1 - camY) * S - (im.height / T) * S, (im.width / T) * S, (im.height / T) * S).setTint(tintAt(Math.floor(x), y));
  for (const f of fillers) {
    if (!sees(f.x, f.y - 2, 1, 3)) continue;
    stage.setDepth(0.1 + f.y * 0.001);
    prop(f.name === 'shrub' ? piece(`shrub|${season}`) : piece(f.name), f.x, f.y);
  }
  for (const [x, y, kind] of BOARDS) {
    if (!sees(x, y - 3, 3, 5)) continue;
    stage.setDepth(0.1 + (y + 1) * 0.001);
    // 영업시간 팻말은 기둥 한 줄을 빼 낮춘다 (그대로면 뒤의 가게 앞면을 가린다)
    prop(kind === 'notice' ? piece('board|notice') : once('board|low', 3, 3, (g) => { stamp(g, 'board|hours', 0, 0, [0, 0, 3, 2]); stamp(g, 'board|hours', 0, 2, [0, 3, 3, 1]); }), x + 0.5, y + 1);
  }
  if (sees(FOUNTAIN.x, FOUNTAIN.y - 1, FOUNTAIN.w, 5)) {
    // 겨울에는 물줄기가 멎는다
    const frame = snow ? 0 : 1 + (Math.floor(performance.now() / 160) % (FOUNTAIN_FRAMES - 1));
    stage.setDepth(0.1 + FOUNTAIN.base * 0.001 + 0.00005); // 둘러싼 못(BIGS basin)의 바로 앞. 같은 줄이면 못에 가린다
    prop(piece(`fountain${frame}`), FOUNTAIN.x + FOUNTAIN.w / 2 - 0.5, FOUNTAIN.y + FOUNTAIN.h - 1);
  }
  for (const s of SIDE_WALLS) {
    if (!sees(s.x, s.y0, s.w, s.y1 - s.y0)) continue;
    for (let y = Math.max(s.y0, camY - 1); y <= Math.min(s.y1, camY + rows + 1); y++) {
      stage.setDepth(0.1 + y * 0.001);
      tiled(art.get(`big-sideWall${snow}`)!, s.x, y, s.w, 1);
    }
  }
  // 성 안 소품·울타리·텃밭. 꽃과 텃밭 작물은 겨울에 지고, 과일나무와 등불은 철과 밤에 따라 그림이 바뀐다
  for (const d of decos) {
    if (!sees(d.x, d.y, 5, 7) || (d.bloom && snow)) continue;
    const turned = d.turn ? [`${d.name}|${season}`, ...(litAlpha > 0 ? [`${d.name}|밤`] : [])].find((n) => ATLAS[n]) : undefined;
    const im = decoPic(turned ?? d.name), w = im.width / T, h = im.height / T, row = Math.floor(d.z);
    stage.setDepth(d.rug ? 0.0059 : d.flat ? 0.1 + (d.z - 0.5) * 0.001 + d.x * 1e-7 : 0.1 + d.z * 0.001 + d.x * 1e-7);
    stage.image(im, (d.x - camX) * S, (d.y - camY) * S, w * S, h * S).setTint(tintAt(Math.floor(d.x + w / 2), row));
    if (litAlpha > 0) for (const [lx, ly, size] of DECO_LIGHT[d.prop as keyof typeof DECO_LIGHT] ?? []) {
      const sway = flicker({ x: d.x + lx, y: d.y - ly, sway: LAMP_SWAY }, performance.now()); // 밝기와 크기가 함께 흔들린다
      stage.glow(0xffb45a, litAlpha * 0.8 * sway, (d.x + lx - camX) * S, (d.y + h - ly - camY) * S, S * size * (0.5 + 0.5 * sway));
    }
  }
  // 상단이 온 날의 양탄자와 짐수레
  if (wagonHere() && sees(WAGON.x, WAGON.y - 4, 11, 9)) {
    stage.setDepth(0.0059);
    stage.image(piece('wares'), (WARES.x - camX) * S, (WARES.y - camY) * S, WARES.w * S, WARES.h * S).setTint(tintAt(WARES.x + 2, WARES.y + 2));
    const base = WAGON.y + WAGON.h - 1;
    stage.setDepth(0.1 + base * 0.001);
    stage.image(piece('wagon'), (WAGON.x - camX) * S, (base - 5 - camY) * S, 5 * S, 6 * S).setTint(tintAt(WAGON.x + 2, base));
  }
  const lamp = (bid: number, base: number, x: number, y: number) => {
    if (litAlpha <= 0 || !lit.has(bid)) return;
    stage.setDepth(0.1 + base * 0.001 + 0.000005);
    stage.glow(0xffb45a, litAlpha, (x - camX) * S, (y - camY) * S, S * 2);
  };
  const house = (h: ManaHouse, file: string, bid = houseBid(h)) => {
    const { rows: n, windows } = housePlan(h), left = h.x - 0.5, top = h.y + 1 - n;
    if (!sees(left, top, h.w + 1, n)) return;
    standing(file + snow, slicesOf(file + snow, left, top, () => h.y));
    for (const [x, y] of windows) lamp(bid, h.y, left + x, top + y);
  };
  MANA_HOUSES.forEach((h, k) => house(h, `house${k}`));
  WILD_HOUSES.forEach((h, k) => house(h, `wild${k}`));
  // 성 밖 숲·울타리·바위. 큰 나무는 일곱 줄 높이라 화면 아래로 더 내려다본다
  for (const p of wild.props) {
    if (p.y < camY - 1 || p.y > camY + rows + 7 || p.x < camX - 4 || p.x > camX + cols + 4) continue;
    const im = piece(p.seasonal ? `${p.name}|${season}` : p.name);
    stage.setDepth(0.1 + p.y * 0.001 + p.x * 1e-7);
    const w = im.width / T, h = im.height / T, fairy = p.seasonal ? fairyAt(p.x, p.y) : 0, tint = tintAt(p.x, p.y);
    stage.image(im, (p.x + p.dx + 0.5 - w / 2 - camX) * S, (p.y + 1 - h - camY) * S, w * S, h * S).setTint(fairy ? mulTint(tint, (Math.round(255 - 70 * fairy) << 16) | (Math.round(255 - 60 * fairy) << 8) | 255) : tint);
  }
  drawSouthwest(stage, manaArt, season, camX, camY, cols, rows, S, tintAt);
  drawShrineDoor(stage, manaArt, camX, camY, cols, rows, S, tintAt);
  for (const f of wild.fires) {
    if (!sees(f.x, f.y - 1, 2, 2)) continue;
    stage.setDepth(0.1 + f.y * 0.001);
    stage.image(piece(`fire${Math.floor(performance.now() / 140 + f.x + f.y) % 4}`), (f.x - camX) * S, (f.y - 1 - camY) * S, 2 * S, 2 * S);
    if (litAlpha > 0) stage.glow(0xff9a40, 0.4, (f.x + 1 - camX) * S, (f.y - camY) * S, S * 5);
  }
  for (const [x, y] of SIGNS) {
    if (!sees(x - 1, y - 3, 3, 4)) continue;
    stage.setDepth(0.1 + y * 0.001);
    prop(piece('signpost'), x + 0.5, y);
  }
  for (const b of BIGS) for (const [x, y] of b.at) {
    if (!sees(x, y, b.w, b.h)) continue;
    const base = Math.ceil(y + b.h) - 1, file = `${bigFile(b)}${snow}`, im = art.get(file)!;
    if (b.depth === 'floor') { // 사람 밑에 깔리는 바닥
      stage.setDepth(0.0058);
      tiled(im, x, y, b.w, b.h);
    } else if (b.depth === 'rows') for (let r = 0; r < b.h; r++) { // 위에서 내려다본 세로 담
      stage.setDepth(0.1 + (Math.ceil(y + r + 1) - 1) * 0.001);
      tiled(im, x, y, b.w, b.h, (_, cy) => cy !== r);
    } else standing(file, slicesOf(file, x, y, oldRow(b, x, y), b.name === 'gate' ? (cx, cy) => within(b.open!, cx - x, cy - y) : undefined)); // 성문 문루는 지나는 사람을 가린다
    if (b.door) for (const [gx, gy] of b.glow ?? []) lamp(structBid[I(...(b.door as [number, number]))], base, x + gx, y + gy);
  }
  // 금 가거나 부서진 문 (map/doors.ts). 문은 두 칸 너비 그림의 가운데라 문 칸 위에 얹는다
  for (const i of Object.keys(G.doorHp).map(Number)) {
    const x = i % W, y = (i / W) | 0;
    if (y >= OUTDOOR_H || !sees(x, y - 1, 1, 2)) continue;
    stage.setDepth(0.1 + y * 0.001 + 0.00002);
    prop(doorHurt(G.doorHp[i] <= 0), x, y);
  }
  // 물비늘: 깊은 물 서너 칸에 하나씩 반짝인다. 겨울에는 없다
  if (!snow) {
    stage.setDepth(0.0055);
    for (let y = Math.floor(camY); y <= camY + rows; y++) for (let x = Math.floor(camX); x <= camX + cols; x++) {
      const r = mix(x + 5, y + 9);
      if (r > 0.3 || !isDeep(x, y)) continue;
      const row = r < 0.12 ? 0 : 1, frame = (Math.floor(performance.now() / 260) + Math.floor(r * 100)) % 4;
      stage.image(once(`glint|${season}|${row}|${frame}`, 1, 1, (g) => stamp(g, `glint|${season}`, 0, 0, [frame, row, 1, 1])), (x - camX) * S, (y - camY) * S, S, S);
    }
  }
  // 개울이 언덕에서 떨어지는 폭포. 겨울에는 멎는다
  if (sees(FALL.x, FALL.y, FALL.w, 6)) {
    const frame = snow ? 0 : Math.floor(performance.now() / 180) % 3;
    stage.setDepth(0.0057);
    stage.image(once(`falls|${season}|${frame}`, FALL.w, 6, (g) => {
      // 물마루(1)는 맨 위에만 두고, 그 아래는 물줄기(2·3)만 잇는다
      for (let k = 0; k < FALL.w; k++) for (let r = 0; r < 4; r++) stamp(g, `fall|${season}`, k, r, [(frame * 2 + k) % 6, [1, 2, 3, 2][r], 1, 1]);
      for (let k = 0; k < FALL.w; k++) stamp(g, `fall|${season}`, k, 3.4, [(frame * 2 + k) % 6, 6, 1, 2]);
    }), (FALL.x - camX) * S, (FALL.y - camY) * S, FALL.w * S, 6 * S);
  }
  // 방앗간 물레바퀴: 바람 센 날은 두 배 빨리 돌고 겨울에는 언다
  if (sees(WHEEL.x, WHEEL.y, WHEEL.size, WHEEL.size)) {
    stage.setDepth(0.1 + (Math.ceil(WHEEL.y + WHEEL.size) - 1) * 0.001 + 0.00006);
    tiled(art.get('wheel')!, WHEEL.x, WHEEL.y, WHEEL.size, WHEEL.size, undefined, snow ? 0 : wheelFrame(performance.now(), windy) * WHEEL.size * T);
  }
}
