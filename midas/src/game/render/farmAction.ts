import { sprite } from '../ui/assets';
import { ctx } from './screen';
import { SHEET } from './world';

type Work = 'hoe' | 'sickle' | 'wateringCan' | 'seed' | 'refill';
type Point = { x: number; y: number };
const rows: Record<Work, number> = { hoe: 1, wateringCan: 2, sickle: 3, seed: 4, refill: 8 };
const duration = 480;
let last: { actor: Point; origin: Point; target: Point; work: Work; at: number } | undefined;

export function farmAction(actor: Point, work: Work, target: Point) {
  last = { actor, origin: { x: actor.x, y: actor.y }, target, work, at: performance.now() };
}

export function farmPose(actor: Point, now: number) {
  if (!last || last.actor !== actor) return;
  const phase = (now - last.at) / duration;
  if (phase >= 1 || actor.x !== last.origin.x || actor.y !== last.origin.y) {
    last = undefined;
    return;
  }
  return { work: last.work, phase, dx: last.target.x - actor.x, dy: last.target.y - actor.y };
}

export function drawFarmTool(work: Work, phase: number, dx: number, dy: number, X: number, Y: number, S: number) {
  if (work === 'seed') return;
  const reach = Math.sin(phase * Math.PI);
  const watering = work === 'wateringCan' || work === 'refill';
  ctx.save();
  ctx.translate(Math.round(X + S * (0.5 + dx * (0.26 + reach * 0.32))), Math.round(Y + S * (0.45 + dy * reach * 0.38)));
  ctx.scale(dx < 0 ? -1 : 1, 1);
  ctx.rotate(watering ? reach * 0.65 : -0.95 + reach * 1.65);
  sprite(watering ? 'itemCan' : work === 'hoe' ? 'itemHoe' : 'itemSickle', -S * 0.18, -S * 0.40, S * 0.75, S * 0.70);
  ctx.restore();
}

/** Farm 팩의 네 프레임 말풍선을 일한 칸 위에 표시한다. */
export function drawFarmAction(pose: NonNullable<ReturnType<typeof farmPose>>, X: number, Y: number, S: number) {
  const im = SHEET.farmActions;
  if (!im) return;
  const frame = Math.min(3, Math.floor(pose.phase * 4));
  ctx.drawImage(im, frame * 16, rows[pose.work] * 16, 16, 16,
    Math.round(X + S * pose.dx), Math.round(Y + S * (pose.dy - 0.75)), S, S);
}
