import { spriteRegion } from '../ui/assets';
import { stage } from './stage';
import { ctx } from './screen';
import { SHEET } from './world';
import { FARM_WORK_MS } from '../player/farmWork';

type Work = 'hoe' | 'sickle' | 'wateringCan' | 'seed' | 'refill' | 'chop' | 'mine' | 'pick';
type Point = { x: number; y: number };
const rows: Record<Exclude<Work, 'chop' | 'mine' | 'pick'>, number> = { hoe: 1, wateringCan: 2, sickle: 3, seed: 4, refill: 8 };
const duration = FARM_WORK_MS; // 밭일 한 번(0.5초) 동안 도구를 휘두른다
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
  if (work === 'seed' || work === 'pick') return; // 씨 뿌리기·약초 뜯기는 맨손
  const reach = Math.sin(phase * Math.PI);
  const watering = work === 'wateringCan' || work === 'refill';
  const region = spriteRegion(watering ? 'itemCan' : work === 'hoe' ? 'itemHoe' : work === 'chop' ? 'itemAxe' : work === 'mine' ? 'itemPickaxe' : 'itemSickle');
  if (!region) return;
  const [sx, sy, sw, sh] = region.rect;
  const x = Math.round(X + S * (0.5 + dx * (0.26 + reach * 0.32)));
  const y = Math.round(Y + S * (0.45 + dy * reach * 0.38));
  const angle = watering ? reach * 0.65 : -0.95 + reach * 1.65;
  stage.image(region.image, x, y, S * 0.75, S * 0.70, sx, sy, sw, sh)
    .setOrigin(dx < 0 ? 0.76 : 0.24, 0.40 / 0.70).setFlipX(dx < 0).setRotation(dx < 0 ? -angle : angle);
}

/** Farm 팩의 네 프레임 말풍선을 일한 칸 위에 표시한다. */
export function drawFarmAction(pose: NonNullable<ReturnType<typeof farmPose>>, X: number, Y: number, S: number) {
  const im = SHEET.farmActions;
  if (!im || pose.work === 'chop' || pose.work === 'mine' || pose.work === 'pick') return; // 도끼질·곡괭이질·약초 뜯기는 Farm 말풍선이 없다. 대상이 흔들린다 (render.ts)
  const frame = Math.min(3, Math.floor(pose.phase * 4));
  ctx.drawImage(im, frame * 16, rows[pose.work] * 16, 16, 16,
    Math.round(X + S * pose.dx), Math.round(Y + S * (pose.dy - 0.75)), S, S);
}
