// 첫 유물 무기 안내 (2027-01-02 사용자 결정, prologue.md "튜토리얼 7단계").
// 보통 무기는 뒤틀린 자의 재질 갑옷에 거의 안 박힌다. 그래서 길잡이를 마친 주인공이 굳은 몸을 가졌으면(들고 있든 내려놓았든) 대장간에 맡기라고 목표 장부에 적는다.
//   - 처음 만드는 유물 무기는 대장장이가 가공비를 받지 않는다 (village/relicTrade.ts feeFor).
//   - 파는 것을 막지 않는다. 몸이 없으면 목표도 없고, 나중에 다른 몸을 얻으면 다시 나온다.
//   - 저장에 남는 것은 무기를 한 번 만들었다는 P.forgedArm뿐이다 (village/relicTrade.ts forgeForPlayer).
import { P } from '../player/player';
import { armsOf } from '../rules/relicArms';
import type { JournalGoal } from '../ui/objective';
import { hasArmBody } from '../village/relicTrade';

export function firstArmEntry(): JournalGoal | null {
  if (P.tutorial !== 'done' || P.forgedArm || armsOf(P).length || !hasArmBody()) return null;
  return {
    id: 'firstArm', title: '[임시] 첫 유물 무기 만들기',
    next: '[임시] 굳은 몸을 대장간에 맡겨 유물 무기를 만든다 (첫 무기는 가공비가 없다)',
    detail: '[임시] 뒤틀린 자의 재질 갑옷에는 보통 무기가 거의 안 박힌다. 유물 무기는 가방의 [장비]에서 끼우거나 동료에게 줄 수 있다.',
  };
}
