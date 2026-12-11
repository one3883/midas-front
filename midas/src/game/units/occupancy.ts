// 사람끼리 한 칸에 겹치지 않게: 칸에 누가 서 있는지 묻는다 (NPC 걸음 units/npcAI.ts stepTo, 주인공 걸음 player/actions.ts move)
import { G } from '../core/state';
import type { Npc } from '../core/types';
import { P } from '../player/player';

/** (x, y)에 서 있는 NPC. except는 빼고 본다 */
export function npcAt(x: number, y: number, except?: Npc): Npc | null {
  for (const n of G.npcs) if (n !== except && n.x === x && n.y === y) return n;
  return null;
}

/** 주인공이 (x, y)에 서 있나 (관찰 모드·죽은 뒤에는 자리를 차지하지 않는다) */
export const playerAt = (x: number, y: number) => !P.gone && !G.dead && P.x === x && P.y === y;
