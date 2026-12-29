// 제작자 모드: 게임 주소 끝에 ?creator를 붙여 열면 켜진다 (main.ts). 만든 사람이 이야기를 빨리 훑어보는 용도다.
// 켜면 돈 10만 닢으로 시작하고, 걷기 3배·공격력 10배·무적이 된다. 켜지 않은 판에는 아무 영향이 없다.
// 켠 판은 P.creator로 저장에 남아, 불러와도 이어진다.
// 가구(player/placeables.ts PLACEABLES)는 제작법·재료 없이 하나씩 늘 가방에 채워 두어, 몇 개든 바로 놓아 볼 수 있다.
// 놓는 자리 규칙(내 집 안·둘레, 용광로는 바깥)은 그대로다.

//
// 테스트 판: 오프닝이 끝난 화면에서 [테스트]를 누르면 켜진다 (ui/opening.ts, main.ts). 제작자 모드와 따로다.
// 첫날 도적이 나오지 않고, 남의 집과 닫힌 가게에 아무 때나 들어가도 막히거나 쫓겨나지 않는다. 돈·힘은 보통 판과 같다. P.tester로 저장에 남는다.

import { G } from '../core/state';
import { GAME_RELICS, receiveGameRelic, wearGameRelic } from '../rules/gameRelics';
import { GRADES } from '../codex/entry';
import { lordH } from '../map/map';
import { PARTS } from '../units/body';
import { PLAYER_ID } from '../units/thoughts';
import { addItem, countItem } from './inventory';
import { PLACEABLES } from './placeables';
import { P } from './player';

/** 테스트 판이 쥐여 주는 유물의 번호. 주민과 사무엘의 어머니(-100)를 피한다 */
const TEST_RELIC_ID = -200;
export const CREATOR = { money: 100_000, speed: 3, attack: 10 } as const;

export const creatorOn = () => P.creator === true;

/** 오프닝 뒤 [테스트]로 시작한 판인가 */
export const testOn = () => P.tester === true;

/** 5장을 연 바로 뒤에 켠다 (main.ts). 첫날 도적이 기다리지 않으면 반 친구가 혼자 걸어서 찾아온다 (prologue/classmate.ts visitTurn) */
export function enterTestMode() {
  if (P.tester) return;
  P.tester = true;
  P.ch6Ambush = 'done';
  for (const grade of GRADES) {
    for (const r of GAME_RELICS.filter((ornament) => ornament.grade === grade && ornament.gear).slice(0, 3)) receiveGameRelic(P, r.id);
  }
  for (const r of GAME_RELICS) if (r.skill || r.daily || r.weapon) receiveGameRelic(P, r.id);
  P.firstLadder = 1;
  // 온몸으로 만든 유물 넷: 역할과 기벽을 하나씩 본다 (docs/relic-economy-plan.md 3단계)
  const upper = G.npcs.filter((n) => n.home === lordH).map((n) => n.id);
  const heroes = GAME_RELICS.filter((r) => r.grade === '영웅' && r.gear && !P.relicBag?.includes(r.id) && !G.familyRelics.some((x) => x.relicId === r.id));
  ([['sword', 'ambitious'], ['shield', 'loyal'], ['bow', 'cautious'], ['scythe', 'grudge']] as const).forEach(([form, habit], i) => {
    receiveGameRelic(P, heroes[i].id);
    G.familyRelics.push({
      origin: { id: TEST_RELIC_ID - i, name: '이름 모를 사람', day: 0 }, homeId: P.home.id, grade: '영웅', form, habit, relicId: heroes[i].id,
      relation: habit === 'grudge' ? { kind: 'grudge', targets: upper } : undefined, grudges: upper, grievance: 'blocked', silentKin: [], protectedKin: [],
      state: { kind: 'held', makerId: PLAYER_ID, holderId: PLAYER_ID },
    });
  });
  P.relicBag?.filter((id) => GAME_RELICS.find((r) => r.id === id)?.gear).slice(0, 2)
    .forEach((id, slot) => wearGameRelic(P, id, slot));
}

/** 켠다. 이미 켜져 있으면 돈을 다시 주지 않는다 */
export function enterCreatorMode() {
  if (creatorOn()) return;
  P.creator = true;
  G.money = CREATOR.money;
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
