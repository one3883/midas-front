import type { Building, Pos } from '../core/types';
import { BANK, DOOR, FIELD, FIELD_ROCK, FIELD_STUMP, FIELD_WEEDS, fieldDebris, FLOOR, HOME_FIELD, WELL, RIVER, ROAD, SOIL, STALL, STONE, TREE, WALL, WILD } from './tiles';
import { W, H, layer, place, places } from './town';

export { W, H };
export const I = (x: number, y: number) => y * W + x;
export const tile = new Uint8Array(W * H);
export const vari = new Uint8Array(W * H);
export const bidA = new Int8Array(W * H).fill(-1);
export const EXIT_W = place('서쪽 교역로');
const water = layer('미다스 강과 강기슭'), dirt = layer('흙길'), court = layer('광장과 뜰');
const fields = layer('경작지'), structures = layer('건물과 풍차'), props = layer('울타리·우물·장터'), trunks = layer('충돌');
const shoreline = new Int32Array(H);
for (let y = 0; y < H; y++) {
  let bank = W;
  while (bank && water[I(bank - 1, y)]) bank--;
  shoreline[y] = bank;
  for (let x = 0; x < W; x++) {
    const i = I(x, y);
    vari[i] = ((x * 37 + y * 11) % 7) % 6;
    tile[i] = water[i] ? RIVER : structures[i] ? WALL : props[i] ? STALL : trunks[i] ? TREE
      : fields[i] ? FIELD : court[i] || dirt[i] ? ROAD : x === bank - 1 ? BANK : x < 8 ? WILD : SOIL;
  }
}
export const riverX = (y: number) => shoreline[y];
export const inBasin = (x: number, y: number) => x >= 8 && x < riverX(y) - 1;
export const B: Building[] = [];
export function offset([x, y]: Pos, dx: number, dy: number): Pos { return [x + dx, y + dy]; }

// 문 안쪽에 실내를 둔다. 야외에서는 원래 지붕이 보인다. 앞의 15개 ID는 저장된 가구 순서다.
function room(name: string, width = 5, height = 5): Building {
  const door = place(name);
  const b: Building = { id: B.length, name, door, floors: [], money: 0, hunger: 0 };
  for (let dy = 1 - height; dy <= 0; dy++) for (let col = 0; col < width; col++) {
    const pos = offset(door, col - Math.floor(width / 2), dy);
    const i = I(...pos);
    bidA[i] = b.id;
    tile[i] = col === 0 || col === width - 1 || dy === 0 || dy === 1 - height ? WALL : FLOOR;
    if (tile[i] === FLOOR) b.floors.push(pos);
  }
  tile[I(...door)] = DOOR;
  B.push(b);
  return b;
}
export const pillarH = room('기둥의 집', 9, 6), school = room('무상 학교', 9, 5);
export const depot = room('보온석 창고', 7, 5), guardH = room('경비 초소');
export const houses = ['약초꾼의 집', '수레 공방', '목수의 집', '철의 기사 집', '농가', '주인공 집', '재봉사 집', '골목 동쪽 집', '골목 서쪽 집', '강둑집'].map(name => name === '철의 기사 집' ? room(name, 11, 10) : room(name));
export const familyHouse = houses[3];
export const hideout = room('나무꾼 집');
for (const p of places) if (p.type === 'door' && !B.some(b => b.name === p.name)) room(p.name);
for (const pos of [depot.floors[0], depot.floors[4]]) tile[I(...pos)] = STONE;
depot.floors = depot.floors.filter(p => tile[I(...p)] === FLOOR);

// 문과 길을 보존하면서 가까운 밭이나 빈터를 고른다.
function nearestPlot(origin: Pos, width: number, height: number, terrain: number): Pos {
  let best: Pos | undefined;
  let distance = Infinity;
  for (let y = 0; y <= H - height; y++) for (let x = 0; x <= W - width; x++) {
    const d = Math.abs(x - origin[0]) + Math.abs(y - origin[1]);
    if (d >= distance || tile[I(x, y)] !== terrain) continue;
    let fits = true;
    for (let j = 0; j < height && fits; j++) for (let k = 0; k < width; k++) {
      if (tile[I(x+k, y+j)] !== terrain) { fits = false; break; }
    }
    if (fits) { best = [x, y]; distance = d; }
  }
  if (!best) throw new Error('농사 공간을 찾을 수 없다.');
  return best;
}
export const homePlot = nearestPlot(houses[5].door, 4, 3, FIELD);
for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) tile[I(...offset(homePlot, x, y))] = HOME_FIELD;
export const homeWell = offset(place('집 앞 우물'), 0, -1);
tile[I(...homeWell)] = WELL;
export const abandonedWell = nearestPlot(offset(hideout.door, 3, 1), 1, 1, SOIL);
tile[I(...abandonedWell)] = WELL;
export const abandonedFields = new Map<number, number>();
for (const [dx, dy, width] of [[5, 3, 6], [12, 8, 5]]) {
  const start = nearestPlot(offset(hideout.door, dx, dy), width, 4, SOIL);
  for (let y = 0; y < 4; y++) for (let x = 0; x < width; x++) {
    const i = I(...offset(start, x, y));
    const kind = [FIELD_ROCK, FIELD_WEEDS, FIELD_STUMP][vari[i] % 3];
    abandonedFields.set(i, kind);
    tile[i] = kind;
  }
}
export const pass = (x: number, y: number) => {
  if (x<0 || x>=W || y<0 || y>=H) return false;
  const t = tile[I(x, y)];
  return t !== WALL && t !== RIVER && t !== WELL && t !== STONE && t !== STALL && t !== TREE && !fieldDebris[t];
};
export const indoor = (x: number, y: number) => tile[I(x, y)] === FLOOR || tile[I(x, y)] === DOOR;
export const epass = (x: number, y: number) => pass(x, y) && !indoor(x, y);
function area(pos: Pos, radius: number): Pos[] {
  const result: Pos[] = [];
  for (let dy=-radius;dy<=radius;dy++) for (let dx=-radius;dx<=radius;dx++) {
    const p = offset(pos, dx, dy);
    if (epass(...p)) result.push(p);
  }
  return result;
}
export const marketT = area(place('장터'), 5).filter(p => tile[I(...p)] === ROAD);
export const VISIT: Building = { id:-1, name:'장터', floors:marketT, door:place('장터'), visitor:true, money:0, hunger:0 };
export const fieldT: Pos[] = [], wasteT: Pos[] = [], bankT: Pos[] = [];
for (let y=0;y<H;y++) for (let x=0;x<W;x++) {
  const t = tile[I(x, y)];
  if (t===FIELD) fieldT.push([x, y]);
  if (t===BANK) bankT.push([x, y]);
  if (t===WILD && Math.abs(y-EXIT_W[1])<10) wasteT.push([x, y]);
}
export const EXIT_E = bankT.reduce((a, b) => Math.abs(b[1]-170)<Math.abs(a[1]-170)?b:a);
export const gateT = area(offset(EXIT_W, 6, 0), 2);
export const patrolT = [gateT[0], school.door, place('심판과 축제 광장'), VISIT.door, guardH.door, EXIT_E];
export const doorsOut = houses.map(b => offset(b.door, 0, 1));
export const porchArea = area(offset(pillarH.door, 0, 2), 2);
export const judgmentSpot = offset(school.door, 0, 2);
export const STAGES = [-2, -1, 1, 2].map(dx=>offset(judgmentSpot, dx, -1));
export const frontT = area(offset(judgmentSpot, 0, 4), 3);
const pd = pillarH.door;
/** 기둥이 아침마다 흙을 쏟는 밭 칸 (기둥 집 문에서 가장 가까운 밭) */
export const pillarField: Pos = fieldT
  .slice()
  .sort((a, b) => Math.abs(a[0] - pd[0]) + Math.abs(a[1] - pd[1]) - (Math.abs(b[0] - pd[0]) + Math.abs(b[1] - pd[1])))[0];
/** 흙꾼들이 흙을 기다리는 자리 */
export const pillarSide = fieldT.filter(([x, y]) => {
  const d = Math.abs(x - pillarField[0]) + Math.abs(y - pillarField[1]);
  return d >= 1 && d <= 3;
});
/** list 중 (ax, ay)에서 맨해튼 거리 r 안의 칸들 */
export const near = (list: Pos[], ax: number, ay: number, r: number) => list.filter(([x, y]) => Math.abs(x - ax) + Math.abs(y - ay) <= r);

/** 건물 문 바로 바깥 칸 */
export function outsideOf(b: Building): Pos {
  const [dx, dy] = b.door;
  for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = dx + ox;
    const y = dy + oy;
    if (pass(x, y) && !indoor(x, y)) return [x, y];
  }
  return [dx, dy + 1];
}
