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
import { bidA, I, indoor } from '../map/map';
import { render } from '../render/render';
import { log } from '../ui/log';
import { lostParts } from '../units/body';
import { stepWorld } from '../world';
import { P, pMonster } from './player';
import { hiding } from '../prologue/ch6';
import { flashback } from '../prologue/ch1';

export const MAX_STAMINA = 100;

/** 손일이 얼마나 더 드는지: 잃었거나 굳은 팔 하나마다 1.5배 */
function handCost(n: number): number {
  const lost = lostParts(P.body);
  let bad = 0;
  for (const arm of ['왼팔', '오른팔'] as const) if (lost.includes(arm) || P.body.trans[arm]) bad++;
  return Math.round(n * (bad === 0 ? 1 : bad === 1 ? 1.5 : 2.25));
}

/** 기력이 바닥났는지 (0) */
export const exhausted = () => P.stamina <= 0;

/**
 * 손일에 기력을 쓴다. 모자라면 쓰지 않고 false.
 * what = 무엇을 하려다 못 했는지 (기록에 남긴다. 하루에 한 번만)
 */
export function spendStamina(n: number, what: string): boolean {
  const cost = handCost(n);
  if (P.stamina < cost) {
    if (P.tiredLogDay !== dayOf()) {
      P.tiredLogDay = dayOf();
      log(`기력이 바닥났다. 더는 ${what}을 할 수 없다. 집에 가서 자야 한다.`);
    }
    return false;
  }
  P.stamina -= cost;
  if (P.stamina <= 20 && P.stamina + cost > 20) log('팔다리가 무겁다. 기력이 얼마 남지 않았다.');
  return true;
}

/** 모자라도 쓴다 (싸움·변환처럼 멈출 수 없는 일). 0 아래로는 안 내려간다 */
export function drainStamina(n: number) {
  P.stamina = Math.max(0, P.stamina - handCost(n));
}

/** 기력을 채운다 (최대를 넘지 않는다) */
export function gainStamina(n: number, msg: string) {
  P.stamina = Math.min(P.maxStamina, P.stamina + n);
  if (msg) log(msg);
}

/** 집 안에 있는지 */
const atHome = () => indoor(P.x, P.y) && bidA[I(P.x, P.y)] === P.home.id;

/** 집에서는 정오 전이나 저녁 6시부터 잘 수 있다. 기력이 낮으면 오후에도 잔다. */
export function canSleep(): boolean {
  if (G.dead || G.paused || G.monthRun || flashback() || P.gone || pMonster() || (P.fugitive && !hiding()) || P.jailedUntil > G.mins) return false;
  const h = hourOf();
  return atHome() && (h >= 18 || h < 12 || P.stamina <= 20);
}

/**
 * 아침 6시까지 시간을 흘린다. 중간에 싸움이 붙거나 죽으면 멈춘다.
 * 돌아오는 값: 무사히 아침을 맞았는지
 */
function sleepUntilMorning(): boolean {
  G.sleeping = true;
  const start = dayOf();
  const wakeDay = hourOf() < 6 ? start : start + 1;
  for (let k = 0; k < 1000; k++) {
    if (G.dead || G.paused) break;
    if (dayOf() >= wakeDay && hourOf() >= 6) break;
    stepWorld();
  }
  G.sleeping = false;
  return !G.dead && !G.paused;
}

/** 깼을 때 기력이 얼마나 차는지. 늦게 잘수록, 굶었을수록, 겨울에 보온석이 없을수록 덜 찬다 */
function restAmount(bedHour: number): { amt: number; why: string[] } {
  let amt = P.maxStamina;
  const why: string[] = [];
  if (bedHour >= 0 && bedHour < 6) {
    amt -= 25;
    why.push('늦게 잤다');
  }
  if (P.hunger >= 1) {
    amt -= 25;
    why.push('배가 고팠다');
  }
  if (seasonOf(dayOf()) === '겨울' && P.home.noStone) {
    amt -= 25;
    why.push('보온석 없이 추웠다');
  }
  return { amt: Math.max(20, amt), why };
}

/** 잠자기 (화면 아래 '잠자기' 버튼) */
export function sleep() {
  if (!canSleep()) return;
  const bedHour = hourOf();
  const bd = P.home.beds?.[1] ?? P.home.floors[0];
  P.x = bd[0];
  P.y = bd[1];
  log('잠자리에 든다.');
  if (!sleepUntilMorning()) {
    if (!G.dead) log('잠결에 무언가 다가왔다. 눈을 떴다.');
    render();
    return;
  }
  const { amt, why } = restAmount(bedHour);
  P.stamina = Math.max(P.stamina, amt);
  log(why.length ? `아침이다. ${why.join(', ')}. 기력이 다 차지 않았다.` : '아침이다. 개운하다.');
  render();
}

/**
 * 새벽 2시까지 안 자고 있으면 쓰러진다 (매 턴 needs.ts에서 부른다).
 * 여기서 바로 시간을 흘리면 stepWorld 안에서 stepWorld를 부르게 되므로,
 * 표시만 해 두고 다음 stepWorld 맨 앞에서 passOut()을 부른다 (world.ts)
 */
export function tickStamina(_h: number, t: number) {
  if (G.sleeping || G.monthRun || t !== 2 * 60) return;
  if (P.gone || pMonster() || (P.fugitive && !hiding()) || P.jailedUntil > G.mins) return;
  G.passOut = true;
}

/** 쓰러짐: 누군가 집에 데려다 놓는다. 그동안 주머니에서 몇 냥이 사라진다 */
export function passOut() {
  const lost = Math.min(G.money, Math.max(1, Math.floor(G.money * 0.1)));
  G.money -= lost;
  const bd = P.home.beds?.[1] ?? P.home.floors[0];
  P.x = bd[0];
  P.y = bd[1];
  log(`눈앞이 캄캄해진다. 그 자리에 쓰러졌다.${lost ? ` 누군가 너를 집에 데려다 놓았다. 주머니에서 ${lost}냥이 비었다.` : ' 누군가 너를 집에 데려다 놓았다.'}`);
  if (!sleepUntilMorning()) return;
  P.stamina = Math.max(P.stamina, Math.round(P.maxStamina / 2));
  log('아침이다. 몸이 천근만근이다. 기력이 반밖에 차지 않았다.');
}
