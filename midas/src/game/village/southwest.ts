// 남서 지역에서 눌러 쓰는 것: 보스 자리를 막는 돌문 셋과 그 앞 경고판, 산을 꿰는 동굴 (자리는 map/southwestPlan.ts, 다리와 동굴 걸음은 player/deck.ts).
//
//   - 돌문 칸은 늘 막혀 있다. 곁에서 고르면 문 너머로 넘어가고 문은 다시 닫혀 있다. 그래서 주민과 떠도는 적은 드나들지 못한다.
//   - 그 자리를 지키는 적(Foe.gate = 문 id)이 살아 있으면 안에서 열리지 않는다. 어떤 적을 둘지는 아직 정하지 않았다.
import { G } from '../core/state';
import type { Pos } from '../core/types';
import { I, pass } from '../map/map';
import { STONE_GATES, type StoneGate } from '../map/southwestPlan';
import { bringParty, caveWay, playerPath } from '../player/deck';
import { P } from '../player/player';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { carryRider, riding } from './horses';

/** 문 앞에 서는 줄: 바깥쪽과 안쪽 */
const outRow = (g: StoneGate) => g.gate[1] - g.into, inRow = (g: StoneGate) => g.gate[1] + g.into;
const byGate = (g: StoneGate) => !P.onDeck && (P.y === outRow(g) || P.y === inRow(g)) && P.x >= g.gate[0] && P.x < g.gate[0] + 4;
const bySign = (g: StoneGate) => !P.onDeck && P.x >= g.sign[0] - 1 && P.x <= g.sign[0] + 3 && Math.abs(P.y - g.sign[1]) <= 1;
/** 문 안에서 주인공을 막아선 적이 있나 */
export const gateHeld = (g: StoneGate) => G.foes.some((f) => f.gate === g.id && !f.follow);

function passGate(g: StoneGate) {
  if (P.y === inRow(g) && gateHeld(g)) return log('[임시] 싸움이 끝나지 않아 돌문이 열리지 않는다.');
  const ride = riding();
  P.y = P.y === inRow(g) ? outRow(g) : inRow(g);
  P.x = Math.max(g.gate[0] + 1, Math.min(g.gate[0] + 2, P.x));
  carryRider(ride);
  bringParty();
  playSfx('stone_break');
}
function askGate(g: StoneGate) {
  const inside = P.y === inRow(g);
  choose(inside ? '[임시] 안쪽에서 본 돌문이다.' : '[임시] 잠긴 돌문이다. 들어가면 싸움이 끝날 때까지 닫힌다.', [
    { label: inside ? '나간다' : '들어간다', fn: () => passGate(g) },
    { label: '돌아선다', fn: () => {} },
  ], '돌문');
}

/** 곁의 돌문·경고판·동굴을 가리키는 짧은 안내. 없으면 빈 글 */
export function southwestHint(): string {
  if (STONE_GATES.some(byGate)) return '말 걸기: 돌문';
  if (STONE_GATES.some(bySign)) return '말 걸기: 경고판';
  return caveWay.has(I(P.x, P.y)) && !P.onDeck ? '위로 걸으면 동굴' : '';
}
/** [말 걸기]: 곁의 돌문을 열지 묻거나 경고판을 읽는다. 한 일이 있으면 true */
export function touchSouthwest(): boolean {
  const g = STONE_GATES.find(byGate), s = STONE_GATES.find(bySign);
  if (g) askGate(g);
  else if (s) say('경고판', s.warn);
  else return false;
  return true;
}
/** 지도에서 누른 칸이 돌문이나 경고판이면, 걸어가 설 곳과 닿았는지 보는 함수 */
export function southwestThingAt(x: number, y: number): { to: Pos; near: () => boolean } | undefined {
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
  return undefined;
}
