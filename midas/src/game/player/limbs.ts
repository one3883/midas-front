// 의수: 광장 동남쪽 의수상점(map.ts prostheticH)에서 파는 쇠 팔다리와 소모품.
//
//   - 유물이 아니라 장인이 쇠·용수철·화약으로 짠 기계다. 몸을 바꾼 것이 아니라 빛도 나지 않는다
//   - 산 의수는 한 점씩 P.limbs에 적는다(OwnedLimb). 같은 다리 의수를 둘 살 수도 있다(두 다리를 잃었을 때)
//   - 의수마다 내구도(최대 100)가 있다. 0이 되면 기능이 멈추고, 의수 기름으로 되찾는다.
//     싸움에서 부서지면(broken) 기름으로는 안 되고 가게 수리(의수 값의 1/5)가 필요하다
//   - 화살·화약·기름은 보통 아이템이라 P.inv에 들어간다
//
// 끼우기: 잃은(체력 0) 팔다리 자리에만, 한 자리에 하나. 가방(ui/bagPanel.ts)에서 끼우고 뺀다.
// 다리 의수 효과(4단계): 끼운 다리 의수가 움직이면(working) 그 다리는 잃은 다리로 치지 않는다 (player/limbLoss.ts missingLegs)
//   쇠받침 다리: 밀려나거나 휘청이지 않는다. 버틸 때마다 내구도 -5 (combat.ts)
//   용수철 다리: 전투 이동 +1칸, 마을 걸음 조금 빠름, 20걸음마다 기력 1. 전투에서 한 칸 걸을 때마다 내구도 -1
//   싸움에서 의수를 낀 다리를 맞으면 살 대신 의수가 맞고 부서진다 (units/body.ts hurt, combat.ts applyDmg)
// 팔 의수 효과(5단계): 쇠뇌 팔·화포 팔은 쏘는 공격이 붙는다 (combat/limbArms.ts, 수치는 battle/gear.ts LIMB_SHOTS)
//   한 발마다 탄(쇠뇌 화살·화약) 하나와 내구도(쇠뇌 2·화포 5)를 쓰고, 쏜 바로 다음 자기 차례는 장전이라 못 쏜다
//   화포는 노린 적 옆 칸(지도는 둘레, 대치는 앞뒤 칸)도 터뜨리고, 소리에 12칸 안의 잠든 적이 깨어 이쪽을 노린다
//   쇠갈고리 팔: 손일에서 못 쓰는 팔로 치지 않는다(player/limbLoss.ts missingArms). 싸움에서는 두 칸(대치 한 걸음) 안의 적에 걸어
//     서로 붙는다(무거운 짐승이면 내가 끌려간다). 걸 때마다 내구도 -2
//   방패 팔: 맞는 피해 -3(최소 1), 내구도 -2. 방패 자리를 맞으면 부서지지 않고 통째로 받는다(내구도 -5). 수치는 battle/gear.ts LIMB_HOOK·LIMB_SHIELD
// 새 의수를 넣으려면 LIMBS에 한 줄, 구매 화면 그림(ui/limbShop.ts ART)에 한 장을 더한다.

import { J } from '../core/korean';
import type { OwnedLimb, PartName, Player } from '../core/types';
import { log } from '../ui/log';
import { countItem, removeItem } from './inventory';
import { P } from './player';
import { receive } from './pickup';

export type LimbId = 'ironLeg' | 'springLeg' | 'woodLeg' | 'woodArm' | 'hookArm' | 'shieldArm' | 'crossbowArm' | 'cannonArm';
export type LimbSlot = 'leg' | 'arm';

export interface Limb {
  id: LimbId;
  name: string;
  slot: LimbSlot;
  price: number;
  /** 무엇을 하는지 한 줄 (구매 화면 이름 아래) */
  use: string;
  /** 상점 설명 한 줄 */
  desc: string;
}

export const LIMB_MAX_DUR = 100;
export const WOOD_LEG_PRICE = 120;

export const LIMBS: Record<LimbId, Limb> = {
  ironLeg: {
    id: 'ironLeg', name: '쇠받침 다리', slot: 'leg', price: 1000,
    use: '밀려나거나 넘어지지 않는다',
    desc: '발목에 쇠받침을 덧댔다. 무겁지만 누가 밀어도 그 자리에 박혀 있다.',
  },
  springLeg: {
    id: 'springLeg', name: '용수철 다리', slot: 'leg', price: 2000,
    use: '이동이 빨라진다 (전투 이동 +1칸)',
    desc: '무릎 속에 감은 용수철이 걸음을 밀어 준다. 빨라지는 만큼 기력이 조금 더 빠진다. 쓸수록 용수철이 닳는다.',
  },
  woodLeg: {
    id: 'woodLeg', name: '나무 의족', slot: 'leg', price: WOOD_LEG_PRICE,
    use: '잃은 다리 대신 딛고 걷는다',
    desc: '단단한 나무를 깎아 가죽끈으로 묶은 의족이다. 재주는 없다. 걷는 데는 이걸로 족하다.',
  },
  woodArm: {
    id: 'woodArm', name: '나무 팔', slot: 'arm', price: 120,
    use: '괭이·낫 같은 도구를 쥘 수 있다',
    desc: '단단한 나무를 깎아 만든 팔. 손가락을 구부려 놓아 자루를 끼워 쥔다. 재주는 없지만 손일은 한다.',
  },
  hookArm: {
    id: 'hookArm', name: '쇠갈고리 팔', slot: 'arm', price: 1000,
    use: '괭이·낫 같은 도구를 쥘 수 있다',
    desc: '끝을 갈고리로 구부린 쇠팔. 자루를 걸어 쥐면 밭일은 한다. 사람과 악수는 못 한다.',
  },
  shieldArm: {
    id: 'shieldArm', name: '방패 팔', slot: 'arm', price: 1500,
    use: '그쪽에서 오는 공격의 피해를 줄인다',
    desc: '팔뚝에 두꺼운 쇠판을 박았다. 막는 것 말고는 아무것도 못 한다. 경비병들이 많이 사 간다.',
  },
  crossbowArm: {
    id: 'crossbowArm', name: '쇠뇌 팔', slot: 'arm', price: 3000,
    use: '원거리 화살 한 발, 쏜 뒤 한 턴 장전',
    desc: '팔뚝 속에 시위와 방아쇠를 넣었다. 화살은 따로 사야 한다. 한 발 쏘면 다시 당길 때까지 그냥 쇠막대다.',
  },
  cannonArm: {
    id: 'cannonArm', name: '화포 팔', slot: 'arm', price: 3500,
    use: '앞 범위를 터뜨린다. 소리가 커서 둘레가 알아챈다',
    desc: '팔뚝 통에 화약을 다져 넣고 쏜다. 화약성에서 온 화약을 쓴다. 쏘는 순간 어깨가 빠질 듯 밀리고, 마을 끝까지 소리가 난다.',
  },
};
export const LIMB_IDS = Object.keys(LIMBS) as LimbId[];

/** 소모품: 사면 item이 qty개 P.inv에 들어간다 */
export interface LimbSupply { item: string; name: string; price: number; qty: number; use: string; desc: string }
export const LIMB_SUPPLIES: LimbSupply[] = [
  { item: 'crossbowBolt', name: '쇠뇌 화살 묶음', price: 10, qty: 5, use: '쇠뇌 팔 탄 (한 묶음 5발)', desc: '쇠뇌 팔에 맞게 짧게 깎은 화살이다.' },
  { item: 'gunpowder', name: '화약 봉지', price: 30, qty: 1, use: '화포 팔 탄 (한 봉지 1발)', desc: '한 봉지에 한 번. 젖으면 쓸 수 없다.' },
  { item: 'limbOil', name: '의수 기름', price: 5, qty: 1, use: '의수 내구도 회복 (+50)', desc: '쇠와 용수철은 쓸수록 닳는다. 기름을 먹이면 다시 부드럽게 움직인다.' },
];

export const REPAIR_DESC = '싸움에서 부서진 의수를 가져오면 고쳐 준다. 기름으로는 부서진 쇠가 붙지 않는다.';
/** 수리 값: 의수 값의 1/5 */
export const repairPrice = (l: OwnedLimb) => Math.round(LIMBS[l.id as LimbId].price / 5);

/** 가진 의수 목록 (옛 저장은 save.ts가 migrateLimbs로 고쳐 둔다) */
export const ownedLimbs = (): OwnedLimb[] => (P.limbs ??= []);

/** 의수 한 점을 산 것으로 적는다. 가방에 든 채로(끼우지 않고), 내구도는 가득 */
export function gainLimb(id: LimbId): OwnedLimb {
  const l: OwnedLimb = { id, dur: LIMB_MAX_DUR, broken: false, on: null };
  ownedLimbs().push(l);
  return l;
}

/** 소모품을 가방에 넣는다 */
export function gainSupply(s: LimbSupply) {
  receive(s.item, s.qty);
}

/** 부서진 의수 가운데 첫 번째 (수리 대상) */
export const firstBroken = (): OwnedLimb | null => ownedLimbs().find((l) => l.broken) ?? null;

/** 부서진 의수를 고친다. 내구도는 그대로 두고 부서짐만 푼다 */
export function repairLimb(l: OwnedLimb) {
  l.broken = false;
}

/** 내구도 글: "내구도 72/100", 부서졌으면 앞에 "부서짐 (수리 필요)" */
export const durLabel = (l: OwnedLimb) => `${l.broken ? '부서짐 (수리 필요) · ' : ''}내구도 ${l.dur}/${LIMB_MAX_DUR}`;

/** 옛 저장(이름 목록 'crossbow'·'cannon')을 한 점씩 적는 목록으로 옮긴다. 석궁→쇠뇌 팔, 대포→화포 팔 */
export function migrateLimbs(raw: unknown): OwnedLimb[] {
  if (!Array.isArray(raw)) return [];
  const OLD: Record<string, LimbId> = { crossbow: 'crossbowArm', cannon: 'cannonArm' };
  const out: OwnedLimb[] = [];
  for (const x of raw) {
    if (typeof x === 'string') {
      if (OLD[x]) out.push({ id: OLD[x], dur: LIMB_MAX_DUR, broken: false, on: null });
    } else if (x && typeof x === 'object' && (x as OwnedLimb).id in LIMBS) out.push(x as OwnedLimb);
  }
  return out;
}

// ───────── 끼우기와 내구도 ─────────

export const LEG_PARTS: PartName[] = ['왼다리', '오른다리'];
export const ARM_PARTS: PartName[] = ['왼팔', '오른팔'];
export const limbOf = (l: OwnedLimb) => LIMBS[l.id as LimbId];
/** 이 자리에 끼운 의수 */
export const wornOn = (part: PartName, a: Player = P): OwnedLimb | null => (a.limbs ?? []).find((l) => l.on === part) ?? null;
/** 움직이는 의수인가: 부서지지 않았고 내구도가 남았다 */
export const working = (l: OwnedLimb | null): l is OwnedLimb => !!l && !l.broken && l.dur > 0;

/** 이 의수를 끼울 수 있는 빈 자리들: 그 종류(다리·팔)이고, 잃었고, 아직 아무것도 안 낀 자리 */
export function freeSlots(l: OwnedLimb, a: Player = P): PartName[] {
  const parts = limbOf(l).slot === 'leg' ? LEG_PARTS : ARM_PARTS;
  // 오른팔은 뒤틀린 친구 자리라 의수를 달 수 없다 (1단계 결정)
  return parts.filter((pt) => a.body[pt].hp <= 0 && !a.body.trans[pt] && !wornOn(pt, a) && !(pt === '오른팔' && a.arm));
}

/** 끼운다. 못 끼우면 이유를 돌려준다 */
export function wearLimb(l: OwnedLimb, part?: PartName): string | null {
  if (l.on) return '이미 끼우고 있다.';
  const slots = freeSlots(l);
  const at = part ?? slots[0];
  if (!at || !slots.includes(at)) {
    return limbOf(l).slot === 'leg' ? '잃은 다리가 없거나, 이미 의수를 끼웠다. 다리 의수는 잃은 다리 자리에만 낀다.' : '잃은 팔이 없거나, 이미 의수를 끼웠다. 팔 의수는 잃은 팔 자리에만 낀다.';
  }
  l.on = at;
  log(`${J(limbOf(l).name, '을', '를')} ${at} 자리에 끼우고 가죽끈을 조였다.${working(l) ? '' : ' 하지만 움직이지 않는다.'}`);
  return null;
}

/** 뺀다 (가방으로) */
export function takeOffLimb(l: OwnedLimb) {
  if (!l.on) return;
  log(`${J(limbOf(l).name, '을', '를')} ${l.on}에서 풀어 가방에 넣었다.`);
  l.on = null;
}

/** 의수 기름을 먹인다: 내구도 +50 (최대 100). 부서진 의수는 기름으로 안 된다 */
export function oilLimb(l: OwnedLimb): string | null {
  if (countItem(P.inv, 'limbOil') <= 0) return '의수 기름이 없다. 의수상점에서 판다.';
  if (l.broken) return '부서진 쇠는 기름으로 붙지 않는다. 의수상점에 가져가 고쳐야 한다.';
  if (l.dur >= LIMB_MAX_DUR) return '이미 부드럽게 움직인다. 기름을 먹일 필요가 없다.';
  removeItem(P.inv, 'limbOil', 1);
  const was = l.dur;
  l.dur = Math.min(LIMB_MAX_DUR, l.dur + 50);
  log(`${limbOf(l).name}에 기름을 먹였다. 다시 부드럽게 움직인다. (내구도 ${was} → ${l.dur})`);
  return null;
}

/** 내구도가 다 닳았을 때 기록창 문구 */
const WORN_OUT: Record<LimbId, string> = {
  ironLeg: '쇠받침이 닳아 덜컹거린다. 다리가 다시 무겁다.',
  springLeg: '용수철이 닳아 걸음을 붙잡는다.',
  woodLeg: '나무 의족이 닳아 갈라졌다. 더는 몸을 싣지 못한다.',
  woodArm: '나무 팔이 닳아 손가락이 헐거워졌다. 도구를 쥐지 못한다.',
  hookArm: '갈고리 관절이 닳아 자루를 걸지 못한다.',
  shieldArm: '쇠판 이음새가 닳아 덜렁거린다.',
  crossbowArm: '시위 감개가 닳아 당겨지지 않는다.',
  cannonArm: '포신 이음새가 닳아 화약을 다질 수 없다.',
};

/** 내구도를 n 깎는다. 0이 되는 순간 기능이 멈추고 이유를 띄운다 */
export function wearDown(l: OwnedLimb, n: number) {
  if (!working(l)) return;
  l.dur = Math.max(0, l.dur - n);
  if (l.dur === 0) log(`${WORN_OUT[l.id as LimbId]} (${limbOf(l).name} 내구도 0 · 의수 기름으로 되살린다)`);
}

/** 싸움에서 의수를 낀 자리를 맞았다: 살 대신 의수가 맞고 부서진다 */
export function breakLimbAt(part: PartName): OwnedLimb | null {
  const l = wornOn(part);
  if (!l || l.broken) return null;
  l.broken = true;
  return l;
}

/** 움직이는 다리 의수가 끼워진 다리 수 (잃은 다리에서 이만큼 빼 준다) */
export const workingLegs = (a: Player = P) => LEG_PARTS.filter((pt) => working(wornOn(pt, a))).length;

/** 밀려나거나 휘청일 때 버티는 쇠받침 다리 (없으면 null) */
export const holdingIronLeg = (a: Player = P): OwnedLimb | null =>
  LEG_PARTS.map((pt) => wornOn(pt, a)).find((l): l is OwnedLimb => working(l) && l.id === 'ironLeg') ?? null;

/** 움직이는 용수철 다리들 */
export const springLegs = (a: Player = P): OwnedLimb[] =>
  LEG_PARTS.map((pt) => wornOn(pt, a)).filter((l): l is OwnedLimb => working(l) && l.id === 'springLeg');

/** 전투 이동 칸 보탬: 용수철 다리가 하나라도 움직이면 +1 */
export const springMoveBonus = (a: Player = P) => (springLegs(a).length ? 1 : 0);

/** 전투에서 한 칸 걸었다: 용수철 다리마다 내구도 -1 */
export function springCombatStep() {
  for (const l of springLegs()) wearDown(l, 1);
}

// 마을에서 걸을 때: 용수철이 걸음을 밀어 주는 대신 기력을 조금 더 쓴다 (20걸음마다 1)
let springSteps = 0;
export const SPRING_STEP_MUL = 0.85;
export function springVillageStep() {
  if (!springLegs().length) return;
  // stamina.ts를 부르면 화면 쪽과 import가 돌아서 기력을 직접 깎는다
  if (++springSteps % 20 === 0) P.stamina = Math.max(0, P.stamina - 1);
}

/** 싸움에서 맞을 수 있는 의수 자리: 끼웠고 아직 부서지지 않은 자리 (units/body.ts hurt) */
export const limbTargets = (a: Player = P): PartName[] =>
  (a.limbs ?? []).filter((l) => l.on && !l.broken).map((l) => l.on as PartName);
