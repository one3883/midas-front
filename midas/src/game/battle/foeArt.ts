// 곰·도적의 임시 대치 그림: 아직 큰 그림(미드저니)이 없어, 지도에 쓰는 32px 그림 한 칸을 잘라 크게 키운다.
// 원본은 유료 에셋(Minifantasy)이라 파일로 남기지 않고 화면을 열 때 그 자리에서 그린다.
// 큰 그림이 생기면 view.ts가 그 그림을 쓰고 이 파일은 지운다 (art/combat/prompts-foes.md).

const FR = 32;

const TWISTED_SHEETS: Record<string, string> = {
  기름: 'observer', 뼈: 'observer', 연기: 'observer', '심판관도 몰랐다는 무언가': 'observer',
  소금: 'stalker', 모래: 'stalker', 잿가루: 'stalker',
};

export const twistedSheetName = (material?: string) =>
  material && Object.hasOwn(TWISTED_SHEETS, material) ? TWISTED_SHEETS[material] : 'shifted';

/** 어두운 몸까지 재질 색이 보이도록 명암을 뒤집되 빨간 눈은 그대로 둔다. */
export function darkCreatureTone(r: number, g: number, b: number, color: readonly number[]): [number, number, number] | null {
  if (r > 150 && g < 90 && b < 90) return null;
  const light = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const tint = light < 0.12 ? 0.55 + light * 2 : 0.25 + light * 0.5;
  return [color[0] * tint, color[1] * tint, color[2] * tint];
}

/**
 * 시트의 (row, col) 칸에서 그림이 있는 둘레만 잘라 scale배로 키운 그림 주소. 빈 칸이면 undefined.
 * tint를 주면 회색 원본에 그 색을 곱한다 (지도의 곰처럼)
 */
export function spriteFrameUrl(sheet: HTMLCanvasElement | HTMLImageElement, row: number, col: number, scale = 12, tint?: [number, number, number], darkBody = false): string | undefined {
  const rows = Math.max(1, Math.floor(sheet.height / FR));
  const cols = Math.max(1, Math.floor(sheet.width / FR));
  const sx = Math.min(col, cols - 1) * FR;
  const sy = Math.min(row, rows - 1) * FR;
  const cell = document.createElement('canvas');
  cell.width = cell.height = FR;
  const cg = cell.getContext('2d', { willReadFrequently: true })!;
  cg.drawImage(sheet, sx, sy, FR, FR, 0, 0, FR, FR);
  if (tint && !darkBody) {
    cg.globalCompositeOperation = 'multiply';
    cg.fillStyle = `rgb(${tint.join(',')})`;
    cg.fillRect(0, 0, FR, FR);
    cg.globalCompositeOperation = 'destination-in';
    cg.drawImage(sheet, sx, sy, FR, FR, 0, 0, FR, FR);
  }
  const frame = cg.getImageData(0, 0, FR, FR);
  const px = frame.data;
  if (tint && darkBody) {
    for (let i = 0; i < px.length; i += 4) {
      if (!px[i + 3]) continue;
      const rgb = darkCreatureTone(px[i], px[i + 1], px[i + 2], tint);
      if (rgb) px.set(rgb, i);
    }
    cg.putImageData(frame, 0, 0);
  }
  let x0 = FR, y0 = FR, x1 = -1, y1 = -1;
  for (let y = 0; y < FR; y++)
    for (let x = 0; x < FR; x++)
      if (px[(y * FR + x) * 4 + 3] > 0) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  if (x1 < 0) return undefined;
  const c = document.createElement('canvas');
  c.width = (x1 - x0 + 1) * scale;
  c.height = (y1 - y0 + 1) * scale;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(cell, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, c.width, c.height);
  return c.toDataURL();
}

/** 지도 그림 한 벌(가만히·공격 시트)에서 대치 그림 두 장. 왼쪽 아래를 보는 줄(1)을 쓴다 */
export function sheetFoeArt(idle: HTMLCanvasElement | HTMLImageElement, attack?: HTMLCanvasElement | HTMLImageElement, tint?: [number, number, number], darkBody = false) {
  const still = spriteFrameUrl(idle, 1, 0, 12, tint, darkBody);
  if (!still) return undefined;
  const hit = attack ? spriteFrameUrl(attack, 1, Math.floor(attack.width / FR / 2), 12, tint, darkBody) : undefined;
  return { idle: still, attack: hit, pixel: true };
}
