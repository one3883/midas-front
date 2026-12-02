// 입력: 터치(휴대폰)·마우스·키보드.
//
// 손가락을 떼는 순간 판정한다. 버튼 위면 버튼, 아니면 지도.
// 탐험 중 지도 누르기
//   - 사람·짐승을 누르면 고른다 (왼쪽 위에 정보). 고른 사람 곁에서 한 번 더 누르면 말 걸기
//   - 빈 땅을 누르면 그 칸까지 한 걸음씩 걸어간다 (사건이 생기면 멈춘다)
// 전투 중 지도 누르기: 파란 칸으로 걷기, 적을 누르면 공격 (combatInput.ts)
// 조이스틱 (왼쪽 아래): 끌면 그쪽으로 계속 걷는다 (ui/joystick.ts)
// 키보드: 방향키·WASD 걷기, 스페이스 기다리기/턴 종료, T 말 걸기, F 공격, Z 이슬, X 변환, O 시간 흐르기, M 메뉴, Esc 닫기

import { G } from '../core/state';
import type { Pos } from '../core/types';
import { CB } from '../combat/combat';
import { cancelPending, chooseDew, combatClick, confirmAim } from '../combat/combatInput';
import { H, I, W, pass, tile } from '../map/map';
import { D8, bfs, cheb } from '../map/path';
import { act, attackCommand, move, talk, throwDew } from '../player/actions';
import { workFarm } from '../player/farming';
import { corpseAt, corpseMenu } from '../map/corpses';
import { WELL, fieldDebris } from '../map/tiles';
import { RELIC_FIRST, heldRelic, fireHeldRelic } from '../player/relics';
import { P } from '../player/player';
import { transformMenu } from '../player/transform';
import { render } from '../render/render';
import { cam, cv, enterFullscreen, resize, toBase, toggleZoom } from '../render/screen';
import { type Unit, isFoeUnit } from '../units/awareness';
import { dialogKey, dialogOpen } from './choice';
import { endingOpen } from './endings';
import { hitAt, press } from './hits';
import { joyActive, joyEnd, joyMove, joyStart, onJoystick } from './joystick';
import { closePanel, openMenu, panelOpen } from './panels';
import { toggleObserve } from './observe';

const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0], y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  ' ': [0, 0], '.': [0, 0],
};

/** 화면 위에 무언가 떠서 지도를 막고 있는지 */
const blocked = () => dialogOpen() || panelOpen() || endingOpen();

// ───────── 키보드 걷기 ─────────
// 운영체제의 키 반복(처음 한 번 → 잠깐 멈춤 → 빠르게 반복)에 맡기면 걸음이 들쭉날쭉하다.
// 그래서 누르고 있는 방향키를 기억해 두고, 매 프레임 그리기 직전에 move를 부른다(main.ts 루프). 실제 걸음 박자는 move가 정한다.
// 두 키를 같이 누르면(W+D) 대각선으로 걷는다.
const held = new Set<string>();

/** 누르고 있는 방향키로 걷는다 (매 프레임) */
export function keyWalk() {
  if (!held.size || CB || blocked()) return;
  let dx = 0;
  let dy = 0;
  for (const k of held) {
    dx += KEYS[k][0];
    dy += KEYS[k][1];
  }
  dx = Math.sign(dx);
  dy = Math.sign(dy);
  if (dx || dy) move(dx, dy);
}

function holdKey(k: string) {
  held.add(k);
  keyWalk(); // 누르자마자 한 걸음
}

/** 키를 떼면 그 방향을 잊는다 (창 밖으로 포커스가 나가면 모두) */
function releaseKey(k?: string) {
  if (k === undefined) held.clear();
  else held.delete(k);
}

// ───────── 자동 걷기 ─────────
let walkTimer: number | null = null;

export function stopWalk() {
  if (walkTimer) clearTimeout(walkTimer);
  walkTimer = null;
}

/**
 * 목표까지 한 걸음씩 걷는다 (걸음 박자는 move가 정한다: 곧은 방향 0.2초, 대각선은 √2배).
 * target은 매번 다시 묻는다 (움직이는 사람을 따라갈 수 있게). arrived가 true면 멈추고 then.
 */
function walkTo(target: () => Pos, arrived: () => boolean, then?: () => void) {
  stopWalk();
  const tick = () => {
    walkTimer = null;
    if (G.paused || G.dead || P.gone || CB || blocked()) return;
    if (arrived()) {
      then?.();
      return;
    }
    const [tx, ty] = target();
    const path = bfs(P.x, P.y, tx, ty, pass);
    if (!path || !path.length) return;
    const c = path[0];
    const nx = c % W;
    const ny = (c / W) | 0;
    // 적이 있는 칸으로는 걸어 들어가지 않는다 (걸어 들어가면 공격이 되므로)
    if (G.foes.some((f) => f.x === nx && f.y === ny)) return;
    move(nx - P.x, ny - P.y); // 앞 걸음이 아직 안 끝났으면 move가 그냥 돌아온다 (걸음 박자는 move가 정한다)
    walkTimer = setTimeout(tick, 16);
  };
  tick();
}

/** 유닛 곁으로 걸어간 뒤 then */
function walkNextTo(u: Unit, then: () => void) {
  walkTo(
    () => [u.x, u.y],
    () => cheb(u, P) <= 1,
    then,
  );
}

// ───────── 아래 버튼 ─────────

/** 말 걸기: 고른 사람이 멀면 곁으로 걸어가서 */
export function talkButton() {
  const u = G.sel;
  if (u && !isFoeUnit(u) && cheb(u, P) > 1) walkNextTo(u, talk);
  else talk();
}

/** 공격: 고른 상대가 멀면 곁으로 걸어가서 */
export function attackButton() {
  const u = G.sel;
  if (u && cheb(u, P) > 1) walkNextTo(u, attackCommand);
  else attackCommand();
}

export function farmButton() {
  stopWalk();
  // 유물 칸을 들었으면 그 유물을 쓰고, 도구를 들었으면 밭일
  if (heldRelic()) fireHeldRelic();
  else workFarm();
}

/** 기다리기: 제자리 한 턴 (집·학교에선 수련) */
export function waitButton() {
  stopWalk();
  move(0, 0);
}

// ───────── 지도 누르기 ─────────
function tapMap(bx: number, by: number) {
  const x = cam.camX + Math.floor((bx + cam.ox) / cam.cell); // 카메라가 칸 사이에 걸친 만큼 더한다
  const y = cam.camY + Math.floor((by + cam.oy) / cam.cell);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  if (CB) {
    combatClick(x, y);
    return;
  }
  if (P.gone || G.dead || G.paused) return;
  stopWalk();
  const unit = G.foes.find((f) => f.x === x && f.y === y && !f.hidden) ?? G.npcs.find((n) => n.x === x && n.y === y);
  if (unit) {
    // 이미 고른 마을 사람이 곁에 있으면 말 걸기
    if (unit === G.sel && !isFoeUnit(unit) && cheb(unit, P) <= 1) talk();
    else G.sel = unit;
    return;
  }
  G.sel = null;
  // 시체를 누르면 곁으로 걸어가 살펴본다 (map/corpses.ts)
  const cp = corpseAt(x, y);
  if (cp && cp.carrier === undefined) {
    if (cheb(cp, P) <= 1) corpseMenu(cp, act);
    else walkTo(() => [cp.x, cp.y], () => cheb(cp, P) <= 1, () => { P.facing = [cp.x - P.x, cp.y - P.y]; if (G.corpses.includes(cp)) corpseMenu(cp, act); });
    return;
  }
  if (x === P.x && y === P.y) return;
  // 들어갈 수 없는 칸이면 가장 가까운 들어갈 수 있는 칸으로
  let goal: Pos = [x, y];
  if (!pass(x, y)) {
    const alt = D8.map(([dx, dy]) => [x + dx, y + dy] as Pos).filter(([ax, ay]) => pass(ax, ay));
    if (!alt.length) return;
    goal = alt.sort((a, b) => cheb({ x: a[0], y: a[1] }, P) - cheb({ x: b[0], y: b[1] }, P))[0];
  }
  walkTo(
    () => goal,
    () => P.x === goal[0] && P.y === goal[1],
    () => { if (tile[I(x, y)] === WELL || fieldDebris[tile[I(x, y)]]) P.facing = [x - P.x, y - P.y]; },
  );
}

// ───────── 연결 ─────────
export function setupInput() {
  let resizeFrame = 0;
  const fitScreen = () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(resize);
  };
  addEventListener('resize', fitScreen);
  addEventListener('pageshow', fitScreen);
  window.visualViewport?.addEventListener('resize', fitScreen);
  new ResizeObserver(fitScreen).observe(document.body);
  document.addEventListener('fullscreenchange', fitScreen);
  // 손가락·마우스: 누른 곳을 기억했다가, 같은 버튼에서 떼면 실행
  let downAt: { x: number; y: number; id: number } | null = null;
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    enterFullscreen(); // 휴대폰: 처음 누를 때 전체화면 (브라우저는 누르는 순간에만 허락한다)
    const b = toBase(e.clientX, e.clientY);
    // 손가락 조이스틱은 아래 touch 이벤트가 맡는다 (아이폰은 홈에 다녀오면 pointer 떼기 신호를 놓친다)
    if (e.pointerType === 'touch' && !blocked() && onJoystick(b.x, b.y)) return;
    // 조이스틱 위를 누르면 그 손가락(마우스)은 조이스틱 몫이다
    if (!blocked() && !joyActive() && onJoystick(b.x, b.y)) {
      stopWalk();
      joyStart(e.pointerId, b.x, b.y);
      try {
        cv.setPointerCapture(e.pointerId); // 손가락이 원 밖으로 나가도 계속 따라간다
      } catch {
        /* 지원하지 않으면 그냥 둔다 */
      }
      render();
      return;
    }
    if (downAt) return;
    downAt = { ...b, id: e.pointerId };
    press.id = hitAt(downAt.x, downAt.y)?.id ?? '';
  });
  cv.addEventListener('pointermove', (e) => {
    if (!joyActive(e.pointerId)) return;
    e.preventDefault();
    const b = toBase(e.clientX, e.clientY);
    if (blocked()) joyEnd();
    else joyMove(b.x, b.y);
    render();
  });
  cv.addEventListener('pointerup', (e) => {
    e.preventDefault();
    if (joyActive(e.pointerId)) {
      joyEnd();
      render();
      return;
    }
    if (downAt?.id !== e.pointerId) return;
    const p = toBase(e.clientX, e.clientY);
    const downId = press.id;
    press.id = '';
    const moved = Math.hypot(p.x - downAt.x, p.y - downAt.y) > 6;
    downAt = null;
    const hit = hitAt(p.x, p.y);
    if (hit) {
      if (hit.id === downId) hit.fn();
    } else if (!moved && !blocked()) tapMap(p.x, p.y);
    render(); // 바로 다시 그려 누를 수 있는 곳을 최신으로 (다음 누르기가 옛 버튼에 걸리지 않게)
  });
  const cancelPointer = (e: PointerEvent) => {
    if (joyActive(e.pointerId)) joyEnd();
    if (downAt?.id !== e.pointerId) return;
    press.id = '';
    downAt = null;
  };
  cv.addEventListener('pointercancel', cancelPointer);
  cv.addEventListener('lostpointercapture', cancelPointer);
  // 손가락 조이스틱: touch 이벤트로 직접 따라간다.
  // 아이폰 크롬은 홈 화면에 다녀오면 누르던 손가락의 pointerup/cancel을 보내지 않을 때가 있어,
  // pointer로만 따라가면 조이스틱이 "아직 누르는 중"으로 잠겨 새 손가락을 받지 않았다.
  // touches(지금 화면에 닿은 손가락 목록)에 붙잡은 손가락이 없으면 잠긴 것으로 보고 푼다.
  const TOUCH_ID = 1e6; // pointerId와 겹치지 않게 손가락 번호에 더한다
  const heldTouch = (list: TouchList) => {
    for (const t of Array.from(list)) if (joyActive(TOUCH_ID + t.identifier)) return t;
    return null;
  };
  cv.addEventListener('touchstart', (e) => {
    if (joyActive() && !heldTouch(e.touches)) joyEnd(); // 놓친 손가락 정리
    if (blocked() || joyActive()) return;
    for (const t of Array.from(e.changedTouches)) {
      const b = toBase(t.clientX, t.clientY);
      if (!onJoystick(b.x, b.y)) continue;
      e.preventDefault(); // 이 손가락으로 스크롤·확대 같은 브라우저 동작을 시작하지 않게
      stopWalk();
      joyStart(TOUCH_ID + t.identifier, b.x, b.y);
      render();
      return;
    }
  }, { passive: false });
  cv.addEventListener('touchmove', (e) => {
    const t = heldTouch(e.changedTouches);
    if (!t) return;
    e.preventDefault();
    const b = toBase(t.clientX, t.clientY);
    if (blocked()) joyEnd();
    else joyMove(b.x, b.y);
    render();
  }, { passive: false });
  const touchUp = (e: TouchEvent) => {
    if (!heldTouch(e.changedTouches)) return;
    joyEnd();
    render();
  };
  cv.addEventListener('touchend', touchUp);
  cv.addEventListener('touchcancel', touchUp);
  cv.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  cv.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  const resetInput = () => {
    releaseKey();
    joyEnd();
    stopWalk();
    downAt = null;
    press.id = '';
  };
  addEventListener('blur', resetInput);
  addEventListener('pagehide', resetInput);
  addEventListener('orientationchange', () => { resetInput(); fitScreen(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetInput();
    else {
      // 홈에서 돌아오면 아이폰은 화면 크기를 조금 늦게 알려준다. 몇 번 더 맞춘다
      resetInput();
      fitScreen();
      setTimeout(fitScreen, 300);
      setTimeout(fitScreen, 1000);
    }
  });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  addEventListener('keyup', (e) => releaseKey(e.key.length === 1 ? e.key.toLowerCase() : e.key));

  addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (endingOpen()) return;
    if (dialogOpen()) {
      if (dialogKey(k)) e.preventDefault();
      return;
    }
    if (panelOpen()) {
      if (k === 'Escape' || k === 'm') closePanel();
      return;
    }
    // 1~4 도구 칸, 5~8 유물 칸 (빈 칸은 고를 수 없다)
    if (!CB && !G.dead && !P.gone && /^[1-8]$/.test(k) && (Number(k) <= RELIC_FIRST ? Number(k) <= P.inv.length : !!P.bar[Number(k) - RELIC_FIRST - 1])) {
      P.hand = Number(k) - 1;
    } else if (KEYS[k]) {
      e.preventDefault();
      stopWalk();
      const [dx, dy] = KEYS[k];
      // 전투(한 번 누르면 한 칸)와 제자리(스페이스)는 누를 때마다. 걷기는 누르고 있는 동안 일정한 박자로
      if (CB || (!dx && !dy)) move(dx, dy);
      else holdKey(k);
    } else if (k === 'Enter' && CB?.pending) {
      confirmAim(); // 고른 공격을 겨냥한 곳에 쓴다
    } else if (k === 'Escape') {
      cancelPending();
      G.sel = null;
    } else if (k === 'm') openMenu();
    else if (k === 't') talkButton();
    else if (k === 'e') farmButton();
    else if (k === 'f') attackButton();
    else if (k === 'z') (CB ? chooseDew : throwDew)();
    else if (k === 'o') toggleObserve();
    else if (k === 'x') transformMenu();
    else if (k === 'v') toggleZoom();
    render();
  });
}
