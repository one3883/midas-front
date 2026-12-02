// 전투 중 플레이어 조작.
//   방향키·버튼: 한 칸 이동 (남은 걸음 안에서). 적이 있는 칸으로 가면 기본 공격
//   스페이스: 차례 넘기기
//   지도 클릭: 파란 칸이면 그 칸까지 걸어가고, 적이면 사거리 안일 때 공격
//   아래 전투 칸 버튼: 공격 고르기 → 빨간 테두리 대상 클릭 (대상이 하나면 바로)
// 행동(공격·막기·숨 고르기)을 하면 차례가 끝난다.

import { I } from '../map/map';
import { P } from '../player/player';
import { render } from '../render/render';
import { walkPath } from './ai';
import { type Attack, attacksOf, defaultMelee, playerSelfActions } from './attacks';
import { CB, blog, breath, doAttack, endTurn, fighterAt, harden, isPlayerTurn, opponents, tryFlee, type Fighter } from './combat';
import { inRange, pathTo, reachable, unitAt, walkable } from './grid';

/** 이 공격으로 지금 자리에서 노릴 수 있는 상대 */
export function targetsFor(a: Attack): Fighter[] {
  if (!CB) return [];
  return opponents(CB.pc).filter((o) => inRange(P, o.ref, a.range));
}

/** 플레이어가 공격을 쓴다 (범위 공격은 대상과 상관없이 범위 안 모두) */
function playerStrike(a: Attack, t: Fighter) {
  if (!CB) return;
  doAttack(CB.pc, a, t);
  endTurn();
}

/** 방향키 한 번 */
export function combatStep(dx: number, dy: number) {
  if (!isPlayerTurn() || !CB) return;
  if (dx === 0 && dy === 0) {
    blog('차례를 넘긴다.');
    endTurn();
    return;
  }
  const nx = P.x + dx;
  const ny = P.y + dy;
  const t = fighterAt(nx, ny);
  if (t && t.side === 'e') {
    const a = defaultMelee(CB.pc);
    if (a) playerStrike(a, t);
    return;
  }
  if (CB.movesLeft <= 0) {
    blog('더 걸을 수 없다. 행동하거나 차례를 넘겨라 (스페이스).');
    return;
  }
  if (!walkable(P, nx, ny) || unitAt(nx, ny, P)) return;
  P.x = nx;
  P.y = ny;
  CB.movesLeft--;
  render();
}

/** 지도 클릭. 전투가 처리했으면 true */
export function combatClick(x: number, y: number): boolean {
  if (!CB) return false;
  if (!isPlayerTurn()) return true;
  const t = fighterAt(x, y);
  // 고른 공격의 대상
  if (CB.pending) {
    const a = CB.pending;
    if (t && targetsFor(a).includes(t)) playerStrike(a, t);
    else {
      CB.pending = null;
      render();
    }
    return true;
  }
  // 적을 누르면: 사거리 안인 공격 중 첫 번째로
  if (t && t.side === 'e') {
    const a = attacksOf(CB.pc).find((k) => !k.sleep && targetsFor(k).includes(t));
    if (a) playerStrike(a, t);
    else blog('닿지 않는다. 더 다가가야 한다.');
    return true;
  }
  // 파란 칸: 걸어간다
  const reach = reachable(P, CB.movesLeft);
  const ti = I(x, y);
  if (reach.has(ti) && reach.get(ti)!.cost > 0) walkPath(CB.pc, pathTo(reach, ti), () => render());
  return true;
}

/** 전투 칸 버튼 */
export function chooseAction(key: string) {
  if (!isPlayerTurn() || !CB) return;
  // 공격 아닌 행동
  const self = playerSelfActions().find((s) => s.id === key);
  if (self) {
    if (self.id === 'harden') harden();
    else if (self.id === 'breath') breath();
    else if (self.id === 'flee') tryFlee();
    else {
      blog('차례를 넘긴다.');
      endTurn();
    }
    return;
  }
  const a = attacksOf(CB.pc)[+key];
  if (!a) return;
  const ts = targetsFor(a);
  if (!ts.length) return;
  if (a.area || ts.length === 1) {
    playerStrike(a, ts[0]);
    return;
  }
  CB.pending = CB.pending?.n === a.n ? null : a; // 다시 누르면 취소
  render();
}

/** 이슬 단축키 (Z) */
export function chooseDew() {
  if (!CB) return;
  const i = attacksOf(CB.pc).findIndex((a) => a.uses === 'dew');
  if (i >= 0) chooseAction(String(i));
}

/** 고른 공격 취소 (Esc) */
export function cancelPending() {
  if (CB && CB.pending) {
    CB.pending = null;
    render();
  }
}

