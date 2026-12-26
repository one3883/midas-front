// 두 호수(성 안, 성 밖 요정의 심연)에 사는 것들을 그린다: 물고기 떼·바다거북·오리·백조·물가의 개구리와 거북.
// 그림뿐이다. 자리는 지도와 시각으로만 정하고(hash01), 세계 난수도 저장도 쓰지 않으며 길을 막지 않는다. 낚시·싸움과 상관없다.
import { hash01 } from '../core/random';
import { H, I, OUTDOOR_H, W, lakeShoreT, moatCells, tile } from '../map/map';
import { LAKE, ROAD } from '../map/tiles';
import type { Season } from '../core/time';
import { drawLakePic, type School, settle, sitBy, type Sitter, strokeFrame, swimAt, type Swimmer } from './manaLake';

const water = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && tile[I(x, y)] === LAKE;
const FISH = ['fishBrown', 'fishSilver', 'fishGold'] as const;
/** 성 안: 오리와 백조가 떠다니는 마을 물. 성 밖: 물고기가 많고 바다거북이 산다(가운데는 상어 자리) */
const TOWN: readonly School[] = [
  { kinds: FISH, groups: 5, each: 3, rx: 2.6, ry: 1.3, lap: 17000 },
  { kinds: ['swan'], groups: 1, each: 2, rx: 2.6, ry: 1, lap: 52000 },
  { kinds: ['mallard', 'duck'], groups: 3, each: 2, rx: 1.8, ry: 0.8, lap: 34000 },
];
const WILD: readonly School[] = [
  { kinds: FISH, groups: 8, each: 3, rx: 1.7, ry: 0.6, lap: 13000 },
  { kinds: ['seaTurtle'], groups: 2, each: 1, rx: 2.2, ry: 1.2, lap: 40000 },
  { kinds: ['mallard', 'duck'], groups: 3, each: 2, rx: 1.8, ry: 0.8, lap: 34000 },
];

let life: { swimmers: Swimmer[]; sitters: Sitter[] } | null = null;
/** 호수에 사는 것들 (처음 부를 때 한 번 앉힌다) */
export function lakeResidents() {
  if (life) return life;
  const all: [number, number][] = [];
  for (let y = 0; y < OUTDOOR_H; y++) for (let x = 0; x < W; x++) if (water(x, y)) all.push([x, y]);
  const banks = lakeShoreT.filter(([x, y]) => tile[I(x, y)] !== ROAD), nearTown = ([x, y]: readonly [number, number]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => moatCells.has(I(x + dx, y + dy)));
  const spot = (town: boolean) => ({ cells: all.filter(([x, y]) => moatCells.has(I(x, y)) === town), shore: banks.filter((c) => nearTown(c) === town), water, hash: hash01 });
  const inTown = spot(true), out = spot(false);
  return (life = { swimmers: [...settle(TOWN, inTown), ...settle(WILD, out)], sitters: [...sitBy(5, inTown), ...sitBy(6, out)] });
}

interface Stage { setDepth(d: number): unknown; tint: number; image: Parameters<typeof drawLakePic>[0]['image'] }
export function drawLakeLife(stage: Stage, sheet: HTMLImageElement, now: number, season: Season, camX: number, camY: number, cols: number, rows: number, S: number, tintOf: (i: number) => number) {
  const sees = (x: number, y: number) => x > camX - 3 && y > camY - 3 && x < camX + cols + 3 && y < camY + rows + 3;
  const { swimmers, sitters } = lakeResidents();
  for (const s of swimmers) {
    if (!sees(s.cx, s.cy) && Math.abs(s.cx - camX - cols / 2) > cols / 2 + s.rx + 3) continue;
    const { x, y, row } = swimAt(s, now);
    if (!sees(x, y)) continue;
    const under = s.kind.startsWith('fish') || s.kind === 'seaTurtle';
    stage.setDepth(under ? 0.0054 : 0.1 + (y - 0.5) * 0.001); // 물 밑은 물비늘보다 아래, 물 위는 사람과 앞뒤를 가린다
    stage.tint = under ? 0xffffff : tintOf(I(Math.floor(x), Math.floor(y)));
    drawLakePic(stage, sheet, s.kind, row, strokeFrame(now + s.phase * 900, under ? 190 : 420), (x - camX) * S, (y - camY) * S, S);
  }
  // 개구리와 거북은 겨울이면 숨는다
  if (season !== '겨울') for (const s of sitters) {
    if (!sees(s.x, s.y)) continue;
    const t = (now + s.phase * 7000) % 7000;
    stage.setDepth(0.1 + (s.y - 0.5) * 0.001);
    stage.tint = tintOf(I(s.x, s.y));
    drawLakePic(stage, sheet, s.kind, s.row, t < 450 ? strokeFrame(t, 110) : 1, (s.x + 0.5 - camX) * S, (s.y + 0.95 - camY) * S, S);
  }
  stage.tint = 0xffffff;
}
