// 주먹다짐에서 맞은 자리에 터지는 그림 (한 칸 16점). 팩에 맞는 그림이 없어 점을 직접 찍는다.
// 몸을 바꾸는 빛으로 보이지 않게 흰빛과 흙먼지 빛깔만 쓴다 (빛은 몸을 바꾸는 동안에만 난다).

/** 그림 한 변 (점). 두 칸이다 */
export const BLOW_SIZE = 32;
const CORE = '#fffdf2', EDGE = '#f0d9a4', DUST = '#b79a72';
export type Dot = readonly [x: number, y: number, color: string];

/** 네 장: 하얗게 닿고 → 뾰족하게 터지고 → 살이 떨어져 나가고 → 먼지만 남는다. heavy = 크게 터지는 것 */
export function blowDots(frame: number, heavy: boolean): Dot[] {
  const dots = new Map<number, Dot>(), mid = BLOW_SIZE / 2;
  const put = (x: number, y: number, color: string) => { const X = Math.round(mid + x), Y = Math.round(mid + y); dots.set(X + Y * BLOW_SIZE, [X, Y, color]); };
  const disc = (r: number, color: string) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 0.5) put(x, y, color); };
  const rays = heavy ? 8 : 6, reach = heavy ? 13 : 9;
  /** 뾰족한 살: from에서 to까지, 바깥으로 갈수록 가늘다 */
  const burst = (from: number, to: number, thick: number, color: string) => {
    for (let k = 0; k < rays; k++) {
      const turn = ((k + 0.25) / rays) * Math.PI * 2, far = k % 2 ? to * 0.7 : to;
      for (let r = from; r <= far; r += 0.5) {
        const half = thick * (1 - (r - from) / (far - from + 1));
        for (let s = -half; s <= half; s += 0.5) put(Math.cos(turn) * r - Math.sin(turn) * s, Math.sin(turn) * r + Math.cos(turn) * s, color);
      }
    }
  };
  if (frame === 0) { disc(heavy ? 5 : 3, EDGE); disc(heavy ? 4 : 2, CORE); }
  else if (frame === 1) { burst(0, reach, 2.4, EDGE); burst(0, reach - 2, 1.4, CORE); disc(heavy ? 3 : 2, CORE); }
  else if (frame === 2) burst(reach * 0.55, reach + 1, 0.8, EDGE);
  else for (let k = 0; k < rays; k++) {
    const turn = ((k + 0.25) / rays) * Math.PI * 2, r = (reach + 1) * (k % 2 ? 0.75 : 1);
    put(Math.cos(turn) * r, Math.sin(turn) * r, DUST);
    if (heavy) put(Math.cos(turn) * r + 1, Math.sin(turn) * r, DUST);
  }
  return [...dots.values()];
}

const pics = new Map<number, HTMLCanvasElement>();
export function blowPic(frame: number, heavy: boolean): HTMLCanvasElement {
  const key = frame + (heavy ? 4 : 0);
  let pic = pics.get(key);
  if (!pic) {
    pic = document.createElement('canvas');
    pic.width = pic.height = BLOW_SIZE;
    const g = pic.getContext('2d')!;
    for (const [x, y, color] of blowDots(frame, heavy)) { g.fillStyle = color; g.fillRect(x, y, 1, 1); }
    pics.set(key, pic);
  }
  return pic;
}
