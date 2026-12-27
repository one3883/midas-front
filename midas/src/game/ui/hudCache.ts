// 늘 떠 있는 화면 표시(시계·미니맵·조이스틱·핫바)를 한 번 그려 두고, 내용이 바뀔 때만 다시 그린다.
//
// 매 장면 조각 수십 개를 새로 그리면 휴대폰에서 계산의 3분의 1이 여기에 든다.
// 그림은 작은 캔버스에 그려 두고 그 한 장만 옮겨 그린다. 누를 곳은 매 장면 비워지므로(ui/hits.ts) 적어 둔 것을 다시 등록한다.
//
// 쓰는 법: key에 그 조각의 모양을 바꾸는 값을 모두 넣는다. 빠뜨리면 옛 그림이 남는다.
// 좌표는 화면 좌표 그대로 쓰면 된다 (x, y, w, h는 그 조각이 차지하는 자리).

import { BASE_H, BASE_W, DENSITY, ctx, drawOn } from '../render/screen';
import { late } from './assets';
import { type Hit, recordHits, replayHits } from './hits';

interface Part {
  key: string;
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  hits: Hit[];
}
const parts = new Map<string, Part>();

export function cached(name: string, key: string, x: number, y: number, w: number, h: number, draw: () => void) {
  const full = `${BASE_W}x${BASE_H}x${DENSITY}|${key}`;
  let p = parts.get(name);
  if (!p || p.key !== full) {
    if (!p) {
      const canvas = document.createElement('canvas');
      p = { key: '', canvas, g: canvas.getContext('2d')!, hits: [] };
      parts.set(name, p);
    }
    const { canvas, g } = p;
    canvas.width = w * DENSITY; // 크기를 넣으면 그림과 설정이 모두 비워진다
    canvas.height = h * DENSITY;
    g.imageSmoothingEnabled = false;
    g.scale(DENSITY, DENSITY);
    g.translate(-x, -y);
    const before = late.count;
    p.hits = recordHits(() => drawOn(g, draw));
    p.key = late.count === before ? full : ''; // 아직 못 불러온 그림이 있었으면 다음 장면에 다시 그린다
  }
  ctx.drawImage(p.canvas, x, y, w, h);
  replayHits(p.hits);
}
