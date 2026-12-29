// 다른 모듈이 채우는 이음새. 장면 둘은 player/actions.ts, 유물 넘기기는 village/relicTrade.ts가 채운다.
// village가 player/actions를 import하면 모듈이 돌고, 다른 마을 모듈에 두어도 불러오는 차례에 따라 아직 없는 값을 채우게 되어 따로 둔다
import type { Npc } from '../core/types';

/** 이웃이 도움을 청하는 장면 (village/plea.ts, npcCare.ts) */
export const pleaScene: { open?: (n: Npc) => void } = {};
/** 주인공에게 값을 요구하는 장면 (village/wants.ts) */
export const dueScene: { open?: (n: Npc) => void } = {};
/** 떠나거나 죽은 사람이 지니던 유물을 넘긴다 (units/people.ts removeNpc가 부른다) */
export const relicHook: { onGone?: (n: Npc) => void } = {};
