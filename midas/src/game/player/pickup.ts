// 주인공 가방에 물건 넣기. 가방이 차서 못 넣으면 기록창에 한 줄 남긴다 (칸 규칙은 player/inventory.ts).
// 돈을 치르거나 대상을 써 버리는 일(사기·캐기·거두기)은 hasRoom으로 먼저 막고, 이것은 막을 수 없는 보상·전리품에 쓴다.

import { J } from '../core/korean';
import { log } from '../ui/log';
import { ITEM_NAMES, addItem } from './inventory';
import { P } from './player';

export function receive(id: string, n = 1): boolean {
  if (addItem(P.inv, id, n)) return true;
  log(`가방이 가득 차서 ${J(ITEM_NAMES[id] ?? id, '을', '를')} 챙기지 못했다.`);
  return false;
}
