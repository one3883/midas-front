// 전투 중 플레이어 조작.
//   방향키·조이스틱: 한 칸 이동 (남은 걸음 안에서). 공격을 고른 동안에는 겨냥을 옮긴다
//   스페이스: 차례 넘기기 · 엔터: 겨냥한 곳에 공격 (확인)
//   지도 누르기: 파란 칸이면 그 칸까지 걸어가고, 적이면 그 적을 겨냥한다
//   아래 전투 칸 버튼: 공격 고르기 → 범위가 보인다 → 칸을 눌러 대상·방향을 바꾸고 → [확인]
// 행동(공격·막기·숨 고르기)을 하면 차례가 끝난다.
//
// 겨냥(aim)은 공격마다 정하는 방식이 다르다 (aimKind)
//   target: 사거리 안의 적 하나 (보통 공격)
//   dir   : 8방향 가운데 하나 (분사 돌진)
//   spot  : 사거리 안의 칸 하나, 그 둘레가 맞는다 (내려찍기)
//   self  : 내 둘레가 다 맞는다. 고를 것이 없고 범위만 보여 준다 (휩쓸기 등)

import { H, I, W } from '../map/map';
import { stepSound } from '../player/footstep';
import { D8, cheb } from '../map/path';
import { P } from '../player/player';
import { hushed } from '../units/unnoticed';
import type { Unit } from '../units/awareness';
import { spared } from './firstLadder';
import { render } from '../render/render';
import { playSfx } from '../ui/sfx';
import { walkPath } from './ai';
import { type Attack, attacksOf, defaultMelee, glowingNear, playerSelfActions } from './attacks';
import { CB, beginCharge, blog, breath, checkEnd, cutGlowing, doAttack, endTurn, fighterAt, harden, isPlayerTurn, needsCharge, opponents, tryFlee, type Fighter } from './combat';
import { inRange, pathTo, reachable, unitAt, walkable } from './grid';
import { SLAM_R, armStrike, dashLine, dashTargets } from './rightArm';
import { springCombatStep } from '../player/limbs';
import { openCombatTalkMenu, openFeedWildlifeMenu, openScareWildlifeMenu } from './pacify';

export type Cell = { x: number; y: number };
type AimKind = 'target' | 'dir' | 'spot' | 'self';

export function aimKind(a: Attack): AimKind {
  if (a.arm === 'dash') return 'dir';
  if (a.arm === 'slam') return 'spot';
  if (a.area) return 'self';
  return 'target';
}

/** 이 공격으로 지금 자리에서 노릴 수 있는 상대 */
export function targetsFor(a: Attack): Fighter[] {
  if (!CB) return [];
  if (a.arm === 'dash') return dashTargets(); // 분사 돌진은 8방향 곧은 줄 위의 적
  if (a.arm === 'slam') return opponents(CB.pc).filter((o) => cheb(o.ref, P) <= a.range + SLAM_R); // 고른 칸 둘레까지 닿는 적
  if (a.cut) return glowingNear(); // 빛나는 부위 베기는 붙어서 빛나는 적만
  return opponents(CB.pc).filter((o) => inRange(P, o.ref, a.range));
}

/** 버튼을 누를 수 있나. 분사 돌진은 적이 없어도 몸을 옮기는 데 쓴다 */
export const canUse = (a: Attack) => (a.arm === 'dash' ? D8.some(([dx, dy]) => dashLine(dx, dy).length > 0) : targetsFor(a).length > 0);

// ───────── 겨냥 ─────────
let aim: Cell | null = null;
let aimFor: Attack | null = null; // aim이 어느 공격의 것인지 (공격이 바뀌면 새로 정한다)

const dirTo = (c: Cell): [number, number] => [Math.sign(c.x - P.x), Math.sign(c.y - P.y)];
const clamp = (v: number, r: number) => Math.max(-r, Math.min(r, v));

/** c 둘레 r칸 (지도 안). withCenter가 false면 가운데 칸은 뺀다 */
function around(c: Cell, r: number, withCenter: boolean): Cell[] {
  const out: Cell[] = [];
  for (let y = c.y - r; y <= c.y + r; y++)
    for (let x = c.x - r; x <= c.x + r; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      if (!withCenter && x === c.x && y === c.y) continue;
      out.push({ x, y });
    }
  return out;
}

/** 공격을 처음 골랐을 때의 겨냥: 가장 먼저 닿는 적 쪽 */
function defaultAim(a: Attack): Cell {
  const t = targetsFor(a)[0];
  const [fx, fy] = P.facing ?? [0, 1];
  switch (aimKind(a)) {
    case 'self':
      return { x: P.x, y: P.y };
    case 'dir': {
      const [dx, dy] = t ? dirTo(t.ref) : [fx, fy];
      return { x: P.x + dx, y: P.y + dy };
    }
    case 'spot':
      return t ? { x: P.x + clamp(t.ref.x - P.x, a.range), y: P.y + clamp(t.ref.y - P.y, a.range) } : { x: P.x + fx, y: P.y + fy };
    default:
      return t ? { x: t.ref.x, y: t.ref.y } : { x: P.x, y: P.y };
  }
}

/** 지금 고른 공격의 겨냥 (고른 공격이 없으면 null) */
export function currentAim(): Cell | null {
  if (!CB?.pending) return null;
  if (aimFor !== CB.pending || !aim) {
    aim = defaultAim(CB.pending);
    aimFor = CB.pending;
  }
  return aim;
}

/** 겨냥한 곳에 쓰면 맞는 칸들 */
export function strikeCells(a: Attack, at: Cell): Cell[] {
  switch (aimKind(a)) {
    case 'dir': {
      const [dx, dy] = dirTo(at);
      return dx || dy ? dashLine(dx, dy) : [];
    }
    case 'spot':
      return around(at, SLAM_R, true);
    case 'self':
      return around(P, a.area === 'adjacent' ? 1 : 2, false);
    default:
      return [at];
  }
}

/** 이 공격을 쓸 수 있는 범위 (옅게 칠한다) */
export function rangeCells(a: Attack): Cell[] {
  switch (aimKind(a)) {
    case 'dir':
      return D8.flatMap(([dx, dy]) => dashLine(dx, dy));
    case 'spot':
      return around(P, a.range, true);
    case 'self':
      return strikeCells(a, P);
    default:
      return around(P, a.cut ? 1 : a.range, false);
  }
}

/** 이 겨냥으로 쓸 수 있나 */
export function aimValid(a: Attack, at: Cell): boolean {
  switch (aimKind(a)) {
    case 'dir':
      return strikeCells(a, at).length > 0;
    case 'spot':
      return cheb(at, P) <= a.range;
    case 'self':
      return targetsFor(a).length > 0;
    default: {
      const t = fighterAt(at.x, at.y);
      return !!t && targetsFor(a).includes(t);
    }
  }
}

/** (x, y)를 눌러 겨냥을 옮긴다. 옮겼으면 true */
function setAim(a: Attack, x: number, y: number): boolean {
  const k = aimKind(a);
  if (k === 'self') return false;
  if (k === 'dir') {
    if (x === P.x && y === P.y) return false;
    const [dx, dy] = dirTo({ x, y });
    aim = { x: P.x + dx, y: P.y + dy };
  } else if (k === 'spot') {
    if (cheb({ x, y }, P) > a.range) return false;
    aim = { x, y };
  } else {
    const t = fighterAt(x, y);
    if (!t || !targetsFor(a).includes(t)) return false;
    aim = { x, y };
  }
  aimFor = a;
  return true;
}

/** 방향키·조이스틱으로 겨냥을 옮긴다 */
function nudgeAim(a: Attack, dx: number, dy: number) {
  const cur = currentAim();
  if (!cur) return;
  const k = aimKind(a);
  if (k === 'self') return;
  if (k === 'dir') aim = { x: P.x + dx, y: P.y + dy };
  else if (k === 'spot') aim = { x: P.x + clamp(cur.x + dx - P.x, a.range), y: P.y + clamp(cur.y + dy - P.y, a.range) };
  else {
    // 대상: 누른 쪽에 가장 가까운 다른 적으로
    const others = targetsFor(a).filter((t) => t.ref.x !== cur.x || t.ref.y !== cur.y);
    const score = (t: Fighter) => (t.ref.x - cur.x) * dx + (t.ref.y - cur.y) * dy;
    const best = others.filter((t) => score(t) > 0).sort((p, q) => score(q) - score(p))[0];
    if (best) aim = { x: best.ref.x, y: best.ref.y };
  }
  aimFor = a;
  render();
}

/** 공격을 고르고 겨냥을 정한다 (at이 없으면 알아서). 선제공격의 첫 일격도 이걸로 고른다 (combat.ts) */
export function aimAttack(a: Attack, at?: Cell) {
  pick(a, at);
}
function pick(a: Attack, at?: Cell) {
  if (!CB) return;
  CB.pending = a;
  aim = at ?? defaultAim(a);
  aimFor = a;
  render();
}

/** 고른 공격 취소 (Esc, 취소 버튼) */
export function cancelPending() {
  if (CB && CB.pending) {
    CB.pending = null;
    aim = aimFor = null;
    render();
  }
}

/** [확인] 겨냥한 곳에 고른 공격을 쓴다 */
export function confirmAim() {
  if (!isPlayerTurn() || !CB?.pending) return;
  const a = CB.pending;
  const at = currentAim();
  if (!at || !aimValid(a, at)) {
    blog('그쪽으로는 쓸 수 없다.');
    return;
  }
  playerStrike(a, at);
}

/** 플레이어가 공격을 쓴다 (범위 공격은 대상과 상관없이 범위 안 모두) */
function playerStrike(a: Attack, at: Cell) {
  if (!CB) return;
  const t = aimKind(a) === 'self' ? targetsFor(a)[0] : (fighterAt(at.x, at.y) ?? targetsFor(a)[0]);
  if (a.rung && t && spared(t.ref as Unit)) return blog(`[임시] ${t.name}에게는 이 칼을 들 수 없다.`);
  aim = aimFor = null;
  // 오른팔: 빛도 모으기도 없이 바로 나간다 (대신 말을 안 들을 수 있다)
  if (a.arm) armStrike(a, at);
  else if (!t) return;
  else if (a.cut) cutGlowing(CB.pc, a, t);
  // 서툰 자의 변환: 이번 차례엔 빛만 켜고, 다음 차례에 들어간다
  else if (needsCharge(CB.pc, a)) beginCharge(CB.pc, { atk: a, tgt: t });
  else doAttack(CB.pc, a, t);
  endTurn();
}

/** 지금 고른 공격이 "모아 둔 변환을 터뜨릴 차례"의 것인지 (이때는 걸어도 취소되지 않는다) */
export const chargeDue = () => !!CB && !!CB.pending && CB.pc.charge?.due === true && CB.pc.charge.atk?.n === CB.pending.n;

/** 방향키 한 번 */
export function combatStep(dx: number, dy: number) {
  if (!isPlayerTurn() || !CB) return;
  if (dx === 0 && dy === 0) {
    blog('차례를 넘긴다.');
    endTurn();
    return;
  }
  // 공격을 고른 동안에는 걷지 않고 겨냥을 옮긴다 (모아 둔 변환을 쥔 채로는 걸을 수 있다)
  if (CB.pending && !chargeDue()) {
    nudgeAim(CB.pending, dx, dy);
    return;
  }
  const nx = P.x + dx;
  const ny = P.y + dy;
  const t = fighterAt(nx, ny);
  if (t && t.side === 'e') {
    // 적에게 부딪치면 기본 공격으로 그 적을 겨냥한다. [확인]을 눌러야 나간다
    const a = defaultMelee(CB.pc);
    if (a) pick(a, { x: nx, y: ny });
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
  springCombatStep(); // 용수철 다리는 한 칸마다 내구도 -1 (player/limbs.ts)
  if (!hushed()) playSfx(stepSound(P.x, P.y));
  render();
  checkEnd(); // 탈출 칸에 섰는지
}

/** 지도 클릭. 전투가 처리했으면 true */
export function combatClick(x: number, y: number): boolean {
  if (!CB) return false;
  const t = fighterAt(x, y);
  if (t && !t.isP) CB.inspected = t;
  if (!isPlayerTurn()) {
    if (t && !t.isP) render();
    return true;
  }
  // 고른 공격: 누른 곳으로 겨냥을 옮긴다. 겨냥한 곳을 한 번 더 누르면 바로 쓴다
  if (CB.pending) {
    const a = CB.pending;
    const cur = currentAim();
    if (cur && cur.x === x && cur.y === y && aimKind(a) !== 'self' && aimValid(a, cur)) {
      confirmAim();
      return true;
    }
    if (setAim(a, x, y)) {
      render();
      return true;
    }
    if (t && !t.isP) {
      render();
      return true;
    }
    if (!chargeDue()) {
      cancelPending();
      return true;
    }
    // 모아 둔 변환은 그대로 쥔 채 아래로: 파란 칸이면 걸어간다
  }
  // 전투원 정보는 대상 카드에 두고, 적이면 사거리 안인 공격도 고른다
  if (t && !t.isP) {
    if (t.side === 'e') {
      const a = attacksOf(CB.pc).find((k) => !k.sleep && aimKind(k) === 'target' && targetsFor(k).includes(t));
      if (a) pick(a, { x, y });
      else blog('닿지 않는다. 더 다가가야 한다.');
    }
    render();
    return true;
  }
  // 파란 칸: 걸어간다
  const reach = reachable(P, CB.movesLeft);
  const ti = I(x, y);
  if (reach.has(ti) && reach.get(ti)!.cost > 0)
    walkPath(CB.pc, pathTo(reach, ti), () => {
      render();
      checkEnd(); // 탈출 칸에 섰는지
    });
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
    else if (self.id === 'talk') openCombatTalkMenu();
    else if (self.id === 'feed') openFeedWildlifeMenu();
    else if (self.id === 'scare') openScareWildlifeMenu();
    else if (self.id === 'flee') tryFlee();
    else {
      blog('차례를 넘긴다.');
      endTurn();
    }
    return;
  }
  const a = attacksOf(CB.pc)[+key];
  if (!a || !canUse(a)) return;
  if (CB.pending?.n === a.n) cancelPending(); // 다시 누르면 취소
  else pick(a);
}

/** 이슬 단축키 (Z) */
export function chooseDew() {
  if (!CB) return;
  const i = attacksOf(CB.pc).findIndex((a) => a.uses === 'dew');
  if (i >= 0) chooseAction(String(i));
}
