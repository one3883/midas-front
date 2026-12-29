// 의뢰 나온 일행이 싸우는 자리의 바닥 테두리. 이 안에 들어서면 구경 화면이 열린다 (village/questWatch.ts fightArea, ui/fightWatch.ts).
import { epass, I, W } from '../map/map';
import { D4 } from '../map/path';
import { fightArea, watchFields } from '../village/questWatch';
import type { Brush } from './mana';

const T = 16;
/** 테두리가 있는 쪽(D4 차례의 비트)마다 한 장. 걸어 들어올 수 있는 쪽에만 선을 긋는다 (바위와 절벽 둘레는 빼고) */
const tiles: HTMLCanvasElement[] = [];
function tile(sides: number): HTMLCanvasElement {
  if (tiles[sides]) return tiles[sides];
  const c = document.createElement('canvas');
  c.width = c.height = T;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(255,176,60,.42)';
  g.fillRect(0, 0, T, T);
  g.fillStyle = '#ffd27a';
  if (sides & 1) g.fillRect(T - 3, 0, 3, T);
  if (sides & 2) g.fillRect(0, 0, 3, T);
  if (sides & 4) g.fillRect(0, T - 3, T, 3);
  if (sides & 8) g.fillRect(0, 0, T, 3);
  return (tiles[sides] = c);
}

/** 사람과 나무 밑, 땅 위에 깐다. 천천히 밝아졌다 어두워진다 */
export function drawFightMark(stage: Brush, camX: number, camY: number, cols: number, rows: number, S: number, now: number) {
  for (const trip of watchFields()) drawArea(fightArea(trip), stage, camX, camY, cols, rows, S, now);
}
function drawArea(area: ReadonlySet<number>, stage: Brush, camX: number, camY: number, cols: number, rows: number, S: number, now: number) {
  const alpha = 0.7 + 0.25 * Math.sin(now / 450);
  stage.setDepth(0.056);
  for (const i of area) {
    const x = i % W, y = Math.floor(i / W);
    if (x < camX - 1 || y < camY - 1 || x > camX + cols || y > camY + rows) continue;
    const sides = D4.reduce((n, [dx, dy], k) => n | (area.has(I(x + dx, y + dy)) || !epass(x + dx, y + dy) ? 0 : 1 << k), 0);
    stage.image(tile(sides), (x - camX) * S, (y - camY) * S, S, S).setAlpha(alpha);
  }
}
