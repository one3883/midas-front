// 대장간의 갑옷 올리기 (2027-01-01 사용자 결정, 원작의 대장간처럼).
// 갑옷은 물건이 아니라 사람마다 붙은 단계(armorTier 0~4)다. 주인공이나 지금 데리고 다니는 동료 한 사람을 골라 돈만 내면 한 단계 오른다.
// 값은 무기를 벼리는 수수료와 같고, 원작의 의지 단계처럼 그 사람의 경험이 한도를 정한다. 대장간 증축은 없다.
import { isCompanion } from '../combat/combat';
import { armorOf, fightKey, levelOf } from '../combat/rowDuel';
import { G } from '../core/state';
import type { Npc, Player } from '../core/types';
import { P, pname } from '../player/player';
import { ARM_JOB, armorRank, levelForRank, TEMPER } from '../rules/experience';
import { armorName } from '../rules/gearStages';
import { jobNow } from '../rules/relicArms';

type Wearer = Player | Npc;
const isHero = (who: Wearer): who is Player => who === P;
/** 갑옷을 올려 줄 수 있는 사람: 주인공과 지금 데리고 다니는 동료 */
export const wearers = (): Wearer[] => [P, ...G.npcs.filter(isCompanion)];
export const wearerName = (who: Wearer) => (isHero(who) ? pname() : who.name);
export const armorTier = (who: Wearer) => (isHero(who) ? armorRank(who) : armorOf(who));
/** 갑옷 수치를 읽을 싸움 직업 */
export const wearerJob = (who: Wearer) => (isHero(who) ? jobNow(who) : fightKey(who));
/** 주인공은 어느 무기의 직업으로든 쌓은 경험을 본다. 오른팔의 경험은 갑옷과 상관없다 */
const level = (who: Wearer) => (isHero(who) ? Math.max(0, ...Object.entries(who.jobGrowth ?? {}).map(([job, g]) => (job === ARM_JOB ? 0 : g.level))) : levelOf(who));
/** 다음 단계의 값. 끝까지 올렸으면 undefined */
export const armorFee = (who: Wearer): number | undefined => TEMPER[armorTier(who)]?.fee;

/** 올릴 수 없는 까닭. 올릴 수 있으면 null */
export function armorBlock(who: Wearer): string | null {
  const fee = armorFee(who);
  if (fee === undefined) return '더 올릴 데가 없다';
  const need = levelForRank(armorTier(who) + 1);
  if (level(who) < need) return `경험 ${need}단계가 되어야 한다`;
  return G.money < fee ? `돈이 모자란다 (${fee}닢 필요)` : null;
}
/** 돈을 내고 한 단계 올린다. 값은 대장장이 집으로 간다 */
export function upArmor(smith: Npc, who: Wearer): { ok: boolean; msg: string } {
  const why = armorBlock(who);
  if (why) return { ok: false, msg: `${why}.` };
  const fee = armorFee(who)!, next = armorTier(who) + 1;
  G.money -= fee;
  smith.home.money += fee;
  smith.home.dailyEarned = (smith.home.dailyEarned ?? 0) + fee;
  who.armorTier = next;
  return { ok: true, msg: `${wearerName(who)}: ${armorName(next)} (-${fee}닢)` };
}
