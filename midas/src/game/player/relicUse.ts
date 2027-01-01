import { J } from '../core/korean';
import { dayOf } from '../core/time';
import { gameRelic, SCYTHE } from '../rules/gameRelics';
import { carriesHalfWear, relicAwake, relicDur, RELIC_ARM_WEAR, RELIC_MAX, wearAfter } from '../rules/relicWear';
import { armDur, armsOf, relicArmName } from '../rules/relicArms';
import { payLadder } from '../combat/firstLadder';
import { log } from '../ui/log';
import { P } from './player';

interface Owner { relicUseDay?: Record<string, number> }

/** 화면에 적는 내구도. 가방의 유물 가운데 닳는 것은 갈증의 낫뿐이다 */
export const relicDurLabel = (id: string) => (id === SCYTHE ? `내구도 ${relicDur(P, id)}/${RELIC_MAX}` : '');
/** 주인공이 지닌 것 가운데 닳은 유물 무기 */
export const wornOutRelics = (): { id: string; icon: string; name: string; dur: number }[] => [
  ...armsOf(P).map((a) => ({ id: a.key, icon: a.of, name: relicArmName(a), dur: armDur(a) })),
  ...(P.relicBag?.includes(SCYTHE) ? [{ id: SCYTHE, icon: SCYTHE, name: gameRelic(SCYTHE)!.name, dur: relicDur(P, SCYTHE) }] : []),
].filter((r) => r.dur < RELIC_MAX);

/** 주인공이 싸움에서 쓴 유물의 값을 치른다: 첫 번째 사다리는 기력을 깎고, 갈증의 낫은 닳는다. 나머지는 한 싸움이나 하루에 한 번이라 더 치를 것이 없다 */
export function spendRelic(id: string, uses = 1) {
  if (id === 'firstLadder') for (let i = 0; i < uses; i++) payLadder();
  if (id === SCYTHE) {
    if (!uses || !relicAwake(P, id)) return;
    const dur = wearAfter(relicDur(P, id), uses, RELIC_ARM_WEAR, P.scytheHalfWear);
    (P.relicDur ??= {})[id] = dur;
    P.scytheHalfWear = dur ? carriesHalfWear(uses, P.scytheHalfWear) : undefined;
    if (!dur) log(asleepText(gameRelic(id)!.name));
  }
}
export const asleepText = (name: string) => `${J(name, '은', '는')} 힘이 다해 잠잠하다. 대장장이에게 굳은 팔이나 굳은 몸을 맡기면 되살아난다.`;

export const relicReady = (owner: Owner, id: string, day = dayOf()) => owner.relicUseDay?.[id] !== day;

/** 하루에 한 번 쓰는 유물을 썼다고 적는다. 못 쓰면 false */
export function markDailyRelicUse(owner: Owner, id: string, day = dayOf()): boolean {
  if (!relicReady(owner, id, day)) return false;
  (owner.relicUseDay ??= {})[id] = day;
  return true;
}
