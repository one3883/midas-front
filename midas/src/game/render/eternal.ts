// 이터널 던전 세 층의 그림. 자료는 render/eternalArt.ts, 그림은 mana-seed/place/eternal-*.png (git에 없다). 계절을 타지 않는다.
import { ETERNAL_RECTS, SHRINE_FRONT, eternalAt } from '../map/eternal';
import { eternalOpen, padPressed } from '../village/eternal';
import { ETERNAL_GROUND, ETERNAL_PIECES, ETERNAL_STANDS, ETERNAL_TILES_WIDE } from './eternalArt';
import type { Brush } from './mana';
import { A64 } from './southwest';

const T = 16;
/** 방 밖을 덮는 색: 그림의 벽 속 색과 같다 */
export const ETERNAL_DARK = 0x000610;
const pics = new Map<number, HTMLCanvasElement>();
function floorPic(n: number, art: (name: string) => HTMLImageElement) {
  const had = pics.get(n);
  if (had) return had;
  const c = document.createElement('canvas'), r = ETERNAL_RECTS[n], im = art('eternal-ground');
  [c.width, c.height] = [r.w * T, r.h * T];
  const g = c.getContext('2d')!;
  ETERNAL_GROUND[n].forEach((row, y) => {
    for (let x = 0; x < r.w; x++) {
      const k = A64.indexOf(row[x * 2]) * 64 + A64.indexOf(row[x * 2 + 1]);
      g.drawImage(im, (k % ETERNAL_TILES_WIDE) * T, Math.floor(k / ETERNAL_TILES_WIDE) * T, T, T, x * T, y * T, T, T);
    }
  });
  pics.set(n, c);
  return c;
}
type Piece = keyof typeof ETERNAL_PIECES;

/** 화면 한가운데가 던전 안이면 그 층을 그린다. 그렸으면 true */
export function drawEternal(stage: Brush, art: (name: string) => HTMLImageElement, camX: number, camY: number, cols: number, rows: number, S: number, tintAt: (x: number, y: number) => number): boolean {
  const r = eternalAt(Math.floor(camX + cols / 2), Math.floor(camY + rows / 2));
  if (!r) return false;
  const n = ETERNAL_RECTS.indexOf(r), stand = art('eternal-stand');
  const put = (k: Piece, x: number, y: number, frame = 0) => {
    const [sx, sy, w, h] = ETERNAL_PIECES[k], wide = k === 'fire' ? 1 : w;
    return stage.image(stand, (r.x + x - camX) * S, (r.y + y - camY) * S, wide * S, h * S, (sx + frame) * T, sy * T, wide * T, h * T);
  };
  stage.setDepth(0.005);
  stage.image(floorPic(n, art), (r.x - camX) * S, (r.y - camY) * S, r.w * S, r.h * S);
  stage.setDepth(0.0055);
  for (const d of r.doors) if (!eternalOpen(d.way)) put('door', d.at[0], d.at[1] - 2);
  const flame = Math.floor(performance.now() / 140);
  const tall = (k: Piece, x: number, y: number, frame = 0) => {
    const foot = r.y + y + ETERNAL_PIECES[k][3] - 1;
    stage.setDepth(0.1 + foot * 0.001 - 0.00001); // 밑동 칸에 선 사람보다는 뒤, 윗칸에 선 사람보다는 앞
    put(k, x, y, frame).setTint(k === 'fire' ? 0xffffff : tintAt(r.x + Math.floor(x), foot));
  };
  for (const [k, x, y] of ETERNAL_STANDS[n]) tall(k, x, y, k === 'fire' ? (flame + Math.floor(x)) % 4 : 0);
  tall(padPressed(r.key) ? `${r.pad.color}Down` : r.pad.color, r.pad.x, r.pad.y);
  return true;
}
/** 바깥 하얀 신전의 문은 안에서 열기 전까지 닫혀 있다. 땅 그림에는 열린 문이 그려져 있어 문판을 덮는다 */
export function drawShrineDoor(stage: Brush, art: (name: string) => HTMLImageElement, camX: number, camY: number, cols: number, rows: number, S: number, tintAt: (x: number, y: number) => number) {
  const [x, y] = SHRINE_FRONT, [sx, sy, w, h] = ETERNAL_PIECES.door;
  if (eternalOpen('shrine') || x + 2 < camX || x > camX + cols || y < camY || y - 2 > camY + rows) return;
  stage.setDepth(0.0055);
  stage.image(art('eternal-stand'), (x - camX) * S, (y - 2 - camY) * S, w * S, h * S, sx * T, sy * T, w * T, h * T).setTint(tintAt(x, y));
}
