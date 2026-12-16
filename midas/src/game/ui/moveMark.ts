// 클릭 이동 표시: 갈 수 있는 칸은 녹색, 갈 수 없는 칸은 붉은색.
//  - 누른 칸(mark)만 칠한다. 마우스를 올리기만 해서는 칠하지 않는다 (그리기: render/render.ts '클릭 이동 표시')
//  - 걸어가는 동안은 목적지에 녹색 불이 켜져 있고, 갈 수 없는 곳을 누르면 붉은색으로 잠깐 깜빡인다
import type { Pos } from '../core/types';
import { hourOf } from '../core/time';
import { H, I, W, indoor, pass, tile, warpIn, warpOut } from '../map/map';
import { D8 } from '../map/path';
import { DOOR, FLOOR, LAKE } from '../map/tiles';
import { lockedShopDoor } from '../rules/shops';
import { shopShut } from '../village/shopClosure';
import { P } from '../player/player';

/** 누른 칸: at = 누른 시각(ms), walking = 그 칸으로 걷는 중 */
export const moveMark = { x: -1, y: -1, ok: true, at: -1e9, walking: false };

// 플레이어 자리에서 한 번 퍼져 나가(flood fill) 닿는 칸을 모두 적어 둔다.
// 누를 때마다 길찾기를 따로 돌리면 갈 수 없는 칸에서 지도 전체를 뒤져 게임이 끊긴다.
// 같은 연결 지역 안에서 걷는 동안은 닿는 칸이 그대로라 다시 셀 필요가 없다.
// 다시 세는 때: 지금 선 칸이 적어 둔 지역 밖일 때, 실내·실외가 바뀔 때(가게 문은 밖에서만 잠긴다),
// 시각(시)이 바뀔 때, 10초가 지났을 때(밭·문 같은 지도 변화). 한 번 세는 데 8ms쯤 든다
const reach = new Uint8Array(W * H);
const walk = new Uint8Array(W * H); // 이번 계산에서 지나갈 수 있는 칸 (한 번만 적고 배열로 본다: 함수를 칸마다 8번 부르면 느리다)
let reachKey = '';
let reachAt = -1e9;
function refresh() {
  const now = performance.now();
  const key = `${indoor(P.x, P.y)},${hourOf()}`;
  if (key === reachKey && reach[I(P.x, P.y)] && now - reachAt < 10000) return;
  reachKey = key;
  reachAt = now;
  reach.fill(0);
  const h = hourOf();
  // autoWalkTick(ui/input.ts)과 같은 걷기 규칙: 지나갈 수 있고, 밖에서 잠긴 가게 문이 아닌 칸
  const swimNow = tile[I(P.x, P.y)] === LAKE;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = I(x, y);
    walk[i] = (pass(x, y) || (swimNow && tile[i] === LAKE)) && (tile[i] !== DOOR || !lockedShopDoor(x, y, P.x, P.y, h, shopShut)) ? 1 : 0;
  }
  // map/path.ts canStep과 같은 규칙을 배열로: 대각선은 양옆 두 칸이 다 열려 있어야 하고, 문 아닌 곳으로 실내·실외를 건너뛰지 못한다
  const q = [I(P.x, P.y)];
  reach[q[0]] = 1;
  for (let k = 0; k < q.length; k++) {
    const c = q[k], x = c % W, y = (c / W) | 0, ft = tile[c];
    for (const [dx, dy] of D8) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = c + dy * W + dx;
      if (reach[n] || !walk[n]) continue;
      if (dx && dy && (!walk[c + dx] || !walk[c + dy * W])) continue;
      const tt = tile[n];
      if ((ft === FLOOR) !== (tt === FLOOR) && ft !== DOOR && tt !== DOOR) continue;
      reach[n] = 1;
      q.push(n);
    }
    const warpTo = warpIn.get(c) ?? warpOut.get(c);
    if (warpTo) {
      const wi = I(warpTo[0], warpTo[1]);
      if (!reach[wi] && walk[wi]) {
        reach[wi] = 1;
        q.push(wi);
      }
    }
  }
}

/**
 * (x, y)를 누르면 걸어갈 수 있는가.
 * 사람·우물·표지판처럼 밟을 수 없는 칸은 바로 옆 칸까지 가면 되므로(tapMap이 그렇게 걷는다) 둘레 8칸 가운데 하나라도 닿으면 갈 수 있다.
 */
export function canWalkTo(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  refresh();
  if (reach[I(x, y)]) return true;
  if (pass(x, y)) return false;
  return D8.some(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < W && y + dy < H && reach[I(x + dx, y + dy)] === 1);
}

/** 누른 칸에 표시를 켠다 */
export function markMove([x, y]: Pos) {
  moveMark.x = x;
  moveMark.y = y;
  moveMark.ok = canWalkTo(x, y);
  moveMark.at = performance.now();
  moveMark.walking = moveMark.ok;
}
