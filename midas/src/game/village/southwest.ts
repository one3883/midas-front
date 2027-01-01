// 남서 지역에서 눌러 쓰는 것: 보스 자리를 막는 돌문 셋과 그 앞 경고판, 산을 꿰는 동굴 (자리는 map/southwestPlan.ts, 다리와 동굴 걸음은 player/deck.ts).
//
//   - 돌문 칸은 늘 막혀 있다. 곁에서 고르면 문 너머로 넘어가고 문은 다시 닫혀 있다. 그래서 주민과 떠도는 적은 드나들지 못한다.
//   - 그 자리를 지키는 적(Foe.gate = 문 id, 자료 map/southwestPosts.ts)이 깨어 있으면 안에서 열리지 않는다. 싸우다 달아나면 적이 숨을 고르는 동안(잠든 동안) 빠져나올 수 있다.
import { G } from '../core/state';
import type { Pos } from '../core/types';
import { caveRoomAt, pitAt } from '../map/caves';
import { eternalAt } from '../map/eternal';
import { I, epass, pass, southwestOpen } from '../map/map';
import { cheb } from '../map/path';
import { isDowned } from '../units/body';
import { CAVES, STONE_GATES, inSouthwest, type StoneGate } from '../map/southwestPlan';
import { bringParty, caveDir, caveWay, playerPath } from '../player/deck';
import { P } from '../player/player';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { carryRider, riding } from './horses';

/** 문 앞에 서는 줄: 바깥쪽과 안쪽 */
const outRow = (g: StoneGate) => g.gate[1] - g.into, inRow = (g: StoneGate) => g.gate[1] + g.into;
const gateColumn = (g: StoneGate, x: number) => Math.max(g.gate[0] + 1, Math.min(g.gate[0] + 2, x));
const byGate = (g: StoneGate) => !P.onDeck && (P.y === outRow(g) || P.y === inRow(g)) && P.x >= g.gate[0] && P.x < g.gate[0] + 4;
const bySign = (g: StoneGate) => !P.onDeck && P.x >= g.sign[0] - 1 && P.x <= g.sign[0] + 3 && Math.abs(P.y - g.sign[1]) <= 1;
/** 문 안에서 주인공을 막아선 적이 있나 */
export const gateHeld = (g: StoneGate) => G.foes.some((f) => f.gate === g.id && !f.follow && !f.sleep);

/** 귀환 거리 계산에 쓰는 돌문의 안쪽 → 바깥쪽 연결. 실제 문이나 적의 상태는 건드리지 않는다. */
export function stoneGateReturns(): ReadonlyMap<number, Pos> {
  const ways = new Map<number, Pos>();
  for (const g of STONE_GATES) for (let x = g.gate[0]; x < g.gate[0] + 4; x++) {
    if (pass(x, inRow(g))) ways.set(I(x, inRow(g)), [gateColumn(g, x), outRow(g)]);
  }
  return ways;
}

function passGate(g: StoneGate) {
  if (P.y === inRow(g) && gateHeld(g)) return log('돌문이 꿈쩍하지 않는다. 등 뒤의 것이 아직 이쪽을 보고 있다.');
  const ride = riding();
  P.y = P.y === inRow(g) ? outRow(g) : inRow(g);
  P.x = gateColumn(g, P.x);
  carryRider(ride);
  bringParty();
  playSfx('stone_break');
}
function askGate(g: StoneGate) {
  const inside = P.y === inRow(g);
  choose(inside ? '들어온 돌문이다. 지금은 밀면 열린다.' : '어깨로 밀면 한 사람 지나갈 만큼 열린다. 들어서면 저절로 닫히고, 안의 것이 살아 있는 동안에는 다시 열리지 않는다.', [
    { label: inside ? '나간다' : '들어간다', fn: () => passGate(g) },
    { label: '돌아선다', fn: () => {} },
  ], '돌문');
}

/** 곁의 돌문·경고판·동굴을 가리키는 짧은 안내. 없으면 빈 글 */
export function southwestHint(): string {
  if (STONE_GATES.some(byGate)) return '말 걸기: 돌문';
  if (STONE_GATES.some(bySign)) return '말 걸기: 경고판';
  if (P.onDeck) return '';
  if (!caveWay.has(I(P.x, P.y))) return pitBeside(P.x, P.y) ? '구덩이: 들어서면 아래로 떨어진다' : '';
  return !caveRoomAt(P.x, P.y) ? '위로 걸으면 동굴' : caveDir(P.x, P.y) < 0 ? '위로 걸으면 밖' : '아래로 걸으면 밖';
}
/** [말 걸기]: 곁의 돌문을 열지 묻거나 경고판을 읽는다. 한 일이 있으면 true */
export function touchSouthwest(): boolean {
  const g = STONE_GATES.find(byGate), s = STONE_GATES.find(bySign);
  if (g) askGate(g);
  else if (s) say('경고판', s.warn);
  else return false;
  return true;
}
const SIDES: readonly Pos[] = [[0, 1], [0, -1], [1, 0], [-1, 0]];
/** (x, y) 바로 옆 구덩이로 가는 방향 (id가 있으면 그 구덩이만) */
const pitBeside = (x: number, y: number, id?: string) => SIDES.find(([dx, dy]) => { const p = pitAt(x + dx, y + dy); return p && (!id || p.id === id); });
/** 누른 칸이 구덩이면 가장자리로 가서 빠진다 */
function pitTap(x: number, y: number) {
  const r = caveRoomAt(x, y), pit = pitAt(x, y);
  if (!r || !pit) return undefined;
  const rims: Pos[] = [];
  for (let b = r.y; b < r.y + r.h; b++) for (let a = r.x; a < r.x + r.w; a++) if (pass(a, b) && pitBeside(a, b, pit.id)) rims.push([a, b]);
  rims.sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y));
  const to = rims.find(([a, b]) => playerPath(P.x, P.y, a, b));
  return to && { to, near: () => P.x === to[0] && P.y === to[1], go: () => pitBeside(P.x, P.y, pit.id) };
}
/** 누른 칸이 바깥 동굴 입구나 굴 방에서 밖으로 트인 자리면 그리로 드나든다 */
function mouthTap(x: number, y: number) {
  const cave = CAVES.find(([a, b]) => x >= a && x < a + 2 && y >= b && y < b + 2);
  let to: Pos | undefined;
  if (cave) to = [x, cave[1] + 2];
  else if (caveRoomAt(x, y) && !pass(x, y)) {
    to = ([[x, y - 1], [x, y - 2], [x, y + 1], [x, y + 2]] as Pos[]).find(([a, b]) => caveWay.has(I(a, b)) && Math.sign(y - b) === caveDir(a, b));
  }
  if (!to || (!(P.x === to[0] && P.y === to[1]) && !playerPath(P.x, P.y, ...to))) return undefined;
  const [a, b] = to;
  return { to, near: () => P.x === a && P.y === b && !P.onDeck, go: (): Pos => [0, caveDir(a, b)] };
}

/** 매 턴 (world.ts): 함께 다니다 헤어져 굴이나 이터널 던전이나 걸어서 못 내려오는 산에 남은 사람은, 주인공이 멀어지면 남문 앞으로 내려온 것으로 친다 */
const SOUTH_GATE: Pos = [137, 190];
export function southwestTurn() {
  for (const n of G.npcs) {
    const cut = caveRoomAt(n.x, n.y) ?? eternalAt(n.x, n.y) ?? (inSouthwest(n.x, n.y) && epass(n.x, n.y) && !southwestOpen.has(I(n.x, n.y)));
    if (!cut || n.follow || n.carriedBy !== undefined || isDowned(n.body) || cheb(n, P) <= 20) continue;
    const free = SIDES.concat([[0, 0]]).map(([dx, dy]): Pos => [SOUTH_GATE[0] + dx, SOUTH_GATE[1] + dy]).find(([x, y]) => pass(x, y) && !G.npcs.some((o) => o.x === x && o.y === y));
    [n.x, n.y] = free ?? SOUTH_GATE;
    n.path = [];
  }
}

/** 지도에서 누른 칸이 돌문·경고판·동굴 입구·구덩이면, 걸어가 설 곳과 닿았는지 보는 함수. go = 닿은 뒤 한 걸음 더 디딜 방향 */
export function southwestThingAt(x: number, y: number): { to: Pos; near: () => boolean; go?: () => Pos | undefined } | undefined {
  for (const g of STONE_GATES) {
    if (x >= g.gate[0] && x < g.gate[0] + 4 && y >= g.gate[1] - 2 && y <= g.gate[1]) {
      const near = () => byGate(g), out: Pos = [g.gate[0] + 1, outRow(g)];
      return { to: near() || playerPath(P.x, P.y, ...out) ? out : [g.gate[0] + 1, inRow(g)], near };
    }
    if (x >= g.sign[0] && x < g.sign[0] + 3 && y >= g.sign[1] - 2 && y <= g.sign[1]) {
      const [a, b] = g.sign, spots: Pos[] = [[a + 1, b + 1], [a - 1, b], [a + 3, b], [a - 1, b - 1], [a + 3, b - 1]]; // 앞이 막힌 판은 옆에 선다
      return { to: spots.find(([sx, sy]) => pass(sx, sy) && playerPath(P.x, P.y, sx, sy)) ?? spots[0], near: () => bySign(g) };
    }
  }
  return pitTap(x, y) ?? mouthTap(x, y);
}
