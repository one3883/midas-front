// 주인공이 싸움에서 세지는 길 (2026-12-31 사용자 결정, docs/growth-plan.md).
//   직업          쥔 무기가 정하고, 경험과 기술 등급은 직업마다 따로 쌓는다. 무기를 바꾸면 그 직업은 0부터다 (2027-01-01 사용자 결정)
//   경험(0~6단계)   토벌 의뢰의 품삯을 받을 때, 또는 의뢰 없이 뒤틀린 자를 이겼을 때 쌓인다. 벼릴 수 있는 무기와, 대장간에서 만든 무기·갑옷이 내는 힘의 한도를 정한다. 유물에는 한도가 없다.
//   무기·갑옷 등급(1~5)  새 무기는 나무(1등급), 첫 갑옷은 구리(2등급)이고, 대장간에서 주괴와 닢으로 한 단계씩 만든다(gearStages.ts). 등급은 그 무기에 붙는다.
//   기술 등급(1~5)  경비대장에게 돈을 내고 훈련받아 올린다 (player/training.ts). 지금 쥔 무기의 직업에 붙는다.
//   기술 일곱      넷은 처음부터 알고, 나머지는 그 직업의 경험 1·2·3단계에 하나씩 배운다 (learnLevel)
//   동료            함께 싸워 이긴 주민도 같은 셈으로 경험이 쌓인다. 무기·갑옷·기술은 경험 단계를 저절로 따른다 (combat/rowDuel.ts levelOf)
// 등급마다의 수치는 battle-dd/growth.ts의 원작 표 그대로다. 여기 함수들은 화면을 모른다.
import { G } from '../core/state';
import { J } from '../core/korean';
import type { Npc, Player } from '../core/types';
import { TOP_LEVEL, capOf, type Tier } from '../battle-dd/growth';
import { HEROES } from '../battle-dd/roster';
import { BAG_FULL_MSG, ITEM_NAMES, countItem, hasRoom, removeItem } from '../player/inventory';
import { SCYTHE } from './gameRelics';
import { ARMOR, gearDur, mendGear, rankNow, worndown } from './gearWear';
import { ARM } from './relicPrices';
import { armDur, armRankNow, jobNow, jobOfKind, relicWorn } from './relicArms';
import { RELIC_MAX, mended, relicAwake } from './relicWear';
import { gearItemName, stageName } from './gearStages';
import { GEAR, GEAR_IDS, armorBonus, equippedIn, newGear, ownsGear } from './weapons';

// ───────── 경험 ─────────

type Exp = NonNullable<Player['exp']>;
const NEW = { level: 0, have: 0, skill: 0 };
/** 그 직업으로 쌓은 것. 따로 적지 않으면 지금 쥔 무기의 직업이다 */
export const jobGrowth = (p: Player, job = jobNow(p)) => p.jobGrowth?.[job] ?? NEW;
export const expLevel = (p: Player, job?: string) => jobGrowth(p, job).level;
const heroJob = (job: string) => HEROES.find((h) => h.key === job)!;
export const jobName = (job: string) => heroJob(job).name;
/** 다음 단계까지 모아야 하는 경험 */
export const expNeed = (level: number) => 4 * (level + 1);
/** 난이도(의뢰 1~5, 굳은 몸 1~4)만큼 쌓은 뒤의 경험. 제 단계보다 쉬운 상대와 심부름(0)은 세지 않아 null */
function grow(now: Exp, n: number): Exp | null {
  if (n <= 0 || n < now.level || now.level >= TOP_LEVEL) return null;
  let { level, have } = now;
  have += n;
  while (level < TOP_LEVEL && have >= expNeed(level)) have -= expNeed(level++);
  return { level, have: level >= TOP_LEVEL ? 0 : have };
}
/** 주인공의 경험을 쌓는다. 기록에 적을 줄, 쌓인 것이 없으면 null */
export function gainExp(p: Player, n: number, job = jobNow(p)): string | null {
  const now = jobGrowth(p, job), next = grow(now, n);
  if (!next) return null;
  p.jobGrowth = { ...p.jobGrowth, [job]: { ...next, skill: now.skill } };
  const learned = heroJob(job).skills.filter((s) => { const at = learnLevel(job, s.id); return at > now.level && at <= next.level; });
  return `${jobName(job)} 경험 +${n} · ${expLine(next)}${learned.length ? ` · 새 기술: ${learned.map((s) => s.name).join(', ')}` : ''}`;
}
/** 처음부터 아는 기술 수. 싸움에 들고 나가는 수와 같다 */
const FIRST_SKILLS = 4;
/**
 * 그 기술을 배우는 경험 단계. 혼자 나서도 쓸 수 있는(1번 칸) 기술부터 넷은 처음부터 알고, 남은 것은 한 단계에 하나씩이다.
 * 직업마다 정해져 있어 난수를 쓰지 않는다
 */
export function learnLevel(job: string, id: string): number {
  const all = heroJob(job).skills, front = (s: (typeof all)[number]) => Number(s.launch.includes(1));
  return Math.max(0, [...all].sort((x, y) => front(y) - front(x)).findIndex((s) => s.id === id) - FIRST_SKILLS + 1);
}
/** 함께 싸운 주민의 경험을 쌓는다. level = 지금 단계 (처음이면 직업 값, combat/rowDuel.ts levelOf). 단계가 올랐을 때만 기록에 적을 줄 */
export function gainMateExp(n: Npc, level: number, points: number): string | null {
  const next = grow({ level, have: n.exp?.level === level ? n.exp.have : 0 }, points);
  if (!next) return null;
  n.exp = next;
  return next.level > level ? `${n.name} · 경험 ${next.level}단계` : null;
}
/** 예: 2단계 5/12 */
export const expLine = ({ level, have }: Exp) => (level >= TOP_LEVEL ? `${level}단계` : `${level}단계 ${have}/${expNeed(level)}`);

// ───────── 등급 (코드는 0~4, 화면은 1~5) ─────────

/** 경험이 생기기 전의 무기 등급. 옛 저장을 옮길 때와, 벼릴 수 없는 유물 무기에 쓴다 */
const OLD_RANK: Record<string, number> = { staff: 1, handAxe: 2, flail: 2, longsword: 3, spear: 3, greatsword: 3, [SCYTHE]: 3 };
/** 없앤 전투 도끼의 옛 등급 */
export const AXE_RANK = 3;
/** 파는 무기 가운데 가장 센 것의 옛 등급. 종류를 고르지 못하던 때의 식구 유물이 이 세기로 싸웠다 (village/oldRelics.ts) */
export const RELIC_WEAPON_RANK = Math.max(...Object.values(OLD_RANK));
/** 무기와 갑옷의 등급. 벼리지 않았으면 처음 등급이다 (갑옷은 weapons.ts GEAR의 stats.armor) */
export const weaponRank = (p: Player, id?: string) => (!id ? 0 : GEAR[id] ? p.weaponTier?.[id] ?? GEAR[id].stats?.armor ?? 0 : OLD_RANK[id] ?? 0);
export const armorRank = (p: Player) => Math.min(4, armorBonus(p).armor);
/** 내구도까지 본 등급. 다하면 한 등급 낮다 (gearWear.ts). 경험 한도는 tierNow가 가린다 */
export const weaponRankNow = (p: Player, id?: string) => (id && GEAR[id] ? rankNow(p, id, weaponRank(p, id)) : id === SCYTHE && !relicAwake(p, id) ? worndown(weaponRank(p, id)) : weaponRank(p, id));
/** 보통 갑옷은 내구도가 다하면 한 등급 낮아지고, 유물 갑옷은 막는 힘이 아주 멎는다 (weapons.ts armorBonus) */
export const armorRankNow = (p: Player) => (relicWorn(p, 'body') ? armorRank(p) : rankNow(p, ARMOR, armorRank(p)));
/** 주인공이 지금 든 장비로 내는 세기. 유물(대장간 유물 무기·유물 갑옷·갈증의 낫)에는 경험 한도를 걸지 않는다 (2027-01-01 사용자 결정) */
export function tierNow(p: Player): Tier {
  const arm = relicWorn(p, 'weapon'), own = equippedIn(p, 'weapon');
  return {
    level: expLevel(p), weapon: arm ? armRankNow(arm) : weaponRankNow(p, own), armor: armorRankNow(p), skill: skillRank(p),
    relic: { weapon: !!arm || own === SCYTHE, armor: !!relicWorn(p, 'body') },
  };
}
/** 그 등급이 힘을 내는 가장 낮은 경험 단계 */
export const levelForRank = (rank: number) => [0, 1, 2, 3, 4, 5, 6].find((l) => capOf(l) >= rank)!;

/** 예: 무기 3등급 · 갑옷 5등급 중 2등급 (경험 5단계 필요). 유물은 늘 제 등급이다 */
export function gradeLine(p: Player): string {
  const t = tierNow(p), cap = capOf(t.level);
  const one = (name: string, rank: number, relic?: boolean) => (relic || rank <= cap ? `${name} ${rank + 1}등급` : `${name} ${rank + 1}등급 중 ${cap + 1}등급 (경험 ${levelForRank(rank)}단계 필요)`);
  return `${one('무기', t.weapon, t.relic?.weapon)} · ${one('갑옷', t.armor, t.relic?.armor)}`;
}

// ───────── 무기와 갑옷의 다음 단계 만들기 ─────────

/** 한 단계 올리는 값. [0]이 나무 → 구리이고, 청동·철·강철로 이어진다. 강철은 철 주괴를 다시 벼린 것이다 */
export const TEMPER = [
  { ingot: 'ingotCopper', fee: 100 }, { ingot: 'ingotBronze', fee: 200 },
  { ingot: 'ingotIron', fee: 400 }, { ingot: 'ingotIron', fee: 700 },
] as const;
export const TEMPER_INGOTS = 5;
/** 그 등급까지 벼리며 낸 수수료 */
export const temperPaid = (rank: number) => TEMPER.slice(0, rank).reduce((sum, t) => sum + t.fee, 0);
/** 지금 지닌, 벼릴 수 있는 무기와 갑옷 */
export const temperable = (p: Player) => GEAR_IDS.filter((id) => countItem(p.inv, id) > 0 || equippedIn(p, GEAR[id].slot) === id);

/** 갑옷에는 나무 단계가 없다. 한 벌도 없으면 구리 흉갑부터 새로 만든다 (2027-01-01 사용자 결정) */
const firstPlate = (p: Player, id: string) => GEAR[id].slot === 'body' && !ownsGear(p, id);
/** 지금 등급. 아직 없는 갑옷은 0이다 */
export const madeRank = (p: Player, id: string) => (firstPlate(p, id) ? 0 : weaponRank(p, id));

/** 벼릴 수 없는 까닭. 벼릴 수 있으면 null */
export function temperBlock(p: Player, id: string): string | null {
  const first = firstPlate(p, id);
  if (!first && !temperable(p).includes(id)) return `${J(ownsGear(p, id) ? gearItemName(p, id) : stageName(id, 0), '을', '를')} 지니고 있어야 한다`;
  const rank = madeRank(p, id), cost = TEMPER[rank];
  if (!cost) return '더 벼릴 데가 없다';
  // 무기는 그 무기의 직업으로, 갑옷은 어느 직업으로든 쌓은 경험을 본다
  const level = levelForRank(rank + 1), plate = GEAR[id].slot === 'body', job = jobOfKind(id);
  if (plate ? !Object.values(p.jobGrowth ?? {}).some((g) => g.level >= level) : expLevel(p, job) < level) return `${plate ? '' : `${jobName(job)} `}경험 ${level}단계가 되어야 한다`;
  if (first && !hasRoom(p.inv, id)) return BAG_FULL_MSG.replace(/\.$/, '');
  const have = countItem(p.inv, cost.ingot);
  if (have < TEMPER_INGOTS) return `${ITEM_NAMES[cost.ingot]} ${TEMPER_INGOTS - have}개가 더 필요하다`;
  return G.money < cost.fee ? `돈이 모자란다 (${cost.fee}닢 필요)` : null;
}
/** 주괴와 수수료를 치르고 그 자리에서 한 등급 벼린다. 수수료는 대장장이 집으로 간다 */
export function temperWeapon(p: Player, smith: Npc, id: string): { ok: boolean; msg: string } {
  const why = temperBlock(p, id);
  if (why) return { ok: false, msg: `${why}.` };
  const first = firstPlate(p, id), rank = madeRank(p, id), { ingot, fee } = TEMPER[rank];
  removeItem(p.inv, ingot, TEMPER_INGOTS);
  G.money -= fee;
  smith.home.money += fee;
  smith.home.dailyEarned = (smith.home.dailyEarned ?? 0) + fee;
  const was = first ? '' : gearItemName(p, id);
  if (first) newGear(p, id);
  p.weaponTier = { ...p.weaponTier, [id]: rank + 1 };
  return { ok: true, msg: `${fee}닢과 ${ITEM_NAMES[ingot]} ${TEMPER_INGOTS}개를 들여 ${first ? J(stageName(id, rank + 1), '을', '를') : `${J(was, '을', '를')} ${J(stageName(id, rank + 1), '으로', '로')}`} 만들었다.` };
}

// ───────── 고치기 ─────────

/** 한 번 고칠 때 드는 재료 수. 수수료는 굳은 팔 가공비를, 채우는 양은 굳은 팔 하나를 빌렸다 */
export const REPAIR = { ingots: 1, fee: ARM.craft } as const;
/** 그 단계를 만든 재료로 고친다: 나무 무기는 나무, 그 위는 주괴 (가죽은 잠깐 팔던 가죽 갑옷을 지닌 저장용) */
export function repairIngot(p: Player, id: string): string {
  const rank = weaponRank(p, id === ARMOR ? equippedIn(p, 'body') : id);
  return rank ? TEMPER[rank - 1].ingot : id === ARMOR ? 'hide' : 'wood';
}
/** 닳아서 고칠 수 있는 것: 지닌 무기와 입은 갑옷 */
export const repairable = (p: Player) => [...temperable(p).filter((id) => GEAR[id].slot === 'weapon'), ...(equippedIn(p, 'body') ? [ARMOR] : [])].filter((id) => gearDur(p, id) < RELIC_MAX);
export const gearName = (p: Player, id: string) => (id === ARMOR ? '갑옷' : gearItemName(p, id));
export function repairBlock(p: Player, id: string): string | null {
  if (!repairable(p).includes(id)) return '고칠 데가 없다';
  const ingot = repairIngot(p, id);
  if (countItem(p.inv, ingot) < REPAIR.ingots) return `${ITEM_NAMES[ingot]} ${REPAIR.ingots}개가 필요하다`;
  return G.money < REPAIR.fee ? `돈이 모자란다 (${REPAIR.fee}닢 필요)` : null;
}
export function repairGear(p: Player, smith: Npc, id: string): { ok: boolean; msg: string } {
  const why = repairBlock(p, id);
  if (why) return { ok: false, msg: `${why}.` };
  const was = gearDur(p, id);
  removeItem(p.inv, repairIngot(p, id), REPAIR.ingots);
  G.money -= REPAIR.fee;
  smith.home.money += REPAIR.fee;
  smith.home.dailyEarned = (smith.home.dailyEarned ?? 0) + REPAIR.fee;
  return { ok: true, msg: `${J(gearName(p, id), '을', '를')} 고쳤다. (내구도 ${was} → ${mendGear(p, id)})` };
}

/**
 * 갑옷 수리 도구: 어디서든 입은 갑옷을 고친다. 싸움 중에는 못 쓴다 (2026-12-31 사용자 결정). 유물 갑옷도 고친다.
 * 채우는 양은 대장간에서 한 번 고칠 때와 같은 50이다. 만드는 법은 rules/recipes.ts
 */
export const ARMOR_KIT = { item: 'armorKit', price: 35 } as const;
/** 입은 갑옷의 내구도 (입지 않았으면 undefined) */
export function wornArmorDur(p: Player): number | undefined {
  const relic = relicWorn(p, 'body');
  return relic ? armDur(relic) : equippedIn(p, 'body') ? gearDur(p, ARMOR) : undefined;
}
export function kitBlock(p: Player, inCombat = false): string | null {
  if (inCombat) return '싸우는 중에는 고칠 틈이 없다';
  if (!countItem(p.inv, ARMOR_KIT.item)) return `${ITEM_NAMES[ARMOR_KIT.item]}가 없다`;
  const dur = wornArmorDur(p);
  return dur === undefined ? '입은 갑옷이 없다' : dur >= RELIC_MAX ? '고칠 데가 없다' : null;
}
export function mendWithKit(p: Player, inCombat = false): { ok: boolean; msg: string } {
  const why = kitBlock(p, inCombat);
  if (why) return { ok: false, msg: `${why}.` };
  const relic = relicWorn(p, 'body'), was = wornArmorDur(p)!;
  removeItem(p.inv, ARMOR_KIT.item, 1);
  if (relic) relic.dur = mended(was, false);
  else mendGear(p, ARMOR);
  return { ok: true, msg: `갑옷을 고쳤다. (내구도 ${was} → ${wornArmorDur(p)})` };
}

// ───────── 훈련 ─────────

/** 기술을 한 등급 올리는 값. [0]이 1 → 2등급이고, 벼리는 수수료의 절반이다 */
export const TRAIN_FEES: readonly number[] = TEMPER.map((t) => t.fee / 2);
export const skillRank = (p: Player) => jobGrowth(p).skill;

/** 훈련받을 수 없는 까닭. 받을 수 있으면 null (시각과 배부름은 player/training.ts가 본다) */
export function trainBlock(p: Player): string | null {
  const fee = TRAIN_FEES[skillRank(p)];
  if (fee === undefined) return '더 배울 것이 없다';
  const level = levelForRank(skillRank(p) + 1);
  if (expLevel(p) < level) return `${jobName(jobNow(p))} 경험 ${level}단계가 되어야 한다`;
  return G.money < fee ? '돈이 모자란다' : null;
}
/** 훈련을 마쳤다. 값은 가르친 사람 집으로 간다. 기록에 적을 줄, 그사이 돈이 없어졌으면 null */
export function finishTraining(p: Player, teacher: Npc): string | null {
  if (trainBlock(p)) return null;
  const fee = TRAIN_FEES[skillRank(p)];
  G.money -= fee;
  teacher.home.money += fee;
  teacher.home.dailyEarned = (teacher.home.dailyEarned ?? 0) + fee;
  const job = jobNow(p), now = jobGrowth(p);
  p.jobGrowth = { ...p.jobGrowth, [job]: { ...now, skill: now.skill + 1 } };
  return `${fee}닢을 내고 훈련을 마쳤다. ${jobName(job)} 기술 ${now.skill + 2}등급.`;
}

// ───────── 옛 저장 ─────────

/** 경험이 직업을 가리지 않던 판: 쌓은 것은 지금 쥔 무기의 직업이 이어받고 다른 직업은 0부터다 (2027-01-01) */
export function carryOldGrowth(p: Player) {
  if (!p.jobGrowth) {
    if (!p.exp) oldExp(p);
    // 훈련이 생기기 전에는 기술이 경험을 저절로 따라왔다
    p.jobGrowth = { [jobNow(p)]: { ...p.exp!, skill: p.skillTier ?? capOf(p.exp!.level) } };
  }
  delete p.exp;
  delete p.skillTier;
}
/** 경험이 생기기 전에 저장한 판: 하던 세기를 그대로 옮긴다. 가진 무기는 옛 등급을 받고, 경험은 가진 장비와 배운 단계가 내던 세기에 맞춘다 */
function oldExp(p: Player) {
  const own = GEAR_IDS.filter((id) => ownsGear(p, id));
  const armor = Math.max(0, ...own.filter((id) => GEAR[id].slot === 'body').map((id) => weaponRank(p, id))), plate = p.weaponTier?.plateArmor, axe = p.weaponTier?.battleAxe ?? 0;
  p.weaponTier = Object.fromEntries(own.filter((id) => id in OLD_RANK).map((id) => [id, OLD_RANK[id]]));
  const weapon = Math.max(axe, ...Object.values(p.weaponTier), p.relicBag?.includes(SCYTHE) || equippedIn(p, 'weapon') === SCYTHE ? OLD_RANK[SCYTHE] : 0);
  if (plate !== undefined) p.weaponTier.plateArmor = plate; // 투구와 장화의 몫을 이어받은 갑옷 (weapons.ts retireOldGear)
  p.exp = { level: Math.max(levelForRank(Math.max(weapon, armor)), p.stage >= 3 ? 3 : p.stage >= 2 ? 1 : 0), have: 0 };
}
