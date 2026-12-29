import { GAME_RELICS, RELIC_ICON_COLS } from '../rules/gameRelics';
import { ctx } from '../render/screen';

// pack-game-relics.mjs가 같은 목록 순서로 묶는다. 묶음이 없으면 가방·도감에 같은 기본 그림을 쓴다.
const cells = new Map(GAME_RELICS.map((r, i) => [r.id, i]));
export const hasGameRelicIcon = (id: string) => cells.has(id);
let sheet: HTMLImageElement | undefined;

export function drawGameRelicIcon(id: string, x: number, y: number, size = 16, g = ctx): boolean {
  const cell = cells.get(id);
  if (cell === undefined) return false;
  if (!sheet && typeof Image !== 'undefined') {
    sheet = new Image();
    sheet.src = '/mana-seed/relics/icons.png';
  }
  if (GAME_RELICS[cell].icon && sheet?.complete && sheet.naturalWidth) {
    g.imageSmoothingEnabled = false;
    g.drawImage(sheet, cell % RELIC_ICON_COLS * 16, Math.floor(cell / RELIC_ICON_COLS) * 16, 16, 16, x, y, size, size);
  } else {
    drawRelicPlaceholder(g, x, y, size);
  }
  return true;
}

export function drawRelicPlaceholder(g: CanvasRenderingContext2D, x: number, y: number, size: number) {
  g.save();
  g.translate(x + size / 2, y + size / 2);
  g.rotate(Math.PI / 4);
  g.fillStyle = '#b79051';
  g.fillRect(-size / 4, -size / 4, size / 2, size / 2);
  g.fillStyle = '#e4cc97';
  g.fillRect(-size / 4, -size / 4, size / 5, size / 5);
  g.restore();
}

export function whenRelicIconsLoad(paint: () => void) {
  if (sheet && !sheet.complete) sheet.addEventListener('load', paint, { once: true });
}
