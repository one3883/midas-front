// 제작자 모드: 게임 주소 끝에 ?creator를 붙여 열면 켜진다 (main.ts). 만든 사람이 이야기를 빨리 훑어보는 용도다.
// 켜면 돈 10만 닢으로 시작하고, 걷기 3배·공격력 10배·무적이 된다. 켜지 않은 판에는 아무 영향이 없다.
// 켠 판은 P.creator로 저장에 남아, 불러와도 이어진다.
// 가구(player/placeables.ts PLACEABLES)는 제작법·재료 없이 하나씩 늘 가방에 채워 두어, 몇 개든 바로 놓아 볼 수 있다.
// 놓는 자리 규칙(내 집 안·둘레, 용광로는 바깥)은 그대로다.

//
// 테스트 판: 오프닝이 끝난 화면에서 [테스트]를 누르면 켜진다 (ui/opening.ts, main.ts). 제작자 모드와 따로다.
// 첫날 도적이 나오지 않고, 남의 집과 닫힌 가게에 아무 때나 들어가도 막히거나 쫓겨나지 않는다. 돈·힘은 보통 판과 같다. P.tester로 저장에 남는다.

import { G } from '../core/state';
import type { Pos } from '../core/types';
import { I, MANOR_DUNGEON, dynamicWarps, lordH, moatCells, moatShoreT, warpIn, warpOut } from '../map/map';
import { PARTS } from '../units/body';
import { addItem, countItem } from './inventory';
import { PLACEABLES } from './placeables';
import { P } from './player';

export const CREATOR = { money: 100_000, speed: 3, attack: 10 } as const;

export const creatorOn = () => P.creator === true;

/** 오프닝 뒤 [테스트]로 시작한 판인가 */
export const testOn = () => P.tester === true;

/** 5장을 연 바로 뒤에 켠다 (main.ts). 첫날 도적이 기다리지 않으면 반 친구가 혼자 걸어서 찾아온다 (prologue/classmate.ts visitTurn) */
export function enterTestMode() {
  P.tester = true;
  P.ch6Ambush = 'done';
}

/** 켠다. 이미 켜져 있으면 돈을 다시 주지 않는다 */
export function enterCreatorMode() {
  if (creatorOn()) return;
  P.creator = true;
  G.money = CREATOR.money;
  openCreatorDungeon();
}

/** 제작자 모드에서만 여는 영주 저택 지하 입구: 마을 회관 문에서 가장 가까운, 바로 위가 해자 물인 물가 칸.
 *  여기서 위(물 쪽)로 가면 던전 출구로 내려가고, 던전 출구에서 아래로 가면 여기로 나온다.
 *  던전은 아직 만드는 중이라(docs/manor-dungeon-request.md 1단계) 보통 판에서는 들어갈 길이 없다 */
export function creatorDungeonDoor(): Pos | null {
  const [lx, ly] = lordH.door;
  let best: Pos | null = null, bestD = Infinity;
  for (const [x, y] of moatShoreT) {
    if (!moatCells.has(I(x, y - 1))) continue;
    const d = (x - lx) ** 2 + (y - ly) ** 2;
    if (d < bestD) { bestD = d; best = [x, y]; }
  }
  return best;
}

/** 제작자 모드면 해자 물가와 던전 출구를 짝 문으로 잇는다. 게임 중에 이은 문(dynamicWarps)은
 *  새 게임·불러오기 때 지워지므로, 켤 때와 불러온 뒤(save.ts)에 부른다 */
export function openCreatorDungeon() {
  const door = creatorDungeonDoor();
  if (!creatorOn() || !MANOR_DUNGEON || !door) return;
  const exit = MANOR_DUNGEON.exit;
  warpIn.set(I(...door), exit);
  warpOut.set(I(...exit), door);
  dynamicWarps.add(I(...door));
  dynamicWarps.add(I(...exit));
}

/**
 * 가구마다 가방에 하나도 없으면 하나를 채운다 (세계 턴마다, world.ts).
 * 게임을 열며 켠 뒤 5장 시작이 가방을 새로 꾸려도, 하나를 놓아 비어도 다음 턴에 다시 생긴다. 가방이 차면 채우지 않는다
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
