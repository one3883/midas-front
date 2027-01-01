// 입력: 터치(휴대폰)·마우스·키보드.
//
// 손가락을 떼는 순간 판정한다. 버튼 위면 버튼, 아니면 지도.
// 탐험 중 지도 누르기
//   - 사람·짐승을 누르면 고른다 (왼쪽 위에 정보). 말 걸기는 [말 걸기] 버튼(T)
//   - 빈 땅을 누르면 그 칸까지 한 걸음씩 걸어간다 (사건이 생기면 멈춘다)
// 전투 중 지도 누르기: 파란 칸으로 걷기, 적을 누르면 공격 (combatInput.ts)
// 조이스틱 (왼쪽 아래): 끌면 그쪽으로 계속 걷는다 (ui/joystick.ts)
// 키보드: 방향키·WASD 걷기, 스페이스 기다리기/턴 종료, R 잠자기, E 밭일, T 말 걸기, F 공격, Z 이슬, X 변환, O 시간 흐르기, M 메뉴, Esc 닫기

import { outOfSight } from '../map/cellars';
import { watchFoes } from '../village/southwestPosts';
import { dungeonThingAt, touchDungeonThing } from '../village/hallDungeon';
import { eternalThingAt, touchEternal } from '../village/eternal';
import { southwestThingAt, touchSouthwest } from '../village/southwest';
import { caveWay, deckStep, playerPath } from '../player/deck';
import { J } from '../core/korean';
import { G } from '../core/state';
import { finishTurn } from '../core/turn';
import type { Npc, Pos } from '../core/types';
import { CB } from '../combat/combat';
import { cancelPending, chooseDew, combatClick, confirmAim } from '../combat/combatInput';
import { H, I, W, crematorium, crematoriumSpot, outsideOf, pass, tile, warpIn, warpOut } from '../map/map';
import { D8, cheb } from '../map/path';
import { act, animalHandWork, attackCommand, canStep, move, openAnimalMenu, putDownCarried, talk, throwDew } from '../player/actions';
import { animalAt, animalNearP, harvestAnimalByPlayer } from '../village/livestock';
import { workFarm } from '../player/farming';
import { tryPlaceableAction } from '../player/placeables';
import { farmTarget, ownFarmCell } from '../rules/farming';
import { carriedCorpseMenu, corpseAction, corpseAt, corpseMenu, nearCrematorium } from '../map/corpses';
import { LAKE, RIVER, WELL, fieldDebris } from '../map/tiles';
import { heldRelic, fireHeldRelic } from '../player/relics';
import { heldItemId, slotOfKey } from '../player/inventory';
import { cancelFishing, fishing, fishingActive, fishingSpot, fishingTap, setFishingHold, startFishing } from '../player/fishingMini';
import { bestRodOf } from '../village/fishing';
import { drawnPos, fastForward } from '../render/render';
import { P, pMonster } from '../player/player';
import { wireRoadsideHooks } from '../village/roadside';
import { knightOf } from '../prologue/ch4';
import { transformMenu } from '../player/transform';
import { familyAtHome, inFamilyHouse, familyLine, type FamilyMember } from '../village/plazaFamily';
import { BASE_W, cam, enterFullscreen, fingerDots, resize, smallDots, toggleZoom } from '../render/screen';
import { smallGame } from '../units/unnoticed';
import { type Unit, isFoeUnit } from '../units/awareness';
import { npcAt } from '../units/occupancy';
import { horseAction, horseLabel } from '../village/horses';
import { dineLabel, openInnMenu } from '../village/playerDining';
import { dialogKey, dialogOpen, say } from './choice';
import { signAt, signFront, signNear } from '../rules/wayfinding';
import { playerLockedDoor } from '../village/shopClosure';
import { hourOf } from '../core/time';
import { turnedAwayFrom } from '../village/federation';
import { atCounter, counterReach, shopLockedNotice } from '../village/shops';
import { readSign } from '../village/wayfinding';
import { endingOpen } from './endings';
import { drag, endDrag, hitAt, hitNear, press } from './hits';
import { joyActive, joyEnd, joyMove, joyStart, onJoystick } from './joystick';
import { closePanel, lifeOpen, openBag, openCraft, openMenu, panelOpen } from './panels';
import { onVisit } from './socialPanel';
import { recordKey, recordOpen } from './recordPanel';
import { furnaceKey, furnaceOpen } from './furnacePanel';
import { toggleObserve } from './observe';
import { WATCH_SPEEDS, followed, houseCellAt, inWatchView, leaveClose, openRoom, panEye, setWatchSpeed, toggleWatchStop, viewSpot, watching, watchingRoom, zoomEye } from './watchMode';
import { devViewEnabled, openDevView } from './devView';
import { setSfxEar, unlockSfx } from './sfx';
import { log } from './log';
import { markMove, moveMark } from './moveMark';
import { sleepRunning } from '../player/sleepRun';
import { canSleep, sleep } from '../player/stamina';
import { tryGather } from '../player/gathering';
import { gatherTargetAt } from '../rules/gathering';
import { duelOpen } from '../combat/duel';
import { fightWatchOpen } from './fightWatch';
import { ladenWith, layBody } from '../player/bodyCarry';
import { inspectBodies, laidAt } from '../village/laidBodies';

const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0], y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  ' ': [0, 0], '.': [0, 0],
};

/** 화면 위에 무언가 떠서 지도를 막고 있는지 */
const blocked = () => dialogOpen() || panelOpen() || endingOpen() || sleepRunning() || duelOpen() || fightWatchOpen();

// ───────── 키보드 걷기 ─────────
// 운영체제의 키 반복(처음 한 번 → 잠깐 멈춤 → 빠르게 반복)에 맡기면 걸음이 들쭉날쭉하다.
// 그래서 누르고 있는 방향키를 기억해 두고, 매 프레임 그리기 직전에 move를 부른다(main.ts 루프). 실제 걸음 박자는 move가 정한다.
// 두 키를 같이 누르면(W+D) 대각선으로 걷는다.
const held = new Set<string>();
const WAIT_HOLD_DELAY = 200; // 꾹 누르기 시작 판정 (짧은 클릭과 구분)
const WAIT_HOLD_GAP = 70; // 꾹 누르는 동안 시간 진행 간격 (observe와 같은 속도)
let waitHold: { id: number; nextAt: number; fired: boolean } | null = null;

/** 관전 모드에서 방향키를 누르고 있으면 1초에 화면 너비의 몇 배를 옮기나 */
const PAN_PER_SEC = 0.9;
let lastPanAt = 0;

function waitHoldTick() {
  fastForward.on = !!waitHold?.fired;
  if (!waitHold) return;
  if (blocked() || CB || G.dead || G.paused || G.monthRun || P.gone) {
    waitHold = null;
    return;
  }
  const now = performance.now();
  if (now < waitHold.nextAt) return;
  waitHold.fired = true;
  waitHold.nextAt = now + WAIT_HOLD_GAP;
  waitButton();
}

/** 누르고 있는 방향키로 걷고, 기다리기 꾹 누르기를 처리한다 (매 프레임) */
export function keyWalk() {
  waitHoldTick();
  const now = performance.now(), dt = Math.min(50, now - lastPanAt);
  lastPanAt = now;
  if (!held.size || CB || blocked()) return;
  let dx = 0;
  let dy = 0;
  for (const k of held) {
    dx += KEYS[k][0];
    dy += KEYS[k][1];
  }
  dx = Math.sign(dx);
  dy = Math.sign(dy);
  if (watching()) {
    // 관전 모드: 방향키는 카메라를 민다. 어느 확대에서도 화면 위의 빠르기가 같다
    const step = (BASE_W * PAN_PER_SEC * dt) / 1000 / (Math.hypot(dx, dy) || 1);
    panEye(dx * step, dy * step);
  } else if (dx || dy) move(dx, dy);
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
type AutoWalk = {
  target: () => Pos;
  arrived: () => boolean;
  then?: () => void;
  /** 길이 없어 멈출 때 (잠긴 가게 문은 따로 알린다) */
  lost?: () => void;
  goal?: Pos;
  path: number[];
};
let autoWalk: AutoWalk | null = null;

export function stopWalk() {
  autoWalk = null;
}

/** 자리를 옮기는 행동 뒤에 누르고 있던 방향이나 기다리기가 이어지지 않게 한다. */
export function stopTravelInput() {
  stopWalk();
  releaseKey();
  joyEnd();
  waitHold = null;
  fastForward.on = false;
}
wireRoadsideHooks(stopWalk);

export { stopWalk as stopAutoWalk };

/**
 * 목표까지 한 걸음씩 걷는다 (main.ts update 루프에서 autoWalkTick으로 실행).
 * 경로를 캐싱해 불필요한 BFS 재계산을 피한다.
 */
function walkTo(target: () => Pos, arrived: () => boolean, then?: () => void, lost?: () => void) {
  autoWalk = { target, arrived, then, lost, path: [] };
  autoWalkTick();
}

export function autoWalkTick() {
  if (!autoWalk) {
    moveMark.walking = false; // 목적지 녹색 불은 걷기가 끝나면 꺼진다
    return;
  }
  if (G.paused || G.dead || P.gone || CB || blocked()) {
    autoWalk = null;
    return;
  }
  if (autoWalk.arrived()) {
    const done = autoWalk.then;
    autoWalk = null;
    done?.();
    return;
  }
  if (!canStep()) return;
  const [tx, ty] = autoWalk.target();
  // 직전 걸음이 워프 문을 통해 이동해 path[0]이 이미 현재 위치라면 건너뛴다
  while (autoWalk.path.length && autoWalk.path[0] === I(P.x, P.y)) autoWalk.path.shift();
  const nextCell = autoWalk.path[0];
  const nx0 = nextCell !== undefined ? nextCell % W : -1;
  const ny0 = nextCell !== undefined ? (nextCell / W) | 0 : -1;
  // 닫힌 가게 문으로는 길을 잡지 않는다 (rules/shops.ts). 문은 밖에서 들어올 때만 잠기므로 지금 선 자리 기준이다
  const h = hourOf();
  // 헤엄치는 중이면 물 위로도 길을 잡는다 (물가에서 누르면 낚시이므로 뭍에서는 물로 길을 잡지 않는다)
  const swimNow = tile[I(P.x, P.y)] === LAKE;
  const walkable = (x: number, y: number) => (pass(x, y) || (swimNow && tile[I(x, y)] === LAKE)) && !playerLockedDoor(x, y, h);
  const warpAdj = (px: number, py: number, qx: number, qy: number) => {
    const wt = warpIn.get(I(px, py)) ?? warpOut.get(I(px, py)) ?? caveWay.get(I(px, py));
    return !!wt && wt[0] === qx && wt[1] === qy;
  };
  const needPath =
    !autoWalk.path.length ||
    !autoWalk.goal ||
    autoWalk.goal[0] !== tx ||
    autoWalk.goal[1] !== ty ||
    nextCell === undefined ||
    (Math.max(Math.abs(nx0 - P.x), Math.abs(ny0 - P.y)) !== 1 && !warpAdj(P.x, P.y, nx0, ny0)) ||
    !(walkable(nx0, ny0) || deckStep(P.x, P.y, !!P.onDeck, nx0 - P.x, ny0 - P.y));
  if (needPath) {
    autoWalk.goal = [tx, ty];
    autoWalk.path = playerPath(P.x, P.y, tx, ty, walkable) ?? [];
    if (!autoWalk.path.length) {
      // 문이 잠겨서 못 가는 거라면 그렇다고 알린다
      const shut = (playerPath(P.x, P.y, tx, ty, pass) ?? []).map((c) => playerLockedDoor(c % W, (c / W) | 0, h)).find((s) => s);
      if (shut) shopLockedNotice(shut);
      else autoWalk.lost?.();
    }
  }
  if (!autoWalk.path.length) {
    autoWalk = null;
    return;
  }
  const c = autoWalk.path.shift()!;
  const nx = c % W;
  const ny = (c / W) | 0;
  // 적이 있는 칸으로는 걸어 들어가지 않는다 (걸어 들어가면 공격이 되므로)
  if (G.foes.some((f) => f.x === nx && f.y === ny)) {
    autoWalk = null;
    return;
  }
  // 사람이 서 있는 칸이면 걸음을 되돌려 두고 밀어 본다. 비키길 기다리거나, 서 있는 사람이면 몇 번 민 뒤 자리를 바꾼다 (player/actions.ts move)
  const blocker = npcAt(nx, ny);
  if (blocker && !blocker.follow) autoWalk.path.unshift(c);
  move(nx - P.x, ny - P.y);
  if (autoWalk && autoWalk.arrived()) {
    const done = autoWalk.then;
    autoWalk = null;
    done?.();
  }
}

/** 유닛 곁으로 걸어간 뒤 then */
function walkNextTo(u: Unit, then: () => void) {
  walkTo(
    () => [u.x, u.y],
    () => cheb(u, P) <= 1,
    then,
  );
}

/** [인연] 창의 [찾아가기]: 창을 닫고 그 사람이 있는 데까지 걸어가 마주 선다. 움직이는 사람은 따라간다.
 * 들어가면 쫓겨날 집 안에 있으면 그 집 문 앞에서 멈춘다 (village/federation.ts turnedAwayFrom) */
function visitNpc(n: Npc) {
  stopWalk();
  closePanel();
  if (G.dead || G.paused || CB || P.gone || !G.npcs.includes(n)) return;
  G.sel = n; // 도착하면 [말 걸기]가 바로 이 사람에게 간다
  walkTo(
    () => {
      const shut = turnedAwayFrom(n);
      return shut ? outsideOf(shut) : [n.x, n.y];
    },
    () => {
      if (cheb(n, P) <= 1 || counterReach(n, P)) return true;
      const shut = turnedAwayFrom(n);
      return !!shut && cheb({ x: outsideOf(shut)[0], y: outsideOf(shut)[1] }, P) === 0;
    },
    () => {
      if (cheb(n, P) <= 1 || counterReach(n, P)) P.facing = [Math.sign(n.x - P.x), Math.sign(n.y - P.y)];
      else log(`${J(n.name, '은', '는')} 이 집 안에 있다. 지금은 들어갈 수 없다.`);
    },
    () => log(`${n.name}에게 가는 길이 막혀 있다.`),
  );
}
onVisit(visitNpc);

// ───────── 아래 버튼 ─────────

/** 말 걸기: 고른 사람이 멀면 곁으로 걸어가서 */
function greetFamily(member: FamilyMember) {
  if (!inFamilyHouse(P.x, P.y) || cheb(member, P) > 1) return;
  say(member.speaker, familyLine(member));
}

export function talkButton() {
  if (P.carryCorpse !== undefined || P.carryDowned !== undefined) {
    talk();
    return;
  }
  if (!G.sel && !G.paused && !CB && !P.gone && !G.dead && inFamilyHouse(P.x, P.y)) {
    const nearby = familyAtHome().filter(m => cheb(m,P) <= 1);
    const member = nearby.find(m => m.x === P.x + P.facing[0] && m.y === P.y + P.facing[1]) ?? nearby[0];
    if (member) { greetFamily(member); return; }
  }
  if (!G.sel && P.story === 'ch3') G.sel = knightOf() ?? null;
  const u = G.sel;
  const canTalkWalk = u && (!isFoeUnit(u) || (u.classmate && u.settled && !pMonster()));
  const inReach = !!u && G.npcs.some((n) => n === u && counterReach(n, P)); // 계산대 너머 두 칸
  if (canTalkWalk && cheb(u, P) > 1 && !inReach) walkNextTo(u, talk);
  else talk();
}

/** 공격: 고른 상대가 멀면 곁으로 걸어가서 */
export function attackButton() {
  const u = G.sel;
  if (u && !smallGame(u) && cheb(u, P) > 1) walkNextTo(u, attackCommand);
  else attackCommand();
}

export function farmButton() {
  stopWalk();
  if (fishingActive()) {
    fishingTap();
    return;
  }
  if (P.carryCorpse !== undefined) {
    corpseAction(act);
    return;
  }
  if (P.carryDowned !== undefined) {
    putDownCarried(); // 업은 사람 내려놓기 · 의원 1층이면 눕히기 (village/downedHelp.ts)
    return;
  }
  if (layBody()) return; // 들고 있던 굳은 몸을 내려놓는다 (player/bodyCarry.ts)
  if (horseLabel()) return horseAction(); // 말에 타거나 내린다 (village/horses.ts)
  if (dineLabel() !== null) return openInnMenu(); // 여관 의자에 앉아 있다 (village/playerDining.ts)
  if (tile[I(P.x, P.y)] === LAKE) {
    log('헤엄치는 중에는 손일을 할 수 없다. 물가로 나가야 한다.');
    return;
  }
  // 바라보는 칸의 나무 상자를 열거나, 손에 든 상자를 내려놓는다 (player/placeables.ts)
  if (tryPlaceableAction(P, farmTarget(P))) return;
  // 유물 칸을 들었으면 그 유물을 쓰고, 호수 물가면 낚시, 곁에 수확할 가축이 있으면 수확, 도구를 들었으면 밭일
  if (heldRelic()) fireHeldRelic();
  else {
    const tool = heldItemId(P);
    const nearAni = animalNearP();
    if (fishingSpot() && bestRodOf(P) && (tile[farmTarget(P)] === LAKE || tile[farmTarget(P)] === RIVER || !tool)) {
      startFishing();
    } else if (nearAni?.hasProduct) {
      animalHandWork(harvestAnimalByPlayer(nearAni));
    } else if (!tryGather(P)) workFarm(P, farmTarget(P)); // 나무 밑동·광맥을 바라보면 도끼질·곡괭이질 (player/gathering.ts)
  }
}

/** 기다리기·밭일 키를 누르고 있을 때 반복 간격 (밀리초) */
const REPEAT_GAP = 250;
let lastRepeatAt = 0;

/** 기다리기: 제자리 한 턴 (집·학교에선 수련) */
export function waitButton() {
  stopWalk();
  move(0, 0);
}

// ───────── 지도 누르기 ─────────
/** 화면 좌표 → 지도 칸 (카메라가 칸 사이에 걸친 만큼 더한다) */
function cellAt(bx: number, by: number): Pos {
  return [cam.camX + Math.floor((bx + cam.ox) / cam.cell), cam.camY + Math.floor((by + cam.oy) / cam.cell)];
}

function tapMap(bx: number, by: number) {
  const [x, y] = cellAt(bx, by);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  if (CB) {
    combatClick(x, y);
    return;
  }
  if (P.gone || G.dead || G.paused) return;
  stopWalk();
  // 누른 칸에 불을 켠다: 갈 수 있으면 녹색, 없으면 붉은색 (ui/moveMark.ts)
  if (fishing.phase !== 'bite' && fishing.phase !== 'reel') markMove([x, y]);
  if (inFamilyHouse(P.x, P.y)) {
    const member = familyAtHome().find(m => m.x === x && m.y === y);
    if (member) {
      G.sel = null;
      if (cheb(member, P) <= 1) P.facing = [member.x - P.x, member.y - P.y];
      else walkTo(() => [member.x, member.y], () => cheb(member, P) <= 1, () => { P.facing = [member.x - P.x, member.y - P.y]; });
      return;
    }
  }
  const classmate = G.foes.find((f) => f.classmate && f.settled && f.x === x && f.y === y);
  if (classmate && !pMonster()) {
    G.sel = classmate;
    return;
  }
  const unit = G.foes.find((f) => f.x === x && f.y === y && !outOfSight(f)) ?? G.npcs.find((n) => n.x === x && n.y === y);
  // 영업시간에 깨어 있는 잡화점 식구를 누르면 말이 닿는 데까지 걸어가 바로 거래 창을 연다 (village/shops.ts)
  const keeper = G.npcs.find((n) => n === unit && atCounter(n));
  if (keeper) {
    G.sel = keeper;
    if (counterReach(keeper, P)) talk();
    else walkTo(() => [keeper.x, keeper.y], () => counterReach(keeper, P) || cheb(keeper, P) <= 1, talk);
    return;
  }
  if (unit) {
    G.sel = unit;
    return;
  }
  G.sel = null;
  // 보온석 창고 지하 소각로를 누르면 앞으로 걸어가 사용한다 (map/corpses.ts)
  if (Math.abs(x - crematorium[0]) <= 1 && y === crematorium[1]) {
    const spot = crematoriumSpot();
    const openCremator = () => {
      if (P.carryCorpse !== undefined) carriedCorpseMenu(act);
      else talk();
    };
    if (nearCrematorium()) openCremator();
    else walkTo(() => spot, () => nearCrematorium(), openCremator);
    return;
  }
  // 회관의 레버나 던전의 궤짝을 누르면 곁으로 걸어가 쓴다 (village/hallDungeon.ts)
  const thing = dungeonThingAt(x, y);
  if (thing && !pMonster()) {
    if (thing.near()) touchDungeonThing();
    else walkTo(() => thing.to, thing.near, touchDungeonThing);
    return;
  }
  // 남서 지역의 돌문·경고판·동굴 입구·구덩이 (village/southwest.ts), 이터널 던전의 문과 받침대 (village/eternal.ts)
  const stone = eternalThingAt(x, y) ?? southwestThingAt(x, y);
  if (stone) {
    const step = () => { const go = stone.go?.(); if (go) move(...go); else if (!touchEternal()) touchSouthwest(); };
    const ready = () => stone.near() && (!stone.go || canStep()); // 동굴과 구덩이는 한 걸음 더 디뎌야 하므로 앞 걸음이 끝나기를 기다린다
    if (ready()) step();
    else walkTo(() => stone.to, ready, step);
    return;
  }
  // 땅에 놓인 굳은 몸을 누르면 곁으로 걸어가 누구였는지 본다. 내 것이면 그 창에서 든다 (village/laidBodies.ts)
  if (laidAt(x, y).length) {
    const look = () => { P.facing = [Math.sign(x - P.x), Math.sign(y - P.y)]; inspectBodies(laidAt(x, y)); };
    if (cheb({ x, y }, P) <= 1) look();
    else walkTo(() => [x, y], () => cheb({ x, y }, P) <= 1, look);
    return;
  }
  // 시체를 누르면 곁으로 걸어가 살펴본다 (map/corpses.ts)
  const cp = corpseAt(x, y);
  if (cp && cp.carrier === undefined) {
    if (cheb(cp, P) <= 1) corpseMenu(cp, act);
    else walkTo(() => [cp.x, cp.y], () => cheb(cp, P) <= 1, () => { P.facing = [cp.x - P.x, cp.y - P.y]; if (G.corpses.includes(cp)) corpseMenu(cp, act); });
    return;
  }
  // 길 팻말을 누르면 앞으로 걸어가 읽는다 (village/wayfinding.ts)
  const sign = signAt(x, y);
  const front = sign && signFront(sign);
  if (sign && front) {
    if (signNear(P) === sign) readSign(sign);
    else walkTo(() => front, () => signNear(P) === sign, () => readSign(sign));
    return;
  }
  const ani = animalAt(x, y);
  if (ani && !pMonster()) {
    const interactAni = () => {
      P.facing = [Math.sign(ani.x - P.x), Math.sign(ani.y - P.y)];
      openAnimalMenu(ani);
    };
    if (cheb(ani, P) <= 1) interactAni();
    else walkTo(() => [ani.x, ani.y], () => cheb(ani, P) <= 1, interactAni);
    return;
  }
  if (fishing.phase === 'bite') {
    fishingTap();
    return;
  }
  if (fishing.phase === 'reel') return;
  // 호수·강 수면 타일을 눌렀고 낚싯대가 있으면 물가로 걸어가 낚시를 시작한다
  if ((tile[I(x, y)] === LAKE || tile[I(x, y)] === RIVER) && tile[I(P.x, P.y)] !== LAKE && !pMonster() && !ladenWith() && bestRodOf(P)) {
    const faceAndFish = () => {
      P.facing = [Math.sign(x - P.x), Math.sign(y - P.y)];
      startFishing();
    };
    if (cheb({ x, y }, P) <= 1 && pass(P.x, P.y)) {
      faceAndFish();
      return;
    }
    const shores = D8.map(([dx, dy]) => [x + dx, y + dy] as Pos).filter(([ax, ay]) => pass(ax, ay));
    if (shores.length) {
      const shore = shores.sort((a, b) => cheb({ x: a[0], y: a[1] }, P) - cheb({ x: b[0], y: b[1] }, P))[0];
      cancelFishing(true);
      walkTo(() => shore, () => P.x === shore[0] && P.y === shore[1], faceAndFish);
      return;
    }
  }
  if (fishingActive()) cancelFishing(true);
  if (x === P.x && y === P.y) return;
  // 들어갈 수 없는 칸이면 가장 가까운 들어갈 수 있는 칸으로.
  // 농사 도구를 들고 내 밭 칸을 눌렀을 때도 그 칸에 올라서지 않고 옆에 서서 바라본다 (이어서 [E]가 그 칸에 간다)
  const heldTool = heldItemId(P);
  const farmTap = (heldTool === 'hoe' || heldTool === 'wateringCan' || heldTool === 'seed' || heldTool === 'sickle') && ownFarmCell(P, I(x, y));
  let goal: Pos = [x, y];
  if (!pass(x, y) || farmTap) {
    const alt = D8.map(([dx, dy]) => [x + dx, y + dy] as Pos).filter(([ax, ay]) => pass(ax, ay));
    if (!alt.length) return;
    goal = alt.sort((a, b) => cheb({ x: a[0], y: a[1] }, P) - cheb({ x: b[0], y: b[1] }, P))[0];
  }
  walkTo(
    () => goal,
    () => P.x === goal[0] && P.y === goal[1],
    () => { if (tile[I(x, y)] === WELL || fieldDebris[tile[I(x, y)]] || farmTap || gatherTargetAt(I(x, y))) P.facing = [x - P.x, y - P.y]; },
  );
}

// ───────── 관전 모드의 끌기와 두 손가락 확대 (ui/watchMode.ts) ─────────
/** 지도를 누르고 있는 손가락(또는 마우스)의 마지막 자리 */
const grips = new Map<number, { x: number; y: number }>();
/** 이만큼 움직이기 전까지는 끌기가 아니라 누르기다 (기준 점). 손끝은 누르는 동안에도 조금 미끄러진다 */
const TAP_SLOP = 6;
const tapSlop = () => Math.max(TAP_SLOP, fingerDots(12));
/** 단추가 손끝보다 작은 화면(세로로 든 휴대폰)의 관전 모드에서는 살짝 빗나간 누르기도 가까운 단추로 친다 */
const hitFor = (x: number, y: number) => (watching() && smallDots() ? hitNear(x, y, 8) : hitAt(x, y));
/** 지금 누르기가 아직 끌기나 두 손가락이 되지 않았다 */
let gripTap = false;
/** 두 손가락 사이가 마지막 단계를 바꾼 때보다 이만큼 벌어지거나 좁아지면 한 단계 바꾼다 */
const PINCH_STEP = 1.25;
let pinchFrom = 0;
/** 휠이 이만큼 구르면 한 단계. 트랙패드는 잘게 여러 번 오므로 모은다 */
const WHEEL_STEP = 100;
let wheelSum = 0;

function gripMove(id: number, x: number, y: number) {
  const g = grips.get(id);
  if (!g) return;
  const both = grips.size === 2;
  if (gripTap && Math.hypot(g.x - x, g.y - y) <= tapSlop()) return;
  gripTap = false;
  // 두 손가락이면 그 가운데가 움직인 만큼. 따라가는 중의 두 손가락은 확대만 한다
  if (!both || !followed()) panEye((g.x - x) / (both ? 2 : 1), (g.y - y) / (both ? 2 : 1));
  Object.assign(g, { x, y });
  if (!both) return;
  const [a, b] = [...grips.values()];
  const gap = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  const step = gap >= pinchFrom * PINCH_STEP ? 1 : gap <= pinchFrom / PINCH_STEP ? -1 : 0;
  if (!step) return;
  pinchFrom = gap;
  zoomEye(step, (a.x + b.x) / 2, (a.y + b.y) / 2);
}

function gripStart(id: number, x: number, y: number) {
  if (grips.size >= 2) return;
  grips.set(id, { x, y });
  gripTap = grips.size === 1;
  const [a, b] = [...grips.values()];
  if (b) pinchFrom = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
}

/** 관전 모드에서 지도를 한 번 누른다: 주민이면 고르고(정보 카드), 건물이면 집 안을 보고, 빈 곳이면 고른 것을 푼다 */
export function watchTap(bx: number, by: number) {
  // 멀리서 보면 한 칸이 손끝보다 작다. 그려진 자리에서 가장 가까운 이를 고른다
  let best: Unit | null = null, gap = Math.max(cam.cell * 0.9, 8, fingerDots(16));
  for (const u of [...G.npcs, ...G.foes, ...watchFoes()] as Unit[]) {
    if (!inWatchView(u) || (isFoeUnit(u) ? outOfSight(u) : u.carriedBy !== undefined)) continue;
    const at = drawnPos(u);
    const d = Math.hypot((at.x + 0.5 - cam.camX) * cam.cell - cam.ox - bx, (at.y + 0.3 - cam.camY) * cam.cell - cam.oy - by);
    if (d < gap) [best, gap] = [u, d];
  }
  G.sel = best;
  if (best || watchingRoom()) return;
  const cell = houseCellAt(...cellAt(bx, by));
  if (cell) openRoom(cell);
}

/** 관전 모드의 키: 방향키는 카메라, +·-는 확대, 스페이스는 멈춤, 1·3·0은 1배·3배·10배, M은 메뉴, Esc는 고른 것을 풀고 한 번 더 누르면 바깥으로. 주인공의 일(말 걸기·밭일 등)은 없다 */
function watchKey(k: string, e: KeyboardEvent) {
  if (k === ' ') { // KEYS에도 있어(본편의 기다리기) 방향키보다 먼저 본다
    e.preventDefault();
    if (!e.repeat) toggleWatchStop();
  } else if (KEYS[k]) {
    e.preventDefault();
    held.add(k);
  } else if (k === 'm') openMenu();
  else if (k === 'Escape') {
    if (G.sel) G.sel = null;
    else leaveClose();
  } else if (k === '+' || k === '=') zoomEye(1);
  else if (k === '-') zoomEye(-1);
  else for (const n of WATCH_SPEEDS) if (k === String(n % 10)) setWatchSpeed(n);
}

// ───────── 연결 ─────────
export function setupInput(scene: Phaser.Scene) {
  const cv = scene.game.canvas;
  let resizeFrame = 0;
  const fitScreen = () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => resize(scene.scale));
  };
  addEventListener('resize', fitScreen);
  addEventListener('pageshow', fitScreen);
  window.visualViewport?.addEventListener('resize', fitScreen);
  new ResizeObserver(fitScreen).observe(document.body);
  document.addEventListener('fullscreenchange', fitScreen);
  // 손가락·마우스: 누른 곳을 기억했다가, 같은 버튼에서 떼면 실행
  let downAt: { x: number; y: number; id: number } | null = null;
  setSfxEar(() => { if (!watching()) return P; const [x, y] = viewSpot(); return { x, y }; });
  const input = scene.input;
  input.on('pointerdown', (p: Phaser.Input.Pointer) => {
    unlockSfx();
    finishTurn(); // 누르기는 턴이 다 끝난 세계에서 한다 (core/turn.ts)
    if (!blocked() && (fishing.phase === 'reel' || fishing.phase === 'cast')) {
      setFishingHold(true);
    }
    if (watching() && !blocked() && !hitFor(p.x, p.y)) return gripStart(p.id, p.x, p.y);
    if (!blocked() && !joyActive() && onJoystick(p.x, p.y)) {
      stopWalk();
      joyStart(p.id, p.x, p.y);
    } else if (!downAt) {
      downAt = { x: p.x, y: p.y, id: p.id };
      const hit = hitFor(p.x, p.y);
      press.id = hit?.id ?? '';
      if (hit?.drag) Object.assign(drag, { from: hit.id, on: false, x: p.x, y: p.y });
      if (hit?.id === 'wait' && !blocked() && !CB && !G.dead && !G.paused && !G.monthRun && !P.gone) {
        waitHold = { id: p.id, nextAt: performance.now() + WAIT_HOLD_DELAY, fired: false };
      }
    }
  });
  input.on('wheel', (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
    if (!watching() || blocked()) return;
    wheelSum = Math.sign(dy) === Math.sign(wheelSum) ? wheelSum + dy : dy;
    if (Math.abs(wheelSum) < WHEEL_STEP) return;
    zoomEye(wheelSum < 0 ? 1 : -1, p.x, p.y);
    wheelSum = 0;
  });
  input.on('pointermove', (p: Phaser.Input.Pointer) => {
    if (grips.has(p.id)) return gripMove(p.id, p.x, p.y);
    if (drag.from && downAt?.id === p.id) {
      if (!drag.on && Math.hypot(p.x - downAt.x, p.y - downAt.y) > 4) drag.on = true;
      drag.x = p.x;
      drag.y = p.y;
      if (drag.on) press.id = '';
    }
    if (waitHold?.id === p.id && hitAt(p.x, p.y)?.id !== 'wait') {
      waitHold = null;
      press.id = '';
    }
    if (!joyActive(p.id)) return;
    if (blocked()) joyEnd();
    else joyMove(p.x, p.y);
  });
  function release(p: Phaser.Input.Pointer, outside: boolean) {
    if (grips.delete(p.id)) {
      if (gripTap && !outside && !p.wasCanceled && !blocked()) watchTap(p.x, p.y);
      gripTap = false;
      return;
    }
    finishTurn();
    if (fishing.phase === 'reel' || fishing.phase === 'cast') setFishingHold(false);
    if (joyActive(p.id)) joyEnd();
    const wasHold = waitHold?.id === p.id && waitHold.fired;
    if (waitHold?.id === p.id) waitHold = null;
    if (downAt?.id === p.id && drag.on) {
      // 끌던 것을 놓았다: 누르기로 치지 않는다
      downAt = null;
      press.id = '';
      endDrag(p.x, p.y, outside || p.wasCanceled);
      return;
    }
    if (downAt?.id === p.id) drag.from = '';
    if (downAt?.id === p.id) {
      const downId = press.id;
      const moved = Math.hypot(p.x - downAt.x, p.y - downAt.y) > 6;
      downAt = null;
      press.id = '';
      if (!outside && !p.wasCanceled && !wasHold) {
        const hit = hitFor(p.x, p.y);
        if (sleepRunning()) return; // 자는 동안에는 버튼도 받지 않는다
        if (hit && hit.id === downId) hit.fn();
        else if (!hit && !moved && !blocked()) tapMap(p.x, p.y);
      }
    }
  }
  input.on('pointerup', (p: Phaser.Input.Pointer) => {
    release(p, false);
    // 전체화면이 버튼 위치를 바꾸기 전에 처음 누른 행동을 끝낸다.
    enterFullscreen();
  });
  input.on('pointerupoutside', (p: Phaser.Input.Pointer) => release(p, true));
  cv.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  const resetInput = () => {
    releaseKey();
    setFishingHold(false);
    joyEnd();
    stopWalk();
    for (const pointer of input.manager.pointers) pointer.reset();
    grips.clear();
    downAt = null;
    endDrag(0, 0, true);
    waitHold = null;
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

  input.keyboard!.on('keyup', (e: KeyboardEvent) => {
    const lk = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    releaseKey(lk);
    if (lk === ' ' || lk === 'Enter' || lk === 'e' || lk === 'ArrowUp' || lk === 'w') setFishingHold(false);
  });

  input.keyboard!.on('keydown', (e: KeyboardEvent) => {
    unlockSfx();
    if (!e.repeat) finishTurn();
    if (document.querySelector('dialog[open]')) return; // 마을 지도, 의뢰 게시판
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (endingOpen() && lifeOpen() && k === 'Escape') return closePanel(); // 엔딩으로 돌아간다
    if (endingOpen() || sleepRunning() || duelOpen() || fightWatchOpen()) return;
    // 기다리기·밭일을 누르고 있으면 키가 1초에 30번쯤 반복돼 턴이 그만큼 돈다. 그러면 NPC가 날아다닌다.
    // 누르고 있는 동안은 REPEAT_GAP마다 한 번만 받는다
    if (e.repeat && !dialogOpen() && ((KEYS[k]?.[0] === 0 && KEYS[k]?.[1] === 0) || k === 'e')) {
      const now = performance.now();
      if (now - lastRepeatAt < REPEAT_GAP) return;
      lastRepeatAt = now;
    }
    if (dialogOpen()) {
      if (dialogKey(k)) e.preventDefault();
      return;
    }
    if (panelOpen()) {
      if (recordOpen()) {
        if (recordKey(k)) e.preventDefault();
        return;
      }
      if (furnaceOpen()) {
        if (furnaceKey(k)) e.preventDefault();
        return;
      }
      if (k === 'Escape' || k === 'm' || k === 'i' || k === 'c') closePanel();
      return;
    }
    if (watching()) return watchKey(k, e);
    if (fishingActive()) {
      if (k === 'Escape') {
        cancelFishing();
        return;
      }
      if (fishing.phase === 'reel' || fishing.phase === 'cast') {
        if (k === ' ' || k === 'Enter' || k === 'e' || k === 'ArrowUp' || k === 'w') {
          e.preventDefault();
          setFishingHold(true);
        }
        return;
      }
      if ((fishing.phase === 'wait' || fishing.phase === 'bite') && (k === ' ' || k === 'Enter' || k === 'e')) {
        e.preventDefault();
        fishingTap();
        return;
      }
      if (KEYS[k]) cancelFishing(true);
    }
    // 아이템 줄 10칸: 1~9, 0은 10번 칸 (빈 칸도 고를 수 있다: 맨손)
    if (!CB && !G.dead && !P.gone && slotOfKey(k) >= 0) {
      P.hand = slotOfKey(k);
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
    else if (k === 'i' && !CB && !G.dead && !P.gone) openBag();
    else if (k === 'c' && !CB && !G.dead && !P.gone) openCraft();
    else if (k === 'r' && !CB && canSleep()) sleep();
    else if (k === 't') talkButton();
    else if (k === 'e') farmButton();
    else if (k === 'f') attackButton();
    else if (k === 'z') (CB ? chooseDew : throwDew)();
    else if (k === 'o') toggleObserve();
    else if (k === 'x') transformMenu();
    else if (k === 'v') toggleZoom();
    else if (k === 'g' && devViewEnabled()) openDevView(); // 개발 서버에서만: 개발자 보기 (ui/devView.ts)
  });
}
