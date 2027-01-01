import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import { gameRelic, GAME_RELICS, SCYTHE } from '../rules/gameRelics';
import { carriesHalfWear, relicAwake, relicDur, type RelicOwner, RELIC_ARM_WEAR, RELIC_MAX, wearAfter, wearRelic } from '../rules/relicWear';
import { armDur, armsOf, relicArmName } from '../rules/relicArms';
import { payLadder } from '../combat/firstLadder';
import { log } from '../ui/log';
import { P } from './player';
import { RELICS } from './relics';

type Owner = RelicOwner & { relicUseDay?: Record<string, number> };

/** 눌러서(또는 저절로) 힘을 내는 유물. 만능 열쇠는 지니기만 하므로 닳지 않는다 */
const FIRED = ['dew', 'soap', 'rubberBand', 'bracelet', 'wand', 'doll', 'excalibur', 'skyCloak', 'firstLadder'];
const nameOf = (id: string) => gameRelic(id)?.name ?? G.craftedRelics[id]?.name ?? RELICS[id].name;
/** 주인공이 지닌 이 유물의 내구도. 발동하지 않는 유물이면 undefined */
export function playerDur(id: string): number | undefined {
  const r = gameRelic(id);
  return FIRED.includes(id) || r?.skill || r?.daily || r?.weapon ? relicDur(P, id) : undefined;
}
/** 화면에 적는 내구도. 의수와 같은 모양이다 */
export const relicDurLabel = (id: string) => { const dur = playerDur(id); return dur === undefined ? '' : `내구도 ${dur}/${RELIC_MAX}`; };
/** 주인공이 지닌 것 가운데 닳은 유물 */
export const wornOutRelics = (): { id: string; icon: string; name: string; dur: number }[] => [...armsOf(P).filter((a) => armDur(a) < RELIC_MAX).map((a) => ({ id: a.key, icon: a.of, name: relicArmName(a), dur: armDur(a) })), ...[...FIRED.filter((id) => RELICS[id].count() > 0), ...GAME_RELICS.filter((r) => P.relicBag?.includes(r.id)).map((r) => r.id)]
  .flatMap((id) => { const dur = playerDur(id); return dur !== undefined && dur < RELIC_MAX ? [{ id, icon: id, name: nameOf(id), dur }] : []; })];

/** 주인공의 유물이 닳는다. 힘이 다하면 기록에 알린다 */
export function spendRelic(id: string, uses = 1) {
  if (id === 'firstLadder') for (let i = 0; i < uses; i++) payLadder();
  if (id === SCYTHE) {
    if (!uses || !relicAwake(P, id)) return;
    const dur = wearAfter(relicDur(P, id), uses, RELIC_ARM_WEAR, P.scytheHalfWear);
    (P.relicDur ??= {})[id] = dur;
    P.scytheHalfWear = dur ? carriesHalfWear(uses, P.scytheHalfWear) : undefined;
    if (!dur) log(asleepLine(id));
  } else if (wearRelic(P, id, uses)) log(asleepLine(id));
}
export const asleepLine = (id: string) => asleepText(nameOf(id));
export const asleepText = (name: string) => `${J(name, '은', '는')} 힘이 다해 잠잠하다. 대장장이에게 굳은 팔이나 굳은 몸을 맡기면 되살아난다.`;

export const relicReady = (owner: Owner, id: string, day = dayOf()) => owner.relicUseDay?.[id] !== day && relicAwake(owner, id);

/** 하루에 한 번 쓰는 유물을 썼다고 적고 내구도를 깎는다. 못 쓰면 false */
export function markDailyRelicUse(owner: Owner, id: string, day = dayOf()): boolean {
  if (!relicReady(owner, id, day)) return false;
  (owner.relicUseDay ??= {})[id] = day;
  if (owner === P) spendRelic(id);
  else wearRelic(owner, id);
  return true;
}
