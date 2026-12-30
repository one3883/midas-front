// 남서 산의 동굴 방 그림. 자료는 render/caveArt.ts, 그림은 mana-seed/place/cave-*.png (git에 없다). 계절마다 굴 색이 다르다.
import type { Season } from '../core/time';
import { CAVE_ORES, CAVE_RECTS } from '../map/caves';
import { CAVE_GROUND, CAVE_TILES_WIDE, CAVE_TOPS } from './caveArt';
import type { Brush } from './mana';
import { A64, FILE } from './southwest';

const T = 16, ORE = 3;
/** 방 밖을 덮는 색: 그림의 바위 속 색과 같다 */
export const CAVE_DARK = 0x140a04;
const pics = new Map<string, HTMLCanvasElement>();
function roomPic(n: number, season: Season, art: (name: string) => HTMLImageElement) {
  const key = `${n}${season}`, had = pics.get(key);
  if (had) return had;
  const c = document.createElement('canvas'), r = CAVE_RECTS[n], im = art(`cave-ground-${FILE[season]}`);
  [c.width, c.height] = [r.w * T, r.h * T];
  const g = c.getContext('2d')!;
  CAVE_GROUND[n].forEach((row, y) => {
    for (let x = 0; x < r.w; x++) {
      const k = A64.indexOf(row[x * 2]) * 64 + A64.indexOf(row[x * 2 + 1]);
      g.drawImage(im, (k % CAVE_TILES_WIDE) * T, Math.floor(k / CAVE_TILES_WIDE) * T, T, T, x * T, y * T, T, T);
    }
  });
  pics.set(key, c);
  return c;
}

/** 화면에 걸친 동굴 방을 그린다. 그렸으면 true. mined = 그 바위의 구리를 캤나 */
export function drawCave(stage: Brush, art: (name: string) => HTMLImageElement, season: Season, camX: number, camY: number, cols: number, rows: number, S: number, tintAt: (x: number, y: number) => number, mined: (x: number, y: number) => boolean): boolean {
  const n = CAVE_RECTS.findIndex((r) => camX + cols / 2 >= r.x && camX + cols / 2 < r.x + r.w && camY + rows / 2 >= r.y);
  if (n < 0) return false;
  const r = CAVE_RECTS[n], stand = art(`cave-stand-${FILE[season]}`);
  stage.setDepth(0.005);
  stage.image(roomPic(n, season, art), (r.x - camX) * S, (r.y - camY) * S, r.w * S, r.h * S);
  for (const [x, y] of CAVE_ORES) {
    if (x < r.x || x >= r.x + r.w || mined(x, y)) continue;
    stage.setDepth(0.0055);
    stage.image(stand, (x + 0.5 - camX) * S, (y + 0.5 - camY) * S, S, S, ORE * T, 0, T, T);
  }
  for (const [k, x, y] of CAVE_TOPS[n]) {
    const wx = r.x + x, wy = r.y + y;
    stage.setDepth(0.1 + wy * 0.001 - 0.00001); // 밑동 칸에 선 사람보다는 뒤, 윗칸에 선 사람보다는 앞
    stage.image(stand, (wx - camX) * S, (wy - 1 - camY) * S, S, S, k * T, 0, T, T).setTint(tintAt(wx, wy));
  }
  return true;
}
