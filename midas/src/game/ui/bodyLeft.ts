// 고른 사람 카드의 "남은 신체" 그림. 온몸 재료 아이콘과 같은 몸이라 누구나 같은 모습이고, 다른 것은 남은 부위뿐이다.
// 그림은 scripts/pack-body-icons.mjs가 묶은 public/body-left.png (34×62). 기준 1점에 두 점씩 촘촘하게 그린다.

import { canvas } from '../render/world';
import { ctx } from '../render/screen';

type Part = '머리' | '몸통' | '왼팔' | '오른팔' | '왼다리' | '오른다리';
const PIC = { w: 34, h: 62 };
/** 화면에서 차지하는 자리 */
export const BODY_LEFT = { w: PIC.w / 2, h: PIC.h / 2 } as const;

/** 몸의 한 점이 어느 부위인가. 마주 본 사람이라 오른팔이 왼쪽에 있다 */
export function bodyPartAt(x: number, y: number): Part {
  const right = x < PIC.w / 2, side = right ? x : PIC.w - 1 - x; // 가까운 옆 끝에서 몇 점 안쪽인가
  if (y < 14) return '머리';
  if (side <= (y < 31 ? 8 : 7) && y < 45) return right ? '오른팔' : '왼팔';
  if (y < 41) return '몸통';
  return right ? '오른다리' : '왼다리';
}

let sheet: HTMLImageElement | undefined;
const pics = new Map<string, HTMLCanvasElement>();
/** lost = 잃은 부위(빈 자리에 테두리만 남는다), hard = 재질로 굳은 부위(그 재질 색으로 물든다) */
export function drawBodyPic(x: number, y: number, lost: readonly string[], hard: readonly string[], tint: readonly number[]) {
  if (!sheet) {
    sheet = new Image();
    sheet.src = '/body-left.png';
  }
  if (!sheet.complete || !sheet.naturalWidth) return;
  const key = JSON.stringify([lost, hard, hard.length ? tint : 0]);
  let c = pics.get(key);
  if (!c) {
    const [cv, g] = canvas(PIC.w, PIC.h);
    g.drawImage(sheet, 0, 0);
    const img = g.getImageData(0, 0, PIC.w, PIC.h), d = img.data, src = d.slice();
    const has = (px: number, py: number, part: Part) =>
      px >= 0 && py >= 0 && px < PIC.w && py < PIC.h && src[(py * PIC.w + px) * 4 + 3] > 0 && bodyPartAt(px, py) === part;
    for (let py = 0; py < PIC.h; py++) for (let px = 0; px < PIC.w; px++) {
      const i = (py * PIC.w + px) * 4, part = bodyPartAt(px, py);
      if (!src[i + 3]) continue;
      if (lost.includes(part)) {
        const edge = !has(px - 1, py, part) || !has(px + 1, py, part) || !has(px, py - 1, part) || !has(px, py + 1, part);
        d.set(edge ? [150, 84, 72, 255] : [0, 0, 0, 90], i);
      } else if (hard.includes(part)) {
        for (let k = 0; k < 3; k++) d[i + k] = tint[k] * src[i + k] / 255;
      }
    }
    g.putImageData(img, 0, 0);
    c = cv;
    pics.set(key, c);
  }
  ctx.drawImage(c, Math.round(x), Math.round(y), BODY_LEFT.w, BODY_LEFT.h);
}
