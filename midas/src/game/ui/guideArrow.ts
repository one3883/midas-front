// 새 게임 길잡이의 화살표 (갈 곳은 prologue/tutorial.ts guideWay). 보기만 하는 그림이라 누를 자리를 만들지 않는다.
//   - 문이나 게시판이 화면 안이면 그 위에서 까딱거린다
//   - 아직 안 보이면 주인공 곁에서 걸어갈 쪽을 가리킨다
import { guideWay } from '../prologue/tutorial';
import { BASE_H, BASE_W, cam, ctx } from '../render/screen';

/** (x, y)에 끝이 닿고 a 쪽을 가리키는 화살표 */
function arrow(x: number, y: number, a: number) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (const [px, py] of [[-8, -7], [-8, -3], [-15, -3], [-15, 3], [-8, 3], [-8, 7]]) ctx.lineTo(px, py);
  ctx.closePath();
  ctx.fillStyle = '#ffd34d';
  ctx.strokeStyle = '#2a1608';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

/** me = 주인공이 그려진 자리 (render.ts drawnPos) */
export function drawGuideArrow(me: { x: number; y: number }, now = performance.now()) {
  const way = guideWay();
  if (!way) return;
  const S = cam.cell, sx = (x: number) => (x - cam.camX) * S - cam.ox + S / 2, sy = (y: number) => (y - cam.camY) * S - cam.oy + S / 2;
  const bob = Math.sin(now / 180) * 2, X = sx(way.mark.x), Y = sy(way.mark.y);
  if (X >= S && X <= BASE_W - S && Y >= S * 2 && Y <= BASE_H - S) return arrow(X, Y - S * 0.7 + bob, Math.PI / 2);
  const a = Math.atan2(way.dir[1], way.dir[0]), r = S * 1.6 + 14 + bob;
  arrow(sx(me.x) + Math.cos(a) * r, sy(me.y) + Math.sin(a) * r, a);
}
