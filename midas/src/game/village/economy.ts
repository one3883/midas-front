// 마을 경제와 형편에서 터지는 사건.
//
// 매일 밤 21시 settle(): 집집마다 품삯을 벌고, 밥을 먹고, 보온석을 산다.
// 돈이 모자라면 굶고(hunger), 굶은 집은 밤 23시 desperate()에서 몸을 팔거나 도둑질한다.
// 마을이 심심할 때 몸을 바꾸면 뒤틀린다 → twistNpc(). "형편 → 사건"이 살아있는 마을의 핵심이다.

import { isCrafted } from '../units/crafted';
import { clinicBed, inClinic, rescuerOf } from './downedHelp';
import { isExtra } from './extras';
import { dullTown } from './storyteller';
import { raiseDowned } from './tradeEconomy';
import { TWISTED_BODY } from '../units/twistedBody';
import { noteLimbLoss } from '../units/limbStory';
import { fill, J } from '../core/korean';
import { CHRONICLE_TEMPLATES } from './chronicleText';
import { tradeArm } from './relicTrade';
import { R, chance, rpick } from '../core/random';
import { G, glowers } from '../core/state';
import { dayOf, hourOf, seasonOf } from '../core/time';
import { addThought, rememberAlone, THOUGHT_VALUES } from '../units/thoughts';
import type { Building, Foe, Npc, Plan, Pos } from '../core/types';
import { B, I, bidA, houses, indoor, innH, outsideOf, parentsH, pass, tile, insideHome } from '../map/map';
import { hideSpot } from '../map/cellars';
import { FLOOR } from '../map/tiles';
import { D8, bfs, cheb } from '../map/path';
import { onTheRun, P, pMonster } from '../player/player';
import { plainMat } from '../rules/materials';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { seen } from '../render/screen';
import { isDowned, isInjured, lostParts } from '../units/body';
import { EARTH, FIGHTERS, MAT_COLOR, SELLABLE, addTrauma, dropCarryItem, family, npcDie, removeNpc } from '../units/people';
import { addBond } from '../units/relations';
import {
  addHouseLog,
  addNpcLog,
  addStock,
  arrivedAtHouse,
  dailyMealsOf,
  ensureHouseFields,
  pantryMealsOf,
  stepTowardHouseDoor,
} from './farmEconomy';
import { GOODS } from './goods';
import { foodInfoOf, houseSpots } from './storage';
import { ITEM_NAMES } from '../player/inventory';
import { recordMutualAction, transferLifeToTwisted } from './lifeStories';
import { copingOf, traumaBand } from '../units/coping';
import { eatDinnerWithGifts } from './gifts';
import { noteRecent } from './recent';
import { addChronicle, findHouseChronicle, findTheftCause, recentSameKind } from './chronicle';
import { emitDoorstepRumor, emitWitnessedRumor, rumor } from './rumor';
import { createSecret, privateParticipant } from './secrets';
import { rememberDebt, remorseStrength } from './debtMemory';
import { leaveAftermath, reportDisturbance } from './disturbance';
import { CROPS } from '../map/crops';
import { awareOf } from './awareness';
import { transferMoney } from './tradeEconomy';
import { reopenOldWound } from './oldWounds';
import { DESPERATE_HUNGER, hardUp, WASTING_COLD, WASTING_HUNGER } from '../rules/hardship';
import { finishWholeBody, twistedSoul } from './familyDevotion';
import { paceOf } from './storyteller';

export const INJURY_FEE = 2;

function injuryDoctor() {
  return G.npcs.find((n) => n.job === '의원' && !isDowned(n.body));
}

function hasUntreatedInjury(n: Npc) {
  return isInjured(n, G.mins) && !n.injuryTreated && !n.home.visitor && !isDowned(n.body);
}

function canPlayerPayFor(n: Npc) {
  return !pMonster() && !n.outsider && G.npcs.includes(n);
}

export function canSponsorInjury(n: Npc) {
  return canPlayerPayFor(n) && hasUntreatedInjury(n) && !!injuryDoctor();
}

/** 몸싸움 부상은 한 번 치료비를 내면 회복이 하루 빨라진다. */
export function treatInjury(n: Npc, payer: 'family' | 'player'): boolean {
  const until = n.injuredUntil;
  if (until === undefined || !hasUntreatedInjury(n)) return false;
  const doctor = injuryDoctor();
  if (!doctor) return false;

  let paid = INJURY_FEE;
  if (payer === 'player') {
    if (!canPlayerPayFor(n) || G.money < INJURY_FEE) return false;
    G.money -= paid;
    doctor.home.money += paid;
  } else {
    if (n.home.money < INJURY_FEE) return false;
    paid = transferMoney(n.home, doctor.home, INJURY_FEE, doctor);
    if (!paid) return false;
  }

  const nextMorning = (dayOf() + 1) * 1440 + 6 * 60;
  n.injuredUntil = Math.min(until, Math.max(nextMorning, until - 1440));
  n.injuryTreated = true;
  G.econStats.servicePaid += paid;
  G.econStats.injuryFeesPaid += paid;
  const sponsor = payer === 'player' ? J(P.name, '이', '가') : undefined;
  addHouseLog(n.home, sponsor
    ? `${n.name}: 몸싸움 부상 치료비 ${sponsor} 대신 냄`
    : `${n.name}: 몸싸움 부상 치료비 -${paid}닢`);
  addHouseLog(doctor.home, `${doctor.name}: 다친 ${n.name} 치료 +${paid}닢${sponsor ? ` (${sponsor} 냄)` : ''}`);
  return true;
}

function settleInjuryCare() {
  const patients = G.npcs.filter(hasUntreatedInjury).sort((a, b) => a.id - b.id);
  for (const n of patients) treatInjury(n, 'family');
  // 굶거나 추운 집에서 치료비를 못 낸 부상은 낫지 않는다: 일손을 하루 더 놓는다.
  // 먹을 것·보온석이 돌아오거나 누가 치료비를 내면(sponsorInjury) 그날부터 아문다
  for (const n of patients) if (!n.injuryTreated && hardUp(n.home) && n.injuredUntil !== undefined) n.injuredUntil += 1440;
}

const warmthAidDay = () => dayOf() + (hourOf() >= 23 ? 1 : 0);

export function canSponsorWarmth(h: Building): boolean {
  return !!h.noStone && seasonOf(warmthAidDay()) === '겨울';
}

/** 낮이나 밤 결산 전 대납도 그날 밤 몫으로 쓴다. 23시 추위가 지난 뒤에는 이튿날 몫이다. */
export function sponsorWarmth(h: Building, free = false): boolean {
  const price = free ? 0 : G.stonePrice;
  if (!canSponsorWarmth(h) || G.money < price) return false;
  G.money -= price;
  h.stonePaidDay = warmthAidDay();
  h.noStone = false;
  h.coldNights = 0;
  return true;
}

/** 하루 결산 (21시). 저녁 식사 뒤 치료비와 겨울 보온석 값을 치른다. */
export function settle() {
  const d = dayOf();
  const winter = seasonOf(d) === '겨울';
  const stoneKeeper = G.npcs.find((n) => n.job === '보온석 관리인' && !n.fugitive && !n.jailedUntil && !n.transforming);
  const households = houses.map((h) => ({ h, fam: family(h) }));
  for (const { h, fam } of households) {
    ensureHouseFields(h);
    if (!fam.length) continue;
    for (const n of fam) {
      // 핵은 옛 저장에 남은 몫이다. 굳은 몸은 잡화점까지 들고 가서 판다 (village/bodyHaul.ts)
      if (n.knots > 0) {
        h.money += 150 * n.knots;
        n.knots = 0;
      }
    }

    // 21시 저녁 식사: 닢이 아니라 곳간의 실제 작물·식품을 꺼내 먹는다
    if (h.hunger === 0) delete h.hungerSince;
    eatDinnerWithGifts(h); // 주인공이 준 것이 식탁에 오르면 식구 마음이 풀린다 (village/gifts.ts)
  }

  settleInjuryCare();

  for (const { h, fam } of households) {
    if (!fam.length) continue;
    const homeIdx = B.indexOf(h);
    if (h.stonePaidDay !== undefined && h.stonePaidDay < d) delete h.stonePaidDay;
    if (!winter || h.stonePaidDay === d) {
      // 보온석은 겨울밤에만 산다 (하루 안의 혹한은 없다)
      h.noStone = false;
      h.coldNights = 0;
    } else if (h.money >= G.stonePrice) {
      h.money -= G.stonePrice;
      h.dailySpent = (h.dailySpent ?? 0) + G.stonePrice;
      if (stoneKeeper && h !== stoneKeeper.home) {
        // 보온석 대금 중 1닢은 관리·배달 수수료로 관리인 집(장터 집)에, 나머지는 무역주 원가로 지출
        stoneKeeper.home.money += 1;
        stoneKeeper.home.dailyEarned = (stoneKeeper.home.dailyEarned ?? 0) + 1;
        stoneKeeper.dailyPay = (stoneKeeper.dailyPay ?? 0) + 1;
        G.econStats.servicePaid += 1;
        addHouseLog(stoneKeeper.home, `${stoneKeeper.name}: 보온석 배달 수수료 +1닢`);
      }
      h.noStone = false;
      h.coldNights = 0;
    } else {
      h.noStone = true;
      h.coldNights = (h.coldNights || 0) + 1;
      if (h.coldNights === 1) {
        const cold = addChronicle({ kind: 'noStone', tpl: 'noStone', vars: { house: houseName(h) }, text: `${houseName(h)} 집이 보온석 값을 못 내 냉골에서 밤을 났다.`, who: fam.map((m) => m.id), houses: [homeIdx], causeId: findHouseChronicle(homeIdx, 'injury')?.id });
        for (const m of fam) rememberAlone(m, 'cold', d, cold.id); // 상대 없는 기억 (감정 넓히기)
      }
    }

    if (h.hunger >= 2 && h.hungerSince === undefined) {
      h.hungerSince = d;
      const hungry = addChronicle({
        kind: 'hunger',
        tpl: 'hunger',
        vars: { house: houseName(h) },
        text: `${houseName(h)} 집 곳간이 비어 식구들이 끼니를 굶었다.`,
        who: fam.map((m) => m.id),
        houses: [homeIdx],
        causeId: findHouseChronicle(homeIdx, 'injury', 'noStone')?.id,
      });
      for (const m of fam) rememberAlone(m, 'hunger', d, hungry.id); // 상대 없는 기억 (감정 넓히기)
    }

    // 굶주림·겨울 보온석 체납은 식구의 트라우마를 쌓고, 넉넉하고 따뜻하면 조금씩 누그러진다
    for (const m of fam) {
      if (h.hunger >= 2) addTrauma(m, 8, 'hunger');
      if (h.noStone) addTrauma(m, 10, 'cold');
      if (h.hunger === 0 && !h.noStone) addTrauma(m, -5);
    }

    // 일에 파묻혀 버티는 사람(트라우마 75 이상)은 식구 얼굴을 안 본다. 이레에 한 번 식구가 서운해한다
    if (d % 7 === 0) {
      for (const m of fam) {
        if (copingOf(m) !== '일에 몰두' || traumaBand(m) < 2 || !m.life) continue;
        const kin = fam.find((k) => k !== m && k.life);
        if (!kin) continue;
        recordMutualAction(m, kin, {
          aText: `괴로움을 잊으려 일에만 매달리다 ${kin.name}의 얼굴을 며칠째 제대로 보지 못했다.`,
          bText: `${J(m.name, '이', '가')} 요즘 집에 붙어 있질 않는다. 일만 하다 쓰러질 것 같다.`,
          tag: 'overwork',
          deltaA: -2,
          deltaB: -5,
        });
      }
    }
  }
}

/** "알릭네" 처럼 집을 부르는 이름 */
export const houseName = (h: Building) => {
  const f = family(h);
  const a = f[0];
  return a ? `${a.name}네` : h.lastName || '그';
};

/** 집 형편을 말로 */
export const means = (h: Building | null | undefined) => {
  if (!h || h.visitor) return '';
  const need = dailyMealsOf(h);
  const meals = pantryMealsOf(h);
  const days = need > 0 ? Math.floor((meals / need) * 10) / 10 : 0;
  const base =
    h.hunger >= 3 ? '며칠째 굶고 있다'
    : h.hunger >= 1 ? '끼니를 거른다'
    : h.noStone ? '보온석 값을 못 냈다'
    : h.money >= 40 ? '넉넉하다'
    : h.money >= 12 ? '그럭저럭 산다'
    : '빠듯하다';
  return need > 0 ? `${base} (식량 약 ${days}일분)` : base;
};

/**
 * 굶는 집의 어른이 무슨 수를 쓴다 (23시).
 * - 토석 재질: 손을 돌로 굳혀 강꾼이 된다
 * - 팔 수 있는 재질: 팔을 굳혀 잘라 판다
 * - 그 밖: 도둑질
 */
export const DESPERATE_CASH = 6;
/** 죽은 사람 값으로 치르는 돈 (village/wants.ts). 팔을 판 값은 rules/relicPrices.ts ARM이다 */
export const LIFE_PRICE = 40;
export const DESPERATE_AGGRESSION = 0.4;

export function desperate(reserved?: Npc) {
  const candidates = (h: Building) =>
    family(h).filter(
      (n) =>
        n !== reserved &&
        n.id !== P.tutorialMate?.id && // 길잡이의 동창 (prologue/schoolmate.ts)
        n.job !== '강꾼' &&
        n !== G.culprit &&
        !lostParts(n.body).length &&
        !n.fugitive &&
        !n.scholar && // 모아 둔 돈으로 사는 사람이다 (prologue/scholar.ts scholarUpkeep)
        n.key !== 'jail' &&
        !n.theft &&
        !n.transforming?.wholeBody && // 온몸을 바꾸는 중이면 다른 일을 시작하지 못한다
        !n.carry,
    );
  const cands = houses.filter((h) => h.hunger >= DESPERATE_HUNGER && h.money < DESPERATE_CASH && candidates(h).length);
  for (const h of cands) {
    const adults = candidates(h);
    // 식구를 지키려는 의리와 자기 생계 위기감이 큰 어른이 나선다
    const a = adults.sort((x, y) => y.tr.의리 + y.tr.자기보호 - (x.tr.의리 + x.tr.자기보호))[0];
    if (!chance(0.35 + (a.tr.의리 + a.tr.자기보호) / 400)) continue;
    const m = plainMat(a.mat);
    const isEarth = EARTH.includes(m);
    const isSell = SELLABLE.includes(m);
    if (!isEarth && !isSell) {
      steal(a);
      continue;
    }
    if (!indoor(a.x, a.y)) continue;
    chance(0.15); // 옛 실수 굴림. 난수 순서를 지키려고 남긴다
    beginTransform(a, isEarth);
  }
}

/**
 * 집 안에서 몸을 바꾸기 시작한다. 40분 동안 빛이 창틈으로 새고, 결과는 finishTransform에서.
 * 굶는 집 어른(desperate)과 스무 살에 강꾼이 되는 반 친구(village/comingOfAge.ts)가 함께 쓴다
 */
export function beginTransform(a: Npc, isEarth: boolean, wholeBody?: NonNullable<Npc['transforming']>['wholeBody']) {
  const h = a.home;
  const m = plainMat(a.mat);
  const d = dayOf();
  // 품일꾼과 이주민은 마을이 심심할 때 몸을 바꾸면 뒤틀린다. 그 밖에는 실수하지 않는다 (2026-12-29 사용자 결정)
  const fail = isExtra(a) && dullTown(d);
  if (wholeBody) {
    G.nextSettlers = Math.min(G.nextSettlers ?? Infinity, d + 1); // 다음 날 아침 이주민이 빈자리를 채운다
    G.teller = { ...(G.teller ?? { day: d }), home: { day: d, id: h.id } }; // 오늘은 이 집이다 (familyDevotion.ts)
  }
  a.transforming = { until: G.mins + 40, fail, isEarth, ...(wholeBody && { wholeBody }) };
  glowers.push({ n: a, c: MAT_COLOR[m] || [200, 200, 200], until: G.mins + 40 });
  if (wholeBody) return; // 이 경로의 조짐은 집 형편·부탁·소문에 남긴다
  if (h === P.home || awareOf(a.x, a.y, 'light')) {
    log(`한밤중, ${houseName(h)} 집 창틈으로 ${m} 빛이 샌다. 누군가 몸을 바꾸고 있다.`);
  } else {
    const [x, y] = outsideOf(h);
    emitWitnessedRumor({ x, y, topic: 'other', houseIdx: B.indexOf(h), t: `${houseName(h)} 집 창틈에서 한밤중에 빛이 샜대.` });
  }
}

/** 식구를 먹이려고 몸을 내놓은 일의 연대기 종류 */
const BODY_GIVEN = ['stoneHand', 'armSold'] as const;

/** 변환이 끝났다: 성공하면 강꾼이 되거나 팔을 팔고, 실패하면 뒤틀린다 */
export function finishTransform(a: Npc) {
  const tf = a.transforming!;
  const mat = plainMat(a.mat);
  a.transforming = null;
  if (!G.npcs.includes(a)) return;
  if (isCrafted(a)) tf.fail = false; // 옛 저장에서 바꾸던 중인 사람
  if (tf.wholeBody) {
    finishWholeBody(a, tf, tf.wholeBody);
    return;
  }
  if (tf.fail) {
    twistNpc(a);
    return;
  }
  if (tf.bond) { // 계약에서 풀려나려고 팔을 버렸다 (village/wants.ts). 계약은 knightSchool.ts settleSchool이 끝낸다
    a.body.왼팔.hp = 0;
    noteLimbLoss(a.body, '왼팔', { how: 'freed', mat });
    const text = `${J(a.name, '이', '가')} 계약에서 풀려나려고 제 왼팔을 버렸다.`;
    const e = addChronicle({ kind: 'bondCut', text, who: [a.id], houses: [B.indexOf(a.home)] });
    if (awareOf(a.x, a.y, 'sight') === 'seen') log(text);
    emitDoorstepRumor({ house: a.home, actorId: a.id, chronicleId: e.id, t: `${J(a.name, '이', '가')} 제 팔을 버렸대. 철의 기사한테서 벗어나려고 그랬다더라.` });
    return;
  }
  // 돌손은 몸에 붙은 채 굳은 팔이다 (강물을 떠내는 도구). 판 팔은 잘라 냈으니 잃는다
  if (tf.isEarth) (a.body.trans ??= {}).왼팔 = true;
  else {
    a.body.왼팔.hp = 0;
    noteLimbLoss(a.body, '왼팔', { how: 'hungrySale', mat });
  }
  const witnessed = a.home === P.home || awareOf(a.x, a.y, 'sight') === 'seen';
  // 굶주림 끝에 몸을 내놓은 일은 연대기에 남는다. 같은 집의 굶주림 → 체납 → 부상 순으로 원인을 잇는다
  // (실패해 뒤틀린 쪽은 twistNpc가 'twist'로 남기고, 본인의 최근 기록에 잇는다)
  // 같은 날 다른 사람이, 또는 같은 집에서 5일 안에 이미 올랐으면 새 줄 없이 아래 소문으로만 남긴다
  const homeIdx = B.indexOf(a.home);
  const arm = tf.isEarth ? undefined : tradeArm(a, tf.forFee);
  const armTpl = tf.forFee || arm?.kept ? undefined : 'armTraded'; // 가공비 때문에 판 팔과 유물로 만든 팔은 문장이 달라 틀을 쓰지 않는다
  const armText = arm && (tf.forFee ? `${J(a.name, '이', '가')} 식구의 몸을 유물로 만들 돈이 모자라 ${J(mat, '으로', '로')} 굳힌 왼팔을 팔았다.`
    : arm.kept ? `${J(a.name, '이', '가')} ${J(mat, '으로', '로')} 굳힌 왼팔을 잘라 유물로 만들었다.`
      : fill(CHRONICLE_TEMPLATES.armTraded[0], { actor: a.name, mat, price: `${arm.got}` }));
  const bodyEntry = !recentSameKind(BODY_GIVEN, homeIdx) ? addChronicle({
    kind: tf.isEarth ? 'stoneHand' : 'armSold',
    tpl: tf.isEarth ? 'stoneHand' : armTpl,
    roles: { actor: a.id },
    vars: { mat, ...(arm && { price: `${arm.got}` }) },
    text: tf.isEarth
      ? `${J(a.name, '이', '가')} 식구를 먹이려고 왼손을 돌로 굳혀 강꾼이 되었다.`
      : armText!,
    who: [a.id],
    houses: [homeIdx],
    causeId: findHouseChronicle(homeIdx, 'hunger', 'noStone', 'injury')?.id,
  }) : undefined;
  if (arm) arm.item.deathId = bodyEntry?.id;
  if (tf.isEarth) {
    a.job = '강꾼';
    if (witnessed) log(`날이 밝기 전, ${J(a.name, '이', '가')} 왼손을 오므린 채 돌로 굳혔다는 말이 돈다. 이제 강꾼이다.`);
    emitDoorstepRumor({
      house: a.home,
      actorId: a.id,
      chronicleId: bodyEntry?.id,
      t: `${J(a.name, '이', '가')} 손을 돌로 굳혔어. 강꾼 품삯이 좋거든. 그 손은 다시 안 돌아와.`,
    });
  } else {
    if (witnessed) log(armText!);
    emitDoorstepRumor({
      house: a.home,
      actorId: a.id,
      chronicleId: bodyEntry?.id,
      t: `${J(a.name, '이', '가')} 팔을 팔았대.`,
    });
  }
}

const THIEF_GOODS_ORDER = ['bread', 'stew', 'meat', 'egg', 'milk'] as const;
const WAKE_CHANCE_BASE = 0.08;
const WAKE_CHANCE_LOYAL = 0.12;

function hasPantryFood(h: Building): boolean {
  if (THIEF_GOODS_ORDER.some((id) => (h.goods?.[id] ?? 0) > 0)) return true;
  return Object.entries(h.pantry ?? {}).some(([id, q]) => q > 0 && CROPS[id]);
}

function hasStealableFood(h: Building): boolean {
  if (hasPantryFood(h)) return true;
  if (h === P.home && !P.gone && h.chest && Object.entries(h.chest.items).some(([id, q]) => q > 0 && foodInfoOf(id))) return true;
  return false;
}

function hasChestStealTarget(h: Building): boolean {
  if (h.money > 0) return true;
  if (h === P.home && !P.gone && h.chest) {
    if (h.chest.money > 0) return true;
    if (Object.entries(h.chest.items).some(([id, q]) => q > 0 && foodInfoOf(id))) return true;
  }
  return false;
}

/** 남의 집 곳간·궤짝을 훔치러 출발한다 (밤 23시). 목표 자리까지 걸어가 뒤진 뒤 자루를 들고 집으로 돌아온다 */
function steal(a: Npc) {
  if (a.theft || a.carry) return;
  ensureHouseFields(a.home);
  // 6장부터 부모가 옮겨 간 부모님 집도 털 집 후보다
  const pool = [...houses];
  if (family(parentsH).length) pool.push(parentsH);
  const candidates = pool.filter((h) => h !== a.home && (family(h).length > 0 || (h === P.home && !P.gone)));
  const withFood = candidates.filter(hasStealableFood);
  const v = rpick(withFood.length ? withFood : candidates);
  if (!v) return;
  a.theft = { victimIdx: B.indexOf(v), phase: 'go', startedAt: G.mins };
  a.path = [];
}

function refundStolen(n: Npc, v: Building | undefined) {
  const th = n.theft;
  if (!th || !v) return;
  ensureHouseFields(v);
  if (th.source === 'chest' && v.chest) {
    if (th.cash) v.chest.money += th.cash;
    else if (th.goodId && th.qty) addStock(v.chest.items, th.goodId, th.qty);
    else if (th.cropId && th.qty) addStock(v.chest.items, th.cropId, th.qty);
    return;
  }
  if (th.source === 'hidden' && v.hidden) {
    if (th.cash) v.hidden.money += th.cash;
    else if (th.goodId && th.qty) addStock(v.hidden.items, th.goodId, th.qty);
    else if (th.cropId && th.qty) addStock(v.hidden.items, th.cropId, th.qty);
    return;
  }
  if (th.goodId && th.qty) addStock(v.goods!, th.goodId, th.qty);
  else if (th.cropId && th.qty) addStock(v.pantry!, th.cropId, th.qty);
  else if (th.cash) v.money += th.cash;
}

export function clearTheft(n: Npc, refundVictim = false) {
  if (refundVictim && n.theft) refundStolen(n, B[n.theft.victimIdx]);
  if (n.carry?.purpose === 'steal') n.carry = null;
  n.theft = null;
  n.path = [];
}

function catchThief(n: Npc, v: Building | undefined) {
  clearTheft(n, true);
  n.jailedUntil = G.mins + 1440 * 2;
  const awareness = n.home === P.home || v === P.home ? 'seen' : awareOf(n.x, n.y, 'sound');
  const heard = '멀리서 고함과 발소리가 들린다';
  if (awareness === 'seen') log(`밤사이 ${J(n.name, '이', '가')} 남의 집에서 도둑질하다 경비병에게 잡혔다.`);
  else if (awareness === 'heard') log(`${heard}.`);
  reportDisturbance('theft', n.x, n.y, awareness === 'seen' ? `${J(n.name, '이', '가')} 도둑질하다 경비병에게 붙잡혔다` : heard);
  if (v) leaveAftermath(...outsideOf(v), 'repair'); // 비집고 들어가려던 문을 아침에 덧대 고친다
  const homeIdx = B.indexOf(n.home);
  const caught = addChronicle({
    kind: 'theft',
    tpl: v ? 'theftAt' : 'theft',
    roles: { actor: n.id },
    vars: v ? { house: houseName(v) } : undefined,
    text: `${J(n.name, '이', '가')} ${v ? houseName(v) + ' 집에서 ' : ''}도둑질하다 붙잡혔다.`,
    who: [n.id],
    houses: [homeIdx, v ? B.indexOf(v) : -1],
    causeId: findTheftCause(homeIdx)?.id,
  });
  // 고함만 들었으면 연대기 창에 이름 없이 남고, 이튿날 아침 한마디가 먼저 꺼낸다 (몸싸움과 같다, village/chronicleText.ts)
  if (awareness === 'heard' && !caught.playerWitnessed) caught.playerNoise = dayOf();
  if (v) {
    for (const victim of family(v)) {
      const strength = remorseStrength(n, victim, caught.day);
      if (strength) rememberDebt(n, victim.id, 'remorse', caught.day, caught.id, strength, 'theft');
      // 털릴 뻔한 집 식구는 붙잡힌 도둑을 기억한다 (주인공이 들킨 도둑질과 같은 털림 기억, village/playerGrudge.ts).
      // 앙갚음·비켜 감·말 걸기 첫마디·기분 카드가 이 기억을 읽는다. 난수를 쓰지 않는다.
      // 비밀을 가진 도둑(도둑 무리 등)은 뉘우침과 같이 새 기억으로 드러내지 않는다 (debtMemory.ts remorseStrength)
      if (privateParticipant(n.id) || privateParticipant(victim.id)) continue;
      const [robbed, days] = THOUGHT_VALUES.robbed;
      victim.thoughts = addThought(victim.thoughts ?? [], { targetId: n.id, kind: 'robbed', strength: robbed, day: caught.day, expires: caught.day + days, causeId: caught.id }, victim);
      reopenOldWound(victim, { targetId: n.id, kind: 'robbed', day: caught.day });
    }
  }
  rumor(`${J(n.name, '이', '가')} 도둑질하다 잡혔대.`, homeIdx, caught.id);
  if (v) addHouseLog(v, `${n.name}이(가) 도둑질을 하려다 경비병에게 잡혔다`);
}

function stolenLabelName(th: NonNullable<Npc['theft']>): string {
  if (th.goodId) return GOODS[th.goodId]?.name ?? ITEM_NAMES[th.goodId] ?? '물품';
  if (th.cropId) return CROPS[th.cropId]?.name ?? ITEM_NAMES[th.cropId] ?? '곡식';
  return '';
}

/** 현재 도둑질 중일 때 따라야 할 일과 반환 */
export function theftPlanFor(n: Npc): Plan | null {
  const th = n.theft;
  if (!th) return null;
  const v = B[th.victimIdx];
  if (th.phase === 'go' || th.phase === 'work') {
    const spotLabel = th.target === 'chest' ? '궤짝' : '곳간';
    return { key: 'steal', label: `${v ? houseName(v) : '남의'} 집 ${spotLabel}을 노린다`, zone: 'to', to: v };
  }
  const itemNm = stolenLabelName(th);
  return {
    key: 'stealReturn',
    label: itemNm ? `훔친 ${itemNm} 자루를 들고 집으로 돌아간다` : '훔친 돈을 들고 집으로 돌아간다',
    zone: 'home',
  };
}

function takeFromPantry(v: Building, th: NonNullable<Npc['theft']>): boolean {
  ensureHouseFields(v);
  for (const goodId of THIEF_GOODS_ORDER) {
    const avail = v.goods?.[goodId] ?? 0;
    if (avail <= 0) continue;
    const qty = Math.min(2, avail);
    addStock(v.goods!, goodId, -qty);
    th.goodId = goodId;
    th.qty = qty;
    th.source = 'goods';
    return true;
  }
  const cropEntry = Object.entries(v.pantry ?? {}).find(([id, q]) => q > 0 && CROPS[id]);
  if (cropEntry) {
    const [cropId, avail] = cropEntry;
    const qty = Math.min(2, avail);
    addStock(v.pantry!, cropId, -qty);
    th.cropId = cropId;
    th.qty = qty;
    th.source = 'pantry';
    return true;
  }
  return false;
}

function takeFromChest(v: Building, th: NonNullable<Npc['theft']>): boolean {
  if ((v.lock ?? 0) >= 2) return false;
  if (v === P.home && !P.gone && v.chest) {
    const foodEntry = Object.entries(v.chest.items).find(([id, q]) => q > 0 && foodInfoOf(id));
    if (foodEntry) {
      const [id, avail] = foodEntry;
      const qty = Math.min(2, avail);
      addStock(v.chest.items, id, -qty);
      if (GOODS[id]) th.goodId = id;
      else th.cropId = id;
      th.qty = qty;
      th.source = 'chest';
      return true;
    }
  }
  if (v.money > 0) {
    const amt = Math.min(4, v.money);
    v.money -= amt;
    th.cash = amt;
    th.source = 'pantry';
    return true;
  }
  if (v === P.home && !P.gone && v.chest && v.chest.money > 0) {
    const amt = Math.min(4, v.chest.money);
    v.chest.money -= amt;
    th.cash = amt;
    th.source = 'chest';
    return true;
  }
  return false;
}

function takeFromHidden(v: Building, th: NonNullable<Npc['theft']>): boolean {
  if (v !== P.home || P.gone || !v.hidden) return false;
  const hasAny = v.hidden.money > 0 || Object.values(v.hidden.items).some((q) => q > 0);
  if (!hasAny || !chance(0.2)) return false;
  const foodEntry = Object.entries(v.hidden.items).find(([id, q]) => q > 0 && foodInfoOf(id));
  const anyEntry = foodEntry ?? Object.entries(v.hidden.items).find(([, q]) => q > 0);
  if (anyEntry) {
    const [id, avail] = anyEntry;
    const qty = Math.min(2, avail);
    addStock(v.hidden.items, id, -qty);
    if (CROPS[id]) th.cropId = id;
    else th.goodId = id;
    th.qty = qty;
    th.source = 'hidden';
    return true;
  }
  if (v.hidden.money > 0) {
    const amt = Math.min(4, v.hidden.money);
    v.hidden.money -= amt;
    th.cash = amt;
    th.source = 'hidden';
    return true;
  }
  return false;
}

function stolenWhatText(th: NonNullable<Npc['theft']>): string {
  if (th.goodId && th.qty) {
    const info = GOODS[th.goodId];
    const nm = info ? info.name : ITEM_NAMES[th.goodId] ?? '물품';
    return `${nm} ${th.qty}${info ? info.unit : '개'}`;
  }
  if (th.cropId && th.qty) {
    const c = CROPS[th.cropId];
    return `${c ? c.name : '곡식'} ${th.qty}${c ? c.unit : '개'}`;
  }
  if (th.cash) return `${th.cash}닢`;
  return '';
}

function storeAtHomeSpot(n: Npc, v: Building, th: NonNullable<Npc['theft']>) {
  ensureHouseFields(n.home);
  const what = stolenWhatText(th);
  const victimIdx = B.indexOf(v);
  let lossId: number | undefined;
  if (what) {
    ensureHouseFields(v);
    const spot: 'pantry' | 'chest' | 'hidden' =
      th.source === 'chest' ? 'chest' : th.source === 'hidden' ? 'hidden' : 'pantry';
    v.robbedLog = [...(v.robbedLog ?? []), { day: dayOf(), what, spot }].slice(-5);
    // 피해 사실만 공개한다. 범인과 범인의 집안 형편은 적발 전에는 알려지지 않는다.
    lossId = addChronicle({ kind: 'theftLoss', tpl: 'theftLoss', vars: { house: houseName(v), building: v.name }, text: `밤사이 ${houseName(v)} 집(${v.name})에서 훔쳐 간 흔적이 남았다.`, houses: [victimIdx] }).id;
    leaveAftermath(...outsideOf(v), 'crate'); // 아침에 문 앞에 뒤집힌 상자와 쏟아진 짐이 남는다
  }
  if (th.goodId && th.qty) {
    addStock(n.home.goods!, th.goodId, th.qty);
    addHouseLog(n.home, `${n.name}: 밤사이 ${what}를 가져옴`);
    addNpcLog(n, `밤사이 ${houseName(v)} 집에서 ${what}를 훔쳐 왔다`);
    rumor(`${houseName(v)} 집 먹을 것이 밤새 없어졌대. 누군지는 다들 짐작만 해.`, victimIdx, lossId);
  } else if (th.cropId && th.qty) {
    addStock(n.home.pantry!, th.cropId, th.qty);
    addHouseLog(n.home, `${n.name}: 밤사이 ${what}를 가져옴`);
    addNpcLog(n, `밤사이 ${houseName(v)} 집에서 ${what}를 훔쳐 왔다`);
    rumor(`${houseName(v)} 집 곡식이 밤새 없어졌대. 누군지는 다들 짐작만 해.`, victimIdx, lossId);
  } else if (th.cash) {
    n.home.money += th.cash;
    addHouseLog(n.home, `${n.name}: 밤사이 ${what}을 가져옴`);
    addNpcLog(n, `밤사이 ${houseName(v)} 집에서 ${what}을 훔쳐 왔다`);
    rumor(`${houseName(v)} 집 돈이 밤새 없어졌대. 누군지는 다들 짐작만 해.`, victimIdx, lossId);
  }
  if (chance(0.55)) createSecret({ kind: 'theftRing', house: n.home, culprit: n, lootWhat: what || undefined });
  clearTheft(n);
}

/** 고형 가구(자루·궤짝) 위가 막혀 있으므로 바로 인접한 실내 바닥 칸을 목표로 고른다 */
function adjacentSpotFor(b: Building, spot: Pos, from: { x: number; y: number }): Pos {
  if (pass(spot[0], spot[1])) return spot;
  const cands: Pos[] = [];
  for (const [dx, dy] of D8) {
    const x = spot[0] + dx;
    const y = spot[1] + dy;
    if (insideHome(b, x, y) && tile[I(x, y)] === FLOOR && pass(x, y)) cands.push([x, y]);
  }
  if (!cands.length) return [b.door[0], b.door[1] - 1];
  cands.sort((a, c) => (Math.abs(a[0] - from.x) + Math.abs(a[1] - from.y)) - (Math.abs(c[0] - from.x) + Math.abs(c[1] - from.y)));
  return cands[0]!;
}

/** 곡식·물품·돈 도둑의 한 턴 이동·뒤지기·귀가·적발 처리. 행동을 맡았으면 true */
export function stepTheft(n: Npc, stepTo: (npc: Npc, cell: number) => void, wakeChanceOverride?: number): boolean {
  const th = n.theft;
  if (!th) return false;
  if (!G.npcs.includes(n) || n.fugitive || n.leaving || n.leavingWest || (n.jailedUntil && G.mins < n.jailedUntil)) {
    if (th.phase === 'return') dropCarryItem(n);
    clearTheft(n, false);
    return false;
  }
  const v = B[th.victimIdx];
  if (!v || G.mins - th.startedAt > 360) {
    if (th.phase === 'return') dropCarryItem(n);
    clearTheft(n, false);
    return false;
  }

  if (th.phase === 'go') {
    ensureHouseFields(v);
    if (!th.target) th.target = hasPantryFood(v) ? 'pantry' : 'chest';
    const spots = houseSpots(v);
    const spot = th.target === 'chest' ? spots.chest : spots.pantry;
    const atSpot = tile[I(n.x, n.y)] === FLOOR && insideHome(v, n.x, n.y) && cheb(n, { x: spot[0], y: spot[1] }) <= 1;
    if (!atSpot) {
      const targetPos = adjacentSpotFor(v, spot, n);
      if (!n.path.length) n.path = bfs(n.x, n.y, targetPos[0], targetPos[1]) ?? bfs(n.x, n.y, v.door[0], v.door[1]) ?? [];
      if (n.path.length) {
        n.key = 'steal';
        n.label = `${houseName(v)} 집 ${th.target === 'chest' ? '궤짝' : '곳간'}에 몰래 간다`;
        stepTo(n, n.path.shift()!);
        return true;
      }
      const insideVictim = indoor(n.x, n.y) && insideHome(v, n.x, n.y);
      if (!insideVictim && cheb(n, { x: v.door[0], y: v.door[1] }) > 1) {
        clearTheft(n);
        return false;
      }
    }

    // 목표 자리에 도착: 쇠 자물쇠 궤짝이면 열지 못하고 곳간으로 돌아서거나 빈손으로 나간다
    if (th.target === 'chest' && (v.lock ?? 0) >= 2) {
      if (hasPantryFood(v)) {
        th.target = 'pantry';
        n.path = [];
        return true;
      }
      if (!takeFromHidden(v, th)) {
        clearTheft(n);
        return true;
      }
      n.carry = {
        cropId: th.cropId ?? '',
        goodId: th.goodId,
        cash: th.cash,
        qty: th.qty ?? 1,
        purpose: 'steal',
        targetHouseIdx: B.indexOf(n.home),
      };
      th.phase = 'return';
      th.caught = chance(0.35);
      th.catchAfter = th.caught ? 1 + R(2) : undefined;
      const itemNm = stolenLabelName(th);
      n.key = 'stealReturn';
      n.label = itemNm ? `훔친 ${itemNm} 자루를 들고 집으로 돌아간다` : '훔친 돈을 들고 집으로 돌아간다';
      n.path = [];
      return true;
    }

    th.phase = 'work';
    th.workLeft = th.target === 'chest' && v.lock === 1 ? 3 : 1;
    n.key = 'steal';
    n.label = th.target === 'chest' ? `${houseName(v)} 집 궤짝을 살핀다` : `${houseName(v)} 집 곳간을 살핀다`;
    n.path = [];
    return true;
  }

  if (th.phase === 'work') {
    // 나무 빗장을 비트는 동안 매 턴, 그 집에서 자는 어른이 소리를 듣고 깰 수 있다 (주인공 잠은 끊지 않는다)
    if (th.target === 'chest' && v.lock === 1) {
      const sleepers = family(v).filter((m) => m !== n && m.key === 'sleep');
      for (const m of sleepers) {
        const wakeProb = wakeChanceOverride !== undefined ? wakeChanceOverride : m.tr.의리 >= 60 ? WAKE_CHANCE_LOYAL : WAKE_CHANCE_BASE;
        if (chance(wakeProb)) {
          if (v === P.home || n.home === P.home || awareOf(n.x, n.y, 'sight') === 'seen') {
            log(`${houseName(v)}네 식구가 깨어 소리를 지른다.`);
          }
          catchThief(n, v);
          return true;
        }
      }
    }

    th.workLeft = (th.workLeft ?? 1) - 1;
    if (th.workLeft > 0) {
      n.key = 'steal';
      n.label = th.target === 'chest' ? `${houseName(v)} 집 궤짝 빗장을 비튼다` : `${houseName(v)} 집 곳간을 뒤진다`;
      return true;
    }

    let stoleOk: boolean;
    if (th.target === 'pantry') {
      stoleOk = takeFromPantry(v, th);
      if (!stoleOk) {
        if ((v.lock ?? 0) < 2 && hasChestStealTarget(v)) {
          th.target = 'chest';
          th.phase = 'go';
          n.path = [];
          return true;
        }
        stoleOk = takeFromHidden(v, th);
      }
    } else {
      stoleOk = takeFromChest(v, th) || takeFromHidden(v, th);
    }

    if (!stoleOk) {
      clearTheft(n);
      return true;
    }

    n.carry = {
      cropId: th.cropId ?? '',
      goodId: th.goodId,
      cash: th.cash,
      qty: th.qty ?? 1,
      purpose: 'steal',
      targetHouseIdx: B.indexOf(n.home),
    };
    th.phase = 'return';
    th.caught = chance(0.35);
    th.catchAfter = th.caught ? 1 + R(2) : undefined;
    const itemNm = stolenLabelName(th);
    n.key = 'stealReturn';
    n.label = itemNm ? `훔친 ${itemNm} 자루를 들고 집으로 돌아간다` : '훔친 돈을 들고 집으로 돌아간다';
    n.path = [];
    return true;
  }

  if (th.caught && !indoor(n.x, n.y)) {
    th.catchAfter = (th.catchAfter ?? 0) - 1;
    const nearGuard = G.npcs.some((g) => g !== n && FIGHTERS.includes(g.job) && !g.jailedUntil && cheb(n, g) <= 6);
    if (nearGuard || th.catchAfter <= 0) {
      catchThief(n, v);
      return true;
    }
  }

  const itemNm = stolenLabelName(th);
  n.key = 'stealReturn';
  n.label = itemNm ? `훔친 ${itemNm} 자루를 들고 집으로 돌아간다` : '훔친 돈을 들고 집으로 돌아간다';

  const spots = houseSpots(n.home);
  const dest = th.cash ? spots.chest : spots.pantry;
  const homeSpot = adjacentSpotFor(n.home, dest, n);
  const insideHomeFloor = tile[I(n.x, n.y)] === FLOOR && insideHome(n.home, n.x, n.y);

  if (!insideHomeFloor) {
    if (stepTowardHouseDoor(n, n.home, stepTo)) {
      if (th.caught) {
        catchThief(n, v);
        return true;
      }
      // 자기 집 문에 닿았으면 집 안 곳간·궤짝 곁 바닥 칸으로 들어간다 (문 위에서는 아직 넣지 않는다)
      const entry = bfs(n.x, n.y, homeSpot[0], homeSpot[1]) ?? bfs(n.x, n.y, n.home.door[0], n.home.door[1] - 1) ?? [];
      if (entry.length) {
        n.path = entry;
        stepTo(n, n.path.shift()!);
        return true;
      }
      // 안쪽으로 길이 전혀 없으면 문 안에서 넣는다
      storeAtHomeSpot(n, v, th);
      return true;
    }
    if (!n.path.length && !arrivedAtHouse(n, n.home)) {
      dropCarryItem(n);
      clearTheft(n, false);
      return false;
    }
    return true;
  }

  // 집 안 바닥에 들어섰다: 자기 집 곳간(돈이면 궤짝) 곁 칸에 닿아야 넣는다
  if (cheb(n, { x: dest[0], y: dest[1] }) > 1) {
    if (!n.path.length) n.path = bfs(n.x, n.y, homeSpot[0], homeSpot[1]) ?? [];
    if (n.path.length) {
      stepTo(n, n.path.shift()!);
      return true;
    }
    // 곳간·궤짝 칸까지 길이 없으면 문 안 첫 칸에서 넣는다
  }

  if (th.caught) {
    catchThief(n, v);
    return true;
  }
  storeAtHomeSpot(n, v, th);
  return true;
}

/** 마을 사람이 뒤틀린다 (배고픔 변환 실패 또는 여관 난동 우발 폭주). 식구가 플레이어에게 도움을 청한다 */
export function twistNpc(a: Npc, reason: 'desperate' | 'tantrum' | 'tantrumHome' | { wholeBody: true; aggr: boolean; /** 떠민 사람들 */ whole?: NonNullable<Npc['transforming']>['wholeBody']; /** 마을 밖, 주인공 눈앞에서 일어났다. 식구가 숨기지 못한다 */ away?: true } = 'desperate'): Foe {
  if (!G.monthRun && seen(a.x, a.y)) playSfx('twist_roar', a);
  const h = a.home;
  const m = plainMat(a.mat); // '전기 (2단계)'의 꼬리말은 갑옷 재질이 아니다
  const c = MAT_COLOR[m] || [200, 200, 200];
  const hn = houseName(h);
  h.lastName = hn;
  const soul = twistedSoul(a, typeof reason === 'object' ? reason.whole : undefined); // 뒤틀리는 순간의 버릇과 원한
  removeNpc(a);
  noteRecent({ kind: 'twistedSeen' });
  // 무너져서 뒤틀린 경우(여관·집): 쌓인 괴로움을 못 이겨 팔을 굳히려다 빛 속에서 제어를 놓친다.
  // 뒤틀림은 감정 때문이 아니라 변환 중 신경 제어에 실패해서 일어난다(세계관 3장)
  const isTantrum = reason === 'tantrum' || reason === 'tantrumHome';
  const wholeBody = typeof reason === 'object' ? reason : undefined;
  const wholeWitnessed = wholeBody ? wholeBody.away || awareOf(a.x, a.y, 'sight') === 'seen' : undefined;
  const brokeAtHome = reason === 'tantrumHome';
  const placeName = brokeAtHome ? `${hn} 집` : innH.name;
  const pos = isTantrum || wholeBody ? [a.x, a.y] : indoor(a.x, a.y) ? [h.door[0], h.door[1] + 1] : [a.x, a.y];
  const f: Foe = {
    kind: 'tw', name: '뒤틀린 자', mat: m, x: pos[0], y: pos[1], ...TWISTED_BODY, hit: 0.5, color: c, sleep: 0,
    aggr: wholeBody ? wholeBody.aggr : isTantrum ? true : chance(DESPERATE_AGGRESSION), sight: 6, slow: true, origin: a.name, originHome: h, originJob: a.job, born: G.mins, soul, needTier: 0,
    desc: wholeBody ? '온몸을 바꾸다 뒤틀린 사람이다.' : isTantrum
      ? `${placeName}에서 쌓인 괴로움을 못 이겨 팔을 굳히려다 신경 제어를 놓친 ${a.name}. ${J(m, '이', '가')} 팔과 가슴을 덮었다.`
      : `어제까지 ${J(a.job, '이었던', '였던')} ${a.name}. ${J(m, '이', '가')} 왼팔에서부터 뒤틀려 온몸을 덮었다.`,
  };
  G.foes.push(f);
  const twist = transferLifeToTwisted(
    a,
    f,
    wholeBody ? '온몸을 바꾸는 도중 뒤틀렸다.' : isTantrum
      ? `${placeName}에서 괴로움을 못 이겨 팔을 굳히려다 빛 속에서 신경 제어를 놓쳐 ${m} 갑옷으로 뒤틀렸다.`
      : `굶주림 끝에 몸을 바꾸다 실수해 ${m} 갑옷이 온몸을 뒤덮고 뒤틀렸다.`,
    wholeWitnessed,
  );
  const fam = family(h);
  const awareness = h === P.home ? 'seen' : awareOf(a.x, a.y, 'sound');
  for (const mem of fam) {
    addTrauma(mem, 30, 'twisted', a.name);
    rememberAlone(mem, 'grief', dayOf(), twist?.id); // 식구를 잃은 슬픔 (죽음과 같은 기억, 다음 단계 7)
  }
  if (isTantrum) {
    const placeBid = B.indexOf(brokeAtHome ? h : innH);
    for (const witness of G.npcs) {
      if (witness.home === h) continue; // 식구는 위에서 이미 더 크게 받았다
      if (bidA[I(witness.x, witness.y)] !== placeBid && cheb(witness, f) > 4) continue;
      addTrauma(witness, 20, 'twistSeen', a.name);
      rememberAlone(witness, 'shaken', dayOf(), twist?.id); // 눈앞의 뒤틀림 (다음 단계 7 상태 전염)
    }
    if (awareness === 'seen') {
      log(`${placeName}에서 고함 소리와 함께 비명이 터진다! ${J(a.name, '이', '가')} 괴로움을 못 이겨 팔을 굳히려다 빛 속에서 제어를 놓쳐 그 자리에서 뒤틀려 버렸다!`);
    } else if (awareness === 'heard') log(`멀리서 ${brokeAtHome ? h.name : innH.name} 쪽 비명이 들린다.`);
    rumor(
      brokeAtHome
        ? `${hn} 집에서 ${J(a.name, '이', '가')} 그만 뒤틀려 버렸대. 요즘 통 밖에 안 나오더니.`
        : `여관에서 ${J(a.name, '이', '가')} 난동을 부리다 그만 뒤틀려 버렸대. 여관 안이 아수라장이 됐대.`,
      B.indexOf(h),
      twist.id,
    );
    return f;
  }
  const pleader = fam[0];
  // 4번: 의리가 높고 연방 신뢰가 낮은 가구는 뒤틀린 식구를 바로 알리지 않고 집 안·헛간에 몰래 숨긴다
  const avgLoyalty = fam.length ? fam.reduce((s, m) => s + m.tr.의리, 0) / fam.length : 0;
  const avgCred = fam.length ? fam.reduce((s, m) => s + m.tr.연방신뢰, 0) / fam.length : 100;
  if (pleader && !wholeBody?.away && h !== innH && h !== P.home && avgLoyalty >= 60 && avgCred < 50) {
    const hidden = createSecret({ kind: 'twistedKin', house: h, culprit: pleader, hiddenFoe: f, hiddenName: a.name });
    if (hidden) {
      const safeSpot = hideSpot(h); // 지하실 구석방 (map/cellars.ts)
      f.x = safeSpot[0];
      f.y = safeSpot[1];
      f.hidden = true;
      f.settled = true;
      f.aggr = false;
      f.sleep = 12;
      addHouseLog(h, `${J(a.name, '이', '가')} 뒤틀렸으나 식구들이 문 걸어 잠그고 헛간에 숨겼다`);
      if (wholeBody) {
        const text = '그 집 문이 굳게 잠겼다.';
        if (wholeWitnessed) log(text);
        else rumor(text, h.id);
        return f;
      }
      if (awareOf(a.x, a.y, 'sight') === 'seen') {
        log(`${hn} 집에서 묵직한 문 잠기는 소리가 들린다. 안에서 무언가 숨기는 기색이다.`);
      } else {
        // 숨기는 식구가 제 입으로 퍼뜨리지 않는다. 집 밖 문 앞에서 깨어 있던 사람만 듣는다
        const [ox, oy] = outsideOf(h);
        emitWitnessedRumor({
          x: ox, y: oy, topic: 'other', houseIdx: B.indexOf(h),
          t: `${hn} 집에서 한밤중에 문을 굳게 걸어 잠갔다더라.`,
        });
      }
      return f;
    }
  }
  if (wholeBody) {
    if (wholeWitnessed) log(`${J(a.name, '이', '가')} 온몸을 바꾸다 뒤틀렸다.`);
    else rumor('온몸을 바꾸다 뒤틀린 사람이 있대.', B.indexOf(h));
    return f;
  }
  if (awareness === 'seen') {
    log(`${hn} 집에서 비명이 터진다. ${J(a.name, '이', '가')} 몸을 바꾸다 실수했다. ${m} 갑옷이 온몸을 뒤덮는다.`);
  } else if (awareness === 'heard') log(`멀리서 ${h.name} 쪽 비명이 들린다.`);
  rumor(`${J(a.name, '이', '가')} 뒤틀렸어. 굶다가 손가락 하나 팔려던 거래.`, undefined, twist.id);
  const atHome = !onTheRun() && indoor(P.x, P.y) && bidA[I(P.x, P.y)] === P.home.id;
  const nearP = cheb(P, f) <= 12;
  if (pleader && !P.gone && !pMonster() && (atHome || nearP)) {
    choose(`${pleader.name}(${a.name}의 식구)가 ${atHome ? '네 집 문을 두드린다' : '달려와 네 소매를 붙잡는다'}. “저 안에 아직 ${a.name}이 있어. 헌터들이 깨기 전에… 제발.”`, [
      {
        label: '먹을 것을 쥐여주고 황무지로 데려간다 (10닢)',
        disabled: G.money < 10,
        fn: () => {
          // 먹이를 준 사람을 따른다 (욕구 3단계 소속)
          G.money -= 10;
          f.follow = true;
          f.aggr = false;
          f.provoked = false;
          pleader.met = true;
          for (const m of fam) addBond(m, 25);
          log('먹을 것을 내밀자 그것이 받아 먹는다. 이제 너를 따라온다. 헌터들이 깨기 전에 서쪽 황무지 경계 너머까지 데려가야 한다.');
        },
      },
      {
        label: '헌터를 깨워 알린다',
        fn: () => {
          f.hunted = true;
          for (const m of fam) addBond(m, -25);
          log('헌터와 경비병의 집 문을 두드렸다. 등불이 하나둘 켜진다.');
          rumor('누가 헌터를 깨웠대. 그 집 식구들이 그 얼굴을 기억한대.');
        },
      },
      {
        label: '모른 척한다',
        fn: () => {
          addBond(pleader, -5);
          log(atHome ? '너는 문을 닫는다.' : '너는 소매를 빼고 돌아선다.');
        },
      },
    ], pleader);
  }
  return f;
}

/** 쓰러진 사람이 버티는 날수. 쓰러진 날로부터 사흘째 21시 결산까지 의원이 일으키지 못하면 죽는다 (의원은 그 사이 16시에 세 번 본다) */
export const DOWNED_DAYS = 3;

/**
 * 21시 결산 뒤: 쓰러진 지 사흘이 된 사람은 숨이 멎는다.
 * 쓰러진 날이 적히지 않은 쓰러진 사람(옛 저장 등)은 오늘부터 센다. 일어난 사람은 적어 둔 날을 지운다
 */
export function stepDownedDeaths(d: number) {
  for (const n of G.npcs.slice()) {
    if (!isDowned(n.body)) {
      delete n.downSince;
      continue;
    }
    if (n.downSince === undefined) {
      n.downSince = d;
      continue;
    }
    if (d - n.downSince < DOWNED_DAYS) continue;
    if (n.partyRole) continue; // 토벌대 네 사람은 토벌에서 쓰러져도 죽지 않는다 (docs/quest-board-party.md)
    if (isCrafted(n)) {
      // 의원을 일으킬 사람은 의원밖에 없다. 제 손으로 약을 쓰고 일어난다. 아무도 업어 가지 못한 사람은 의원 1층에 눕힌다
      if (n.job === '의원') raiseDowned(n);
      else if (n.carriedBy === undefined && !inClinic(n) && !rescuerOf(n)) ({ x: n.x, y: n.y } = clinicBed(n));
      continue;
    }
    const home = n.home;
    const died = npcDie(n, '쓰러진 채 일어나지 못하고');
    rumor(`${houseName(home)} 집 ${J(n.name, '이', '가')} 끝내 일어나지 못했대. 의원 손이 닿지 않았다나.`, B.indexOf(home), died?.id);
  }
}

/** 하룻밤에 몸통이 축나는 만큼: 냉골과 굶주림 (사람 몸통은 12) */
const COLD_WEAR = 2;
const HUNGER_WEAR = 1;

/**
 * 냉골이나 굶주림이 길어진 집에서는 가장 어린 사람부터 몸이 축난다 (23시, 난수 없음).
 * 아무도 늙지 않으니, 가장 약한 것은 아직 다 자라지 않은 몸이다.
 * 주사위로 죽지 않는다. 며칠에 걸쳐 일을 못 하고, 앓고, 쓰러진 다음에야 죽는다. 그사이 의원·이웃·주인공이 손쓸 수 있다
 * (쓰러짐과 의원은 stepDownedDeaths·village/downedHelp.ts 규칙 그대로).
 * 하룻밤에 새로 쓰러지는 사람은 마을에 하나이고, 이야기꾼이 물러선 날(paceOf calm)에는 쓰러지기 직전에서 멈춘다.
 */
export function wearHardHouses(d: number) {
  let mayFall = paceOf(d) !== 'calm' && !G.npcs.some((n) => isDowned(n.body));
  const wearOf = (h: Building) => (h.noStone && (h.coldNights ?? 0) >= WASTING_COLD ? COLD_WEAR : 0) + (h.hunger >= WASTING_HUNGER ? HUNGER_WEAR : 0);
  const worn = houses.filter((h) => wearOf(h) > 0)
    .sort((a, b) => (b.coldNights ?? 0) + b.hunger - (a.coldNights ?? 0) - a.hunger || B.indexOf(a) - B.indexOf(b));
  for (const h of worn) {
    const weak = family(h).filter((n) => !isDowned(n.body)).sort((a, b) => a.age - b.age || a.id - b.id)[0];
    if (!weak) continue;
    const trunk = weak.body.몸통;
    trunk.hp = Math.max(mayFall ? 0 : 1, trunk.hp - wearOf(h));
    if (trunk.hp > 0) continue;
    mayFall = false;
    addNpcLog(weak, '춥고 굶은 밤을 못 이기고 쓰러졌다');
    if (h === P.home) log(`${J(weak.name, '이', '가')} 자리에서 일어나지 못한다. 굶고 떨던 몸이 끝내 버티지 못했다.`);
    rumor(`${houseName(h)} 집 ${J(weak.name, '이', '가')} 쓰러졌대. 며칠을 못 먹고 떨었다던데.`, B.indexOf(h));
  }
}

/** 보온석 없는 집의 밤 (23시) */
export function coldNight() {
  for (const h of houses) {
    const fam = family(h);
    if (!fam.length || !h.noStone) continue;
    const [x, y] = outsideOf(h);
    const witnessed = h === P.home || awareOf(x, y, 'sight') === 'seen';
    if (witnessed) log(`${houseName(h)} 집엔 오늘 보온석이 들어가지 않았다. 창이 어둡다.`);
    if (!witnessed && (h.coldNights ?? 0) <= 1) {
      emitWitnessedRumor({
        x, y, topic: 'other', houseIdx: B.indexOf(h), seedIds: fam.map((n) => n.id),
        t: `${houseName(h)} 집은 보온석을 못 들여 방이 차갑다더라.`,
      });
    }
  }
}
