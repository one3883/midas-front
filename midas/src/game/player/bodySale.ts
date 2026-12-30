import { G } from '../core/state';
import type { Npc } from '../core/types';
import { I, bidA, generalStore, lordH } from '../map/map';
import { noteLimbLoss } from '../units/limbStory';
import { P, pMonster } from './player';
import { LEG_PARTS } from './limbs';

export const BODY_SALE_PRICE = 150;
export const BODY_SALE_PARTS = ['왼팔', '왼다리', '오른다리'] as const;
type SalePart = typeof BODY_SALE_PARTS[number];

/** 가게 안에서 잡화점 식구를 만난 숨어 사는 금광인에게만 여는 거래다. */
export function bodySaleOffered(keeper: Npc): boolean {
  return P.fugitive && (P.story === 'ch6' || P.story === 'main') && P.mat === '금' && !pMonster() && !P.gone && !G.dead
    && keeper.home === generalStore && bidA[I(keeper.x, keeper.y)] === generalStore.id
    && bidA[I(P.x, P.y)] === generalStore.id;
}

export function bodySaleIssue(keeper: Npc, part: SalePart): string | undefined {
  if (!bodySaleOffered(keeper) || !BODY_SALE_PARTS.includes(part)) return '[임시] 여기서는 이 부위를 팔 수 없다';
  if (P.body[part].hp <= 0 || P.body.trans[part]) return '[임시] 이미 잃었거나 굳은 부위는 팔 수 없다';
  if (part !== '왼팔' && LEG_PARTS.some((leg) => P.body[leg].hp <= 0)) return '[임시] 남은 다리는 팔 수 없다';
  if (lordH.money < BODY_SALE_PRICE) return '[임시] 지금은 몸값을 치를 돈이 없어 살 수 없다';
}

/** 확인한 부위만 금으로 굳혀 떼어 낸 결과를 한 번에 반영한다. 온몸과 마찬가지로 잡화점은 자리만 내고 값은 영주가 치른다 (village/relicTrade.ts lordBuys). */
export function sellBodyPart(keeper: Npc, part: SalePart): string | undefined {
  const issue = bodySaleIssue(keeper, part);
  if (issue) return issue;
  P.body[part].hp = 0;
  P.body.trans[part] = false;
  noteLimbLoss(P.body, part, { how: 'sale', mat: '금' });
  lordH.money -= BODY_SALE_PRICE;
  lordH.dailySpent = (lordH.dailySpent ?? 0) + BODY_SALE_PRICE;
  G.money += BODY_SALE_PRICE;
}
