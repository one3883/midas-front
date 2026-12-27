// 이터널 던전 (남서): 층과 층을 잇는 문, 받침대 셋, 보스 넷이 나타나고 사라지는 때.
// 자리는 map/eternal.ts, 보스 자료는 map/eternalPosts.ts, 싸움은 남서 구역의 적과 같은 길(units/postFoes.ts, combat/duel.ts).
//
//   - 처음에는 석탑 터의 문으로만 들어간다. 위층과 가운데층, 가운데층과 깊은 층 사이는 늘 열려 있어 보스를 잡지 않아도 내려간다.
//   - 그 층 보스(깊은 층은 중간보스)를 이번 계절에 잡았으면 받침대가 눌린다. 셋을 다 누르면 잠든 최종보스가 깨어난다.
//   - 최종보스를 처음 쓰러뜨리면 뒤의 문이 열려 가운데층의 외딴 신전 방으로 이어진다. 거기서 신전 문과 위층 문을 안에서 연다. 한 번 연 문은 계속 열려 있다.
//   - 계절이 바뀌면 보스도 받침대도 처음으로 돌아간다. 이긴 계절·누른 계절의 번호를 적어 두고 지금 계절과 견준다.
//   - 보스는 주인공이 던전 안에 있을 때만 세계에 있다. 나가면 거두므로 주민의 하루에 섞이지 않는다.
import { G } from '../core/state';
import { SEASON_DAYS, dayOf } from '../core/time';
import type { Pos } from '../core/types';
import { ETERNAL_ENDS, ETERNAL_RECTS, TOWER_FRONT, SHRINE_FRONT, eternalAt } from '../map/eternal';
import type { EternalBoss, EternalWay } from '../map/eternalPlan';
import { ETERNAL_POSTS } from '../map/eternalPosts';
import { I, pass } from '../map/map';
import { caveWay, linkWay, playerPath } from '../player/deck';
import { P, pMonster } from '../player/player';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { makePostFoe } from './southwestPosts';

/** 저장에 남는 것. won·pressed = 보스를 이긴 계절과 그 층 받침대를 누른 계절, open = 한 번 열려 계속 열린 문, at = 지금 적을 세워 둔 계절 (던전 밖이면 없다) */
export interface EternalState { won: Partial<Record<EternalBoss, number>>; pressed: Partial<Record<EternalBoss, number>>; open: EternalWay[]; at?: number }
const LOCKED: readonly EternalWay[] = ['shrine', 'one', 'four'];
/** 412년 봄부터 센 계절 번호 */
export const seasonNo = (day = dayOf()) => Math.floor(day / SEASON_DAYS);
const state = (): EternalState => (G.eternal ??= { won: {}, pressed: {}, open: [] });

export const eternalOpen = (way: EternalWay) => !LOCKED.includes(way) || !!G.eternal?.open.includes(way);
export const bossBeaten = (boss: EternalBoss) => G.eternal?.won[boss] === seasonNo();
export const padPressed = (boss: EternalBoss) => G.eternal?.pressed[boss] === seasonNo();
/** 받침대 셋이 모두 눌려 최종보스가 깨어 있나 */
export const finalAwake = () => ETERNAL_RECTS.every((r) => padPressed(r.key));

/** 열린 문만 걸어서 넘어가게 잇는다. 새 게임·불러오기·문이 열린 때 부른다 */
export function linkEternal() {
  for (const [way, [a, b]] of ETERNAL_ENDS) for (const k of [0, 1]) {
    const p: Pos = [a[0] + k, a[1]], q: Pos = [b[0] + k, b[1]], on = eternalOpen(way);
    linkWay(p, q, on);
    linkWay(q, p, on);
  }
}
function openWay(way: EternalWay, line: string) {
  if (eternalOpen(way)) return;
  state().open.push(way);
  linkEternal();
  playSfx('stone_break');
  log(line);
}

/** 매 턴 (world.ts)과 문을 넘은 걸음 (player/actions.ts): 들어오면 보스를 세우고 나가면 거둔다 */
export function eternalTurn() {
  const inside = !!eternalAt(P.x, P.y) && !P.gone && !P.spectator && !pMonster(), now = seasonNo();
  if (!inside && G.eternal?.at === undefined) return;
  const s = state();
  if (!inside || s.at !== now) {
    if (G.sel && 'post' in G.sel && ETERNAL_POSTS.some((p) => G.sel && 'post' in G.sel && p.id === G.sel.post)) G.sel = null;
    G.foes = G.foes.filter((f) => !ETERNAL_POSTS.some((p) => p.id === f.post));
    s.at = undefined;
  }
  if (!inside) return;
  if (s.at === undefined) {
    s.at = now;
    for (const p of ETERNAL_POSTS) if (!bossBeaten(p.boss)) p.foes.forEach((_, slot) => G.foes.push(makePostFoe(p, slot)));
  }
  const awake = finalAwake();
  for (const f of G.foes) if (f.post === 'eternalFinal' && f.gate) f.aggr = awake;
  if (s.won.final !== undefined) openWay('four', '기사가 등지고 있던 벽에서 돌 끌리는 소리가 난다. 문 하나가 열려 있다.');
}

/** 주인공이 서 있는 닫힌 문 앞. inner = 가운데층 신전 방 쪽이라 안에서 열 수 있다 */
function doorHere(): { way: EternalWay; inner: boolean } | undefined {
  if (P.onDeck) return undefined;
  for (const way of LOCKED) {
    if (eternalOpen(way)) continue;
    const ends = ETERNAL_ENDS.get(way)!, k = ends.findIndex(([x, y]) => P.y === y && (P.x === x || P.x === x + 1));
    if (k >= 0) return { way, inner: k === 1 && way !== 'four' };
  }
  return undefined;
}
/** 받침대가 막는 칸 */
const padCells = (r: (typeof ETERNAL_RECTS)[number]): Pos[] => [...new Set([Math.floor(r.pad.x), Math.ceil(r.pad.x)])].map((x) => [r.x + x, r.y + r.pad.y + 1]);
const byPad = (r: (typeof ETERNAL_RECTS)[number]) => padCells(r).some(([x, y]) => Math.max(Math.abs(P.x - x), Math.abs(P.y - y)) <= 1);
const padHere = () => { const r = eternalAt(P.x, P.y); return r && byPad(r) ? r : undefined; };

function pressPad(r: (typeof ETERNAL_RECTS)[number]) {
  if (padPressed(r.key)) return log('받침대는 이미 내려가 있다.');
  if (!bossBeaten(r.key)) return log('온몸으로 눌러도 받침대가 내려가지 않는다. 이 층을 지키는 것이 아직 서 있다.');
  state().pressed[r.key] = seasonNo();
  playSfx('stone_break');
  const n = ETERNAL_RECTS.filter((f) => padPressed(f.key)).length;
  if (n < ETERNAL_RECTS.length) return log(`받침대가 바닥 쪽으로 가라앉는다. 발밑 깊은 데서 돌이 한 번 구르고 멈춘다. (받침대 ${n}/${ETERNAL_RECTS.length})`);
  log('마지막 받침대가 내려간다. 돌 구르는 소리가 이번에는 멈추지 않는다. 깊은 층 맨 안쪽에서 무거운 것이 일어선다.');
  eternalTurn();
}

/** 곁의 문·받침대를 가리키는 짧은 안내. 없으면 빈 글 */
export function eternalHint(): string {
  const door = doorHere();
  if (door) return door.inner ? '말 걸기: 빗장을 연다' : '말 걸기: 닫힌 문';
  if (P.onDeck) return '';
  for (const [way, ends] of ETERNAL_ENDS) {
    const k = ends.findIndex(([x, y]) => P.y === y && (P.x === x || P.x === x + 1));
    if (k < 0) continue;
    const [x, y] = ends[1 - k], r = eternalAt(x, y);
    return `위로 걸으면 ${!r ? '밖' : way === 'tower' ? '석탑 안' : way === 'shrine' ? '신전 안' : r.name.replace('이터널 던전 ', '')}`;
  }
  const r = padHere();
  return r ? '말 걸기: 받침대' : '';
}
/** [말 걸기]: 곁의 닫힌 문이나 받침대. 한 일이 있으면 true */
export function touchEternal(): boolean {
  const door = doorHere(), r = padHere();
  if (door?.inner) openWay(door.way, door.way === 'shrine' ? '빗장을 들어내자 하얀 신전의 문이 열린다. 이제 이 길로 곧장 드나들 수 있다.' : '빗장을 들어내자 문이 열린다. 위층의 긴 방이 보인다.');
  else if (door) log(door.way === 'four' ? '문이 벽에 물려 있다. 이쪽에는 손잡이도 빗장도 없다.' : '안에서 빗장을 걸었다. 밀어도 꿈쩍하지 않는다.');
  else if (r) pressPad(r);
  else return false;
  return true;
}
/** 지도에서 누른 칸이 문이나 받침대면, 걸어가 설 곳과 닿았는지 보는 함수. go = 닿은 뒤 한 걸음 더 디딜 방향 */
export function eternalThingAt(x: number, y: number): { to: Pos; near: () => boolean; go?: () => Pos | undefined } | undefined {
  const here = eternalAt(x, y);
  if (!here && Math.abs(y - TOWER_FRONT[1]) > 3 && Math.abs(y - SHRINE_FRONT[1]) > 3) return undefined;
  for (const ends of ETERNAL_ENDS.values()) for (const [ex, ey] of ends) {
    if (x < ex || x > ex + 1 || y < ey - 2 || y >= ey) continue;
    const near = () => P.y === ey && P.x === x && !P.onDeck;
    return near() || playerPath(P.x, P.y, x, ey) ? { to: [x, ey], near, go: () => (caveWay.has(I(x, ey)) ? [0, -1] : undefined) } : undefined;
  }
  if (!here || !padCells(here).some(([a, b]) => x === a && (y === b || y === b - 1))) return undefined;
  const spots = padCells(here).flatMap(([a, b]): Pos[] => [[a, b + 1], [a - 1, b], [a + 1, b]]).filter(([a, b]) => pass(a, b));
  const to = spots.find(([a, b]) => playerPath(P.x, P.y, a, b)) ?? spots[0];
  return to && { to, near: () => byPad(here) };
}
