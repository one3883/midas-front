// 스타듀밸리식 낚시 미니게임 상태기 (호수가 있으면 호숫가, 지금 지도는 강가 낚시 잔교):
//   투척(cast) -> 입질 대기(wait) -> 입질!(bite) -> 낚시 바 미니게임(reel) -> 어획/놓침

import { J } from '../core/korean';
import { G } from '../core/state';
import { LAKE, RIVER } from '../map/tiles';

/** 찌를 던질 수 있는 물 칸 (호수·강) */
const fishable = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < H && (tile[I(x, y)] === LAKE || tile[I(x, y)] === RIVER);
import { I, H, W, tile } from '../map/map';
import { BAG_FULL_MSG, countItem, hasFreeSlot, removeItem } from './inventory';
import { P, pMonster } from './player';
import { WORK_COST, canSpendStamina } from '../rules/stamina';
import { spendStamina } from './stamina';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import {
  FISH_TABLE,
  OLD_BOOT_ID,
  bestRodOf,
  pickLakeCatch,
  type FishSpec,
  type RodSpec,
} from '../village/fishing';
import type { Pos } from '../core/types';
import { receive } from './pickup';

export type FishingPhase = 'none' | 'cast' | 'wait' | 'bite' | 'reel';

export interface FishingState {
  phase: FishingPhase;
  water: Pos;
  rod: RodSpec | null;
  hasBait: boolean;
  hasBobber: boolean;
  castPower: number;
  castDir: number;
  startedAt: number;
  waitUntil: number;
  biteUntil: number;
  fish: FishSpec | null;
  barY: number;
  barVel: number;
  fishY: number;
  fishVel: number;
  fishTarget: number;
  fishTimer: number;
  progress: number;
  hold: boolean;
  treasure: { y: number; progress: number; got: boolean } | null;
  lastFrameAt: number;
  catchFlashUntil: number;
}

export const fishing: FishingState = {
  phase: 'none',
  water: [0, 0],
  rod: null,
  hasBait: false,
  hasBobber: false,
  castPower: 0.5,
  castDir: 1,
  startedAt: 0,
  waitUntil: 0,
  biteUntil: 0,
  fish: null,
  barY: 12,
  barVel: 0,
  fishY: 45,
  fishVel: 0,
  fishTarget: 55,
  fishTimer: 0.6,
  progress: 0.3,
  hold: false,
  treasure: null,
  lastFrameAt: 0,
  catchFlashUntil: 0,
};

export const fishingActive = () => fishing.phase !== 'none';
export const fishingMinigameOpen = () => fishing.phase === 'reel';

/** 플레이어가 물가(호숫가·강가 잔교)에서 낚시할 수 있는 수면 칸을 찾는다 (바라보는 방향 우선) */
export function fishingSpot(): Pos | null {
  if (P.gone || G.dead || pMonster() || P.carryCorpse !== undefined || P.carryDowned !== undefined || P.jailedUntil > G.mins) return null;
  if (tile[I(P.x, P.y)] === LAKE) return null; // 헤엄치는 중에는 낚시하지 못한다
  const fx = P.x + (P.facing?.[0] ?? 0);
  const fy = P.y + (P.facing?.[1] ?? 0);
  if (fishable(fx, fy)) return [fx, fy];
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const wx = P.x + dx;
    const wy = P.y + dy;
    if (fishable(wx, wy)) return [wx, wy];
  }
  return null;
}

export function cancelFishing(quiet = false) {
  if (fishing.phase === 'reel') G.paused = false;
  if (fishing.phase !== 'none' && !quiet) log('낚싯대를 거두었다.');
  fishing.phase = 'none';
  fishing.hold = false;
  fishing.fish = null;
  fishing.treasure = null;
}

export function startFishing(): boolean {
  if (fishing.phase !== 'none') return false;
  const rod = bestRodOf(P);
  if (!rod) {
    log('낚싯대가 없다. [낚시꾼의 집]에서 낚싯대를 살 수 있다.');
    return false;
  }
  const spot = fishingSpot();
  if (!spot) {
    log('물가나 잔교 끝에 바짝 서서 수면을 바라봐야 낚싯대를 던질 수 있다.');
    return false;
  }
  // 무엇이 물릴지 모르니 새 종류를 담을 빈 칸이 있어야 던진다 (낚고 나서 못 챙기고 미끼만 버리지 않게)
  if (!hasFreeSlot(P.inv)) {
    log(`${BAG_FULL_MSG} 낚은 것을 담을 자리가 없다.`);
    return false;
  }
  // 기력이 모자라면 던지지 않는다 (낚고 나서 기력을 못 치르면 공짜로 낚게 된다)
  if (!canSpendStamina(P, WORK_COST.fish)) {
    spendStamina(WORK_COST.fish, '낚시');
    return false;
  }
  P.facing = [Math.sign(spot[0] - P.x), Math.sign(spot[1] - P.y)];
  const now = performance.now();
  fishing.phase = 'cast';
  fishing.water = spot;
  fishing.rod = rod;
  fishing.hasBait = rod.baitSlot && countItem(P.inv, 'bait') > 0;
  fishing.hasBobber = rod.tackleSlot && countItem(P.inv, 'trapBobber') > 0;
  fishing.castPower = 0.35;
  fishing.castDir = 1;
  fishing.startedAt = now;
  fishing.lastFrameAt = now;
  fishing.hold = false;
  return true;
}

function enterWaitPhase(now: number) {
  const baseWait = 1600 + Math.random() * 2400;
  const waitMs = fishing.hasBait ? baseWait * 0.55 : baseWait;
  fishing.phase = 'wait';
  fishing.waitUntil = now + waitMs;
  log(`물에 ${fishing.rod?.name ?? '낚싯대'} 찌를 던졌다.${fishing.hasBait ? ' (미끼 사용)' : ''}`);
}

function enterReelMinigame(now: number) {
  const rod = fishing.rod ?? bestRodOf(P);
  if (!rod) return cancelFishing(true);
  const picked = pickLakeCatch(rod, fishing.hasBait, fishing.castPower);
  if (!picked) {
    if (fishing.hasBait) removeItem(P.inv, 'bait', 1);
    receive(OLD_BOOT_ID, 1);
    fishing.phase = 'none';
    fishing.catchFlashUntil = now + 700;
    spendStamina(WORK_COST.fishMiss, '낚시');
    log('묵직한가 싶더니 낡은 장화 한 짝을 건져 올렸다…');
    return;
  }
  fishing.phase = 'reel';
  fishing.fish = picked;
  fishing.barY = 8;
  fishing.barVel = 0;
  fishing.fishY = 35 + Math.random() * 35;
  fishing.fishVel = 0;
  fishing.fishTarget = 40 + Math.random() * 40;
  fishing.fishTimer = 0.5;
  fishing.progress = 0.28;
  fishing.hold = false;
  fishing.lastFrameAt = now;
  fishing.treasure = Math.random() < 0.25 ? { y: 20 + Math.random() * 60, progress: 0, got: false } : null;
  G.paused = true;
}

/** 낚시 중 E / Space / 클릭 한 번 누름 처리 */
export function fishingTap(): boolean {
  if (fishing.phase === 'none') return false;
  const now = performance.now();
  if (fishing.phase === 'cast') {
    enterWaitPhase(now);
    return true;
  }
  if (fishing.phase === 'wait') {
    cancelFishing(false);
    return true;
  }
  if (fishing.phase === 'bite') {
    enterReelMinigame(now);
    return true;
  }
  return false;
}

export function setFishingHold(down: boolean) {
  if (fishing.phase === 'reel' || fishing.phase === 'cast') {
    fishing.hold = down;
    if (!down && fishing.phase === 'cast') enterWaitPhase(performance.now());
  }
}

function finishReel(success: boolean, now: number) {
  const f = fishing.fish;
  if (fishing.hasBait) removeItem(P.inv, 'bait', 1);
  if (fishing.hasBobber && Math.random() < 0.25) {
    removeItem(P.inv, 'trapBobber', 1);
    log('함정 찌가 물고기 힘을 버티다 낡아 부서졌다.');
  }
  G.paused = false;
  fishing.phase = 'none';
  fishing.hold = false;
  if (!success || !f) {
    spendStamina(WORK_COST.fishMiss, '낚시');
    log('아깝다! 물고기가 바늘을 털고 물속으로 달아났다.');
    return;
  }
  const size = f.minSize + Math.round(Math.random() * (f.maxSize - f.minSize));
  receive(f.id, 1);
  P.fishSkill = (P.fishSkill ?? 0) + 1;
  fishing.catchFlashUntil = now + 800;
  playSfx('coin');
  spendStamina(WORK_COST.fish, '낚시');
  let extra = '';
  if (fishing.treasure?.got) {
    const bonusMoney = 12 + Math.floor(Math.random() * 14);
    G.money += bonusMoney;
    receive('bait', 3);
    extra = ` 보물 상자에서 ${bonusMoney}닢과 미끼 3개도 건졌다!`;
  }
  log(`물에서 ${J(f.name, '을', '를')}(${size}cm) 낚았다!${extra}`);
}

/** 테스트나 시뮬레이션에서 낚시 결과를 바로 확정할 때 쓸 수 있는 어획 헬퍼 */
export function resolveFishCatchForTest(fish: FishSpec = FISH_TABLE[0]) {
  fishing.fish = fish;
  fishing.treasure = null;
  finishReel(true, performance.now());
}

/** 매 프레임 낚시 투척·입질·스타듀밸리 바 물리 업데이트 (main.ts update) */
export function tickFishing() {
  if (fishing.phase === 'none') return;
  const now = performance.now();
  const dt = Math.min(0.05, Math.max(0.001, (now - fishing.lastFrameAt) / 1000));
  fishing.lastFrameAt = now;

  if (fishing.phase === 'cast') {
    fishing.castPower += fishing.castDir * 1.4 * dt;
    if (fishing.castPower >= 1) { fishing.castPower = 1; fishing.castDir = -1; }
    if (fishing.castPower <= 0.15) { fishing.castPower = 0.15; fishing.castDir = 1; }
    if (!fishing.hold && now - fishing.startedAt >= 450) enterWaitPhase(now);
    return;
  }
  if (fishing.phase === 'wait') {
    if (now >= fishing.waitUntil) {
      fishing.phase = 'bite';
      fishing.biteUntil = now + 1500;
      log('찌가 쑥 가라앉았다! 지금 당장 당겨라! (E / Space / 클릭)');
    }
    return;
  }
  if (fishing.phase === 'bite') {
    if (now >= fishing.biteUntil) {
      log('타이밍을 놓쳤다. 물고기가 미끼만 뜯어먹고 사라졌다.');
      if (fishing.hasBait) removeItem(P.inv, 'bait', 1);
      fishing.phase = 'none';
    }
    return;
  }
  if (fishing.phase === 'reel' && fishing.fish && fishing.rod) {
    const barH = fishing.rod.barH;
    const maxY = 100 - barH;
    // 1. 초록 막대 가속/중력/바닥 바운스
    fishing.barVel += (fishing.hold ? 215 : -165) * dt;
    fishing.barVel = Math.max(-115, Math.min(115, fishing.barVel));
    fishing.barY += fishing.barVel * dt;
    if (fishing.barY <= 0) {
      fishing.barY = 0;
      fishing.barVel = Math.max(0, -fishing.barVel * 0.35);
    } else if (fishing.barY >= maxY) {
      fishing.barY = maxY;
      fishing.barVel = Math.min(0, -fishing.barVel * 0.25);
    }
    // 2. 물고기 패턴 이동
    const diff = fishing.fish.diff;
    fishing.fishTimer -= dt;
    if (fishing.fishTimer <= 0) {
      const p = fishing.fish.pattern;
      fishing.fishTimer = p === 'dart' ? 0.38 + Math.random() * 0.55 : 0.65 + Math.random() * 0.9;
      if (p === 'sinker') fishing.fishTarget = 5 + Math.random() * 65;
      else if (p === 'floater') fishing.fishTarget = 30 + Math.random() * 65;
      else fishing.fishTarget = 5 + Math.random() * 90;
    }
    const maxSpd = 15 + diff * 9;
    const dir = fishing.fishTarget - fishing.fishY;
    const accel = (fishing.fish.pattern === 'dart' ? 4.2 : 2.8) * maxSpd;
    fishing.fishVel += Math.sign(dir) * Math.min(Math.abs(dir) * 8, accel * dt);
    fishing.fishVel *= Math.pow(0.22, dt);
    fishing.fishVel = Math.max(-maxSpd, Math.min(maxSpd, fishing.fishVel));
    fishing.fishY = Math.max(4, Math.min(96, fishing.fishY + fishing.fishVel * dt));
    // 3. 겹침 판정 & 게이지 증감
    const insideBar = fishing.fishY >= fishing.barY - 3 && fishing.fishY <= fishing.barY + barH + 3;
    const drain = 0.15 * (fishing.hasBobber ? 0.6 : 1);
    fishing.progress += (insideBar ? 0.26 : -drain) * dt;
    if (fishing.treasure && !fishing.treasure.got) {
      const trHit = fishing.treasure.y >= fishing.barY - 3 && fishing.treasure.y <= fishing.barY + barH + 3;
      fishing.treasure.progress = Math.max(0, fishing.treasure.progress + (trHit ? 0.42 : -0.1) * dt);
      if (fishing.treasure.progress >= 1) fishing.treasure.got = true;
    }
    if (fishing.progress >= 1) finishReel(true, now);
    else if (fishing.progress <= 0) finishReel(false, now);
  }
}
