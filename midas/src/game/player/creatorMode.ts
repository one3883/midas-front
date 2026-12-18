// 제작자 모드: 시작 창의 [제작자 모드] 버튼으로 켠다. 만든 사람이 이야기를 빨리 훑어보는 용도다.
// 켜면 돈 10만 닢으로 시작하고, 걷기 3배·공격력 10배·무적이 된다. 켜지 않은 판에는 아무 영향이 없다.
// 켠 판은 P.creator로 저장에 남아, 불러와도 이어진다.
// 가구(player/placeables.ts PLACEABLES)는 제작법·재료 없이 하나씩 늘 가방에 채워 두어, 몇 개든 바로 놓아 볼 수 있다.
// 놓는 자리 규칙(내 집 안·둘레, 용광로는 바깥)은 그대로다.

import { G } from '../core/state';
import { PARTS } from '../units/body';
import { addItem, countItem } from './inventory';
import { PLACEABLES } from './placeables';
import { P } from './player';

export const CREATOR = { money: 100_000, speed: 3, attack: 10 } as const;

export const creatorOn = () => P.creator === true;

/** 켠다. 이미 켜져 있으면 돈을 다시 주지 않는다 */
export function enterCreatorMode() {
  if (creatorOn()) return;
  P.creator = true;
  G.money = CREATOR.money;
}

/**
 * 가구마다 가방에 하나도 없으면 하나를 채운다 (세계 턴마다, world.ts).
 * 시작 창에서 켠 뒤 프롤로그가 가방을 새로 꾸려도, 하나를 놓아 비어도 다음 턴에 다시 생긴다. 가방이 차면 채우지 않는다
 */
export function creatorStockFurniture() {
  if (!creatorOn()) return;
  for (const kind of Object.keys(PLACEABLES)) if (countItem(P.inv, kind) < 1) addItem(P.inv, kind, 1);
}

/** 걸음 시간에 곱하는 값 */
export const creatorStepMul = () => (creatorOn() ? 1 / CREATOR.speed : 1);
/** 주인공 공격 피해에 곱하는 값 */
export const creatorAttackMul = () => (creatorOn() ? CREATOR.attack : 1);

/** 죽을 일이 생겼을 때: 굶주림을 지우고, 잃지 않은 부위와 머리·몸통을 다 채운다 */
export function creatorRevive() {
  P.hunger = 0;
  for (const [k] of PARTS) if (P.body[k].hp > 0 || k === '머리' || k === '몸통') P.body[k].hp = P.body[k].max;
}
