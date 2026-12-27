// 학교 닭장 마당을 돌아다니는 닭과 병아리. 그림뿐이다: 길을 막지 않고, 저장도 세계 난수도 쓰지 않는다 (고르기는 hash01).
// 마당에서 걷다가 쪼다가 하고, 저녁이나 궂은 날이면 닭장 문으로 걸어 들어가 보이지 않는다 (rules/schoolCoop.ts).
import { hash01 } from '../core/random';
import { I } from '../map/map';
import { COOP_DOOR, COOP_YARD } from '../map/townProps';
import { drawHen, type HenDoing, type HenKind } from './manaHens';

const FLOCK: readonly HenKind[] = ['rooster', 'white', 'gold', 'white', 'gold', 'chick', 'chick', 'chick'];
/** 1초에 걷는 칸 */
const PACE = 1.3;
interface Hen { kind: HenKind; x: number; y: number; fx: number; fy: number; /** 걷기 시작한 때와 도착하는 때, 다음에 움직일 때 */ from: number; at: number; until: number; turn: number; inside: boolean; peck: boolean }
let flock: Hen[] | null = null;
let seen = 0;

const spotOf = (k: number, turn: number): [number, number] => {
  const [x, y, w, h] = COOP_YARD;
  return [x + 0.4 + hash01(k, turn, 601) * (w - 0.8), y + 0.6 + hash01(k, turn, 607) * (h - 0.8)];
};
function walk(b: Hen, k: number, now: number, to: readonly [number, number], rest: number) {
  [b.fx, b.fy, b.x, b.y] = [b.x, b.y, to[0], to[1]];
  b.from = now;
  b.at = now + (Math.hypot(b.x - b.fx, b.y - b.fy) / PACE) * 1000;
  b.until = b.at + rest;
  b.peck = hash01(k, b.turn, 613) < 0.65;
}
/** 지금 장면의 닭들. out = 마당에 나와 있을 때인가 */
export function syncHens(now: number, out: boolean): readonly Hen[] {
  // 처음이거나 한참 안 보던 동안에는 걸어 나오는 모습 없이 제자리에 둔다
  if (!flock || now - seen > 3000 || now < seen) flock = FLOCK.map((kind, k) => {
    const [x, y] = out ? spotOf(k, 0) : COOP_DOOR;
    return { kind, x, y, fx: x, fy: y, from: now, at: now, until: now + hash01(k, 0, 617) * 5000, turn: 0, inside: !out, peck: k % 2 === 0 };
  });
  seen = now;
  flock.forEach((b, k) => {
    if (now < (out || b.inside ? b.until : Math.min(b.until, b.at + 900))) return; // 저녁에는 쪼던 것을 그만두고 곧 들어간다
    b.turn++;
    if (out) {
      if (b.inside) { b.inside = false; [b.x, b.y] = COOP_DOOR; }
      walk(b, k, now, spotOf(k, b.turn), 2200 + hash01(k, b.turn, 619) * 6000);
    } else if (!b.inside) {
      if (b.x === COOP_DOOR[0] && b.y === COOP_DOOR[1]) b.inside = true;
      else walk(b, k, now, COOP_DOOR, 0);
    } else b.until = now + 500 + hash01(k, b.turn, 631) * 4000; // 문이 열리면 한 마리씩 나온다
  });
  return flock;
}

interface Stage { setDepth(d: number): unknown; tint: number; image: Parameters<typeof drawHen>[0]['image'] }
export function drawSchoolHens(stage: Stage, sheet: HTMLImageElement, now: number, out: boolean, camX: number, camY: number, cols: number, rows: number, S: number, tintOf: (i: number) => number) {
  const [x0, y0, w, h] = COOP_YARD;
  if (x0 + w < camX - 1 || y0 + h < camY - 1 || x0 > camX + cols + 1 || COOP_DOOR[1] > camY + rows + 2) return;
  for (const b of syncHens(now, out)) {
    if (b.inside) continue;
    const going = now < b.at, t = going ? (now - b.from) / (b.at - b.from) : 1;
    const x = b.fx + (b.x - b.fx) * t, y = b.fy + (b.y - b.fy) * t, dx = b.x - b.fx, dy = b.y - b.fy;
    const dir = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 2 : 3) : dy > 0 ? 0 : 1;
    const doing: HenDoing = going ? 'walk' : b.peck ? 'peck' : 'stand';
    stage.setDepth(0.1 + (y - 0.5) * 0.001);
    stage.tint = tintOf(I(Math.floor(x), Math.floor(y)));
    drawHen(stage, sheet, b.kind, doing, dir, now - (going ? b.from : b.at), (x - camX) * S, (y - camY) * S, S);
  }
  stage.tint = 0xffffff;
}
