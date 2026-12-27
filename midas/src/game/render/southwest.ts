// 남서 지역(남문 밖 네 계절 땅)의 그림. 자료는 render/southwestArt.ts, 그림은 mana-seed/place/sw-*.png.
// 바탕은 mana.ts의 땅 그림(groundPic)에 칸마다 얹고, 서 있는 것은 밑동 줄로 사람과 앞뒤를 가린다. 막힌 칸은 지도 파일이 정하므로 여기서는 그리기만 한다.
import type { Season } from '../core/time';
import { DECKS, SW_TOP, inSouthwest } from '../map/southwestPlan';
import { deckUnder } from '../player/deck';
import { P } from '../player/player';
import type { Brush } from './mana';
import { SW_CUTS, SW_DECK_CUT, SW_GROUND, SW_STAND, SW_TILES_WIDE } from './southwestArt';

const T = 16;
export const FILE: Record<Season, string> = { 봄: 'spring', 여름: 'summer', 가을: 'autumn', 겨울: 'winter' };
export const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** 땅 그림 한 장(왼쪽 위 칸 X, Y)에 남서 바탕을 얹는다 */
export function laySouthwest(g: CanvasRenderingContext2D, art: (name: string) => HTMLImageElement, season: Season, X: number, Y: number, size: number) {
  const im = art(`sw-ground-${FILE[season]}`);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const wx = X + x, wy = Y + y;
    if (!inSouthwest(wx, wy)) continue;
    const row = SW_GROUND[wy - SW_TOP], k = A64.indexOf(row[wx * 2]) * 64 + A64.indexOf(row[wx * 2 + 1]);
    g.drawImage(im, (k % SW_TILES_WIDE) * T, Math.floor(k / SW_TILES_WIDE) * T, T, T, x * T, y * T, T, T);
  }
}

/** 나무·돌벽·문·기둥과, 밑으로 지나는 사람을 가리는 나무다리 */
export function drawSouthwest(stage: Brush, art: (name: string) => HTMLImageElement, season: Season, camX: number, camY: number, cols: number, rows: number, S: number, tintAt: (x: number, y: number) => number) {
  if (camX > 180 || camY + rows < SW_TOP - 1) return;
  const im = art(`sw-stand-${FILE[season]}`);
  const put = (cut: number, px: number, py: number, depth: number, row: number) => {
    const [sx, sy, w, h] = SW_CUTS[cut], x = px / T, y = py / T;
    if (x > camX + cols + 1 || y > camY + rows + 1 || x + w / T < camX - 1 || y + h / T < camY - 1) return;
    stage.setDepth(depth);
    stage.image(im, (x - camX) * S, (y - camY) * S, (w / T) * S, (h / T) * S, sx, sy, w, h).setTint(tintAt(Math.floor(x + w / T / 2), row));
  };
  for (const [cut, px, py, z] of SW_STAND) put(cut, px, py, 0.1 + z * 0.001 + (px / T) * 1e-7, Math.floor(z));
  for (const d of DECKS) if (deckUnder(P.x, P.y) !== d || !P.onDeck) put(SW_DECK_CUT, d.x * T, (d.y - 1) * T + 4, 0.1 + (d.y + 1) * 0.001 + 0.0009, d.y + 1);
}
