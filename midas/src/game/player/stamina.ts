// 기력: 주인공이 하루에 할 수 있는 양을 막는다 (스타듀식).
//
// - 일(품삯), 공격, 변환에 기력이 든다. 걷기와 말 걸기는 공짜다
// - 팔을 잃었거나 1단계로 굳은 팔이 있으면 손일에 기력이 더 든다 (잃은 몸은 인생에 남는다)
// - 기력이 0이면 손일을 못 하고, 걸음이 무거워진다 (한 걸음에 시간이 두 배)
// - 집에서 잠을 자면 다음 날 아침 6시까지 시간이 흐르고 기력이 찬다. 늦게 잘수록, 굶었을수록, 겨울에 보온석이 없을수록 덜 찬다
// - 새벽 2시까지 안 자면 그 자리에서 쓰러진다. 누군가 집에 데려다 놓지만 주머니가 가벼워지고 기력이 반만 찬다
// - 저녁밥을 먹으면 조금 찬다 (needs.ts)

import { G } from '../core/state';
import { dayOf, hourOf, seasonOf } from '../core/time';
import { dropCarriedCorpse } from '../map/corpses';
import { bidA, I, indoor } from '../map/map';
import { render } from '../render/render';
import { log } from '../ui/log';
import { handCost, trySpendStamina } from '../rules/stamina';
import { sleepRunning, startSleepRun } from './sleepRun';
import { armFullLoss, FULL_PER_STAMINA, syncFullBandLog } from './hunger';
import { staminaCap } from './limbLoss';
import { P, pMonster } from './player';
import { hiding } from '../prologue/ch6';
import { flashback } from '../prologue/ch1';

export const MAX_STAMINA = 100;

/** 기력이 바닥났는지 (0) */
export const exhausted = () => P.stamina <= 0;

/**
 * 손일에 기력을 쓴다. 모자라면 쓰지 않고 false.
 * what = 무엇을 하려다 못 했는지 (기록에 남긴다. 하루에 한 번만)
 */
export function spendStamina(n: number, what: string): boolean {
  const result = trySpendStamina(P, n, what);
  if (result.message) log(result.message);
  if (result.ok) syncFullBandLog();
  return result.ok;
}

/** 모자라도 쓴다 (싸움·변환처럼 멈출 수 없는 일). 0 아래로는 안 내려간다 */
export function drainStamina(n: number) {
  const cost = handCost(P, n);
  P.stamina = Math.max(0, P.stamina - cost);
  if (!P.arm) P.full = Math.max(0, P.full - cost * FULL_PER_STAMINA);
  syncFullBandLog();
}

/** 기력을 채운다 (최대를 넘지 않는다) */
export function gainStamina(n: number, msg: string) {
  P.stamina = Math.max(P.stamina, Math.min(staminaCap(P), P.stamina + n));
  if (msg) log(msg);
}

/** 집 안에 있는지 */
const atHome = () => indoor(P.x, P.y) && bidA[I(P.x, P.y)] === P.home.id;

/** 집에서는 정오 전이나 저녁 6시부터 잘 수 있다. 기력이 낮으면 오후에도 잔다. */
export function canSleep(): boolean {
  if (sleepRunning() || G.dead || G.paused || G.monthRun || flashback() || P.gone || pMonster() || (P.fugitive && !hiding()) || P.jailedUntil > G.mins) return false;
  const h = hourOf();
  return atHome() && (h >= 18 || h < 12 || P.stamina <= 20);
}

/** 자정 뒤 새벽에는 당일 아침, 그 밖에는 이튿날 아침까지 잔다. */
const morningAt = () => (dayOf() + (hourOf() < 6 ? 0 : 1)) * 1440 + 6 * 60;

/**
 * 아침 6시까지 시간을 흘린다. 중간에 싸움이 붙거나 죽으면 멈춘다.
 * 한 프레임에 다 돌리면 화면이 몇 초 얼어서, 여러 프레임에 나눠 돌린다(player/sleepRun.ts).
 * done(아침을 맞았는지, 허기로 깼는지)은 잠이 끊기거나 아침에 닿으면 불린다
 */
export function sleepUntilMorning(done: (ok: boolean, hungry: boolean) => void) {
  G.sleeping = true;
  const wakeAt = morningAt();
  startSleepRun(
    () => !G.sleeping || G.mins >= wakeAt,
    (ok) => {
      const morning = G.mins >= wakeAt;
      const hungry = ok && !G.sleeping && !morning;
      G.sleeping = false;
      done(ok && morning, hungry);
    },
  );
}

/** 깼을 때 기력이 얼마나 차는지. 늦게 잘수록, 배가 고팠을수록, 겨울에 보온석이 없을수록 덜 찬다 */
function restAmount(bedHour: number, bedFull: number, wakeDay: number): { amt: number; why: string[] } {
  let amt = staminaCap(P);
  const why: string[] = [];
  if (bedHour >= 0 && bedHour < 6) {
    amt -= 25;
    why.push('늦게 잤다');
  }
  if (bedFull < 30) {
    amt -= 25;
    why.push('배가 고팠다');
  }
  if (seasonOf(wakeDay) === '겨울' && P.home.noStone) {
    amt -= 25;
    why.push('보온석 없이 추웠다');
  }
  return { amt: Math.max(20, amt), why };
}

/** 잠자기 (화면 아래 '잠자기' 버튼) */
export function sleep() {
  if (!canSleep()) return;
  if (P.carryCorpse !== undefined || P.carryDowned !== undefined) {
    log(P.carryDowned !== undefined ? '사람을 업은 채로 잠들 수 없다. 먼저 내려놓자.' : '시신을 든 채로 잠들 수 없다. 먼저 내려놓자.');
    return;
  }
  const start = G.mins;
  const wakeAt = morningAt();
  const duration = wakeAt - start;
  // 시계가 홀수 분에서 시작한 저장도 2분 턴을 끝까지 돌고 깬다.
  if (P.arm && P.full <= armFullLoss(Math.ceil(duration / 2) * 2)) {
    log('이대로 자면 아침이 오기 전에 오른팔에게 먹힌다. 먼저 먹어야 한다.');
    return;
  }
  const bedHour = hourOf();
  const bedFull = P.full;
  const bedStamina = P.stamina;
  const savedRest = P.sleepRest?.wakeAt === wakeAt ? P.sleepRest : undefined;
  P.sleepRest = savedRest;
  const bd = P.home.beds?.[1] ?? P.home.floors[0];
  P.x = bd[0];
  P.y = bd[1];
  log('잠자리에 든다.');
  sleepUntilMorning((ok, hungry) => {
    if (!ok && !hungry) {
      if (!G.dead) log('잠결에 무언가 다가왔다. 눈을 떴다.');
      render();
      return;
    }
    const { amt, why } = restAmount(bedHour, bedFull, Math.floor(wakeAt / 1440));
    if (hungry || savedRest) {
      const rest = savedRest ?? { wakeAt, duration, slept: 0, target: amt, needed: Math.max(0, amt - bedStamina), why };
      const recoveryAt = (slept: number) => Math.floor(rest.needed * slept / rest.duration);
      const before = recoveryAt(rest.slept);
      rest.slept = Math.min(rest.duration, rest.slept + G.mins - start);
      gainStamina(Math.max(0, Math.min(rest.target - P.stamina, recoveryAt(rest.slept) - before)), '');
      P.sleepRest = hungry ? rest : undefined;
    } else P.stamina = Math.max(P.stamina, amt);
    if (hungry) log('허기에 잠이 깼다. 잔 만큼은 기력이 돌아왔다.');
    else {
      const reasons = savedRest?.why ?? why;
      log(reasons.length ? `아침이다. ${reasons.join(', ')}. 기력이 다 차지 않았다.` : '아침이다. 개운하다.');
    }
    render();
  });
}

/**
 * 새벽 2·3·4시까지 안 자고 있으면 수면 부족으로 매시간 기력이 빠진다 (집으로 강제 워프하지 않음).
 * (매 턴 needs.ts에서 부른다)
 */
export function tickStamina(_h: number, t: number) {
  if (G.sleeping || G.monthRun) return;
  if (t !== 2 * 60 && t !== 3 * 60 && t !== 4 * 60) return;
  if (P.gone || pMonster() || (P.fugitive && !hiding()) || P.jailedUntil > G.mins) return;
  drainStamina(6);
  if (t === 2 * 60) log('밤이 깊어 눈꺼풀이 무겁다. 자지 않고 버틸수록 기력이 더 빠진다.');
}

/** 쓰러짐 호출 호환용: 강제 귀가 없이 기력 소모만 남긴다 */
export function passOut() {
  dropCarriedCorpse(true);
  drainStamina(10);
  log('밤샘 피로가 몰려온다.');
}
