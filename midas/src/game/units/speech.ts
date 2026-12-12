import type { Npc, Player, Pos } from '../core/types';
import { I, bidA } from '../map/map';
import { cheb } from '../map/path';
import { chatPartner } from './chat';

export const CARE_RANGE = 3;

/** 시작 시각이 없는 옛 대사는 이미 시작한 것으로 본다. */
export function activeSpeech(n: Pick<Npc, 'speech'>, now: number) {
  const speech = n.speech;
  return speech && now >= (speech.at ?? -Infinity) && now < speech.until ? speech : undefined;
}

/** 주인공에게 건넨 말의 표시 방향. 주민의 실제 시야나 일과는 바꾸지 않는다. */
export function playerRemarkFacing(n: Npc, listener: Pick<Player, 'x' | 'y' | 'gone'>, now: number): Pos | undefined {
  if (listener.gone || activeSpeech(n, now)?.kind !== 'remark' || chatPartner(n)) return undefined;
  if (cheb(n, listener) > CARE_RANGE || bidA[I(n.x, n.y)] !== bidA[I(listener.x, listener.y)]) return undefined;
  return [Math.sign(listener.x - n.x), Math.sign(listener.y - n.y)];
}
