// 대장장이가 파는 무기·방어구: 표 하나(GEAR)로 정한다. 새 물건은 표에 한 줄을 더하면 된다
// (이름은 player/inventory.ts ITEM_NAMES, 그림은 ui/itemIcons.ts, 설명은 ui/bagPanel.ts describeItem).
// 산 물건은 가방에 들어가고, [내 정보] 장비 칸(ui/panels.ts)에서 들거나 입어야 효과가 난다.
// 입은 물건은 가방에서 빠져 P.gear 칸에 있다(저장 필드는 P.gear 하나, 없으면 단검·맨몸).
//   - 무기: 든 무기 하나의 공격만 나온다. 비었으면 단검 (combat/attacks.ts playerAttacks)
//   - 방어구: 입은 것만 갑옷·회피·이동을 바꾼다 (combat/combat.ts mkFighter, 괴물 몸·프롤로그 1장은 빼고)
// 무기는 갑옷을 무시하지 않는다. 여기 함수들은 화면을 모른다. 결과({ ok, msg })만 돌려준다.

import { G } from '../core/state';
import { J } from '../core/korean';
import type { Npc, Player } from '../core/types';
import { inTown } from '../map/map';
import { BAG_FULL_MSG, addItem, countItem, hasRoom, removeItem } from '../player/inventory';
import { SCYTHE } from './gameRelics';
import { relicAwake } from './relicWear';
import { AXE_RANK, temperPaid } from './experience';
import { ARMOR } from './gearWear';
import { armDur, dropRelic, relicWorn } from './relicArms';
import { gearItemName, stageName } from './gearStages';

/** 무기 하나, 갑옷 하나 (2026-12-31 사용자 결정). 장신구 칸은 유물이라 rules/gameRelics.ts에 있다 */
export type GearSlot = 'weapon' | 'body';
export const GEAR_SLOTS: GearSlot[] = ['weapon', 'body'];
export const SLOT_NAME: Record<GearSlot, string> = { weapon: '무기', body: '갑옷' };

/** 전투 공격 한 줄 (combat/attacks.ts Attack 가운데 무기가 쓰는 부분) */
export interface GearAttack {
  n: string;
  range: number;
  dmg: [number, number];
  acc: number;
  area?: 'adjacent';
  bleed?: number;
  motion?: 'bow';
  stun?: number;
  thirst?: true; // 준 피해만큼 기력을 채우고 싸움 뒤 배고프다 (갈증의 낫)
}

export interface GearStats {
  armor: number;
  dodge: number;
  moveMax: number;
}

export interface Gear {
  id: string;
  slot: GearSlot;
  /** 값 (닢) */
  price: number;
  /** 단위 (자루·벌·개) */
  unit: string;
  /** 무기: 한손·양손 (양손이면 방패를 못 든다) */
  hands?: 1 | 2;
  /** 무기면 전투 공격 */
  attacks?: GearAttack[];
  /** 방어구면 더하고 빼는 값 */
  stats?: GearStats;
}

// 나무 무기는 모두 30닢이다 (2027-01-01 사용자 결정). 그다음은 대장간에서 100·200·400·700닢으로 오른다 (experience.ts TEMPER)
export const GEAR: Record<string, Gear> = {
  // 가장 싼 무기 (2026-12-17 사용자 결정). 무기 칸이 비면 단검뿐이라, 프롤로그에서 번 닢으로 사서 숲의 왕과 맞선다.
  // 오른팔이 묶인 남자 주인공도 쥐도록 한손. 공격 이름은 예전 봉 그대로
  staff: {
    id: 'staff', slot: 'weapon', price: 30, unit: '자루', hands: 1,
    attacks: [
      { n: '봉 휘두르기', range: 1, dmg: [5, 7], acc: 85 },
      { n: '봉 내려치기', range: 1, dmg: [7, 9], acc: 75, stun: 0.2 },
    ],
  },
  // 늘 지니는 단검과 달리 벼리고 고칠 수 있다. 값은 가장 싼 봉과 같다
  dagger: { id: 'dagger', slot: 'weapon', price: 30, unit: '자루', hands: 1, attacks: [{ n: '단검 찌르기', range: 1, dmg: [3, 5], acc: 85 }] },
  // 숲 사냥꾼과 상단이 팔던 그 사냥활이다
  bow: { id: 'bow', slot: 'weapon', price: 30, unit: '자루', hands: 2, attacks: [{ n: '활 쏘기', range: 4, dmg: [4, 6], acc: 88, motion: 'bow' }] },
  handAxe: { id: 'handAxe', slot: 'weapon', price: 30, unit: '자루', hands: 1, attacks: [{ n: '손도끼 찍기', range: 1, dmg: [7, 10], acc: 82, bleed: 1 }] },
  flail: { id: 'flail', slot: 'weapon', price: 30, unit: '자루', hands: 1, attacks: [{ n: '도리깨 후려치기', range: 1, dmg: [6, 9], acc: 82, stun: 0.25 }] },
  longsword: { id: 'longsword', slot: 'weapon', price: 30, unit: '자루', hands: 1, attacks: [{ n: '롱소드 베기', range: 1, dmg: [10, 13], acc: 88 }] },
  spear: { id: 'spear', slot: 'weapon', price: 30, unit: '자루', hands: 1, attacks: [{ n: '창 찌르기', range: 2, dmg: [9, 12], acc: 85 }] },
  greatsword: {
    id: 'greatsword',
    slot: 'weapon',
    price: 30,
    unit: '자루',
    hands: 2,
    attacks: [
      { n: '대검 내려치기', range: 1, dmg: [14, 18], acc: 78 },
      { n: '대검 휩쓸기', range: 1, dmg: [7, 9], acc: 80, area: 'adjacent' },
    ],
  },
  // 갑옷은 팔지 않는다. 대장간에서 구리 흉갑(등급 1)부터 만든다 (experience.ts temperWeapon, 2027-01-01 사용자 결정).
  // stats.armor는 등급이 적혀 있지 않은 옛 저장의 판금 갑옷이 지닌 등급이다: 2 = 화면 3등급
  plateArmor: { id: 'plateArmor', slot: 'body', price: 0, unit: '벌', stats: { armor: 2, dodge: -5, moveMax: -1 } },
};

export const GEAR_IDS = Object.keys(GEAR);

/** 무기 칸에 드는 유물. 대장간에서 팔지 않고, 가방의 물건이 아니라 유물 가방(P.relicBag)에 있다. 세기는 없앤 전투 도끼의 것이다 */
export const RELIC_WEAPONS: Record<string, Gear> = {
  [SCYTHE]: { id: SCYTHE, slot: 'weapon', price: 0, unit: '자루', hands: 2, attacks: [{ n: '갈증의 낫 베기', range: 1, dmg: [11, 15], acc: 78, thirst: true }] },
};
export const gearInfo = (id = ''): Gear | undefined => GEAR[id] ?? RELIC_WEAPONS[id];
const isRelic = (id: string) => id in RELIC_WEAPONS;
/** 벗은 것을 가방에 넣는다. 유물은 유물 가방에 그대로 있어 칸을 쓰지 않는다 */
const putBack = (inv: Player['inv'], id: string) => isRelic(id) || addItem(inv, id, 1);
/** 지금 그 칸에 들 수 있는, 가진 장비 */
export const spareGear = (p: Player, slot: GearSlot): string[] => [
  ...GEAR_IDS.filter((id) => GEAR[id].slot === slot && countItem(p.inv, id) > 0),
  ...Object.keys(RELIC_WEAPONS).filter((id) => RELIC_WEAPONS[id].slot === slot && !!p.relicBag?.includes(id) && equippedIn(p, slot) !== id),
];

const gearOf = (p: Player) => p.gear ?? {};
const putOn = (g: Gear) => (g.slot === 'weapon' ? '들었다' : '입었다');
const takeOff = (g: Gear) => (g.slot === 'weapon' ? '내려놓았다' : '벗었다');

/** 지금 그 칸에 든 것 (없으면 undefined) */
export const equippedIn = (p: Player, slot: GearSlot): string | undefined => gearOf(p)[slot] || undefined;

const boxesOf = (p: Player) => [p.home?.chest, p.home?.hidden, ...G.placedChests];
/** 우리 집 궤짝이나 놓아 둔 상자에 있다 */
export const storedGear = (p: Player, id: string) => boxesOf(p).some((box) => (box?.items[id] ?? 0) > 0);
/** 가방·장비 칸·보관함 가운데 어디든 있다. 벼린 등급이 무기 종류마다 하나라 같은 무기를 둘 갖지 않는다 */
export const ownsGear = (p: Player, id: string) => countItem(p.inv, id) > 0 || Object.values(gearOf(p)).includes(id) || storedGear(p, id);

/**
 * 든 무기의 공격. arms = 자유로운 팔 수, ad = 팔 감점(units/body.ts armDmg: 잃거나 굳힌 팔마다 −1).
 * 팔 감점은 단검과 똑같이 피해에 더하고, 단검처럼 최소 1~2는 남긴다.
 * 무기가 없거나 팔이 모자라면(양손 무기에 한 팔) null — 부르는 쪽이 단검(팔이 없으면 물어뜯기)을 넣는다
 */
export function weaponAttacks(p: Player, arms: number, ad = 0): GearAttack[] | null {
  const g = gearInfo(equippedIn(p, 'weapon'));
  if (!g?.attacks || arms < (g.hands ?? 1)) return null;
  return g.attacks.map((a) => ({ ...a, ...(a.thirst && !relicAwake(p, SCYTHE) && { thirst: undefined }), dmg: [Math.max(1, a.dmg[0] + ad), Math.max(2, a.dmg[1] + ad)] as [number, number] }));
}

/** 입은 갑옷이 바꾸는 값 (없으면 모두 0). 가죽은 가벼워 회피와 이동을 깎지 않는다. 유물 갑옷은 판금 갑옷과 같고 등급만 제 것이다. 내구도가 0이면 막는 힘이 없다 (2027-01-01 사용자 결정) */
export function armorBonus(p: Player): GearStats {
  const relic = relicWorn(p, 'body');
  if (relic) return { ...GEAR.plateArmor.stats!, armor: armDur(relic) > 0 ? relic.rank : 0 };
  const id = equippedIn(p, 'body') ?? '', s = GEAR[id]?.stats;
  const rank = s && (p.weaponTier?.[id] ?? s.armor);
  return rank ? { ...s, armor: rank } : { armor: 0, dodge: 0, moveMax: 0 };
}

/** 합계 한 줄. 예: 갑옷 +3 · 회피 -7 · 이동 -1 (글꼴에 − 글자가 없어 -를 쓴다) */
export function armorSummary(p: Player): string {
  const b = armorBonus(p);
  const sign = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `-${-v}` : '0');
  return `갑옷 ${sign(b.armor)} · 회피 ${sign(b.dodge)} · 이동 ${sign(b.moveMax)}`;
}

/**
 * 지금 그 칸을 바꿀 수 없는 까닭 (바꿀 수 있으면 null). 갑옷과 유물 갑옷에 끼운 장신구는 성 안에서만 바꾼다(2026-12-31 사용자 결정).
 * 보통 장비와 유물(ui/gearPanel.ts)이 함께 쓴다
 */
export function changeBlock(p: Player, slot: GearSlot, inCombat = false): string | null {
  if (inCombat) return '싸우는 중에는 갈아입을 틈이 없다.';
  return slot === 'body' && !inTown(p.x, p.y) ? '갑옷은 성 안에서만 바꿀 수 있다.' : null;
}

/**
 * 가방의 장비를 입는다(든다). 그 칸에 있던 것은 가방으로 돌아온다(맞바꾸기라 가방이 차도 된다).
 * inCombat이면 바꾸지 않는다(부르는 쪽이 !!CB를 넘긴다)
 */
export function equipGear(p: Player, id: string, inCombat = false): { ok: boolean; msg: string } {
  const g = gearInfo(id);
  if (!g) return { ok: false, msg: '입을 수 있는 물건이 아니다.' };
  const name = gearItemName(p, id), why = changeBlock(p, g.slot, inCombat);
  if (why) return { ok: false, msg: why };
  if (isRelic(id) ? !p.relicBag?.includes(id) : countItem(p.inv, id) <= 0) return { ok: false, msg: `가방에 ${J(name, '이', '가')} 없다.` };
  const cur = equippedIn(p, g.slot);
  // 가방을 먼저 복사해 맞춰 보고, 다 들어가면 그때 바꾼다
  const inv = p.inv.map((it) => ({ ...it }));
  if (!isRelic(id)) removeItem(inv, id, 1);
  if (cur && !putBack(inv, cur)) return { ok: false, msg: BAG_FULL_MSG };
  p.inv.splice(0, p.inv.length, ...inv);
  p.gear = { ...gearOf(p), [g.slot]: id };
  dropRelic(p, g.slot);
  const extra = cur ? ` ${J(gearItemName(p, cur), '은', '는')} 가방에 넣었다.` : '';
  return { ok: true, msg: `${J(name, '을', '를')} ${putOn(g)}.${extra}` };
}

/** 그 칸의 장비를 벗어 가방에 넣는다. 가방이 차면 벗지 않는다 */
export function unequipGear(p: Player, slot: GearSlot, inCombat = false): { ok: boolean; msg: string } {
  const id = equippedIn(p, slot);
  if (!id) return { ok: false, msg: `${SLOT_NAME[slot]} 칸이 비어 있다.` };
  const why = changeBlock(p, slot, inCombat);
  if (why) return { ok: false, msg: why };
  if (!isRelic(id) && !hasRoom(p.inv, id)) return { ok: false, msg: BAG_FULL_MSG };
  putBack(p.inv, id);
  const gear = { ...gearOf(p) };
  delete gear[slot];
  p.gear = gear;
  return { ok: true, msg: `${J(gearItemName(p, id), '을', '를')} ${takeOff(gearInfo(id)!)}.` };
}

/** 새것을 가방에 넣는다. 잃어버리고 새로 얻은 것은 첫 단계이고 닳지 않았다 */
export function newGear(actor: Player, id: string) {
  addItem(actor.inv, id, 1);
  actor.weaponTier = { ...actor.weaponTier, [id]: 0 };
  if (actor.gearDur) delete actor.gearDur[GEAR[id].slot === 'body' ? ARMOR : id];
}

/** 대장장이에게 무기·방어구를 산다. 값은 그 집 돈이 된다. 같은 것은 둘 사지 않는다(입은 것도 친다) */
export function buyGear(actor: Player, npc: Npc, id: string): { ok: boolean; msg: string } {
  const g = GEAR[id];
  if (!g || g.slot === 'body') return { ok: false, msg: '그런 물건은 팔지 않는다.' };
  if (ownsGear(actor, id)) return { ok: false, msg: `${J(gearItemName(actor, id), '은', '는')} 이미 있다.` };
  const name = stageName(id, 0);
  if (G.money < g.price) return { ok: false, msg: `돈이 모자란다. ${J(name, '은', '는')} ${g.price}닢이다. (가진 돈 ${G.money}닢)` };
  if (!hasRoom(actor.inv, id)) return { ok: false, msg: BAG_FULL_MSG };
  G.money -= g.price;
  npc.home.money += g.price;
  npc.home.dailyEarned = (npc.home.dailyEarned ?? 0) + g.price;
  newGear(actor, id);
  return { ok: true, msg: `${g.price}닢을 치르고 ${J(name, '을', '를')} 받았다. 가방의 [장비]에서 끼운다.` };
}

// ───────── 옛 저장 ─────────

/** 없앤 장비: 산 값과, 갑옷 등급에 보태던 만큼 (투구·장화·방패는 2026-12-31, 전투 도끼는 2027-01-01에 없앴다) */
const GONE: Record<string, { price: number; armor: number }> = {
  plateHelm: { price: 80, armor: 1 }, plateBoots: { price: 60, armor: 1 }, plateShield: { price: 70, armor: 0 }, battleAxe: { price: 210, armor: 0 },
};
/**
 * 투구·장화·방패·전투 도끼가 있던 저장을 옮긴다. 도끼를 벼린 수수료도 돌려준다. 입은 것·가방·궤짝·상자에서 모두 거두고 산 값을 돌려준다(돌려준 돈, 없으면 0).
 * 갑옷이 있으면 함께 내던 등급을 갑옷이 이어받는다. 거두고 나면 남는 것이 없어 다시 불러와도 한 번뿐이다
 */
export function retireOldGear(p: Player): number {
  let paid = 0, extra = 0;
  for (const [id, { price, armor }] of Object.entries(GONE)) {
    let n = 0;
    for (const [slot, worn] of Object.entries(gearOf(p))) if (worn === id) { Reflect.deleteProperty(p.gear!, slot); n++; }
    while (removeItem(p.inv, id, 1)) n++;
    for (const box of boxesOf(p)) if (box?.items[id]) { n += box.items[id]; delete box.items[id]; }
    paid += price * n;
    if (n) extra += armor;
    if (n && id === 'battleAxe') {
      paid += temperPaid(p.weaponTier?.battleAxe ?? 0);
      if (p.weaponTier) delete p.weaponTier.battleAxe;
      if (p.gearDur) delete p.gearDur.battleAxe;
      if (!p.exp && !p.jobGrowth) p.weaponTier = { ...p.weaponTier, battleAxe: AXE_RANK }; // 경험이 생기기 전의 판은 이 세기로 경험을 정한다 (carryOldGrowth)
    }
  }
  if (extra && ownsGear(p, 'plateArmor')) p.weaponTier = { ...p.weaponTier, plateArmor: Math.min(4, GEAR.plateArmor.stats!.armor + extra) };
  G.money += paid;
  return paid;
}
