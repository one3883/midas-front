// 플레이어가 버튼·키로 하는 행동: 걷기, 말 걸기, 장사, 이슬 뿌리기.

import { ownsGear } from '../rules/weapons';
import { shownPlace } from '../rules/shownNames';
import { hallDungeonTurn, touchDungeonThing } from '../village/hallDungeon';
import { eternalTurn, touchEternal } from '../village/eternal';
import { dormant } from '../units/postZones';
import { roadPackById } from '../map/southwestRoadPacks';
import { partyFights } from '../units/questFight';
import { touchSouthwest } from '../village/southwest';
import { bringParty, caveDir, caveWay, deckStep, pitFall, pitHurt } from './deck';
import { farmBusy } from './farmWork';
import { PLAYER_STEP_MS } from '../rules/movement';
import { creatorStepMul, testOn } from './creatorMode';
import { J } from '../core/korean';
import { hash01, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { ChoiceOption, FarmAnimal, Npc, VillageSecret } from '../core/types';
import { CB, startCombat } from '../combat/combat';
import { combatStep } from '../combat/combatInput';
import { maybeEncounter, stepRoadGuardProximity } from '../combat/encounters';
import { stepOuting } from '../combat/outing';
import { B, H, I, W, bidA, epass, indoor, innH, moatCells, pass, pavedAt, pillarH, school, stairWay, tile, warpIn, warpOut } from '../map/map';
import { CROP_IDS } from '../map/crops';
import { D8, canStep as canStepCell, cheb } from '../map/path';
import { DOOR, RIVER, LAKE } from '../map/tiles';
import { chaseTalk } from '../prologue/ch4';
import { hidingTalk } from '../prologue/ch6';
import { scholarTalk } from '../prologue/scholar';
import { classmateTalk, companionOptions } from '../prologue/classmate';
import { festivalTalk } from '../village/festival';
import { comingOfAgeTalk } from '../village/comingOfAge';
import { mateOptions } from '../village/classmateCompanion';
import { heardBefore, isPartyMember, partyTalkLine } from '../village/questParty';
import { restorePersonOptions } from '../prologue/restore';
import { outerZoneOfMat, tryGatherOuter } from '../village/outerZones';
import { carriedCorpseMenu, corpseById, corpseMenu, corpseNearP, nearCrematorium, syncCarriedCorpse } from '../map/corpses';
import { ch3Blocks, ch3Talk } from '../prologue/ch3';
import { moveHint, render } from '../render/render';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { stepSound } from './footstep';
import { lightWick, wickReady } from './fieldRelics';
import { hushed, smallGame } from '../units/unnoticed';
import { RIDE_STEP, carryRider, horseOffers, riding } from '../village/horses';
import { LINES, talkLine } from '../units/dialogue';
import { dodgeBody } from '../village/oddHouse';
import { family, who } from '../units/people';
import { type Unit, attitudeOf, checkDiscovery, isFoeUnit } from '../units/awareness';
import { addBond } from '../units/relations';
import { npcAt } from '../units/occupancy';
import { isSeated, playerSeat } from '../units/seats';
import { skipJail } from '../village/federation';
import { recordHouseholdHelp, recordPlayerBond, refuseByPlayer, rememberPleaTurnedAway } from '../village/lifeStories';
import { PLAYER_ID } from '../units/thoughts';
import { addChronicle, findHouseChronicle, findRecentChronicle, hungerCause, pendingTheftLoss } from '../village/chronicle';
import { addLifeMoment } from '../village/playerLife';
import { setCallback } from '../village/callbacks';
import { askNews, canAskNews, pleaLine } from '../village/askNews';
import { canComfortToday, comfort, comfortWays } from '../village/comfort';
import { easeWhole, wholeGlow, wholeReasons } from '../village/familyDevotion';
import { layerState, playBetrayScene, revealNextLayer } from '../village/innerLayers';
import { canPointKeepsake, pointKeepsake } from '../village/quirks';
import { canAskTaste, canGiftToday, giftableItems, giftCalm, giveGift, isFoodItem, itemName, tasteHintFrom } from '../village/gifts';
import { fugitiveMeet } from '../village/visitors';
import { cannotLearn, payToLearn, SCHOOL_FEE, teacherOf } from '../village/knightSchool';
import { readSign } from '../village/wayfinding';
import { signAt, signNear } from '../rules/wayfinding';
import { playerLockedDoor, refusesPlayerTrade } from '../village/shopClosure';

/** 원한 깊은 장사꾼의 거절 (village/shopClosure.ts refusesPlayerTrade) */
const TRADE_REFUSE = ['너한테 팔 물건은 없어.', '딴 데 가서 알아봐.', '네 돈은 안 받아.'];
import { handParcel, parcelFor } from '../village/questBoard';
import { omenLine, tellerReach, tellerReady } from '../village/fortune';
import { atCounter, counterReach, shopLockedNotice, storeMenu } from '../village/shops';
import { LIVESTOCK_LABELS } from '../village/households';
import { inspectPillarMenu, mysteryOptions, mysteryTalk } from '../village/mystery';
import { rumorTruthOptions } from '../village/rumorTruth';
import { PLAYER_BARN_COST, animalNearP, careAnimalByPlayer, harvestAnimalByPlayer, playerBarnState } from '../village/livestock';
import { homeOrderDaysLeft, homeWork, matsText, openHomeWorks, orderHomeWork, workBlocker } from '../village/homeWorks';
import { artisanOfMood, intactLimbsOf, matPartPrice, moodBlockedDoor, moodBuilding, rescueHalfTwisted, submitMoodMaterials, takeMatPartFromNpc } from '../village/artisanMood';
import { notePlayerHeard, rumor, rumorOf } from '../village/rumor';
import { pleaToPlayer } from '../village/plea';
import { dueScene, pleaScene } from '../village/scenes';
import { activeSecrets, coverSecretWithAid, eavesdropInnRumors, extortSecret, inspectSecretAtHouse, reportSecretToCaptain, secretForHouse, secretHouseLabel, secretResolutionHook } from '../village/secrets';
import { openRoadVisitorMenu, stepNightWitness, stepRoadsideWorldEffects } from '../village/roadside';
import { openArtisanStore, openBakeryInnStore, openFisherStore, openHunterStore, openMerchantStore } from '../village/npcStores';
import { openLimbShop } from '../ui/limbShop';
import { debtOptions } from './debt';
import { villageBriefingText } from '../village/briefing';
import { step, stepWorld } from '../world';
import { isDowned } from '../units/body';
import { type Delivery, carriedDowned, doctorOnDuty, dropCarriedDowned, inClinic, pickUpDowned, syncCarriedDowned, treatInClinic, waitingInClinic } from '../village/downedHelp';
import { PLAYER_DOWNED_FEE } from '../village/tradeEconomy';
import { canChipIn, chipIn, dueTurnedDown, settleDue, wantLine } from '../village/wants';
import { thankGiver } from '../village/traces';
import { giveRelic, payFeeAsPlayer, playerUses, relicsFor, spareBody, unpaidBody } from '../village/relicTrade';
import { WHOLE } from '../rules/relicPrices';
import { LIFE_PRICE, DOWNED_DAYS, INJURY_FEE, canSponsorInjury, canSponsorWarmth, sponsorWarmth, treatInjury } from '../village/economy';
import { BAG_FIRST, BAG_FULL_MSG, countItem, hasRoom, ITEM_NAMES } from './inventory';
import { COAL_PRICE, artisanShortages, buySmithCoal, hasAny, hearArtisanShortages, sellGathered, sellableOne, shortageSaleTag, withShortageLine } from './gathering';
import { CARPENTER_BUYS, HERB_PRICES, SMITH_BUYS, TAILOR_BUYS, newlyMined } from '../rules/gathering';
import { P, facingUnit, pMonster } from './player';
import { cancelFishing, fishingActive } from './fishingMini';
import { inLake, noteWaterEdge } from '../units/lakeLife';
import { nearAnyStorage, openAnyStorageMenu } from './storageMenu';
import { TIER_TOOLS, TOOL_TIERS, UPGRADE_INGOTS, UPGRADE_OVERNIGHT, collectUpgrade, nextTier, orderUpgrade, tieredName, toolTier, upgradeBlockReason, upgradeReady } from '../rules/tools';
import { openMachineMenu, openPlacedChestMenu, placedChestAt, placedMachineAt } from './placeables';
import { canLearn, ingredientText, learnRecipe, learnableFrom, recipesTaughtBy } from '../rules/recipes';
import { LOCKPICK_PRICE, buyLock, buyLockpick } from '../village/storage';
import { exhausted } from './stamina';
import { trainingOptions } from './training';
import { skyTalk } from './skyIsland';
import { armWorkExtra, legStepMul, noteLegSlow } from './limbLoss';
import { SPRING_STEP_MUL, springLegs, springVillageStep } from './limbs';
import { equipped } from './relics';
import { relicReady, markDailyRelicUse } from './relicUse';
import { receive } from './pickup';
import { bodyNearP, ladenWith, liftBody } from './bodyCarry';
import { inspectBodies, laidNearP } from '../village/laidBodies';

export { LOCKPICK_PRICE, buyLock, buyLockpick };

/** n턴 동안 세계를 돌리고 화면을 그린다 */
export function act(n: number) {
  for (let k = 0; k < n; k++) stepWorld();
  render();
}

/** 짧은 손일에 더 드는 n턴. 밭일처럼 남은 걸음을 몰아 걷지 않는다 (act로 돌리면 주민이 몇 칸씩 휙 지나간다) */
const shortWork = (n: number) => {
  for (let k = 0; k < n; k++) step();
};

/** 가축 일(젖 짜기·털 깎기·달걀 줍기·먹이 주기)을 했으면 못 쓰는 팔만큼 시간을 더 흘린다 (player/limbLoss.ts) */
export function animalHandWork(done: boolean) {
  if (done) shortWork(armWorkExtra(P, '가축 일'));
}

/** 호수에 헤엄쳐 들어갈 수 있는지 (뒤틀린 갑옷 몸은 가라앉고, 시체를 진 채로는 못 헤엄친다) */
const canSwim = () => !pMonster() && !ladenWith();

/** 이 물 칸으로 헤엄쳐 갈 수 있는지. 성 안 개울과 호수에는 들어가지 못한다. 이미 그 물에 있던 옛 기록은 걸어 나올 수 있다 */
const swimTo = (x: number, y: number) => inLake(x, y) && canSwim() && (!moatCells.has(I(x, y)) || inLake(P.x, P.y));

/** 한 칸 걷기. (0, 0)이면 제자리 (집·학교에서는 수련). 전투 중이면 전투 이동 */
export function move(dx: number, dy: number) {
  if (CB) {
    combatStep(dx, dy);
    return;
  }
  if (G.dead || G.paused || G.monthRun || P.gone) return;
  if (P.jailedUntil > G.mins) {
    skipJail();
    return;
  }
  if (dx === 0 && dy === 0) {
    const b = bidA[I(P.x, P.y)];
    if (indoor(P.x, P.y) && (b === P.home.id || b === school.id) && !pMonster()) {
      const before = Math.floor(P.skill);
      P.skill = Math.min(10, P.skill + 0.01);
      if (Math.floor(P.skill) > before) log(`손끝 감각이 한결 또렷해졌다. 수련도 ${Math.floor(P.skill)}.`);
      else if (G.tick % 60 === 0) log('눈을 감고 손끝 감각을 다듬는다.');
    }
    step();
    return;
  }
  // 걸음 박자: 앞 걸음이 끝나기 전에는 다음 걸음을 떼지 않는다 (어느 입력이든 같은 속도)
  const now = performance.now();
  // 한 걸음은 길어야 0.4초 남짓이다. 그보다 훨씬 뒤로 잡혀 있으면 시계가 튄 것(아이폰은 홈에 다녀오면 performance.now가 어긋날 때가 있다)이므로 풀어 준다
  if (nextStepAt - now > 2000) nextStepAt = 0;
  if (farmBusy()) return; // 밭일 동작(0.5초) 중에는 걷지도 돌아서지도 않는다 (player/farmWork.ts)
  // 앞 걸음이 끝나기 전에 누른 방향도 바라보는 쪽에는 바로 반영한다.
  // 그래야 막 걸어온 뒤 돌·잡초 쪽으로 짧게 눌러도 그쪽을 보고, 이어서 누른 [E]가 그 칸에 간다
  P.facing = [Math.sign(dx), Math.sign(dy)];
  if (now < nextStepAt) return;
  // 워프 문: 문 칸에 선 채 건물 쪽(바깥 문은 위, 실내 출구는 아래)으로 가면 짝 문 칸으로 넘어간다.
  // 자동 걷기는 짝 문 칸까지의 차이를 그대로 넘기므로 그것도 넘어가기로 본다 (map/map.ts warpIn·warpOut)
  const here = I(P.x, P.y);
  const cave = P.onDeck ? undefined : caveWay.get(here); // 동굴 앞과 굴 방의 드나드는 칸 (player/deck.ts)
  const pair = warpIn.get(here) ?? warpOut.get(here) ?? cave;
  const ways = stairWay.get(here); // 비스듬한 계단과 계단 구멍은 옆으로 걸어 넘어간다
  const fall = pitFall(P.x, P.y, dx, dy); // 굴 속 구덩이에 빠지면 같은 굴 아래쪽에 떨어진다
  const warpThrough = !fall && !!pair && ((pair[0] === P.x + dx && pair[1] === P.y + dy) || (ways ? ways.some(([a, b]) => a === dx && b === dy) : dx === 0 && (cave ? Math.sign(dy) === caveDir(P.x, P.y) : warpIn.has(here) ? dy < 0 : dy > 0)));
  let sx = dx;
  let sy = dy;
  const plank = warpThrough ? undefined : deckStep(P.x, P.y, !!P.onDeck, dx, dy); // 골짜기 위 나무다리
  if (plank === null) return;
  let nx = fall ? fall[0] : warpThrough ? pair![0] : plank ? plank.at[0] : P.x + sx;
  let ny = fall ? fall[1] : warpThrough ? pair![1] : plank ? plank.at[1] : P.y + sy;
  if (nx < 0 || ny < 0 || nx >= W || ny >= H) return;
  if (ch3Blocks(nx, ny)) return; // 3장 수업 중엔 교실 밖으로 못 나간다
  // 적에게 걸어가면 먼저 때린다 (선제공격)
  const f = G.foes.find((foe) => foe.x === nx && foe.y === ny);
  if (f?.aquatic) {
    // 호수 생물: 순한 것은 곁을 스칠 뿐이고, 사나운 것도 물에 들어가 있어야 닿는다
    if (attitudeOf(f) !== '적대' && f.attitude) {
      log(f.kind === 'dolphin' ? '돌고래가 코끝으로 네 어깨를 툭 건드리고 물러난다.' : `${J(f.name, '이', '가')} 슬쩍 물러난다.`);
      return;
    }
    if (!inLake(P.x, P.y)) {
      log(`${J(f.name, '은', '는')} 물속에 있다.${moatCells.has(I(f.x, f.y)) ? '' : ' 물에 들어가야 닿는다.'}`);
      return;
    }
  }
  if (f && !f.follow && !smallGame(f)) { // 오소리·다람쥐는 곁을 지나쳐 걷는다
    if (f.classmate && f.settled && !pMonster()) {
      talk();
      return;
    }
    if (f.nameless && pMonster()) {
      log('같은 처지의 것이다. 칼을 겨눌 이유가 없다.');
      return;
    }
    playerAttack(f);
    return;
  }
  const isDirectStepOk = (tx: number, ty: number) =>
    !ch3Blocks(tx, ty) &&
    canStepCell(P.x, P.y, tx, ty, (cx, cy) => (pass(cx, cy) || swimTo(cx, cy)) && tile[I(cx, cy)] !== RIVER) &&
    !G.foes.some((foe) => !foe.follow && !smallGame(foe) && foe.x === tx && foe.y === ty);
  const t = tile[I(nx, ny)];
  if (warpThrough || plank || fall) {
    // 짝 문 칸이나 다리 발판으로 바로 넘어간다 (벽 검사 없음)
  } else if (!isDirectStepOk(nx, ny) && sx !== 0 && sy !== 0) {
    // 대각선 이동이 모서리·벽 틈에 걸리면 통과 가능한 한 축으로 미끄러진다
    if (isDirectStepOk(P.x + sx, P.y)) {
      sy = 0;
    } else if (isDirectStepOk(P.x, P.y + sy)) {
      sx = 0;
    } else {
      if (t === RIVER) log('정제하지 않은 강물이다. 상처 하나만 닿아도 터져 죽는다.');
      return;
    }
    nx = P.x + sx;
    ny = P.y + sy;
    P.facing = [sx, sy];
  } else {
    if (t === RIVER) {
      log('정제하지 않은 강물이다. 상처 하나만 닿아도 터져 죽는다.');
      return;
    }
    if (t === LAKE && !canSwim()) {
      log(pMonster() ? '갑옷 몸으로는 가라앉는다. 물에 들어갈 수 없다.' : '시체를 진 채로는 헤엄칠 수 없다.');
      return;
    }
    if (!canStepCell(P.x, P.y, nx, ny, (cx, cy) => pass(cx, cy) || swimTo(cx, cy))) return;
  }
  // 사람이 선 칸에는 들어가지 않는다 (units/occupancy.ts). 따라오는 일행은 막지 않는다.
  // 좁은 길·문간에 서 있는 사람에게 갇히지 않게, 서 있는 사람(갈 길이 없는 사람)을 같은 방향으로 계속 밀면 자리를 바꿔 준다
  const blocker = npcAt(nx, ny);
  if (blocker && !blocker.follow) {
    const push = pushing && pushing.n === blocker && pushing.x === nx && pushing.y === ny ? pushing.count + 1 : 1;
    pushing = { n: blocker, x: nx, y: ny, count: push };
    nextStepAt = now + PLAYER_STEP_MS;
    // 걷는 사람은 지나가길 기다린다. 단 내가 선 칸으로 오려는 사람(문간에서 마주친 사람)은 서로 기다리다 굳으므로 자리를 바꾼다
    const headOn = blocker.path[0] === here;
    if (isSeated(blocker)) return; // 의자에 앉은 사람은 밀어내지 않는다
    if (push < SWAP_AFTER_PUSHES || (blocker.path.length && !headOn) || inLake(P.x, P.y)) return;
    if (headOn) blocker.path.shift();
    blocker.x = P.x;
    blocker.y = P.y;
    blocker.facing = [-Math.sign(sx), -Math.sign(sy)];
    pushing = null;
  } else pushing = null;
  // 닫힌 가게 문은 밖에서 열리지 않는다 (rules/shops.ts). 안에서 나가는 길은 막지 않는다
  const locked = playerLockedDoor(nx, ny);
  if (locked) {
    shopLockedNotice(locked);
    return;
  }
  if (!indoor(P.x, P.y) && indoor(nx, ny)) {
    const moodArtisan = moodBlockedDoor(B[bidA[I(nx, ny)]]);
    if (moodArtisan && !testOn()) {
      log(`${moodArtisan.name}: “지금은 방해하지 마! 머릿속에 형상이 떠올랐단 말이야!” (문 앞에서 [말 걸기]로 재료를 건넬 수 있다)`);
      return;
    }
  }
  const wasIndoor = indoor(P.x, P.y);
  const wasSwimming = inLake(P.x, P.y);
  const wasRiding = riding();
  P.x = nx;
  P.y = ny;
  const offDeck = P.onDeck && !plank?.on;
  P.onDeck = plank?.on || undefined;
  if (fall) {
    pitHurt();
    playSfx('hit_heavy');
    log('발밑이 꺼졌다. 아래층 바닥에 두 발로 떨어져 다리가 욱신거린다.');
  }
  if (offDeck || fall || (warpThrough && cave)) bringParty();
  const seat = playerSeat();
  if (seat) P.facing = [seat.face[0], seat.face[1]]; // 여관 의자에 앉으면 탁자를 본다
  if (wasSwimming !== inLake(P.x, P.y)) {
    noteWaterEdge(wasSwimming, inLake(P.x, P.y));
    if (fishingActive()) cancelFishing(true);
  }
  carryRider(wasRiding); // 탄 말도 함께 간다 (village/horses.ts)
  syncCarriedCorpse();
  syncCarriedDowned(); // 업은 쓰러진 사람도 같은 칸으로 (village/downedHelp.ts)
  if (!wasIndoor && indoor(P.x, P.y)) P.enteredAt = G.mins;
  if (wasIndoor !== indoor(P.x, P.y) || t === DOOR || warpThrough) playSfx('door');
  else if (!hushed()) playSfx(stepSound(P.x, P.y));
  // 떨어진 물건 줍기
  const it = G.items.find((i) => i.x === P.x && i.y === P.y);
  if (it && it.kind === 'good' && it.id && !hasRoom(P.inv, it.id)) log(`${J(ITEM_NAMES[it.id] ?? it.id, '이', '가')} 떨어져 있다. ${BAG_FULL_MSG}`); // 줍지 않고 그 자리에 둔다
  else if (it) {
    G.items = G.items.filter((i) => i !== it);
    playSfx('coin');
    if (it.kind === 'coin') {
      G.money += it.amt!;
      log(`돈주머니를 주웠다. ${it.amt}닢.`);
    } else if (it.kind === 'good' && it.id) {
      const qty = it.qty ?? 1;
      receive(it.id, qty);
      const nm = ITEM_NAMES[it.id] ?? it.id;
      log(`${J(nm, '을', '를')} ${qty}개 주웠다.`);
    } else {
      G.pknots++;
      log(`${it.mat} 빛깔의 핵을 주웠다. 장터 상인에게 넘기면 돈이 된다.`);
    }
  }
  // 걷는 데는 시간이 들지 않는다. 시간은 가만히 있어도 실제 시간으로 흐른다 (clock.ts)
  // 계속 걷는 중이면 앞 걸음이 끝난 시각부터 센다 (입력을 확인하는 간격만큼 멈칫하지 않게)
  const from = now - nextStepAt < 100 ? nextStepAt : now;
  nextStepAt = from + stepMs(sx, sy);
  if (!riding()) springVillageStep(); // 용수철 다리는 20걸음마다 기력 1
  moveHint(P, from, nextStepAt); // 화면에서도 from부터 다음 걸음 때까지 일정하게 미끄러져 간다 (가속도, 칸마다 멈칫도 없이)
  if (warpThrough) { hallDungeonTurn(); eternalTurn(); } // 회관 던전·이터널 던전에 들어서거나 나온 바로 그 걸음에 적을 풀고 거둔다
  stepOuting(true);
  stepRoadGuardProximity();
  stepNightWitness();
  stepRoadsideWorldEffects();
  if (!G.paused) checkDiscovery(); // 적 눈앞으로 걸어 들어가면 바로 싸움
  // 우연한 만남은 걸음마다가 아니라 시간마다 굴린다 (clock.ts)
}

/** 다음 걸음을 뗄 수 있는 때 (performance.now 기준) */
let nextStepAt = 0;
/** 앞을 막은 사람을 밀고 있는 중 (같은 사람·같은 칸으로 몇 번째 미는지). 서 있는 사람은 이만큼 밀면 자리를 바꿔 준다 */
let pushing: { n: Npc; x: number; y: number; count: number } | null = null;
const SWAP_AFTER_PUSHES = 3;

/**
 * 한 걸음에 드는 시간.
 *   대각선 한 칸은 실제 거리가 √2배라 시간도 √2배 (안 그러면 대각선으로 걸을 때 빨라진다)
 *   다리를 하나 잃었거나 기력이 바닥나면 1.5배, 둘 다면 2배
 *   성 안 포장도로(광장·돌길)를 밟으면 PAVED_STEP배 (흙길·풀밭은 그대로)
 */
const PAVED_STEP = 0.8; // 걸음 시간 0.8배 = 걷기 속도 25% 빠르게
function stepMs(dx: number, dy: number) {
  // 말을 타면 말의 다리로 간다. 못 쓰는 다리도 바닥난 기력도 걸음을 늦추지 않는다
  if (riding()) return PLAYER_STEP_MS * creatorStepMul() * RIDE_STEP * (dx !== 0 && dy !== 0 ? Math.SQRT2 : 1) * (pavedAt(P.x, P.y) ? PAVED_STEP : 1);
  noteLegSlow(P); // 다리 불이익이 있으면 하루 한 번 이유를 띄운다
  const legMul = legStepMul(P) * (springLegs().length ? SPRING_STEP_MUL : 1); // 주인공의 다리 불이익과 용수철 다리 배수를 함께 계산한다
  const tired = exhausted() ? 1.5 : 1; // 기력이 바닥나면 걸음도 무겁다
  const diag = dx !== 0 && dy !== 0 ? Math.SQRT2 : 1;
  const cloakBoost = P.skyCloak && equipped('skyCloak') ? 0.85 : 1;
  const carryCorpse = P.carryCorpse !== undefined ? corpseById(P.carryCorpse) : undefined;
  const carryMul = carryCorpse ? (carryCorpse.kind === 'twisted' ? 2 : 1.5) : ladenWith() ? 1.5 : 1; // 사람을 업거나 굳은 몸을 들어도 1.5배 (주민과 같다)
  const paved = pavedAt(P.x, P.y) ? PAVED_STEP : 1;
  return PLAYER_STEP_MS * creatorStepMul() * diag * cloakBoost * paved * Math.min(4, legMul * tired * carryMul);
}

/** 지금 한 걸음을 뗄 수 있나 (자동 걷기가 길을 찾기 전에 묻는다) */
export const canStep = () => performance.now() >= nextStepAt && !farmBusy();

function openSecretResolutionMenu(n: Npc, s: VillageSecret, intro?: string) {
  const hn = secretHouseLabel(B[s.houseIdx]);
  const prompt = intro ?? `${hn}의 숨긴 약점(${s.kind === 'twistedKin' ? '뒤틀린 식구 은닉' : s.kind === 'theftRing' ? '야간 도둑질' : '상단 밀수'})을 쥐고 있다. 어떻게 움직일까?`;
  const hasMeat = countItem(P.inv, 'meat') > 0;
  const reward = s.kind === 'twistedKin' ? 45 : 30;
  const captainAlive = !!G.captain && G.npcs.includes(G.captain);
  choose(
    prompt,
    [
      {
        label: '약점을 잡아 입막음 값을 뜯어낸다 (+15~40닢)',
        fn: () => { extortSecret(s); },
      },
      hasMeat
        ? {
            label: '고기 1덩이를 보태 은폐를 돕는다 (호감 +25 · 밀수·교단 특혜)',
            fn: () => {
              const idx = P.inv.findIndex((it) => it.id === 'meat');
              if (idx >= 0) {
                P.inv[idx]!.n -= 1;
                if (P.inv[idx]!.n <= 0 && idx >= BAG_FIRST) P.inv.splice(idx, 1);
              }
              coverSecretWithAid(s, 'meat');
            },
          }
        : {
            label: '5닢을 보태 은폐를 돕는다 (호감 +25 · 밀수·교단 특혜)',
            disabled: G.money < 5,
            fn: () => { coverSecretWithAid(s, 'silver'); },
          },
      {
        label: captainAlive ? `경비대장에게 고발한다 (+${reward}닢)` : '경비대장이 자리에 없다',
        disabled: !captainAlive,
        fn: () => { reportSecretToCaptain(s); },
      },
      { label: '일단은 모른 척 물러난다', fn: () => {} },
    ],
    n,
  );
}
secretResolutionHook.open = openSecretResolutionMenu;

/** 곁에 있는 가축(소·양·닭)과 상호작용한다 */
export function openAnimalMenu(a: FarmAnimal) {
  const ownerHouse = B[a.homeIdx];
  const ownerLabel = ownerHouse ? (ownerHouse === P.home ? '우리 집' : shownPlace(ownerHouse.householdLabel ?? ownerHouse.name)) : '마을';
  const harvestLabel = a.kind === 'cow' ? '우유를 짠다' : a.kind === 'sheep' ? '양털을 깎는다' : '달걀을 줍는다';
  const sameKindCount = G.animals.filter((x) => x.homeIdx === a.homeIdx && x.kind === a.kind).length;
  const caredToday = a.fedDay === dayOf();
  const opts: ChoiceOption[] = [
    a.hasProduct
      ? { label: `${harvestLabel} (${ownerLabel})`, fn: () => animalHandWork(harvestAnimalByPlayer(a)) }
      : { label: `${LIVESTOCK_LABELS[a.kind]}: 아직 내놓을 산물이 없다`, disabled: true, fn: () => {} },
    {
      label: caredToday ? '오늘 이미 쓰다듬고 먹이를 주었다' : '먹이를 주고 쓰다듬는다 (번식·호감 ↑)',
      disabled: caredToday,
      fn: () => animalHandWork(careAnimalByPlayer(a)),
    },
    { label: '그만둔다', fn: () => {} },
  ];
  choose(
    `${ownerLabel} ${LIVESTOCK_LABELS[a.kind]} (같은 종류 ${sameKindCount}마리${sameKindCount >= 2 ? ' · 아침 번식 가능' : ''})`,
    opts,
  );
}

/**
 * 대장장이 [도구 강화]: 주괴 다섯 개와 수수료로 연장을 한 단계 벼린다 (rules/tools.ts).
 * 버튼은 늘 보인다. 맡긴 연장이 있으면 받는 줄만 나오고, 올릴 것이 없으면 까닭을 말한다.
 * 줄이 길면 화면에서 잘리므로, 못 맡기는 줄도 누를 수 있게 두고 누르면 까닭을 창에 말한다
 */
function openUpgradeMenu(n: Npc) {
  const quit = { label: '그만둔다', fn: () => {} };
  if (P.toolUpgrade) {
    const ready = upgradeReady(P);
    choose(ready ? '맡긴 연장이 다 되었다.' : '맡긴 연장은 아직 벼리는 중이다.', [{
      label: ready ? `맡긴 ${ITEM_NAMES[P.toolUpgrade.tool]}를 받는다` : `맡긴 ${ITEM_NAMES[P.toolUpgrade.tool]}는 내일 아침부터 받는다`,
      disabled: !ready,
      fn: () => {
        const res = collectUpgrade(P);
        if (res.ok) say(n, '“날 무게가 달라졌을 거야. 휘둘러 보면 알아.”');
        log(res.msg);
      },
    }, quit], n);
    return;
  }
  const rows = TIER_TOOLS.flatMap((t): ChoiceOption[] => {
    const next = nextTier(toolTier(P, t));
    if (next === null || countItem(P.inv, t) < 1) return [];
    const spec = TOOL_TIERS[next];
    const why = upgradeBlockReason(P, t, next);
    return [{
      label: `${tieredName(P, t)} → ${spec.name} ${ITEM_NAMES[t]} (${ITEM_NAMES[spec.ingot!]} ${UPGRADE_INGOTS}개 · ${spec.fee}닢)`,
      fn: () => {
        if (why) {
          choose(why, [{ label: '돌아간다', fn: () => openUpgradeMenu(n) }], n);
          return;
        }
        const res = orderUpgrade(P, n, t, next);
        if (res.ok) playSfx('anvil');
        if (res.ok) say(n, UPGRADE_OVERNIGHT ? '“두고 가. 내일 아침이면 날이 서 있을 거야.”' : '“자, 날 세웠다.”');
        log(res.msg);
      },
    }];
  });
  // 곡괭이를 올리면 무엇을 더 캘 수 있는지
  const pickNext = countItem(P.inv, 'pickaxe') > 0 ? nextTier(toolTier(P, 'pickaxe')) : null;
  const mined = pickNext === null ? [] : newlyMined(toolTier(P, 'pickaxe'), pickNext);
  const minedLine = mined.length ? ` ${TOOL_TIERS[pickNext!].name} 곡괭이로는 ${mined.join('·')}도 캔다.` : '';
  choose(
    rows.length ? `“어느 걸 벼려 줄까? 주괴 ${UPGRADE_INGOTS}개에 수수료는 따로야. 한 단계씩만 올린다.”${minedLine}` : '지금 가진 연장은 더 벼릴 것이 없다.',
    [...rows, quit],
    n,
  );
}

/** 대장장이에게 석탄을 산다: 하나 또는 다섯 (player/gathering.ts buySmithCoal) */
function openCoalMenu(n: Npc) {
  const stock = n.home.goods?.oreCoal ?? 0;
  choose(
    `대장간에 남은 석탄: ${stock}개`,
    [
      ...[1, 5].map((k) => ({
        label: `석탄 ${k}개를 산다 (${COAL_PRICE * k}닢)`,
        disabled: stock < k || G.money < COAL_PRICE * k,
        fn: () => {
          const res = buySmithCoal(P, n, k);
          log(res.msg);
          if (res.ok) openCoalMenu(n); // 이어서 더 살 수 있게
        },
      })),
      { label: '그만둔다', fn: () => {} },
    ],
    n,
  );
}

/** 대장장이에게 광석·석탄·주괴를 품목마다 따로 판다. 한꺼번에 팔면 강화에 모아 둔 주괴나 녹이기에 쓸 석탄까지 넘어가서다 */
function openSmithSell(n: Npc) {
  choose(
    '“무엇을 넘길 텐가? 한 가지씩 셈하지.”',
    [
      ...sellableOne(P, SMITH_BUYS).map((one) => {
        const [id, price] = Object.entries(one)[0];
        const name = ITEM_NAMES[id] ?? id;
        return {
          label: `${name} ${countItem(P.inv, id)}개를 판다 (하나 ${price}닢부터)`,
          fn: () => {
            const res = sellGathered(P, n, one, name);
            if (res.ok) say(n, '“쇠붙이 녹일 거리가 생겼군.”');
            log(res.msg);
          },
        };
      }),
      { label: '그만둔다', fn: () => {} },
    ],
    n,
  );
}

/** 장인 대화의 '제작법을 배운다' 선택지. 이 사람이 가르치는 제작법이 표(rules/recipes.ts)에 하나도 없으면 선택지가 없다 */
function recipeOptions(n: Npc): ChoiceOption[] {
  if (!recipesTaughtBy(n.job).length) return [];
  return [{ label: '제작법을 배운다', fn: () => openRecipeLessons(n) }];
}

function openRecipeLessons(n: Npc) {
  const left = learnableFrom(n.job, P);
  if (!left.length) {
    say(n, '“더 가르칠 게 없어. 나머진 네 손이 익혀야지.”');
    return;
  }
  choose(
    '“뭘 배우고 싶은데? 값은 먼저 받아.”',
    [
      ...left.map((r) => ({
        label: `${r.name} (${r.learnCost}닢) — ${ingredientText(r)}`,
        fn: () => {
          const can = canLearn(P, r.id, n);
          if (!can.ok) {
            log(can.msg);
            return;
          }
          const wasFirst = (P.knownRecipes ?? []).length === 0;
          const res = learnRecipe(P, n, r.id);
          log(res.msg);
          if (res.ok && wasFirst) {
            log('첫 제작법을 익혔다. 소지품의 [제작] 단추나 [C] 키로 배운 물건을 만들 수 있다.');
          }
          say(n, r.teachLine ?? '“이렇게 하면 돼. 잘 봐 둬.”');
        },
      })),
      { label: '뒤로', fn: () => talk() },
    ],
    n,
  );
}

/** 곁에 있는 사람에게 말 걸기. 상대와 상황에 따라 거래·부탁·선택지로 이어진다 */
export function talk() {
  if (G.dead || G.paused || G.monthRun || P.gone) return;

  // ── 시신을 들고 있을 때: NPC 대화는 막고, 시신 내려놓기·묻기·소각로 처리만 연다 ──
  if (P.carryCorpse !== undefined) {
    const nearbyNpc = G.npcs.some((n) => Math.max(Math.abs(n.x - P.x), Math.abs(n.y - P.y)) <= 1 || counterReach(n, P) || tellerReach(n, P));
    if (nearbyNpc) log('시신을 든 채로는 말을 나눌 수 없다. 먼저 내려놓거나 묻어 주자.');
    carriedCorpseMenu(act);
    return;
  }
  // ── 쓰러진 사람을 업고 있을 때: 내려놓거나 의원 1층에 눕힌다 (village/downedHelp.ts) ──
  if (P.carryDowned !== undefined) {
    carriedDownedMenu();
    return;
  }

  // ── 뒤틀린 모습일 때: 무리하고만 말이 통한다 ──
  if (pMonster()) {
    const nl = G.foes.find((f) => f.nameless && cheb(f, P) <= 1);
    if (nl) {
      const nl1 = rpick(LINES.nameless);
      log(`이름 없는 자: “${nl1}”`);
      say('이름 없는 자', `“${nl1}”`);
      step();
      return;
    }
    const c = G.npcs.filter((n) => cheb(n, P) <= 1);
    if (c.length) {
      if (P.nameless && P.feeder && c.includes(P.feeder)) {
        // 먹여 살린 식구는 옛 이름을 불러 보지만, 이름은 아무것도 되돌리지 못한다 (세계관 44번)
        log(`${J(P.feeder.name, '이', '가')} 떨리는 목소리로 어떤 이름을 부른다. 너를 부르는 소리인 줄은 안다. 아무것도 돌아오지 않는다.`);
        step();
        return;
      } else {
        log(`${J(who(c[0]), '이', '가')} 비명을 지르며 물러선다. 네 목소리는 갑옷에 막혀 짐승 소리로 들린다.`);
        step();
        return;
      }
    } else {
      log('곁에 말을 들어줄 것이 없다.');
      return;
    }
  }

  // ── 의뢰 게시판을 바로 보고 섰으면 곁에 사람이 있어도 게시판이다 (아침 7시에는 토벌대가 그 앞에 모인다) ──
  const faced = signAt(P.x + P.facing[0], P.y + P.facing[1]);
  if (faced?.kind === 'quest') return readSign(faced);

  // ── 떠돌이 학자 (prologue/scholar.ts) ──
  if (scholarTalk()) return;

  // ── 찾아온 클라라의 반 친구 · 문 앞이나 집 안의 뒤틀린 반 친구 (prologue/classmate.ts) ──
  if (classmateTalk()) return;

  // ── 연방에서 돌아와 찾아온 반 친구 (village/comingOfAge.ts) ──
  if (comingOfAgeTalk()) return;

  // ── 축제 날 심사대: 영주·장인 곁에서 물건을 낸다 (village/festival.ts) ──
  if (festivalTalk((n) => cheb(n, P) <= 2)) return;

  // ── 하늘줄기 곁·하늘섬 위: 오르내리기 (player/skyIsland.ts) ──
  if (skyTalk(act)) return;

  // ── 따라오는 뒤틀린 마을 사람 ──
  const fw = G.foes.find((f) => f.follow && cheb(f, P) <= 1);
  if (fw) {
    choose(`${J(fw.origin!, '이었던', '였던')} 것이 너를 올려다본다. 네가 준 먹이를 기억하는지 가만히 기다린다. 서쪽 황무지 경계 너머까지 데려가면 숨어 살 수 있다.`, [
      { label: '계속 데려간다', fn: () => {} },
      {
        label: '여기서 끝낸다 (전투)',
        fn: () => {
          fw.follow = false;
          startCombat([fw], '선제공격');
        },
      },
    ], `${J(fw.origin!, '이었던', '였던')} 것`);
    return;
  }

  // ── 우발/생활 뒤틀림으로 변한 마을 사람: 5대 욕구(먹이) 길들이기 · 유물 진압 · 합동 사냥 ──
  const twKin = G.foes.find((f) => !f.follow && f.kind === 'tw' && !!f.origin && cheb(f, P) <= 1);
  if (twKin) {
    const feedId = (['meat', 'stew', 'bread', ...CROP_IDS] as const).find((id) => countItem(P.inv, id) > 0);
    const tier = twKin.needTier ?? 0;
    const twOpts: ChoiceOption[] = [];
    if (feedId || G.money >= 10) {
      const feedLabel = feedId
        ? `${ITEM_NAMES[feedId] ?? feedId} 1개를 내밀어 달랜다 (5대 욕구 ${tier + 1}/3단계)`
        : `음식을 사서 내민다 (10닢 · 5대 욕구 ${tier + 1}/3단계)`;
      twOpts.push({
        label: feedLabel,
        fn: () => {
          if (feedId) {
            const idx = P.inv.findIndex((s) => s.id === feedId);
            if (idx >= 0) {
              P.inv[idx]!.n -= 1;
              if (P.inv[idx]!.n <= 0 && idx >= BAG_FIRST) P.inv.splice(idx, 1);
            }
          } else {
            G.money -= 10;
          }
          twKin.needTier = tier + 1;
          twKin.aggr = false;
          twKin.provoked = false;
          twKin.hunted = false;
          twKin.sleep = Math.max(twKin.sleep || 0, 12);
          if (twKin.needTier >= 3) {
            if (twKin.rescueNpc) {
              rescueHalfTwisted(twKin);
            } else {
              twKin.follow = true;
              twKin.attitude = '우호';
              for (const m of twKin.originHome ? family(twKin.originHome) : []) addBond(m, 20);
              log(`${J(twKin.origin!, '이었던', '였던')} 것이 먹이를 받아 삼키더니 천천히 고개를 숙인다. 이제 너를 따른다.`);
            }
          } else {
            log(`${J(twKin.origin!, '이었던', '였던')} 것이 음식을 뜯어먹으며 날 선 기세를 조금 누그러뜨렸다. (${twKin.needTier}/3단계)`);
          }
        },
      });
    }
    if (G.pdew > 0 && relicReady(P, 'dew')) {
      twOpts.push({
        label: twKin.rescueNpc
          ? `사흘 이슬로 진정시켜 사람으로 되돌린다 (보유 ${G.pdew}병)`
          : `사흘 이슬로 재워 진압한다 (보유 ${G.pdew}병)`,
        fn: () => {
          if (G.pdew <= 0 || !G.foes.includes(twKin) || !markDailyRelicUse(P, 'dew')) return;
          if (twKin.rescueNpc) {
            rescueHalfTwisted(twKin);
          } else {
            twKin.sleep = 120;
            twKin.aggr = false;
            twKin.provoked = false;
            log(`사흘 이슬을 뿌리자 ${J(twKin.origin!, '이었던', '였던')} 것이 그 자리에서 무릎을 꿇고 깊게 잠든다.`);
          }
        },
      });
    }
    twOpts.push({
      label: P.bracelet || P.wand ? '유물의 힘으로 제압한다 (선제 전투)' : '마을 경비·사냥꾼과 합동 제압을 요청한다',
      fn: () => {
        twKin.hunted = true;
        if (P.bracelet || P.wand) startCombat([twKin], '선제공격');
        else log('경비와 사냥꾼들에게 위치를 알렸다. 무장한 사람들이 달려온다.');
      },
    });
    twOpts.push({ label: '물러선다', fn: () => {} });
    choose(`${J(twKin.origin!, '이었던', '였던')} 것이 ${twKin.mat} 갑옷을 긁어내며 거칠게 숨을 몰아쉰다.`, twOpts, `${J(twKin.origin!, '이었던', '였던')} 것`);
    return;
  }

  // ── 장인 충동: 공방 문 밖(1칸) 또는 작업장 곁에서 문 너머로 응대 ──
  const activeMood = G.artisanMood;
  const moodArtisan = artisanOfMood(activeMood);
  const moodWorkB = moodBuilding(activeMood);
  const nearMoodDoor = !!(activeMood && moodArtisan && moodWorkB && (cheb(moodArtisan, P) <= 1 || cheb({ x: moodWorkB.door[0], y: moodWorkB.door[1] }, P) <= 1));
  if (nearMoodDoor && activeMood && moodArtisan && moodWorkB) {
    moodArtisan.met = true;
    const rareName = activeMood.rareId ? `${ITEM_NAMES[activeMood.rareId] ?? activeMood.rareId}(${outerZoneOfMat(activeMood.rareId)?.zone ?? '바깥'}) 1개` : '';
    const trophyName = (activeMood.trophyId === 'hide' ? `가죽 ${activeMood.trophyQty}장` : `고기 ${activeMood.trophyQty}덩이`) + (rareName ? ` 또는 ${rareName}` : '');
    const haveRare = activeMood.rareId ? countItem(P.inv, activeMood.rareId) : 0;
    const specialName = activeMood.specialType === 'knot' ? '굳은 몸 1구' : `${activeMood.specialMat} 재질 조각 1개`;
    if (activeMood.phase === 'crafting') {
      const remHrs = Math.max(1, Math.ceil(((activeMood.craftUntil ?? G.mins) - G.mins) / 60));
      choose(`문 틈 사이로 ${activeMood.specialMat} 빛이 새어 나온다. ${moodArtisan.name}: “지금 막 [${activeMood.relicName}]을(를) 깎고 있어! 조금만 기다려! (약 ${remHrs}시간 남음)”`, [{ label: '지켜본다', fn: () => {} }], moodArtisan);
      return;
    }
    const needParts: string[] = [];
    if (!activeMood.trophyDone) needParts.push(`${trophyName}(보유 ${countItem(P.inv, activeMood.trophyId)}${activeMood.rareId ? ` · ${haveRare}` : ''})`);
    if (!activeMood.specialDone) {
      const haveSpecial = activeMood.specialType === 'knot' ? (G.pknots ? `핵 ${G.pknots}` : spareBody()?.name ?? 0) : (P.matParts ?? []).filter((m) => m === activeMood.specialMat).length;
      needParts.push(`${specialName}(보유 ${haveSpecial})`);
    }
    const remHrs = Math.max(1, Math.ceil((activeMood.deadline - G.mins) / 60));
    const canDeliverTrophy = !activeMood.trophyDone && (countItem(P.inv, activeMood.trophyId) >= activeMood.trophyQty || haveRare > 0);
    const canDeliverSpecial =
      !activeMood.specialDone &&
      (activeMood.specialType === 'knot' ? G.pknots > 0 || !!spareBody() : (P.matParts ?? []).includes(activeMood.specialMat));
    choose(
      `“머릿속에 형상이 떠올랐어… [${activeMood.relicName}]을(를) 빚으려면 ${needParts.join('과 ')}이(가) 꼭 필요해! (남은 시간 약 ${remHrs}시간)”`,
      [
        {
          label: '가진 재료를 건넨다',
          disabled: !canDeliverTrophy && !canDeliverSpecial,
          fn: () => {
            const res = submitMoodMaterials(moodArtisan);
            if (!res.submitted.length) log('아직 요구한 재료가 모자란다.');
          },
        },
        { label: '재료를 구해 오겠다', fn: () => {} },
      ],
      moodArtisan,
    );
    return;
  }

  // ── 사람 ──
  // 곁(한 칸)의 사람. 잡화점 계산대 사람은 탁자 너머 두 칸까지 닿는다 (village/shops.ts counterReach, 점술사는 fortune.ts tellerReach)
  const c = G.npcs.filter((n) => Math.max(Math.abs(n.x - P.x), Math.abs(n.y - P.y)) <= 1 || counterReach(n, P) || tellerReach(n, P));
  if (!c.length && (touchDungeonThing() || touchEternal() || touchSouthwest())) return; // 회관의 레버, 던전의 궤짝 (village/hallDungeon.ts)
  if (!c.length) {
    // 곁에 시체가 있으면 살펴본다 (map/corpses.ts)
    const cp = corpseNearP();
    const body = ladenWith() ? undefined : bodyNearP(); // 땅에 놓인 굳은 몸 (player/bodyCarry.ts)
    const sign = signNear(P);
    const storageNear = nearAnyStorage();
    // 곁(한 칸)에 놓아 둔 나무 상자 (player/placeables.ts)
    let placed: ReturnType<typeof placedChestAt>;
    for (let dy = -1; dy <= 1 && !placed; dy++) for (let dx = -1; dx <= 1 && !placed; dx++) placed = placedChestAt(I(P.x + dx, P.y + dy));
    // 곁(한 칸)에 놓아 둔 작업대·용광로
    let machine: ReturnType<typeof placedMachineAt>;
    for (let dy = -1; dy <= 1 && !machine; dy++) for (let dx = -1; dx <= 1 && !machine; dx++) machine = placedMachineAt(I(P.x + dx, P.y + dy));
    if (body) liftBody(body);
    else if (cp) corpseMenu(cp, act);
    else if (nearCrematorium()) log('연고 없는 시신을 태우는 소각로다. 시신을 들고 오면 여기서 태울 수 있다.');
    else if (sign) readSign(sign); // 길 팻말 (village/wayfinding.ts)
    else if (storageNear) openAnyStorageMenu(storageNear);
    else if (placed) openPlacedChestMenu(P, placed);
    else if (machine) openMachineMenu(P, machine);
    else if (animalNearP()) openAnimalMenu(animalNearP()!);
    else if (laidNearP().length) inspectBodies(laidNearP()); // 남의 굳은 몸은 누구였는지 본다 (village/laidBodies.ts)
    else if ((cheb(P, { x: pillarH.door[0], y: pillarH.door[1] }) <= 1 || bidA[I(P.x, P.y)] === pillarH.id) && !pMonster()) inspectPillarMenu();
    else if (!pMonster() && tryGatherOuter(() => shortWork(armWorkExtra(P, '뒤지기')))) return; // 바깥 지대에서 드문 재료를 뒤진다 (village/outerZones.ts)
    else log('말을 걸 사람이 곁에 없다.');
    return;
  }
  // 지도에서 고른 사람이 곁에 있으면 그 사람, 아니면 바라보는 칸의 사람(흰 테두리: render.ts), 아니면 곁의 아무나
  const n = c.find((x) => x === G.sel) || facingUnit(c) || c[0];
  G.sel = n;
  if (n.jailedUntil && n.jailedUntil > G.mins) {
    n.met = true;
    if (mysteryTalk(n)) return;
    say(n, '“초소 철창 안에서는 아무것도 할 수 없다.”');
    return;
  }
  // 쓰러진 사람: 일으키는 건 의원뿐이다. 업고 의원까지 데려갈 수 있다 (village/downedHelp.ts)
  if (isDowned(n.body)) {
    openDownedMenu(n);
    return;
  }
  const wantedTradeRefusal = (npc: Npc): boolean => {
    if ((P.wantedLevel ?? 0) < 2 || pMonster()) return false;
    if (npc.job === '무역주 상인' && G.smuggleFavor > 0) return false;
    log(`${who(npc)}: “지명수배범과는 거래 못 해. 당장 비켜!”`);
    say(npc, '“지명수배범과는 거래 못 해. 당장 비켜!”');
    return true;
  };
  // 주인공에게 원한이 깊은 사람은 장사를 거절한다 (village/shopClosure.ts). 지명수배 거절과 같은 길목을 쓴다
  const tradeRefusal = (npc: Npc): boolean => {
    if (wantedTradeRefusal(npc)) return true;
    if (pMonster() || !refusesPlayerTrade(npc)) return false;
    const line = TRADE_REFUSE[Math.floor(hash01(npc.id, dayOf(), 1427) * TRADE_REFUSE.length)];
    log(`${who(npc)}: “${line}”`);
    say(npc, `“${line}”`);
    return true;
  };
  if (atCounter(n)) {
    if (tradeRefusal(n)) return;
    // 깨어 있는 잡화점 식구: 씨앗을 팔고 작물·물건을 사들인다 (village/shops.ts atCounter).
    // 어느 시작 방식이든, 프롤로그 숨어 지내기(6장) 중이든 쓸 수 있게 이야기 대화보다 먼저 본다
    n.met = true;
    if (!openHouseholdHelp(n, () => storeMenu(n))) storeMenu(n);
    return;
  }
  if (n.fugitive && !n.asked) {
    fugitiveMeet(n);
    return;
  }
  if (ch3Talk(n)) return; // 프롤로그 3장 교실 (철의 기사, 친구, 반 아이들)
  // 마법사 살해 사건(4단계 대면)
  if (mysteryTalk(n)) return;
  // 길 위 외지인 방문객 (행상인 수레 · 다친 사냥꾼/여행자)
  if (n.roadRole && openRoadVisitorMenu(n)) return;
  if (chaseTalk(n)) return; // 프롤로그 4장 밤 추격 중 (경비병에게 도움 청하기)
  if (hidingTalk(n)) return; // 프롤로그 6장 숨어 지내는 중 (부모, 눈을 피하는 마을 사람)
  if (!openHouseholdHelp(n, () => talkByRole(n, tradeRefusal))) talkByRole(n, tradeRefusal);
}

function talkByRole(n: Npc, wantedTradeRefusal: (npc: Npc) => boolean) {
  const reportableSecrets =
    n.job === '경비대장' && !pMonster()
      ? G.secrets.filter((s) => s.status === 'hidden' && s.clues.includes('witness'))
      : [];
  const reportOpts: ChoiceOption[] = reportableSecrets.map((s) => ({
    label: `${secretHouseLabel(B[s.houseIdx])}의 비밀 은닉을 고발한다 (+${s.kind === 'twistedKin' ? 45 : 30}닢)`,
    fn: () => { reportSecretToCaptain(s); },
  }));
  if (n.job === '상인' && n.key === 'sell') {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    const mOpts = mysteryOptions(n);
    if (!mOpts.length) {
      openMerchantStore(n, false);
    } else {
      choose(`“필요한 물건이 있으면 장부를 펼쳐 보지.” (가진 돈 ${G.money}닢)`, [
        { label: '장터 좌판 열기 (사기 · 팔기 · 가축)', fn: () => openMerchantStore(n, false) },
        ...mOpts,
        { label: '그만둔다', fn: () => {} },
      ], n);
    }
    return;
  }
  if (n.job === '무역주 상인' && n.key === 'cvt') {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    openMerchantStore(n, true);
    return;
  }
  if ((n.job === '제빵사' || n.job === '여관 주인' || n.job === '조리사') && n.key !== 'sleep') {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    const mOpts = mysteryOptions(n);
    if (n.job !== '여관 주인' && !mOpts.length) {
      openBakeryInnStore(n, 'buy');
      return;
    }
    const innOpts: ChoiceOption[] = [
      {
        label: '음식 사기 · 재료 납품 장부 열기',
        fn: () => openBakeryInnStore(n, 'buy'),
      },
      ...(n.job === '여관 주인'
        ? [
            {
              label: '요즘 마을 돌아가는 일을 묻는다',
              fn: () => say(n, villageBriefingText(n)),
            },
            ...(P.horse || pMonster() ? [] : [{ label: '말을 사고 싶다', fn: () => choose('“우리에 있는 놈 중에 골라 봐. 사람 무는 놈은 없어. 밖에 세워 둬도 새벽이면 집 앞에 와 있을 거야.”', [...horseOffers(n), { label: '그만둔다', fn: () => {} }], n) }]),
          ]
        : []),
      ...mOpts,
      ...(activeSecrets().length > 0 && !pMonster()
        ? [
            {
              label: '여관의 수상한 소문을 엿듣는다',
              fn: () => {
                const res = eavesdropInnRumors();
                choose(res.text, [{ label: '알아둔다', fn: () => {} }], n);
              },
            },
          ]
        : []),
      {
        label: '그냥 이야기한다',
        fn: () => {
          const l = talkLine(n);
          if (l) {
            log(`${n.name}: “${l}”`);
            say(n, `“${l}”`);
          }
        },
      },
    ];
    choose('“어때, 갓 구운 빵이나 따뜻한 식사가 필요해?”', innOpts, n);
    return;
  }
  if (n.job === '낚시꾼' && n.key !== 'sleep') {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    choose(
      `“물 냄새가 아주 좋구먼! 낚싯대나 미끼가 필요한가, 아니면 낚은 놈을 팔러 왔나?”`,
      [
        { label: '낚시 상점 열기 (낚싯대 · 미끼 · 물고기 매매)', fn: () => openFisherStore(n) },
        {
          label: '낚시 요령을 듣는다',
          fn: () => {
            say(
              n,
              '“강가 잔교 끝에 서서 E 키(또는 물 타일 클릭)를 꾹 누르면 투척 힘이 차올라. 찌를 던지고 ! 가 뜨면 당겨 올려 초록 막대 안에 머물게 하렴.”',
            );
          },
        },
        {
          label: '그냥 이야기한다',
          fn: () => {
            const l = talkLine(n);
            if (l) {
              log(`${n.name}: “${l}”`);
              say(n, `“${l}”`);
            }
          },
        },
      ],
      n,
    );
    return;
  }
  // 목수: "집을 손본다"에서 주인공 집 공사(외양간 등)를 맡는다 (village/homeWorks.ts). 한 번에 하나만 맡는다
  if (n.job === '목수 겸 수레공' && n.key !== 'sleep') {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    hearArtisanShortages(P, n);
    const barn = playerBarnState();
    const doing = G.homeOrder ? homeWork(G.homeOrder.kind) : undefined;
    choose(
      withShortageLine(
        doing
          ? `“${doing.name} 일이라면 아직 짓는 중이네. ${homeOrderDaysLeft()}일 더 기다리게.”`
          : barn === 'done'
          ? '“판자가 필요하면 말해. 깎아 둔 게 있어.”' // talkLine은 난수를 써서, 전에 없던 자리에서 부르지 않는다
          : `“네 집 옆 빈터 말이지? 축사 하나 세워 줄 수 있어. ${PLAYER_BARN_COST}닢, 열흘이면 돼. 가축은 그다음에 장터에서 들여.”`,
        n,
      ),
      [
        ...(openHomeWorks().length ? [{ label: '집을 손본다', fn: () => openHomeWorkMenu(n) }] : []),
        ...(hasAny(P, CARPENTER_BUYS)
          ? [
              {
                label: `통나무·나무·돌을 판다${shortageSaleTag(n)}`,
                fn: () => {
                  const res = sellGathered(P, n, CARPENTER_BUYS, '나무나 돌');
                  if (res.ok) say(n, '“단풍나무하고 고목은 결이 좋아서 값을 더 쳐 주지.”');
                  log(res.msg);
                },
              },
            ]
          : []),
        ...recipeOptions(n),
        ...mysteryOptions(n),
        ...rumorTruthOptions(n),
        { label: '다른 이야기를 한다', fn: () => openNormalTalk(n, reportOpts) },
        { label: '그만 간다', fn: () => {} },
      ],
      n,
    );
    return;
  }
  if (n.job === '의수 장인' && n.key !== 'sleep') {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    choose(`“${talkLine(n) ?? '쇠 팔을 보러 왔나. 구경은 공짜다.'}”`, [
      ...debtOptions(n),
      { label: '의수 진열대를 본다 (다리 · 팔 · 화살 · 기름 · 수리)', fn: () => openLimbShop(n) },
      ...mysteryOptions(n),
      ...rumorTruthOptions(n),
      { label: '다른 이야기를 한다', fn: () => openNormalTalk(n, reportOpts) },
      { label: '그만 간다', fn: () => {} },
    ], n);
    return;
  }
  // 의원: 성 밖에서 뜯어 온 약초를 약재로 사 준다 (player/gathering.ts). 약초를 가졌거나 의원네 약초가 모자랄 때 이 대화가 열린다.
  // 모자랄 때는 가방에 약초가 없어도 열려서 의원이 먼저 약초 걱정을 한다
  const herbsInBag = hasAny(P, HERB_PRICES);
  // 의원 1층에 누워 기다리는 쓰러진 사람: 지금 의원을 지키는 의원에게 봐 달라고 할 수 있다 (약초를 팔고 나서 다시 부탁하는 길)
  const downedToReport = n.job === '의원' && doctorOnDuty() === n ? waitingInClinic() : [];
  if (n.job === '의원' && n.key !== 'sleep' && (herbsInBag || artisanShortages(n).length > 0 || downedToReport.length > 0)) {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    hearArtisanShortages(P, n);
    choose(withShortageLine(`“${talkLine(n) ?? '풀 냄새가 나는군. 뭘 뜯어 왔지?'}”`, n), [
      ...downedToReport.map((p) => ({ label: `누워 있는 ${J(who(p), '을', '를')} 봐 달라고 한다`, fn: () => tellDelivery(p, treatInClinic(p)) })),
      ...(herbsInBag
        ? [{
            label: `약초를 판다${shortageSaleTag(n)}`,
            fn: () => {
              const res = sellGathered(P, n, HERB_PRICES, '약초');
              if (res.ok) say(n, '“말려서 빻으면 쓸 데가 있어. 만드라고라는 뿌리째 가져와야 해.”');
              log(res.msg);
            },
          }]
        : []),
      ...mysteryOptions(n),
      ...rumorTruthOptions(n),
      { label: '다른 이야기를 한다', fn: () => openNormalTalk(n, reportOpts) },
      { label: '그만 간다', fn: () => {} },
    ], n);
    return;
  }
  if ((n.job === '대장장이' || n.job === '재봉사') && n.key !== 'sleep') {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    hearArtisanShortages(P, n);
    const l = talkLine(n) ?? (n.job === '대장장이' ? '자물쇠나 따개, 쓸 만한 도구가 필요해?' : '가죽이나 양털이 있으면 가져와.');
    choose(withShortageLine(`“${l}”`, n), [
      { label: n.job === '대장장이' ? '대장간 거래 장부 열기 (무기 · 방어구 · 유물 · 도구)' : '직물점 거래 장부 열기 (재료 납품)', fn: () => openArtisanStore(n) },
      // 대장장이: 어느 지역에서 무슨 광석이 나는지 알려 준다. 캐 온 광석은 사 준다 (player/gathering.ts)
      ...(n.job === '대장장이'
        ? [{
            label: '광맥 얘기를 듣는다',
            fn: () => say(n, '“성 밖 바위마다 나는 게 달라. 바이킹 쪽은 철, 요정 호수 쪽은 주석, 서쪽 구릉은 구리, 동쪽 숲은 석탄이지. 석탄하고 주석은 구리 곡괭이쯤 돼야 캐져. 그냥 돌이야 네 곳 어디에나 있고.”'),
          }]
        : []),
      // 재봉사: 외곽에서 뜯어 온 섬유 식물을 실감으로 사 준다 (player/gathering.ts)
      ...(n.job === '재봉사' && hasAny(P, TAILOR_BUYS)
        ? [{
            label: `섬유·풀을 판다${shortageSaleTag(n)}`,
            fn: () => {
              const res = sellGathered(P, n, TAILOR_BUYS, '섬유');
              if (res.ok) say(n, '“삶아서 두드리면 실이 나와. 목화는 서쪽 구릉, 용설란은 동쪽 숲에서만 자라지.”');
              log(res.msg);
            },
          }]
        : []),
      ...(n.job === '대장장이' && hasAny(P, SMITH_BUYS)
        ? [{
            label: `광석·주괴를 판다${shortageSaleTag(n)}`,
            fn: () => openSmithSell(n),
          }]
        : []),
      ...(n.job === '대장장이'
        ? [
            { label: `석탄을 산다 (하나 ${COAL_PRICE}닢)`, fn: () => openCoalMenu(n) },
            { label: '도구 강화', fn: () => openUpgradeMenu(n) },
          ]
        : []),
      ...recipeOptions(n),
      ...mysteryOptions(n),
      ...rumorTruthOptions(n),
      { label: '다른 이야기를 한다', fn: () => openNormalTalk(n, reportOpts) },
      { label: '그만 간다', fn: () => {} },
    ], n);
    return;
  }
  if (n.job === '숲 사냥꾼' && !ownsGear(P, 'bow') && !pMonster()) {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    const l = talkLine(n);
    choose(`“${l ?? '숲 가장자리 짐승은 내가 쫓아.'}”`, [
      { label: '사냥 장비 거래 (사냥활 · 횃불)', fn: () => openHunterStore(n) },
      { label: '그만둔다', fn: () => {} },
    ], n);
    return;
  }
  if (n.job === '헌터' && n.key === 'hunt' && !pMonster() && !n.joinAsked) {
    n.joinAsked = true;
    n.met = true;
    choose(`“황무지에 따라올 거면 네 목은 네가 챙겨. 굳은 몸은 잡은 놈 몫이고.”`, [
      {
        label: '사냥에 따라간다',
        fn: () => {
          addBond(n, 5);
          for (const [dx, dy] of D8) {
            if (epass(n.x + dx, n.y + dy)) {
              P.x = n.x + dx;
              P.y = n.y + dy;
              break;
            }
          }
          log(`${J(n.name, '을', '를')} 따라 황무지 깊이 들어간다. 바위 뒤에서 무언가 움직인다.`);
          maybeEncounter(true);
        },
      },
      {
        label: '그냥 말만 건다',
        fn: () => {
          const l = talkLine(n);
          if (l) {
            log(`${n.name}: “${l}”`);
            say(n, `“${l}”`);
          }
        },
      },
    ], n);
    return;
  }
  // 비밀을 퍼뜨린 뒤 처음 마주치면 그 장면부터 (village/innerLayers.ts)
  if (playBetrayScene(n)) {
    step();
    return;
  }
  // 그냥 대화
  openNormalTalk(n, reportOpts);
}

/** 어려운 집에 지금 건넬 수 있는 도움. given은 실제로 건넨 뒤, back은 물건 고르기를 그만뒀을 때 부른다 */
function householdHelpOptions(n: Npc, given = () => {}, back = () => {}): ChoiceOption[] {
  const h = n.home;
  const houseIdx = B.indexOf(h);
  const loss = pendingTheftLoss(h);
  const needsWarmth = canSponsorWarmth(h);
  const opts: ChoiceOption[] = [];
  if (h.hunger > 0 && canGiftToday(n) && giftableItems().some(isFoodItem)) {
    opts.push({ label: '먹을 것을 건넨다', fn: () => openGiftMenu(n, true, given, back) });
  }
  if (needsWarmth) {
    opts.push({
      label: `보온석 값 대신 내주기 (${G.stonePrice}닢 · 호감 +12)`,
      disabled: G.money < G.stonePrice,
      fn: () => {
        const cause = findRecentChronicle(['noStone'], (e) => e.houses.includes(houseIdx), h.coldNights || 1);
        if (!sponsorWarmth(h)) return;
        for (const m of family(h)) addBond(m, 12);
        recordPlayerBond(n, '겨울 보온석 값을 대신 내주어 밤추위를 넘기게 해 주었다.', undefined, true);
        setCallback(n, 'coldHelp');
        const aid = addChronicle({
          kind: 'aid', tpl: 'playerStone', roles: { actor: PLAYER_ID, target: n.id }, text: `${P.name} 편에서 ${n.name}네 겨울 보온석 값을 대신 치러 주었다.`,
          who: [n.id], houses: [houseIdx], causeId: cause?.id,
        });
        recordHouseholdHelp(h, PLAYER_ID, aid.id);
        log(`${J(n.name, '네', '네')} 겨울 보온석 값 ${G.stonePrice}닢을 대신 치러 주었다.`);
        rumorOf('playerPaidStone', { player: P.name, who: n.name }, '', aid.id);
        given();
      },
    });
  }
  if (needsWarmth && wickReady()) {
    opts.push({
      label: '꺼지지 않는 심지를 켜 준다 (호감 +12)',
      fn: () => {
        const cause = findRecentChronicle(['noStone'], (e) => e.houses.includes(houseIdx), h.coldNights || 1);
        if (!lightWick(h)) return;
        for (const m of family(h)) addBond(m, 12);
        const text = `${J(P.name, '이', '가')} ${n.name}네 집에 꺼지지 않는 심지를 켜 주었다.`;
        recordPlayerBond(n, text, undefined, true);
        setCallback(n, 'coldHelp');
        const aid = addChronicle({ kind: 'aid', text, who: [n.id], houses: [houseIdx], causeId: cause?.id, witnessed: true });
        recordHouseholdHelp(h, PLAYER_ID, aid.id);
        log(text);
        given();
      },
    });
  }
  // 온몸을 바꾼 식구의 가공비. 값은 대장장이가 받는다. 유물을 누가 가질지 여기서 정한다 (village/relicTrade.ts)
  const body = unpaidBody(h);
  if (body) {
    const pay = (use?: string) => () => {
      const r = payFeeAsPlayer(body, use);
      log(r.msg);
      if (!r.ok) return;
      if (!use) {
        for (const m of family(h)) addBond(m, 15);
        const text = `${J(P.name, '이', '가')} ${n.name}네 식구를 유물로 만들 돈을 대신 치렀다.`;
        recordPlayerBond(n, text, undefined, true);
        const aid = addChronicle({ kind: 'aid', text, who: [n.id], houses: [houseIdx], causeId: body.deathId, witnessed: true });
        recordHouseholdHelp(h, PLAYER_ID, aid.id);
      }
      given();
    };
    const poor = G.money < WHOLE.craft;
    opts.push(
      { label: `가공비를 대신 내준다 (${WHOLE.craft}닢, 유물은 이 집 것)`, disabled: poor, fn: pay() },
      { label: `가공비를 내고 유물을 받는다 (${WHOLE.craft}닢)`, disabled: poor, fn: () => choose('무엇으로 만들까?', [...playerUses(body).map((u) => ({ label: u.name, disabled: !!u.blocked, fn: pay(u.use) })), { label: '그만둔다', fn: () => {} }], n) },
    );
  }
  // 온몸을 바꾸려는 까닭이 돈이면 굶지 않아도 보탤 수 있다 (village/familyDevotion.ts)
  const broke = () => wholeGlow(n) && wholeReasons(n).money;
  if (h.hunger >= 2 || loss || broke()) {
    opts.push({
      label: loss ? '도둑 피해에 20닢을 보탠다' : '20닢을 쥐여준다',
      disabled: G.money < 20,
      fn: () => {
        if (G.money < 20 || (loss ? pendingTheftLoss(h) !== loss : h.hunger < 2 && !broke())) return;
        const starving = h.hunger >= 2;
        G.money -= 20;
        h.money += 20;
        for (const m of family(h)) addBond(m, 15);
        const memory = loss
          ? `${P.name} 편에서 도둑맞은 ${n.name}네에 20닢을 보태 주었다.`
          : starving ? `${P.name} 편에서 굶주린 ${n.name}네에 20닢을 건네 급한 불을 껐다.`
            : `[임시] ${P.name} 편에서 돈이 떨어진 ${n.name}네에 20닢을 건넸다.`;
        recordPlayerBond(n, loss || !starving ? memory : '굶던 날 주인공에게 20닢을 도움받아 급한 불을 껐다.', undefined, true);
        setCallback(n, 'moneyHelp');
        const aid = addChronicle({
          kind: 'aid', ...((loss || starving) && { tpl: loss ? 'playerMoneyLoss' : 'playerMoneyHunger' }), roles: { actor: PLAYER_ID, target: n.id }, text: memory, who: [n.id], houses: [houseIdx],
          causeId: (loss ?? (starving ? hungerCause(h) : findHouseChronicle(houseIdx, 'wholePressure')))?.id,
        });
        recordHouseholdHelp(h, PLAYER_ID, aid.id);
        log(loss || !starving ? memory : `${J(n.name, '이', '가')} 한참 말이 없다가 고개를 숙인다. 이제 장터에서 곡식을 살 수 있을 것이다.`);
        rumorOf('playerGaveMoney', { player: P.name, who: n.name }, '', aid.id);
        given();
      },
    });
  }
  return opts;
}

/**
 * 청하러 온 이웃에게 그 자리에서 답한다 (village/plea.ts, village/npcCare.ts).
 * 건넬 것이 있으면 "준다/거절한다", 정말 없으면 "형편이 안 된다"만 고른다. 거절만 서운함으로 남는다.
 */
function openPlea(n: Npc) {
  const day = dayOf();
  const need = pleaToPlayer(n, day);
  if (!need) return;
  const told = pleaLine(n, need, day);
  if (told.chronicle && !told.chronicle.playerHeard) notePlayerHeard(told, n);
  const done = () => { n.pleaDay = day; };
  const give = householdHelpOptions(n, done, () => openPlea(n)).filter((o) => !o.disabled);
  n.met = true;
  choose(`“${told.text}”`, [
    ...give,
    give.length ? {
      label: '거절한다',
      fn: () => {
        done();
        addBond(n, -4);
        refuseByPlayer(n);
        log(`${J(n.name, '이', '가')} 도움을 청했지만 돌려보냈다.`);
        say(n, '“…알았어. 괜한 말을 꺼냈네.”');
      },
    } : {
      label: '내 형편도 어렵다고 말한다',
      fn: () => {
        done();
        rememberPleaTurnedAway(n, `도움을 청한 ${n.name}에게 건넬 것이 없었다.`);
        log(`${J(n.name, '이', '가')} 도움을 청했지만 건넬 것이 없었다.`);
        say(n, '“너도 그렇구나. 마음 쓰지 마.”');
      },
    },
  ], n);
}
pleaScene.open = openPlea;

/** 죽은 사람의 값을 받으러 온 이웃에게 답한다 (village/wants.ts). 마을 사람끼리와 같은 값·같은 기억이다 */
dueScene.open = (n: Npc) => {
  const d = dayOf(), causeId = n.want?.causeId;
  n.met = true;
  choose(`“${P.name}, 널 따라나섰다가 죽었어. 그 값은 치러야지.”`, [
    { label: `${LIFE_PRICE}닢을 건넨다`, disabled: G.money < LIFE_PRICE, fn: () => {
      if (G.money < LIFE_PRICE) return;
      G.money -= LIFE_PRICE;
      n.home.money += LIFE_PRICE;
      const text = `${P.name} 쪽에서 ${n.name}에게 목숨 값으로 ${LIFE_PRICE}닢을 치렀다.`;
      const e = addChronicle({ kind: 'duePaid', text, who: [n.id], houses: [B.indexOf(n.home)], causeId, witnessed: true });
      settleDue(n, PLAYER_ID, d, e.id);
      log(text);
    } },
    { label: '돌려보낸다', fn: () => {
      dueTurnedDown(n, d);
      addBond(n, -4);
      log(`${J(n.name, '이', '가')} 죽은 사람 값을 치르라고 했다. 빈손으로 돌려보냈다.`);
    } },
  ], n);
};

/** 친한 사람이 바라는 것을 털어놓는다. 모으는 돈이면 한 번 보탤 수 있다 */
function openWant(n: Npc) {
  choose(`“${wantLine(n)}”`, [
    ...(canChipIn(n) ? [{ label: `${WANT_GIFT}닢을 보탠다`, disabled: G.money < WANT_GIFT, fn: () => {
      if (G.money < WANT_GIFT || !canChipIn(n)) return;
      G.money -= WANT_GIFT;
      chipIn(n, WANT_GIFT);
      addBond(n, 15);
      const text = `${P.name} 쪽에서 ${n.name}의 모아 둔 돈에 ${WANT_GIFT}닢을 보탰다.`;
      recordPlayerBond(n, text, undefined, true);
      thankGiver(n, PLAYER_ID);
      log(text);
    } }] : []),
    { label: '고개를 끄덕인다', fn: () => {} },
  ], n);
}
/** 굶는 집에 쥐여 주는 돈과 같은 몫 (householdHelpOptions) */
const WANT_GIFT = 20;

/** 가게나 직업 대화가 먼저 열리는 식구에게도 집안 도움을 건넬 수 있다. */
function openHouseholdHelp(n: Npc, continueTalk: () => void): boolean {
  const h = n.home;
  if (h === P.home || h.visitor || n.outsider || n.fugitive || n.key === 'sleep' || n.glow || pMonster()) return false;
  // 여관 게시판에서 맡은 배달 (village/questErrands.ts). 받을 집은 굶는 집이라 도움을 청하는 말보다 먼저 묻는다
  const parcel = parcelFor(n);
  if (parcel) {
    n.met = true;
    choose(`${n.name}의 집에 가져다줄 꾸러미가 있다.`, [
      { label: `맡아 온 ${parcel} 건네기`, fn: () => { if (handParcel(n)) say(n, '“……영주가 보냈다고? 받아 두지. 오늘 저녁은 넘기겠군.”'); } },
      { label: '다른 이야기를 한다', fn: continueTalk },
    ], n);
    return true;
  }
  if (pleaToPlayer(n, dayOf())) {
    openPlea(n);
    return true;
  }
  const loss = pendingTheftLoss(h);
  const needsWarmth = canSponsorWarmth(h);
  // 온몸을 바꾸기로 마음먹어 빛나는 사람: 까닭에 맞는 도움과 지나치기를 나란히 보인다 (village/familyDevotion.ts)
  const glow = wholeGlow(n);
  const opts = householdHelpOptions(n, () => { if (easeWhole(n)) log(lightOut(n)); });
  if (glow && canComfortToday(n)) opts.push({ label: '위로한다', fn: () => openComfortMenu(n) });
  if (!opts.length && !glow) return false;

  const why = [];
  const reasons = glow ? wholeReasons(n) : undefined;
  const plight = glow ? [`[임시] ${n.name}의 몸에서 빛이 난다. 온몸을 바꾸기로 마음먹은 사람이다.`,
    reasons?.money ? '[임시] 집에 돈이 떨어졌다.' : '', reasons?.mind ? '[임시] 마음이 무너져 있다.' : ''].filter(Boolean).join(' ') : undefined;
  const pressed = glow ? findHouseChronicle(B.indexOf(h), 'wholePressure') : undefined;
  if (h.hunger >= 2) why.push('며칠째 굶고 있다.');
  else if (h.hunger === 1) why.push('끼니가 간당간당하다.');
  if (needsWarmth) why.push('겨울 보온석 값을 못 내 추위에 떨고 있다.');
  if (unpaidBody(h)) why.push('온몸을 바꾼 식구가 아직 집에 있다. 유물로 만들 돈을 구하고 있다.');
  const situation = why.length ? `${n.name}의 집은 ${why.join(' ')}` : undefined;
  n.met = true;
  choose([plight, situation, loss?.text].filter(Boolean).join(' '), [
    ...opts,
    { label: '다른 이야기를 한다', fn: continueTalk },
    glow ? {
      label: '지나친다',
      // 청한 적이 없으니 서운함은 남지 않는다. 지나친 일만 인생 연대기에 남고, 뒤에 난 일이 그 아래 붙는다
      fn: () => addLifeMoment({ kind: 'refuse', text: `[임시] 몸에서 빛이 나는 ${J(n.name, '을', '를')} 보고도 지나쳤다.`, causeId: pressed?.id, since: G.nextChronicleId }),
    } : { label: '그냥 간다', fn: () => {} },
  ], n);
  return true;
}
const lightOut = (n: Npc) => `[임시] ${n.name}의 몸에서 빛이 꺼졌다.`;

function sponsorInjury(n: Npc) {
  if (!treatInjury(n, 'player')) return;
  addBond(n, 8);
  for (const kin of family(n.home)) if (kin !== n) addBond(kin, 3);
  recordPlayerBond(n, `몸싸움으로 다쳐 일손을 놓았을 때 ${J(P.name, '이', '가')} 치료비를 대신 내 주었다.`, undefined, true);
  setCallback(n, 'injuryAid'); // 2~5일 뒤 다 나은 몸으로 먼저 그 일을 꺼낸다 (회복은 길어야 이틀)
  const injury = findRecentChronicle(['injury'], (e) => e.who.includes(n.id), Infinity);
  const aid = addChronicle({
    kind: 'aid',
    tpl: 'playerInjuryFee',
    roles: { actor: PLAYER_ID, target: n.id },
    text: `${J(P.name, '이', '가')} 몸싸움에서 다친 ${n.name}의 치료비를 대신 치렀다.`,
    who: [n.id],
    houses: [B.indexOf(n.home)],
    causeId: injury?.id,
  });
  recordHouseholdHelp(n.home, PLAYER_ID, aid.id, 50, n);
  log(`${n.name}의 부상 치료비 ${INJURY_FEE}닢을 의원에게 대신 치러 주었다.`);
  choose('“치료비까지 내 주다니… 이 빚은 잊지 않을게. 얼른 추스르고 일터로 돌아가야지.”', [{ label: '그만 간다', fn: () => {} }], n);
}

/** 주인공이 말을 걸어 듣는 말. 토벌대는 오늘 한 말을 다시 하지 않는다 (지금은 토벌대만, 2026-12-29 사용자 결정) */
function heardLine(n: Npc): string | null {
  const line = talkLine(n);
  if (line === null || !n.partyRole) return line;
  if (P.heardToday?.day !== dayOf()) P.heardToday = { day: dayOf(), lines: {} };
  const said = P.heardToday.lines[n.id] ??= [];
  const next = said.length && heardBefore(line, said) ? partyTalkLine(n, said)! : line;
  said.push(next);
  return next;
}

function openNormalTalk(n: Npc, reportOpts: ChoiceOption[]) {
  const line = heardLine(n);
  if (line === null) {
    log(n.key === 'sleep' ? `${who(n)}: 잠든 숨소리만 들린다.` : `${who(n)}: 빛 속에서 대답이 없다. 몸을 바꾸는 중이다.`);
    step();
    return;
  }
  n.met = true;
  if (P.bondTalk[n.id] !== dayOf()) {
    // 하루에 한 번만 인연이 쌓인다
    P.bondTalk[n.id] = dayOf();
    addBond(n, 2);
  }
  log(`${n.name}: “${line}”`, n.partyRole ? 'talk' : 'info');
  const sharedHint = n.life?.sharedPartner ? `${J(n.life.sharedPartner, '과', '와')} 겪은 일` : '요즘 마을 일';
  const canDonateMat =
    G.artisanMood?.phase === 'need' &&
    G.artisanMood.specialType === 'matPart' &&
    !G.artisanMood.specialDone &&
    n.mat === G.artisanMood.specialMat &&
    n.id !== G.artisanMood.npcId &&
    intactLimbsOf(n).length > 0 &&
    !pMonster();
  const partPrice = matPartPrice(n.mat);
  const donorOpts: ChoiceOption[] = canDonateMat
    ? [
        {
          label: `${n.mat} 재질(무작위 팔다리 1곳)을 돈으로 산다 (${partPrice}닢)`,
          disabled: G.money < partPrice,
          fn: () => { takeMatPartFromNpc(n, partPrice); },
        },
        {
          label: `인연으로 ${n.mat} 부위 1곳을 부탁한다 (${(n.bond ?? 0) >= 45 ? '수락 가능' : '호감 45 이상 필요'})`,
          disabled: (n.bond ?? 0) < 45,
          fn: () => { takeMatPartFromNpc(n, 0); },
        },
      ]
    : [];
  const inInn = bidA[I(P.x, P.y)] === B.indexOf(innH) || bidA[I(n.x, n.y)] === B.indexOf(innH);
  const innRumorOpts: ChoiceOption[] =
    inInn && activeSecrets().length > 0 && !pMonster()
      ? [
          {
            label: '여관 손님들의 수상한 수군거림을 엿듣는다',
            fn: () => {
              const res = eavesdropInnRumors();
              choose(res.text, [{ label: '단서를 기억해 둔다', fn: () => {} }], n);
            },
          },
        ]
      : [];
  const houseSecret = n.home && n.home !== P.home && !pMonster() ? secretForHouse(n.home) : undefined;
  const traceOnly = !!houseSecret && houseSecret.traceHint && !houseSecret.clues.includes('inn') && !houseSecret.clues.includes('witness');
  const aloneForSecret = !traceOnly || !G.npcs.some((o) => o !== n && o.key !== 'sleep' && cheb(o, P) <= 5);
  const secretOpts: ChoiceOption[] = houseSecret
    ? [
        !houseSecret.clues.includes('witness')
          ? {
              label: traceOnly
                ? aloneForSecret
                  ? '외곽 헛간에서 본 피 묻은 고기 보자기 흔적을 추궁한다'
                  : '외곽 헛간 흔적을 추궁한다 (둘만 있을 때 가능)'
                : houseSecret.clues.includes('inn')
                  ? '여관에서 들은 수상한 소문을 캐묻는다'
                  : '집 안팎의 수상한 흔적을 캐묻는다',
              disabled: !aloneForSecret,
              fn: () => {
                const intro = inspectSecretAtHouse(houseSecret);
                openSecretResolutionMenu(n, houseSecret, intro);
              },
            }
          : {
              label: '은닉한 비밀을 두고 담판을 짓는다',
              fn: () => { openSecretResolutionMenu(n, houseSecret); },
            },
      ]
    : [];
  choose(`“${line}”`, [
    ...(canSponsorInjury(n) ? [{
      label: `치료비를 대신 내준다 (${INJURY_FEE}닢)`,
      disabled: G.money < INJURY_FEE,
      fn: () => sponsorInjury(n),
    }] : []),
    ...(tellerReady(n) && !pMonster() ? [{ label: '점을 봐 달라고 한다', fn: () => choose(`“${omenLine()}”`, [{ label: '고개를 끄덕인다', fn: () => {} }], n) }] : []),
    ...(teacherOf() === n && !pMonster() ? [(() => {
      const no = cannotLearn();
      return { label: `2단계를 배운다 (${SCHOOL_FEE}닢)${no ? `: ${no}` : ''}`, disabled: !!no, fn: () => { payToLearn(); } };
    })()] : []),
    ...trainingOptions(n),
    ...reportOpts,
    ...mysteryOptions(n),
    ...rumorTruthOptions(n),
    ...companionOptions(n),
    ...mateOptions(n),
    ...restorePersonOptions(n),
    ...donorOpts,
    ...innRumorOpts,
    ...secretOpts,
    ...(canAskNews(n) && !pMonster() ? [{ label: '요즘 별일 없는지 묻는다', fn: () => choose(`“${askNews(n)}”`, [{ label: '고개를 끄덕인다', fn: () => {} }], n) }] : []),
    ...((n.bond ?? 0) >= 20 && !pMonster() && wantLine(n) ? [{ label: '바라는 게 있는지 묻는다', fn: () => openWant(n) }] : []),
    ...(n.odd && !pMonster() ? [{ label: '[임시] 몸에 대해 묻는다', fn: () => choose(`“${dodgeBody(n)}”`, [{ label: '고개를 끄덕인다', fn: () => {} }], n) }] : []),
    ...(canComfortToday(n) && !pMonster() ? [{ label: '위로한다', fn: () => openComfortMenu(n) }] : []),
    ...(() => {
      const ls = pMonster() ? { next: 0, ok: false } : layerState(n);
      return ls.next ? [{ label: ls.ok ? '속사정을 듣는다' : `속사정을 듣는다 (${ls.reason})`, disabled: !ls.ok, fn: () => revealNextLayer(n) }] : [];
    })(),
    ...(((canGiftToday(n) && giftableItems().length) || relicsFor(n).length) && !pMonster() ? [{ label: '선물한다', fn: () => openGiftMenu(n) }] : []),
    ...(canPointKeepsake(n) && !pMonster() ? [{ label: '그거, 내가 준 거지?', fn: () => choose(`“${pointKeepsake(n)}”`, [{ label: '웃고 만다', fn: () => {} }], n) }] : []),
    ...(canAskTaste(n) && !pMonster() ? [{ label: '식구 입맛을 묻는다', fn: () => {
      const hint = tasteHintFrom(n);
      if (hint) choose(`“${hint}”`, [{ label: '기억해 둔다', fn: () => {} }], n);
    } }] : []),
    ...((n.bond ?? 0) >= 20 && !pMonster() ? [{ label: '속내를 나눈다', fn: () => heartTalk(n, sharedHint) }] : []),
    { label: '그만 간다', fn: () => {} },
  ], n);
  if (n.home === P.home && P.home.hunger >= 1 && G.money >= 10) {
    choose('우리 집 형편이 좋지 않다.', [
      {
        label: '가진 돈을 보탠다 (모두)',
        fn: () => {
          P.home.money += G.money;
          G.money = 0;
          for (const m of family(P.home)) addBond(m, 10);
          log('식구가 돈을 받아 말없이 화로 옆에 둔다. 이제 장터에서 곡식을 살 수 있을 것이다.');
        },
      },
      { label: '그냥 둔다', fn: () => {} },
    ], P);
  }
  step();
}

/** 쓰러진 사람 곁에서: 일으키는 건 의원뿐이라 업고 의원까지 데려갈 수 있다 (village/downedHelp.ts) */
function openDownedMenu(n: Npc) {
  const left = n.downSince !== undefined ? DOWNED_DAYS - (dayOf() - n.downSince) : DOWNED_DAYS;
  const hint = left <= 1 ? '오늘을 넘기기 어려워 보인다.' : '오래 버티지는 못할 것 같다.';
  const where = inClinic(n) ? ' 의원 바닥에 눕혀져 의원을 기다린다.' : ' 의원만이 일으킬 수 있다.';
  const busyCarry = !!ladenWith() || pMonster();
  choose(`${J(who(n), '이', '가')} 바닥에 쓰러져 있다. 숨은 붙어 있지만 눈을 뜨지 못한다. ${hint}${where}`, [
    {
      label: inClinic(n) ? '다시 업는다' : '업고 의원으로 간다',
      disabled: busyCarry || n.carriedBy !== undefined,
      fn: () => log(pickUpDowned(n).text),
    },
    { label: '그만 둔다', fn: () => {} },
  ], '나레이션');
}

/** 업고 있을 때 [말 걸기]로 여는 메뉴 */
function carriedDownedMenu() {
  const p = carriedDowned();
  if (!p) {
    P.carryDowned = undefined;
    return;
  }
  const here = inClinic(P);
  choose(`${J(who(p), '을', '를')} 업고 있다. ${here ? '의원 안이다. 바닥에 눕히면 의원이 본다.' : '의원 1층에 눕혀야 의원이 일으킬 수 있다.'}`, [
    { label: here ? '의원 바닥에 눕힌다' : '바닥에 내려놓는다', fn: () => putDownCarried() },
    { label: '계속 업고 간다', fn: () => {} },
  ], '나레이션');
}

/** 업은 사람을 내려놓는다 (하단 버튼과 메뉴가 같이 쓴다). 의원 1층이면 의원이 곧바로 본다 */
export function putDownCarried() {
  const res = dropCarriedDowned();
  if (!res) return;
  if (!res.delivery) {
    log(`${J(who(res.p), '을', '를')} 바닥에 내려놓았다.`);
    return;
  }
  log(`${J(who(res.p), '을', '를')} 의원 바닥에 눕혔다.`);
  tellDelivery(res.p, res.delivery);
}

/** 의원이 누운 사람을 본 결과를 알린다. 그 집이 약값을 못 내면 주인공이 대신 낼지 묻는다 */
function tellDelivery(p: Npc, d: Delivery) {
  if (d.result === 'noDoctor') {
    log('의원이 자리에 없다. 의원이 문을 열면 볼 것이다.');
    return;
  }
  const doc = d.doc!;
  if (d.result === 'revived') {
    log(`${J(who(doc), '이', '가')} 약초를 달여 먹인다. 한참 뒤 ${J(who(p), '이', '가')} 기침을 하며 눈을 떴다.`);
    say(p, '“……물. 물 좀.”');
    return;
  }
  if (d.result === 'noHerb') {
    say(doc, '“약초가 다 떨어졌어. 뜯어 오면 바로 일으키지.”');
    return;
  }
  choose(`“${p.name}네는 약값 ${PLAYER_DOWNED_FEE}닢도 못 낼 텐데.”`, [
    {
      label: `약값 ${PLAYER_DOWNED_FEE}닢을 대신 낸다`,
      disabled: G.money < PLAYER_DOWNED_FEE,
      fn: () => tellDelivery(p, treatInClinic(p, true)),
    },
    { label: '그만 둔다', fn: () => {} },
  ], doc);
}

/** 가진 물건 가운데 하나를 골라 선물한다 (규칙: village/gifts.ts). foodOnly = 굶는 집 도움 메뉴에서 열었다 */
function openGiftMenu(n: Npc, foodOnly = false, given = () => {}, back = () => {}) {
  const known = P.knownTastes?.[n.id];
  const mark = (id: string) => {
    const word = known?.loved === id ? '아주 좋아함' : known?.liked.includes(id) ? '좋아함' : known?.disliked.includes(id) ? '싫어함' : '';
    const calm = word && Math.min(Math.round(n.tension ?? 0), giftCalm(n, id)); // 취향을 아는 것만 얼마나 풀릴지 안다
    return `${word && ` · ${word}`}${calm ? ` · 긴장 -${calm}` : ''}`;
  };
  const items = canGiftToday(n) ? giftableItems().filter((id) => !foodOnly || isFoodItem(id)) : [];
  choose(
    `${n.name}에게 무엇을 건넬까.`,
    [
      ...(foodOnly ? [] : relicsFor(n)).map((r) => ({
        label: `유물 · ${r.name}`,
        fn: () => choose(`[임시] ${r.name}\n${J(n.name, '이', '가')} 함께 다니는 동안에만 파티 창에서 도로 받을 수 있다. 건넬까?`, [
          { label: '건넨다', fn: () => {
            if (giveRelic(n, r.key)) { log(`${J(n.name, '에게', '에게')} ${J(r.name, '을', '를')} 건넸다.`); choose('“[임시] 고맙다. 잘 쓰겠다.”', [{ label: '고개를 끄덕인다', fn: () => {} }], n); }
          } },
          { label: '그만둔다', fn: back },
        ], n),
      })),
      ...items.map((id) => ({
        label: `${itemName(id)} (가진 것 ${countItem(P.inv, id)})${mark(id)}`,
        fn: () => {
          const line = giveGift(n, id);
          if (line) {
            given();
            choose(`“${line}”`, [{ label: '고개를 끄덕인다', fn: () => {} }], n);
          }
        },
      })),
      { label: '그만둔다', fn: back },
    ],
    n,
  );
}

/** 트라우마가 쌓인 사람을 위로하는 방법 고르기 (규칙: village/comfort.ts) */
function openComfortMenu(n: Npc) {
  const ways = comfortWays(n);
  choose(
    `${J(n.name, '이', '가')} 요즘 많이 지쳐 보인다. 어떻게 곁에 있어 줄까.`,
    [
      ...ways.map((w) => ({
        label: w.label,
        disabled: w.disabled,
        fn: () => {
          const r = comfort(n, w.way);
          log(r.text);
          if (r.eased) log(lightOut(n));
        },
      })),
      { label: '그만둔다', fn: () => {} },
    ],
    n,
  );
}

/** 친밀도에 따른 속내·다툼·화해·고백 장면 */
function heartTalk(n: Npc, sharedHint: string) {
  const rom = n.life?.romance;
  const blockedOther = !!rom?.partnerId && rom.partnerId > 0;
  const eligible = !n.outsider && !isPartyMember(n) && n.job !== '영주' && n.job !== '당주' && !blockedOther;

  // 1) 고백 순간: 이미 호감이 쌓였고 다른 연인이 없을 때
  if (eligible && !n.romanceDone && (n.bond ?? 0) >= 60 && (!P.partnerId || P.partnerId === n.id)) {
    const past = n.life?.events.find((e) => e.tag === 'player')?.text ?? '같이 버텨 온 지난 며칠';
    choose(
      `${J(n.name, '이', '가')} 한동안 말없이 등잔불 쪽을 보더니 입을 연다. “${past}… 그때부터 네가 유독 눈에 밟혔어. 이 험한 주에서 나랑 같이 버텨 보지 않을래?”`,
      [
        {
          label: '마음을 받아들이고 함께한다',
          fn: () => {
            n.romanceDone = true;
            P.partnerId = n.id;
            P.romanceStage = '연인';
            addBond(n, 20);
            recordPlayerBond(n, `${past} 끝에 ${P.name}에게 진심을 전하고 연인이 되었다.`, '연인');
            log(`${J(n.name, '과', '와')} 마음을 확인했다. 이제 서로의 가장 가까운 사람이 되었다.`);
            rumor(`${n.name}하고 ${J(P.name, '이', '가')} 요새 늘 붙어 다닌다던데.`);
          },
        },
        {
          label: '지금은 동료로 남고 싶다고 말한다',
          fn: () => {
            n.romanceDone = true;
            addBond(n, -5);
            recordPlayerBond(n, `${P.name}에게 마음을 전했지만 서로를 위해 거리를 두기로 했다.`, '없음');
            log(`${J(n.name, '이', '가')} 잠깐 고개를 끄덕이더니 작게 웃어 보인다. “알겠어. 그래도 이웃으론 남는 거지.”`);
          },
        },
      ],
      n,
    );
    return;
  }

  // 2) 다툼과 화해 순간: 호감이 35 이상 쌓였을 때 한 번 감정이 부딪힌다
  if (eligible && !n.romanceDone && (n.bond ?? 0) >= 35 && (!rom || rom.stage === '없음') && !P.partnerId) {
    choose(
      `${J(n.name, '이', '가')} 낮게 한숨을 내쉰다. “${sharedHint} 때문에 나도 예민했어. 네가 요즘 너무 위험한 일에만 뛰어드는 것 같아서 자꾸 화가 난다.”`,
      [
        {
          label: '내 걱정을 해 준 거란 걸 안다고 답한다',
          fn: () => {
            addBond(n, 15);
            if (!P.partnerId) P.romanceStage = '호감';
            recordPlayerBond(n, `위험한 일로 다투었지만, 서로 걱정하는 마음을 확인하고 화해했다.`, '호감');
            log(`${J(n.name, '과', '와')} 서운했던 감정을 풀고 한층 가까워졌다.`);
          },
        },
        {
          label: '내 방식대로 살 뿐이라며 돌아선다',
          fn: () => {
            addBond(n, -5);
            recordPlayerBond(n, `서로 고집을 꺾지 못해 말다툼 끝에 돌아섰다.`);
            log(`${J(n.name, '은', '는')} 입을 다문 채 한동안 자리를 떠나지 않았다.`);
          },
        },
      ],
      n,
    );
    return;
  }

  // 3) 평소 깊은 속내 한 마디
  const deep = n.life?.backstory || `${J(n.name, '은', '는')} 요즘 마을 사정 때문에 걱정이 많아 보인다.`;
  say(n, `${deep}\n\n“그래도 네가 말을 건네 주니 마음이 조금 놓인다.”`);
}

/** 두 칸 안의 적에게 사흘 이슬을 뿌린다 (오래 잠든다) */
export function throwDew() {
  if (G.dead || G.paused || G.monthRun || P.gone) return;
  if (G.pdew <= 0) {
    log('사흘 이슬이 없다. 희귀 유물이라 무역주 상단이 올 때나 살 수 있다.');
    return;
  }
  const f = G.foes.filter((f) => !f.follow && !f.nameless && !smallGame(f) && !dormant(f) && !partyFights(f) && cheb(f, P) <= 2).sort((a, b) => cheb(a, P) - cheb(b, P))[0];
  if (!f) {
    log('이슬을 뿌릴 상대가 가까이 없다. 두 칸 안이어야 한다.');
    return;
  }
  if (!markDailyRelicUse(P, 'dew')) return log('오늘은 사흘 이슬을 이미 썼다.');
  f.sleep = 300;
  if (!roadPackById(f.post)) f.provoked = true;
  playSfx('relic_use');
  log(`사흘 이슬을 뿌렸다. ${J(f.name, '이', '가')} 비틀거리다 쓰러져 잠든다. 잠든 몸은 칼이 두 배로 든다.`);
  step();
}

/**
 * 플레이어가 먼저 때린다 → 전투 (이유: 선제공격).
 * 상대가 플레이어를 못 보고 있었으면(등 뒤, 잠듦) 기습이 되어 첫 라운드를 쉰다 (combat.ts).
 * 마을 사람을 때리면 그 식구들이 기억하고, 경비가 끼어든다.
 */
export function playerAttack(u: Unit) {
  if (isFoeUnit(u) && dormant(u)) return log('돌을 치는 소리만 난다. 안에 든 것은 깨지도 다치지도 않는다.');
  if (isFoeUnit(u) && partyFights(u)) return log('엉겨 싸우고 있어 끼어들 틈이 없다.');
  if (!isFoeUnit(u)) {
    for (const m of family(u.home)) addBond(m, -20);
    P.offenses++;
    rumor(`${J(P.name, '이', '가')} ${u.name}에게 덤벼들었대.`);
  }
  startCombat([u], '선제공격');
}

/**
 * "공격" 버튼 (F): 곁(1칸)에 있는 상대를 먼저 때린다.
 * 지도에서 고른 상대가 곁에 있으면 그 상대, 아니면 곁의 짐승·뒤틀린 자.
 * 마을 사람은 지도에서 골라야 하고, 한 번 더 묻는다.
 */
export function attackCommand() {
  if (CB || G.dead || G.paused || G.monthRun || P.gone) return;
  const near = (u: Unit) => cheb(u, P) <= 1;
  const sel = G.sel && near(G.sel) && !smallGame(G.sel) ? G.sel : null;
  const facedFoe = facingUnit(G.foes.filter((f) => !smallGame(f) && !f.hidden && !f.follow && !(f.nameless && pMonster())));
  const target = sel ?? facedFoe ?? G.foes.find((f) => near(f) && !smallGame(f) && !f.follow && !(f.nameless && pMonster()));
  if (!target) {
    log('곁에 때릴 상대가 없다. 마을 사람을 때리려면 먼저 지도에서 그 사람을 누른다.');
    return;
  }
  if (!isFoeUnit(target) && attitudeOf(target) !== '적대') {
    choose(`${who(target)}에게 정말 덤벼들까. 마을 사람을 때리면 경비가 끼어들고, 그 식구들이 너를 기억한다.`, [
      { label: '덤벼든다', fn: () => playerAttack(target) },
      { label: '그만둔다', fn: () => {} },
    ], P);
    return;
  }
  playerAttack(target);
}

/** 목수의 "집을 손본다" 목록 (village/homeWorks.ts HOME_WORKS). 다 끝난 공사는 빼고, 맡길 수 없는 공사는 까닭을 붙여 누를 수 없게 둔다 */
function openHomeWorkMenu(n: Npc) {
  choose(
    '“어디를 손볼까?”',
    [
      ...openHomeWorks().map((w) => {
        const why = workBlocker(w);
        return {
          label: why ? `${w.name}: ${why}` : `${w.name} (${w.cost}닢${matsText(w)} · ${Math.round(w.mins / 1440)}일)`,
          disabled: !!why,
          fn: () => {
            const res = orderHomeWork(n, w.kind);
            if (res.ok) say(n, '“좋아. 내일 아침부터 터를 고르지.”');
            else log(res.msg);
          },
        };
      }),
      { label: '그만 간다', fn: () => {} },
    ],
    n,
  );
}
