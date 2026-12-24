import assert from 'node:assert/strict';
import { duelBackdrop } from '../src/game/combat/duelBackdrop';
import { twistedArtKey } from '../src/game/battle/twistedArt';
import { createHash } from 'node:crypto';
import { measureChains, summarizeChains } from './sim-chains.mjs';
import { canDo as foeCanDo, foeLastResult, foeMoveCatalog, foePartMoves, formatFoeResultLines, moveMinParty, kingTell as battleTell, lineOf as battleLine, foeDist as battleFoeDist, foeRank as battleFoeRank, fleeChance as battleFleeChance, frontOf as battleFront, gapOf as battleGap, rankOf as battleRank, setTarget as battleTarget, standingFoes as battleStanding } from '../src/game/battle/engine';
import { ARM, ARM_SKILLS, PARTY_HP, act as battleAct, actor as battleActor, distOf as battleDistOf, drainEvents as drainBattleEvents, favoredBonus, heroActions as battleActions, hitChance as battleHit, FOES, HERO_SKILLS, KING_MOVES, MENU_GROUPS, newBattle, PART_KEYS as BATTLE_PARTS, TIERS as BATTLE_TIERS } from '../src/game/battle/engine';
import { twistedFoe } from '../src/game/battle/foes';
import { breakerPolicy, calmPolicy, infoCalmPolicy, infoPolicy, playOut as battlePlayOut, randomPolicy as battleRandom, tellPolicy, winRates } from '../src/game/battle/autoplay';
import { CAST, castById, castFor, poseIds } from '../src/game/battle/cast';
import { castAttackUrl, castHitUrl, castUrl } from '../src/game/battle/castArt';
import { battleEndCopy, castFoeArt } from '../src/game/battle/view';
import { FIGHTER_PROFILES, fighterFor } from '../src/game/battle/fighters';

const storage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => { storage.set(k, v); },
  removeItem: (k: string) => { storage.delete(k); },
};

class FakeImage {
  src = '';
  complete = true;
  naturalWidth = 80;
}
(globalThis as Record<string, unknown>).Image = FakeImage;
(globalThis as Record<string, unknown>).HTMLImageElement = FakeImage;

import { initVillage } from '../src/game/initVillage';
import { worldMusicTrack } from '../src/game/ui/worldMusic';
import { G, glowers } from '../src/game/core/state';
import { seedEvents, hash01, eventRandom, mulberry32 } from '../src/game/core/random';
import { advanceClock } from '../src/game/clock';
import { P, PROLOGUE_NAME } from '../src/game/player/player';
import { addItem, BAG_FIRST, BAG_FULL_MSG, BAG_SLOTS, bagUsed, countItem, hasRoom, HOTBAR_SLOTS, ITEM_NAMES, moveSlot, padHotbar, putRelicInSlot, relicMark, relicOfSlot, removeItem, slotEmpty, slotKey, slotOfKey, startingInventory } from '../src/game/player/inventory';
import { killFoe } from '../src/game/combat/fieldCombat';
import { attacksOf } from '../src/game/combat/attacks';
import { mkFighter } from '../src/game/combat/combat';
import { GEAR, GEAR_IDS, armorBonus, buyGear, equipGear, unequipGear, weaponAttacks } from '../src/game/rules/weapons';
import { DEFAULT_COMBAT_TRAITS, bondAppealChance, bribeFoodChance, bribeSilverCost, scareChance, surrenderChance as surrenderOdds } from '../src/game/rules/combatPeace';
import { makeForestKing } from '../src/game/units/forestKing';
import { creatorAttackMul, creatorDungeonDoor, creatorOn, creatorStepMul, creatorStockFurniture, enterCreatorMode, openCreatorDungeon } from '../src/game/player/creatorMode';
import { die } from '../src/game/ui/endings';
import { BEAR_CHASE_EXTRA, BEAR_DEN_RANGE, BEAR_WARN_DIST, SEARCH_MINS, SW_WILD_TARGETS, inSwDistrict, makeBear, makeMoose, makeSnake, spawnWildlife, seenLead, spawnBandits, swBearDen, updateFoe, wandBandit } from '../src/game/units/foes';
import { FIGHTERS, npcDie, syncFighterBody, who } from '../src/game/units/people';
import { stepWorld } from '../src/game/world';
import { EXIT_W, W, B, I, bidA, crematorium, crematoriumSpot, crematoriumYard, epass, firstOpenFloor, fishHouse, fishingShoreT, generalStore, houses, inBasin, innH, lakeShoreT, lordH, pass, school, shopCounter, tile } from '../src/game/map/map';
import { ROAD, LAKE, RIVER, CREMATORIUM, DOOR, FLOOR, FIELD_ROCK, FIELD_STUMP, FIELD_WEEDS, GRAVE, HOME_FIELD, SOIL, STALL, STONE, TREE, WALL } from '../src/game/map/tiles';
import { HOUSE_BUILD_COST, HOUSE_BUILD_MINS, activeCarpenter, freeBuildLot, startHouseConstruction, stepConstructions, stepNomads } from '../src/game/village/construction';
import { FISH_TABLE, RODS, bestRodOf, payFisherHouse } from '../src/game/village/fishing';
import { fishingActive, fishingSpot, resolveFishCatchForTest, startFishing } from '../src/game/player/fishingMini';
import { MINIMAP_SEASON_COLORS } from '../src/game/render/seasons';
import { existsSync, readFileSync } from 'node:fs';
import { D8, bfs, canStep, cheb, roadPath } from '../src/game/map/path';
import { buildOverheadMap } from '../src/game/render/overhead';
import { clip, textWidth, wrap } from '../src/game/ui/text';
import { selectionSpeechLine } from '../src/game/ui/hud';
import { calmFrameIndices, layersOf } from '../src/game/render/sprites';
import { OUTDOOR_H, TRUNK_IDS, indoor, outsideOf, structBid, workFloors } from '../src/game/map/map';
import { act, buyLock, buyLockpick, canStep as playerCanStep, move, talk } from '../src/game/player/actions';
import { PLAYER_CARRIER, burialSpotForP, burnCarriedCorpse, buryCarriedCorpse, carriedCorpse, corpseAt, corpseTurn, dropCarriedCorpse, dropCorpse, dropTwistedCorpse, nearCrematorium, pickUpCorpse, reportCorpse, syncCarriedCorpse } from '../src/game/map/corpses';
import { BARE, decals, farmSoil, graves, WATERED } from '../src/game/map/traces';
import { F_ALCHEMY, F_BAR_COUNTER, F_BARREL, F_BED, F_BIGBED, F_BOOKSHELF, F_CHAIR, F_CHEST, F_COT, F_DESK, F_FORGE, F_KITCHEN_STOVE, F_LOOM, F_SACK, F_SOFA, F_TABLE, F_WARDROBE, furn, isSolidFurniture } from '../src/game/map/furniture';
import { CROP_IDS, CROPS, WHEAT_ID } from '../src/game/map/crops';
import * as cropRules from '../src/game/map/crops';
import { GOODS } from '../src/game/village/goods';
import { buyFoodAtMarket, dailyMealsOf, eatDinnerFromPantry, ensureHouseFields, keepSeedFromHarvest, marketOffersFor, pantryMealsOf, plotTilesOf, STORE_GRAIN_RESERVE_MEALS, STORE_INITIAL_MONEY, STORE_STOCK_CAP_MEALS, storeBuysFarmSurplus, storeExportsGrain } from '../src/game/village/farmEconomy';
import { stepTavernVisit, stepTradeEconomy } from '../src/game/village/tradeEconomy';
import { LIVESTOCK_PRICES, PLAYER_BARN_COST, PLAYER_BARN_MINS, addAnimalToHouse, buyLivestockForHouse, careAnimalByPlayer, harvestAnimalByPlayer, playerBarnState, sellLivestockFromHouse, stepAnimalsMorning } from '../src/game/village/livestock';
import { HOME_WORKS, openHomeWorks, orderHomeWork, stepHomeOrder, workBlocker } from '../src/game/village/homeWorks';
import { RECIPES, STATION_REACH, canLearn, craft, craftRows, craftableCount, knows, learnRecipe, learnableFrom, nearStation, recipesTaughtBy } from '../src/game/rules/recipes';
import { furnaceKey, furnaceOpen, furnacePicked, smeltParts } from '../src/game/ui/furnacePanel';
import { SMELT, collectSmelt, smeltBlockReason, smeltState, startSmelt } from '../src/game/rules/smelting';
import { HOME_REACH, PLACEABLES, heldPlaceable, openMachineMenu, pickUpChest, pickUpMachine, placeAnchor, placeBlockReason, placedChestAt, placedMachineAt, tryPlaceableAction } from '../src/game/player/placeables';
import { WINDMILL, windmillFrame, windyMill } from '../src/game/render/windmill';
import { BOULDERS, GRASS_NODES, abandonedFields, BARN_LOTS, homePlot, BARN_ROOM, VILLAGE_BARN_ROOMS, BIG_TREES, FIBER_NODES, FLOWER_NODES, HERB_NODES, LOGGING_TREES, ORE_NODES, warpIn, warpOut, MANOR_DUNGEON, DUNGEON_ROOMS, VIKING_CABINS, outdoorSpot, moatCells } from '../src/game/map/map';
import { CARPENTER_BUYS, FIBER_PRICES, GATHER_INFO, HERB_PRICES, LOG_PRICES, ORE_PRICES, TAILOR_BUYS, applyGather, boulderCoal, gatherCount, hitsNeeded, gatherTargetAt, herbsWithered, isDepleted, regrowGathered } from '../src/game/rules/gathering';
import { COAL_PRICE, artisanShortages, buySmithCoal, gatherLabelAhead, gatherWorkTick, sellGathered, sellableOne, shortageSaleTag, tryGather, withShortageLine } from '../src/game/player/gathering';
import { ARTISAN_MATERIALS, INGOT_PRICES, JOB_MATERIALS, MATERIAL_DAILY_USE, SMITH_BUYS, materialStock, materialTierAt } from '../src/game/rules/gathering';
import { ARTISAN_START_STOCK, CARAVAN_COAL_TARGET, caravanRestockCoal } from '../src/game/village/farmEconomy';
import { CB, EARLY_ALLY_END_YEAR, checkEnd, claimKills, combatSides, doAttack, earlyAllyOnly, endCombat, hit, isClassmateAlly, isEarlyAlly, startCombat } from '../src/game/combat/combat';
import { classmateList, classmateSummary, setSocialSub, socialSubTab } from '../src/game/ui/socialPanel';
import { inviteBlockReason } from '../src/game/village/classmateCompanion';
import { combatClick } from '../src/game/combat/combatInput';
import { allyFighterKey, applyDuel, duelAllies, duelAlly, duelOpen, duelOptions, duelPack, duelTarget, setDuelKinds, setDuelView, startDuel } from '../src/game/combat/duel';
import type { BattleGearOptions, BattleLimb } from '../src/game/battle/gear';
import type { Battle as DuelBattle, BattleOptions as DuelOptions } from '../src/game/battle/engine';
import { walkable } from '../src/game/combat/grid';
import type { Foe, Npc, PlacedMachine, Pos, Thought } from '../src/game/core/types';
import { addThought, distressOf, dominantPain, expireThoughts, FEAR_SPLIT, feelFor, feelOf, NO_TARGET, PLAYER_ID, rememberAlone, THOUGHT_VALUES, thoughtsAbout, thoughtStrength } from '../src/game/units/thoughts';
import { repayObserver } from '../src/game/village/repay';
import { moodLine, moodOf, recentMemoryLine } from '../src/game/units/mood';
import { place, places } from '../src/game/map/town';
import { MINE, inMine } from '../src/game/map/map';
import { newlyMined, regrowDaysOf } from '../src/game/rules/gathering';
import { LEGEND_ROWS, clusterNodes, yieldLine } from '../src/game/ui/mapSymbols';
import { spawnLakeLife, stepSwim, updateAquatic } from '../src/game/units/lakeLife';
import { playerSelfActions } from '../src/game/combat/attacks';
import { LIMBS, LIMB_MAX_DUR, breakLimbAt, gainLimb, holdingIronLeg, limbTargets, migrateLimbs, oilLimb, springCombatStep, springMoveBonus, takeOffLimb, wearDown, wearLimb, working, wornOn } from '../src/game/player/limbs';
import { RESCUE_LEG_LIMB, RESCUE_LEG_PRICE, debtOptions, payDebt, prostheticMaker, wakeInClinic, type WakeResult } from '../src/game/player/debt';
import { BANDAGE_EXTRA_DAYS, hasBandage, hurt, isDowned, makeBody, markBandage, PARTS } from '../src/game/units/body';
import { buyGoodFromVillage, raiseDowned } from '../src/game/village/tradeEconomy';
import { refusesPlayerTrade, shopShut, shutNote } from '../src/game/village/shopClosure';
import { isOpenAt as shopOpenAt, lockedShopDoor as shopDoorLocked, shopOf as shopOfB } from '../src/game/rules/shops';
import { rememberPlayerFight, rememberPlayerTheft } from '../src/game/village/playerGrudge';
import { FRIEND_ARM_HUNGRY, armWorkExtra, armWorkMul, armWorkWhy, legStepMul, missingArms, missingLegs } from '../src/game/player/limbLoss';
import { handCost, hungerCostMul } from '../src/game/rules/stamina';
import { buyPickedLimb, closeLimbShop, limbShopOpen, limbShopPicked, limbShopStep, openLimbShop } from '../src/game/ui/limbShop';
import { openCombatTalkMenu, negotiateBond, negotiateBribeFood, negotiateBribeSilver, negotiateSurrender, scareWildlife, surrenderChance, throwFoodAtWildlife } from '../src/game/combat/pacify';
import { STORE_SEEDS, STORE_SUPPLIES, buySupply } from '../src/game/rules/trade';
import { attachBanditLife } from '../src/game/village/lifeStories';
import { isSfxMuted, playDialogueBlips, playSfx, toggleSfx, type SfxId } from '../src/game/ui/sfx';
import { bagLines, deliverGoodToHouse, directDeliveryPrice, refreshVillageShortages, sellItem, sellPrice, sellPriceTag, shortageTierOf } from '../src/game/rules/trade';
import { equipRelic, equipped, heldRelic, placeRelicQuietly } from '../src/game/player/relics';
import { intactLimbsOf, matPartPrice, moodBlockedDoor, rescueHalfTwisted, startArtisanMood, stepArtisanMoodTick, submitMoodMaterials, takeMatPartFromNpc } from '../src/game/village/artisanMood';
import { coverSecretWithAid, createSecret, eavesdropInnRumors, extortSecret, inspectSecretAtHouse, maybeLeakSecretAtTavern, reportSecretToCaptain, secretForHouse, stepSecretsNight } from '../src/game/village/secrets';
import { finishWoundedEscort, maybeMorningRoadVisitor, openRoadVisitorMenu, resolveTwistedFeedArrival, spawnRoadVisitor, stepNightWitness, stepRoadsideWorldEffects, tryDiscoverRoadTrace } from '../src/game/village/roadside';
import { ROAD_ENCOUNTER_COOLDOWN, canTriggerRoadEncounter, maybeEncounter, stepRoadGuardProximity } from '../src/game/combat/encounters';
import { storeOpen, closeStore, executeEntryTrade, openStore, openWholesaleStore, storeSnapshot } from '../src/game/ui/storePanel';
import { openArtisanStore, openBakeryInnStore, openFisherStore, openHunterStore, openMerchantStore } from '../src/game/village/npcStores';
import { bankT, clinicH, wasteT } from '../src/game/map/map';
import { DOWNED_DAYS, finishTransform, settle, sponsorWarmth, stepDownedDeaths, stepTheft, twistNpc } from '../src/game/village/economy';
import { knightGlow, onPlayerMurder } from '../src/game/village/federation';
import { attitudeOf } from '../src/game/units/awareness';
import { lostParts } from '../src/game/units/body';
import { pocketCashOf } from '../src/game/village/storage';
import { DRAWER_FULL_MSG, nearAnyStorage, openAnyStorageMenu, openStorageMenu } from '../src/game/player/storageMenu';
import { smithyH, tailorShopH } from '../src/game/map/map';
import { hasItemIcon } from '../src/game/ui/itemIcons';
import { EMOTION_COORDS, foeBubbleOf, iconFor, npcBubbleOf } from '../src/game/render/sprites';
import { clearPortraitCache, portraitOf } from '../src/game/ui/portrait';
import { bandageLine, IRON_KNIGHT, LINES, memoryLine, talkLine } from '../src/game/units/dialogue';
import { inspectChain, inspectChronicle, inspectNpc } from '../src/game/dev/inspect';
import { ch3CardTutActive, ch3Talk, chapter3, renameOldNote, skipChapter3 } from '../src/game/prologue/ch3';
import { chapter2 } from '../src/game/prologue/ch1';
import linesJson from '../data/dialogue/lines.json';
import talkJson from '../data/dialogue/talk.json';
import villageJson from '../data/dialogue/village.json';
import rumorsJson from '../data/dialogue/rumors.json';
import { noteRecent, RECENT_DAYS, villageTopics } from '../src/game/village/recent';
import { addBond } from '../src/game/units/relations';
import { emitSlander, emitWitnessedRumor, globalRumorSelection, idleRumor, morningGossipFor, notePlayerHeard, overhearRumor, rumor, rumorForNpc, rumorLineForNpc, rumorOf, rumors, spreadRumorOnMeet } from '../src/game/village/rumor';
import { addLifeTie, ensureLifeRecords, ensureNpcRel, getNpcRelScore, stepNpcSocial } from '../src/game/village/lifeStories';
import { cam, initScreen } from '../src/game/render/screen';
import chatterJson from '../data/dialogue/chatter.json';
import { addChronicle, chainOf, chronicleLines, findTheftCause, hungerCause, npcHistoryLines, pendingTheftLoss, stepScars } from '../src/game/village/chronicle';
import { CHRONICLE_TEMPLATES, entryText, playerEntryText, RELATION_WORDS, relationBetween } from '../src/game/village/chronicleText';
import { storyOf, storyTell, storyTitle, villageStories } from '../src/game/village/stories';
import { chronicleById } from '../src/game/village/chronicleStore';
import { oldWrongBy, reopenOldWound, REOPEN_SCALE } from '../src/game/village/oldWounds';
import { leakSecretToNpc, maybeConflictInEncounter, maybeJealousy, pickBreakdownTarget, reactToLeakedSecret, resolveBystanders, revengeObserver, REVENGE_FEAR, REVENGE_THRESHOLD, stepSettleDebts, stepConfront, stepReconcile, stepRevenge, stepSocialDrama, tipOffDistortedRumors } from '../src/game/village/socialDrama';
import { FOLLOW_SLACK, finishWalkingTurn, stepNpc } from '../src/game/units/npcAI';
import { CHAT_MINS, chatPartner, endChat, faceToward, holdChat, inChat, markOverdue, startChat } from '../src/game/units/chat';
import { playerRemarkFacing } from '../src/game/units/speech';
import { avoidingNow, canSocializeNow, maybeHelpInEncounter, meetChat } from '../src/game/village/lifeStories';
import { BARN_ROOM_R, homeWell, villageWells } from '../src/game/map/map';
import { WELL as WELL_TILE, FIELD as FIELD_TILE, HOME_FIELD as HOME_FIELD_TILE } from '../src/game/map/tiles';
import assetCfg from '../assets.json';
import { innSeatChoices, innSeats, isSeated, seatAt } from '../src/game/units/seats';
import { retarget } from '../src/game/units/schedule';
import { armDay, endPrologue, feedPotion, foodMenu, hiddenLifeTurn, hidingTurn, startChapter6 } from '../src/game/prologue/ch6';
import { classmateFriend, classmateTalk, classmateTurn, companionOptions, KNOCK_AT } from '../src/game/prologue/classmate';
import { AMBUSH_ROUNDS } from '../src/game/prologue/ambush';
import { canInvite, MATE_BOND, mateNow, mateOptions, mateTurn } from '../src/game/village/classmateCompanion';
import { receive } from '../src/game/player/pickup';
import { farmWorkTick, workFarm } from '../src/game/player/farming';
import { farmWork } from '../src/game/player/farmWork';
import { COOKIE, COOKIE_BATCH, RESPECT_COOKIES, feedCookie } from '../src/game/prologue/cookie';
import { sleepRunTick, sleepRunning, startSleepRun } from '../src/game/player/sleepRun';
import { isClaraFriend, isClara } from '../src/game/prologue/appearance';
import { chaseTalk, FRIEND_NAME, friendOf, goldNight, knightOf, setupPrologue } from '../src/game/prologue/ch4';
import { PERSON_BOND, RESTORE_ORDERS, filledSlots as restoreFilled, restorePersonOptions, restoreTurn } from '../src/game/prologue/restore';
import { MIND_POTION, SCHOLAR_EXPLAIN_AFTER, SCHOLAR_HOUSE, scholarObjective, scholarOf, scholarTalk, scholarTurn } from '../src/game/prologue/scholar';
import { FOREST_KING_ANCHOR, FOREST_KING_CORE, FOREST_KING_RESPAWN, ensureForestKing, forestKingOf } from '../src/game/units/forestKing';
import { H as MAP_H, abandonedWell, fieldT, inWalls, insideTownWalls, marketT as marketCells, moatShoreT, townPatrolT } from '../src/game/map/map';
import { nearestWell } from '../src/game/village/farmEconomy';
import { objectiveJournal } from '../src/game/ui/objective';
import { CROP_GOAL, CROP_GOAL_REWARD, noteHarvest } from '../src/game/prologue/cropGoal';
import { FIRST_STEPS, stepFirstSteps } from '../src/game/prologue/firstSteps';
import { saveGame, loadGame } from '../src/game/save';
import { isHome, mapPlaceLabel } from '../src/game/rules/wayfinding';
import { family } from '../src/game/units/people';
import { BREAK_DISTRESS, COPING_RELIEF, DISTRESS_QUIET, DRIFT_CEIL, DISTRESS_RISE, QUIET_RELIEF, breakdownOf, copingOf, copingReliefToday, dazedToday, distressDrift, withdrawnToday } from '../src/game/units/coping';
import { plan } from '../src/game/units/schedule';
import { FEST_JUDGE, FEST_OPEN, festivalEvents, festivalOf } from '../src/game/village/festival';
import { expeditionEvents } from '../src/game/village/expedition';
import { OUTER_ZONES } from '../src/game/village/outerZones';
import { canWorkNpc, inSeasonSeedCount } from '../src/game/village/farmEconomy';
import { growFarmOvernight } from '../src/game/rules/cropGrowth';
import { seedDropOf } from '../src/game/rules/seedDrops';
import { stepCopingRelief, stepHomeBreakdowns } from '../src/game/village/tradeEconomy';
import { CALM_AFTER_DEATH, CALM_BIG, paceOf, paced, QUIET_DAYS } from '../src/game/village/storyteller';
import { ETCH_CAP, ETCH_GAP, ETCH_HOLD, ETCH_STEP, etchCandidate, stepTraitShift } from '../src/game/units/traitShift';
import { canComfortToday, comfort } from '../src/game/village/comfort';
import { SIM_SLOTS, canBeConfidant, stepConfidantsMidnight } from '../src/game/village/confidants';
import { SEASON_DAYS, YEAR_DAYS, calOf, dayLabel, dayOf, seasonOf } from '../src/game/core/time';
import { SKY, SKY_LAND, onSky } from '../src/game/map/map';
import { climbDown, climbUp, onSkyIsland, ripeStalkNear } from '../src/game/player/skyIsland';
import { applyFarm, farmTarget, hoeCells, hoeStaminaCost, sickleCropCell } from '../src/game/rules/farming';
import { TOOL_TIERS, UPGRADE_INGOTS, collectUpgrade, nextTier, orderUpgrade, tieredName, toolTier, upgradeBlockReason } from '../src/game/rules/tools';
import { canAskTaste, canGiftToday, eatDinnerWithGifts, giveGift, tasteHintFrom, tasteOf } from '../src/game/village/gifts';
import { setCallback, takeCallbackLine } from '../src/game/village/callbacks';
import { downedActionLabel, downedTurn, dropCarriedDowned, inClinic, pickUpDowned, syncCarriedDowned, treatInClinic, waitingInClinic } from '../src/game/village/downedHelp';
import { canPointKeepsake, markSpree, pointKeepsake, quirkLine, quirkOf, quirkRecordLines, remorsefulToday, stepSecretGiving, stepUpFor } from '../src/game/village/quirks';
import quirkLinesData from '../data/dialogue/quirks.json';
import { CARE_GIVES_PER_DAY, situationOf, stepNpcCare } from '../src/game/village/npcCare';
import { activePlanLabel, plan as planOf } from '../src/game/units/schedule';
import { VISIT as VISIT_H, guardH as lodgeGuardH, lodgeH } from '../src/game/map/map';
import { mk as mkNpc } from '../src/game/units/people';
import { buyLordHouse, checkInMigrants, lordHouseForSale, stepLodging } from '../src/game/village/lodging';
import { LORD_HOUSE_PRICE } from '../src/game/rules/lodging';
import { LODGE_NIGHT } from '../src/game/rules/lodging';
import { hourOf } from '../src/game/core/time';
import { MEMORY_MINS, isThreatFoe, senseOf, sensePeopleFor, senseThreatsFor, senseTurn, threatLine } from '../src/game/units/perception';
import { fill, J } from '../src/game/core/korean';
import { isPrivateWith, knownSecretLines, layerState, playBetrayScene, revealNextLayer } from '../src/game/village/innerLayers';
import { choose, dialogKey, dialogOpen, drawDialog, frontArt, frontChoiceLabels, frontSpeakerName, frontText, lastChoiceLabels, pickLastChoice, say } from '../src/game/ui/choice';
import { storyArtUrl } from '../src/game/ui/storyArt';
import { fullBand, tickFull } from '../src/game/player/hunger';
import { playerNeeds } from '../src/game/player/needs';
import { bagView, describeItem, eatFromBag } from '../src/game/ui/bagPanel';
import { DRAWER_KINDS, drawerKinds, drawerRefuses, houseSpots, notifyPlayerRobbedMorning } from '../src/game/village/storage';
import { log, logLines, toastLines } from '../src/game/ui/log';
import { stopObserve, toggleObserve } from '../src/game/ui/observe';
import { awareOf, HEAR } from '../src/game/village/awareness';
import { disturbances } from '../src/game/village/disturbance';
import { doorHpAt, DOOR_MAX_HP, isDoorBroken, foePass } from '../src/game/map/doors';
import { hideout, parentsH, patrolT, pillarH } from '../src/game/map/map';
import { JDAY } from '../src/game/core/time';
import { clearHits, hitAt } from '../src/game/ui/hits';
import { closePanel, drawPanels, openChronicle, openCraft, openLog, openObjectives, openSocial, openStats, panel, panelOpen, setLogFilter, switchGrimTab } from '../src/game/ui/panels';
import { closeRecord, openRecord, recordOpen } from '../src/game/ui/recordPanel';
import { socialList } from '../src/game/ui/socialPanel';
import { maybeIntroVisitor, timedEvents } from '../src/game/village/events';
import { runJudgment } from '../src/game/village/judgment';
import { judge, judgeKid, warKid, WAR } from '../src/game/village/judgment';
import { ABROAD_DAYS, ABROAD_RELICS, abroadPlan, comingOfAgeTurn, decideAdultPath, heirParent, leaveMins, riverDoor } from '../src/game/village/comingOfAge';
import { makeFugitive } from '../src/game/village/visitors';
import { recentChronicleEntries, villageBriefingText } from '../src/game/village/briefing';
import { readSign } from '../src/game/village/wayfinding';
import { SIGNPOSTS } from '../src/game/rules/wayfinding';
import { ensureMysteryState, inspectPillarMenu, mysteryEvents, mysteryObjective, mysteryOptions, stepMysteryProximity } from '../src/game/village/mystery';
import { canRefute, refuteRumor, rumorTruthOptions, traceRumorStep } from '../src/game/village/rumorTruth';

seedEvents(412);
initVillage();
// 빈 풀밭 시험터: 시신·목격·결투처럼 자리만 있으면 되는 시험은 이 칸을 기준으로 놓는다.
// 북쪽 성벽 밖 넓은 풀밭을 빈 시험터 기준으로 쓴다.
const TX = 116, TY = 6;

// 1. 새벽 2~4시 강제 귀가 워프 제거 & 시간별 수면 부족 피로 검증
P.story = 'free';
// 집에서 먼 성 안 광장 (성 밖 풀밭은 밤에 길 위 조우로 싸움이 나 시간이 멈출 수 있다)
const [awakeX, awakeY] = patrolT[2];
P.x = awakeX;
P.y = awakeY;
P.stamina = 100;
G.mins = 24 * 60 + 60 + 50; // 01:50
for (let i = 0; i < 80; i++) {
  for (let f = 0; f < 60; f++) advanceClock(16);
  advanceClock(40);
}
assert.equal(P.x, awakeX, '02~04시에도 플레이어가 집으로 워프되지 않아야 함');
assert.equal(P.y, awakeY);
assert.equal(G.passOut, false);
assert.ok(P.stamina <= 88, `02:00·03:00 두 차례 피로가 누적되어야 함: ${P.stamina}`);

// 2. 잡화점 3교대 근무 검증
assert.ok(G.npcs.some((n) => n.job === '잡화점 안주인' && n.shift === 'dawn'));
assert.ok(G.npcs.some((n) => n.job === '잡화점 주인' && n.shift === 'day'));
assert.ok(G.npcs.some((n) => n.job === '잡화점 아들' && n.shift === 'night'));
const dayKeeper = G.npcs.find((n) => n.job === '잡화점 주인')!;
G.mins = 24 * 60 + 13 * 60;
dayKeeper.x = shopCounter[0];
dayKeeper.y = shopCounter[1];
dayKeeper.key = 'shop';
assert.equal(atCounter(dayKeeper), true);

// 3. 야생동물 스폰 & 사냥꾼 활(사거리 4) + 플레이어 활·전리품(meat/hide)
for (const k of ['bear', 'snake', 'moose', 'fox', 'badger', 'squirrel'] as const) {
  assert.ok(G.foes.some((f) => f.kind === k), `${k}가 스폰되어야 함`);
}
assert.ok(FIGHTERS.includes('숲 사냥꾼'));
const fh = G.npcs.find((n) => n.job === '숲 사냥꾼')!;
const pDummy = {
  ref: P, isP: true, isFoe: false, side: 'p' as const, name: P.name,
  init: 0, speed: 5, moveMax: 4, dodge: 12, armor: 0,
  status: { bleed: [], stun: 0, sleep: 0, guard: 0 }, surprised: false, door: false, dead: false, fled: false, charge: null,
};
assert.equal(attacksOf(pDummy).some((a) => a.n === '활 쏘기'), false, '활이 없으면 활 쏘기가 없어야 함');
addItem(P.inv, 'bow', 1);
assert.ok(attacksOf(pDummy).some((a) => a.n === '활 쏘기' && a.range === 4 && a.motion === 'bow'), '사냥활 보유 시 [활 쏘기] 해금');
removeItem(P.inv, 'bow', 1);

G.mins = 24 * 60 + 9 * 60;
const sx = EXIT_W[0] + 6;
const sy = EXIT_W[1];
fh.x = sx;
fh.y = sy;
fh.path = [];
const bear = makeBear(sx + 3, sy);
assert.ok(epass(bear.x, bear.y));
bear.hp = 4;
for (const o of G.npcs) if (o !== fh && FIGHTERS.includes(o.job) && Math.hypot(o.x - bear.x, o.y - bear.y) <= 15) {
  o.x = o.home.door[0];
  o.y = o.home.door[1];
  o.path = [];
}
const money0 = fh.home.money;
G.foes = [bear];
G.monthRun = false;
let killed = false;
for (let i = 0; i < 15; i++) {
  stepWorld();
  if (!G.foes.includes(bear)) { killed = true; break; }
}
assert.equal(killed, true, '숲 사냥꾼이 곰을 사냥해야 함');
assert.equal(fh.home.money - money0, 4, '곰 사냥 포상금은 균형 있게 4닢이어야 함');

const pBear = makeBear(sx + 1, sy);
G.foes.push(pBear);
killFoe(pBear, P);
assert.ok(countItem(P.inv, 'meat') >= 2 && countItem(P.inv, 'hide') >= 1, '플레이어가 곰 처치 시 고기·가죽 전리품이 인벤토리에 들어와야 함');
removeItem(P.inv, 'meat', countItem(P.inv, 'meat'));
removeItem(P.inv, 'hide', countItem(P.inv, 'hide'));

// 4. 의원 초상화 (여성 + 55세 초과여도 physician 유지)
const doc = G.npcs.find((n) => n.job === '의원')!;
assert.equal(doc.gender, 'F');
doc.age = 60;
clearPortraitCache();
const docImg = portraitOf(doc) as FakeImage | null;
// 의원 풀은 의원 그림과 학자 그림(ui/portrait.ts JOB_POOLS '의원')이고 그중 하나를 씨앗으로 고른다. 늙은이 그림이 아니면 된다
const docSrc = docImg ? decodeURIComponent(docImg.src) : '';
assert.ok(/village_physician|bbdf89ed|d3bba67f/.test(docSrc) && !docSrc.includes('옛 세대'), `55세가 넘은 의원도 의원·학자 초상화여야 함: ${docSrc}`);

// 4-1. 돌 팔뚝 초상화는 남녀 모두 강꾼 몫이다 (여자 쪽 파일 이름은 'one_forearm_and_hand_tu'에서 잘린다)
for (const gender of ['M', 'F'] as const) {
  for (let s = 1; s <= 12; s++) {
    clearPortraitCache();
    const river = portraitOf({ ...doc, id: 90000 + s, job: '강꾼', gender, age: 20, item: undefined, mat: undefined, portraitSeed: s * 131 }) as FakeImage | null;
    assert.ok(river && decodeURIComponent(river.src).includes('one_forearm_and_hand_tu'), `${gender} 강꾼은 돌 팔뚝 초상화여야 함`);
    const farmer = portraitOf({ ...doc, id: 91000 + s, job: '농부', gender, age: 20, item: undefined, mat: undefined, portraitSeed: s * 131 }) as FakeImage | null;
    assert.ok(!farmer || !decodeURIComponent(farmer.src).includes('one_forearm_and_hand_tu'), `${gender} 농부에게 돌 팔뚝 초상화가 가면 안 됨`);
  }
}
clearPortraitCache();

// 5. 전 품목 아이콘 + 잡화점 수확물 매입 -> 장터 판매 -> 주민 운반/저녁식사 + 여관/상인 초기 재고
import { atCounter } from '../src/game/village/shops';
const allIds = [
  'money', 'dagger', 'knot', 'hair', 'hoe', 'wateringCan', 'sickle', 'overnightSeed', 'bow',
  'dew', 'soap', 'rubberBand', 'bracelet', 'wand', 'doll', 'excalibur', 'skyCloak', 'skeletonKey', 'lockpick', 'torch', 'matPart',
  'bambooRod', 'fiberglassRod', 'iridiumRod', 'bait', 'trapBobber', 'oldBoot',
  ...FISH_TABLE.map((f) => f.id),
  ...CROP_IDS,
  ...CROP_IDS.map((c) => CROPS[c].seedItem),
  ...Object.keys(GOODS),
];
for (const id of allIds) assert.equal(hasItemIcon(id), true, `아이콘 누락: ${id}`);
assert.ok((innH.goods?.bread ?? 0) > 0, '여관 초기 빵 재고가 있어야 함');

const storeMoney0 = generalStore.money;
assert.ok(storeMoney0 >= 40 && lordH.money >= 0);
addItem(P.inv, WHEAT_ID, 3);
const wheatPrice = CROPS[WHEAT_ID].salePrice;
const sellRes = sellItem(P, WHEAT_ID, 3);
assert.equal(sellRes.ok, true);
assert.equal(generalStore.money, storeMoney0 - wheatPrice * 3);
assert.equal(generalStore.forSale?.[WHEAT_ID], 3);
assert.equal(sellPrice('bow'), 17);
assert.equal(ITEM_NAMES.bow, '사냥활');

for (const h of houses) h.forSale = {};
// 산 밀 두 단위로 저녁을 다 먹을 수 있게 식구가 가장 적은 집을 고른다
const buyerH = houses.filter((h) => family(h).length > 0 && h !== P.home).sort((a, b) => family(a).length - family(b).length)[0];
buyerH.pantry = {};
buyerH.goods = {};
buyerH.mealCredit = 0;
buyerH.money = 30;
const buyerNpc = family(buyerH)[0];
buyerNpc.carry = null;
assert.ok(marketOffersFor(buyerH).some((o) => o.seller === generalStore && o.cropId === WHEAT_ID));
const bought = buyFoodAtMarket(buyerH, buyerNpc, 2);
assert.ok(bought.units > 0);
assert.equal(buyerNpc.carry?.cropId, WHEAT_ID);
assert.equal(generalStore.money, storeMoney0 - wheatPrice * (3 - bought.units));
buyerH.pantry[WHEAT_ID] = bought.units;
buyerNpc.carry = null;
assert.ok(pantryMealsOf(buyerH) > 0);
eatDinnerFromPantry(buyerH);
assert.equal(buyerH.hunger, 0);

// 6. 밤 수면(Z 말풍선) 상태의 NPC는 절대 걷지 않는지 검증
G.mins = 24 * 60 + 20 * 60 + 56; // 20:56 -> 22:00까지 진행
for (let i = 0; i < 32; i++) stepWorld();
const posSnapshot = new Map(G.npcs.map((n) => [n.id, [n.x, n.y]]));
stepWorld();
for (const n of G.npcs) {
  const prev = posSnapshot.get(n.id)!;
  if (n.key === 'sleep' || iconFor(n) === 'Z') {
    assert.equal(n.path.length, 0, `${n.name}이(가) 잠든 상태(Z)인데 이동 경로가 남아 있음`);
    assert.deepEqual([n.x, n.y], prev, `${n.name}이(가) Z 말풍선 상태에서 움직임`);
  }
}

// 7. 여관 안전장치 & 성향별(생존본능·의리 낮음) 소비/갈등 검증
const cautiousH = houses.find((h) => h !== innH && h !== P.home && family(h).some((m) => m.job !== '아이'))!;
const cautiousNpc = family(cautiousH).find((m) => m.job !== '아이')!;
innH.goods = { ...innH.goods, stew: 3, bread: 3 };
cautiousH.money = 6; // 여유 부족: 겨울 보온석/비축 여유 없음
cautiousNpc.tr.자기보호 = 65;
cautiousNpc.tr.의리 = 65;
cautiousNpc.tavernSlot = undefined;
cautiousNpc.pastime = { slot: '1:eve-cautious', plan: { key: 'tavern', label: '여관 모임', zone: 'inn' } };
stepTavernVisit(cautiousNpc, 1);
assert.equal(cautiousH.money, 6, '건실한 주민은 살림 여유가 부족하면 여관에서 돈을 쓰지 않아야 함');

const recklessNpc = family(cautiousH).find((m) => m !== cautiousNpc && m.job !== '아이') ?? cautiousNpc;
const innBeforeReckless = innH.money;
cautiousH.money = 5; // 딱 stew 5닢만 있음 -> 써 버리면 빈털터리
recklessNpc.tr.자기보호 = 15;
recklessNpc.tr.의리 = 15;
recklessNpc.tavernSlot = undefined;
recklessNpc.pastime = { slot: '1:eve-reckless', plan: { key: 'tavern', label: '여관 모임', zone: 'inn' } };
stepTavernVisit(recklessNpc, 1);
assert.equal(cautiousH.money, 0, '생존본능·의리가 낮은 주민은 여유가 없어도 여관에서 돈을 탕진해야 함');
assert.equal(innH.money, innBeforeReckless + 5, '여관 금고에 매출이 들어가야 함');

// 8. 저장/불러오기 및 프롤로그 6장 전환 이상 없음 확인
saveGame();
loadGame();
startChapter6();
assert.ok(P.story === 'ch6' && bagLines(P).length >= 3);

// 8-1. 6장 첫 목표: 작물 4개 기르기 (prologue/cropGoal.ts)
{
  assert.equal(P.cropGoal, 0, '6장을 시작하면 작물 기르기 목표가 열린다');
  const goalOf = () => objectiveJournal().side.find((g) => g.id === 'cropGoal');
  assert.ok(goalOf()?.title.includes(`0/${CROP_GOAL}`), '목표 장부 서브 목표에 0/4로 보인다');
  // 집 앞 밭에서 다 자란 등잔밀 한 포기를 낫으로 거두면 거둔 수가 결과에 실린다
  const i = tile.findIndex((t, j) => t === HOME_FIELD && !cropRules.plantKind[j]);
  assert.ok(i >= 0);
  const prev = { x: P.x, y: P.y, facing: P.facing, stamina: P.stamina, hand: P.hand };
  const wasPaused = G.paused;
  G.paused = false; // 6장 첫 대화창이 열려 있으면 밭일이 멈춘다
  cropRules.plant(i, 'lampWheat', false);
  while (!cropRules.isRipe(i)) cropRules.growAt(i, true);
  P.x = i % W; P.y = Math.floor(i / W) + 1; P.facing = [0, -1]; P.stamina = 100;
  P.hand = P.inv.findIndex((s) => s.id === 'sickle');
  const r = applyFarm(P, i, 'sickle');
  assert.ok(r.status === 'done' && (r.harvested ?? 0) >= 1, '낫으로 거두면 거둔 작물 수가 나온다');
  noteHarvest(1);
  assert.equal(P.cropGoal, 1);
  assert.ok(goalOf()?.title.includes(`1/${CROP_GOAL}`), '거둔 만큼 숫자가 오른다');
  const moneyBefore = G.money;
  noteHarvest(5);
  assert.equal(P.cropGoal, CROP_GOAL, '목표 수를 넘겨 세지 않는다');
  assert.equal(goalOf(), undefined, '넷을 거두면 서브 목표가 사라진다');
  assert.equal(G.money, moneyBefore + CROP_GOAL_REWARD, '목표를 마치면 30닢을 받는다');
  noteHarvest(1);
  assert.equal(G.money, moneyBefore + CROP_GOAL_REWARD, '보상은 한 번만 받는다');
  assert.equal(P.firstSteps, 0, '작물 목표를 마치면 첫걸음 목표 사다리가 열린다');
  G.money = moneyBefore;
  cropRules.clearPlant(i);
  Object.assign(P, prev);
  P.cropGoal = 0;
  G.paused = wasPaused;
}

// 8-2. 첫걸음 목표 사다리: 작업대 → 용광로 → 구리 주괴 → 연장 벼리기 (prologue/firstSteps.ts)
{
  const prevInv = P.inv.map((s) => ({ ...s }));
  const prevMachines = G.placedMachines.slice();
  const prevTier = P.toolTier;
  const prevUpgrade = P.toolUpgrade;
  const money0 = G.money;
  const stepOf = () => objectiveJournal().side.find((g) => g.id.startsWith('firstSteps-'));
  P.firstSteps = 0;
  G.placedMachines = [];
  P.toolTier = undefined;
  P.toolUpgrade = undefined;
  assert.ok(stepOf()?.title.includes('작업대'), '도끼와 곡괭이는 처음부터 있어 첫 단계는 작업대 놓기다');
  stepFirstSteps();
  assert.equal(P.firstSteps, 0, '작업대를 놓기 전에는 넘어가지 않는다');
  G.placedMachines.push({ i: 0, kind: 'workbench' });
  stepFirstSteps();
  assert.equal(P.firstSteps, 1, '작업대를 놓으면 다음 단계로');
  assert.equal(G.money, money0 + FIRST_STEPS[0].reward, '단계 보상을 받는다');
  stepFirstSteps();
  assert.equal(G.money, money0 + FIRST_STEPS[0].reward, '같은 단계 보상은 한 번만');
  assert.ok(stepOf()?.title.includes('용광로'), '다음은 용광로 놓기');
  // 순서를 건너뛰어 미리 해 둔 단계는 한 번에 넘어간다
  P.firstSteps = 0;
  G.money = money0;
  G.placedMachines.push({ i: 1, kind: 'furnace' });
  stepFirstSteps();
  assert.equal(P.firstSteps, 2, '작업대·용광로를 이미 놓았으면 둘 다 넘어간다');
  assert.ok(stepOf()?.title.includes('0/5'), '구리 주괴 0/5');
  addItem(P.inv, 'ingotCopper', 5);
  stepFirstSteps();
  assert.equal(P.firstSteps, 3, '주괴 다섯이면 연장 벼리기 단계로');
  P.toolTier = { axe: 1 };
  stepFirstSteps();
  assert.equal(P.firstSteps, FIRST_STEPS.length, '연장을 벼리면 사다리가 끝난다');
  assert.equal(stepOf(), undefined, '다 마치면 장부에서 사라진다');
  const total = FIRST_STEPS.reduce((sum, s) => sum + s.reward, 0);
  assert.equal(G.money, money0 + total, '보상 합이 맞다');
  // 열리지 않았으면(옛 저장) 아무것도 하지 않는다
  P.firstSteps = undefined;
  stepFirstSteps();
  assert.equal(P.firstSteps, undefined);
  assert.equal(stepOf(), undefined);
  P.inv = prevInv;
  G.placedMachines = prevMachines;
  P.toolTier = prevTier;
  P.toolUpgrade = prevUpgrade;
  G.money = money0;
}

// 9. 철의 기사(한쪽 다리 결손 포함) 곰 교전·승리, 사냥꾼 비번 중 곰 추적, 철의 기사 art/portraits 기사 초상화 무작위 배정 검증
seedEvents(412);
G.dead = false;
G.paused = false;
G.npcs = [];
G.foes = [];
G.corpses = [];
G.mins = 24 * 60 + 12 * 60;
initVillage();
G.monthRun = false;
P.x = TX + 1;
P.y = TY + 1;
const ik = G.npcs.find((n) => n.job === '교사')!;
ik.name = IRON_KNIGHT;
ik.body.왼다리.hp = 0; // 프롤로그 4장~6장과 똑같이 한쪽 다리가 없는 상태에서도 맞서 이겨야 함
ik.x = sx;
ik.y = sy;
ik.path = [];
const bearForIk = makeBear(sx + 1, sy);
G.foes = [bearForIk];
for (let i = 0; i < 15; i++) {
  stepWorld();
  assert.notEqual(
    ik.key,
    'flee2',
    `철의 기사는 곰을 피해 도망치지 않고 싸워야 함 (i=${i}, bearHp=${bearForIk.hp}, head=${ik.body.머리.hp}, torso=${ik.body.몸통.hp}, arms=${ik.body.왼팔.hp}/${ik.body.오른팔.hp}, legs=${ik.body.왼다리.hp}/${ik.body.오른다리.hp})`,
  );
  if (!G.foes.includes(bearForIk)) break;
}
assert.equal(
  G.foes.includes(bearForIk),
  false,
  `철의 기사가 곰과의 싸움에서 이겨야 함 (key=${ik.key}, hp=${bearForIk.hp}, body=${ik.body.몸통.hp}, leg=${ik.body.왼다리.hp}/${ik.body.오른다리.hp}, arm=${ik.body.왼팔.hp}/${ik.body.오른팔.hp}, ikPos=${ik.x},${ik.y}, bearPos=${bearForIk.x},${bearForIk.y})`,
);

const offDutyHunter = G.npcs.find((n) => n.job === '숲 사냥꾼')!;
offDutyHunter.x = sx;
offDutyHunter.y = sy;
offDutyHunter.path = [];
const farBear = makeBear(sx + 20, sy);
G.foes = [farBear];
stepNpc(offDutyHunter, 20); // 비번 시간에도 스폰된 곰을 찾아가야 함
assert.equal(offDutyHunter.key, 'fight', '숲 사냥꾼은 스폰된 곰을 비번에도 찾아 나서야 함');

for (const job of ['대장장이', '농부', '강꾼']) {
  const civ = G.npcs.find((n) => n.job === job) ?? G.npcs.find((n) => n.job === '농부')!;
  const origJob = civ.job;
  civ.job = job;
  civ.tr.자기보호 = 15;
  civ.tr.의리 = 85;
  civ.x = sx;
  civ.y = sy;
  civ.path = [];
  const nearBear = makeBear(sx + 1, sy);
  G.foes = [nearBear];
  stepNpc(civ, 12);
  assert.notEqual(civ.key, 'fight', `${job}은 곰과 맞서 싸우지 않고 도망/대피해야 함`);
  assert.ok(civ.key === 'flee2' || civ.key === 'alarm' || civ.key === 'hide', `${job} 위험 회피 상태 확인 (key=${civ.key})`);
  civ.job = origJob;
}

const ikPortraits = new Set<string>();
for (const seed of [1, 7, 13, 29, 53, 97]) {
  clearPortraitCache();
  ik.portraitSeed = seed;
  const img = portraitOf(ik) as unknown as { src: string } | null;
  assert.ok(img && img.src && !img.src.includes('iron-knight-portrait'), '철의 기사 초상화는 전용 고정 PNG가 아니라 기사 풀에서 뽑아야 함');
  ikPortraits.add(img.src);
}
assert.ok(ikPortraits.size >= 2, `철의 기사 초상화가 art/portraits 기사 풀에서 무작위로 나와야 함 (추출=${ikPortraits.size})`);

// 10. 실물 경제 동적 시세·공급 위기·여관 직거래 납품·저장/불러오기 검증
for (const b of [...houses, generalStore, innH]) {
  if (b.goods) delete b.goods.meat;
  if (b.forSale) delete b.forSale.meat;
}
refreshVillageShortages();
assert.equal(shortageTierOf('meat'), 2, '마을에 고기가 바닥나면 극심한 품귀(2단계)여야 함');
assert.equal(sellPriceTag('meat'), '급구 ×2');
assert.equal(sellPrice('meat'), 4, '고기가 급구 상태일 때 잡화점 매입가가 2배(2->4닢)여야 함');
assert.equal(directDeliveryPrice('meat'), 7, '고기가 급구 상태일 때 여관 직납가는 7닢이어야 함');

G.crisis = { kind: 'bear', untilDay: 20, reason: '사나운 곰으로 사냥길 막힘', goods: ['meat', 'hide'] };
innH.goods = { ...innH.goods, meat: 1 };
refreshVillageShortages();
assert.ok(shortageTierOf('meat') >= 1, '곰 위기 중에는 고기 품귀 시세가 유지되어야 함');

saveGame();
G.crisis = null;
G.shortage = {};
loadGame();
assert.equal(G.crisis?.kind, 'bear', '저장/불러오기 후 공급 위기 상태가 유지되어야 함');

const innMoneyBefore = innH.money;
const playerMoneyBefore = G.money;
addItem(P.inv, 'meat', 1);
const delivRes = deliverGoodToHouse(P, innH, 'meat', 1);
assert.equal(delivRes.ok, true, '여관에 고기를 직접 납품할 수 있어야 함');
assert.equal(innH.money, innMoneyBefore - delivRes.money);
assert.equal(G.money, playerMoneyBefore + delivRes.money);
assert.equal(innH.goods?.meat, 2);

const crisisBear = makeBear(sx + 1, sy);
G.foes = [crisisBear];
killFoe(crisisBear, P);
assert.equal(G.crisis, null, '곰을 처치해 곰이 남아 있지 않으면 공급 위기가 즉시 해소되어야 함');

// 11. 트라우마 누적·여관 난동·우발 뒤틀림 연쇄 검증
const tHouse = houses.find((h) => h !== innH && h !== P.home && family(h).length >= 2)!;
const [tVictim, tKin] = family(tHouse);
tKin.trauma = 0;
npcDie(tVictim, '실험용 사고로');
assert.ok((tKin.trauma ?? 0) >= 35, '가족 사망 시 남은 식구 트라우마가 크게 쌓여야 함');
assert.equal(tKin.grief?.cause, 'death', '식구가 죽으면 그 죽음이 가장 아픈 일(grief)로 남아야 함');
assert.equal(tKin.grief?.name, tVictim.name, 'grief에 죽은 식구 이름이 남아야 함');

// 75~94 난동은 분노형(인정 < 35, 자기보호 < 40)만 확실히 일으킨다 (units/coping.ts)
tKin.tr.인정 = 20;
tKin.tr.자기보호 = 20;
tKin.trauma = 78;
crisis(tKin);
const innPatron = G.npcs.find((n) => n !== tKin && n.home !== innH && n.job !== '아이')!;
innPatron.trauma = 0;
innPatron.x = innH.floors[0][0];
innPatron.y = innH.floors[0][1];
tKin.x = innH.floors[0][0];
tKin.y = innH.floors[0][1];
tKin.tavernSlot = undefined;
tKin.pastime = { slot: '2:eve-brawl', plan: { key: 'tavern', label: '여관 모임', zone: 'inn' } };
stepTavernVisit(tKin, 2);
assert.ok((innPatron.trauma ?? 0) >= 12, '여관 난동 피해자도 트라우마가 전염되어야 함');
assert.ok((tKin.trauma ?? 0) < 78, '여관 난동으로 분노를 터뜨리면 일시적으로 트라우마가 내려가야 함');

const spiralNpc = G.npcs.find((n) => n !== tKin && n !== innPatron && n.home !== innH && n.job !== '아이')!;
spiralNpc.tr.인정 = 20; // 95 이상 분노형은 반드시 뒤틀린다 (다른 사람은 70%)
spiralNpc.tr.자기보호 = 20;
spiralNpc.trauma = 96;
crisis(spiralNpc);
spiralNpc.x = innH.floors[0][0];
spiralNpc.y = innH.floors[0][1];
spiralNpc.tavernSlot = undefined;
spiralNpc.pastime = { slot: '2:eve-spiral', plan: { key: 'tavern', label: '여관 모임', zone: 'inn' } };
G.foes = [];
stepTavernVisit(spiralNpc, 2);
assert.equal(G.npcs.includes(spiralNpc), false, '트라우마 임계 주민은 여관 난동 중 우발적으로 뒤틀려야 함');
const spiralTw = G.foes.find((f) => f.kind === 'tw' && f.origin === spiralNpc.name);
assert.ok(spiralTw && spiralTw.aggr === true, '우발 뒤틀림으로 선공 뒤틀린 자가 여관 안에 나타나야 함');

// 12. 장인 변환 충동(대장장이 엑스칼리버 · 재봉사 하늘을 나는 옷 · 형광빛 · 기한 초과 폭주 및 인간 구출) 검증
G.artisanMood = null;
G.lastMoodDay = -99;
G.craftedRelics = {};
const smith = G.npcs.find((n) => n.job === '대장장이')!;
const mood1 = startArtisanMood(smith, 5, 'matPart');
assert.equal(mood1.relicId, 'excalibur');
assert.equal(moodBlockedDoor(smithyH), smith, '충동 중 대장간 문에서 장인이 외부 진입을 막아야 함');
assert.equal(matPartPrice('금'), 600);
assert.equal(matPartPrice('화강암'), 300);
const donor = G.npcs.find((n) => n !== smith && n.mat === mood1.specialMat && n.job !== '아이' && n.job !== '학생' && intactLimbsOf(n).length === 4)!;
donor.bond = 60;
const severedLimb = takeMatPartFromNpc(donor, 0);
assert.ok(severedLimb && donor.body[severedLimb].hp === 0 && intactLimbsOf(donor).length === 3, '인연이 높은 주민에게서 무작위 팔다리 1곳을 실제로 떼어 와야 함');
addItem(P.inv, mood1.trophyId, mood1.trophyQty);
const sub1 = submitMoodMaterials(smith);
assert.equal(sub1.startedCrafting, true, '재료를 모두 건네면 crafting 단계로 넘어가야 함');
glowers.length = 0;
G.tick = 4;
stepArtisanMoodTick();
assert.ok(glowers.some((g) => g.n === smith), '제작 중 장인 위치에서 재질 형광빛이 나와야 함');
G.mins = mood1.craftUntil!;
const smithEvent = addChronicle({ kind: 'other', text: 'smith event', who: [smith.id] });
addChronicle({ kind: 'noStone', text: 'smith household arrears', houses: [B.indexOf(smith.home)] });
stepArtisanMoodTick();
assert.equal(P.excalibur, 1, '대장장이 제작 완료 시 엑스칼리버를 받아야 함');
assert.ok(G.craftedRelics.excalibur?.maker === smith.name);
assert.deepEqual(G.craftedRelics.excalibur?.history, [smithEvent.text]);
assert.ok(attacksOf(pDummy).some((a) => a.n === '엑스칼리버 일격'), '엑스칼리버 장착 시 전용 전투 스킬 해금');

const tailor = G.npcs.find((n) => n.job === '재봉사')!;
const mood2 = startArtisanMood(tailor, 20, 'knot');
assert.equal(mood2.relicId, 'skyCloak');
assert.equal(moodBlockedDoor(tailorShopH), tailor, '재봉사 충동 시 직물점 문 응대가 열려야 함');
G.mins = mood2.deadline;
G.foes = [];
stepArtisanMoodTick();
assert.equal(G.npcs.includes(tailor), false, '기한 초과 시 장인이 공방 안에서 반쯤 뒤틀려야 함');
const twistedTailor = G.foes.find((f) => f.origin === tailor.name && !!f.rescueNpc)!;
assert.ok(twistedTailor, '실패한 장인에게 인간 복귀 스냅샷(rescueNpc)이 남아야 함');
const rescued = rescueHalfTwisted(twistedTailor);
assert.ok(rescued && G.npcs.includes(rescued) && rescued.job === '재봉사', '진정 구출 시 원래 인간 NPC로 G.npcs에 복귀해야 함');

P.skyCloak = 1;
equipRelic('skyCloak');
assert.ok(attacksOf(pDummy).some((a) => a.n === '바람 도약'), '하늘을 나는 옷 장착 시 전용 전투 스킬 해금');

// 13. 중앙 여관 신축 · 옛 여관(남쪽 이층집) 분리 & 4번 비밀 은닉 · 여관 소문 수사 3분기 검증
assert.equal(innH.name, '중앙 여관', '마을 중심 신축 여관이 innH여야 함');
assert.ok(innH.floors.length >= 25, '중앙 여관은 넓은 홀 타일을 가져야 함');
// 여관 일가는 빵집 2층 살림방에 산다 (옛 남쪽 이층집은 영주 소유 빈집)
const oldInnHouse = houses.find((h) => h.name === '빵집');
assert.ok(oldInnHouse && oldInnHouse !== innH && oldInnHouse.beds.length >= 2, '여관 일가 집(빵집)은 침대 자리가 있어야 함');
{
  const c = oldInnHouse!.upper!;
  assert.ok(c && oldInnHouse!.beds.every(([x, y]) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h), '여관 일가 잠자리는 빵집 2층 살림방에 있어야 함');
}

G.secrets = [];
G.nextSecretId = 1;
G.smuggleFavor = 0;
const hideHouse = houses.find((h) => h !== innH && h !== oldInnHouse && h !== P.home && family(h).length >= 2)!;
const [hideTarget, hideKin] = family(hideHouse);
for (const mem of family(hideHouse)) {
  mem.tr.의리 = 85;
  mem.tr.연방신뢰 = 20;
}
hideHouse.goods = { ...hideHouse.goods, meat: 2 };
twistNpc(hideTarget, 'desperate');
const kinSecret = G.secrets.find((s) => s.kind === 'twistedKin' && s.status === 'hidden')!;
assert.ok(kinSecret && kinSecret.hiddenName === hideTarget.name, '의리 높고 연방신뢰 낮은 집은 뒤틀린 식구를 숨긴 비밀 사건이 열려야 함');
const hiddenTw = G.foes.find((f) => f.kind === 'tw' && f.origin === hideTarget.name)!;
assert.ok(hiddenTw && hiddenTw.hidden && !hiddenTw.aggr, '숨겨진 뒤틀린 식구는 은닉·비선공 상태여야 함');
stepSecretsNight(6);
assert.equal(kinSecret.fedMeat, 1, '밤 23:30 은닉 유지 시 고기 1덩이를 몰래 먹여야 함');

const gossipPatron = G.npcs.find((n) => n.home !== hideHouse && n.home !== innH && n.job !== '아이')!;
maybeLeakSecretAtTavern(gossipPatron, true);
assert.ok(kinSecret.clues.includes('inn'), '중앙 여관 소문 유출 시 inn 단서가 열려야 함');
const eaves = eavesdropInnRumors();
assert.ok(eaves.secret?.id === kinSecret.id, '중앙 여관에서 엿듣기로 비밀 단서를 확인할 수 있어야 함');
inspectSecretAtHouse(kinSecret);
assert.ok(kinSecret.clues.includes('witness'), '혐의 가구 추궁 시 witness 단서가 확보되어야 함');

const bondBeforeCover = hideKin.bond ?? 0;
coverSecretWithAid(kinSecret, 'meat');
assert.equal(kinSecret.status, 'covered');
assert.equal(G.smuggleFavor, 1, '은폐 조력 시 밀수·교단 특혜가 열려야 함');
assert.ok((hideKin.bond ?? 0) > bondBeforeCover, '은폐 조력 시 가족 호감이 올라야 함');

const extortHouse = houses.find((h) => h !== hideHouse && h !== innH && h !== P.home && family(h).length >= 1)!;
const thiefNpc = family(extortHouse).find((m) => m.job !== '아이')!;
extortHouse.money = 50;
const theftSec = createSecret({ kind: 'theftRing', house: extortHouse, culprit: thiefNpc })!;
const moneyBeforeExtort = G.money;
const bondBeforeExtort = thiefNpc.bond ?? 0;
extortSecret(theftSec);
assert.equal(theftSec.status, 'extorted');
assert.ok(G.money > moneyBeforeExtort && (thiefNpc.bond ?? 0) < bondBeforeExtort, '협박 갈취 시 돈을 얻고 가족 호감이 떨어져야 함');

const smuggleHouse = houses.find((h) => h !== hideHouse && h !== extortHouse && h !== innH && h !== P.home && family(h).length >= 1)!;
const smugglerNpc = family(smuggleHouse).find((m) => m.job !== '아이')!;
const smuggleSec = createSecret({ kind: 'smuggle', house: smuggleHouse, culprit: smugglerNpc })!;
const moneyBeforeReport = G.money;
reportSecretToCaptain(smuggleSec);
assert.equal(smuggleSec.status, 'reported');
assert.ok(G.money >= moneyBeforeReport + 30 && !!smugglerNpc.jailedUntil, '경비대장 고발 시 포상금을 받고 주동자가 구금되어야 함');

saveGame();
loadGame();
assert.equal(G.smuggleFavor, 1, '저장/불러오기 후 밀수 특혜가 보존되어야 함');
assert.equal(G.secrets.length, 3, '저장/불러오기 후 비밀 은닉 사건 기록이 보존되어야 함');

// 14. 메뉴 [지도] 건물 라벨 규칙(기능 건물은 그대로, 살림집은 거주자 직업 기준 '<직업>의 집') 검증
assert.equal(isHome('빵집'), false, '빵집·꽃집 등은 기능 건물로 분류되어야 함');
assert.equal(isHome('중앙 여관'), false);
assert.equal(isHome('농가'), true);
assert.equal(mapPlaceLabel('잡화점', 'door', { myHomeName: P.home.name })?.text, '잡화점');
assert.equal(mapPlaceLabel('빵집', 'door', { myHomeName: P.home.name })?.text, '빵집');
assert.equal(mapPlaceLabel('중앙 여관', 'door', { myHomeName: P.home.name })?.text, '중앙 여관');
assert.equal(mapPlaceLabel('대장간', 'door', { myHomeName: P.home.name })?.text, '대장간');
assert.equal(mapPlaceLabel('주인공 집', 'door', { myHomeName: '주인공 집' })?.text, '우리 집');
const orchardResidents = [{ job: '농부' }, { job: '농부' }, { job: '목수 겸 수레공' }, { job: '학생' }];
assert.equal(mapPlaceLabel('과수원지기 집', 'door', { myHomeName: '주인공 집', residents: orchardResidents })?.text, '농부의 집');
const innFamilyHome = houses.find((h) => h.name === '빵집')!;
assert.equal(mapPlaceLabel(innFamilyHome.name, 'door', { myHomeName: '주인공 집', residents: family(innFamilyHome) })?.text, '빵집', '가게에 사는 일가의 집은 가게 이름으로 적어야 함');
assert.equal(mapPlaceLabel('나무꾼 집', 'door', { myHomeName: '주인공 집', residents: [] }), null, '아무도 살지 않는 빈 움막은 숨겨야 함');
assert.equal(mapPlaceLabel('나무꾼 집', 'door', { myHomeName: '나무꾼 집', isHideout: true })?.text, '내 집');

// 15. 건물 벽 완전 봉합(문 이외 출입/대각선 벽 틈 통과 금지) · 중앙 여관 워프 실내 & 인테리어 검증
for (const b of B) {
  for (const [fx, fy] of b.floors) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const adj = tile[I(fx + dx, fy + dy)];
      assert.ok(
        adj === FLOOR || adj === DOOR || adj === WALL || adj === STONE || (Boolean(b.warp) && adj === STALL),
        `${b.name} (${fx},${fy}) 8이웃(${fx + dx},${fy + dy})이 벽/문 없이 열려 있음: tile=${adj}`,
      );
    }
  }
}
// 대각선 모서리 끼워걷기 차단 · 워프 출입 검증
const [innDoorX, innDoorY] = innH.door;
const innMinX = Math.min(...innH.floors.map((p) => p[0]));
const innMinY = Math.min(...innH.floors.map((p) => p[1]));
assert.equal(canStep(innMinX, innMinY, innMinX - 1, innMinY - 1, pass), false, '실내 구석에서 대각선 벽 너머 바깥으로 나가선 안 됨');
const [innExitX, innExitY] = innH.warp ? innH.warp.exit : innH.door;
assert.equal(canStep(innExitX - 1, innExitY - 1, innExitX - 1, innExitY + 1, pass), false, '출입구 옆 벽 모서리를 넘어 바깥으로 나가선 안 됨');
G.dead = false;
G.paused = false;
G.monthRun = null;
P.gone = false;
P.jailedUntil = 0;
const wallTestX = [innDoorX + 1, innDoorX - 1, innDoorX + 2].find((wx) => tile[I(wx, innDoorY)] === WALL && pass(wx, innDoorY + 1)) ?? innDoorX + 1;
P.x = wallTestX;
P.y = innDoorY + 1;
awaitWaitForMoveReset();
move(0, -1); // 문이 아닌 남쪽 벽을 향해 위로 이동 시도
assert.deepEqual([P.x, P.y], [wallTestX, innDoorY + 1], '문이 아닌 벽을 통과해 건물 안으로 들어가선 안 됨');
P.x = innDoorX;
P.y = innDoorY + 1;
awaitWaitForMoveReset();
move(0, -1); // 문 칸에 올라선다 (워프 실내는 문 칸에서 한 걸음 더 들어가면 Premade_Interior 안으로 워프)
if (innH.warp) {
  assert.deepEqual([P.x, P.y], [innDoorX, innDoorY], '워프 건물 문 칸에는 그대로 올라서서 문 그림과 겹쳐 서야 함');
  awaitWaitForMoveReset();
  move(0, -1);
  assert.deepEqual([P.x, P.y], [innExitX, innExitY], '문 칸에서 안쪽으로 한 걸음 더 가면 실내 출구 칸(문)에 서야 함');
  assert.equal(canStep(innExitX, innExitY, innExitX, innExitY - 1, pass), true, '워프 출구에서 실내 바닥으로 이어져야 함');
  awaitWaitForMoveReset();
  move(0, 1); // 워프 출구로 나오기
  assert.deepEqual([P.x, P.y], [innDoorX, innDoorY], '실내 출구 칸에서 바깥으로 가면 바깥 문 칸에 서야 함');
  awaitWaitForMoveReset();
  move(0, 1);
  assert.deepEqual([P.x, P.y], [innDoorX, innDoorY + 1], '바깥 문 칸에서 한 걸음 더 나가면 문 앞 길에 서야 함');
  assert.ok(innH.floors.length >= 25, `중앙 여관 워프 실내 바닥 타일이 충분해야 함: ${innH.floors.length}`);
  let warpProps = 0;
  for (let wy = innH.warp.y; wy < innH.warp.y + innH.warp.h; wy++) {
    for (let wx = innH.warp.x; wx < innH.warp.x + innH.warp.w; wx++) {
      if (tile[I(wx, wy)] === STALL) warpProps++;
    }
  }
  // 소품은 받침 칸만 막으므로(그 위 칸은 지나간다) 막힌 소품 칸 수로 센다
  assert.ok(warpProps >= 12, `중앙 여관 워프 실내 소품(Premade_Interior)이 풍성해야 함: ${warpProps}`);
} else {
  assert.deepEqual([P.x, P.y], [innDoorX, innDoorY], '문을 통해서만 건물 출입이 가능해야 함');
  assert.equal(canStep(innDoorX, innDoorY, innDoorX, innDoorY - 1, pass), true, '문을 지나 실내 바닥으로 들어설 수 있어야 함');
  assert.ok(innH.floors.length >= 200, `확장된 중앙 여관 바닥 타일이 충분해야 함: ${innH.floors.length}`);
  assert.ok(innH.floors.filter(([x, y]) => furn[I(x, y)] > 0).length >= 30, '중앙 여관 내부 가구가 풍성히 배치되어야 함');
  assert.ok(B.find((b) => b.name === '직물점')!.floors.some(([x, y]) => furn[I(x, y)] === F_LOOM), '직물점 안에 베틀 가구가 있어야 함');
  assert.ok(B.find((b) => b.name === '대장간')!.floors.some(([x, y]) => furn[I(x, y)] === F_FORGE), '대장간 안에 용광로 가구가 있어야 함');
  assert.ok(B.find((b) => b.name === '의원')!.floors.some(([x, y]) => furn[I(x, y)] === F_ALCHEMY), '의원 안에 약초 조제대 가구가 있어야 함');
  assert.ok(houses.some((h) => h.floors.some(([x, y]) => furn[I(x, y)] === F_KITCHEN_STOVE)), '일반 살림집 안에 부뚜막 화덕이 있어야 함');
}

// 16. 트라우마 버티는 법: 분노형만 늘 난동 · 다른 사람은 낮은 확률 · 틀어박힘 · 집에서 무너짐 · 위로하기
G.foes = [];
const adultsForCoping = G.npcs.filter((n) => n.home !== innH && !['아이', '현자', '학생'].includes(n.job) && !n.outsider && !n.home.visitor);
const calmNpc = adultsForCoping[0];
Object.assign(calmNpc.tr, { 인정: 60, 자기보호: 60, 야망: 30, 사교성: 50, 의리: 70 });
assert.equal(copingOf(calmNpc), '털어놓음', '두드러진 성향이 없으면 털어놓아 버텨야 함');
calmNpc.trauma = 80;
crisis(calmNpc);
let calmTantrums = 0;
for (let dd = 0; dd < 400; dd++) if (breakdownOf(calmNpc, dd) === 'tantrum') calmTantrums++;
assert.ok(calmTantrums > 0 && calmTantrums < 80, `분노형이 아니면 75~94 난동은 낮은 확률(약 10%)이어야 함: ${calmTantrums}/400`);
assert.equal(breakdownOf(calmNpc, 7), breakdownOf(calmNpc, 7), '같은 날 같은 사람은 늘 같은 결과여야 함');
const quietDay = [...Array(400).keys()].find((dd) => breakdownOf(calmNpc, dd) === 'none')!;
calmNpc.x = innH.floors[1][0];
calmNpc.y = innH.floors[1][1];
calmNpc.tavernSlot = undefined;
calmNpc.pastime = { slot: `${quietDay}:eve-calm`, plan: { key: 'tavern', label: '여관 모임', zone: 'inn' } };
stepTavernVisit(calmNpc, quietDay);
assert.ok(G.npcs.includes(calmNpc) && (calmNpc.trauma ?? 0) >= 70, '무너지지 않는 날엔 여관에서 평소대로 지내야 함');

const angryNpc = adultsForCoping[1];
Object.assign(angryNpc.tr, { 인정: 20, 자기보호: 20 });
angryNpc.trauma = 80;
crisis(angryNpc);
assert.equal(copingOf(angryNpc), '분노');
assert.ok([...Array(50).keys()].every((dd) => breakdownOf(angryNpc, dd) === 'tantrum'), '분노형은 75~84에서 늘 난동이어야 함');

const shutIn = adultsForCoping.find((n) => n.job === '농부' && n !== calmNpc && n !== angryNpc)!;
Object.assign(shutIn.tr, { 인정: 50, 자기보호: 70, 야망: 30, 사교성: 20, 의리: 50 });
shutIn.trauma = 80;
crisis(shutIn);
assert.equal(copingOf(shutIn), '틀어박힘');
assert.equal(plan(shutIn, 10).key, 'withdraw', '틀어박힘형은 트라우마 75 이상이면 낮에도 집에 틀어박혀야 함');
assert.equal(canWorkNpc(shutIn), false, '틀어박힌 날은 일을 안 나가야 함 (품삯 0)');
assert.equal(iconFor({ ...shutIn, key: 'withdraw', path: [] }), 'DOTS', '틀어박힘 key에 머리 위 아이콘이 있어야 함');

// 위로하기: 맞는 방법이면 크게, 틀어박힌 사람에게 억지로 말을 걸면 오히려 나빠진다
calmNpc.trauma = 60;
calmNpc.comfortDay = undefined;
assert.equal(canComfortToday(calmNpc), true);
const listened = comfort(calmNpc, 'listen');
assert.ok(listened.matched && calmNpc.trauma === 48, `털어놓는 사람은 들어 주면 크게 풀려야 함: ${calmNpc.trauma}`);
assert.equal(canComfortToday(calmNpc), false, '위로는 한 사람에게 하루 한 번');
assert.equal(calmNpc.life?.rels?.[-1]?.helped, true, '무너지기 직전(50)에서 내려오면 고마움이 기억에 남아야 함');
shutIn.trauma = 60;
shutIn.comfortDay = undefined;
const pushed = comfort(shutIn, 'listen');
assert.ok(pushed.worse && shutIn.trauma === 62, '틀어박힌 사람에게 억지로 말을 걸면 더 괴로워해야 함');
shutIn.comfortDay = undefined;
addItem(P.inv, 'bread', 1);
const breadBefore = shutIn.home.goods?.bread ?? 0;
const leftFood = comfort(shutIn, 'food');
assert.ok(leftFood.matched && shutIn.trauma === 50, '틀어박힌 사람은 먹을 것을 두고 가면 풀려야 함');
assert.equal(shutIn.home.goods?.bread, breadBefore + 1, '두고 간 빵은 실제로 그 집 곳간에 들어가야 함');

// 버티는 법대로 지낸 날은 조금 삭는다 (안 하면 그대로)
shutIn.key = 'withdraw';
assert.equal(copingReliefToday(shutIn, dayOf()), COPING_RELIEF, '틀어박혀 지낸 날은 트라우마가 조금 삭아야 함');
const workaholic = adultsForCoping.find((n) => n !== calmNpc && n !== angryNpc && n !== shutIn)!;
Object.assign(workaholic.tr, { 인정: 50, 자기보호: 50, 야망: 80 });
workaholic.trauma = 60;
assert.equal(copingOf(workaholic), '일에 몰두');
workaholic.otDay = dayOf() - 1;
assert.equal(copingReliefToday(workaholic, dayOf()), 0, '일에 파묻히지 않은 날은 삭지 않아야 함');
workaholic.otDay = dayOf();
assert.equal(copingReliefToday(workaholic, dayOf()), COPING_RELIEF, '쉬는 시간에도 일한 날은 삭아야 함');

// 여관에 안 간 날, 트라우마 95 이상이면 누구든 집에서 무너진다
shutIn.trauma = 97;
crisis(shutIn);
shutIn.x = shutIn.home.floors[0][0];
shutIn.y = shutIn.home.floors[0][1];
shutIn.tavernSlot = undefined;
const homeDay = dayOf();
const homeFate = breakdownOf(shutIn, homeDay);
assert.notEqual(homeFate, 'none', '95 이상은 누구나 무너질 수 있어야 함');
stepHomeBreakdowns(homeDay);
if (homeFate === 'twist') {
  assert.equal(G.npcs.includes(shutIn), false, '집에서 뒤틀리면 마을 사람 명단에서 빠져야 함');
  assert.ok(G.foes.some((f) => f.origin === shutIn.name), '집 안에 뒤틀린 자가 나타나야 함');
} else {
  assert.ok((shutIn.trauma ?? 0) < 97, '집에서 난동을 부리면 트라우마가 잠깐 내려가야 함');
}
G.foes = [];

// 17. 깊이 아는 이웃: 인연 25를 넘으면 바로, 14일 뒤엔 점수 순으로 8자리를 채우고, 사라지면 자리를 비운다
P.story = 'free';
P.gone = false;
G.confidants = [];
G.confidantStart = -1;
for (const n of G.npcs) n.bond = 0;
const classmateC = G.npcs.find((n) => n.job === '학생' && canBeConfidant(n))!;
const neighborC = G.npcs.find((n) => n.job !== '학생' && canBeConfidant(n) && n.home !== P.home)!;
classmateC.bond = 30;
neighborC.bond = 30;
const cDay = dayOf();
stepConfidantsMidnight(cDay);
assert.deepEqual([...G.confidants].sort(), [classmateC.id, neighborC.id].sort(), '14일 전에는 인연 25를 넘은 사람만 바로 들어와야 함');
npcDie(neighborC, '실험용 사고로');
stepConfidantsMidnight(cDay + 1);
assert.equal(G.confidants.includes(neighborC.id), false, '죽은 사람은 자정에 자리를 비워야 함');
stepConfidantsMidnight(cDay + 14);
assert.equal(G.confidants.length, SIM_SLOTS, '14일이 지나면 남은 자리를 점수 순으로 채워야 함');
assert.ok(G.confidants.every((id) => G.npcs.some((n) => n.id === id && canBeConfidant(n))), '명단에는 마을에 있는 사람만 있어야 함');
const savedConfidants = [...G.confidants];
saveGame();
loadGame();
assert.deepEqual(G.confidants, savedConfidants, '저장했다 불러와도 명단이 같아야 함');

// 18. 선물과 취향: 취향은 늘 같은 답, 선물값은 취향·형편·횟수로 갈리고, 준 먹을 것이 저녁상에 오르면 다음 날 그 일을 꺼낸다
assert.equal(fill('{who:이/가} 좋아해', { who: '엘라' }), '엘라가 좋아해', '받침 없는 이름엔 가');
assert.equal(fill('{who:이/가} 좋아해', { who: '알릭' }), '알릭이 좋아해', '받침 있는 이름엔 이');
P.giftLog = {};
P.knownTastes = {};
const giftHouseOk = (n: (typeof G.npcs)[number]) => !!n.home && n.home !== P.home && !n.home.visitor && family(n.home).length >= 2;
const gA = G.npcs.find(giftHouseOk)!;
const gB = G.npcs.find((n) => giftHouseOk(n) && n.home !== gA.home)!;
const tA = tasteOf(gA);
assert.deepEqual(tasteOf(gA), tA, '취향은 몇 번을 계산해도 같아야 함');
assert.ok(!tA.liked.includes(tA.loved) && !tA.liked.includes(tA.disliked) && tA.loved !== tA.disliked, '좋아함·싫어함이 겹치면 안 됨');
for (const n of [gA, gB]) {
  n.bond = 0;
  n.body.trans = {};
  n.home.hunger = 0;
}
addItem(P.inv, tA.loved);
const lovedLine = giveGift(gA, tA.loved);
assert.ok(lovedLine && !lovedLine.includes('{'), '선물 반응 대사가 빈칸 없이 나와야 함');
assert.equal(gA.bond, 6, '아주 좋아하는 것은 인연 +6');
assert.equal(P.knownTastes[gA.id]?.loved, tA.loved, '반응을 보고 취향을 알게 돼야 함');
assert.equal(canGiftToday(gA), false, '같은 사람에게는 하루 한 번만');
addItem(P.inv, tA.loved);
assert.equal(giveGift(gA, tA.loved), null, '오늘 이미 받은 사람은 더 받지 않음');
const tB = tasteOf(gB);
addItem(P.inv, tB.disliked);
giveGift(gB, tB.disliked);
assert.equal(gB.bond, -3, '싫어하는 것은 인연 -3');
P.giftLog[gA.id] = [dayOf() - 2, dayOf() - 1];
gA.bond = 0;
giveGift(gA, tA.loved);
assert.equal(gA.bond, 1, '이번 주 세 번째 선물은 0.2배로 줄어야 함');
// 굶는 집에 먹을 것: 형편 몫 +8, 끼니가 풀린다
P.giftLog = {};
gB.bond = 0;
gB.home.hunger = 2;
addItem(P.inv, 'bread');
giveGift(gB, 'bread');
assert.equal(gB.home.hunger, 1, '굶는 집에 먹을 것을 주면 굶주림이 하나 풀려야 함');
assert.ok(gB.bond >= 5, '굶는 집에 먹을 것은 취향보다 크게 먹혀야 함');
// 저녁상: 준 빵만 있는 집이 그 빵으로 저녁을 먹는다
const dinnerH = gA.home;
P.giftLog = {};
dinnerH.pantry = {};
dinnerH.goods = {};
dinnerH.mealCredit = 0;
dinnerH.fromPlayer = {};
addItem(P.inv, 'bread');
giveGift(gA, 'bread');
assert.equal(dinnerH.fromPlayer.bread, 1, '먹을 선물은 그 집 선물 몫으로 기록돼야 함');
for (const m of family(dinnerH)) {
  m.trauma = 30;
  delete m.callback;
}
eatDinnerWithGifts(dinnerH);
assert.equal(dinnerH.fromPlayer.bread, undefined, '먹힌 선물 몫은 지워져야 함');
assert.ok(family(dinnerH).every((m) => (m.trauma ?? 0) <= 27), '준 것으로 저녁을 먹으면 식구 트라우마가 줄어야 함');
const memoNpc = family(dinnerH).find((m) => m.callback)!;
assert.equal(memoNpc?.callback?.kind, 'dinner', '대표 한 사람이 그 저녁을 기억해야 함');
assert.equal(takeCallbackLine(memoNpc), null, '기억은 그날 바로 꺼내지 않음');
memoNpc.callback!.after = dayOf();
const memoLine = takeCallbackLine(memoNpc);
assert.ok(memoLine && !memoLine.includes('{') && !memoNpc.callback, '다음 날 기억을 한 번 꺼내고 지워야 함');
// 식구에게 입맛 묻기
P.knownTastes = {};
gA.bond = 20;
assert.ok(canAskTaste(gA), '인연 10 이상이면 식구 입맛을 물을 수 있음');
const hint = tasteHintFrom(gA);
assert.ok(hint && !hint.includes('{'), '식구 입맛 귀띔 대사');
assert.ok(family(gA.home).some((m) => m !== gA && P.knownTastes![m.id]?.loved), '귀띔으로 다른 식구의 아주 좋아하는 것을 알게 돼야 함');
// 저장: 선물 몫이 남는다
P.giftLog = {};
addItem(P.inv, 'bread');
giveGift(gB, 'bread');
const giftHomeId = gB.id;
const giftShare = gB.home.fromPlayer?.bread;
assert.ok((giftShare ?? 0) >= 1, '선물 몫이 쌓여야 함');
saveGame();
loadGame();
assert.equal(G.npcs.find((n) => n.id === giftHomeId)!.home.fromPlayer?.bread, giftShare, '저장했다 불러와도 선물 몫이 남아야 함');

// 19. 속사정 세 겹: 깊이 아는 이웃만, 인연 25·45·70 + 둘만 있을 때, 하루 한 겹. 3겹 뒤 지켜 주기·발설
/** 대화창을 끝까지 넘긴다. pick이 있으면 선택지에서 그 번호를 고른다 */
const drainDialog = (pick?: string) => {
  for (let i = 0; i < 400 && dialogOpen(); i++) {
    if (pick) dialogKey(pick);
    dialogKey('Escape');
  }
  assert.equal(dialogOpen(), false, '대화창이 닫혀야 함');
};

// 18-1. 계절 축제: 412년 겨울 10일(39일째) 겨울 잔치. 영주가 심사대를 지키고, 1등이면 상금 30닢
{
  const fd = 39;
  assert.equal(festivalOf(fd)?.season, '겨울', '겨울 10일은 겨울 축제 날이어야 함');
  assert.equal(festivalOf(fd - 1), null, '축제 날이 아닌 날에는 축제가 없어야 함');
  G.festival = null;
  G.mins = fd * 1440 + FEST_OPEN;
  festivalEvents(fd, FEST_OPEN);
  assert.ok(G.festival?.d === fd && G.festival.entries.length > 0, '축제가 열리면 마을 사람이 물건을 내야 함');
  const lordNpc = G.npcs.find((n) => n.job === '영주')!;
  assert.equal(plan(lordNpc, 12).key, 'festJudge', '축제 시간에 영주는 심사대를 지켜야 함');
  G.festival!.entries.push({ name: P.name, item: 'stew', score: 9999, player: true });
  const money0 = G.money;
  G.mins = fd * 1440 + FEST_JUDGE;
  festivalEvents(fd, FEST_JUDGE);
  assert.ok(G.festival!.judged, '15시에 심사해야 함');
  assert.equal(G.money - money0, 30, '1등 상금은 30닢');
  drainDialog();
  G.paused = false;
  G.festival = null;
}

// 18-1b. 성 안 포장도로: 광장(축제 자리)은 포장도로이고, 성 밖 흙길은 포장도로가 아니다
{
  const { festivalSpot, pavedAt } = await import('../src/game/map/map');
  const { ROAD } = await import('../src/game/map/tiles');
  assert.ok(pavedAt(...festivalSpot), '광장 한가운데는 성 안 포장도로여야 함');
  let paved = 0, dirt = 0;
  for (let i = 0; i < tile.length; i++) if (pavedAt(i % W, Math.floor(i / W))) paved++; else if (tile[i] === ROAD) dirt++;
  assert.ok(dirt > 200, `성 밖 흙길까지 포장도로로 잡혔다 (흙길 ${dirt}칸)`);
  assert.ok(paved > 500, `성 안 포장도로 칸이 너무 적다: ${paved}`);
}

// 18-2. 바깥 원정: 헌터·경비병이 07:00에 모여 나가고, 17:00에 돌아와 장인이 기다리던 지대 재료를 건넨다
{
  const ed = 60;
  G.expedition = null;
  G.lastExpeditionDay = 0;
  G.mins = ed * 1440 + 7 * 60;
  expeditionEvents(ed, 7 * 60);
  const ex = G.expedition!;
  assert.ok(ex && ex.members.length >= 2, '원정대는 두 사람 이상이어야 함');
  const member = G.npcs.find((n) => n.id === ex.members[0])!;
  G.mins = ed * 1440 + 10 * 60;
  assert.equal(plan(member, 10).key, 'expField', '원정 날 낮에는 바깥 지대에 나가 있어야 함');
  G.artisanMood = null;
  G.lastMoodDay = -99;
  const smithNow = G.npcs.find((n) => n.job === '대장장이')!;
  const moodEx = startArtisanMood(smithNow, ed, 'knot');
  moodEx.rareId = OUTER_ZONES.find((z) => z.zone === ex.zone)!.mat;
  G.mins = ed * 1440 + 17 * 60;
  expeditionEvents(ed, 17 * 60);
  assert.ok(ex.done, '17시에 원정을 정산해야 함');
  assert.ok(moodEx.trophyDone, '원정대가 장인이 기다리던 지대 재료를 건네야 함');
  G.artisanMood = null;
  G.expedition = null;
}
const layerOk = (n: (typeof G.npcs)[number]) => canBeConfidant(n) && !!n.life && !!n.home && n.home !== P.home;
const [lA, lB, lC] = G.npcs.filter(layerOk);
G.confidants = [lA.id, lB.id, lC.id];
G.mins = Math.floor(G.mins / 1440) * 1440 + 22 * 60; // 밤 22시: 밖에서도 둘만 있을 수 있는 때
const awayKeys = new Map<number, string | null>();
const goPrivate = (n: (typeof G.npcs)[number]) => {
  P.x = n.x;
  P.y = n.y;
  for (const m of G.npcs) if (m !== n && Math.max(Math.abs(m.x - P.x), Math.abs(m.y - P.y)) <= 5) {
    if (!awayKeys.has(m.id)) awayKeys.set(m.id, m.key);
    m.key = 'sleep';
  }
};
for (const n of [lA, lB, lC]) {
  delete n.life!.rels?.[-1];
  n.bond = 30;
}
goPrivate(lA);
assert.deepEqual(layerState(lA), { next: 1, ok: true }, '인연 25를 넘고 둘만 있으면 1겹을 들을 수 있음');
revealNextLayer(lA);
drainDialog();
const relA = lA.life!.rels![-1];
assert.equal(relA.layer, 1, '1겹을 털어놓아야 함');
assert.equal(layerState(lA).ok, false, '하루에 한 겹만');
relA.layerDay = -1;
assert.equal(layerState(lA).next, 0, '인연 45 전에는 2겹이 열리지 않음');
lA.bond = 50;
revealNextLayer(lA);
drainDialog();
assert.equal(relA.layer, 2, '인연 45를 넘으면 2겹');
relA.layerDay = -1;
lA.bond = 75;
revealNextLayer(lA);
drainDialog('1');
assert.equal(relA.layer, 3, '인연 70을 넘으면 3겹 비밀');
assert.ok(relA.secretId, '털어놓은 비밀 id가 남아야 함');
assert.equal(relA.secretChoice, 'keep', '선택지 1번은 지켜 주기');
const secretLines = knownSecretLines(lA);
assert.equal(secretLines.length, 3, '인물 기록에 세 겹이 보여야 함');
assert.ok(secretLines.every((l) => !l.includes('{')), '인물 기록 줄에 빈칸이 남으면 안 됨');
// 깨어 있는 사람이 곁에 있으면 털어놓지 않는다
goPrivate(lB);
const bystander = G.npcs.find((m) => m !== lB && awayKeys.has(m.id)) ?? G.npcs.find((m) => m !== lB)!;
const bystanderAt = [bystander.x, bystander.y, bystander.key] as const;
bystander.x = P.x;
bystander.y = P.y;
bystander.key = 'work';
assert.equal(isPrivateWith(lB), false, '곁에 깨어 있는 사람이 있으면 둘만이 아님');
assert.match(layerState(lB).reason ?? '', /둘만/, '왜 못 듣는지 버튼에 보여야 함');
[bystander.x, bystander.y, bystander.key] = bystanderAt;
// 발설: 인연 -40, 소문, 다음에 마주치면 차가운 장면 한 번, 그 뒤로 속사정이 닫힘
goPrivate(lB);
const relB = (lB.life!.rels ??= {})[-1] = { targetId: -1, name: P.name, score: 75, memories: [], layer: 2 };
lB.bond = 75;
revealNextLayer(lB);
drainDialog('3');
assert.equal(relB.secretChoice, 'betray', '선택지 3번은 발설');
assert.equal(lB.bond, 75 + 3 - 40, '발설하면 인연 -40');
assert.equal(playBetrayScene(lB), true, '발설 뒤 처음 마주치면 장면이 나옴');
drainDialog();
assert.equal(playBetrayScene(lB), false, '그 장면은 한 번만');
assert.equal(layerState(lB).next, 0, '발설한 뒤로는 속사정이 닫힘');
// 뒤틀린 식구를 숨긴 사람은 그 일을 털어놓고, 퍼뜨리면 여관 소문 단서가 된다
goPrivate(lC);
const fakeKin = { id: 9999, kind: 'twistedKin' as const, houseIdx: B.indexOf(lC.home), culpritId: lC.id, culpritName: lC.name, hiddenName: '숨은이', day: dayOf(), clues: [] as ('inn' | 'witness')[], status: 'hidden' as const, fedMeat: 0, starveNights: 0 };
G.secrets.push(fakeKin);
(lC.life!.rels ??= {})[-1] = { targetId: -1, name: P.name, score: 75, memories: [], layer: 2 };
lC.bond = 75;
revealNextLayer(lC);
drainDialog('3');
assert.equal(lC.life!.rels![-1].secretWho, '숨은이', '숨긴 식구 이름이 비밀에 들어가야 함');
assert.ok(fakeKin.clues.includes('inn'), '숨긴 식구 비밀을 퍼뜨리면 여관 소문 단서가 됨');
G.secrets.splice(G.secrets.indexOf(fakeKin), 1);
for (const [id, key] of awayKeys) {
  const m = G.npcs.find((x) => x.id === id);
  if (m) m.key = key;
}
// 저장: 털어놓은 겹과 고른 것이 남는다
const lAId = lA.id;
saveGame();
loadGame();
const relAfter = G.npcs.find((n) => n.id === lAId)!.life!.rels![-1];
assert.equal(relAfter.layer, 3, '저장했다 불러와도 털어놓은 겹이 남아야 함');
assert.equal(relAfter.secretChoice, 'keep', '저장했다 불러와도 고른 것이 남아야 함');

// 20. NPC가 먼저 챙긴다: 지나가면 하루 한 번 먼저 말을 걸고, 지친 주인공에게 제 집 먹을 것을 쥐여 주고, 며칠 전 일을 먼저 꺼낸다
P.story = 'free';
P.gone = false;
P.home.hunger = 0;
G.weather = '맑음';
G.mins = dayOf() * 1440 + 13 * 60;
for (const [, p] of Object.entries(P.body)) if (p && typeof p === 'object' && 'hp' in p) (p as { hp: number; max: number }).hp = (p as { max: number }).max;
const careD = dayOf();
const careOk = (n: (typeof G.npcs)[number]) => !!n.home && n.home !== P.home && !n.outsider && !n.fugitive && !planOf(n, hourOf()).duty && n.key !== 'sleep';
const [cA, cB] = G.npcs.filter(careOk);
for (const n of G.npcs) n.remarkDay = careD; // 다른 사람은 오늘 이미 말을 건 것으로
const careReady = (n: (typeof G.npcs)[number], bond: number) => {
  n.remarkDay = undefined;
  n.met = true;
  n.bond = bond;
  n.key = 'idle';
  delete n.callback;
  delete n.speech;
  P.x = n.x;
  P.y = n.y;
  G.lastRemarkMins = -9999;
};
careReady(cA, 35);
P.stamina = Math.floor(P.maxStamina * 0.1);
cA.home.goods = { ...(cA.home.goods ?? {}), bread: 2 };
delete cA.home.goods.stew;
G.careDay = -1;
const careBreadBefore = P.inv.find((s) => s.id === 'bread')?.n ?? 0;
stepNpcCare();
assert.ok(cA.speech && !cA.speech.text.includes('{'), '지친 주인공에게 말풍선으로 먼저 말을 걸어야 함');
assert.equal(P.inv.find((s) => s.id === 'bread')?.n, careBreadBefore + 1, '제 집 빵을 쥐여 줘야 함');
assert.equal(cA.home.goods.bread, 1, '그 집 재고에서 빠져야 함');
assert.equal(cA.remarkDay, careD, '하루 한 번');
const spokenAt = cA.speech!.text;
G.lastRemarkMins = -9999;
stepNpcCare();
assert.equal(cA.speech?.text, spokenAt, '같은 날 두 번 말을 걸지 않음');
// 마을 전체 하루 한도를 넘으면 쥐여 주지 않고 상황 한마디만
careReady(cB, 35);
cB.home.goods = { bread: 3 };
G.careDay = careD;
G.careGives = CARE_GIVES_PER_DAY;
stepNpcCare();
assert.equal(cB.home.goods.bread, 3, '하루 한도를 넘으면 쥐여 주지 않음');
assert.ok(cB.speech, '대신 지친 모습에 한마디');
// 가방이 가득 차 있으면 내밀기만 하고, 그 집 먹을 것은 줄지 않는다 (음식이 사라지지 않는다)
{
  const savedInv = P.inv.map((s) => ({ ...s }));
  P.inv = [{ id: 'hoe', n: 1 }, { id: 'wateringCan', n: 1 }, { id: 'sickle', n: 1 }, { id: 'seed', n: 4 }];
  for (const id of Object.keys(ITEM_NAMES).filter((id) => !['hoe', 'wateringCan', 'sickle', 'seed', 'bread', 'stew'].includes(id)).slice(0, BAG_SLOTS + HOTBAR_SLOTS - 4)) addItem(P.inv, id, 1); // 가방 20칸 + 아이템 줄 빈 칸 4개까지 채운다
  careReady(cB, 35);
  cB.home.goods = { bread: 3 };
  G.careGives = 0;
  stepNpcCare();
  assert.equal(cB.home.goods.bread, 3, '가방이 차서 못 받으면 그 집 빵이 줄지 않아야 함');
  assert.equal(countItem(P.inv, 'bread'), 0);
  assert.ok(cB.speech, '가방이 차도 내미는 말은 해야 함');
  P.inv = savedInv;
}
// 말을 건 바로 뒤에는 다른 사람이 줄줄이 말을 걸지 않는다
careReady(cA, 35);
G.lastRemarkMins = G.mins;
stepNpcCare();
assert.equal(cA.speech, undefined, '방금 누가 말을 걸었으면 잠깐 쉰다');
// 며칠 전 도움받은 일을 먼저 꺼낸다
P.stamina = P.maxStamina;
careReady(cA, 15);
setCallback(cA, 'coldHelp');
assert.ok(cA.callback!.after >= careD + 2, '도움 기억은 2~5일 뒤에 꺼냄');
cA.callback!.after = careD;
stepNpcCare();
assert.ok(cA.speech && !cA.speech.text.includes('{') && !cA.callback, '때가 된 기억을 먼저 꺼내고 지워야 함');
// 상황 고르기
G.mins = careD * 1440 + 6 * 60;
assert.equal(situationOf(cA), 'morning', '이른 아침엔 아침 인사');
P.stamina = Math.floor(P.maxStamina * 0.25);
assert.equal(situationOf(cA), 'tired', '기력이 바닥이면 걱정이 먼저');
P.stamina = P.maxStamina;
// 선물하면 며칠 뒤 꺼낼 기억이 남는다
P.giftLog = {};
delete cB.callback;
cB.home.hunger = 0;
addItem(P.inv, tasteOf(cB).loved);
giveGift(cB, tasteOf(cB).loved);
assert.equal(cB.callback?.kind, 'gift', '선물은 며칠 뒤 꺼낼 기억이 됨');

// 21. 작은 결점과 반전: 겉과 속이 다른 결이 실제 행동과 묶인다
const qD = dayOf();
const setTr = (n: (typeof G.npcs)[number], t: Partial<Record<'연방신뢰' | '인정' | '자기보호' | '야망' | '의리' | '사교성', number>>) => {
  n.tr = { 연방신뢰: 50, 인정: 50, 자기보호: 50, 야망: 50, 의리: 50, 사교성: 50, ...t };
  n.trauma = 0;
};
const qPool = G.npcs.filter((n) => !!n.home && n.home !== P.home && !n.home.visitor && !n.outsider && n.job !== '아이' && family(n.home).length >= 2);
const [qGruff, qStrict, qSpend, qCoward] = qPool.filter((n, i, a) => a.findIndex((m) => m.home === n.home) === i);
// 퉁명한데 아낀다: 선물엔 퉁명, 며칠 뒤 간직한 걸 흘리고, 짚으면 얼버무린다
setTr(qGruff, { 사교성: 20, 의리: 80 });
assert.equal(quirkOf(qGruff), 'gruffCaring', '사교성 낮고 의리 높으면 퉁명한데 아낀다');
P.giftLog = {};
qGruff.home.hunger = 0;
delete qGruff.keepsake;
const keepItem = ['cloth', 'tool', 'wool', 'hide'].find((id) => id !== tasteOf(qGruff).disliked)!;
addItem(P.inv, keepItem);
const gruffLine = giveGift(qGruff, keepItem);
const gruffSurface = (quirkLinesData as { gruffCaring: { surface: string[] } }).gruffCaring.surface;
{
  // 대사 틀의 {item} 같은 빈칸은 채워져 나오므로, 빈칸 자리는 아무 글자나 맞는 것으로 본다
  const fromTemplate = (t: string) => new RegExp('^' + t.split(/\{\w+\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+') + '$');
  assert.ok(gruffSurface.some((t) => fromTemplate(t).test(gruffLine!)), '선물엔 퉁명한 말만 한다');
  assert.equal(qGruff.keepsake?.item, keepItem, '받은 물건을 간직한다');
  assert.equal(quirkLine(qGruff), null, '받은 날엔 티를 내지 않는다');
  qGruff.keepsake!.day = qD - 2;
  const keepLine = quirkLine(qGruff);
  assert.ok(keepLine && !keepLine.includes('{'), '며칠 뒤 간직한 걸 흘린다');
  assert.ok(canPointKeepsake(qGruff), '흘린 뒤에 짚을 수 있다');
  pointKeepsake(qGruff);
  assert.equal(canPointKeepsake(qGruff), false, '한 번만 짚는다');
  assert.ok(quirkRecordLines(qGruff).some((l) => l.startsWith('[겉과 속]')), '들킨 뒤 인물 기록에 겉과 속이 보인다');
}
// 깐깐한데 몰래 나눈다: 밤에 굶는 집 문턱에 제 집 먹을 것을 실제로 두고 온다
for (const m of family(qStrict.home)) if (m !== qStrict) setTr(m, {});
setTr(qStrict, { 인정: 80, 야망: 80 });
assert.equal(quirkOf(qStrict), 'strictSecretGiver', '인정·야망이 둘 다 높으면 깐깐한데 몰래 나눈다');
for (const h of houses) h.hunger = 0;
const needyH = qCoward.home;
needyH.hunger = 1;
const needyBread = needyH.goods?.bread ?? 0;
qStrict.home.goods = { bread: 2 };
delete qStrict.giverSeen;
delete qStrict.giverTalked;
// 그 집 문 가까이 바깥 칸에 선다
outer: for (let r = 1; r <= 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
  const x = needyH.door[0] + dx;
  const y = needyH.door[1] + dy;
  if (bidA[I(x, y)] < 0) {
    P.x = x;
    P.y = y;
    break outer;
  }
}
stepSecretGiving();
assert.equal(qStrict.home.goods.bread, 1, '제 집 빵 하나가 빠진다');
assert.ok((needyH.goods?.bread ?? 0) >= needyBread + 1, '굶는 집에 빵이 들어간다');
{
  assert.equal(qStrict.giverSeen, qD, '그 집 가까이 밖에 있으면 주인공이 본다');
  qStrict.giverSeen = qD - 1;
  const caughtTalk = quirkLine(qStrict);
  assert.ok(caughtTalk && qStrict.giverTalked, '다음 날 들킨 이야기를 한다');
}
needyH.hunger = 0;
// 탕진하고 뉘우친다: 다음 날 뉘우치는 말, 식구는 원망
setTr(qSpend, { 자기보호: 20, 의리: 20 });
assert.equal(quirkOf(qSpend), 'spenderRemorse', '방탕형은 탕진하고 뉘우친다');
markSpree(qSpend);
assert.equal(qSpend.remorseDay, qD + 1, '탕진한 다음 날이 뉘우치는 날');
qSpend.remorseDay = qD;
assert.ok(remorsefulToday(qSpend) && quirkLine(qSpend), '뉘우치는 날엔 그 말을 한다');
const spendKin = family(qSpend.home).find((m) => m !== qSpend)!;
setTr(spendKin, {});
let kinLine: string | null = null;
for (let i = 0; i < 30 && !kinLine; i++) kinLine = quirkLine(spendKin);
assert.ok(kinLine?.includes(qSpend.name), '식구는 탕진한 사람 이름을 대며 원망한다');
qSpend.remorseDay = undefined;
// 겁 많은데 앞에 선다: 식구가 맞을 때 대신 나선다
setTr(qCoward, { 자기보호: 80, 의리: 80 });
assert.equal(quirkOf(qCoward), 'cowardFront', '자기보호·의리가 둘 다 높으면 겁 많은데 앞에 선다');
const cowardKin = family(qCoward.home).find((m) => m !== qCoward)!;
delete qCoward.steppedUp;
assert.equal(stepUpFor(cowardKin, [qCoward, cowardKin]), qCoward, '식구가 맞을 때 대신 나선다');
assert.equal(qCoward.steppedUp?.who, cowardKin.name, '누구를 지켰는지 남는다');
const afterLine = quirkLine(qCoward);
assert.ok(afterLine && qCoward.steppedUp?.told, '그 뒤 물으면 그날 이야기를 한다');

// 22. 평소 대사(data/dialogue/lines.json·talk.json): 빈칸이 다 채워지고, 상황마다 제 칸의 말을 한다
const fullVars = { player: '알릭', name: '엘라', mat: '화강암', job: '농부', who: '브로디' };
const allTemplates = (o: unknown): string[] => (Array.isArray(o) ? o.filter((s) => typeof s === 'string') : o && typeof o === 'object' ? Object.entries(o).filter(([k]) => !k.startsWith('_')).flatMap(([, v]) => allTemplates(v)) : []);
const tplCount = [linesJson, talkJson].flatMap(allTemplates).map((t) => {
  const s = fill(t, fullVars);
  assert.ok(!/[{}]/.test(s), `빈칸이 남는 대사: ${t}`);
  return s;
}).length;
for (const key of Object.keys(linesJson).filter((k) => !k.startsWith('_'))) assert.ok(LINES[key]?.length, `LINES에 ${key} 대사가 있다`);
// 날씨·시각을 바꿔 가며 모든 주민에게 말을 건다
G.lastDeadName = '브로디';
const weathers = ['맑음', '비', '폭풍', '바람', '눈'];
let talked = 0;
for (let r = 0; r < 10; r++) {
  G.weather = weathers[r % weathers.length];
  G.mins = Math.floor(G.mins / 1440) * 1440 + r * 144;
  for (const n of G.npcs) {
    const l = talkLine(n);
    if (l === null) continue;
    talked++;
    assert.ok(l.trim() && !/undefined|[{}]/.test(l), `${n.name}(${n.job})의 대사가 깨졌다: ${l}`);
  }
}
assert.ok(talked > G.npcs.length, '깨어 있는 주민이 말을 한다');
// 상황마다 제 칸의 말이 나온다 (앞 칸의 확률 때문에 여러 번 말을 건다)
// 다친 사람은 절반 넘게 다친 말을 하므로(dialogue.ts), 사이에 따른 말을 보려면 몸이 성한 농부를 고른다
const talkSpeaker = G.npcs.find((n) => n.job === '농부' && n.home !== P.home && n.life && !lostParts(n.body).length)!;
setTr(talkSpeaker, {});
talkSpeaker.thoughts = []; // 앞선 장면에서 생긴 상대 없는 기억(굶주림·냉골)이 첫마디로 먼저 나오지 않게
const heard = (lines: string[], who?: string) => {
  const want = new Set(lines.map((t) => fill(t, { player: P.name, name: talkSpeaker.name, mat: talkSpeaker.mat, job: talkSpeaker.job, who })));
  for (let i = 0; i < 1000; i++) if (want.has(talkLine(talkSpeaker) ?? '')) return true; // 앞 칸 말(고마움·소문)이 자주 끼어 사이 말은 한 번에 1%쯤이다
  return false;
};
G.lastDeadName = null;
talkSpeaker.key = 'work';
talkSpeaker.met = false;
assert.ok(heard(talkJson.bond['처음']), '처음 말을 섞는 사람은 첫마디를 한다');
talkSpeaker.met = true;
talkSpeaker.bond = -20;
assert.ok(heard(talkJson.bond['껄끄러운 사이']), '사이가 틀어진 사람은 퉁명하게 말한다');
talkSpeaker.bond = 40;
assert.ok(heard(talkJson.bond['친한 사이']), '친한 사이면 가끔 그 사이의 말을 한다');
talkSpeaker.life!.romance = { partnerId: -1, partnerName: P.name, stage: '연인', score: 80 };
assert.ok(heard(talkJson.romance.playerLover), '주인공과 연인이면 주인공에게 하는 말');
talkSpeaker.life!.romance = { stage: '없음', score: 0 };
talkSpeaker.life!.sharedTag = 'forest_hound';
talkSpeaker.life!.sharedPartner = '브로디';
assert.ok(heard(talkJson.sharedTag.forest_hound, '브로디'), '함께 겪은 일을 그 사람 이름으로 꺼낸다');
setTr(talkSpeaker, { 야망: 90 });
assert.ok(heard(talkJson.trait['야망+']), '성향이 아주 높으면 그 성향의 말');

// 23. 마을에 난 일(data/dialogue/village.json)과 소문(rumors.json): 며칠 동안 이야기하고, 소문은 틀로 퍼진다
for (const t of [villageJson, rumorsJson].flatMap(allTemplates)) assert.ok(!/[{}]/.test(fill(t, fullVars)), `빈칸이 남는 대사: ${t}`);
const vSpeaker = talkSpeaker;
setTr(vSpeaker, {});
G.recent = [];
G.crisis = null;
const vDay = dayOf();
const topicsNow = () => villageTopics(vSpeaker).map((t) => t.lines);
// 진행 중인 위기
G.crisis = { kind: 'bear', untilDay: vDay + 3, reason: '', goods: ['meat'] };
assert.ok(topicsNow().includes(villageJson.crisis.bear.during), '곰 위기 동안엔 그 이야기를 한다');
G.crisis = null;
// 주인공이 뒤틀린 자를 잡았다: 옛 이름이 들어간 말, 같은 날 같은 일은 한 번만 적는다
noteRecent({ kind: 'twistedKilled', who: '브로디', byPlayer: true });
noteRecent({ kind: 'twistedKilled', who: '브로디', byPlayer: true });
assert.equal(G.recent.length, 1, '같은 날 같은 일은 한 번만 적는다');
assert.ok(topicsNow().includes(villageJson.twistedKilledByPlayer), '주인공이 잡은 일은 그 칸의 말');
const vWant = new Set(villageJson.twistedKilledByPlayer.map((t) => fill(t, { player: P.name, who: '브로디' })));
let vHeard = false;
for (let i = 0; i < 300 && !vHeard; i++) vHeard = vWant.has(talkLine(vSpeaker) ?? '');
assert.ok(vHeard, '말을 걸면 마을에 난 일을 이야기한다');
noteRecent({ kind: 'crisisSolved', crisis: 'bandit' });
assert.ok(topicsNow().includes(villageJson.crisis.bandit.solved), '저절로 풀린 위기는 solved');
// 저장했다 불러와도 남는다
saveGame();
loadGame();
assert.equal(G.recent.length, 2, '최근 일 기록이 저장된다');
// 사흘이 지나면 더는 꺼내지 않는다
for (const e of G.recent) e.day -= RECENT_DAYS;
assert.ok(!topicsNow().includes(villageJson.twistedKilledByPlayer), '며칠 지난 일은 꺼내지 않는다');
// 소문 틀: 빈칸이 채워져 로그 소문이 된다
rumorOf('playerPaidStone', { player: P.name, who: '브로디' });
const lastRumor = rumors[rumors.length - 1].t;
assert.ok(rumorsJson.playerPaidStone.map((t) => fill(t, { player: P.name, who: '브로디' })).includes(lastRumor), '소문 틀이 채워진다');
// 소문 없는 날 밤의 바깥 이야기: 그날 소문이 있으면 내지 않는다
const before = rumors.length;
idleRumor(dayOf());
assert.equal(rumors.length, before, '그날 소문이 이미 있으면 바깥 이야기는 안 돈다');
G.recent = [];
// 용어를 바꾸기 전 수첩 줄은 불러올 때 지금 줄로 고친다 (같은 줄이 두 번 적히지 않게)
assert.equal(renameOldNote('[변환 사다리] 1단계 바꾸기: 바꾼 곳은 기능을 잃고, 바꾼 순간의 모양으로 굳는다. 첫 변환은 심판 날이다.'), '[세 단계] 1단계 바꾸기: 바꾼 곳은 기능을 잃고, 바꾼 순간의 모양으로 굳는다. 처음 바꾸는 날은 심판 날이다.');

// 24. 주인공 배부름 게이지(player/hunger.ts): 시간 감소, [먹기], 아침밥, 구간 효과, 21:30 굶은 날, 저장/불러오기
G.dead = false;
G.paused = false;
G.monthRun = null;
G.sleeping = false;
P.gone = false;
P.jailedUntil = 0;
P.form = 'human';
P.story = 'free';
// (1) 깨어 있는 3시간(90턴) 동안 약 12 감소, 잠든 동안은 약 3 감소
P.full = 80;
for (let i = 0; i < 90; i++) tickFull();
assert.ok(Math.abs(P.full - 68) < 0.01, `깨어 있는 3시간 동안 배부름이 약 12 줄어야 함: ${P.full}`);
G.sleeping = true;
const fullBeforeSleep = P.full;
for (let i = 0; i < 90; i++) tickFull();
assert.ok(Math.abs(fullBeforeSleep - P.full - 3) < 0.01, `잠든 3시간 동안 배부름이 약 3 줄어야 함: ${fullBeforeSleep - P.full}`);
G.sleeping = false;
// (2) 빵 [먹기] -> +40, 95 이상이면 먹지 않고 빵도 줄지 않음
P.full = 50;
addItem(P.inv, 'bread', 2);
const breadBeforeEat = countItem(P.inv, 'bread');
eatFromBag({ id: 'bread', name: ITEM_NAMES.bread });
assert.equal(P.full, 90, '빵을 먹으면 배부름이 40 올라야 함');
assert.equal(countItem(P.inv, 'bread'), breadBeforeEat - 1, '빵 1개가 줄어야 함');
P.full = 95;
eatFromBag({ id: 'bread', name: ITEM_NAMES.bread });
assert.equal(P.full, 95, '배부름 95 이상이면 더 먹지 못해야 함');
assert.equal(countItem(P.inv, 'bread'), breadBeforeEat - 1, '못 먹었을 땐 빵 개수가 줄지 않아야 함');
// (3) 아침 7시 집 안 -> 아침밥 +30, 같은 날 두 번은 안 먹음, 집이 굶으면 안 먹음
const bDay = dayOf();
P.x = P.home.floors[0][0];
P.y = P.home.floors[0][1];
P.home.hunger = 0;
P.breakfastDay = -1;
P.full = 40;
playerNeeds(7, bDay, 7 * 60);
assert.equal(P.breakfastDay, bDay, '아침 7시 집 안에서는 아침밥을 먹어야 함');
assert.ok(P.full > 69 && P.full <= 70, `아침밥으로 +30(매 턴 감소 제외) 올라야 함: ${P.full}`);
const fullAfterBreakfast = P.full;
playerNeeds(8, bDay, 8 * 60);
assert.ok(P.full < fullAfterBreakfast, '같은 날 두 번 아침밥을 먹지 않아야 함');
P.home.hunger = 2;
P.full = 40;
playerNeeds(7, bDay + 1, 7 * 60);
assert.notEqual(P.breakfastDay, bDay + 1, '집이 굶는 날에는 아침밥을 먹지 못해야 함');
assert.ok(P.full < 40, '집이 굶으면 아침밥이 올라서는 안 됨');
P.home.hunger = 0;
// (4) 구간 경계 및 손일 비용 1.2배
assert.equal(fullBand(30), '보통');
assert.equal(fullBand(29), '배고픔');
assert.equal(fullBand(0), '굶주림');
P.body.trans = {};
P.full = 30;
const normalHand = handCost(P, 10);
P.full = 29;
assert.equal(handCost(P, 10), Math.round(normalHand * 1.2), '배고픔 구간에서는 손일 비용이 1.2배여야 함');
// (5) 21:30에 배부름 0 -> P.hunger +1, 배부름 10 -> 그대로
P.hunger = 0;
P.full = 0;
playerNeeds(21, bDay + 2, 21 * 60 + 30);
assert.equal(P.hunger, 1, '21:30에 배부름이 0이면 굶은 날이 +1 되어야 함');
P.hunger = 0;
P.full = 10;
playerNeeds(21, bDay + 3, 21 * 60 + 30);
assert.equal(P.hunger, 0, '21:30에 배부름이 남아 있으면 굶은 날이 늘지 않아야 함');
// (6) 저장/불러오기 보존 및 옛 저장(full 없음) 기본값 70 복구
P.full = 42;
saveGame();
P.full = 99;
loadGame();
assert.equal(P.full, 42, '저장 후 불러와도 P.full이 보존되어야 함');
const oldRaw = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
delete oldRaw.P.full;
delete oldRaw.P.breakfastDay;
delete oldRaw.P.dinnerDay;
localStorage.setItem('midas-deungjan-v15', JSON.stringify(oldRaw));
loadGame();
assert.equal(P.full, 70, 'P.full이 없는 옛 저장을 불러오면 70으로 채워져야 함');

// 25. 곳간·궤짝·숨긴 자리와 도둑 (village/storage.ts)
for (const h of [...houses, hideout]) {
  const s1 = houseSpots(h);
  const s2 = houseSpots(h);
  assert.deepEqual(s1, s2, `${h.name}: 같은 집을 두 번 물어도 같은 자리여야 함`);
  const hasPos = (p: [number, number]) => h.floors.some(([fx, fy]) => fx === p[0] && fy === p[1]);
  assert.ok(hasPos(s1.pantry), `${h.name}: 곳간 칸이 그 집 floors 안에 있어야 함`);
  assert.ok(hasPos(s1.chest), `${h.name}: 궤짝 칸이 그 집 floors 안에 있어야 함`);
  if (h === hideout) continue; // 아무도 살지 않는 빈 움막
  // 집마다 곳간(자루·통)과 금고(궤짝·옷장)가 눈에 보이는 가구로 놓여 있어야 한다 (map/furniture.ts placeStorage)
  assert.ok([F_SACK, F_BARREL].includes(furn[I(...s1.pantry)]), `${h.name}: 곳간 자리에 자루나 통이 보여야 함`);
  assert.ok([F_CHEST, F_WARDROBE].includes(furn[I(...s1.chest)]), `${h.name}: 금고 자리에 궤짝이 보여야 함`);
  const room = h.upper ?? h.warp;
  if (room) for (const p of [s1.pantry, s1.chest]) {
    assert.ok(p[0] >= room.x && p[0] < room.x + room.w && p[1] >= room.y && p[1] < room.y + room.h, `${h.name}: 곳간·금고는 식구가 사는 방에 있어야 함`);
  }
}

// 9.2 궤짝 저장/불러오기 유지 + 식구 저녁상이 궤짝 빵을 먹지 않음
P.gone = false;
G.monthRun = null;
G.dead = false;
const pHome = P.home!;
const pHomeIdx = B.indexOf(pHome);
assert.ok(pHomeIdx >= 0, '주인공 집이 B에 있어야 함');
if (dailyMealsOf(pHome) === 0) {
  const foster = G.npcs.find((n) => n.job !== '아이' && !FIGHTERS.includes(n.job));
  assert.ok(foster, '실험용 식구가 있어야 함');
  foster!.home = pHome;
}
pHome.goods = {};
pHome.pantry = {};
pHome.chest = { money: 5, items: { bread: 1 } };
saveGame();
pHome.chest = { money: 0, items: {} };
loadGame();
const pHomeAfterLoad = P.home!;
assert.equal(pHomeAfterLoad.chest?.money, 5, '저장 후 불러와도 궤짝 돈 5닢이 남아야 함');
assert.equal(pHomeAfterLoad.chest?.items.bread, 1, '저장 후 불러와도 궤짝 빵 1개가 남아야 함');
pHomeAfterLoad.goods = {};
pHomeAfterLoad.pantry = {};
pHomeAfterLoad.mealCredit = 0;
const dinnerRes = eatDinnerFromPantry(pHomeAfterLoad);
assert.equal(dinnerRes.fed, 0, '곳간이 비어 있으면 궤짝 빵을 저녁상으로 먹지 않아야 함');
assert.equal(pHomeAfterLoad.chest?.items.bread, 1, '식구 저녁상 뒤에도 궤짝 빵이 남아 있어야 함');

const stepCell = (npc: (typeof G.npcs)[number], cell: number) => {
  npc.x = cell % W;
  npc.y = Math.floor(cell / W);
};
const thief = G.npcs.find(
  (n) => n.home !== pHomeAfterLoad && n.job !== '아이' && n.home.floors.length > 0 && !FIGHTERS.includes(n.job),
);
assert.ok(thief, '도둑 테스트용 NPC가 있어야 함');
const resetThief = () => {
  thief!.jailedUntil = 0;
  thief!.fugitive = false;
  thief!.leaving = false;
  thief!.leavingWest = false;
  thief!.theft = null;
  thief!.carry = null;
  thief!.path = [];
};

// 9.3 도둑은 곳에 빵이 있으면 궤짝보다 빵을 먼저 가져간다
resetThief();
pHomeAfterLoad.goods = { bread: 2 };
pHomeAfterLoad.pantry = {};
pHomeAfterLoad.chest = { money: 10, items: {} };
pHomeAfterLoad.hidden = { money: 0, items: {} };
pHomeAfterLoad.lock = 0;
thief!.x = pHomeAfterLoad.door[0];
thief!.y = pHomeAfterLoad.door[1];
thief!.theft = { victimIdx: pHomeIdx, phase: 'go', startedAt: G.mins };
for (let i = 0; i < 40 && thief!.theft && thief!.theft.phase !== 'return'; i++) {
  stepTheft(thief!, stepCell);
}
assert.equal(thief!.theft?.phase, 'return', '곳간 빵을 훔쳐 돌아가는 단계여야 함');
assert.equal(thief!.theft?.goodId, 'bread', '곳간에 빵이 있으면 빵을 먼저 가져가야 함');
assert.equal(pHomeAfterLoad.goods.bread ?? 0, 0, '곳간 빵 2개가 빠져나가야 함');
assert.equal(pHomeAfterLoad.chest.money, 10, '곳간을 턴 뒤 궤짝 돈은 그대로여야 함');

// 9.4 곳간이 비고 궤짝이 쇠 자물쇠(2)면 못 가져가고, 자물쇠(0)이면 가져간다
resetThief();
pHomeAfterLoad.goods = {};
pHomeAfterLoad.pantry = {};
pHomeAfterLoad.money = 0;
pHomeAfterLoad.chest = { money: 10, items: {} };
pHomeAfterLoad.hidden = { money: 0, items: {} };
pHomeAfterLoad.lock = 2;
thief!.x = pHomeAfterLoad.door[0];
thief!.y = pHomeAfterLoad.door[1];
thief!.theft = { victimIdx: pHomeIdx, phase: 'go', startedAt: G.mins };
for (let i = 0; i < 40 && thief!.theft; i++) stepTheft(thief!, stepCell);
assert.equal(thief!.theft, null, '쇠 자물쇠 궤짝이면 포기하고 도둑 상태를 마쳐야 함');
assert.equal(thief!.carry, null, '쇠 자물쇠면 아무것도 못 들어야 함');
assert.equal(pHomeAfterLoad.chest.money, 10, '쇠 자물쇠 궤짝의 돈은 줄지 않아야 함');

resetThief();
pHomeAfterLoad.lock = 0;
thief!.x = pHomeAfterLoad.door[0];
thief!.y = pHomeAfterLoad.door[1];
thief!.theft = { victimIdx: pHomeIdx, phase: 'go', startedAt: G.mins };
for (let i = 0; i < 40 && thief!.theft && thief!.theft.phase !== 'return'; i++) {
  stepTheft(thief!, stepCell);
}
assert.equal(thief!.theft?.phase, 'return', '자물쇠가 없으면 궤짝 돈을 가져가야 함');
assert.equal(thief!.theft?.cash, 4, '궤짝에서 4닢을 훔쳐야 함');
assert.equal(pHomeAfterLoad.chest.money, 6, '궤짝 돈이 6닢 남아야 함');

// 9.5 나무 빗장(1): 뒤지는 동안 자는 어른 깨우기 확률 1이면 반드시 잡힌다
resetThief();
pHomeAfterLoad.goods = {};
pHomeAfterLoad.pantry = {};
pHomeAfterLoad.money = 0;
pHomeAfterLoad.chest = { money: 10, items: {} };
pHomeAfterLoad.hidden = { money: 0, items: {} };
pHomeAfterLoad.lock = 1;
const sleeper = family(pHomeAfterLoad).find((m) => m !== thief && m.job !== '아이');
assert.ok(sleeper, '주인공 집에 깨어날 어른 NPC가 있어야 함');
sleeper!.key = 'sleep';
sleeper!.x = pHomeAfterLoad.floors[0][0];
sleeper!.y = pHomeAfterLoad.floors[0][1];
thief!.x = houseSpots(pHomeAfterLoad).chest[0];
thief!.y = houseSpots(pHomeAfterLoad).chest[1];
thief!.theft = { victimIdx: pHomeIdx, phase: 'go', startedAt: G.mins };
const thiefArrears = addChronicle({ kind: 'noStone', text: 'thief arrears', houses: [B.indexOf(thief!.home)] });
addChronicle({ kind: 'noStone', text: 'victim arrears', houses: [pHomeIdx] });
addChronicle({ kind: 'injury', text: 'thief household injury', houses: [B.indexOf(thief!.home)] });
for (let i = 0; i < 10 && thief!.theft; i++) stepTheft(thief!, stepCell, 1);
assert.equal(thief!.theft, null, '자는 어른이 깨면 도둑질이 즉시 중단되어야 함');
assert.ok((thief!.jailedUntil ?? 0) > G.mins, '깨어난 식구에게 잡혀 감옥에 가야 함');
assert.equal(pHomeAfterLoad.chest.money, 10, '잡히면 돈이 줄지 않아야 함');
assert.equal(G.chronicle.at(-1)?.kind, 'theft');
assert.equal(G.chronicle.at(-1)?.causeId, thiefArrears.id, '도둑질 적발은 도둑이 사는 집의 보온석 체납과 이어져야 함');

// 9.6 + 9.9 + 9.7: 앞에서 가져간 게 있으면 숨긴 자리는 건드리지 않고, 들고 문->곳간 칸까지 가서 넣으며, 아침 알림이 뜬다
resetThief();
pHomeAfterLoad.goods = { bread: 1 };
pHomeAfterLoad.pantry = {};
pHomeAfterLoad.chest = { money: 10, items: {} };
pHomeAfterLoad.hidden = { money: 20, items: { meat: 3 } };
pHomeAfterLoad.lock = 0;
pHomeAfterLoad.robbedLog = [];
thief!.home.goods = { ...(thief!.home.goods ?? {}), bread: 0 };
const thiefBreadBefore = thief!.home.goods.bread ?? 0;
thief!.x = pHomeAfterLoad.door[0];
thief!.y = pHomeAfterLoad.door[1];
thief!.theft = { victimIdx: pHomeIdx, phase: 'go', startedAt: G.mins };
for (let i = 0; i < 40 && thief!.theft && thief!.theft.phase !== 'return'; i++) {
  stepTheft(thief!, stepCell);
}
assert.equal(thief!.theft?.phase, 'return', '빵 1덩이를 훔쳐 돌아가기 시작해야 함');
assert.equal(thief!.carry?.goodId, 'bread', '훔친 턴부터 n.carry.goodId === bread 여야 함');
assert.equal(pHomeAfterLoad.hidden.money, 20, '곳간에서 훔쳤으면 숨긴 자리 돈은 그대로여야 함');
assert.equal(pHomeAfterLoad.hidden.items.meat, 3, '곳간에서 훔쳤으면 숨긴 자리 고기는 그대로여야 함');

thief!.theft!.caught = false;
thief!.x = thief!.home.door[0];
thief!.y = thief!.home.door[1];
thief!.path = [];
// 자기 집 문에서 첫 걸음(또는 곳간 칸 도착 전): 아직 자기 집 goods.bread가 늘지 않는다
stepTheft(thief!, stepCell);
const thiefSpots = houseSpots(thief!.home);
if (thief!.x !== thiefSpots.pantry[0] || thief!.y !== thiefSpots.pantry[1]) {
  assert.equal(thief!.home.goods?.bread ?? 0, thiefBreadBefore, '자기 집 문에 닿은 시점에는 아직 자기 집 goods.bread가 늘지 않아야 함');
  assert.equal(thief!.carry?.goodId, 'bread', '곳간 칸 전까지는 계속 빵을 들고 있어야 함');
}
for (let i = 0; i < 40 && thief!.theft; i++) stepTheft(thief!, stepCell);
assert.equal(thief!.theft, null, '자기 집 곳간 칸에 넣고 도둑 행동을 마쳐야 함');
assert.equal(thief!.carry, null, '곳간 칸에 넣은 뒤 n.carry가 비어야 함');
assert.equal(thief!.home.goods?.bread, thiefBreadBefore + 1, '곳간 칸에 닿은 턴에 자기 집 goods.bread가 1 늘어야 함');

const logsBeforeRobNotice = logLines.length;
const noticed = notifyPlayerRobbedMorning();
assert.equal(noticed, true, '주인공 집이 털린 뒤 첫 아침 알림이 떠야 함');
assert.equal(logLines.length, logsBeforeRobNotice + 1, '아침 알림 로그가 한 줄 나와야 함');
assert.ok(logLines[logLines.length - 1].t.includes('빵 1덩이'), '아침 알림에 훔쳐간 품목이 포함되어야 함');
assert.equal(notifyPlayerRobbedMorning(), false, '이미 알린 흔적은 다시 알리지 않아야 함');

// 9.8 대장장이에게 쇠 자물쇠 사기: P.home.lock === 2, 돈 25닢 감소
const lockSmith = G.npcs.find((n) => n.job === '대장장이');
assert.ok(lockSmith, '대장장이가 있어야 함');
pHomeAfterLoad.lock = 0;
G.money = 30;
assert.equal(buyLock(lockSmith!, 2), true, '쇠 자물쇠 구매에 성공해야 함');
assert.equal(pHomeAfterLoad.lock, 2, '구매 후 P.home.lock === 2 여야 함');
assert.equal(G.money, 5, '쇠 자물쇠 가격 25닢이 차감되어야 함');

// 9.10 돈을 훔친 도둑이 가는 길에 죽으면 그 자리에 coin이 떨어지고 피해 집 돈은 돌아가지 않는다
resetThief();
pHomeAfterLoad.goods = {};
pHomeAfterLoad.pantry = {};
pHomeAfterLoad.money = 0;
pHomeAfterLoad.lock = 0;
pHomeAfterLoad.chest = { money: 10, items: {} };
pHomeAfterLoad.hidden = { money: 0, items: {} };
thief!.x = pHomeAfterLoad.door[0];
thief!.y = pHomeAfterLoad.door[1];
thief!.theft = { victimIdx: pHomeIdx, phase: 'go', startedAt: G.mins };
for (let i = 0; i < 40 && thief!.theft && thief!.theft.phase !== 'return'; i++) {
  stepTheft(thief!, stepCell);
}
assert.equal(thief!.carry?.cash, 4, '돈을 훔친 도둑은 n.carry.cash를 들어야 함');
assert.equal(pHomeAfterLoad.chest.money, 6, '궤짝 돈 4닢이 빠져나갔어야 함');
const dropX = thief!.x;
const dropY = thief!.y;
const coinsBeforeDeath = G.items
  .filter((it): it is Extract<typeof it, { kind: 'coin' }> => it.kind === 'coin' && it.x === dropX && it.y === dropY)
  .reduce((s, it) => s + it.amt, 0);
npcDie(thief!, '테스트 사망');
const coinsAfterDeath = G.items
  .filter((it): it is Extract<typeof it, { kind: 'coin' }> => it.kind === 'coin' && it.x === dropX && it.y === dropY)
  .reduce((s, it) => s + it.amt, 0);
assert.equal(coinsAfterDeath, coinsBeforeDeath + 4, '도둑이 죽은 자리에 훔친 4닢 coin이 떨어져야 함');
assert.equal(pHomeAfterLoad.chest.money, 6, '도둑이 죽어도 피해 집 돈은 돌아가지 않아야 함');

// 26. 시체 목격 반응, 시체 들기·건물 출입·대화 제한, 서쪽 무덤 묻기·외곽 소각로 태우기
assert.equal(tile[I(...crematorium)], CREMATORIUM, '서쪽 무덤 옆에 외곽 소각로 타일이 있어야 함');
assert.equal(pass(...crematorium), false, '소각로 본체 칸은 밟고 지나가지 못해야 함');
assert.equal(pass(...crematoriumSpot()), true, '소각로 앞마당 칸은 통행 가능해야 함');

P.story = 'free';
P.gone = false;
P.form = 'human';
P.stamina = 100;
P.carryCorpse = undefined;
G.paused = false;
while (dialogOpen()) dialogKey('Escape');

// 26.1 시체를 본 NPC가 즉시 반응(말풍선·식구 즉시 수습·겁많은 주민 회피)한다
const reactVictim = G.npcs.find((n) => !!n.home && n.home !== P.home && !n.outsider && family(n.home).length >= 2 && n.job !== '아이')!;
assert.ok(reactVictim, '시체 반응 테스트용 NPC가 있어야 함');
const reactKin = family(reactVictim.home).find((m) => m !== reactVictim && m.job !== '아이')!;
const reactTimid = G.npcs.find((n) => n.home !== reactVictim.home && n.job !== '아이' && !FIGHTERS.includes(n.job) && n.name !== IRON_KNIGHT)!;
reactVictim.x = TX + 30;
reactVictim.y = TY + 30;
npcDie(reactVictim, '테스트 사망');
const c1 = corpseAt(TX + 30, TY + 30)!;
assert.ok(c1, '사망 시 시체가 남아야 함');
reactKin.x = TX + 28;
reactKin.y = TY + 30;
reactKin.corpse = undefined;
reactKin.key = null;
delete reactKin.speech;
delete reactKin.seenCorpses;
stepNpc(reactKin, hourOf());
assert.ok(reactKin.speech?.text.includes('안 돼'), '식구가 시체를 보면 즉시 애도 말풍선을 띄워야 함');
assert.ok(reactKin.seenCorpses?.includes(c1.id), '목격한 시체 ID가 기록되어야 함');
assert.ok(c1.claimAt <= G.mins, '식구가 시체를 직접 보면 수습 시각이 즉시 앞당겨져야 함');

reactTimid.tr.자기보호 = 85;
reactTimid.x = TX + 28;
reactTimid.y = TY + 31;
reactTimid.corpse = undefined;
reactTimid.key = null;
delete reactTimid.speech;
delete reactTimid.seenCorpses;
reactTimid.scaredUntil = 0;
stepNpc(reactTimid, hourOf());
assert.ok(reactTimid.speech, '겁많은 주민도 시체를 보면 놀라는 말풍선을 띄워야 함');
assert.ok((reactTimid.scaredUntil ?? 0) > G.mins, '시체를 보고 놀라 scaredUntil이 올라야 함');

// 26.2 시체를 실제로 들고 건물 출입은 되지만 NPC 대화는 차단된다
P.x = TX + 29;
P.y = TY + 30;
assert.equal(pickUpCorpse(c1), true, '시신을 들 수 있어야 함');
assert.equal(P.carryCorpse, c1.id, 'P.carryCorpse에 시체 ID가 들어가야 함');
assert.equal(c1.carrier, PLAYER_CARRIER, '시체 carrier가 주인공(-1)이어야 함');

// 건물 문 바로 앞 -> 안으로 걸어 들어가기 허용 + 대화 차단
const testHouse = houses[0];
P.x = testHouse.door[0];
P.y = testHouse.door[1] + 1;
syncCarriedCorpse();
awaitWaitForMoveReset();
move(0, -1);
if (testHouse.warp) {
  // 워프 건물은 문 칸에 먼저 올라서고, 한 걸음 더 가야 실내 출구 칸으로 넘어간다
  awaitWaitForMoveReset();
  move(0, -1);
}
const [enterX, enterY] = testHouse.warp ? testHouse.warp.exit : testHouse.door;
assert.equal(P.x, enterX, '시신을 든 채로도 건물 문으로 들어갈 수 있어야 함');
assert.equal(P.y, enterY, '시신을 든 채로도 건물 문/워프 실내에 진입해야 함');
assert.equal(c1.x, P.x, '들고 있는 시체 위치가 주인공을 따라와야 함');
assert.equal(c1.y, P.y);

const talkNpc = G.npcs.find((n) => n !== reactKin && !n.fugitive)!;
talkNpc.x = P.x;
talkNpc.y = P.y - 1;
talkNpc.met = false;
talk();
assert.equal(dialogOpen(), true, '시신을 든 채 말 걸기를 누르면 시신 처리 메뉴가 열려야 함');
assert.equal(talkNpc.met, false, '시신을 든 채로는 NPC와 대화가 열리지 않아야 함');
dialogKey('2'); // '계속 들고 간다'
assert.equal(dialogOpen(), false, '시신 처리 메뉴가 닫혀야 함');

// 저장 후 불러와도 운반 상태 유지
saveGame();
loadGame();
assert.equal(P.carryCorpse, c1.id, '불러온 뒤에도 운반 중인 시체 ID가 유지되어야 함');
assert.equal(carriedCorpse()?.carrier, PLAYER_CARRIER, '불러온 뒤에도 carrier === -1 유지');

// 26.3 제자리 소각은 불가하고, 서쪽 무덤 터에서 묻을 수 있다
P.x = TX + 40;
P.y = TY + 40;
syncCarriedCorpse();
assert.equal(burnCarriedCorpse(act), false, '소각로 밖 제자리에서는 시신을 태울 수 없어야 함');
assert.equal(buryCarriedCorpse(act), false, '무덤 터 밖에서는 묻을 수 없어야 함');

// 서쪽 무덤 터 빈 SOIL 칸 찾아서 묻기
let graveSoil: [number, number] | null = null;
for (let gy = 16; gy <= 24 && !graveSoil; gy++) {
  for (let gx = 9; gx <= 15 && !graveSoil; gx++) {
    if (tile[I(gx, gy)] === SOIL && !decals.has(I(gx, gy))) graveSoil = [gx, gy];
  }
}
assert.ok(graveSoil, '서쪽 무덤 터에 빈 흙 칸이 있어야 함');
P.x = graveSoil![0];
P.y = graveSoil![1];
P.facing = [0, 1];
syncCarriedCorpse();
const expectedGrave = burialSpotForP()!;
assert.ok(expectedGrave, '묻을 수 있는 빈 흙 칸을 찾아야 함');
assert.equal(buryCarriedCorpse(act), true, '서쪽 무덤 터에 시신을 묻을 수 있어야 함');
assert.equal(P.carryCorpse, undefined, '묻은 뒤에는 운반 상태가 비어야 함');
assert.equal(tile[I(...expectedGrave)], GRAVE, '묻은 칸이 무덤 타일이 되어야 함');
assert.ok(graves.has(I(...expectedGrave)), '무덤 기록이 남아야 함');

// 26.4 소각로에서 사람 시신은 태우고, 뒤틀린 자 갑옷은 못 태운다
const burnVictim = G.npcs.find((n) => !!n.home && n.home !== P.home && !n.outsider && n.job !== '아이')!;
burnVictim.x = TX + 32;
burnVictim.y = TY + 32;
npcDie(burnVictim, '소각 테스트');
const c2 = corpseAt(TX + 32, TY + 32)!;
P.x = TX + 32;
P.y = TY + 32;
assert.equal(pickUpCorpse(c2), true, '두 번째 시신을 들 수 있어야 함');
[P.x, P.y] = crematoriumSpot();
syncCarriedCorpse();
assert.equal(nearCrematorium(), true, '소각로 앞마당에서는 소각로에 닿아야 함');
assert.equal(burnCarriedCorpse(act), true, '외곽 소각로에서 사람 시신을 태울 수 있어야 함');
assert.equal(P.carryCorpse, undefined, '소각 후 운반 상태가 비어야 함');
assert.ok((G.crematorUntil ?? -1) > G.mins, '소각 후 소각로 불꽃 타이머가 켜져야 함');
assert.equal(decals.get(I(...crematoriumYard))?.k, 'ash', '소각로 앞마당에 재 흔적이 남아야 함');

// 뒤틀린 자 시신은 소각로에서 태울 수 없음
const twFoe = { kind: 'tw' as const, name: '뒤틀린 테스트', x: TX + 33, y: TY + 33, hp: 1, max: 1, armor: 0, dmg: 1, hit: 0.5, sleep: 0, aggr: true, sight: 5, desc: '', origin: '마을사람', originHome: null, mat: '화강암' };
dropTwistedCorpse(twFoe);
const twC = corpseAt(TX + 33, TY + 33)!;
assert.ok(twC, '뒤틀린 자 시신이 생성되어야 함');
P.x = TX + 33;
P.y = TY + 33;
assert.equal(pickUpCorpse(twC), true);
[P.x, P.y] = crematoriumSpot();
syncCarriedCorpse();
assert.equal(burnCarriedCorpse(act), false, '뒤틀린 자의 재질 갑옷은 소각로에서 태울 수 없어야 함');
assert.equal(dropCarriedCorpse(true), true, '내려놓기가 정상 동작해야 함');

// 26.5 경비병도 연고 없는 시신을 외곽 소각로까지 옮겨 태운다
const guardNpc = G.npcs.find((n) => n.job === '경비병' && n.body.몸통.hp > 6 && n.body.머리.hp > 2)!;
const unclaimedVictim = G.npcs.find((n) => n !== guardNpc && (n.outsider || (n.home !== P.home && family(n.home).length === 1))) ?? G.npcs.find((n) => n !== guardNpc && n.job === '강꾼')!;
unclaimedVictim.x = TX + 25;
unclaimedVictim.y = TY + 25;
npcDie(unclaimedVictim, '연고 없음 테스트');
const c3 = corpseAt(TX + 25, TY + 25)!;
c3.plan = 'burn';
c3.handler = guardNpc.id;
guardNpc.corpse = c3.id;
guardNpc.x = TX + 25;
guardNpc.y = TY + 26;
guardNpc.key = 'corpse';
guardNpc.alarm = null;
// 테스트 중 서쪽 황무지 적이 경비병의 시신 운반을 가로막지 않도록 치운다
G.foes = G.foes.filter((f) => Math.max(Math.abs(f.x - 11), Math.abs(f.y - 26)) > 15 && Math.max(Math.abs(f.x - 25), Math.abs(f.y - 26)) > 15);
G.crematorUntil = -1;
G.tick = 0;
stepNpc(guardNpc, 12);
assert.equal(c3.carrier, guardNpc.id, '경비병이 시신 곁에서 시신을 들어 옮기기 시작해야 함');
assert.deepEqual(c3.dest, crematoriumSpot(), '경비병의 목적지가 외곽 소각로여야 함');
[guardNpc.x, guardNpc.y] = crematoriumSpot();
stepNpc(guardNpc, 12);
assert.equal(G.corpses.includes(c3), false, '경비병이 소각로에 닿으면 시신이 소각 완료되어야 함');
assert.ok((G.crematorUntil ?? -1) > G.mins, '경비병 소각 후에도 소각로 불꽃이 켜져야 함');

// 27. 이동 중 라벨 분리, 영주 사연·동료 관계·초기 자금, 사건 토스트 문장 검증
const lordNpc = G.npcs.find((n) => n.job === '영주')!;
const clerkNpc = G.npcs.find((n) => n.job === '세금 실무자')!;
assert.ok(lordNpc && clerkNpc, '영주와 세금 실무자가 있어야 함');
assert.equal(lordNpc.life?.backstory.includes('굶지 않도록'), false, '영주 사연에는 가족 굶김 문구가 붙지 않아야 함');
assert.equal(lordNpc.life?.ties.find((t) => t.targetId === clerkNpc.id)?.kind, '동료', '영주와 세금 실무자 관계는 동료여야 함');
assert.equal(
  activePlanLabel(
    { ...lordNpc, x: TX + 20, y: TY + 20, path: [1] },
    { key: 'tavern', label: '여관에 모여 식사와 이야기를 나눈다', zone: 'inn', wander: 1 },
  ),
  '여관으로 걸어가고 있다',
  '여관 밖에서는 이동 중 라벨이 표시되어야 함',
);
assert.equal(
  activePlanLabel(
    { ...lordNpc, x: innH.floors[0][0], y: innH.floors[0][1], path: [] },
    { key: 'tavern', label: '여관에 모여 식사와 이야기를 나눈다', zone: 'inn', wander: 1 },
  ),
  '여관에 모여 식사와 이야기를 나눈다',
  '여관 안에서는 도착 상태 라벨이 표시되어야 함',
);

// 28. 전투 병력(경비병·경비대장·철의 기사) 체력·장갑·공격 밸런스
const guardB = G.npcs.find((n) => n.job === '경비병')!;
const captainB = G.npcs.find((n) => n.job === '경비대장')!;
const teacherB = G.npcs.find((n) => n.job === '교사')!;
assert.ok(guardB && captainB && teacherB, '경비병·경비대장·교사가 있어야 함');
assert.equal(guardB.body.몸통.max, 18, '경비병 몸통 체력이 보강되어야 함');
assert.equal(guardB.body.머리.max, 7, '경비병 머리 체력이 보강되어야 함');
assert.equal(captainB.body.몸통.max, 26, '경비대장 몸통 체력이 정예 등급이어야 함');
teacherB.name = IRON_KNIGHT;
syncFighterBody(teacherB);
assert.equal(teacherB.body.몸통.max, 26, '철의 기사 몸통 체력이 정예 등급이어야 함');
const fGuard = mkFighter(guardB, 'e');
const fCaptain = mkFighter(captainB, 'e');
const fIron = mkFighter(teacherB, 'e');
assert.equal(fGuard.armor, 1, '경비병 장갑은 1이어야 함');
assert.equal(fCaptain.armor, 2, '경비대장 장갑은 2이어야 함');
assert.equal(fIron.armor, 3, '철의 기사 장갑은 3이어야 함');
const fPlayer = mkFighter(P, 'p');
const pDagger = attacksOf(fPlayer).find((a) => a.n === '단검 찌르기')!;
const gSpear = attacksOf(fGuard).find((a) => a.n === '창 찌르기')!;
assert.ok(pDagger && !pDagger.bleed, '주인공 단검 평타에는 상시 출혈이 없어야 함');
assert.deepEqual(gSpear.dmg, [4, 6], '경비병 창 공격력이 주인공 단검보다 우위여야 함');

// 29. 가족이 아닌 일반 주민이 시신을 발견하면 경비병을 부른다
const familyVictim = G.npcs.find((n) => !!n.home && !n.home.visitor && n.home !== P.home && !FIGHTERS.includes(n.job) && family(n.home).some((m) => m !== n && m.job !== '아이'))!;
const kinWitness = family(familyVictim.home).find((m) => m !== familyVictim && m.job !== '아이')!;
const townWitness = G.npcs.find((n) => !!n.home && !n.home.visitor && n.home !== familyVictim.home && n.home !== P.home && !FIGHTERS.includes(n.job) && n.job !== '아이')!;
const patrolGuard = G.npcs.find((n) => n.job === '경비병' && n.body.몸통.hp > 6 && n.body.머리.hp > 2)!;
assert.ok(familyVictim && kinWitness && townWitness && patrolGuard, '가족·일반 주민·경비병 대상이 모두 있어야 함');
familyVictim.x = TX + 26;
familyVictim.y = TY + 26;
npcDie(familyVictim, '목격 신고 테스트');
const c4 = corpseAt(TX + 26, TY + 26)!;
assert.ok(c4, '테스트용 시신이 생성되어야 함');
// 가족은 직접 애도만 하고 경비병 호출(alarm='corpse')을 하지 않는다
kinWitness.x = TX + 26;
kinWitness.y = TY + 27;
kinWitness.seenCorpses = [];
kinWitness.alarm = null;
kinWitness.corpse = undefined;
stepNpc(kinWitness, 12);
assert.notEqual(kinWitness.alarm, 'corpse', '가족은 경비병을 부르는 알람으로 전환되지 않아야 함');
// 일반 주민이 시신을 발견하면 경비병을 부르러 간다
townWitness.x = TX + 26;
townWitness.y = TY + 25;
townWitness.seenCorpses = [];
townWitness.alarm = null;
townWitness.corpse = undefined;
townWitness.key = null;
patrolGuard.x = TX + 26;
patrolGuard.y = TY + 14;
patrolGuard.corpse = undefined;
patrolGuard.inspectCorpse = undefined;
patrolGuard.alarm = null;
patrolGuard.key = null;
stepNpc(townWitness, 12);
assert.equal(townWitness.alarm, 'corpse', '일반 주민이 시신을 발견하면 경비병을 부르러 나서야 함');
assert.equal(townWitness.alarmCorpse, c4.id, '호출 대상 시신 ID가 일치해야 함');
// 경비병 곁에 닿으면 즉시 알리고 경비병이 시신 확인으로 출동한다
townWitness.x = patrolGuard.x;
townWitness.y = patrolGuard.y + 1;
stepNpc(townWitness, 12);
assert.equal(townWitness.alarm, null, '경비병에게 알린 뒤에는 alarm이 해제되어야 함');
assert.ok(c4.reportedAt !== undefined, '시신에 신고 시각이 기록되어야 함');
assert.ok(patrolGuard.inspectCorpse === c4.id || patrolGuard.corpse === c4.id, '알림을 받은 경비병이 해당 시신으로 출동해야 함');

// 30. 집 금고와 NPC 개인 소지금 분리 · 남의 집 금고 열기
lordH.money = 220;
const pocketEst = pocketCashOf(lordNpc);
assert.ok(pocketEst >= 20 && pocketEst <= 35, '부유한 영주라도 몸에는 적정 소지금만 지니고 있어야 함');
lordNpc.x = TX + 30;
lordNpc.y = TY + 30;
npcDie(lordNpc, '소지금 분리 테스트');
const lordCorpse = corpseAt(TX + 30, TY + 30)!;
assert.equal(lordCorpse.purse, pocketEst, '시신 품의 돈이 평소 소지 추정치와 일치해야 함');
assert.equal(lordH.money, 220 - pocketEst, '나머지 재산은 집 금고(h.money)에 그대로 남아 있어야 함');
// 남의 집 금고(궤짝) 칸에 서면 금고를 열어 돈을 꺼낼 수 있다 (목격자가 없을 때)
const safeHome = houses.find((h) => h !== P.home && h !== lordH && h.floors.length > 0)!;
safeHome.money = 120;
safeHome.lock = 0;
for (const m of G.npcs) {
  if (bidA[I(m.x, m.y)] === safeHome.id || Math.max(Math.abs(m.x - safeHome.floors[0][0]), Math.abs(m.y - safeHome.floors[0][1])) <= 6) {
    m.x = TX + 10;
    m.y = TY + 10;
  }
}
const safePos = houseSpots(safeHome).chest;
P.x = safePos[0];
P.y = safePos[1];
const safeHit = nearAnyStorage();
assert.ok(safeHit && !safeHit.isOwn && safeHit.home === safeHome, '남의 집 금고 곁에서 금고 상호작용이 잡혀야 함');
const moneyBeforeSafe = G.money;
openAnyStorageMenu(safeHit!);
assert.equal(dialogOpen(), true, '금고 선택창이 열려야 함');
dialogKey('1'); // '10닢 꺼낸다'
assert.equal(G.money, moneyBeforeSafe + 10, '남의 집 금고에서 10닢을 꺼낼 수 있어야 함');
assert.equal(safeHome.money, 110, '금고 잔고가 정확히 차감되어야 함');
dialogKey('3'); // '닫는다'
assert.equal(dialogOpen(), false, '금고 창이 닫혀야 함');

// 31. 학생 소지금 가계 형편 연동 & 자물쇠 따개/만능 열쇠 유물 전용 잠금 해제
const testStudent = G.npcs.find((n) => n.job === '학생')!;
testStudent.home.money = 10;
const poorStudentPocket = pocketCashOf(testStudent);
testStudent.home.money = 250;
const richStudentPocket = pocketCashOf(testStudent);
assert.ok(richStudentPocket >= 10 && richStudentPocket > poorStudentPocket * 2, '부유한 집 학생은 가난한 집 학생보다 훨씬 많은 용돈을 지녀야 함');

safeHome.lock = 2;
P.skeletonKey = 0;
while (removeItem(P.inv, 'lockpick', 1)) { /* empty lockpicks */ }
openAnyStorageMenu(safeHit!);
assert.equal(dialogOpen(), true, '잠긴 금고 안내창이 열려야 함');
dialogKey('1'); // 도구·유물이 없으므로 1번은 '물러선다'
assert.equal(dialogOpen(), false);
assert.equal(safeHome.lock, 2, '도구·유물 없이는 잠긴 금고 자물쇠를 딸 수 없어야 함');

G.money = Math.max(G.money, 50);
const smithNpc = G.npcs.find((n) => n.job === '대장장이')!;
assert.equal(buyLockpick(smithNpc), true, '대장장이에게 자물쇠 따개를 살 수 있어야 함');
openAnyStorageMenu(safeHit!);
dialogKey('1'); // '자물쇠 따개로 딴다'
assert.equal(safeHome.lock, 0, '자물쇠 따개로 금고 잠금이 풀려야 함');
assert.equal(countItem(P.inv, 'lockpick'), 0, '자물쇠 따개는 1회 소모되어야 함');
dialogKey('3'); // '닫는다'
assert.equal(dialogOpen(), false);

// 만능 열쇠 유물은 소모 없이 잠긴 금고를 연다
safeHome.lock = 2;
P.skeletonKey = 1;
openAnyStorageMenu(safeHit!);
dialogKey('1'); // '만능 열쇠로 연다 (소모 없음)'
assert.equal(safeHome.lock, 0, '만능 열쇠 유물로 금고가 열려야 함');
assert.equal(P.skeletonKey, 1, '만능 열쇠 유물은 소모되지 않아야 함');
dialogKey('3'); // '닫는다'
assert.equal(dialogOpen(), false);

// 32. 주인공 살인·범죄: 은밀 살인 vs 목격 수배·지명수배 적대
P.wantedLevel = 0;
P.murders = 0;
P.hiddenMurders = 0;
P.bounty = 0;
const hiddenVictim = G.npcs.find((n) => !FIGHTERS.includes(n.job) && n.job !== '아이' && n.job !== '학생' && !n.home.visitor)!;
hiddenVictim.x = TX + 45;
hiddenVictim.y = TY + 45;
for (const w of G.npcs) {
  if (w !== hiddenVictim && Math.max(Math.abs(w.x - 45), Math.abs(w.y - 45)) <= 10) {
    w.x = TX + 12;
    w.y = TY + 12;
  }
}
onPlayerMurder(hiddenVictim, []);
assert.equal(P.hiddenMurders, 1, '목격자가 없으면 은밀 살해로 기록되어야 함');
assert.equal(P.wantedLevel, 0, '목격자가 없으면 수배령이 내려지지 않아야 함');

const publicVictim = G.npcs.find((n) => n !== hiddenVictim && !FIGHTERS.includes(n.job) && n.job !== '아이' && !n.home.visitor)!;
const streetWitness = G.npcs.find((n) => n !== hiddenVictim && n !== publicVictim && !n.home.visitor && n.key !== 'sleep')!;
publicVictim.x = TX + 28;
publicVictim.y = TY + 28;
streetWitness.x = TX + 28;
streetWitness.y = TY + 26;
streetWitness.facing = [0, 1];
streetWitness.key = null;
P.x = TX + 27;
P.y = TY + 28;
onPlayerMurder(publicVictim, [streetWitness]);
assert.equal(P.murders, 1, '목격자가 있으면 살인 건수가 올라야 함');
assert.equal(P.wantedLevel, 1, '일반 주민 1건 목격 살인은 수배 1단계여야 함');
onPlayerMurder(publicVictim, [streetWitness]);
assert.equal(P.wantedLevel, 2, '2건 이상 목격 살인은 중범죄 지명수배 2단계여야 함');
assert.equal(attitudeOf(patrolGuard), '적대', '지명수배 2단계에서는 경비병 태도가 즉시 적대여야 함');

// 33. 남쪽 새터 집 건설(목수 60닢 지급·완공 후 정착) + 무일푼 떠돌이 이탈/뒤틀림
initVillage();
const housesBeforeBuild = houses.length;
const carpenter0 = G.npcs.find((n) => n.job === '목수 겸 수레공')!;
const carpHomeMoney0 = carpenter0.home.money;
const settler = {
  ...G.npcs[0],
  id: 9901,
  name: '새식구',
  job: '이주민',
  home: houses[0],
  x: 155,
  y: 224,
  path: [],
  plan: null,
  anchor: null,
  key: null,
};
G.npcs.push(settler);
const freeLot0 = freeBuildLot();
assert.ok(freeLot0, '남쪽 새터에 빈 건축 부지가 있어야 함');
const site = startHouseConstruction([settler], false);
assert.ok(site, '목수가 비용을 받고 남쪽 새터 집 공사를 시작해야 함');
assert.equal(site.status, 'building');
assert.equal(carpenter0.home.money, carpHomeMoney0 + HOUSE_BUILD_COST, '목수 집 금고에 건축비 60닢이 들어가야 함');
assert.equal(settler.buildSiteId, site.id);
G.mins = site.finishAt;
const previousBuildCamera = { x: cam.camX, y: cam.camY };
cam.camX = site.doorX - 5;
cam.camY = site.doorY - 5;
stepConstructions();
cam.camX = previousBuildCamera.x;
cam.camY = previousBuildCamera.y;
assert.equal(site.status, 'done', '공사 기간(3일)이 지나면 집이 완공되어야 함');
assert.equal(logLines.at(-1)?.t, `사흘 공사를 마치고 남쪽 새터에 ${J(site.name, '이', '가')} 완공되었다! 새 식구가 짐을 푼다.`);
assert.equal(houses.length, housesBeforeBuild + 1, '완공 후 새 집이 마을 집 목록에 추가되어야 함');
assert.equal(settler.home, B[site.houseIdx!], '이주민이 빈 기존 집이 아니라 새로 지은 남쪽 집에 들어가 살아야 함');
assert.equal(settler.buildSiteId, undefined);

// 돈 없는 정착 시도자 -> 밖 배회하다 떠나거나 뒤틀린 자로 변모
const nomadLeave = { ...settler, id: 9902, name: '떠돌이1', nomad: { since: 0, leaveAt: G.mins - 1 }, tr: { ...settler.tr, 자기보호: 90 } };
const nomadTwist = { ...settler, id: 9903, name: '떠돌이2', nomad: { since: 0, leaveAt: G.mins - 1 }, tr: { ...settler.tr, 자기보호: 10 } };
G.npcs.push(nomadLeave, nomadTwist);
const foesBeforeNomad = G.foes.length;
stepNomads();
assert.equal(G.npcs.includes(nomadLeave), false, '돈 없는 정착자는 일정 시간 뒤 마을 정착을 마감해야 함');
assert.equal(G.npcs.includes(nomadTwist), false, '버티던 정착자가 무너지면 NPC에서 빠져야 함');
assert.ok(G.foes.length >= foesBeforeNomad + 1 && G.foes.some((f) => f.origin === '떠돌이2'), '무너진 정착자는 뒤틀린 자로 변해야 함');

// 34. 낚시꾼의 집 · 별도 낚시꾼 가족 · 강가 낚시 잔교에서 낚시 어획 (성벽 마을에는 호수가 없다)
initVillage();
assert.ok(fishHouse, '낚시꾼의 집 건물이 존재해야 함');
assert.equal(fishHouse.name, '낚시꾼의 집');
const fisherFam = G.npcs.filter((n) => n.home === fishHouse);
assert.equal(fisherFam.filter((n) => n.job === '낚시꾼').length, 2, '낚시꾼의 집에 낚시꾼 어른 2명이 새로 추가되어야 함');
assert.equal(fisherFam.filter((n) => n.job === '아이').length, 1, '낚시꾼의 집에 아이 1명이 새로 추가되어야 함');
addItem(P.inv, RODS[0].id, 1);
addItem(P.inv, 'bait', 2);
payFisherHouse(RODS[0].price, '대나무 낚싯대 테스트 판매');
assert.equal(bestRodOf(P)?.id, 'bambooRod', '대나무 낚싯대 보유가 인식되어야 함');
assert.equal(places.filter((p) => p.type === 'pier').length >= 1, true, '강가 낚시 잔교가 있어야 함');
const shorePt = fishingShoreT[0];
assert.ok(shorePt, '잔교 위 낚시 포인트가 존재해야 함');
[P.x, P.y] = shorePt;
let adjLake: [number, number] | null = null;
for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
  const t = tile[I(P.x + dx, P.y + dy)];
  if (t === LAKE || t === RIVER) { adjLake = [dx, dy]; break; }
}
if (adjLake) P.facing = adjLake;
assert.ok(fishingSpot(), '잔교 끝에서 낚시 가능한 수면 칸을 찾아야 함');
// 가방과 핫바에 빈 칸이 하나도 없으면 던지지 않는다 (낚은 것을 못 챙기고 미끼만 쓰지 않게)
{
  const savedInv = P.inv.map((s) => ({ ...s }));
  for (const id of Object.keys(ITEM_NAMES)) if (!P.inv.some((s) => s.id === id) && !addItem(P.inv, id, 1)) break;
  const baitBefore = countItem(P.inv, 'bait');
  assert.equal(startFishing(), false, '빈 칸이 없으면 낚싯대를 던지지 않아야 함');
  assert.equal(fishingActive(), false);
  assert.equal(countItem(P.inv, 'bait'), baitBefore, '못 던지면 미끼를 쓰지 않아야 함');
  P.inv = savedInv;
}
assert.equal(startFishing(), true, '낚싯대와 잔교 끝에서 낚시 투척이 시작되어야 함');
assert.equal(fishingActive(), true);
const targetFish = FISH_TABLE[0];
const fishSkill0 = P.fishSkill ?? 0;
resolveFishCatchForTest(targetFish);
assert.equal(fishingActive(), false);
assert.equal(countItem(P.inv, targetFish.id) >= 1, true, '낚은 물고기가 소지품에 들어와야 함');
assert.equal(P.fishSkill, fishSkill0 + 1, '물고기를 낚으면 낚시 숙련이 올라야 함');

// 35. 계절 팔레트·Wild West Store·True Heroes 경비·Premade NPC 에셋 파일 확인
assert.notEqual(MINIMAP_SEASON_COLORS['봄'].grass, MINIMAP_SEASON_COLORS['가을'].grass, '계절마다 지형/미니맵 색이 달라져야 함');
assert.notEqual(MINIMAP_SEASON_COLORS['봄'].grass, MINIMAP_SEASON_COLORS['겨울'].grass, '겨울 지형/미니맵 색이 구분되어야 함');
assert.equal(existsSync('public/assets/minifantasy/world/wild_west_store.png'), true, 'Wild West Town Store 스프라이트가 생성되어야 함');
assert.equal(existsSync('public/assets/minifantasy/npc_roles/guardian_idle.png'), true, '경비병 True Heroes Guardian 에셋이 복사되어야 함');
assert.equal(existsSync('public/assets/minifantasy/npc_roles/paladin_idle.png'), true, '경비대장/기사 True Heroes Paladin 에셋이 복사되어야 함');
assert.equal(existsSync('public/assets/minifantasy/npc_roles/blacksmith_idle.png'), true, '대장장이 A Myriad of NPCs 에셋이 복사되어야 함');
assert.equal(existsSync('public/assets/minifantasy/ui/stylized_ui.png'), true, 'UI Overhaul Stylized 시트가 복사되어야 함');
assert.equal(existsSync('public/assets/minifantasy/ui/classic_ui.png'), true, 'UI Overhaul Classic 시트가 복사되어야 함');

// 36. Minifantasy Farm 마굿간·실제 가축·우유/양털/달걀 수확·시장 매매·번식
assert.equal(existsSync('public/assets/minifantasy/world/farm_barn.png'), true, 'Farm 외양간 에셋이 복사되어야 함');
assert.equal(existsSync('public/assets/minifantasy/world/farm_coop.png'), true, 'Farm 닭장 에셋이 복사되어야 함');
assert.equal(existsSync('public/assets/minifantasy/world/cow_idle.png'), true, 'Farm 소 스프라이트가 복사되어야 함');
assert.equal(existsSync('public/assets/minifantasy/world/sheep_idle.png'), true, 'Farm 양 스프라이트가 복사되어야 함');
assert.equal(existsSync('public/assets/minifantasy/world/hen_idle.png'), true, 'Towns 닭 스프라이트가 복사되어야 함');
// 마을 가축은 여관 일가가 축사 하나에 모아 기른다. 주인공 집은 축사도 가축도 없이 시작한다
assert.equal(G.barns.length, 1, '마을 축사는 여관 일가 축사 하나여야 함');
assert.equal(B[G.barns[0].homeIdx].name, '빵집', '축사 주인은 여관 일가(빵집 2층에 산다)여야 함');
assert.ok(G.animals.length >= 8 && G.animals.every((a) => a.homeIdx === G.barns[0].homeIdx), '소·양·닭은 모두 여관 축사에 있어야 함');
assert.equal(playerBarnState(), 'none', '주인공 집은 축사 없이 시작해야 함');
// 축사는 벽·문·바닥이 있는 건물이고, 가축은 그 안 바닥에만 있다
for (const barn of G.barns) {
  const bb = B[barn.bid!];
  assert.ok(bb && bb.barnFor === barn.homeIdx, '축사는 B에 등록된 건물이어야 함');
  assert.equal(tile[I(...bb.door)], DOOR, '축사에는 문이 있어야 함');
  assert.equal(pass(bb.door[0], bb.door[1] + 1), true, '축사 문 앞은 걸어서 닿아야 함');
}
for (const a of G.animals) {
  const barn = G.barns.find((b) => b.homeIdx === a.homeIdx)!;
  assert.equal(tile[I(a.x, a.y)], FLOOR, '가축은 축사 바닥에 있어야 함');
  assert.equal(bidA[I(a.x, a.y)], barn.bid, '가축은 제 집 축사 안에 있어야 함');
}
{
  const before = G.barns.map((b) => [b.homeIdx, b.bid]);
  const nB = B.length;
  saveGame();
  loadGame();
  assert.deepEqual(G.barns.map((b) => [b.homeIdx, b.bid]), before, '불러오기 뒤에도 축사 번호가 같아야 함');
  assert.equal(B.length, nB, '불러오기 뒤 건물 수가 같아야 함');
}

const milk0 = countItem(P.inv, 'milk');
const wool0 = countItem(P.inv, 'wool');
const egg0 = countItem(P.inv, 'egg');
const testCow = G.animals.find((a) => a.kind === 'cow')!;
const testSheep = G.animals.find((a) => a.kind === 'sheep')!;
const testHen = G.animals.find((a) => a.kind === 'chicken')!;
testCow.hasProduct = true;
testSheep.hasProduct = true;
testHen.hasProduct = true;
P.stamina = 10;
assert.equal(harvestAnimalByPlayer(testCow), true);
assert.equal(harvestAnimalByPlayer(testSheep), true);
assert.equal(harvestAnimalByPlayer(testHen), true);
assert.equal(countItem(P.inv, 'milk'), milk0 + 1, '소에서 우유 1병을 짜야 함');
assert.equal(countItem(P.inv, 'wool'), wool0 + 1, '양에서 양털 1뭉치를 깎아야 함');
assert.equal(countItem(P.inv, 'egg'), egg0 + 1, '닭에서 달걀 1개를 주워야 함');
assert.equal(testCow.hasProduct, false);

// 아침이 오면 readyDay가 찬 가축은 다시 산물이 준비된다
testCow.readyDay = Math.floor(G.mins / 1440) + 1;
G.mins += 1440;
stepAnimalsMorning();
assert.equal(testCow.hasProduct, true, '아침이 되면 소 우유가 다시 차올라야 함');

// 축사가 없으면 가축을 못 들인다. 목수에게 값을 치르면 열흘 뒤 집 옆 축사 터에 축사가 서고, 문은 Farm 헛간 방으로 이어진다
G.money = 500;
assert.equal(buyLivestockForHouse(P.home, 'chicken', innH, true), false, '축사 없이는 가축을 못 들여야 함');
assert.equal(G.money, 500, '못 들인 가축 값은 나가지 않아야 함');
assert.ok(BARN_LOTS.length && BARN_ROOM && BARN_ROOM.floors.length >= 60, '지도에 축사 터와 헛간 방이 있어야 함');
const carp = activeCarpenter()!;
const carpMoney = carp.home.money;
assert.equal(orderHomeWork(carp, 'barnLeft').ok, true, '목수에게 축사를 맡길 수 있어야 함');
assert.equal(G.money, 500 - PLAYER_BARN_COST, '축사 값만큼 돈이 줄어야 함');
assert.equal(carp.home.money, carpMoney + PLAYER_BARN_COST, '축사 값은 목수 집으로 가야 함');
assert.equal(orderHomeWork(carp, 'barnLeft').ok, false, '공사 중에 또 맡길 수 없어야 함');
assert.equal(playerBarnState(), 'building');
G.mins += PLAYER_BARN_MINS - 1;
stepHomeOrder();
assert.equal(playerBarnState(), 'building', '열흘이 지나기 전엔 축사가 서지 않아야 함');
G.mins += 1;
stepHomeOrder();
assert.equal(playerBarnState(), 'done', '열흘 뒤 축사가 서야 함');
const pBarn = G.barns.find((b) => b.homeIdx === P.home.id)!;
const pBarnB = B[pBarn.bid!];
assert.deepEqual([pBarn.x, pBarn.y], [BARN_LOTS[0].x, BARN_LOTS[0].y], '주인공 축사는 축사 터에 서야 함');
assert.equal(tile[I(...pBarnB.door)], DOOR, '주인공 축사에는 문이 있어야 함');
assert.equal(pass(pBarnB.door[0], pBarnB.door[1] + 1), true, '주인공 축사 문 앞은 걸어서 닿아야 함');
assert.deepEqual(warpIn.get(I(...pBarnB.door)), BARN_ROOM!.exit, '축사 문은 헛간 방 출구로 이어져야 함');
assert.deepEqual(warpOut.get(I(...BARN_ROOM!.exit)), pBarnB.door, '헛간 방 출구는 축사 문으로 나와야 함');
const boughtCow = buyLivestockForHouse(P.home, 'cow', innH, true);
assert.equal(boughtCow, true, '축사가 서면 시장에서 소를 살 수 있어야 함');
assert.equal(G.money, 500 - PLAYER_BARN_COST - LIVESTOCK_PRICES.cow, '소 가격만큼 돈이 줄어야 함');
const myCow = G.animals.find((a) => a.homeIdx === P.home.id && a.kind === 'cow')!;
assert.equal(bidA[I(myCow.x, myCow.y)], pBarn.bid, '들인 소는 헛간 방 바닥에 있어야 함');
assert.ok(BARN_ROOM!.floors.some(([x, y]) => x === myCow.x && y === myCow.y), '들인 소는 헛간 방 바닥 칸에 있어야 함');
{
  saveGame();
  loadGame();
  const again = G.barns.find((b) => b.homeIdx === P.home.id)!;
  assert.ok(again && again.warp, '불러오기 뒤에도 주인공 축사가 있어야 함');
  assert.deepEqual(warpIn.get(I(...B[again.bid!].door)), BARN_ROOM!.exit, '불러오기 뒤에도 축사 문이 헛간 방으로 이어져야 함');
}
// 주인공 집 앞 밭은 예전 넓은 밭(28×11)의 4분의 1인 14×6 = 84칸: 일궈진 고랑 4×3 = 12칸 + 돌·잡초·그루터기 72칸.
// (한때 밭 아래에 붙였던 14×2 돌밭은 사용자 요청으로 걷어냈다)
{
  const q = [I(...homePlot)];
  const seen = new Set(q);
  const isHomeField = (t: number) => t === HOME_FIELD || t === FIELD_ROCK || t === FIELD_WEEDS || t === FIELD_STUMP;
  for (let k = 0; k < q.length; k++) {
    const x = q[k] % W, y = (q[k] / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = I(x + dx, y + dy);
      if (seen.has(n) || !isHomeField(tile[n])) continue;
      seen.add(n);
      q.push(n);
    }
  }
  assert.equal(q.length, 84, '주인공 집 앞 밭은 14×6 = 84칸이어야 함 (아래 돌밭 없음)');
  assert.equal(q.filter((i) => tile[i] === HOME_FIELD).length, 12, '일궈진 고랑은 4×3칸이어야 함');
  assert.ok(q.some((i) => tile[i] !== FIELD_ROCK && tile[i] !== HOME_FIELD), '밭 잔해는 돌·잡초·그루터기가 섞여 있어야 함');
}
// 마을 축사(여관 일가)는 주인공 집 곁에 서지 않는다 (주인공 집 왼쪽에 외양간이 보이면 안 된다)
{
  const [hx, hy] = P.home.door;
  for (const b of G.barns) {
    if (b.homeIdx === P.home.id) continue;
    const near = b.x - 20 < hx && b.x + b.w + 20 > hx && b.y - 20 < hy && b.y + b.h + 20 > hy;
    assert.equal(near, false, '마을 축사는 주인공 집 둘레 20칸 안에 서지 않아야 함');
  }
}
// 대장간 지하: 위층 계단 칸에서 위로 가면 지하 출구로, 지하 출구에서 아래로 가면 계단 칸으로 넘어가고, 지하는 대장간 건물이다
{
  const smithy = B.find((b) => b.name === '대장간')!;
  const c = smithy.cellar!;
  assert.ok(c, '대장간에 지하 방이 있어야 함');
  assert.equal(pass(c.stairs[0], c.stairs[1]), true, '대장간 계단 칸은 밟을 수 있어야 함');
  assert.deepEqual(warpIn.get(I(...c.stairs)), c.exit, '계단 칸은 지하 출구로 이어져야 함');
  assert.deepEqual(warpOut.get(I(...c.exit)), c.stairs, '지하 출구는 계단 칸으로 이어져야 함');
  assert.equal(bidA[I(c.exit[0], c.exit[1] - 1)], smithy.id, '지하는 대장간 건물로 쳐야 함');
  assert.ok(smithy.floors.filter(([x, y]) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h).length >= 30, '지하 바닥이 넉넉해야 함');
}
// 가게 2층 살림방: 빵집·의원·방앗간·직물점·잡화점·대장간 모두 1층 계단 칸 ↔ 2층 바닥 계단 구멍으로 오르내리고,
// 사는 식구의 잠자리는 2층에 있으며, 일터 칸(workFloors)에는 2층이 섞이지 않는다
{
  for (const name of ['빵집', '의원', '방앗간', '직물점', '잡화점', '대장간']) {
    const b = B.find((q) => q.name === name)!;
    const u = b.upper!;
    assert.ok(u, `${name}에 2층 살림방이 있어야 함`);
    assert.equal(pass(u.stairs[0], u.stairs[1]), true, `${name} 1층 계단 칸은 밟을 수 있어야 함`);
    assert.deepEqual(warpIn.get(I(...u.stairs)), u.exit, `${name} 계단 칸은 2층 출구로 이어져야 함`);
    assert.deepEqual(warpOut.get(I(...u.exit)), u.stairs, `${name} 2층 출구는 1층 계단 칸으로 이어져야 함`);
    const inU = ([x, y]: [number, number]) => x >= u.x && x < u.x + u.w && y >= u.y && y < u.y + u.h;
    assert.ok(b.floors.filter(inU).length >= 30, `${name} 2층 바닥이 넉넉해야 함`);
    assert.ok(roadPath(...u.exit, ...b.warp!.exit) !== null, `${name} 2층에서 1층 가게 출구까지 걸어서 닿아야 함`);
    assert.ok(family(b).length > 0, `${name}에는 일가가 살아야 함`);
    assert.ok(b.beds.length >= 2 && b.beds.every(inU), `${name} 식구 잠자리는 2층에 있어야 함`);
    assert.ok(workFloors(b).length > 0 && !workFloors(b).some(inU), `${name} 일터 칸에는 2층이 섞이지 않아야 함`);
  }
  const smith = G.npcs.find((n) => n.job === '대장장이')!;
  assert.equal(smith.home.name, '대장간', '대장장이 일가는 대장간에 살아야 함');
  assert.ok(B.find((q) => q.name === '목수의 집')!.lordOwned, '대장장이 일가가 떠난 목수의 집은 영주 소유 빈집이어야 함');
}
// 방앗간 풍차: 날개 그림이 지도에 구운 몸통과 겹치고, 탑 뒤로 지나가며, 날개가 의원 앞길을 덮지 않는다
{
  const mill = B.find((q) => q.name === '방앗간')!;
  const [dx, dy] = mill.door;
  const x0 = dx - WINDMILL.doorX, y0 = dy - WINDMILL.doorY;
  for (let y = 0; y < WINDMILL.h / 8; y++) for (let x = 0; x < WINDMILL.w / 8; x++) {
    if (x < 3 || x > 7) assert.notEqual(structBid[I(x0 + x, y0 + y)], mill.id, '날개가 도는 바깥 칸은 벽이 아니어야 함');
  }
  assert.ok(pass(dx, dy + 1), '방앗간 문 앞이 열려 있어야 함');
  assert.ok([dx - 1, dx + 1].every((x) => !pass(x, dy)), '문 양옆 앞벽은 막혀야 함');
  assert.ok(pass(dx, dy - 5), '풍차 탑 뒤로 지나갈 수 있어야 함');
  assert.ok(B.find((q) => q.name === '의원')!.door[1] + 1 < y0, '날개가 의원 문 앞을 덮지 않아야 함');
  assert.deepEqual([0, 199, 200, 1600].map((t) => windmillFrame(t, false)), [0, 0, 1, 0]);
  assert.equal(windmillFrame(200, true), 2, '바람 센 날은 두 배 빨리 돈다');
  assert.deepEqual(['맑음', '비', '눈', '바람', '폭풍'].map(windyMill), [false, false, false, true, true]);
}

// 바이킹 회관: 에셋 실내 완성본처럼 1층 계단으로 2층에 오르고, 아치문·작은 문으로 방들이 이어진다
{
  const hall = B.find((q) => q.name === '바이킹 회관')!;
  const u = hall.upper!;
  assert.ok(u, '바이킹 회관에 2층이 있어야 함');
  assert.equal(pass(...u.stairs), true, '회관 1층 계단 칸은 밟을 수 있어야 함');
  assert.equal(pass(u.stairs[0], u.stairs[1] - 1), false, '회관 1층 층계참은 막혀 있어야 함');
  assert.deepEqual(warpIn.get(I(...u.stairs)), u.exit, '회관 계단은 2층 계단 구멍으로 이어져야 함');
  assert.deepEqual(warpOut.get(I(...u.exit)), u.stairs, '회관 2층 계단 구멍은 1층 계단으로 이어져야 함');
  for (const [where, dx, dy] of [['계단 복도', 16, 7], ['왼쪽 큰 방', 9, 10], ['아래 복도', 15, 13], ['의자 방', 26, 7]] as const) {
    assert.ok(roadPath(u.x + dx, u.y + dy, ...hall.warp!.exit) !== null, `회관 2층 ${where}에서 1층 출구까지 걸어서 닿아야 함`);
  }
}
// 바이킹 영지의 나머지 집 5채: 건물 번호를 늘리지 않고 문과 방만 잇는다
{
  assert.equal(VIKING_CABINS.length, 5, '들어갈 수 있는 바이킹 집은 5채여야 함');
  const hall = B.find((q) => q.name === '바이킹 회관')!;
  for (const c of VIKING_CABINS) {
    assert.ok(!B.some((b) => b.name === c.name), `${c.name}은 건물 목록에 없어야 함(옛 저장의 집 번호)`);
    assert.equal(tile[I(...c.door)], DOOR, `${c.name} 바깥 문 칸이 문이어야 함`);
    assert.deepEqual(warpIn.get(I(...c.door)), c.exit, `${c.name} 문은 실내 출구 칸으로 이어져야 함`);
    assert.deepEqual(warpOut.get(I(...c.exit)), c.door, `${c.name} 출구는 바깥 문으로 이어져야 함`);
    assert.ok(c.floors.length >= 25, `${c.name} 바닥이 넉넉해야 함 (${c.floors.length}칸)`);
    assert.ok(roadPath(hall.door[0], hall.door[1] + 1, ...c.floors[0]) !== null, `회관 앞에서 ${c.name} 안까지 걸어서 닿아야 함`);
    assert.deepEqual(outdoorSpot(...c.floors[0]), c.door, `${c.name} 안에서는 지도 표시가 바깥 문을 가리켜야 함`);
    assert.equal(foePass(...c.door), false, `적은 ${c.name} 문을 그냥 지나지 못해야 함`);
  }
}
// 마을 집 축사(여관 일가, 빵집)도 주인공 축사와 같은 Farm 헛간 방으로 이어지고, 가축은 그 방 바닥에 있다
{
  assert.ok(VILLAGE_BARN_ROOMS.length >= 1, '지도에 마을 축사 헛간 방이 있어야 함');
  const farmH = B.find((b) => b.name === '빵집')!;
  const vBarn = G.barns.find((b) => b.homeIdx === farmH.id)!;
  assert.ok(vBarn && vBarn.room !== undefined, '여관 일가 축사는 헛간 방을 써야 함');
  const room = VILLAGE_BARN_ROOMS[vBarn.room!];
  assert.deepEqual(warpIn.get(I(...B[vBarn.bid!].door)), room.exit, '마을 축사 문은 헛간 방 출구로 이어져야 함');
  const herd = G.animals.filter((a) => a.homeIdx === farmH.id);
  assert.ok(herd.length > 0, '여관 일가에 가축이 있어야 함');
  for (const a of herd) assert.ok(room.floors.some(([x, y]) => x === a.x && y === a.y), '마을 축사 가축은 헛간 방 바닥에 있어야 함');
}
// 나무 베기: 도끼를 들고 벌목 나무를 바라보고 찍으면 몇 번 만에 쓰러져 통나무가 나온다.
// 그루터기는 저장해도 남고, TREE_REGROW_DAYS가 지나면 다시 다 자란다
{
  assert.ok(LOGGING_TREES.length >= 40, '지도에 벌목 나무가 40그루 넘게 있어야 함');
  const tree = LOGGING_TREES.find((t) => [[-1, 0], [1, 0], [0, 1], [0, -1]].some(([dx, dy]) => pass(t.x + dx, t.y + dy)))!;
  const cell = I(tree.x, tree.y);
  assert.equal(tile[cell], TREE, '벌목 나무 밑동은 지나갈 수 없어야 함');
  const [dx, dy] = [[-1, 0], [1, 0], [0, 1], [0, -1]].find(([ax, ay]) => pass(tree.x + ax, tree.y + ay))!;
  P.x = tree.x + dx;
  P.y = tree.y + dy;
  P.facing = [-dx, -dy];
  P.inv = P.inv.filter((it) => it.id !== 'axe' && !LOG_PRICES[it.id]);
  P.stamina = 100;
  assert.equal(applyGather(P, cell).status, 'failed', '도끼 없이는 나무를 못 베야 함');
  G.money = 100;
  addItem(P.inv, 'axe');
  // 도끼를 가졌어도 아이템 줄에서 골라 손에 들어야 벤다
  assert.ok(P.inv.findIndex((s) => s.id === 'axe') >= BAG_FIRST, '새로 받은 도끼는 가방에 들어가야 함');
  P.hand = 0;
  const unheldStamina = P.stamina;
  const unheld = applyGather(P, cell);
  assert.equal(unheld.status, 'failed', '도끼를 손에 들지 않으면 나무를 못 베야 함');
  assert.ok(unheld.status === 'failed' && unheld.message.includes('손에 들어야'), '손에 들라는 안내가 나와야 함');
  assert.equal(P.stamina, unheldStamina, '도끼를 안 들고 찍으면 기력을 쓰지 않아야 함');
  assert.equal(gatherLabelAhead(P), '', '도끼를 안 들었으면 나무 베기 버튼이 없어야 함');
  holdTool('axe');
  assert.ok(P.hand < HOTBAR_SLOTS && P.inv[P.hand].id === 'axe', '도끼를 아이템 줄로 옮겨 손에 들 수 있어야 함');
  assert.equal(gatherLabelAhead(P), '나무 베기', '도끼를 들면 나무 베기 버튼이 나와야 함');
  const info = GATHER_INFO[tree.kind];
  const stamina0 = P.stamina;
  assert.equal(applyGather(P, cell, true).status, 'done', '확인만 하는 도끼질은 할 수 있다고 답해야 함');
  assert.equal(P.stamina, stamina0, '확인만 할 때는 기력을 쓰지 않아야 함');
  for (let k = 1; k < info.hits; k++) {
    const r = applyGather(P, cell);
    assert.ok(r.status === 'done' && !r.finished, `${k}번째 도끼질에는 아직 쓰러지지 않아야 함`);
  }
  const last = applyGather(P, cell);
  assert.ok(last.status === 'done' && last.finished, '정해진 횟수를 찍으면 나무가 쓰러져야 함');
  assert.ok(P.stamina < stamina0, '도끼질은 기력을 써야 함');
  assert.equal(countItem(P.inv, info.item), info.n, '쓰러진 나무에서 그 나무 통나무가 나와야 함');
  assert.equal(isDepleted(cell), true, '벤 자리에는 그루터기가 남아야 함');
  assert.equal(applyGather(P, cell).status, 'failed', '그루터기는 다시 벨 수 없어야 함');
  assert.equal(tile[cell], TREE, '그루터기도 지나갈 수 없어야 함');
  const legacyCell = I(1, 1);
  G.depleted[legacyCell] = dayOf();
  saveGame();
  loadGame();
  assert.equal(isDepleted(cell), true, '불러오기 뒤에도 그루터기가 남아야 함');
  assert.equal(G.depleted[legacyCell], dayOf(), '옛 G.depleted 키가 남아 있어도 오류 없이 불러와야 함');
  delete G.depleted[legacyCell];
  G.mins += (info.regrow - 1) * 1440;
  regrowGathered();
  assert.equal(isDepleted(cell), true, '다시 자랄 날이 오기 전엔 그루터기여야 함');
  G.mins += 1440;
  regrowGathered();
  assert.equal(isDepleted(cell), false, '날이 차면 나무가 다시 자라야 함');
  assert.equal(G.depleted[cell], undefined, '다시 자란 나무는 그루터기 목록에서 지워져야 함');

  // 큰 나무: 남서 단풍나무·남동 고목도 밑동을 바라보고 베면 그 나무 통나무가 나온다
  for (const kind of ['maple', 'ancient'] as const) {
    assert.ok(BIG_TREES.some((t) => t.kind === kind), `지도에 벨 수 있는 ${kind} 큰 나무가 있어야 함`);
    let spot: { cell: number; px: number; py: number; f: [number, number] } | null = null;
    for (const q of BIG_TREES.filter((b) => b.kind === kind && b.base)) {
      const t = { base: q.base! };
      for (let y = t.base.y; y < t.base.y + t.base.h && !spot; y++) for (let x = t.base.x; x < t.base.x + t.base.w && !spot; x++) {
        if (pass(x, y)) continue;
        for (const [ax, ay] of [[0, 1], [-1, 0], [1, 0]] as [number, number][]) if (!spot && pass(x + ax, y + ay)) spot = { cell: I(x, y), px: x + ax, py: y + ay, f: [-ax, -ay] };
      }
      if (spot) break;
    }
    assert.ok(spot, `${kind} 밑동 옆에 설 자리가 있어야 함`);
    P.x = spot!.px;
    P.y = spot!.py;
    P.facing = spot!.f;
    P.stamina = 100;
    const big = gatherTargetAt(spot!.cell)!;
    assert.equal(big.kind, kind);
    const bInfo = GATHER_INFO[kind];
    const before = countItem(P.inv, bInfo.item);
    let felled = false;
    for (let k = 0; k < bInfo.hits; k++) {
      const r = applyGather(P, spot!.cell);
      assert.equal(r.status, 'done', `${kind} 도끼질 ${k + 1}번째가 되어야 함`);
      if (r.status === 'done') felled = r.finished;
    }
    assert.ok(felled, `${kind}는 ${bInfo.hits}번 찍으면 쓰러져야 함`);
    assert.equal(countItem(P.inv, bInfo.item), before + bInfo.n, `${kind} 통나무가 나와야 함`);
    assert.equal(isDepleted(big.key), true, `${kind} 그루터기가 남아야 함`);
    assert.equal(pass(...([spot!.cell % W, Math.floor(spot!.cell / W)] as [number, number])), false, '큰 나무 그루터기도 지나갈 수 없어야 함');
  }
  // 남서 큰 단풍나무(1배): 모든 maple이 24×28 또는 24×36이고 밑동(base)과 인접한 지나가는 칸이 있어 모두 벨 수 있어야 함
  const allMaples = BIG_TREES.filter((t) => t.kind === 'maple');
  assert.ok(allMaples.length > 0, '남서 큰 단풍나무가 있어야 함');
  for (const m of allMaples) {
    assert.ok((m.w === 24 && m.h === 28) || (m.w === 24 && m.h === 36), `단풍나무 #${m.id} 그림 크기 ${m.w}×${m.h}는 24×28 또는 24×36이어야 함`);
    assert.ok(m.base, `단풍나무 #${m.id}는 밑동(base)이 있어야 함`);
    let reachable = false;
    for (let y = m.base!.y; y < m.base!.y + m.base!.h; y++) for (let x = m.base!.x; x < m.base!.x + m.base!.w; x++) {
      const target = gatherTargetAt(I(x, y));
      if (target?.kind === 'maple' && [[0, 1], [0, -1], [-1, 0], [1, 0]].some(([dx, dy]) => pass(x + dx, y + dy))) {
        reachable = true;
      }
    }
    assert.ok(reachable, `단풍나무 #${m.id} 밑동에 닿는 지나가는 칸과 maple 채집 대상이 있어야 함`);
  }

  // 목수에게 통나무를 팔면 값만큼 돈이 들어오고 목수네 돈이 준다
  const value = Object.entries(LOG_PRICES).reduce((sum, [id, p]) => sum + countItem(P.inv, id) * p, 0);
  assert.ok(value > 0);
  carp.home.money = 10000;
  const money0 = G.money;
  assert.equal(sellGathered(P, carp, LOG_PRICES, '통나무').ok, true, '목수에게 통나무를 팔 수 있어야 함');
  assert.equal(G.money, money0 + value, '통나무 값만큼 돈이 들어와야 함');
  assert.equal(carp.home.money, 10000 - value, '통나무 값은 목수 집에서 나가야 함');
  assert.equal(sellGathered(P, carp, LOG_PRICES, '통나무').ok, false, '판 뒤에는 팔 통나무가 없어야 함');

  // 광맥: 지역마다 그 지역 광석 하나(바이킹 철·요정 주석·남서 구리·남동 석탄). 곡괭이로 캐고, 광석을 판다
  const smith = G.npcs.find((n) => n.job === '대장장이' && !n.dead)!;
  assert.ok(smith, '대장장이가 있어야 함');
  for (const ore of ['iron', 'tin', 'copper', 'coal'] as const) assert.ok(ORE_NODES.filter((o) => o.ore === ore).length >= 8, `${ore} 광맥이 8곳 넘게 있어야 함`);
  const node = ORE_NODES.find((o) => [[0, 1], [-1, 0], [1, 0], [0, -1]].some(([dx, dy]) => pass(o.x + dx, o.y + dy)))!;
  const nCell = I(node.x, node.y);
  assert.equal(pass(node.x, node.y), false, '광맥 칸은 지나갈 수 없어야 함');
  const [ox, oy] = [[0, 1], [-1, 0], [1, 0], [0, -1]].find(([dx, dy]) => pass(node.x + dx, node.y + dy))!;
  P.x = node.x + ox;
  P.y = node.y + oy;
  P.facing = [-ox, -oy];
  P.stamina = 100;
  P.inv = P.inv.filter((it) => it.id !== 'pickaxe' && !ORE_PRICES[it.id]);
  assert.equal(applyGather(P, nCell).status, 'failed', '곡괭이 없이는 광석을 못 캐야 함');
  G.money = 100;
  addItem(P.inv, 'pickaxe');
  holdTool('pickaxe'); // 곡괭이를 손에 들어야 캔다
  const oInfo = GATHER_INFO[node.ore];
  let mined = false;
  for (let k = 0; k < oInfo.hits; k++) {
    const r = applyGather(P, nCell);
    assert.equal(r.status, 'done', `곡괭이질 ${k + 1}번째가 되어야 함`);
    if (r.status === 'done') mined = r.finished;
  }
  assert.ok(mined, '정해진 횟수를 치면 광맥이 쪼개져야 함');
  assert.equal(countItem(P.inv, oInfo.item), oInfo.n, '그 지역 광석이 나와야 함');
  assert.equal(isDepleted(nCell), true, '다 캔 광맥은 빈 바위로 남아야 함');
  assert.equal(applyGather(P, nCell).status, 'failed', '빈 바위는 다시 캘 수 없어야 함');
  saveGame();
  loadGame();
  assert.equal(isDepleted(nCell), true, '불러오기 뒤에도 빈 바위여야 함');
  G.mins += oInfo.regrow * 1440;
  regrowGathered();
  assert.equal(isDepleted(nCell), false, '날이 차면 광맥이 다시 드러나야 함');
  smith.home.money = 10000;
  const m0 = G.money;
  assert.equal(sellGathered(P, smith, ORE_PRICES, '광석').ok, true, '대장장이에게 광석을 팔 수 있어야 함');
  assert.equal(G.money, m0 + oInfo.n * ORE_PRICES[oInfo.item], '광석 값만큼 돈이 들어와야 함');

  // 약초: 지역마다 하나(바이킹 사리풀·요정 버섯·남서 양귀비·남동 만드라고라). 맨손으로 한 번에 뽑고, 칸을 막지 않고, 겨울엔 시든다. 의원이 사 준다
  for (const herb of ['henbane', 'mushroom', 'belladonna', 'poppy', 'mandrake'] as const) assert.ok(HERB_NODES.filter((h) => h.herb === herb).length >= 8, `${herb} 약초가 8포기 넘게 있어야 함`);
  const herb = HERB_NODES.find((h) => pass(h.x, h.y) && [[0, 1], [-1, 0], [1, 0], [0, -1]].some(([dx, dy]) => pass(h.x + dx, h.y + dy)))!;
  assert.ok(herb, '약초 칸은 지나갈 수 있어야 함');
  const hCell = I(herb.x, herb.y);
  const [hx, hy] = [[0, 1], [-1, 0], [1, 0], [0, -1]].find(([dx, dy]) => pass(herb.x + dx, herb.y + dy))!;
  P.x = herb.x + hx;
  P.y = herb.y + hy;
  P.facing = [-hx, -hy];
  P.stamina = 100;
  const mins0 = G.mins; // 철을 옮겨 본 뒤 되돌린다
  for (let k = 0; k < 4 && herbsWithered(); k++) G.mins += 30 * 1440;
  assert.equal(herbsWithered(), false, '겨울이 아닌 철을 찾아야 함');
  delete G.depleted[hCell];
  const hInfo = GATHER_INFO[herb.herb];
  const h0 = countItem(P.inv, hInfo.item);
  const picked = applyGather(P, hCell);
  assert.ok(picked.status === 'done' && picked.finished, '약초는 도구 없이 한 번에 뽑혀야 함');
  assert.equal(countItem(P.inv, hInfo.item), h0 + hInfo.n, '그 지역 약초가 나와야 함');
  assert.equal(applyGather(P, hCell).status, 'failed', '뜯은 자리는 다시 뜯을 수 없어야 함');
  G.mins += hInfo.regrow * 1440;
  regrowGathered();
  for (let k = 0; k < 4 && !herbsWithered(); k++) G.mins += 30 * 1440;
  assert.equal(applyGather(P, hCell).status, 'failed', '겨울에는 약초가 시들어 뜯을 수 없어야 함');
  const doctor = G.npcs.find((n) => n.job === '의원' && !n.dead)!;
  assert.ok(doctor, '의원이 있어야 함');
  doctor.home.money = 10000;
  const m1 = G.money;
  assert.equal(sellGathered(P, doctor, HERB_PRICES, '약초').ok, true, '의원에게 약초를 팔 수 있어야 함');
  assert.equal(G.money, m1 + (h0 + hInfo.n) * HERB_PRICES[hInfo.item], '약초 값만큼 돈이 들어와야 함');
  G.mins = mins0;
  delete G.depleted[hCell];

  // 꽃: 지역마다 하나(바이킹 수레국화·요정 패랭이꽃·남서 금잔화·남동 들장미). 맨손으로 꺾고 선물로 준다. 좋아하는 꽃은 더 반긴다
  for (const fl of ['cornflower', 'pink', 'marigold', 'briar'] as const) assert.ok(FLOWER_NODES.filter((f) => f.flower === fl).length >= 8, `${fl} 꽃 덤불이 8곳 넘게 있어야 함`);
  const bush = FLOWER_NODES.find((f) => pass(f.x, f.y) && [[0, 1], [-1, 0], [1, 0], [0, -1]].some(([dx, dy]) => pass(f.x + dx, f.y + dy)))!;
  assert.ok(bush, '꽃 덤불 칸은 지나갈 수 있어야 함');
  const fCell = I(bush.x, bush.y);
  const [fx, fy] = [[0, 1], [-1, 0], [1, 0], [0, -1]].find(([dx, dy]) => pass(bush.x + dx, bush.y + dy))!;
  P.x = bush.x + fx;
  P.y = bush.y + fy;
  P.facing = [-fx, -fy];
  P.stamina = 100;
  for (let k = 0; k < 4 && herbsWithered(); k++) G.mins += 30 * 1440;
  delete G.depleted[fCell];
  const fInfo = GATHER_INFO[bush.flower];
  const f0 = countItem(P.inv, fInfo.item);
  const cut = applyGather(P, fCell);
  assert.ok(cut.status === 'done' && cut.finished, '꽃은 도구 없이 한 번에 꺾여야 함');
  assert.equal(countItem(P.inv, fInfo.item), f0 + fInfo.n, '그 지역 꽃이 나와야 함');
  assert.equal(applyGather(P, fCell).status, 'failed', '꺾은 덤불은 다시 꺾을 수 없어야 함');
  // 이 꽃을 좋아하는 사람과 그렇지 않은 사람에게 하나씩 준다
  const fan = G.npcs.find((n) => !n.dead && n.home && tasteOf(n).flower === fInfo.item && canGiftToday(n))!;
  const plain = G.npcs.find((n) => !n.dead && n.home && n !== fan && tasteOf(n).flower !== fInfo.item && canGiftToday(n))!;
  assert.ok(fan && plain, '꽃을 좋아하는 사람과 아닌 사람이 있어야 함');
  const b1 = fan.bond ?? 0, b2 = plain.bond ?? 0;
  assert.ok(giveGift(fan, fInfo.item), '꽃을 선물할 수 있어야 함');
  assert.ok(giveGift(plain, fInfo.item), '다른 사람에게도 꽃을 줄 수 있어야 함');
  assert.ok((fan.bond ?? 0) - b1 > (plain.bond ?? 0) - b2, '좋아하는 꽃을 받은 사람이 더 반겨야 함');
  assert.equal(fan.home!.goods?.[fInfo.item], undefined, '꽃은 그 집 재고에 들지 않아야 함');
  G.mins = mins0;
  delete G.depleted[fCell];

  // 성 안(104..199 × 76..165)에도 나무·약초·꽃이 조금씩 있다 (스타듀밸리 마을처럼 가까이서 줍는 몫)
  const inWalls = (p: { x: number; y: number }) => p.x >= 104 && p.x < 200 && p.y >= 76 && p.y < 166;
  assert.ok(LOGGING_TREES.filter(inWalls).length >= 4, '성 안에 벨 나무가 있어야 함');
  assert.ok(HERB_NODES.filter(inWalls).length >= 6, '성 안에 약초가 있어야 함');
  assert.equal(new Set(FLOWER_NODES.filter(inWalls).map((f) => f.flower)).size, 4, '성 안에는 네 색 꽃이 모두 있어야 함');

  // 섬유 식물: 바이킹 아마·대마, 요정 모시풀, 남서 목화, 남동 용설란. 맨손으로 뜯고 재봉사가 사 준다
  for (const fb of ['linen', 'hemp', 'ramie', 'cotton', 'agave'] as const) assert.ok(FIBER_NODES.filter((f) => f.fiber === fb).length >= 6, `${fb} 섬유 식물이 6포기 넘게 있어야 함`);
  const plant = FIBER_NODES.find((f) => pass(f.x, f.y) && [[0, 1], [-1, 0], [1, 0], [0, -1]].some(([dx, dy]) => pass(f.x + dx, f.y + dy)))!;
  assert.ok(plant, '섬유 식물 칸은 지나갈 수 있어야 함');
  const pCell = I(plant.x, plant.y);
  const [px, py] = [[0, 1], [-1, 0], [1, 0], [0, -1]].find(([dx, dy]) => pass(plant.x + dx, plant.y + dy))!;
  P.x = plant.x + px;
  P.y = plant.y + py;
  P.facing = [-px, -py];
  P.stamina = 100;
  for (let k = 0; k < 4 && herbsWithered(); k++) G.mins += 30 * 1440;
  delete G.depleted[pCell];
  const pInfo = GATHER_INFO[plant.fiber];
  P.inv = P.inv.filter((it) => !FIBER_PRICES[it.id]);
  const torn = applyGather(P, pCell);
  assert.ok(torn.status === 'done' && torn.finished, '섬유 식물은 도구 없이 한 번에 뜯겨야 함');
  assert.equal(countItem(P.inv, pInfo.item), pInfo.n, '그 지역 섬유가 나와야 함');
  assert.equal(applyGather(P, pCell).status, 'failed', '뜯은 자리는 다시 뜯을 수 없어야 함');
  const tailor = G.npcs.find((n) => n.job === '재봉사' && !n.dead)!;
  assert.ok(tailor, '재봉사가 있어야 함');
  tailor.home.money = 10000;
  const m2 = G.money;
  assert.equal(sellGathered(P, tailor, FIBER_PRICES, '섬유').ok, true, '재봉사에게 섬유를 팔 수 있어야 함');
  assert.equal(G.money, m2 + pInfo.n * FIBER_PRICES[pInfo.item], '섬유 값만큼 돈이 들어와야 함');
  G.mins = mins0;
  delete G.depleted[pCell];

  // 장인 대화와 같은 매입표로 팔면 각 재료가 해당 장인의 집 곳간에 쌓인다.
  const sales = [
    [carp, CARPENTER_BUYS, '나무나 돌', { logOak: 2, wood: 3, stone: 4 }],
    [smith, ORE_PRICES, '광석', { oreIron: 2 }],
    [doctor, HERB_PRICES, '약초', { herbHenbane: 3 }],
    [tailor, TAILOR_BUYS, '섬유', { fiberLinen: 2, fiberGrass: 3 }],
  ] as const;
  for (const [artisan, prices, what, materials] of sales) {
    const home = artisan.home;
    const expectedGoods = { ...home.goods };
    let value = 0;
    for (const [id, qty] of Object.entries(materials)) {
      assert.ok(addItem(P.inv, id, qty));
      const carried = countItem(P.inv, id);
      expectedGoods[id] = (expectedGoods[id] ?? 0) + carried;
      value += carried * prices[id];
    }
    const wallet = G.money;
    const savings = home.money;
    assert.ok(sellGathered(P, artisan, prices, what).ok);
    assert.deepEqual(home.goods, expectedGoods, `${artisan.job} 집 곳간에 판 재료만 늘어야 함`);
    assert.equal(G.money, wallet + value);
    assert.equal(home.money, savings - value);
    for (const id of Object.keys(materials)) assert.equal(countItem(P.inv, id), 0);
  }

  assert.ok(addItem(P.inv, 'wood', 5));
  const partialWallet = G.money;
  const partialGoods = { ...carp.home.goods };
  const partialPay = 2 * CARPENTER_BUYS.wood;
  carp.home.money = partialPay;
  assert.ok(sellGathered(P, carp, CARPENTER_BUYS, '나무나 돌').ok);
  assert.equal(countItem(P.inv, 'wood'), 3, '목수네 돈이 모자라 못 판 잡목은 가방에 남아야 함');
  assert.deepEqual(carp.home.goods, { ...partialGoods, wood: partialGoods.wood + 2 }, '팔린 두 개만 곳간에 더해져야 함');
  assert.equal(G.money, partialWallet + partialPay);
  assert.equal(carp.home.money, 0);

  const storedGoods = sales.map(([artisan]) => ({ houseIdx: B.indexOf(artisan.home), goods: { ...artisan.home.goods } }));
  saveGame();
  for (const { houseIdx } of storedGoods) B[houseIdx].goods = {};
  loadGame();
  for (const { houseIdx, goods } of storedGoods) {
    assert.deepEqual(B[houseIdx].goods, goods, '불러오기 뒤에도 장인 집 곳간에 판 재료가 남아야 함');
  }
}
// 두 칸짜리 집 실내(MC_L, 17×17, 출구 11,15): 윗방↔아랫방 문은 문틀 안쪽 한 칸(4열·11열)만 지나고, 옆 베이지 벽(3열·12열)은 밟지 못한다
{
  const mcl = B.filter((b) => b.warp && b.warp.w === 17 && b.warp.h === 17 && b.warp.exit[0] - b.warp.x === 11 && b.warp.exit[1] - b.warp.y === 15);
  assert.ok(mcl.length > 0, '두 칸짜리 집 실내가 있어야 함');
  for (const b of mcl) {
    const { x: ox, y: oy } = b.warp!;
    for (let y = oy + 8; y <= oy + 10; y++) {
      assert.equal(pass(ox + 4, y) && pass(ox + 11, y), true, `${b.name} 안쪽 문은 지나갈 수 있어야 함`);
      assert.equal(pass(ox + 3, y) || pass(ox + 12, y), false, `${b.name} 문 옆 벽은 밟을 수 없어야 함`);
    }
    for (const [x, y] of [[7, 4], [8, 4], [7, 6], [8, 6], [7, 7], [8, 7]]) assert.equal(pass(ox + x, oy + y), false, `${b.name} 벽난로·탁자 칸은 밟을 수 없어야 함`);
  }
}
assert.equal(careAnimalByPlayer(testHen), true, '가축 쓰다듬기·먹이 주기가 동작해야 함');
const soldCow = sellLivestockFromHouse(P.home, 'cow', innH, true);
assert.equal(soldCow, true, '가축을 시장에 다시 팔 수 있어야 함');
addAnimalToHouse(P.home, 'chicken', false);

// 같은 종류 한 쌍 이상일 때 번식 동작 확인 (기르던 닭 짝 + 돌봄)
addAnimalToHouse(P.home, 'chicken', false);
const hensBefore = G.animals.filter((a) => a.homeIdx === P.home.id && a.kind === 'chicken').length;
let bred = false;
for (let tries = 0; tries < 25 && !bred; tries++) {
  G.mins += 1440;
  for (const a of G.animals) if (a.homeIdx === P.home.id && a.kind === 'chicken') a.fedDay = Math.floor(G.mins / 1440);
  stepAnimalsMorning();
  if (G.animals.filter((a) => a.homeIdx === P.home.id && a.kind === 'chicken').length > hensBefore) bred = true;
}
assert.equal(bred, true, '암수 짝이 있는 가축은 아침에 번식해 마릿수가 늘어야 함');

// 37. 비살상 제압·포박·비누 유물 & 생포 후 처분 선택 (돈만 챙기기 / 경비 초소 현상금 / 떠나기)
initVillage();
P.gone = false;
P.soap = 1;
P.rubberBand = 1;
equipRelic('soap');
equipRelic('rubberBand');
const capBandit = {
  kind: 'wandbandit' as const,
  name: '우두머리 도적',
  x: P.x + 1,
  y: P.y,
  hp: 3,
  max: 12,
  armor: 1,
  dmg: 3,
  hit: 0.6,
  sleep: 0,
  aggr: true,
  sight: 8,
  desc: '생포 테스트 도적',
  charges: 2,
};
attachBanditLife(capBandit);
assert.ok(capBandit.tr && typeof capBandit.tr.자기보호 === 'number', '도적에게 6성향(Foe.tr)이 부여되어야 함');
G.foes.push(capBandit);
// 여기부터 들개까지는 지도 전투의 생포·협상·먹이 기능을 시험한다. 혼자 덤빈 도적·곰은 대치 전투로 넘어가므로 지도 전투로 고정한다
setDuelKinds(['forestKing']);
startCombat([capBandit], '선제공격');
assert.ok(CB);
const pcAtks = attacksOf(CB.pc);
const gentleAtk = pcAtks.find((a) => a.n === '힘 조절')!;
const soapAtk = pcAtks.find((a) => a.n.startsWith('비누 씻기'))!;
const bandAtk = pcAtks.find((a) => a.n.startsWith('고무줄 포박'))!;
assert.ok(gentleAtk && soapAtk && bandAtk, '전투 중 힘 조절·비누 씻기·고무줄 포박 행동이 모두 열려야 함');
const bFighter = CB.fighters.find((f) => f.ref === capBandit)!;
// 힘 조절로 HP 1에서 멈춰 기절 제압되는지 검증
hit(CB.pc, { ...gentleAtk, dmg: [10, 10], acc: 999 }, bFighter);
assert.equal(capBandit.hp, 1, '힘 조절 타격은 체력 1에서 멈춰야 함');
assert.equal(bFighter.status.subdued, true, '비살상 타격 후 기절(subdued) 상태가 되어야 함');
assert.equal(checkEnd(), true, '모든 적이 제압되면 살생 없이 전투가 끝나야 함');
assert.equal(CB, null);
// 직후 생포 선택지 ② 경비 초소 인계로 현상금 45닢 수령 확인
const moneyBeforeBounty = G.money;
drainDialog('2');
assert.equal(G.money, moneyBeforeBounty + 45, '지팡이 도적 경비 초소 인계 시 현상금 45닢을 받아야 함');
assert.equal(G.foes.includes(capBandit), false, '인계한 도적은 필드에서 정리되어야 함');

// 고무줄 포박 · 힘 씻는 비누 직접 적용 검증
const bindBandit = { ...capBandit, kind: 'bandit' as const, name: '졸개 도적', hp: 10, max: 10, charges: 0, life: undefined, tr: undefined };
attachBanditLife(bindBandit);
G.foes.push(bindBandit);
startCombat([bindBandit], '선제공격');
assert.ok(CB);
const b2 = CB.fighters.find((f) => f.ref === bindBandit)!;
hit(CB.pc, { ...bandAtk, acc: 999 }, b2);
assert.equal(b2.status.bound, 4, '고무줄 포박 시 결박 턴이 적용되어야 함');
assert.equal(checkEnd(), true, '결박만으로도 인간 적 전투가 종료되어야 함');
drainDialog('3'); // ③ 그대로 두고 떠나기
assert.equal(G.foes.includes(bindBandit), true, '그대로 두고 떠나기를 고르면 도적이 수면/제압 상태로 남음');
assert.ok(bindBandit.sleep >= 40 && (bindBandit.calmUntil ?? 0) > G.mins);
G.foes = G.foes.filter((f) => f !== bindBandit);

// 38. 대화 · 설득 · 거래 (6성향 협상 루트)
const negBandit = {
  kind: 'bandit' as const,
  name: '겁쟁이 도적',
  x: P.x + 1,
  y: P.y,
  hp: 5,
  max: 12,
  armor: 0,
  dmg: 3,
  hit: 0.5,
  sleep: 0,
  aggr: true,
  sight: 8,
  desc: '협상 테스트 도적',
  tr: { 연방신뢰: 10, 인정: 50, 자기보호: 80, 야망: 60, 의리: 40, 사교성: 50 },
};
G.foes.push(negBandit);
startCombat([negBandit], '발견');
assert.ok(CB);
assert.ok(playerSelfActions().some((a) => a.id === 'talk'), '인간 적 앞에서 전투 [말 걸기] 행동이 노출되어야 함');
const nF = CB.fighters.find((f) => f.ref === negBandit)!;
assert.equal(surrenderChance(nF), 1, '체력 절반 이하 + 자기보호 높은 적은 항복 설득 100%여야 함');
assert.equal(negotiateSurrender(nF), true);
assert.equal(CB, null, '항복이 성사되면 전투가 끝나야 함');
assert.equal(attitudeOf(negBandit), '중립', '항복한 도적은 더 이상 적대하지 않아야 함');

// 닢 거래 + 음식 건네기 + 인연 NPC 설득
G.money = 100;
const greedyBandit = { ...negBandit, name: '욕심쟁이 도적', hp: 12, max: 12, calmUntil: undefined, tr: { 연방신뢰: 10, 인정: 40, 자기보호: 20, 야망: 40, 의리: 30, 사교성: 40 } };
G.foes.push(greedyBandit);
startCombat([greedyBandit], '발견');
const gF = CB!.fighters.find((f) => f.ref === greedyBandit)!;
assert.equal(negotiateBribeSilver(gF), true);
assert.ok(G.money < 100 && CB === null, '돈 거래로 도적을 물러나게 할 수 있어야 함');

addItem(P.inv, 'bread', 1);
const hungryBandit = { ...greedyBandit, name: '배고픈 도적', calmUntil: undefined };
G.foes.push(hungryBandit);
startCombat([hungryBandit], '발견');
const hF = CB!.fighters.find((f) => f.ref === hungryBandit)!;
assert.equal(negotiateBribeFood(hF, 'bread'), true);
assert.equal(countItem(P.inv, 'bread'), 0, '음식 거래 시 음식 1개가 소비되어야 함');
assert.equal(CB, null);

const friendGuard = G.npcs.find((n) => n.job === '경비병')!;
friendGuard.bond = 30;
friendGuard.attitude = '적대';
startCombat([friendGuard], '대화');
const fgF = CB!.fighters.find((f) => f.ref === friendGuard)!;
assert.equal(negotiateBond(fgF), true, '인연이 높은 NPC는 설득으로 무기를 거두어야 함');
assert.equal(friendGuard.attitude, '중립');
assert.equal(CB, null);

// 39. 먹이 투척 & 위협 추방 (야생동물 공존 루트)
const torchBuy = buySupply(P, STORE_SUPPLIES[0], 1);
assert.equal(torchBuy.ok, true, '잡화점에서 횃불을 살 수 있어야 함');
assert.ok(countItem(P.inv, 'torch') >= 1);
addItem(P.inv, 'meat', 1);
const bearFoe = makeBear(P.x + 1, P.y);
G.foes.push(bearFoe);
startCombat([bearFoe], '발견');
assert.ok(playerSelfActions().some((a) => a.id === 'feed') && playerSelfActions().some((a) => a.id === 'scare'), '야생동물 전투에서 먹이 투척과 위협 추방이 열려야 함');
const bAnimal = CB!.fighters.find((f) => f.ref === bearFoe)!;
assert.equal(throwFoodAtWildlife(bAnimal, 'meat'), true, '고기를 던져 곰의 시선을 돌려 이탈할 수 있어야 함');
assert.equal(CB, null);
assert.equal(attitudeOf(bearFoe), '중립', '먹이를 먹은 야생동물은 일정 시간 중립이 되어야 함');

const dogFoe = { kind: 'dog' as const, name: '들개', x: P.x + 1, y: P.y, hp: 5, max: 5, armor: 0, dmg: 2, hit: 0.6, sleep: 0, aggr: true, sight: 8, desc: '들개 테스트' };
G.foes.push(dogFoe);
startCombat([dogFoe], '발견');
const dAnimal = CB!.fighters.find((f) => f.ref === dogFoe)!;
let scared = false;
for (let k = 0; k < 5 && !scared && CB; k++) {
  if (scareWildlife(dAnimal, 'torch')) scared = true;
}
assert.equal(scared, true, '횃불로 위협해 들개를 도망치게 할 수 있어야 함');
assert.equal(dogFoe.fleeing, true);
assert.equal(CB, null);
setDuelKinds(null);

// 40. Web Audio API 16종 효과음 무음 토글 및 헤드리스 안전 호출
const sfxAll: SfxId[] = [
  'click', 'panel_open', 'blip', 'coin',
  'step', 'hoe', 'water', 'harvest', 'door',
  'hit_blunt', 'hit_slash', 'bow', 'hurt',
  'transform', 'twist_roar', 'relic_use',
];
const mute0 = isSfxMuted();
for (const id of sfxAll) playSfx(id);
playDialogueBlips(30);
assert.equal(toggleSfx(), !mute0, '효과음 음소거 토글이 반영되어야 함');
assert.equal(toggleSfx(), mute0);

// 41. UI 스타일·에셋 정의(Grim/Classic/MockUp3/체력바/지갑) & NPC·적 감정·행동 말풍선
const assetsRaw = JSON.parse(readFileSync('assets.json', 'utf8')) as {
  sprites: Record<string, { image: string; rect: number[] }>;
  world: Record<string, { out: string }>;
};
assert.equal(assetsRaw.sprites.hpFillRed.image, 'grim', '머리 위 빨간 체력바는 원래 grim 시트여야 함');
assert.equal(assetsRaw.sprites.hpFillGreen.image, 'grim', '머리 위 초록 체력바는 원래 grim 시트여야 함');
assert.deepEqual(assetsRaw.sprites.iconPurse.rect, [496, 24, 8, 8], '돈 주머니 아이콘 좌표가 빈 칸이 아니어야 함');
assert.ok(assetsRaw.sprites.grimPanel && assetsRaw.sprites.classicPanel && assetsRaw.sprites.scrollVert && assetsRaw.sprites.selectGreen && assetsRaw.sprites.hotbarPanel && assetsRaw.sprites.hotbarSlot, '다크/양피지/두루마리/초록 선택틀/핫바 정의가 있어야 함');
assert.deepEqual(assetsRaw.sprites.minimapFrame.rect, [560, 160, 48, 48], '미니맵 프레임이 둥근 팔각 나무 액자여야 함');
assert.deepEqual(assetsRaw.sprites.scrollVert.rect, [864, 48, 16, 48], '오른쪽 하단 독이 말린 세로 양피지 두루마리여야 함');
assert.ok(existsSync('public/assets/minifantasy/world/bubble.png') && existsSync('public/assets/minifantasy/world/emotions.png'), '감정 말풍선 시트가 복사되어 있어야 함');

const bubbleNpc = G.npcs[0];
const origBState = { key: bubbleNpc.key, alarm: bubbleNpc.alarm, speech: bubbleNpc.speech, trauma: bubbleNpc.trauma, att: bubbleNpc.attitude, path: [...bubbleNpc.path] };
bubbleNpc.speech = undefined;
bubbleNpc.alarm = 'foe';
assert.deepEqual(npcBubbleOf(bubbleNpc, G.mins), { kind: 'emotion', emotion: 'shock', tag: '비상!' }, '적 목격 비상 시 놀람 말풍선');
for (const [k, [row, col]] of Object.entries(EMOTION_COORDS)) assert.ok(row < 6 && col < 9, `표정 ${k}: [행, 열]이 시트(세로 6 × 가로 9) 안이다`);
assert.deepEqual(EMOTION_COORDS.sad, [2, 0], '슬픔은 셋째 줄 첫 칸(처진 눈썹)이다');
const soloAlarm = { ...bubbleNpc, alarm: null, key: 'idle', speech: { kind: 'alarm' as const, text: '저기 봐!', at: G.mins, until: G.mins + 2 } };
assert.equal(npcBubbleOf(soloAlarm, G.mins - 1), null, '외침 시작 전에는 놀람 그림이 없다');
assert.deepEqual(npcBubbleOf(soloAlarm, G.mins), { kind: 'emotion', emotion: 'shock', tag: '비상!' }, '혼자 외칠 때도 놀람 그림이 뜬다');
assert.equal(npcBubbleOf(soloAlarm, G.mins + 2), null, '외침이 끝나면 놀람 그림도 숨긴다');
bubbleNpc.alarm = null;
bubbleNpc.key = 'f1';
bubbleNpc.path = [];
bubbleNpc.attitude = '중립';
bubbleNpc.trauma = 0;
assert.equal(npcBubbleOf(bubbleNpc, G.mins), null, '평소 특이사항 없는 일과 중엔 불필요한 말풍선을 띄우지 않아야 함');
for (const k of ['depot', 'round']) {
  bubbleNpc.key = k;
  assert.equal(npcBubbleOf(bubbleNpc, G.mins), null, '보온석 관리인 순회(' + k + ')에는 불꽃 말풍선을 띄우지 않아야 함');
}
{ // 바라보는 방향 값이 2 이상이어도 농사 칸은 바로 앞 한 칸이다
  const keepFacing = P.facing;
  P.facing = [2, -3];
  assert.equal(farmTarget(P), I(P.x + 1, P.y - 1), '농사 칸은 바로 앞 한 칸이어야 함');
  P.facing = [0, 1];
  assert.equal(farmTarget(P), I(P.x, P.y + 1), '아래를 보면 바로 아래 칸');
  P.facing = keepFacing;
}
Object.assign(bubbleNpc, origBState);

const bubbleBear = makeBear(P.x + 2, P.y);
assert.equal(foeBubbleOf(bubbleBear, G.mins), null, '동물 위에는 말풍선 상자를 띄우지 않아야 함');
const bubbleBandit = { ...bubbleBear, kind: 'bandit' as const, name: '도적', provoked: true };
assert.deepEqual(foeBubbleOf(bubbleBandit, G.mins), { kind: 'emotion', emotion: 'angry', tag: '다툼!' }, '자극받은 인간 적은 분노 말풍선');
bubbleBandit.fleeing = true;
assert.deepEqual(foeBubbleOf(bubbleBandit, G.mins), { kind: 'emotion', emotion: 'fear', tag: '겁먹음' }, '도망치는 인간 적은 두려움 말풍선');
bubbleBandit.fleeing = false;
bubbleBandit.calmUntil = G.mins + 30;
assert.deepEqual(foeBubbleOf(bubbleBandit, G.mins), { kind: 'emotion', emotion: 'love', tag: '호감' }, '협상으로 진정된 적은 호감 말풍선');

// 42. 1단계 창발: 원한 NPC 대면 시비/난투 · 구경꾼 편들기 · 여관 표적 난동 · 말풍선
initVillage();
ensureLifeRecords();
const dNpcs = G.npcs.filter((n) => n.job !== '아이' && n.job !== '현자' && !n.outsider);
const dA = dNpcs[0];
const dB = dNpcs.find((n) => n.home !== dA.home)!;
const dFriend = dNpcs.find((n) => n !== dA && n !== dB && n.home !== dB.home)!;
const dGuard = G.npcs.find((n) => n.job === '경비병') ?? dNpcs[dNpcs.length - 1];
dA.x = TX + 20; dA.y = TY + 20; dB.x = TX + 21; dB.y = TY + 20;
dFriend.x = TX + 22; dFriend.y = TY + 20; dFriend.tr.의리 = 85;
ensureNpcRel(dA, dB.id, dB.name)!.score = -35;
ensureNpcRel(dB, dA.id, dA.name)!.score = -35;
ensureNpcRel(dFriend, dA.id, dA.name)!.score = 55;
ensureNpcRel(dFriend, dB.id, dB.name)!.score = -5;
const [loId, hiId] = dA.id < dB.id ? [dA.id, dB.id] : [dB.id, dA.id];
while (hash01(loId, hiId, G.mins + 101) >= 0.48) G.mins += 20;
const cRes = maybeConflictInEncounter(dA, dB, '장터 앞', dayOf());
assert.ok(cRes === 'quarrel' || cRes === 'brawl', '원한 관계가 대면하면 결정적으로 시비 또는 난투가 벌어져야 함');
assert.equal(dA.dramaState?.kind, cRes, '시비/난투 dramaState가 남아야 함');
assert.equal(dA.speech?.emotion, 'angry', '실제 시비 대사에 화남 그림을 지정한다');
assert.deepEqual(npcBubbleOf(dA, G.mins + 25), { kind: 'emotion', emotion: 'angry', tag: '다툼!' }, '사건 표시가 먼저 끝나도 시비 대사가 유효하면 화남 그림을 쓴다');
dA.speech = undefined;
assert.deepEqual(npcBubbleOf(dA, G.mins), { kind: 'emotion', emotion: 'angry', tag: '다툼!' }, '시비 직후 분노 감정 말풍선이 떠야 함');
const byRes = resolveBystanders(dA, dB, '장터 앞', dayOf(), true);
dGuard.x = TX + 20; dGuard.y = TY + 21; dGuard.key = 'patrol';
const byGuard = resolveBystanders(dA, dB, '장터 앞', dayOf(), true);
assert.ok(byRes.supportersA.length >= 0 && !!byGuard.mediator, '경비병이 곁에 있으면 다툼 중재자로 기록되어야 함');
assert.equal(pickBreakdownTarget(dA, [dFriend, dB]), dB, '여관 난동 표적은 친구보다 원수를 먼저 골라야 함');

// 43. 1단계 창발: 성향 기반 1:1 비밀 누설 (원칙파 밀고 vs 의리파 은폐)
const secHouse = houses.find((h) => !h.visitor && h !== P.home && family(h).length >= 1)!;
const secCulprit = family(secHouse)[0];
const leakSec = createSecret({ kind: 'theftRing', house: secHouse, culprit: secCulprit, lootWhat: '등잔밀' })!;
const speaker = dNpcs.find((n) => n.home !== secHouse && n !== dGuard)!;
const snitch = dNpcs.find((n) => n !== speaker && n.home !== secHouse)!;
const loyalist = dNpcs.find((n) => n !== speaker && n !== snitch && n.home !== secHouse)!;
snitch.tr.연방신뢰 = 80; snitch.tr.의리 = 20;
loyalist.tr.연방신뢰 = 30; loyalist.tr.의리 = 85;
assert.equal(reactToLeakedSecret(loyalist, leakSec, speaker, dayOf()), 'covered', '의리 높은 청자는 비밀을 덮어 주어야 함');
assert.ok(leakSec.status === 'hidden');
assert.equal(reactToLeakedSecret(snitch, leakSec, speaker, dayOf()), 'reported', '연방신뢰 높은 청자는 비밀을 자율 고발해야 함');
assert.equal(leakSec.status, 'reported');
leakSecretToNpc(speaker, loyalist, leakSec, '우물가', dayOf());
assert.equal(speaker.dramaState?.kind, 'leaked');

// 44. 1단계 창발: 목격자 소문 전파 · 야망/원한 왜곡 · 제3자 평판 하락 + 구전 대사
const rWitness = dNpcs[1];
const rAmbitious = dNpcs.find((n) => n !== dA && n !== rWitness && n.home !== dA.home)!;
const rThird = dNpcs.find((n) => n !== dA && n !== rWitness && n !== rAmbitious && n.home !== dA.home)!;
rWitness.x = TX + 30; rWitness.y = TY + 30; rWitness.key = 'noon'; dA.x = TX + 30; dA.y = TY + 30;
rAmbitious.x = TX + 5; rAmbitious.y = TY + 5; rAmbitious.key = 'noon'; rThird.x = TX + 5; rThird.y = TY + 5; rThird.key = 'noon';
rAmbitious.tr.야망 = 85;
const wRumor = emitWitnessedRumor({ x: TX + 30, y: TY + 30, topic: 'brawl', actorId: dA.id, targetId: dB.id, t: `${dA.name}이(가) 멱살을 잡았대.` });
assert.ok(wRumor.heardBy.includes(rWitness.id) && !wRumor.heardBy.includes(rThird.id), '초기 소문은 현장 목격자만 알아야 함');
spreadRumorOnMeet(rWitness, rAmbitious, dayOf());
assert.ok(wRumor.heardBy.includes(rAmbitious.id));
ensureNpcRel(rThird, dA.id, dA.name)!.score = 0;
wRumor.distortion = 2;
spreadRumorOnMeet(rAmbitious, rThird, dayOf());
assert.ok(wRumor.heardBy.includes(rThird.id), '소문이 만남을 타고 전파되어야 함');
assert.ok(getNpcRelScore(rThird, dA.id) < 0, '왜곡(distortion 2) 소문을 들은 제3자는 당사자에 대한 호감이 내려가야 함');
assert.ok(typeof rumorLineForNpc(rThird, dayOf()) === 'string', '들은 소문 구전 대사를 꺼낼 수 있어야 함');
assert.equal(hash01(11, 22, 333), hash01(11, 22, 333), '해시 결정성 확인');

// 45. 호수 생물: 호수 밖으로 못 나오고, 주인공이 물에 들어와야만 싸움이 난다. 헤엄치면 기력이 든다
//     지금 지도(성벽 마을)에는 호수가 없다. 그때는 호수 생물이 하나도 생기지 않고 헤엄 처리도 오류 없이 지나가야 한다
{
  if (CB) endCombat('flee');
  G.paused = false;
  P.form = 'human';
  P.carryCorpse = undefined;
  P.gone = false;
  G.foes = G.foes.filter((f) => !f.aquatic);
  spawnLakeLife(true);
  const lake = G.foes.filter((f) => f.aquatic);
  if (!lakeShoreT.length) {
    assert.equal(lake.length, 0, '호수가 없으면 호수 생물도 생기지 않아야 함');
    stepSwim();
    for (let i = 0; i < 5; i++) spawnLakeLife(false);
    assert.equal(G.foes.filter((f) => f.aquatic).length, 0, '하루 중에도 호수 생물이 생기지 않아야 함');
  } else {
  for (const k of ['shark', 'kraken', 'tentacle', 'frogfolk', 'dolphin', 'otter'] as const) {
    assert.ok(lake.some((f) => f.kind === k), `호수에 ${k}가 있어야 함`);
  }
  assert.ok(lake.some((f) => f.kind === 'tw' && f.mat === '물'), '호수에 물 재질 뒤틀린 자가 있어야 함');
  assert.ok(lake.every((f) => tile[I(f.x, f.y)] === LAKE), '호수 생물은 모두 호수 칸에 있어야 함');

  // 주인공이 물가에 서 있으면: 사나운 것도 덤비지 않고, 아무리 돌아도 호수를 벗어나지 않는다
  const [sx, sy] = lakeShoreT.find(([x, y]) => !G.foes.some((f) => f.x === x && f.y === y))!;
  P.x = sx;
  P.y = sy;
  const shark = lake.find((f) => f.kind === 'shark')!;
  assert.equal(attitudeOf(shark), '중립', '주인공이 물 밖에 있으면 상어는 덤비지 않아야 함');
  assert.equal(attitudeOf(lake.find((f) => f.kind === 'dolphin')!), '우호', '돌고래는 우호');
  assert.equal(walkable(shark, sx, sy), false, '호수 생물은 전투 중에도 뭍 칸을 밟지 못해야 함');
  for (let i = 0; i < 300; i++) {
    G.tick++;
    for (const f of G.foes.slice()) if (f.aquatic) updateAquatic(f, G.tick);
  }
  assert.equal(CB, null, '물가에 서 있으면 호수 생물과 싸움이 나지 않아야 함');
  assert.ok(G.foes.filter((f) => f.aquatic).every((f) => tile[I(f.x, f.y)] === LAKE), '돌아다녀도 호수 칸을 벗어나지 않아야 함');

  // 물로 걸어 들어가면 헤엄친다 (사나운 것은 잠시 치워 두고 확인)
  const saved = G.foes;
  G.foes = G.foes.filter((f) => !f.aquatic);
  const into = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => tile[I(sx + dx, sy + dy)] === LAKE)!;
  awaitWaitForMoveReset();
  move(into[0], into[1]);
  assert.equal(tile[I(P.x, P.y)], LAKE, '주인공은 호수에 헤엄쳐 들어갈 수 있어야 함');
  assert.equal(attitudeOf(shark), '적대', '물에 들어오면 상어가 덤벼야 함');
  P.stamina = 30;
  for (let i = 0; i < 10; i++) {
    G.tick++;
    stepSwim();
  }
  assert.ok(P.stamina < 30, '헤엄치면 기력이 줄어야 함');
  P.stamina = 1;
  for (let i = 0; i < 4 && tile[I(P.x, P.y)] === LAKE; i++) {
    G.tick++;
    stepSwim();
  }
  assert.ok(tile[I(P.x, P.y)] !== LAKE && pass(P.x, P.y), '기력이 바닥나면 물가로 끌려 나와야 함');
  G.foes = saved;

  // 물속 싸움: 돌고래가 곁에 서고, 마을 사람은 끼어들지 않으며, 활은 쓰지 못한다. 뭍으로 올라서면 끝
  P.stamina = 80;
  const water = lakeShoreT
    .flatMap(([x, y]) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as [number, number][])
    .find(([x, y]) => tile[I(x, y)] === LAKE && !G.foes.some((f) => f.x === x && f.y === y))!;
  P.x = water[0];
  P.y = water[1];
  const shoreNext = lakeShoreT.find(([x, y]) => Math.max(Math.abs(x - P.x), Math.abs(y - P.y)) === 1)!;
  const spot = (avoid: Foe[]) =>
    [[1, 1], [1, -1], [-1, 1], [-1, -1], [2, 0], [0, 2], [-2, 0], [0, -2]]
      .map(([dx, dy]) => [P.x + dx, P.y + dy])
      .find(([x, y]) => tile[I(x, y)] === LAKE && !G.foes.some((f) => !avoid.includes(f) && f.x === x && f.y === y))!;
  const [hx, hy] = spot([shark]);
  shark.x = hx;
  shark.y = hy;
  const dolphin = G.foes.find((f) => f.kind === 'dolphin')!;
  const [dx2, dy2] = spot([dolphin, shark].concat(G.foes.filter((f) => f.x === hx && f.y === hy)));
  dolphin.x = dx2;
  dolphin.y = dy2;
  addItem(P.inv, 'bow', 1);
  // 물속 싸움도 대치 전투로 넘어가지만(아래 '물속 대치'), 여기서는 지도 전투 쪽 물속 규칙을 확인하려고 넘기지 않는다
  setDuelKinds(['forestKing']);
  startCombat([shark], '발견');
  setDuelKinds(null);
  assert.ok(CB, '물속에서 상어와 싸움이 시작되어야 함');
  assert.ok(CB.fighters.some((f) => f.ref === dolphin && f.side === 'p'), '돌고래가 우리 편으로 끼어들어야 함');
  assert.ok(!CB.fighters.some((f) => f.side === 'p' && !f.isP && !f.isFoe), '마을 사람은 물속 싸움에 끼어들지 않아야 함');
  assert.ok(!attacksOf(CB.pc).some((a) => a.n === '활 쏘기'), '헤엄치는 중에는 활을 쏠 수 없어야 함');
  const oldBusy = CB.busy;
  const oldTurn = CB.turn;
  const oldPending = CB.pending;
  const oldDolphinPos = [dolphin.x, dolphin.y] as const;
  CB.busy = true;
  dolphin.x = shark.x + 1; // 차례 시작 때 이동한 두 전투원의 검사 좌표를 구분한다
  combatClick(shark.x, shark.y);
  assert.equal(CB.inspected?.ref, shark, '적 차례에도 적 정보를 고를 수 있다');
  combatClick(dolphin.x, dolphin.y);
  assert.equal(CB.inspected?.ref, dolphin, '같은 편의 정보도 볼 수 있다');
  assert.equal(CB.turn, oldTurn, '전투원을 확인해도 차례가 지나지 않는다');
  assert.equal(CB.pending, oldPending, '전투원을 확인해도 고른 행동이 그대로다');
  CB.busy = oldBusy;
  [dolphin.x, dolphin.y] = oldDolphinPos;
  P.x = shoreNext[0];
  P.y = shoreNext[1];
  assert.equal(checkEnd(), true, '뭍으로 올라서면 물속 것들과의 싸움이 끝나야 함');
  assert.equal(CB, null);
  assert.ok(tile[I(shark.x, shark.y)] === LAKE, '상어는 여전히 호수에 있어야 함');
  removeItem(P.inv, 'bow', 1);

  // 물속 대치: 헤엄치다 상어와 붙으면 땅에서와 똑같이 대치 전투로 넘어간다. 곁의 돌고래는 2번 칸 동료로 선다
  P.x = water[0];
  P.y = water[1];
  [shark.x, shark.y] = spot([shark]);
  [dolphin.x, dolphin.y] = spot([dolphin, shark]);
  G.foes = [shark, dolphin];
  dolphin.hp = dolphin.max;
  const lakeCap: { opts?: DuelOptions; done?: (b: DuelBattle) => void; backdrop?: string } = {};
  setDuelView((o, _w, done) => {
    lakeCap.opts = o;
    lakeCap.done = done;
    return { destroy() {} };
  });
  startCombat([shark], '발견');
  assert.ok(!CB && duelOpen(), '물속에서도 대치 전투로 넘어간다');
  assert.equal(lakeCap.opts?.foe, 'shark');
  const lakeB = newBattle(lakeCap.opts!);
  assert.equal(lakeB.foe.name, '상어');
  assert.ok(lakeB.foe.texts.tells?.dogLunge, '상어는 들개 행동을 쓰되 제 예고 문장을 쓴다');
  {
    // 곁의 돌고래: 2번 칸 동료(물어뜯기·들이받기), 끝나면 다친 만큼 세계 체력이 준다
    assert.equal(lakeCap.opts?.ally, 'dolphin', '돌고래가 2번 칸 동료로 선다');
    assert.equal(lakeB.ally?.name, '돌고래');
    assert.ok(lakeB.allySkills.includes('cleave') && !lakeB.allySkills.includes('bandage'), '돌고래는 물고 들이받기만 한다');
    lakeB.ally!.parts.torso.hp = Math.floor(lakeB.ally!.parts.torso.max / 3);
  }
  const dolphinHp = dolphin.hp;
  lakeB.over = 'fled';
  lakeCap.done!(lakeB);
  assert.ok(dolphin.hp < dolphinHp && dolphin.hp >= 1, '다친 돌고래 체력이 세계로 돌아간다');
  setDuelView(null);
  assert.ok(!duelOpen(), '달아나면 세계로 돌아온다');
  G.paused = false;
  G.paused = false;
  }
}

// 46. 2단계 창발: 왜곡 소문 귀띔 → 출처 역추적(엉뚱한 사람 → 한 칸 더) → 사과 · 질투와 삼각관계 · 구경꾼 대사
{
  initVillage();
  ensureLifeRecords();
  G.mins = dayOf() * 1440 + 10 * 60;
  const ppl = G.npcs.filter((n) => n.life && n.job !== '아이' && n.job !== '현자' && !n.outsider);
  const homesOf = new Set<unknown>();
  const pickNew = () => {
    const n = ppl.find((x) => !homesOf.has(x.home));
    homesOf.add(n!.home);
    return n!;
  };
  const victim = pickNew();
  const twister = pickNew();
  const relay = pickNew();
  const tipster = pickNew();
  const jealousL = pickNew();
  const lover = pickNew();
  const rival = pickNew();
  for (const n of [victim, twister, relay, tipster, jealousL, lover, rival]) n.key = 'noon';
  // 넓은 바깥 한 줄 (9칸이 다 걸을 수 있는 칸)
  let row: [number, number] | undefined;
  for (let y = 120; y < 200 && !row; y++) for (let x = 60; x < 240 && !row; x++) {
    let ok = true;
    for (let k = 0; k < 9 && ok; k++) ok = epass(x + k, y) && bidA[I(x + k, y)] < 0;
    if (ok) row = [x, y];
  }
  assert.ok(row, '시험용 바깥 칸을 찾아야 함');
  const at = (n: Npc, k: number) => { n.x = row![0] + k; n.y = row![1]; n.path = []; };
  const walk = (n: Npc, c: number) => { n.x = c % W; n.y = Math.floor(c / W); };

  // 귀띔: 당사자 친구(tipster)가 relay에게서 들었고, 부풀린 건 twister
  ensureNpcRel(tipster, victim.id, victim.name)!.score = 40;
  victim.tr.자기보호 = 30;
  const r46 = emitWitnessedRumor({ x: 2, y: 2, topic: 'quarrel', actorId: victim.id, t: `${victim.name}이(가) 다퉜대.` });
  r46.distortion = 2;
  r46.distortedBy = twister.id;
  r46.heardBy.push(twister.id, relay.id, tipster.id);
  r46.toldBy = { [relay.id]: twister.id, [tipster.id]: relay.id };
  tipOffDistortedRumors(dayOf());
  assert.equal(r46.traced, true, '왜곡 소문은 당사자와 가까운 사람이 귀띔해야 함');
  assert.ok(victim.confront && [twister.id, relay.id].includes(victim.confront.targetId), '당사자는 출처로 짚은 사람에게 따지러 가야 함');

  // 엉뚱한 사람(relay)을 찾아가면 그 사람이 들은 곳(twister)으로 한 칸 더 거슬러 간다
  victim.confront = { targetId: relay.id, why: 'rumor', rumorId: r46.id, hops: 0, until: G.mins + 300 };
  relay.tr.의리 = 20;
  twister.tr.인정 = 100;
  twister.tr.자기보호 = 0;
  G.mystery = null;
  G.secrets = [];
  at(victim, 0); at(relay, 1);
  assert.equal(stepConfront(victim, walk), true);
  assert.equal(victim.confront?.targetId, twister.id, '억울한 사람은 누구에게서 들었는지 말해 주고, 당사자는 다시 찾아가야 함');
  assert.equal(victim.confront?.hops, 1);
  assert.ok(!twister.thoughts?.some((t) => t.kind === 'remorse' && t.targetId === victim.id), '추궁하기 전에는 짐작만으로 빚을 남기지 않는다');
  assert.ok(getNpcRelScore(relay, victim.id) < 0, '헛소문 퍼뜨린 사람으로 몰린 쪽은 서운해해야 함');

  // 멀리 있으면 걸어서 다가간다
  at(twister, 6); at(relay, 3);
  relay.x = row![0] + 3; relay.y = row![1] - 3;
  const before = victim.x;
  assert.equal(stepConfront(victim, walk), true, '따지러 가는 중에는 걸음을 옮겨야 함');
  assert.ok(victim.x > before && victim.key === 'confront', '상대 쪽으로 한 걸음 다가가야 함');

  // 상대가 성 밖 야외에 있으면 성문 밖까지 쫓아 나가지 않고 그 자리에서 기다린다
  let outSpot: [number, number] | null = null;
  for (let y = 180; y < 210 && !outSpot; y++) for (let x = 150; x < 200 && !outSpot; x++) {
    if (pass(x, y) && bidA[I(x, y)] < 0 && !insideTownWalls(x, y)) outSpot = [x, y];
  }
  assert.ok(outSpot, '남문 밖에 빈칸이 있어야 함');
  const keepTw: [number, number] = [twister.x, twister.y];
  const keepVi: [number, number] = [victim.x, victim.y];
  [victim.x, victim.y] = marketCells[0];
  assert.ok(insideTownWalls(victim.x, victim.y), '장터는 성 안이다');
  [twister.x, twister.y] = outSpot!;
  victim.path = [];
  assert.equal(stepConfront(victim, walk), false, '상대가 성 밖이면 따지러 나가지 않는다');
  assert.ok(victim.x === marketCells[0][0] && victim.y === marketCells[0][1] && victim.confront, '그 자리에 남아 상대가 돌아오기를 기다린다');
  [twister.x, twister.y] = keepTw;
  [victim.x, victim.y] = keepVi;

  // 마주치면: 의리·인정 깊은 장본인은 사과하고, 소문이 바로잡힌다
  twister.tr.의리 = 90; twister.tr.인정 = 90;
  while (hash01(twister.id, victim.id, G.mins + 307) >= 0.6) G.mins += 1;
  at(victim, 5); at(twister, 6);
  const victimScore = getNpcRelScore(victim, twister.id);
  const twisterScore = getNpcRelScore(twister, victim.id);
  stepConfront(victim, walk);
  assert.equal(victim.confront, undefined);
  assert.equal(twister.dramaState?.kind, 'apology', '부풀린 장본인이 사과해야 함');
  assert.ok(!G.chronicle.some((e) => e.kind === 'slanderTraced'), '기억의 출처를 남기려고 연대기 줄을 새로 만들지 않는다');
  assert.ok(!twister.thoughts?.some((t) => t.kind === 'remorse' && t.targetId === victim.id));
  assert.ok(twister.thoughts?.some((t) => t.kind === 'helped' && t.targetId === victim.id && t.causeId === twister.dramaState?.causeId));
  assert.equal(r46.distortion, 0, '사과 뒤 소문이 바로잡혀야 함');
  assert.equal(getNpcRelScore(victim, twister.id), victimScore + 3);
  assert.equal(getNpcRelScore(twister, victim.id), twisterScore + 2);

  // 질투와 삼각관계: lover가 rival과 다정한 걸 본 jealousL이 다가가 시비 → lover가 rival 편이면 헤어진다
  jealousL.life!.romance = { partnerId: lover.id, partnerName: lover.name, stage: '연인', score: 10 };
  lover.life!.romance = { partnerId: jealousL.id, partnerName: jealousL.name, stage: '연인', score: 10 };
  rival.life!.romance = { stage: '없음', score: 0 };
  ensureNpcRel(lover, rival.id, rival.name)!.score = 90;
  ensureNpcRel(lover, jealousL.id, jealousL.name)!.score = -20;
  ensureNpcRel(rival, lover.id, lover.name)!.score = 60;
  jealousL.tr.자기보호 = 20; jealousL.tr.야망 = 80;
  jealousL.lastConflictDay = undefined;
  at(lover, 0); at(rival, 1); at(jealousL, 4);
  while (hash01(jealousL.id, rival.id, G.mins + 401) >= 0.24) G.mins += 1;
  assert.equal(maybeJealousy(lover, rival, dayOf()), true, '연인이 다른 집 사람과 다정하면 질투가 나야 함');
  assert.equal(jealousL.confront?.why, 'jealous');
  at(jealousL, 2);
  stepConfront(jealousL, walk);
  assert.equal(lover.life!.romance.stage, '호감', '연인이 경쟁자 편을 들면 헤어지고, 경쟁자와 새 호감이 시작되어야 함');
  assert.equal(lover.life!.romance.partnerId, rival.id);
  assert.equal(jealousL.life!.romance.stage, '결별');

  // 구경꾼 대사: 중재자는 말리는 말을 한다
  const g46 = G.npcs.find((n) => n.job === '경비병')!;
  g46.key = 'patrol';
  at(g46, 3);
  const by46 = resolveBystanders(jealousL, rival, '장터 앞', dayOf(), false);
  assert.ok(by46.mediator && by46.mediator.speech?.text, '말리는 구경꾼은 말풍선 대사를 해야 함');
}

// 47. 3단계 창발: 마을 연대기 원인 → 결과 사슬 · 흉터 내력 · 연대기 창 · 유물 내력
{
  initVillage();
  assert.equal(G.chronicle.length, 0, '새 게임은 연대기가 비어 있어야 함');
  const ppl = G.npcs.filter((n) => n.life && n.job !== '아이' && n.job !== '현자' && !n.outsider);
  const ca = ppl[0];
  const cb = ppl.find((n) => n.home !== ca.home && ppl.some((m) => m !== n && m.home === n.home))!;
  const cbKin = ppl.find((n) => n !== cb && n.home === cb.home)!;
  const cc = ppl.find((n) => n.home !== ca.home && n.home !== cb.home)!;
  const listener = ppl.find((n) => n.home !== ca.home && n.home !== cb.home && n.home !== cc.home)!;
  const cHouse = B.indexOf(ca.home);
  ensureNpcRel(cbKin, ca.id, ca.name)!.score = -28;
  cbKin.life!.ties = cbKin.life!.ties.filter((tie) => tie.targetId !== ca.id || tie.kind !== '원수');
  ensureNpcRel(ca, cb.id, cb.name)!.score = -45;
  ensureNpcRel(cb, ca.id, ca.name)!.score = -30;
  ca.tr.자기보호 = 20;
  const [lo, hi] = [ca.id, cb.id].sort((a, b) => a - b);
  while (hash01(lo, hi, G.mins + 101) >= 0.48 || hash01(ca.id, cb.id, G.mins + 211) >= 0.45) G.mins++;
  assert.equal(maybeConflictInEncounter(ca, cb, '장터 앞'), 'brawl');
  const brawl = G.chronicle.find((e) => e.kind === 'brawl')!;
  const feud = G.chronicle.find((e) => e.kind === 'feud')!;
  assert.ok(brawl && feud);
  assert.equal(feud.causeId, brawl.id, '원수 집안은 바로 앞 몸싸움과 이어져야 함');

  G.mins += 1440;
  const otherBrawl = addChronicle({ kind: 'brawl', text: 'A-C brawl', who: [ca.id, cc.id], houses: [cHouse, B.indexOf(cc.home)] });
  assert.equal(otherBrawl.causeId, undefined, '한 사람만 겹치는 두 몸싸움은 이어지지 않아야 함');
  const gossip = morningGossipFor(listener);
  assert.equal(gossip?.chronicle, otherBrawl);
  assert.ok(!gossip!.text.includes('그 앞에'), '몸싸움 뒷말에 관계없는 앞 사건이 붙지 않아야 함');
  const sameHouse = addChronicle({ kind: 'other', text: 'same house', houses: [cHouse] });
  assert.equal(sameHouse.causeId, undefined, '집만 겹치는 사건은 이어지지 않아야 함');

  assert.ok(cbKin.life!.ties.some((tie) => tie.kind === '원수' && tie.targetId === ca.id));
  assert.ok(!feud.who.includes(cbKin.id));
  G.mins = dayOf() * 1440 + 10 * 60;
  [ca.x, ca.y] = ca.home.door;
  [cbKin.x, cbKin.y] = [ca.x, ca.y];
  ca.key = 'noon';
  cbKin.key = 'noon';
  cbKin.tr.자기보호 = 50;
  cbKin.confront = { targetId: ca.id, why: 'revenge', hops: 0, until: G.mins + 60 };
  assert.equal(stepConfront(cbKin, stepCell), true);
  const familyRevenge = G.chronicle.find((e) => e.kind === 'revenge' && e.who.includes(cbKin.id));
  assert.ok(familyRevenge);
  assert.equal(familyRevenge.causeId, feud.id);

  const repeatBrawl = addChronicle({ kind: 'brawl', text: 'A-B brawl again', who: [ca.id, cb.id], houses: [cHouse, B.indexOf(cb.home)] });
  assert.equal(repeatBrawl.causeId, feud.id, '같은 두 사람이 얽힌 가장 최근 사건과 이어져야 함');
  const loneE = addChronicle({ kind: 'other', text: '아무와도 얽히지 않은 일', who: [] });
  assert.equal(loneE.causeId, undefined, '얽힌 사람이 없으면 원인이 없어야 함');
  ca.body['왼팔'].hp = 0;
  stepScars();
  assert.equal(ca.scars?.[0]?.part, '왼팔', '잃은 몸은 흉터로 남아야 함');
  assert.equal(ca.scars?.[0]?.cause, repeatBrawl.text, '흉터 사연은 그 사람이 얽힌 최근 일이어야 함');
  const scarE = G.chronicle[G.chronicle.length - 1];
  assert.equal(scarE.kind, 'scar');
  assert.deepEqual(chainOf(scarE).map((c) => c.id), [brawl.id, feud.id, repeatBrawl.id, scarE.id]);
  stepScars();
  assert.equal(ca.scars!.length, 1, '같은 흉터는 두 번 남지 않아야 함');
  // 연대기 창은 주인공이 아는 일만 보인다(village/chronicleText.ts): 이 사슬을 본 것으로 둔다
  for (const c of chainOf(scarE)) c.playerWitnessed = true;
  const lines47 = chronicleLines();
  // 이어진 줄은 이야기 묶음 하나로 보인다: 제목(두 사람 사이의 원한) 아래 화살표로 (village/stories.ts, 다음 단계 4)
  assert.ok(lines47.some((l) => l.includes(`${J(ca.name, '과', '와')} ${cb.name} 사이의 원한`)) && lines47.some((l) => l.startsWith('  → ')), '연대기 창은 이야기 제목 아래 사슬을 화살표로 보여 줘야 함');
  assert.ok(npcHistoryLines(ca).some((l) => l.startsWith('[흉터]')), '인물 기록에 흉터 내력이 보여야 함');
  npcDie(cb, '시험 중에');
  assert.equal(G.chronicle[G.chronicle.length - 1].kind, 'death', '죽음은 연대기에 남아야 함');
  assert.equal(G.chronicle.at(-1)?.causeId, repeatBrawl.id);

  G.mins += 5 * 1440;
  [cc.x, cc.y] = firstOpenFloor(cc.home);
  twistNpc(cc, 'tantrumHome');
  const twist = G.chronicle.at(-1)!;
  assert.equal(twist.kind, 'twist');
  assert.equal(twist.day - otherBrawl.day, 5);
  assert.equal(twist.causeId, otherBrawl.id);

  const listenerArrears = addChronicle({ kind: 'noStone', text: 'listener household arrears', houses: [B.indexOf(listener.home)] });
  npcDie(listener, '시험 중에');
  assert.equal(G.chronicle.at(-1)?.kind, 'death');
  assert.equal(G.chronicle.at(-1)?.causeId, listenerArrears.id);
  saveGame();
  const n47 = G.chronicle.length;
  loadGame();
  assert.equal(G.chronicle.length, n47, '연대기는 저장·불러오기 뒤에도 남아야 함');
  assert.equal(G.chronicle.find((e) => e.id === twist.id)?.causeId, otherBrawl.id);
}

// 47.0a 관찰 시뮬의 연대기 통계는 끝 사건별로 세고, 갈라지는 사슬의 공통 사건은 한 번만 센다.
{
  const saved = G.chronicle;
  const entry = (id: number, kind: string, causeId?: number, heard = false, witnessed = false) => Object.freeze({
    id, day: id, kind, text: `event ${id}`, who: [], houses: [], causeId,
    playerHeard: heard ? { day: id } : undefined,
    playerWitnessed: witnessed ? true as const : undefined,
  });
  try {
    G.chronicle = [
      entry(2, 'start'), entry(3, 'middle', 2, true), entry(4, 'end', 3, false, true), entry(5, 'end', 3),
      entry(6, 'lost', 1), entry(7, 'two'), entry(8, 'two', 7),
      ...Array.from({ length: 10 }, (_, i) => entry(9 + i, 'dead')),
      ...Array.from({ length: 10 }, (_, i) => entry(19 + i, 'boundary')),
      entry(29, 'other', 19),
      ...Array.from({ length: 9 }, (_, i) => entry(30 + i, 'long', i ? 29 + i : undefined)),
      entry(39, 'four'), entry(40, 'four', 39), entry(41, 'four', 40), entry(42, 'four', 41),
    ];
    Object.freeze(G.chronicle);
    const run = measureChains(G.chronicle, chainOf, { seed: 412, target: 0, created: 42 });
    const stats = summarizeChains([run]);
    assert.deepEqual(stats.lengthCounts, { 1: 19, 2: 2, 3: 2, 4: 1, '5+': 1 });
    assert.equal(stats.truncatedSingletons, 1);
    assert.equal(stats.diversity.distinct, 7);
    assert.equal(stats.diversity.singletonRate, 4 / 7);
    assert.deepEqual(stats.diversity.top[0], ['dead', 10]);
    assert.deepEqual(stats.topPairs.find(({ cause, effect }) => cause === 'middle' && effect === 'end'), {
      cause: 'middle', effect: 'end', count: 2,
    });
    assert.deepEqual(stats.deadEnds, ['dead'], '정확히 10%인 boundary는 막다른 종류에서 뺀다');
    assert.equal(stats.byKind.find(({ kind }) => kind === 'lost')?.withCauseRate, 1);
    assert.deepEqual(stats.heard.long, { heard: 1, count: 17, rate: 1 / 17 });
    // 닿은 사슬: 길이 3 이상 사슬 4개(start→middle→end 둘, long, four). 들은 middle을 함께 지난 두 사슬이 한 고리 이상,
    // 그 가운데 끝(4)을 직접 본 사슬 하나만 두 고리 이상이다.
    assert.deepEqual(stats.reach, { long: 4, touched: 2, reached: 1, touchedRate: 2 / 4, reachedRate: 1 / 4 });
    assert.deepEqual(stats.known, { witnessed: 1, heard: 1, either: 2, count: G.chronicle.length, rate: 2 / G.chronicle.length });
    assert.deepEqual(stats.longest[0].events.map(({ day }) => day), [30, 31, 32, 33, 34, 35, 36, 37, 38]);
    assert.equal(stats.retention.evicted, 1);
    assert.equal(stats.retention.missingCauses, 1);
    const total = summarizeChains([run, { ...run, seed: 413 }]);
    assert.equal(total.lengthCounts[3], 4);
    assert.equal(total.heard.long.count, 34);
    assert.equal(total.reach.reached, 2);
    assert.equal(total.topPairs[0].count, 16);

    G.chronicle = Array.from({ length: 240 }, (_, i) => entry(11 + i, 'retained'));
    const atLimit = measureChains(G.chronicle, chainOf, { seed: 412, target: 0, created: 250 });
    assert.equal(atLimit.reachedLimit, true);
    assert.equal(atLimit.evicted, 10);
  } finally {
    G.chronicle = saved;
  }
}

// 47.1 몸싸움 부상과 품일, 저장, 도둑질 원인
{
  initVillage();
  G.paused = false;
  P.story = 'free';
  P.gone = true;
  const workers = G.npcs.filter((n) => n.life && canWorkNpc(n));
  const actor = workers[0];
  const target = workers.find((n) => n.home !== actor.home && workers.some((m) => m !== n && m.home === n.home))!;
  assert.ok(actor && target);
  [actor.x, actor.y] = marketCells[0];
  [target.x, target.y] = marketCells[1];
  actor.tr.자기보호 = 20;
  ensureNpcRel(actor, target.id, target.name)!.score = -45;
  ensureNpcRel(target, actor.id, actor.name)!.score = -20;
  const [lo, hi] = [actor.id, target.id].sort((a, b) => a - b);
  while (hash01(lo, hi, G.mins + 101) >= 0.48 || hash01(actor.id, target.id, G.mins + 211) >= 0.45 ||
    hash01(actor.id, target.id, G.mins + 331) >= 0.5 || hash01(target.id, actor.id, G.mins + 337) >= 0.25) G.mins++;
  const healAt = (dayOf() + 2) * 1440 + 6 * 60;
  actor.body.몸통.hp = 3;
  actor.injuredUntil = healAt + 1440;
  actor.injuryTreated = true;
  const playerBody = structuredClone(P.body);
  assert.equal(maybeConflictInEncounter(actor, target, '장터 앞'), 'brawl');
  assert.equal(target.injuredUntil, healAt);
  assert.equal(target.bandageUntil, healAt + BANDAGE_EXTRA_DAYS * 1440, '몸싸움 부상은 일손을 놓는 기간보다 붕대가 사흘 더 남는다');
  assert.equal(canWorkNpc(target), false);
  assert.equal(actor.injuredUntil, healAt + 1440);
  assert.equal(actor.injuryTreated, undefined);
  assert.equal(actor.body.몸통.hp, 2);
  assert.ok(target.body.몸통.hp >= 2 && !isDowned(target.body) && !isDowned(actor.body));
  assert.deepEqual(P.body, playerBody);

  const brawl = G.chronicle.find((e) => e.kind === 'brawl')!;
  const injuries = G.chronicle.filter((e) => e.kind === 'injury');
  assert.deepEqual(injuries.map((e) => e.who), [[target.id], [actor.id]]);
  assert.ok(injuries.every((e) => e.causeId === brawl.id));
  assert.deepEqual(injuries[0].houses, [B.indexOf(target.home)]);
  // 몸싸움 소문에 다쳐 누운 사람 이름이 붙어, 들은 주인공이 찾아갈 사람을 안다
  const brawlRumor = G.rumorFeed.find((r) => r.topic === 'brawl' && r.actorId === actor.id)!;
  assert.ok(brawlRumor.t.includes(`그 일로 ${target.name}, ${actor.name} 쪽이 다쳐 누웠다`), brawlRumor.t);

  saveGame();
  loadGame();
  const restored = G.npcs.find((n) => n.id === target.id)!;
  assert.equal(restored.injuredUntil, healAt);
  assert.equal(canWorkNpc(restored), false);
  assert.equal(G.chronicle.find((e) => e.id === injuries[0].id)?.causeId, brawl.id);

  G.mins += 1440;
  const injuredKin = G.npcs.find((n) => n !== restored && n.home === restored.home && canWorkNpc(n))!;
  assert.ok(injuredKin);
  const victimHome = houses.find((h) => h.warp && h !== restored.home && h !== P.home)!;
  [injuredKin.x, injuredKin.y] = outsideOf(victimHome);
  assert.equal(indoor(injuredKin.x, injuredKin.y), false);
  injuredKin.theft = { victimIdx: B.indexOf(victimHome), phase: 'return', startedAt: G.mins, caught: true, catchAfter: 1 };
  assert.equal(stepTheft(injuredKin, stepCell), true);
  assert.equal(G.chronicle.at(-1)?.kind, 'theft');
  assert.equal(G.chronicle.at(-1)?.causeId, injuries[0].id);

  G.mins = healAt - 2;
  assert.equal(canWorkNpc(restored), false);
  G.mins = healAt;
  assert.equal(canWorkNpc(restored), true);
  G.mins = dayOf() * 1440 + 21 * 60;
  restored.injuryTreated = true;
  timedEvents(dayOf(), 21 * 60);
  assert.equal(restored.injuredUntil, undefined);
  assert.equal(restored.injuryTreated, undefined);
  assert.equal(G.npcs.find((n) => n.id === actor.id)?.injuredUntil, healAt + 1440);
}

// 47.2 몸싸움 부상의 치료비와 회복 기한
{
  initVillage();
  G.paused = false;
  P.story = 'free';
  P.gone = true;
  G.mins = 10 * 1440 + 21 * 60;
  const doctor = G.npcs.find((n) => n.job === '의원')!;
  const [paid, short, poor] = houses
    .filter((h) => h !== doctor.home && h !== P.home)
    .flatMap((h) => family(h).find((n) => n.job !== '아이') ?? [])
    .slice(0, 3);
  assert.ok(doctor && paid && short && poor);
  const morning = (dayOf() + 1) * 1440 + 6 * 60;
  paid.injuredUntil = morning + 2 * 1440;
  short.injuredUntil = morning;
  poor.injuredUntil = morning + 2 * 1440;
  paid.home.money = 6;
  short.home.money = 2;
  poor.home.money = 1;
  const doctorBefore = doctor.home.money;
  const serviceBefore = G.econStats.servicePaid;
  const herbsBefore = doctor.home.goods?.herbHenbane;

  settle();
  assert.equal(paid.home.money, 4);
  assert.equal(paid.injuredUntil, morning + 1440);
  assert.equal(paid.injuryTreated, true);
  assert.equal(short.home.money, 0);
  assert.equal(short.injuredUntil, morning);
  assert.equal(short.injuryTreated, true);
  assert.equal(doctor.home.money, doctorBefore + 4);
  assert.equal(G.econStats.servicePaid, serviceBefore + 4);
  assert.equal(G.econStats.injuryFeesPaid, 4);
  assert.equal(doctor.home.goods?.herbHenbane, herbsBefore);
  assert.equal(poor.home.money, 1);
  assert.equal(poor.injuredUntil, morning + 2 * 1440);
  assert.equal(poor.injuryTreated, undefined);

  G.mins += 1440;
  settle();
  assert.equal(paid.home.money, 4);
  assert.equal(paid.injuredUntil, morning + 1440);
  assert.equal(doctor.home.money, doctorBefore + 4);
  assert.equal(G.econStats.injuryFeesPaid, 4);

  saveGame();
  loadGame();
  const restored = G.npcs.find((n) => n.id === paid.id)!;
  assert.equal(restored.injuryTreated, true);
  const restoredPoor = G.npcs.find((n) => n.id === poor.id)!;
  G.npcs = G.npcs.filter((n) => n.job !== '의원');
  restoredPoor.home.money = 2;
  G.mins += 1440;
  settle();
  assert.equal(restoredPoor.home.money, 2);
  assert.equal(restoredPoor.injuredUntil, morning + 2 * 1440);
  assert.equal(restoredPoor.injuryTreated, undefined);
  assert.equal(G.econStats.injuryFeesPaid, 4);
}

// 47.2a 주인공의 부상 치료비 대납
{
  initVillage();
  G.paused = false;
  G.dead = false;
  P.story = 'free';
  P.gone = false;
  P.form = 'human';
  G.mins = 10 * 1440 + 10 * 60;
  const doctor = G.npcs.find((n) => n.job === '의원')!;
  const patient = G.npcs.find((n) => n.job === '농부' && n.home !== P.home &&
    n.home !== doctor.home && family(n.home).length >= 2)!;
  assert.ok(patient);
  const kin = family(patient.home).filter((n) => n !== patient);
  patient.bond = 0;
  patient.key = 'work';
  G.mysteryEnd = 'silent';
  P.bondTalk[patient.id] = dayOf();
  [patient.x, patient.y] = outsideOf(patient.home);
  P.x = patient.x;
  P.y = patient.y;
  G.sel = patient;
  const openPatientTalk = () => {
    talk();
    const count = frontChoiceLabels().length;
    assert.ok(count > 0);
    for (let i = 0; i < 4; i++) dialogKey('Escape');
    return count;
  };
  const leavePatientTalk = (count: number) => {
    const page = count > 5 ? Math.floor((count - 1) / 4) : 0;
    for (let i = 0; i < page; i++) dialogKey('5');
    dialogKey(String(count - page * 4));
    assert.equal(dialogOpen(), false);
  };
  G.money = 2;
  const ordinaryCount = openPatientTalk();
  leavePatientTalk(ordinaryCount);

  const morning = (dayOf() + 1) * 1440 + 6 * 60;
  patient.injuredUntil = morning + 2 * 1440;
  const residents = G.npcs;
  G.npcs = residents.filter((n) => n !== doctor);
  assert.equal(openPatientTalk(), ordinaryCount);
  leavePatientTalk(ordinaryCount);
  G.npcs = residents;

  patient.injuryTreated = true;
  assert.equal(openPatientTalk(), ordinaryCount);
  leavePatientTalk(ordinaryCount);
  delete patient.injuryTreated;

  G.money = 1;
  const sponsorCount = openPatientTalk();
  assert.equal(sponsorCount, ordinaryCount + 1);
  dialogKey('1');
  assert.equal(G.money, 1);
  assert.equal(patient.injuryTreated, undefined);
  assert.equal(frontChoiceLabels().length, sponsorCount);
  leavePatientTalk(sponsorCount);

  G.money = 2;
  patient.home.money = 6;
  const clinicBefore = doctor.home.money;
  const serviceBefore = G.econStats.servicePaid;
  const feesBefore = G.econStats.injuryFeesPaid;
  const kinBonds = kin.map((n) => n.bond ?? 0);
  const houses = [B.indexOf(patient.home)];
  addChronicle({ kind: 'injury', text: 'old injury', who: [patient.id], houses });
  const injury = addChronicle({ kind: 'injury', text: 'current injury', who: [patient.id], houses });
  addChronicle({ kind: 'injury', text: 'kin injury', who: [kin[0].id], houses });
  assert.equal(openPatientTalk(), sponsorCount);
  dialogKey('1');
  assert.equal(G.money, 0);
  assert.equal(doctor.home.money, clinicBefore + 2);
  assert.equal(patient.home.money, 6);
  assert.equal(patient.injuredUntil, morning + 1440);
  assert.equal(patient.injuryTreated, true);
  assert.equal(G.econStats.servicePaid, serviceBefore + 2);
  assert.equal(G.econStats.injuryFeesPaid, feesBefore + 2);
  assert.equal(patient.bond, 8);
  assert.deepEqual(kin.map((n) => n.bond), kinBonds.map((bond) => bond + 3));
  const aid = G.chronicle.at(-1);
  assert.equal(aid?.kind, 'aid');
  assert.equal(aid?.causeId, injury.id);
  assert.deepEqual(aid?.who, [patient.id]);
  assert.deepEqual(aid?.houses, houses);
  assert.equal(frontChoiceLabels().length, 1);
  leavePatientTalk(1);
  // 다 나은 뒤(2~5일 뒤) 그 사람이 먼저 치료비 이야기를 꺼낸다
  const aidCallback = patient.callback!;
  assert.equal(aidCallback.kind, 'injuryAid');
  assert.ok(patient.thoughts?.some((t) => t.kind === 'helped' && t.targetId === PLAYER_ID && t.strength === 50));
  assert.ok(family(patient.home).filter((n) => n !== patient).every((n) =>
    n.thoughts?.some((t) => t.kind === 'helped' && t.targetId === PLAYER_ID && t.strength === 20)));
  assert.ok(aidCallback.after >= dayOf() + 2 && aidCallback.after * 1440 >= patient.injuredUntil!);
  assert.equal(takeCallbackLine(patient), null, '나은 뒤에야 꺼낸다');
  const aidMins = G.mins;
  G.mins = aidCallback.after * 1440 + 9 * 60;
  assert.ok(/약값|치료비/.test(takeCallbackLine(patient) ?? ''), '치료비 대납 고마움 대사(care.json callback.injuryAid)가 나와야 함');
  G.mins = aidMins;

  G.mins = dayOf() * 1440 + 21 * 60;
  settle();
  assert.equal(patient.home.money, 6);
  assert.equal(doctor.home.money, clinicBefore + 2);
  assert.equal(patient.injuredUntil, morning + 1440);
  assert.equal(G.econStats.injuryFeesPaid, feesBefore + 2);

  // 다음 부상의 회복일이 가까우면 다음 날 아침까지만 앞당긴다.
  G.mins += 1440;
  const nextMorning = morning + 1440;
  patient.injuredUntil = nextMorning + 8 * 60;
  delete patient.injuryTreated;
  G.money = 2;
  openPatientTalk();
  dialogKey('1');
  assert.equal(patient.injuredUntil, nextMorning);
  leavePatientTalk(1);
}

// 47.3 부상 → 굶주림 → 도둑질 적발과 첫 냉골 밤
{
  initVillage();
  G.paused = false;
  P.story = 'free';
  P.gone = true;
  G.mins = 10 * 1440 + 21 * 60;
  const h = houses.find((home) => home !== P.home && family(home).length >= 2)!;
  const who = family(h).map((n) => n.id);
  const homeIdx = B.indexOf(h);
  const brawl = addChronicle({ kind: 'brawl', text: 'house brawl' });
  const injury = addChronicle({ kind: 'injury', text: 'house injury', who: [who[0]], houses: [homeIdx], causeId: brawl.id });
  const hungryEntries = () => G.chronicle.filter((e) => e.kind === 'hunger' && e.houses.includes(homeIdx));
  const dinner = (fed: boolean) => {
    h.goods = {};
    h.pantry = {};
    h.mealCredit = fed ? dailyMealsOf(h) : 0;
    settle();
  };
  assert.equal(findTheftCause(homeIdx)?.id, injury.id);
  h.hunger = 1;
  dinner(false);
  assert.equal(h.hunger, 2);
  const [hunger] = hungryEntries();
  assert.equal(hungryEntries().length, 1);
  assert.deepEqual(hunger.who, who);
  assert.equal(hunger.causeId, injury.id);
  assert.equal(h.hungerSince, dayOf());
  assert.equal(findTheftCause(homeIdx)?.id, hunger.id);

  const thief = family(h)[0];
  const victim = houses.find((home) => home.warp && home !== h && family(home).length > 0 && !indoor(...outsideOf(home)))!;
  G.mystery = null;
  G.secrets = [];
  thief.tr.인정 = 100;
  thief.tr.자기보호 = 0;
  [thief.x, thief.y] = outsideOf(victim);
  thief.theft = { victimIdx: B.indexOf(victim), phase: 'return', startedAt: G.mins, caught: true, catchAfter: 1 };
  assert.equal(stepTheft(thief, stepCell), true);
  const caught = G.chronicle.at(-1)!;
  assert.equal(caught.kind, 'theft');
  assert.deepEqual(chainOf(caught).map((e) => e.id), [brawl.id, injury.id, hunger.id, caught.id]);
  assert.ok(family(victim).every((n) => thief.thoughts?.some((t) => t.kind === 'remorse' && t.targetId === n.id && t.causeId === caught.id)));
  // 털릴 뻔한 집 식구는 붙잡힌 도둑을 털림으로 기억한다 (다음 단계 2: 피해 쪽 기억)
  assert.ok(family(victim).every((n) => n.thoughts?.some((t) => t.kind === 'robbed' && t.targetId === thief.id && t.causeId === caught.id)));
  for (const n of family(victim)) n.thoughts = [];
  assert.ok(createSecret({ kind: 'theftRing', house: thief.home, culprit: thief }));
  thief.theft = { victimIdx: B.indexOf(victim), phase: 'return', startedAt: G.mins, caught: true, catchAfter: 1 };
  thief.thoughts = [];
  delete thief.jailedUntil;
  assert.equal(stepTheft(thief, stepCell), true);
  assert.ok(!thief.thoughts.length, '비밀을 가진 도둑은 새 기억으로 드러나지 않는다');
  assert.ok(family(victim).every((n) => !n.thoughts?.length), '비밀을 가진 도둑은 피해 집 기억으로도 드러나지 않는다');
  assert.ok(!G.chronicle.some((e) => e.kind === 'theftLoss'), '적발해서 장물을 돌려준 사건에는 피해 지원이 열리지 않는다');

  G.mins += 1440;
  dinner(false);
  assert.equal(h.hunger, 3);
  assert.equal(hungryEntries().length, 1);
  saveGame();
  loadGame();
  assert.equal(h.hungerSince, hunger.day);
  for (let i = 0; i < 3; i++) {
    G.mins += 1440;
    dinner(true);
  }
  assert.equal(h.hunger, 0);
  assert.equal(h.hungerSince, undefined);
  G.mins += 1440;
  dinner(false);
  assert.equal(hungryEntries().length, 1);
  G.mins += 1440;
  dinner(false);
  assert.equal(hungryEntries().length, 2);

  G.mins = 30 * 1440 + 21 * 60;
  const winterInjury = addChronicle({ kind: 'injury', text: 'winter injury', houses: [homeIdx] });
  h.money = 0;
  h.coldNights = 0;
  dinner(false);
  const arrears = G.chronicle.find((e) => e.kind === 'noStone' && e.houses.includes(homeIdx))!;
  assert.ok(arrears);
  assert.equal(arrears.causeId, winterInjury.id);
  G.mins += 1440;
  addChronicle({ kind: 'hunger', text: 'later hunger', houses: [homeIdx] });
  assert.equal(findTheftCause(homeIdx)?.id, arrears.id);
}

// 47.3a 집안 소식 → 식구 대화 → 도움 → 연대기와 기억
{
  initVillage();
  G.paused = false;
  P.story = 'free';
  P.gone = false;
  P.form = 'human';
  G.mysteryEnd = 'silent';
  const smith = G.npcs.find((n) => n.job === '대장장이')!;
  const home = smith.home;
  const houseIdx = B.indexOf(home);
  const thief = G.npcs.find((n) => n.home !== home && n.home !== P.home && n.home.warp && n.job === '농부')!;
  const neighbor = G.npcs.find((n) => n.home !== home && n.home !== thief.home && n.home !== P.home)!;
  const speakToSmith = () => {
    [smith.x, smith.y] = outsideOf(home);
    [P.x, P.y] = [smith.x, smith.y];
    smith.key = 'work';
    G.sel = smith;
    talk();
  };
  const pick = (label: string) => {
    const labels = frontChoiceLabels();
    const index = labels.findIndex((line) => line.includes(label));
    assert.ok(index >= 0, labels.join(' | '));
    for (let i = 0; i < 4; i++) dialogKey('Escape');
    const page = labels.length > 5 ? Math.floor(index / 4) : 0;
    for (let i = 0; i < page; i++) dialogKey('5');
    dialogKey(String(index - page * 4 + 1));
  };
  const hear = (event: NonNullable<ReturnType<typeof morningGossipFor>>['chronicle']) => {
    const gossip = morningGossipFor(neighbor);
    assert.ok(gossip && event);
    assert.equal(gossip.chronicle, event);
    assert.ok(gossip.text.includes(smith.name));
    assert.notEqual(morningGossipFor(smith)?.chronicle, event, '식구는 자기 집 일을 남의 소문으로 말하지 않는다');
    notePlayerHeard(gossip, neighbor);
    assert.ok(event.playerHeard);
  };
  const later = (kind: string, text: RegExp) => {
    const callback = smith.callback!;
    assert.equal(callback?.kind, kind);
    assert.ok(callback.after - callback.day >= 2 && callback.after - callback.day <= 5);
    assert.equal(takeCallbackLine(smith), null);
    G.mins = callback.after * 1440 + 9 * 60;
    assert.match(talkLine(smith) ?? '', text);
    assert.equal(takeCallbackLine(smith), null);
  };

  G.mins = 10 * 1440 + 21 * 60;
  home.hunger = 1;
  home.goods = {};
  home.pantry = {};
  home.mealCredit = 0;
  settle();
  const hunger = G.chronicle.find((e) => e.kind === 'hunger' && e.houses.includes(houseIdx))!;
  G.mins = 11 * 1440 + 8 * 60;
  addChronicle({ kind: 'other', text: 'newer ordinary news' });
  hear(hunger);
  home.hunger = 1; // 한 끼를 다시 먹었어도 형편이 완전히 풀리기 전에는 식량을 건넬 수 있다.
  P.inv = [{ id: 'bread', n: 1 }];
  speakToSmith();
  assert.ok(!frontChoiceLabels().includes('20닢을 쥐여준다'));
  pick('먹을 것을 건넨다');
  pick('빵');
  pick('고개를 끄덕인다');
  assert.equal(dialogOpen(), false);
  assert.equal(home.hunger, 0);
  assert.equal(home.goods?.bread, 1);
  assert.equal(G.chronicle.at(-1)?.kind, 'aid');
  assert.equal(G.chronicle.at(-1)?.causeId, hunger.id);
  later('hungerHelp', /빵/);

  G.mins = 30 * 1440 + 21 * 60;
  home.money = 0;
  home.mealCredit = dailyMealsOf(home);
  settle();
  const arrears = G.chronicle.find((e) => e.kind === 'noStone' && e.houses.includes(houseIdx))!;
  G.mins = 31 * 1440 + 8 * 60;
  addChronicle({ kind: 'other', text: 'newer winter news' });
  assert.equal(!!home.noStone, true);
  // 결산 때 생긴 다른 체납 소식이 있더라도 이 집의 소식이 경쟁할 수 있다.
  for (const e of G.chronicle.filter((e) => e.kind === 'noStone' && e !== arrears)) e.playerHeard = { day: dayOf() };
  hear(arrears);
  G.money = G.stonePrice - 1;
  speakToSmith();
  pick('보온석 값 대신 내주기');
  assert.equal(home.noStone, true);
  pick('다른 이야기를 한다');
  assert.ok(frontChoiceLabels().some((line) => line.includes('대장간 거래 장부')));
  pick('그만 간다');
  G.money = G.stonePrice;
  speakToSmith();
  pick('보온석 값 대신 내주기');
  assert.equal(G.money, 0);
  assert.equal(home.noStone, false);
  assert.equal(home.coldNights, 0);
  assert.equal(G.chronicle.at(-1)?.causeId, arrears.id);
  assert.ok(smith.thoughts?.some((t) => t.targetId === PLAYER_ID && t.kind === 'helped' && t.causeId === G.chronicle.at(-1)?.id));
  G.mins = 31 * 1440 + 21 * 60;
  settle();
  assert.equal(home.noStone, false, '아침에 대신 낸 보온석 값은 저녁 결산을 지나 그 밤에 쓰인다');
  assert.equal(home.money, 0);
  later('coldHelp', /보온석|돌/);

  // 들키지 않은 도둑질은 피해 집을 알려 주되 범인과 범인의 형편을 밝히지 않는다.
  G.mins = 38 * 1440 + 2 * 60;
  const thiefHomeIdx = B.indexOf(thief.home);
  const hiddenCause = addChronicle({ kind: 'hunger', text: 'private test cause', houses: [thiefHomeIdx] });
  assert.equal(findTheftCause(thiefHomeIdx), hiddenCause);
  home.money = 0;
  home.hunger = 0;
  [thief.x, thief.y] = firstOpenFloor(thief.home);
  thief.theft = { victimIdx: houseIdx, phase: 'return', startedAt: G.mins, caught: false, cash: 4 };
  const beforeLogs = logLines.length;
  for (let i = 0; i < 40 && thief.theft; i++) stepTheft(thief, stepCell);
  assert.equal(thief.theft, null);
  assert.equal(logLines.length, beforeLogs);
  const loss = G.chronicle.at(-1)!;
  assert.equal(loss.kind, 'theftLoss');
  assert.deepEqual(loss.houses, [houseIdx]);
  assert.deepEqual(loss.who, []);
  assert.equal(loss.causeId, undefined);
  assert.ok(!loss.text.includes(thief.name));
  const feed = G.rumorFeed.at(-1)!;
  assert.equal(feed.houseIdx, houseIdx);
  assert.ok(!feed.heardBy.includes(thief.id) && !feed.t.includes(thief.name));
  G.mins = (loss.day + 2) * 1440 + 23 * 60 + 59;
  assert.equal(pendingTheftLoss(home), loss);
  G.mins++;
  assert.equal(pendingTheftLoss(home), undefined, '도둑질 피해 지원은 모레 자정에 닫힌다');
  G.mins = 38 * 1440 + 8 * 60;
  hear(loss);
  G.money = 40;
  speakToSmith();
  pick('도둑 피해에 20닢');
  assert.equal(home.money, 20);
  assert.equal(G.money, 20);
  const aid = G.chronicle.at(-1)!;
  assert.deepEqual(chainOf(aid).map((e) => e.id), [loss.id, aid.id]);
  saveGame();
  loadGame();
  assert.equal(G.chronicle.find((e) => e.id === loss.id)?.playerHeard?.from, neighbor.id);
  assert.equal(G.npcs.find((n) => n.id === smith.id)?.callback?.kind, 'moneyHelp');
  const restoredSmith = G.npcs.find((n) => n.id === smith.id)!;
  assert.ok(restoredSmith.thoughts?.some((t) => t.kind === 'helped' && t.causeId === aid.id));
  G.sel = restoredSmith;
  talk();
  assert.ok(!frontChoiceLabels().some((line) => line.includes('도둑 피해에 20닢')), '불러온 뒤에도 같은 피해에 거듭 내지 않는다');
  pick('그만 간다');
  const reaction = restoredSmith.callback!;
  assert.ok(reaction.after - reaction.day >= 2 && reaction.after - reaction.day <= 5);
  assert.equal(takeCallbackLine(restoredSmith), null);
  G.mins = reaction.after * 1440 + 9 * 60;
  assert.match(talkLine(restoredSmith) ?? '', /20닢/);
  assert.equal(takeCallbackLine(restoredSmith), null);
}

// 47.3a-2 추위가 닥친 뒤에 대신 치른 보온석 값은 다음 밤까지 저장한다.
{
  initVillage();
  G.mins = 30 * 1440 + 23 * 60;
  const home = G.npcs.find((n) => n.job === '대장장이')!.home;
  home.noStone = true;
  home.coldNights = 1;
  home.money = G.stonePrice;
  G.money = G.stonePrice;
  assert.equal(sponsorWarmth(home), true);
  assert.equal(sponsorWarmth(home), false);
  assert.equal(home.stonePaidDay, 31);
  saveGame();
  loadGame();
  assert.equal(home.stonePaidDay, 31);
  G.mins = 31 * 1440 + 21 * 60;
  settle();
  assert.equal(home.noStone, false);
  assert.equal(home.money, G.stonePrice, '이미 대납한 밤에는 집에서 같은 값을 다시 내지 않는다');
  G.mins += 1440;
  settle();
  assert.equal(home.stonePaidDay, undefined);
  assert.equal(home.money, 0, '그다음 밤부터는 원래대로 결산한다');
}

// 47.3b 굶주림 끝에 몸을 내놓은 일(강꾼이 되기·팔 팔기)도 연대기에 남고 그 집의 굶주림에 이어진다
{
  initVillage();
  G.foes = [];
  P.gone = true;
  const adults = G.npcs.filter((n) => n.job !== '아이' && n.job !== '강꾼' && n.home !== P.home && !n.home.visitor);
  const stoner = adults[0];
  const seller = adults.find((n) => n.home !== stoner.home)!;
  const stonerHome = B.indexOf(stoner.home);
  const sellerHome = B.indexOf(seller.home);

  const hunger = addChronicle({ kind: 'hunger', text: 'stoner hunger', who: [stoner.id], houses: [stonerHome] });
  stoner.transforming = { until: G.mins, fail: false, isEarth: true };
  finishTransform(stoner);
  const stone = G.chronicle.at(-1)!;
  assert.equal(stone.kind, 'stoneHand', '손을 굳혀 강꾼이 된 일이 연대기에 남아야 함');
  assert.equal(stone.causeId, hunger.id, '강꾼이 된 일은 그 집의 굶주림에 이어져야 함');
  assert.deepEqual(stone.who, [stoner.id]);
  assert.equal(stoner.job, '강꾼');
  assert.ok(stoner.body.trans?.왼팔 && stoner.body.왼팔.hp > 0, '돌손은 잃은 팔이 아니라 몸에 붙은 굳은 팔이다');

  G.mins += 1440; // 같은 날 다른 집 일은 한 줄로 묶이므로 다음 날로 (47.3c)
  const injury = addChronicle({ kind: 'injury', text: 'seller injury', who: [seller.id], houses: [sellerHome] });
  const before = seller.home.money;
  seller.transforming = { until: G.mins, fail: false, isEarth: false };
  finishTransform(seller);
  const sold = G.chronicle.at(-1)!;
  assert.equal(sold.kind, 'armSold', '팔을 판 일이 연대기에 남아야 함');
  assert.equal(sold.causeId, injury.id, '굶주림·체납이 없으면 같은 집의 부상에 이어져야 함');
  assert.equal(seller.home.money, before + 40);
  assert.ok(seller.body.왼팔.hp === 0 && !seller.body.trans?.왼팔, '판 팔은 잘라 냈으니 잃는다');
  // 옛 저장의 돌손 강꾼(왼팔 0)은 불러올 때 굳은 팔로 바뀐다
  stoner.body.왼팔.hp = 0;
  delete stoner.body.trans!.왼팔;
  saveGame();
  loadGame();
  const loaded = G.npcs.find((n) => n.id === stoner.id)!;
  assert.ok(loaded.body.trans?.왼팔 && loaded.body.왼팔.hp === loaded.body.왼팔.max, '옛 돌손 강꾼은 굳은 팔로 불러온다');
  assert.equal(G.npcs.find((n) => n.id === seller.id)!.body.왼팔.hp, 0, '팔 판 사람은 그대로 잃은 팔');
}

// 47.3c 몸을 내놓은 일이 같은 날 여럿이거나 같은 집에서 잇따르면 첫 사람만 연대기에 오르고 나머지는 소문으로만 남는다
{
  initVillage();
  G.foes = [];
  P.gone = true;
  const adults = G.npcs.filter((n) => n.job !== '아이' && n.job !== '강꾼' && n.home !== P.home && !n.home.visitor);
  const first = adults.find((n) => adults.some((m) => m !== n && m.home === n.home))!;
  const kin = adults.find((n) => n !== first && n.home === first.home)!;
  const others = adults.filter((n) => n.home !== first.home);
  const sameDay = others[0];
  const nextDay = others.find((n) => n.home !== sameDay.home)!;
  const give = (n: Npc, isEarth: boolean) => {
    n.transforming = { until: G.mins, fail: false, isEarth };
    finishTransform(n);
  };
  const count = () => G.chronicle.filter((e) => e.kind === 'stoneHand' || e.kind === 'armSold').length;

  const witness = others.find((n) => n.home !== sameDay.home)!;
  [witness.x, witness.y] = outsideOf(sameDay.home);
  witness.key = null;

  give(first, true);
  assert.equal(count(), 1, '첫 사람은 연대기에 올라야 함');
  give(sameDay, false);
  assert.equal(count(), 1, '같은 날 다른 집 사람은 새 줄을 만들지 않아야 함');
  assert.equal(sameDay.body.왼팔.hp, 0, '몸을 내놓은 일 자체는 그대로 일어나야 함');
  assert.ok(G.rumorFeed.some((r) => r.t.startsWith(J(sameDay.name, '이', '가')) && r.t.includes('팔을 팔았대')), '뒤따른 사람의 일은 소문으로 남아야 함');

  G.mins += 1440 * 2;
  give(kin, true);
  assert.equal(count(), 1, '같은 집에서 5일 안에 잇따르면 새 줄을 만들지 않아야 함');
  assert.equal(kin.job, '강꾼');
  give(nextDay, true);
  assert.equal(count(), 2, '다른 날 다른 집이면 새 줄이 올라야 함');
  assert.deepEqual(G.chronicle.at(-1)!.who, [nextDay.id]);
}

// 47.4 부상 일과, 앙갚음 중단과 재개, 직접 건네는 대사
{
  initVillage();
  G.foes = [];
  P.story = 'free';
  P.gone = true;
  ensureLifeRecords();
  for (const n of G.npcs) if (n.life) n.life.ties = n.life.ties.filter((t) => t.kind !== '원수');
  const injured = G.npcs.find((n) => n.job === '농부' && family(n.home).some((m) => m !== n && m.job !== '아이'))!;
  const kin = family(injured.home).find((n) => n !== injured && n.job !== '아이')!;
  const foe = G.npcs.find((n) => n.job === '농부' && n.home !== injured.home)!;
  let d = dayOf();
  while (hash01(kin.id, d, 1301) >= 0.5 || hash01(injured.id, foe.id, d * 24 + 10 + 601) >= 0.45) d++;
  G.mins = d * 1440 + 10 * 60;
  const regularPlan = plan(injured, 10);
  injured.injuredUntil = G.mins + 1440;
  assert.equal(plan(injured, 10).key, 'injuredRest');
  assert.equal(plan(injured, 10).zone, 'home');
  assert.equal(plan(injured, 23).key, 'sleep');

  injured.theft = { victimIdx: B.indexOf(foe.home), phase: 'go', startedAt: G.mins };
  G.expedition = { day: d, zone: '산악 요새', outpost: '북문 초소', members: [injured.id], hurt: [], done: false };
  assert.equal(plan(injured, 10).key, 'expField');
  G.expedition = null;
  assert.equal(plan(injured, 10).key, 'steal');
  injured.theft = null;

  [injured.x, injured.y] = firstOpenFloor(injured.home);
  injured.key = 'f1';
  injured.carry = { cropId: WHEAT_ID, qty: 1, purpose: 'toMarket', targetHouseIdx: B.indexOf(injured.home) };
  assert.equal(plan(injured, 23).key, 'sleep');
  for (const hour of [10, 15, 19]) {
    G.mins = d * 1440 + hour * 60;
    for (let turn = 0; turn < 6; turn++) {
      G.mins += 2;
      G.tick++;
      stepNpc(injured, hourOf());
      assert.equal(injured.key, 'injuredRest');
      assert.equal(bidA[I(injured.x, injured.y)], B.indexOf(injured.home));
    }
  }
  assert.equal(injured.carry?.purpose, 'toMarket');
  injured.carry = null;

  kin.key = 'noon';
  injured.trauma = 55;
  kin.trauma = 55;
  seedEvents(412);
  const ownLine = talkLine(injured);
  const kinLine = talkLine(kin);
  assert.ok(talkJson.injured.includes(ownLine!));
  assert.ok(talkJson.injuredKin.some((line) => fill(line, { who: injured.name }) === kinLine));
  assert.equal(talkLine(injured), ownLine);
  assert.equal(talkLine(kin), kinLine);
  assert.equal(eventRandom(), mulberry32(412)());
  const head = injured.body.머리.hp;
  injured.body.머리.hp = 0;
  assert.equal(talkLine(injured), null);
  injured.body.머리.hp = head;

  G.mins = d * 1440 + 10 * 60;
  injured.tr.야망 = 90;
  injured.tr.연방신뢰 = 0;
  injured.tr.자기보호 = 90;
  ensureNpcRel(injured, foe.id, foe.name)!.score = -40;
  addLifeTie(injured.life, { targetId: foe.id, name: foe.name, kind: '원수' });
  injured.thoughts = [{ targetId: foe.id, kind: 'brawl', strength: -40, day: d, expires: d + 8 }];
  injured.revengeSlanders = { [foe.id]: 2 };
  while (hash01(injured.id, foe.id, d * 24 + hourOf() + 601) >= 0.45) G.mins++;
  assert.equal(stepRevenge(), 0);
  assert.equal(injured.revengeDay, undefined);
  assert.equal(injured.revengeSlanders[foe.id], 2);

  const pursuit = { targetId: foe.id, why: 'revenge' as const, hops: 0, until: G.mins + 1440 + 60 };
  injured.confront = pursuit;
  injured.key = 'confront';
  injured.path = [I(...marketCells[0])];
  assert.equal(stepConfront(injured, stepCell), false);
  assert.equal(injured.confront, pursuit);
  assert.equal(injured.key, null);
  assert.deepEqual(injured.path, []);

  G.mins = injured.injuredUntil!;
  assert.equal(plan(injured, 10).key, regularPlan.key);
  [injured.x, injured.y] = firstOpenFloor(injured.home);
  [foe.x, foe.y] = [injured.x, injured.y];
  foe.key = 'noon';
  assert.equal(stepConfront(injured, stepCell), true);
  assert.equal(injured.confront, undefined);
  assert.ok(G.chronicle.some((e) => e.kind === 'revenge' && e.who.includes(injured.id)));
}

// 48. 4단계 창발: 원수의 앙갚음(뒤에서 험한 말 → 2단계 귀띔 / 찾아가 시비) · 이웃의 화해 주선 · 연대기 뒷말
{
  initVillage();
  ensureLifeRecords();
  for (const n of G.npcs) if (n.life) n.life.ties = n.life.ties.filter((t) => t.kind !== '원수'); // 다른 원수 사이가 끼지 않게
  G.mins = dayOf() * 1440 + 10 * 60;
  const ppl = G.npcs.filter((n) => n.life && n.job !== '아이' && n.job !== '현자' && !n.outsider);
  const homes48 = new Set<unknown>();
  const pick48 = () => {
    const n = ppl.find((x) => !homes48.has(x.home))!;
    homes48.add(n.home);
    return n;
  };
  const av = pick48();
  const foe = pick48();
  const friend = pick48();
  const mid = pick48();
  const gossiper = pick48();
  for (const n of [av, foe, friend, mid, gossiper]) n.key = 'noon';
  let row: [number, number] | undefined;
  for (let y = 120; y < 200 && !row; y++) for (let x = 60; x < 240 && !row; x++) {
    let ok = true;
    for (let k = 0; k < 9 && ok; k++) ok = epass(x + k, y) && bidA[I(x + k, y)] < 0;
    if (ok) row = [x, y];
  }
  assert.ok(row);
  const at = (n: Npc, k: number) => { n.x = row![0] + k; n.y = row![1]; n.path = []; };
  const walk = (n: Npc, c: number) => { n.x = c % W; n.y = Math.floor(c / W); };
  const setFoe = (x: Npc, y: Npc, score: number) => {
    ensureNpcRel(x, y.id, y.name)!.score = score;
    addLifeTie(x.life, { targetId: y.id, name: y.name, kind: '원수' });
  };
  setFoe(av, foe, -40);
  setFoe(foe, av, -35);
  av.tr.야망 = 80; av.tr.연방신뢰 = 30; av.tr.자기보호 = 80;
  foe.tr.야망 = 10; foe.tr.연방신뢰 = 90; foe.tr.자기보호 = 30; // 당한 쪽은 앙갚음에 나서지 않게
  ensureNpcRel(friend, foe.id, foe.name)!.score = 40;

  // 몸 사리는 원수는 뒤에서 험한 말을 퍼뜨린다 → 곁에서 들은 당사자 친구가 귀띔 → 당사자가 따지러 간다 (2단계로 이어짐)
  at(av, 0); at(friend, 2); at(foe, 8); foe.y -= 40;
  const findRevengeDay = (from: number) => {
    let d = from;
    while (hash01(av.id, foe.id, d * 24 + 10 + 601) >= 0.45) d++;
    return d;
  };
  const firstSlanderDay = findRevengeDay(dayOf());
  G.mins = firstSlanderDay * 1440 + 10 * 60;
  av.thoughts = [{ targetId: foe.id, kind: 'oldGrudge', strength: -100, day: dayOf(), expires: dayOf() + 60 }];
  assert.equal(stepRevenge(), 1, '원수에게 앙심을 품은 사람이 앙갚음을 꾀해야 함');
  assert.equal(av.revengeSlanders?.[foe.id], 1);
  const sl = G.rumorFeed[G.rumorFeed.length - 1];
  assert.equal(sl.distortedBy, av.id, '험한 말은 퍼뜨린 사람이 남아야 함');
  assert.equal(sl.actorId, foe.id);
  assert.ok(sl.heardBy.includes(friend.id) && !sl.heardBy.includes(foe.id), '곁에 있던 사람만 듣고 당사자는 처음엔 못 들어야 함');
  assert.equal(sl.toldBy?.[friend.id], av.id);
  tipOffDistortedRumors(firstSlanderDay);
  assert.equal(foe.confront?.targetId, av.id, '귀띔받은 당사자는 험한 말의 출처를 찾아가야 함');
  foe.confront = undefined;
  const feedLen = G.rumorFeed.length;
  G.mins += 1440;
  stepRevenge();
  assert.ok(G.rumorFeed.length === feedLen && !av.confront, '앙갚음을 꾀한 사람은 사흘 동안 다시 나서지 않아야 함');

  const secondSlanderDay = findRevengeDay(firstSlanderDay + 3);
  G.mins = secondSlanderDay * 1440 + 10 * 60;
  assert.equal(stepRevenge(), 1);
  assert.equal(av.revengeSlanders?.[foe.id], 2);
  assert.equal(av.confront, undefined);

  // 같은 사람을 두 번 험담한 뒤에는 자기보호가 높아도 직접 찾아간다.
  const pursuitDay = findRevengeDay(secondSlanderDay + 9);
  G.mins = (pursuitDay - 9) * 1440 + 10 * 60;
  const oldFeud = addChronicle({ kind: 'feud', text: 'old feud', who: [av.id, foe.id] });
  G.mins = pursuitDay * 1440 + 10 * 60;
  addChronicle({ kind: 'brawl', text: 'unrelated brawl', who: [av.id, friend.id] });
  av.thoughts = addThought(av.thoughts, { targetId: foe.id, kind: 'brawl', strength: -100, day: dayOf(), expires: dayOf() + 8, causeId: oldFeud.id });
  const beforePursuit = G.rumorFeed.length;
  assert.equal(stepRevenge(), 1);
  const pursuit = av.confront!;
  assert.equal(pursuit?.why, 'revenge', '원수를 직접 찾아가야 함');
  assert.equal(pursuit.targetId, foe.id);
  assert.equal(pursuit.until, (pursuitDay + 1) * 1440 + 21 * 60);
  assert.equal(av.revengeSlanders?.[foe.id], undefined);
  assert.equal(G.rumorFeed.length, beforePursuit);

  at(av, 0); at(foe, 8);
  av.lastConflictDay = undefined; foe.lastConflictDay = undefined;
  assert.equal(stepConfront(av, walk), true);
  assert.equal(av.key, 'confront');
  assert.ok(av.path.length > 0);
  G.mins = pursuitDay * 1440 + 22 * 60 + 2;
  assert.equal(stepConfront(av, walk), false);
  assert.equal(av.confront, pursuit);
  assert.equal(av.key, null);
  assert.deepEqual(av.path, []);

  G.mins = (pursuitDay + 1) * 1440 + 6 * 60;
  av.key = 'sleep';
  assert.equal(stepConfront(av, walk), false);
  assert.equal(av.confront, pursuit);
  assert.equal(av.key, 'sleep');
  av.key = 'noon';
  assert.equal(stepConfront(av, walk), true);
  assert.equal(av.key, 'confront');
  for (let i = 0; i < 9 && av.confront; i++) assert.equal(stepConfront(av, walk), true);
  assert.equal(av.confront, undefined);
  const revenge = G.chronicle.find((e) => e.kind === 'revenge' && e.who.includes(av.id));
  assert.ok(revenge, '앙갚음은 연대기에 남아야 함');
  assert.equal(revenge.day - oldFeud.day, 10);
  assert.equal(revenge.causeId, oldFeud.id, '앙갚음은 10일 전 두 사람의 원수 사건과 이어져야 함');
  assert.equal(av.lastConflictDay, dayOf(), '찾아간 사람은 원수와 시비가 붙어야 함');

  // 기한이 지난 추적은 상대가 잠들어 있어도 취소한다.
  av.confront = pursuit;
  foe.key = 'sleep';
  G.mins = pursuit.until;
  assert.equal(stepConfront(av, walk), false);
  assert.equal(av.confront, pursuit);
  G.mins += 2;
  assert.equal(stepConfront(av, walk), false);
  assert.equal(av.confront, undefined);
  foe.key = 'noon';

  // 두 사람 모두와 가까운 마음 넓은 이웃이 저녁에 불러 앉혀 원한을 풀어 준다
  const lastConflict = G.chronicle.at(-1)!;
  G.mins += 6 * 1440;
  mid.tr.인정 = 90;
  ensureNpcRel(mid, av.id, av.name)!.score = 40;
  ensureNpcRel(mid, foe.id, foe.name)!.score = 40;
  ensureNpcRel(av, foe.id, foe.name)!.score = -20;
  ensureNpcRel(foe, av.id, av.name)!.score = -20;
  av.revengeSlanders = { [foe.id]: 2, [friend.id]: 1 };
  foe.revengeSlanders = { [av.id]: 1 };
  av.tr.의리 = 80; foe.tr.의리 = 80;
  av.lastConflictDay = undefined; foe.lastConflictDay = undefined;
  const [lo48, hi48] = av.id < foe.id ? [av.id, foe.id] : [foe.id, av.id];
  let d48c = dayOf();
  while (hash01(lo48, hi48, d48c + 701) >= 0.35) d48c++;
  assert.equal(stepReconcile(d48c), 1, '이웃이 원수 사이를 화해시켜야 함');
  assert.ok(!av.life!.ties.some((t) => t.targetId === foe.id && t.kind === '원수') && !foe.life!.ties.some((t) => t.targetId === av.id && t.kind === '원수'), '화해하면 원수 인연이 지워져야 함');
  assert.deepEqual(av.revengeSlanders, { [friend.id]: 1 });
  assert.deepEqual(foe.revengeSlanders, {});
  const rc = G.chronicle[G.chronicle.length - 1];
  assert.equal(rc.kind, 'reconcile');
  assert.ok(av.thoughts?.some((t) => t.kind === 'reconcile' && t.causeId === rc.id && t.strength > 0));
  assert.ok(foe.thoughts?.some((t) => t.kind === 'reconcile' && t.causeId === rc.id && t.strength > 0));
  assert.equal(rc.causeId, lastConflict.id, '화해는 5일을 넘긴 두 사람의 최근 사건과 이어져야 함');
  assert.ok(chainOf(rc).some((e) => e.kind === 'revenge'), '화해는 앞선 앙갚음과 사슬로 이어져야 함');
  assert.equal(av.dramaState?.kind, 'reconcile');

  // 연대기 뒷말: 얽히지 않은 주민은 최근 큰일을 입에 올린다
  for (const r of G.rumorFeed) r.heardBy = r.heardBy.filter((id) => id !== gossiper.id);
  while (hash01(gossiper.id, dayOf(), G.mins + 23) >= 0.6) G.mins += 1;
  const gl = rumorLineForNpc(gossiper, dayOf());
  // 세 고리 넘게 이어진 이야기면 처음부터 들려준다(village/stories.ts storyTell). 어느 쪽이든 최근 큰일 문장이 들어 있다
  assert.ok(gl?.includes(rc.text), '연대기의 최근 큰일이 뒷말로 돌아야 함: ' + gl);
}

// 49. 목표 장부 · 시작 직후 소식 방문자 · 광장 안내판 & 중앙 여관 브리핑 · 구 세이브 호환
{
  initVillage();
  G.paused = false;
  while (dialogOpen()) dialogKey('Escape');

  // (1) 목표 장부의 메인·서브 목표 및 이미 아는 소식
  P.story = 'free';
  P.gone = false;
  P.mat = '점토';
  P.matKind = 'earth';
  P.notes = ['몸 바꾸기는 자기 몸을 자기 재질로 바꾸는 것이다.'];
  G.money = 77;
  G.crisis = { kind: 'bear', untilDay: dayOf() + 2, reason: '숲에 곰이 늘어 고기 공급이 막혔다', goods: ['meat', 'hide'] };
  G.shortage = { meat: 2, wheat: 1 };
  const nHouseA = houses.find((h) => h !== P.home && !h.visitor && family(h).length > 0)!;
  const nHouseB = houses.find((h) => h !== P.home && h !== nHouseA && !h.visitor && family(h).length > 0)!;
  nHouseA.hunger = 2;
  nHouseB.noStone = true;
  G.clues = ['start', 'scene'];
  G.mysteryEnd = '';
  addChronicle({ kind: 'brawl', text: '장터 앞에서 둘이 주먹을 주고받았다.', who: [] });
  rumor('중앙 여관에 곰 고기 값이 뛰었다는 말이 돈다.');

  const journal = objectiveJournal();
  assert.equal(journal.main.title, '엠버리에서 살아가기');
  assert.ok(journal.side.some((goal) => goal.title.includes('현자의 집')));
  assert.ok(journal.personal[0].includes('77닢') && journal.personal[0].includes('점토') && journal.personal[0].includes('수첩 1줄'));
  assert.equal(journal.news.length, 0, '아직 듣지 못한 연대기와 소문은 목표 장부에 나오지 않는다');
  assert.equal(JSON.stringify(journal).includes('기둥'), false, '[목표] 안내 문구에 기둥이라는 단어가 노출되지 않아야 함');

  P.story = 'ch6';
  P.arm = { name: '친구', hunger: 59 };
  const ch6Main = objectiveJournal().main;
  assert.equal(ch6Main.title, '스무 살이 될 때까지 버티기');
  assert.ok(!objectiveJournal().side.some((goal) => goal.id === 'arm'));
  P.arm.hunger = 60;
  assert.deepEqual(objectiveJournal().main, ch6Main, '오른팔이 배고파도 다음 이야기 행동을 유지한다');
  assert.equal(objectiveJournal().side[0].id, 'arm');
  assert.equal(objectiveJournal().side[0].urgent, true);

  const browser = globalThis as Record<string, unknown>;
  const previousDocument = browser.document;
  const previousImage = browser.Image;
  browser.document = { querySelector: () => null, createElement: () => ({ getContext: () => ({ save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, fillRect() {}, strokeRect() {}, drawImage() {} }) }) };
  browser.Image = class {
    onload?: () => void;
    set src(_url: string) { this.onload?.(); }
  };
  try {
    initScreen();
    const click = (id: string, x: number, y: number) => {
      clearHits();
      drawPanels();
      const hit = hitAt(x, y);
      assert.equal(hit?.id, id);
      hit?.fn();
    };
    openObjectives();
    assert.equal(panelOpen(), true, '목표 장부가 다른 패널과 같은 방식으로 열린다');
    assert.equal(dialogOpen(), false);
    click('goals-main', 24, 44);
    click('goals-list', 24, 158);
    click('goals-arm', 24, 91);
    click('goals-list', 24, 158);
    click('goals-status', 24, 158);
    click('goals-close', 270, 158);
    assert.equal(panelOpen(), false, '상황 화면에서도 장부를 닫을 수 있다');
    P.wantedLevel = 1;
    P.jailedUntil = G.mins + 20;
    P.hunger = 1;
    openObjectives();
    click('goals-next', 156, 158);
    click('goals-mystery', 24, 91);
    click('goals-list', 24, 158);
    click('goals-mystery', 24, 91);
    closePanel();
    assert.equal(panelOpen(), false);
    P.wantedLevel = 0;
    P.jailedUntil = 0;
    P.hunger = 0;

    // [인연] 창: 이름을 아는 이웃만 인연 순으로 초상화 카드에 오르고, 카드를 누르면 인물 카드가 열린다
    const others = G.npcs.filter((n) => n.home !== P.home && !n.isPlayer);
    const [close1, close2, stranger] = others;
    const metBefore = G.npcs.map((n) => [n, n.met, n.bond] as const);
    for (const n of G.npcs) n.met = false;
    Object.assign(close1, { met: true, bond: 45 });
    Object.assign(close2, { met: true, bond: 95 });
    stranger.bond = 100;
    const ownFamily = G.npcs.find((n) => n.home === P.home);
    if (ownFamily) ownFamily.met = true;
    assert.deepEqual(socialList(), [close2, close1], '[인연] 창은 이름을 아는 이웃만, 인연이 깊은 사람부터 보여 줘야 함');
    openStats();
    click('grim-tab-social', 90, 8);
    assert.equal(panel.kind, 'social', '[내 정보]에서 [인연] 탭을 누르면 인연 창이 열려야 함');
    click(`social-card-${close2.id}`, 30, 50);
    assert.equal(recordOpen(), true, '이웃 카드를 누르면 그 사람의 인물 카드가 열려야 함');
    closeRecord();
    assert.equal(panel.kind, 'social', '인물 카드를 닫으면 인연 창으로 돌아와야 함');
    click('grim-tab-stats', 30, 8);
    assert.equal(panel.kind, 'stats');
    closePanel();
    for (const [n, met, bond] of metBefore) Object.assign(n, { met, bond });
  } finally {
    clearHits();
    if (previousDocument === undefined) delete browser.document;
    else browser.document = previousDocument;
    browser.Image = previousImage;
  }
  P.arm = null;

  // (2) 시작 직후 '소식 전하는 이웃' 방문 이벤트 (P.gone=true는 무시, 중복 발동 금지)
  P.story = 'free';
  P.gone = true;
  G.introVisitorDone = false;
  G.mins = JDAY * 1440 + 17 * 60 + 30;
  maybeIntroVisitor(JDAY, 17 * 60 + 30);
  assert.equal(G.introVisitorDone, false, '관찰 모드(P.gone)에서는 방문 이벤트가 돌지 않아야 함');
  assert.equal(dialogOpen(), false);

  P.gone = false;
  P.x = TX + 20;
  P.y = TY + 20;
  for (const n of G.npcs) if (n.key === 'sleep') n.key = 'noon';
  maybeIntroVisitor(JDAY, 17 * 60 + 30);
  assert.equal(G.introVisitorDone, true, '자유 시작 1일 차 17:30에 방문 이벤트가 완료되어야 함');
  assert.equal(dialogOpen(), true, '방문자가 다가와 대화를 걸어야 함');
  assert.ok(G.npcs.some((n) => n.speech?.text.includes('광장') && Math.max(Math.abs(n.x - P.x), Math.abs(n.y - P.y)) <= 3), '방문자가 주인공 곁에서 광장/여관을 안내해야 함');
  for (let i = 0; i < 40 && dialogOpen(); i++) dialogKey('Escape');

  // 중복 발동 방지 확인 & main 2일 차 08:30 동작 확인
  maybeIntroVisitor(JDAY + 1, 8 * 60 + 30);
  assert.equal(dialogOpen(), false, '이미 introVisitorDone이면 중복 발동하지 않아야 함');

  G.introVisitorDone = false;
  P.story = 'main';
  maybeIntroVisitor(61, 8 * 60 + 30); // 새해 봄 2일 08:30 (본편 2일 차)
  assert.equal(G.introVisitorDone, true, '본편 2일 차 08:30에도 방문 이벤트가 작동해야 함');
  for (let i = 0; i < 40 && dialogOpen(); i++) dialogKey('Escape');

  // (3) 광장 안내판 & 중앙 여관 주인 브리핑
  rumor('장터에서 내일 밀을 들여온다는 소문이 돈다.');
  const briefingRumor = G.rumorFeed.at(-1)!;
  const brBoard = villageBriefingText('board');
  assert.ok(brBoard.includes('고기(급구 ×2)') && brBoard.includes('곰 출몰 위기') && brBoard.includes('장터 앞에서 둘이'), '브리핑에 품귀·위기·최근 연대기가 모두 포함되어야 함');
  assert.ok(brBoard.includes('굶는 집 1가구') && brBoard.includes('보온석 부족 1가구'), '공개 브리핑에는 재난 가구 수가 보여야 함');
  assert.ok(brBoard.includes(briefingRumor.t));
  const boardSign = SIGNPOSTS.find((s) => s.kind === 'board')!;
  assert.ok(boardSign, '광장 안내판 좌표가 존재해야 함');
  readSign(boardSign);
  assert.equal(dialogOpen(), true);
  dialogKey('2'); // [요즘 마을 돌아가는 일을 묻는다]
  assert.equal(dialogOpen(), true, '광장 안내판에서 마을 브리핑 대화창이 열려야 함');
  for (let i = 0; i < 40 && dialogOpen(); i++) dialogKey('Escape');

  const innOwner = G.npcs.find((n) => n.job === '여관 주인')!;
  G.mysteryEnd = 'silent'; // 기둥 사건 추궁 대신 여관 주인 상점·브리핑 메뉴가 열리도록 마무리 상태
  G.sel = innOwner;
  innOwner.key = 'inn';
  innOwner.x = innH.floors[0][0];
  innOwner.y = innH.floors[0][1];
  P.x = innOwner.x;
  P.y = innOwner.y + 1;
  P.facing = [0, -1];
  P.wantedLevel = 0;
  P.form = 'human';
  talk();
  assert.equal(dialogOpen(), true, '여관 주인 대화창이 열려야 함');
  dialogKey('2'); // [요즘 마을 돌아가는 일을 묻는다]
  assert.equal(dialogOpen(), true, '여관 주인에게서 마을 브리핑이 열려야 함');
  for (let i = 0; i < 40 && dialogOpen(); i++) dialogKey('Escape');
  assert.equal(dialogOpen(), false, '여관 주인 브리핑 창이 닫혀야 함');

  // (4) save.ts 구 세이브 호환성: introVisitorDone 누락 시 false, 저장 시 보존
  assert.equal(G.paused, false, '저장 전 paused=false여야 함');
  assert.equal(G.monthRun, null, '저장 전 monthRun=null이어야 함');
  saveGame();
  const rawSave = JSON.parse(storage.get('midas-deungjan-v15')!);
  assert.equal(rawSave.introVisitorDone, true, '첫 저장에 introVisitorDone=true가 저장되어야 함: ' + logLines.slice(-3).join(' | '));
  assert.deepEqual(rawSave.rumorFeed.find((r: { id: number }) => r.id === briefingRumor.id)?.playerHeard, { day: dayOf() });
  delete rawSave.introVisitorDone;
  storage.set('midas-deungjan-v15', JSON.stringify(rawSave));
  loadGame();
  assert.equal(G.introVisitorDone, false, '구 세이브에 introVisitorDone이 없으면 false로 복구되어야 함');
  assert.deepEqual(G.rumorFeed.find((r) => r.id === briefingRumor.id)?.playerHeard, { day: dayOf() });
  G.introVisitorDone = true;
  saveGame();
  const rawSave2 = JSON.parse(storage.get('midas-deungjan-v15')!);
  assert.equal(rawSave2.introVisitorDone, true, '두번째 저장에 introVisitorDone=true가 저장되어야 함: ' + logLines.slice(-3).join(' | '));
  loadGame();
  assert.equal(G.introVisitorDone, true, 'introVisitorDone=true 저장 후 불러오기 시 유지되어야 함');
}

// 50. 등잔주 현자 살해 미스터리: 판마다 달라지는 범인 · 0~4단계 꼬리물기 수사 · [목표] 연동 · 비살상 자백 · 3가지 결말 · 구 세이브 호환
{
  const closeAll = () => {
    for (let i = 0; i < 40 && dialogOpen(); i++) {
      dialogKey('1');
      dialogKey('Escape');
    }
    while (dialogOpen()) dialogKey('Escape');
    G.paused = false;
  };

  // (1) 판마다 달라지는 범인 배정 확인
  const seenCulprits = new Set<number>();
  for (const s of [412, 413, 414, 415, 417, 419]) {
    seedEvents(s);
    initVillage();
    assert.ok(G.mystery && G.culprit, '새 게임 시작 시 G.mystery와 G.culprit가 초기화되어야 함');
    assert.equal(G.mystery.culpritId, G.culprit.id);
    assert.ok(G.mystery.suspectIds.includes(G.culprit.id) && G.mystery.suspectIds.length >= 2 && G.mystery.suspectIds.length <= 3, '용의자 후보는 진범 포함 2~3명이어야 함');
    assert.ok(G.mystery.motive && G.mystery.weaponTrace && G.mystery.alibiGap, '범행 동기·흉기 흔적·알리바이 공백이 생성되어야 함');
    seenCulprits.add(G.mystery.culpritId);
  }
  assert.ok(seenCulprits.size >= 2, `시드마다 범인이 달라져야 함: ${seenCulprits.size}`);

  // (2) P.gone 관찰 모드에서는 자동 유입/동요가 작동하지 않아야 함
  seedEvents(412);
  initVillage();
  G.paused = false;
  while (dialogOpen()) dialogKey('Escape');
  P.story = 'free';
  P.gone = true;
  P.x = pillarH.door[0];
  P.y = pillarH.door[1] + 1;
  stepMysteryProximity();
  assert.equal(G.mystery!.nearNoticed, false, '관찰 모드(P.gone)에서는 근접 안내가 뜨지 않아야 함');

  // (3) 0단계 유입 -> 1단계 현장 감식 -> 2단계 대장간/창고 & 저녁 여관 알리바이 -> 3단계 동요 & 추궁 -> 4단계 결말
  P.gone = false;
  P.form = 'human';
  assert.ok(!objectiveJournal().side.some((goal) => goal.id === 'mystery'), '발견하기 전에는 현자 사건을 표시하지 않는다');
  stepMysteryProximity();
  assert.equal(G.mystery!.nearNoticed, true, '현자의 빈집 근처에서 문단속 이상 징후가 떠야 함');
  assert.ok(objectiveJournal().side.some((goal) => goal.id === 'mystery' && goal.next.includes('0단계')), '발견한 현자 사건은 서브 목표로 표시한다');
  closeAll();

  // 문 앞 [말 걸기] -> 방 안 감식 (1단계 완료 -> 2단계)
  P.x = pillarH.door[0];
  P.y = pillarH.door[1] + 1;
  inspectPillarMenu();
  assert.equal(dialogOpen(), true);
  dialogKey('1'); // 안으로 들어가 방 안을 감식한다
  closeAll();
  assert.equal(G.mystery!.inspectedScene, true);
  assert.equal(G.mystery!.stage, 2);
  assert.ok(mysteryObjective()!.includes('2단계') && mysteryObjective()!.includes('대장간'), '1단계 감식 후 대장간/창고 힌트가 떠야 함');

  // 2단계a: 대장간(대장장이)에게 그을음 묻기
  const smith = G.npcs.find((n) => n.job === '대장장이')!;
  const sOpt = mysteryOptions(smith).find((o) => o.label.includes('그을음'));
  assert.ok(sOpt, '대장장이에게 그을음을 묻는 선택지가 있어야 함');
  sOpt!.fn!();
  closeAll();
  assert.equal(G.mystery!.askedSmithOrDepot, true);
  assert.ok(mysteryObjective()!.includes('17:00~21:00'), '대장간 탐문 후 저녁 여관 시간대 힌트가 떠야 함');

  // 2단계b: 저녁 여관(17:00~21:00)에서 탐문
  const innKeeper = G.npcs.find((n) => n.job === '여관 주인')!;
  innKeeper.x = innH.floors[0][0];
  innKeeper.y = innH.floors[0][1];
  P.x = innKeeper.x;
  P.y = innKeeper.y + 1;
  G.mins = dayOf() * 1440 + 18 * 60;
  const innOpt = mysteryOptions(innKeeper).find((o) => o.label.includes('여관 뒷문'));
  assert.ok(innOpt, '여관 주인에게 뒷문 그림자를 묻는 선택지가 있어야 함');
  innOpt!.fn!();
  closeAll();
  assert.equal(G.mystery!.askedInn, true);
  assert.equal(G.mystery!.stage, 3);
  assert.ok(mysteryObjective()!.includes('3단계'), '[목표] ③이 3단계 힌트를 표시해야 함');

  // 3단계: 일정 시간 후 범인의 동요 (광장 누명 시비) + 단둘이 추궁으로 물증 확보
  G.mins = (G.mystery!.stage3At ?? G.mins) + 120;
  G.mins = (dayOf() + 1) * 1440 + 14 * 60;
  const culprit50 = G.npcs.find((n) => n.id === G.mystery!.culpritId)!;
  culprit50.key = 'noon';
  culprit50.jailedUntil = undefined;
  mysteryEvents(dayOf(), 14 * 60);
  assert.equal(G.mystery!.agitated, true, '3단계에서 일정 시간이 지나면 범인이 동요해 누명 소문을 내야 함');

  // 무고한 용의자 소명 -> 진범 단둘이 추궁
  // 다른 주민은 범인에게서 멀리 떨어진 지도 끝으로 보낸다 (곁에 있으면 싸움에 끼어든다)
  for (const n of G.npcs) if (n !== culprit50) n.y = culprit50.y > 170 ? 2 : 335;
  P.x = culprit50.x;
  P.y = culprit50.y + 1;
  const qOpt = mysteryOptions(culprit50).find((o) => o.label.includes('알리바이'));
  assert.ok(qOpt, '용의자 추궁 선택지가 열려야 함');
  qOpt!.fn!();
  assert.equal(G.mystery!.stage, 4);
  assert.ok(G.mystery!.evidenceName === '그림자 단검 조각' || G.mystery!.evidenceName === '배후 밀서', '물증이 확보되어야 함');
  closeAll();
  assert.equal(JSON.stringify(objectiveJournal()).includes('기둥'), false, '미스터리 진행 중에도 [목표]에 기둥 단어가 없어야 함');

  // (4) 비살상 제압을 통한 자백 + 결말 1(고발)·결말 2(도주 방조)·결말 3(약점 거래) 검증
  // 4-A. 전투 중 비살상 제압 후 처분 연결 확인
  G.mysteryEnd = '';
  G.mystery!.confessedInCombat = false;
  culprit50.x = P.x + 1;
  culprit50.y = P.y;
  setDuelKinds(['forestKing']);
  startCombat([culprit50], '선제공격');
  setDuelKinds(null);
  assert.ok(CB);
  const cFighter = CB!.fighters.find((f) => f.ref === culprit50)!;
  cFighter.status.subdued = true;
  checkEnd();
  assert.equal(CB, null, '진범 비살상 제압 시 전투가 종료되어야 함');
  assert.equal(G.mystery!.confessedInCombat, true, '비살상 제압 시 자백 플래그가 서고 결말 창이 열려야 함');
  assert.equal(dialogOpen(), true);
  // 결말 ① 경비대장에게 고발 (+120닢 · 구금)
  const moneyBefore50 = G.money;
  const cap50 = G.npcs.find((n) => n.job === '경비대장')!;
  const capBondBefore = cap50.bond ?? 0;
  dialogKey('1'); // say
  dialogKey('1'); // 결말 ① 선택
  closeAll();
  assert.equal(G.mysteryEnd, 'told');
  assert.equal(G.money, moneyBefore50 + 120, '결말 ① 고발 시 포상금 120닢을 받아야 함');
  assert.ok((cap50.bond ?? 0) >= capBondBefore + 20, '결말 ① 고발 시 경비대장 신뢰가 올라야 함');
  assert.ok((culprit50.jailedUntil ?? 0) > G.mins, '결말 ① 고발 시 진범이 구금되어야 함');
  assert.equal(canWorkNpc(culprit50), false, '구금된 범인은 일과·역할을 수행할 수 없어야 함');

  // 4-B. 결말 ② 침묵하고 도주 방조 (가족 인연 +40 · LifeRecord)
  seedEvents(413);
  initVillage();
  G.paused = false;
  while (dialogOpen()) dialogKey('Escape');
  const famCulprit = G.npcs.find((n) => n.home && n.home !== P.home && !n.home.visitor && family(n.home).length >= 2 && !['영주', '경비대장', '교사', '아이', '학생'].includes(n.job))!;
  G.culprit = famCulprit;
  G.mystery!.culpritId = famCulprit.id;
  G.mystery!.stage = 4;
  G.mystery!.evidenceName = '그림자 단검 조각';
  G.mystery!.confessedInCombat = true;
  G.mysteryEnd = '';
  const famMember = family(famCulprit.home).find((m) => m !== famCulprit)!;
  const famBondBefore = famMember.bond ?? 0;
  G.sel = famCulprit;
  P.x = famCulprit.x;
  P.y = famCulprit.y + 1;
  talk();
  dialogKey('Enter');
  dialogKey('Enter');
  dialogKey('2'); // ② 침묵하고 도주 방조
  closeAll();
  assert.equal(G.mysteryEnd, 'silent');
  assert.equal(G.npcs.includes(famCulprit), false, '결말 ② 도주 방조 시 범인이 마을에서 떠나야 함');
  assert.ok((famMember.bond ?? 0) >= famBondBefore + 40, '결말 ② 시 범인 가족 인연이 +40 올라야 함');
  assert.ok(famMember.life?.rels?.[-1]?.memories.some((m) => m.includes('잿빛 하류')), '결말 ② 시 가족 LifeRecord 양면 기억이 남아야 함');

  // 4-C. 결말 ③ 약점 거래 및 배후 추적 + 구 세이브 호환
  G.mysteryEnd = '';
  G.mystery!.foreignPlotClue = false;
  G.culprit = famMember;
  G.mystery!.culpritId = famMember.id;
  G.mystery!.confessedInCombat = true;
  G.sel = famMember;
  P.x = famMember.x;
  P.y = famMember.y + 1;
  talk();
  dialogKey('Enter');
  dialogKey('Enter');
  dialogKey('3'); // ③ 약점 거래 및 배후 추적
  closeAll();
  assert.equal(G.mysteryEnd, 'blackmail');
  assert.equal(G.mystery!.foreignPlotClue, true, '결말 ③ 시 이웃 주 밀정 배후 단서 플래그가 열려야 함');

  // save/load 호환 검증 (구 세이브 mystery 누락 복구 + 신 세이브 유지)
  saveGame();
  const savedM = JSON.parse(storage.get('midas-deungjan-v15')!);
  assert.ok(savedM.mystery && savedM.mystery.foreignPlotClue === true);
  delete savedM.mystery;
  storage.set('midas-deungjan-v15', JSON.stringify(savedM));
  loadGame();
  assert.ok(G.mystery && G.mystery.foreignPlotClue === true && G.mystery.stage === 4, '구 세이브(mystery 누락)도 안전하게 복원되어야 함');
}

// ───────── 51. 상황 선택형 길 위 조우 3종 · 뒤틀린 식구 야간 배식 일과 (방식 A) · 저장 호환 ─────────
{
  seedEvents(412);
  initVillage();
  G.paused = false;
  while (dialogOpen()) dialogKey('Escape');

  const closeRoadDialogs = () => {
    let guard = 0;
    while (dialogOpen() && guard++ < 20) {
      dialogKey('Enter');
    }
    if (storeOpen()) closeStore();
    G.paused = false;
  };

  // (1) 위기 연동 8~12칸 앞 스폰 + 거리 6~7칸 선제 선택 + 강가 안개 사연 뒤틀린 자 + 옛 이름 부르기(pacify)
  G.crisis = { kind: 'bandit', reason: '서쪽 도적', goods: ['wheat'], day: 1, ttl: 3 };
  G.lastRoadEncounterMins = -9999;
  P.lastEnc = -999;
  const wp = wasteT[Math.floor(wasteT.length / 2)]!;
  P.x = wp[0];
  P.y = wp[1];
  P.facing = [1, 0];
  addItem(P.inv, 'bread', 2);

  // force=false로도 외곽 위기 스폰 가능하도록 쿨타임/지역 확인
  G.lastRoadEncounterKind = '';
  for (let tries = 0; tries < 250 && !G.foes.some((f) => f.roadGuard); tries++) {
    G.lastRoadEncounterMins = -9999;
    G.lastRoadEncounterKind = '';
    maybeEncounter(false);
  }
  const banditGuard = G.foes.find((f) => f.roadGuard && f.kind === 'bandit');
  assert.ok(banditGuard, '도적 위기 시 외곽 진행 방향 앞쪽 나무·바위 뒤편에 도적이 스폰되어야 함');
  assert.equal(G.lastRoadEncounterKind, 'crisisBandit', '도적 위기 조우 시 직전 유형이 crisisBandit으로 기록되어야 함');
  assert.equal(canTriggerRoadEncounter(), false, '조우 직후에는 24시간(1440분) 공통 쿨타임이 잠겨야 함');
  assert.equal(ROAD_ENCOUNTER_COOLDOWN, 1440);
  // 23시간 뒤(1380분)에도 잠겨 있어야 하며, 24시간 이후 crisisBandit 연속 중복이 금지되어야 함
  G.foes = G.foes.filter((f) => !f.roadGuard);
  G.mins += 1380;
  for (let i = 0; i < 40; i++) maybeEncounter(false);
  assert.equal(G.foes.some((f) => f.roadGuard), false, '1440분 경과 전에는 어떤 길 위 조우도 발동하지 않아야 함');
  G.mins += 100;
  for (let tries = 0; tries < 250 && !G.foes.some((f) => f.roadGuard); tries++) {
    G.lastRoadEncounterMins = -9999;
    maybeEncounter(false);
  }
  assert.notEqual(G.lastRoadEncounterKind, 'crisisBandit', '직전과 같은 조우 유형(crisisBandit)은 두 번 연속 걸리지 않아야 함');
  G.foes = G.foes.filter((f) => !f.roadGuard);
  G.lastRoadEncounterKind = '';
  G.lastRoadEncounterMins = -9999;
  for (let tries = 0; tries < 250 && !G.foes.some((f) => f.roadGuard); tries++) {
    G.lastRoadEncounterMins = -9999;
    G.lastRoadEncounterKind = '';
    maybeEncounter(false);
  }
  const banditGuard2 = G.foes.find((f) => f.roadGuard && f.kind === 'bandit')!;
  const spawnDist = Math.max(Math.abs(banditGuard2.x - P.x), Math.abs(banditGuard2.y - P.y));
  assert.ok(spawnDist >= 6 && spawnDist <= 15, `스폰 거리가 8~12칸대여야 함 (실제 ${spawnDist})`);

  // 거리 6칸으로 접근 시 전투 전 선택창 발동
  banditGuard2.x = P.x - 6;
  banditGuard2.y = P.y;
  for (const o of G.foes) if (o.roadGuard && o !== banditGuard2) { o.x = banditGuard2.x; o.y = banditGuard2.y; }
  assert.equal(stepRoadGuardProximity(), true, '거리 6~7칸 이내 접근 시 선제 선택창이 열려야 함');
  assert.equal(dialogOpen(), true);
  assert.equal(CB, null, '선제 선택창 단계에서는 곧바로 전투에 돌입하지 않아야 함');
  // 도적 무리는 지도 전투 대신 대치 전투로 넘어간다 (적 무리 3단계, combat/duel.ts). 화면 대신 받은 옵션만 본다
  const roadCap: { opts?: DuelOptions; done?: (b: DuelBattle) => void } = {};
  setDuelView((o, _w, done) => {
    roadCap.opts = o;
    roadCap.done = done;
    return { destroy() {} };
  });
  const roadGroup = G.foes.filter((f) => f.roadGuard);
  dialogKey('3'); // ③ 다가가 맞선다 -> 전투 진입
  assert.ok(!CB && duelOpen(), '맞서기 선택 시 도적 무리와 대치 전투에 돌입해야 함');
  assert.equal((roadCap.opts?.pack ?? []).length, roadGroup.length - 1, '함께 선 도적이 모두 맞은편 무리로 선다');
  const roadB = newBattle(roadCap.opts!);
  roadB.over = 'fled';
  roadCap.done!(roadB);
  setDuelView(null);
  assert.ok(!duelOpen(), '달아나면 세계로 돌아온다');
  assert.ok(roadGroup.every((f) => !f.provoked), '달아나면 도적 무리 모두 더 쫓아오지 않는다');
  closeRoadDialogs();

  // 미다스 강가 안개 근처에서 Foe.life 가진 뒤틀린 자 생성 및 전투 중 옛 이름 부르기(pacify) 확인
  G.crisis = null;
  const bp = bankT[Math.floor(bankT.length / 2)]!;
  P.x = bp[0] - 2;
  P.y = bp[1];
  P.facing = [-1, 0];
  G.foes = G.foes.filter((f) => f.kind !== 'tw' || f.aquatic);
  for (let tries = 0; tries < 250 && !G.foes.some((f) => f.roadGuard && f.kind === 'tw'); tries++) {
    G.lastRoadEncounterMins = -9999;
    G.lastRoadEncounterKind = '';
    maybeEncounter(false);
  }
  const mistTw = G.foes.find((f) => f.roadGuard && f.kind === 'tw');
  assert.ok(mistTw && mistTw.life?.humanName, '강가 안개 근처에서는 사람 시절 사연(Foe.life)을 가진 뒤틀린 자가 등장해야 함');
  mistTw!.roadGuard = false;
  mistTw!.hp = Math.floor(mistTw!.max * 0.5);
  setDuelKinds(['forestKing', 'bear', 'bandit', 'wandBandit', 'snake', 'moose']);
  try {
    startCombat([mistTw!], '선제공격');
    assert.ok(CB);
    assert.ok(playerSelfActions().some((a) => a.id === 'talk'), '사연 있는 뒤틀린 자 전투에서도 말 걸기(먹을 것 건네기)가 열려야 함');
    openCombatTalkMenu();
    assert.ok(lastChoiceLabels().length > 0, '뒤틀린 자에게 말 걸기 창이 떠야 함');
    assert.equal(lastChoiceLabels().some((l) => l.includes('옛 이름')), false, '옛 이름 부르기는 없앴다 (세계관 44번)');
    for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Escape');
    endCombat(true);
  } finally {
    setDuelKinds(null);
  }
  closeRoadDialogs();

  // (2) 외지인 방문객: 바퀴 부러진 행상인(기력 10 수리 -> 30% 도매 상점) · 다친 사냥꾼 부축(의원/여관 호송 완료)
  G.npcs = G.npcs.filter((n) => !n.roadRole);
  P.x = EXIT_W[0] + 10;
  P.y = EXIT_W[1];
  P.facing = [1, 0];
  P.stamina = 40;
  G.money = 100;
  G.lastRoadEncounterMins = -9999;
  G.lastRoadEncounterKind = 'wounded';
  G.lastRoadVisitorDay = -99;
  assert.equal(spawnRoadVisitor(true), true, '서쪽 큰길 외곽에 외지인 방문객이 배치되어야 함');
  const roadNpc = G.npcs.find((n) => !!n.roadRole)!;
  assert.equal(roadNpc.roadRole, 'peddler', '직전이 wounded이면 외지인은 peddler가 나와 연속 중복을 피해야 함');
  assert.equal(maybeMorningRoadVisitor(dayOf()), false, '하루 최대 1팀 이상 아침 방문객이 중복 생성되지 않아야 함');
  assert.ok(roadNpc.outsider, '길 위 방문객은 외지인이어야 함 (마을 주민 워프 금지)');
  if (roadNpc.roadRole === 'peddler') {
    P.x = roadNpc.x;
    P.y = roadNpc.y + 1;
    assert.equal(openRoadVisitorMenu(roadNpc), true);
    dialogKey('1'); // 기력 10 수레 수리
    assert.equal(roadNpc.roadSolved, true, '수레 수리 후 완료 표시되어야 함');
    assert.equal(P.stamina, 30, '수레 수리 시 기력 10이 소모되어야 함');
    dialogKey('1'); // 도매 상점 열기
    assert.equal(storeOpen(), true, '수리 보답으로 도매 상점 창이 열려야 함');
    closeStore();
    closeRoadDialogs();
    // 다친 사냥꾼 별도 배치 & 의원 부축 완료 테스트
    G.npcs = G.npcs.filter((n) => !n.roadRole);
    const hunterBefore = G.npcs.find((n) => n.job === '숲 사냥꾼' || n.job === '헌터');
    const hunterBondBefore = hunterBefore?.bond ?? 0;
    const wounded: Npc = {
      ...roadNpc,
      id: G.nextId++,
      job: '다친 사냥꾼',
      roadRole: 'wounded',
      hurtRoad: true,
      roadSolved: false,
      roadAid: false,
      follow: false,
      x: P.x + 1,
      y: P.y,
    };
    G.npcs.push(wounded);
    P.x = wounded.x;
    P.y = wounded.y + 1;
    assert.equal(openRoadVisitorMenu(wounded), true);
    dialogKey('2'); // 부축해서 데려다주기
    assert.equal(wounded.follow, true);
    assert.equal(wounded.roadAid, true);
    wounded.x = clinicH.door[0];
    wounded.y = clinicH.door[1] + 1;
    const moneyBeforeEscort = G.money;
    stepRoadsideWorldEffects();
    assert.equal(wounded.roadSolved, true);
    assert.equal(wounded.follow, false);
    assert.equal(G.money, moneyBeforeEscort + 35, '부축 호송 완료 시 사례금 35닢을 받아야 함');
    if (hunterBefore) assert.ok((hunterBefore.bond ?? 0) > hunterBondBefore, '헌터 인연이 올라야 함');
    closeRoadDialogs();
  } else {
    P.x = roadNpc.x;
    P.y = roadNpc.y + 1;
    assert.equal(openRoadVisitorMenu(roadNpc), true);
    dialogKey('2');
    roadNpc.x = clinicH.door[0];
    roadNpc.y = clinicH.door[1] + 1;
    stepRoadsideWorldEffects();
    assert.equal(roadNpc.roadSolved, true);
    closeRoadDialogs();
  }

  // (3) 야간 도둑 목격 & 뒤틀린 식구 야간 배식 일과(방식 A) & 물리적 흔적 & 구 세이브 호환
  const thief = G.npcs.find((n) => !n.outsider && n.home && n.home !== P.home && !n.home.visitor && n.job !== '아이' && n.job !== '학생')!;
  const targetHome = houses.find((h) => h !== thief.home && h !== P.home && !h.visitor)!;
  thief.theft = { victimIdx: B.indexOf(targetHome), phase: 'return', startedAt: G.mins };
  thief.x = thief.home.door[0];
  thief.y = thief.home.door[1] + 1;
  G.mins = dayOf() * 1440 + 23 * 60;
  const nightArrears = addChronicle({ kind: 'noStone', text: 'night arrears', houses: [B.indexOf(thief.home)] });
  P.x = thief.x;
  P.y = thief.y + 1;
  thief.witnessCooldownDay = undefined;
  assert.equal(stepNightWitness(), true, '밤 22:00~04:00 시야 7칸 내 실제 도둑 이동 목격 시 선택창이 떠야 함');
  assert.equal(dialogOpen(), true);
  dialogKey('3'); // 경비대에 알린다
  assert.ok((thief.jailedUntil ?? 0) > G.mins, '경비대에 알리면 도둑이 구금되어야 함');
  assert.equal(G.chronicle.at(-1)?.kind, 'theftCaught');
  assert.equal(G.chronicle.at(-1)?.causeId, nightArrears.id);
  thief.jailedUntil = undefined;
  closeRoadDialogs();

  const target = G.npcs.find((n) => n.home !== thief.home && n.life && n.job !== '아이');
  assert.ok(target);
  const nightFeud = addChronicle({ kind: 'feud', text: 'night feud', who: [thief.id, target.id] });
  G.mins += 10 * 1440;
  thief.confront = { targetId: target.id, why: 'revenge', hops: 0, until: G.mins + 60 };
  thief.key = 'idle';
  assert.equal(stepNightWitness(), false);
  assert.equal(dialogOpen(), false);
  thief.key = 'confront';
  assert.equal(stepNightWitness(), true);
  dialogKey('3');
  assert.equal(thief.confront, undefined);
  assert.equal(G.chronicle.at(-1)?.kind, 'revengeStopped');
  assert.equal(G.chronicle.at(-1)?.causeId, nightFeud.id);
  closeRoadDialogs();

  // 뒤틀린 식구 야간 배식 일과 (방식 A)
  const kinHouse = houses.find((h) => h !== P.home && h !== thief.home && !h.visitor && family(h).length >= 2)!;
  const [kinMember, feederNpc] = family(kinHouse);
  const hiddenTw = twistNpc(kinMember, 'desperate');
  hiddenTw.hidden = true;
  hiddenTw.settled = true;
  if (!secretForHouse(kinHouse)) {
    createSecret({ kind: 'twistedKin', house: kinHouse, culprit: feederNpc, hiddenFoe: hiddenTw, hiddenName: kinMember.name });
  }
  const kinSecret = secretForHouse(kinHouse)!;
  kinHouse.goods ??= {};
  kinHouse.goods.meat = 2;
  G.mins = (kinSecret.day + 3) * 1440 + 30; // 사흘 뒤 00:30
  const feedPlan = plan(feederNpc, 0);
  assert.equal(feedPlan.key, 'feedKin', '사흘 주기 새벽 00:00~02:00에 당사자에게 야간 배식 일과가 열려야 함');
  assert.ok(kinSecret.feedPos, '외곽 배식 지정 좌표(feedPos)가 설정되어야 함');

  // 도착 연출 & 깨어 있는 다른 주민 목격 소문 + 플레이어 목격 연결 + 이후 다시 은신
  feederNpc.x = kinSecret.feedPos![0];
  feederNpc.y = kinSecret.feedPos![1];
  P.x = feederNpc.x + (epass(feederNpc.x + 1, feederNpc.y) ? 1 : 0);
  P.y = feederNpc.y + (P.x === feederNpc.x ? 1 : 0);
  const previousCamera = { x: cam.camX, y: cam.camY };
  cam.camX = W;
  const feedWitness = G.npcs.find((n) => n.home !== kinHouse && !n.outsider && !n.jailedUntil)!;
  const originalWitness = { x: feedWitness.x, y: feedWitness.y, key: feedWitness.key };
  Object.assign(feedWitness, { x: feederNpc.x, y: feederNpc.y, key: 'idle' });
  resolveTwistedFeedArrival(feederNpc, kinSecret, kinSecret.feedPos!);
  assert.equal(dialogOpen(), false, '화면 밖 배식은 비밀 대화창을 열지 않는다');
  assert.equal(kinSecret.clues.includes('witness'), false);
  const feedRumor = G.rumorFeed.findLast((r) => r.secretId === kinSecret.id)!;
  assert.ok(feedRumor.heardBy.includes(feedWitness.id));
  assert.ok(!feedRumor.heardBy.includes(feederNpc.id) && !feedRumor.heardBy.includes(kinSecret.culpritId));
  Object.assign(feedWitness, originalWitness);
  cam.camX = Math.max(0, feederNpc.x - 6);
  cam.camY = Math.max(0, feederNpc.y - 6);
  resolveTwistedFeedArrival(feederNpc, kinSecret, kinSecret.feedPos!);
  cam.camX = previousCamera.x;
  cam.camY = previousCamera.y;
  assert.equal(hiddenTw.hidden, false, '배식 순간 뒤틀린 식구가 은신처에서 잠깐 나와야 함');
  assert.ok(hiddenTw.life?.humanName === kinMember.name, '배식 시 Foe.life에 식구 이름·사연이 연결되어야 함');
  assert.ok(kinSecret.clues.includes('witness'), '시야 7칸 내 목격 시 비밀 witness 단서가 기록되어야 함');
  for (let g = 0; dialogOpen() && g < 20; g++) {
    dialogKey('4'); // 마지막 페이지에서 4번(일단은 모른 척 물러난다) 선택
    if (dialogOpen()) dialogKey('Enter');
  }
  G.paused = false;
  assert.equal(kinSecret.status, 'hidden');
  G.mins += 10;
  stepRoadsideWorldEffects();
  assert.equal(hiddenTw.hidden, true, '배식 종료 후에는 경비·사냥꾼에게 맞지 않도록 다시 숨겨져야 함');

  // 물리적 흔적 발견 & 구 세이브 호환
  kinSecret.traceHint = false;
  G.lastRoadEncounterMins = -9999;
  G.lastRoadEncounterKind = '';
  G.lastRoadTraceMins = -9999;
  P.x = kinSecret.feedPos![0];
  P.y = kinSecret.feedPos![1];
  assert.equal(tryDiscoverRoadTrace(), true, '외곽 흔적 발견 시 비밀 traceHint가 기록되어야 함');
  assert.equal(kinSecret.traceHint, true);
  assert.equal(G.lastRoadEncounterKind, 'trace');

  saveGame();
  const saved51 = JSON.parse(storage.get('midas-deungjan-v15')!);
  delete saved51.lastRoadEncounterMins;
  delete saved51.lastRoadEncounterKind;
  delete saved51.lastRoadVisitorDay;
  delete saved51.lastRoadTraceMins;
  storage.set('midas-deungjan-v15', JSON.stringify(saved51));
  loadGame();
  assert.equal(G.lastRoadEncounterMins, -9999, '구 세이브 로드 시 lastRoadEncounterMins 기본값 -9999가 채워져야 함');
  assert.equal(G.lastRoadEncounterKind, '', '구 세이브 로드 시 lastRoadEncounterKind 빈 문자열 기본값이 채워져야 함');
  assert.equal(G.lastRoadVisitorDay, -99, '구 세이브 로드 시 lastRoadVisitorDay 기본값 -99가 채워져야 함');
  assert.equal(G.lastRoadTraceMins, -9999, '구 세이브 로드 시 lastRoadTraceMins 기본값 -9999가 채워져야 함');
}

// ───────── 52. 전 상점·거래 아이콘 UI · 클릭 설명 · 신규 도트 아이콘 검증 ─────────
{
  seedEvents(412);
  initVillage();
  G.paused = false;
  G.money = 1000;
  while (dialogOpen()) dialogKey('Escape');
  if (storeOpen()) closeStore();

  for (const id of ['woodenLock', 'ironLock', 'chicken', 'sheep', 'cow', 'rareSeedBundle']) {
    assert.equal(hasItemIcon(id), true, `신규 거래 아이콘 ${id}가 등록되어야 함`);
  }

  // 장터 상인 말 걸기 시 텍스트 선택지가 아니라 아이콘 격자 상점이 바로 열려야 함 (미스터리 완료 상태)
  G.mysteryEnd = 'silent';
  const merch = G.npcs.find((n) => n.job === '상인')!;
  merch.key = 'sell';
  merch.x = P.x + 1;
  merch.y = P.y;
  G.sel = merch;
  talk();
  assert.equal(storeOpen(), true, '장터 상인 거래 시 아이콘 상점 창이 열려야 함');
  const snapM = storeSnapshot();
  assert.ok(snapM.entries.length > 0 && snapM.picked && snapM.picked.desc.length > 0, '아이콘 선택 품목 설명이 비어 있지 않아야 함');
  for (const e of snapM.entries) {
    assert.equal(hasItemIcon(e.icon), true, `상점 품목 ${e.name}(${e.icon})의 아이콘이 있어야 함`);
    assert.ok(e.desc.length > 0, `상점 품목 ${e.name}의 설명이 있어야 함`);
  }
  closeStore();

  // 낚시꾼 · 제빵사/여관 · 대장장이 · 사냥꾼 아이콘 상점 검증
  const fisher = G.npcs.find((n) => n.job === '낚시꾼')!;
  openFisherStore(fisher);
  assert.equal(storeOpen(), true);
  for (const e of storeSnapshot().entries) assert.equal(hasItemIcon(e.icon), true, `낚시 품목 ${e.icon} 아이콘 필수`);
  closeStore();

  const baker = G.npcs.find((n) => n.job === '제빵사' || n.job === '여관 주인')!;
  openBakeryInnStore(baker, 'buy');
  assert.equal(storeOpen(), true);
  for (const e of storeSnapshot().entries) assert.equal(hasItemIcon(e.icon), true, `빵집/여관 품목 ${e.icon} 아이콘 필수`);
  closeStore();

  const smith = G.npcs.find((n) => n.job === '대장장이')!;
  openArtisanStore(smith);
  assert.equal(storeOpen(), true);
  const smithSnap = storeSnapshot();
  assert.ok(smithSnap.entries.some((e) => e.icon === 'woodenLock' && e.desc.length > 0));
  for (const e of smithSnap.entries) assert.equal(hasItemIcon(e.icon), true, `대장간 품목 ${e.icon} 아이콘 필수`);
  closeStore();

  const hunter = G.npcs.find((n) => n.job === '숲 사냥꾼')!;
  openHunterStore(hunter);
  assert.equal(storeOpen(), true);
  for (const e of storeSnapshot().entries) assert.equal(hasItemIcon(e.icon), true, `사냥꾼 품목 ${e.icon} 아이콘 필수`);
  closeStore();

  // 무역주 상단
  openMerchantStore(merch, true);
  assert.equal(storeOpen(), true);
  for (const e of storeSnapshot().entries) assert.equal(hasItemIcon(e.icon), true, `상단 품목 ${e.icon} 아이콘 필수`);
  closeStore();
}

// 53. UI 폭 제한 줄바꿈/자르기 · 나무·건물 충돌 및 Y-정렬 전경 맵 분리 검증
{
  const longTxt = '등잔주의 모든 대화와 상점 설명과 소지품 안내 문구가 지정한 폭 안에서 깔끔하게 줄바꿈되거나 말줄임표로 잘려야 한다.';
  for (const maxW of [48, 96, 160, 240]) {
    const lines = wrap(longTxt, 9, maxW);
    assert.ok(lines.length > 0 && lines.every((l) => textWidth(l, 9) <= maxW), `wrap(${maxW})가 폭을 넘기면 안 됨`);
    const clipped = clip(longTxt, 9, maxW);
    assert.ok(textWidth(clipped, 9) <= maxW, `clip(${maxW})가 폭을 넘기면 안 됨`);
  }

  // 외곽 나무·소품(STALL/TREE) 충돌 타일 등록과 이동 차단 검증
  assert.ok(TRUNK_IDS.size >= 20, '나무 줄기 충돌 GID 집합이 비어 있지 않아야 함');
  const treeCells = tile.reduce((acc, t, idx) => {
    const x = idx % W, y = (idx / W) | 0;
    if (t === TREE || (!inBasin(x, y) && t === STALL)) acc.push(idx);
    return acc;
  }, [] as number[]);
  assert.ok(treeCells.length >= 100, `외곽 나무·소품 충돌 타일이 충분히 등록되어야 함 (${treeCells.length})`);
  const treeIdx = treeCells.find((idx) => {
    const x = idx % W;
    const y = (idx / W) | 0;
    return x > 1 && pass(x - 1, y);
  })!;
  assert.ok(treeIdx !== undefined, '진입 직전 인접 칸이 있는 나무 줄기 칸이 있어야 함');
  P.x = (treeIdx % W) - 1;
  P.y = (treeIdx / W) | 0;
  awaitWaitForMoveReset();
  move(1, 0);
  assert.equal(P.x, (treeIdx % W) - 1, '나무 줄기 칸으로 이동이 차단되어야 함');

  // 건물 지붕 컴포넌트 ID 매핑 & Y-정렬 전경 맵 검증
  assert.equal(structBid[I(...houses[0].door)], houses[0].id, '건물 문이 건물 지붕 컴포넌트 ID에 매핑되어야 함');
  const oh = buildOverheadMap();
  assert.ok((oh.removedByLayer.get('건물과 풍차')?.length ?? 0) > 1000, '건물과 풍차 타일이 Y-정렬 전경으로 분리되어야 함');
  let canopyChecked = false;
  for (let i = 0; i < oh.byCell.length; i++) {
    const bucket = oh.byCell[i];
    if (!bucket) continue;
    const y = (i / W) | 0;
    for (const ot of bucket) {
      assert.ok(ot.baseY >= y, `전경 타일의 기준 baseY(${ot.baseY})가 자기 행(${y}) 이상이어야 함`);
      if (!ot.isStruct && ot.baseY > y) canopyChecked = true;
    }
  }
  assert.equal(canopyChecked, true, '나무 우듬지가 아래 줄기 기준 baseY(> y)를 가져 뒤로 걸을 때 가려져야 함');
}

// 54. 농부·농사 품꾼 외형 다양화 (A Myriad of NPCs 조합) 검증
{
  const farmers = G.npcs.filter((n) => n.job === '농부' || n.job === '농사 품꾼');
  assert.ok(farmers.length >= 10, `농부 계열 주민이 충분해야 함 (현재 ${farmers.length})`);
  const outfits = farmers.map((f) => layersOf(f, undefined).list.join('|'));
  const uniqueCount = new Set(outfits).size;
  assert.equal(uniqueCount, farmers.length, `모든 농부(${farmers.length}명)의 옷·모자·머리 조합이 서로 달라야 함 (고유 ${uniqueCount})`);
  for (const f of farmers) {
    if (f.gender === 'F') {
      assert.equal(
        layersOf(f, undefined).list.some((l) => l.startsWith('FacialHair_')),
        false,
        '여성 농부에게 수염 조각이 붙지 않아야 함',
      );
    }
  }
}

// 55. 실내 고형 가구 충돌 판정 및 전 건물 길찾기·상호작용 인접 칸 검증
{
  // 침대·의자·소파·학교 책상은 통과 가능, 탁자·주점 바·옷장·궤짝·통·자루·책장·화덕·용광로·작업대는 통과 불가
  for (const passId of [0, F_BED, F_BIGBED, F_COT, F_CHAIR, F_SOFA, F_DESK]) {
    assert.equal(isSolidFurniture(passId), false, `가구 ID ${passId}는 통과 가능해야 함`);
  }
  for (const solidId of [
    F_TABLE, F_BAR_COUNTER, F_WARDROBE, F_CHEST, F_BARREL,
    F_SACK, F_BOOKSHELF, F_KITCHEN_STOVE, F_FORGE, F_LOOM, F_ALCHEMY,
  ]) {
    assert.equal(isSolidFurniture(solidId), true, `고형 가구 ID ${solidId}는 통과 불가해야 함`);
  }

  // 모든 건물의 문·문 안쪽 1칸·침대·장터/학교 좌석·곳간/궤짝 인접 칸이 막히지 않고 BFS로 닿아야 한다 (워프 실내 포함)
  assert.ok(B.length >= 30, `건물 수가 30채 이상이어야 함 (현재 ${B.length})`);
  const indoorIssues: string[] = [];
  for (const b of B) {
    const [dx, dy] = b.door;
    const entryX = b.warp ? b.warp.exit[0] : dx;
    const entryY = (b.warp ? b.warp.exit[1] : dy) - 1;
    if (!pass(dx, dy)) indoorIssues.push(`${b.name} 문(${dx},${dy}) 막힘`);
    if (!pass(entryX, entryY)) indoorIssues.push(`${b.name} 문 바로 안쪽(${entryX},${entryY}) 막힘`);
    if (b.warp && bfs(dx, dy, entryX, entryY) === null) indoorIssues.push(`${b.name} 워프 입구 연결 실패`);
    if (b.floors.length > 0) {
      const open = firstOpenFloor(b);
      if (!pass(open[0], open[1])) indoorIssues.push(`${b.name} firstOpenFloor 막힘`);
    }
    for (const [bx, by] of b.beds ?? []) {
      if (!pass(bx, by)) indoorIssues.push(`${b.name} 침대(${bx},${by}) 막힘`);
      else if (bfs(entryX, entryY, bx, by) === null) indoorIssues.push(`${b.name} 침대(${bx},${by}) 길찾기 실패`);
    }
    if (b.id === generalStore.id) {
      if (!pass(shopCounter[0], shopCounter[1])) indoorIssues.push('잡화점 계산대 앞 칸 막힘');
      else if (bfs(entryX, entryY, shopCounter[0], shopCounter[1]) === null) indoorIssues.push('잡화점 계산대 길찾기 실패');
    }
    if (b.id === school.id) {
      for (const [sx, sy] of school.desks) {
        if (!pass(sx, sy)) indoorIssues.push(`학교 책상(${sx},${sy}) 막힘`);
        else if (bfs(entryX, entryY, sx, sy) === null) indoorIssues.push(`학교 책상(${sx},${sy}) 길찾기 실패`);
      }
    }
      if (b.floors.length > 0 && !b.barnFor) {
      const spots = houseSpots(b);
      for (const [label, spot] of [['곳간', spots.pantry], ['궤짝', spots.chest]] as const) {
        const adjOpen = D8
          .map(([ox, oy]) => [spot[0] + ox, spot[1] + oy] as const)
          .filter(([ax, ay]) => bidA[I(ax, ay)] === b.id && pass(ax, ay));
        if (!adjOpen.some(([ax, ay]) => cheb({ x: ax, y: ay }, { x: spot[0], y: spot[1] }) <= 1 && bfs(entryX, entryY, ax, ay) !== null)) {
          indoorIssues.push(`${b.name} ${label}(${spot[0]},${spot[1]}) 인접 도달 불가 (door=${dx},${dy})`);
        }
      }
    }
  }
  assert.deepEqual(indoorIssues, [], `실내 가구 배치/길찾기 오류:\n${indoorIssues.join('\n')}`);

  // 광장에서 모든 건물 문 앞 칸까지 걸어서 닿아야 한다(scripts/compact-village.mjs로 옮긴 뒤 골목이 막히지 않았는지)
  const [plazaX, plazaY] = patrolT[2];
  const unreachableDoors = B.filter((b) => !b.barnFor)
    .filter((b) => !pass(b.door[0], b.door[1] + 1) || bfs(plazaX, plazaY, b.door[0], b.door[1] + 1) === null)
    .map((b) => `${b.name} (${b.door[0]},${b.door[1]})`);
  assert.equal(B.filter((b) => !b.barnFor).length >= 30, true, '마을 건물이 30채 이상이어야 함');
  assert.deepEqual(unreachableDoors, [], `광장에서 닿지 않는 문:\n${unreachableDoors.join('\n')}`);

  // 성 밖 지대(scripts/build-walled-town.mjs): 광장에서 걸어서 각 지대 안까지 닿는다
  const reach = new Uint8Array(tile.length);
  const queue = [I(plazaX, plazaY)];
  reach[queue[0]] = 1;
  for (let qi = 0; qi < queue.length; qi++) {
    const c = queue[qi], cx = c % W, cy = (c / W) | 0;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + ox, ny = cy + oy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= tile.length / W) continue;
      const ni = I(nx, ny);
      if (!reach[ni] && epass(nx, ny)) { reach[ni] = 1; queue.push(ni); }
    }
  }
  for (const zone of ['바이킹 영지', '요정의 심연', '가을빛 구릉', '고대 단풍 숲', '성벽 마을']) {
    const d = places.find((p) => p.type === 'district' && p.name === zone);
    assert.ok(d, `지도에 ${zone} 구역이 있어야 함`);
    const x0 = Math.floor(Number(d!.x) / 8), y0 = Math.floor(Number(d!.y) / 8);
    const x1 = x0 + Math.round(Number(d!.width) / 8), y1 = y0 + Math.round(Number(d!.height) / 8);
    let cells = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (reach[I(x, y)]) cells++;
    assert.ok(cells >= 50, `광장에서 ${zone} 안까지 걸어서 닿아야 함 (닿는 칸 ${cells})`);
  }

  // 실제 move() 호출이 고형 가구/실내 소품 타일 진입을 차단하는지 확인
  let solidSpot: { sx: number; sy: number; fx: number; fy: number } | undefined;
  outer: for (const b of B) {
    if (b.barnFor) continue;
    for (const [sx, sy] of b.floors) {
      if (!pass(sx, sy)) continue;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const fx = sx + ox;
        const fy = sy + oy;
        const blockedFurn = (b.warp ? tile[I(fx, fy)] === STALL : isSolidFurniture(furn[I(fx, fy)])) && !pass(fx, fy);
        if (bidA[I(fx, fy)] === b.id && blockedFurn) {
          solidSpot = { sx, sy, fx, fy };
          break outer;
        }
      }
    }
  }
  assert.ok(solidSpot !== undefined, '빈 바닥과 맞닿은 실내 고형 가구/소품 칸이 있어야 함');
  const prevPx = P.x;
  const prevPy = P.y;
  P.x = solidSpot!.sx;
  P.y = solidSpot!.sy;
  awaitWaitForMoveReset();
  move(solidSpot!.fx - solidSpot!.sx, solidSpot!.fy - solidSpot!.sy);
  assert.deepEqual([P.x, P.y], [solidSpot!.sx, solidSpot!.sy], '플레이어 move()가 고형 가구 타일 진입을 막아야 함');
  P.x = prevPx;
  P.y = prevPy;
}

// 의수상점: 돈이 모자라면 못 사고, 사면 의수가 한 점씩(내구도 100) 가방에 들어오고, 소모품은 수만큼 들어오고, 부서진 의수는 고친다
{
  const keeper = G.npcs.find((n) => n.job === '의수 장인');
  assert.ok(keeper, '의수 장인이 마을에 있어야 함');
  const prevMoney = G.money;
  const prevLimbs = P.limbs;
  P.limbs = [];
  openLimbShop(keeper!);
  assert.ok(limbShopOpen() && G.paused, '의수 진열대를 열면 시간이 멈춰야 함');
  assert.equal(limbShopPicked(), 'ironLeg', '진열대 첫 칸은 쇠받침 다리');
  G.money = LIMBS.ironLeg.price - 1;
  assert.equal(buyPickedLimb().ok, false, '돈이 모자라면 의수를 못 사야 함');
  G.money = LIMBS.ironLeg.price * 2;
  assert.equal(buyPickedLimb().ok, true);
  assert.equal(buyPickedLimb().ok, true, '같은 다리 의수를 둘 살 수 있어야 함(두 다리)');
  assert.equal(G.money, 0, '쇠받침 다리 두 점 값만큼 돈이 줄어야 함');
  assert.equal(P.limbs!.length, 2);
  assert.ok(P.limbs!.every((l) => l.id === 'ironLeg' && l.dur === LIMB_MAX_DUR && !l.broken && !l.on), '산 의수는 내구도 가득, 끼우지 않은 채 가방에');
  assert.ok(describeItem('limb:0').includes('내구도 100/100') && describeItem('limb:0').startsWith(LIMBS.ironLeg.desc), '가방 설명에 상점 설명과 내구도가 보여야 함');
  // 소모품: 화살 묶음은 5발, 값 10닢
  while (limbShopPicked() !== 'crossbowBolt') limbShopStep(1);
  G.money = 10;
  const bolts = countItem(P.inv, 'crossbowBolt');
  assert.equal(buyPickedLimb().ok, true);
  assert.equal(countItem(P.inv, 'crossbowBolt'), bolts + 5, '쇠뇌 화살 묶음은 5발이 들어와야 함');
  assert.equal(G.money, 0);
  assert.equal(describeItem('crossbowBolt'), '쇠뇌 팔에 맞게 짧게 깎은 화살이다.');
  // 수리: 부서진 의수만, 의수 값의 1/5
  while (limbShopPicked() !== 'repair') limbShopStep(1);
  G.money = 1000;
  assert.equal(buyPickedLimb().ok, false, '부서진 의수가 없으면 고칠 것이 없다');
  P.limbs![1].broken = true;
  assert.equal(buyPickedLimb().ok, true);
  assert.ok(!P.limbs![1].broken && G.money === 1000 - LIMBS.ironLeg.price / 5, '수리 값은 의수 값의 1/5');
  // 옛 저장의 석궁·대포 의수는 쇠뇌 팔·화포 팔로 옮긴다
  assert.deepEqual(migrateLimbs(['crossbow', 'cannon']).map((l) => l.id), ['crossbowArm', 'cannonArm']);
  closeLimbShop();
  assert.ok(!limbShopOpen(), '나가면 진열대가 닫혀야 함');
  G.money = prevMoney;
  P.limbs = prevLimbs;
}

// 팔다리를 잃은 불이익: 한 팔 손일 3배·두 팔 5배, 한 다리 걸음 2배·두 다리 3배. 오른팔 친구는 배부르면 팔로 친다
{
  const prevBody = JSON.parse(JSON.stringify(P.body));
  const prevArm = P.arm ? { ...P.arm } : null;
  const reset = () => { for (const k of ['왼팔', '오른팔', '왼다리', '오른다리'] as const) { P.body[k].hp = P.body[k].max; P.body.trans[k] = false; } P.arm = null; };
  reset();
  assert.equal(missingArms(P), 0);
  assert.equal(armWorkExtra(P, '괭이질'), 0, '멀쩡하면 손일에 시간이 더 들지 않는다');
  P.body['왼팔'].hp = 0;
  assert.equal(missingArms(P), 1);
  assert.equal(armWorkMul(P), 3, '한 팔이면 손일 3배');
  assert.equal(armWorkExtra(P, '괭이질'), 2, '밭일 한 턴에 두 턴이 더 든다');
  assert.equal(armWorkExtra(P, '땅 파기', 45), 90, '시신 묻기 45턴이면 90턴이 더 든다');
  assert.ok(armWorkWhy(P, '괭이질')?.includes('한 팔로 괭이질을'), '이유 문구가 있어야 함');
  assert.equal(handCost(P, 10), Math.round(10 * 1.5 * hungerCostMul(P.full)), '한 팔이면 손일 기력 1.5배');
  P.body.trans['오른팔'] = true;
  assert.equal(armWorkMul(P), 5, '두 팔(굳힌 팔 포함)이면 손일 5배');
  reset();
  // 오른팔 친구: 잘린 오른팔 자리에 묶였다. 배부르면 팔 노릇, 굶주리면(60 이상) 잃은 팔
  P.body['오른팔'].hp = 0;
  P.arm = { name: '친구', hunger: 10 };
  assert.equal(missingArms(P), 0, '배부른 친구 팔은 팔로 친다');
  P.arm.hunger = FRIEND_ARM_HUNGRY;
  assert.equal(missingArms(P), 1, '굶주린 친구 팔은 잃은 팔로 친다');
  assert.ok(armWorkWhy(P, '물 주기')?.includes('굶주려 말을 듣지 않는다'), '친구가 굶주린 이유를 알려야 함');
  reset();
  P.body['왼다리'].hp = 0;
  assert.equal(legStepMul(P), 2, '한 다리면 걸음 2배');
  P.body['오른다리'].hp = 0;
  assert.equal(legStepMul(P), 3, '두 다리면 걸음 3배');
  for (const k of ['몸통', '머리', '왼팔', '오른팔', '왼다리', '오른다리'] as const) P.body[k] = prevBody[k];
  P.body.trans = prevBody.trans;
  P.arm = prevArm;
}

// 4단계 다리 의수: 잃은 다리에만 끼우고, 끼우면 그 다리 불이익이 사라진다. 닳으면(0) 불이익이 돌아오고, 맞으면 부서져 수리해야 한다
{
  const prevBody = JSON.parse(JSON.stringify(P.body));
  const prevLimbs = P.limbs;
  const prevInv = JSON.parse(JSON.stringify(P.inv));
  const prevArm = P.arm ? { ...P.arm } : null;
  for (const k of ['왼팔', '오른팔', '왼다리', '오른다리'] as const) { P.body[k].hp = P.body[k].max; P.body.trans[k] = false; }
  P.arm = null;
  P.limbs = [];
  const iron = gainLimb('ironLeg');
  assert.ok(wearLimb(iron), '다리가 멀쩡하면 다리 의수를 못 낀다');
  P.body['왼다리'].hp = 0;
  assert.equal(missingLegs(P), 1);
  assert.equal(wearLimb(iron), null, '잃은 왼다리에는 낀다');
  assert.equal(iron.on, '왼다리');
  assert.equal(missingLegs(P), 0, '움직이는 다리 의수를 끼우면 그 다리 불이익이 없다');
  assert.equal(legStepMul(P), 1);
  assert.ok(wearLimb(gainLimb('springLeg')), '빈 잃은 다리가 없으면 두 번째 다리 의수는 못 낀다');
  // 쇠받침: 밀림·휘청임을 버티고 그때마다 -5
  assert.equal(holdingIronLeg(), iron);
  wearDown(iron, 5);
  assert.equal(iron.dur, 95, '한 번 버티면 내구도 -5');
  wearDown(iron, 200);
  assert.equal(iron.dur, 0);
  assert.ok(!working(iron) && !holdingIronLeg(), '내구도 0이면 버티지 못한다');
  assert.equal(missingLegs(P), 1, '내구도 0이면 다리 불이익이 돌아온다');
  assert.ok(logLines.some((l) => l.t.includes('쇠받침이 닳아')), '닳은 이유가 기록창에 나와야 함');
  // 기름: +50, 최대 100, 기름이 없으면 못 먹인다
  assert.ok(oilLimb(iron), '기름이 없으면 못 먹인다');
  addItem(P.inv, 'limbOil', 3);
  assert.equal(oilLimb(iron), null);
  assert.equal(iron.dur, 50);
  oilLimb(iron);
  assert.equal(iron.dur, 100, '기름 두 번이면 가득');
  assert.ok(oilLimb(iron), '가득이면 기름을 먹이지 않는다');
  // 용수철: 오른다리를 잃고 끼우면 전투 이동 +1, 한 칸마다 -1
  P.body['오른다리'].hp = 0;
  const spring = P.limbs!.find((l) => l.id === 'springLeg')!;
  assert.equal(springMoveBonus(), 0);
  assert.equal(wearLimb(spring), null);
  assert.equal(spring.on, '오른다리');
  assert.equal(springMoveBonus(), 1, '용수철 다리는 전투 이동 +1');
  springCombatStep();
  springCombatStep();
  assert.equal(spring.dur, 98, '전투에서 한 칸 걸을 때마다 -1');
  // 싸움에서 의수 자리를 맞으면 살 대신 의수가 부서진다. 기름은 안 듣고 수리해야 한다
  assert.deepEqual(limbTargets().sort(), ['오른다리', '왼다리'].sort());
  let r = hurt(P.body, 3, ['왼다리']);
  for (let i = 0; i < 500 && !r.prosthetic; i++) r = hurt(P.body, 0, ['왼다리']);
  assert.ok(r.prosthetic && r.part === '왼다리', '의수 자리도 맞을 수 있어야 함');
  assert.equal(breakLimbAt('왼다리'), iron);
  assert.ok(iron.broken && !working(iron) && missingLegs(P) === 1, '부서지면 불이익이 돌아온다');
  assert.ok(oilLimb(iron)?.includes('고쳐야'), '부서진 의수는 기름으로 안 된다');
  assert.ok(!limbTargets().includes('왼다리'), '부서진 의수는 더 맞지 않는다');
  takeOffLimb(spring);
  assert.equal(spring.on, null);
  for (const k of ['몸통', '머리', '왼팔', '오른팔', '왼다리', '오른다리'] as const) P.body[k] = prevBody[k];
  P.body.trans = prevBody.trans;
  P.limbs = prevLimbs;
  P.inv = prevInv;
  P.arm = prevArm;
}

// 5단계 팔 의수 공격: 쇠뇌 팔·화포 팔은 탄을 쓰고 닳으며, 쏜 바로 다음 차례는 장전한다. 지도 전투와 대치 전투가 같은 규칙
{
  const prev = { body: JSON.parse(JSON.stringify(P.body)), limbs: P.limbs, inv: JSON.parse(JSON.stringify(P.inv)), arm: P.arm ? { ...P.arm } : null, foes: G.foes.slice(), x: P.x, y: P.y };
  for (const k of ['왼팔', '오른팔', '왼다리', '오른다리'] as const) { P.body[k].hp = P.body[k].max; P.body.trans[k] = false; }
  P.arm = null;
  P.limbs = [];
  P.body['왼팔'].hp = 0;
  removeItem(P.inv, 'crossbowBolt', countItem(P.inv, 'crossbowBolt'));
  removeItem(P.inv, 'gunpowder', countItem(P.inv, 'gunpowder'));
  const xbow = gainLimb('crossbowArm');
  assert.equal(wearLimb(xbow), null, '잃은 왼팔에 쇠뇌 팔을 낀다');
  const limbAtk = (n: string) => attacksOf(pDummy).find((a) => a.n.startsWith(n));
  assert.equal(limbAtk('쇠뇌 팔'), undefined, '화살이 없으면 쏘지 못한다');
  addItem(P.inv, 'crossbowBolt', 3);
  const bolt = limbAtk('쇠뇌 팔')!;
  assert.ok(bolt && bolt.n === '쇠뇌 팔 (3)' && bolt.range === 4 && bolt.uses === 'bolt', '쇠뇌 팔 공격: 남은 화살과 사거리');
  // 지도 전투에서 한 발: 화살 -1, 내구도 -2, 바로 다음 차례는 장전
  const beast: Foe = { kind: 'beast', name: '여섯다리 짐승', x: P.x + 3, y: P.y, hp: 30, max: 30, armor: 0, dmg: 1, hit: 0.1, sleep: 0, aggr: true, sight: 8, desc: '' };
  const sleeper = makeBear(P.x + 11, P.y);
  sleeper.sleep = 200;
  const farBear = makeBear(P.x + 30, P.y);
  farBear.sleep = 200;
  G.foes = [beast, sleeper, farBear];
  startCombat([beast], '발견');
  assert.ok(CB && !duelOpen(), '여섯다리 짐승은 지도 전투');
  const target = CB!.fighters.find((f) => f.ref === beast)!;
  doAttack(CB!.pc, attacksOf(CB!.pc).find((a) => a.uses === 'bolt')!, target);
  assert.deepEqual([countItem(P.inv, 'crossbowBolt'), xbow.dur], [2, 98], '화살 하나를 쓰고 의수가 2 닳는다');
  assert.ok(!attacksOf(CB!.pc).some((a) => a.uses === 'bolt'), '쏜 바로 다음 차례는 장전이라 쏘지 못한다');
  CB!.pc.limbCool!.crossbowArm = 0;
  assert.ok(attacksOf(CB!.pc).some((a) => a.n === '쇠뇌 팔 (2)'), '장전이 끝나면 다시 쏜다');
  // 화포 팔: 화약 하나, 내구도 -5, 둘레 12칸 안의 잠든 곰이 깨어 이쪽을 노린다 (30칸 밖은 그대로)
  takeOffLimb(xbow);
  const cannon = gainLimb('cannonArm');
  assert.equal(wearLimb(cannon), null);
  addItem(P.inv, 'gunpowder', 1);
  const boom = attacksOf(CB!.pc).find((a) => a.uses === 'cannon')!;
  assert.ok(boom && boom.blast && boom.motion === 'cannon', '화포 팔은 둘레를 함께 터뜨린다');
  doAttack(CB!.pc, boom, target);
  assert.deepEqual([countItem(P.inv, 'gunpowder'), cannon.dur], [0, 95], '화약 하나를 쓰고 의수가 5 닳는다');
  assert.ok(sleeper.sleep === 0 && sleeper.provoked, '화포 소리에 둘레의 잠든 곰이 깬다');
  assert.equal(farBear.sleep, 200, '멀리 있는 곰은 듣지 못한다');
  endCombat('flee');
  // 부서지거나 다 닳은 의수는 쏘지 못한다
  addItem(P.inv, 'gunpowder', 1);
  cannon.broken = true;
  assert.ok(!attacksOf(pDummy).some((a) => a.uses === 'cannon'), '부서진 화포 팔은 쏘지 못한다');
  cannon.broken = false;

  // 대치 전투 엔진: 같은 규칙 (탄·내구도·장전, 화포는 옆 칸 적까지)
  const limbGear = (kind: 'crossbowArm' | 'cannonArm', ammo: number) => ({
    limbs: [{ slot: 'larm' as const, kind, name: LIMBS[kind].name, dur: 100, broken: false }],
    ammo: { [kind]: ammo },
  });
  const xb = newBattle({ seed: 5, foe: 'bear', dist: 1, gear: limbGear('crossbowArm', 2), body: { larm: { hp: 0, max: 20 } } });
  const boltInfo = () => battleActions(xb, 'hero').find((a) => a.id === 'limbBolt');
  assert.ok(boltInfo()?.ok && boltInfo()?.uses === 2, '대치 전투 메뉴에 쇠뇌 팔 (남은 화살 2)');
  battleAct(xb, 'limbBolt', 'torso');
  assert.deepEqual([xb.gear!.ammo.crossbowArm, xb.gear!.limbs[0].dur], [1, 98], '대치에서도 화살 -1, 내구도 -2');
  if (!xb.over) {
    assert.equal(boltInfo()?.ok, false, '바로 다음 차례는 장전');
    battleAct(xb, 'guard');
  }
  if (!xb.over) {
    assert.equal(boltInfo()?.ok, true, '한 차례 지나면 다시 쏜다');
    battleAct(xb, 'limbBolt', 'torso');
    if (!xb.over) battleAct(xb, 'guard');
    if (!xb.over) assert.ok(boltInfo()?.why && !boltInfo()?.ok, '화살이 다 떨어지면 쏘지 못한다');
  }
  // 화포: 도적 셋 가운데를 노리면 앞뒤 도적의 몸통도 터진 쇳조각을 맞는다
  const cb = newBattle({ seed: 9, foe: 'bandit', pack: [{ foe: 'bandit' }, { foe: 'bandit' }], dist: 0, gear: limbGear('cannonArm', 1), body: { larm: { hp: 0, max: 20 } } });
  const torsos = () => cb.pack.map((p) => p.king.parts.torso.hp);
  const before = torsos();
  battleAct(cb, 'limbCannon', 'torso', 1);
  const after = torsos();
  assert.ok(after[0] < before[0] && after[2] < before[2], `옆 칸 도적도 맞는다 ${before} → ${after}`);
  assert.ok(cb.gear!.loud && cb.gear!.ammo.cannonArm === 0 && cb.gear!.limbs[0].dur === 95, '화약 -1, 내구도 -5, 소리');

  // 마을에서 넘어간 대치 전투: 가방의 탄을 들고 가고, 쏜 만큼 빼고, 닳은 만큼 돌려준다
  takeOffLimb(cannon);
  assert.equal(wearLimb(xbow), null);
  const kept = countItem(P.inv, 'crossbowBolt');
  const dOpt = duelOptions(makeBear(P.x + 1, P.y));
  assert.equal(dOpt.battle.gear?.ammo?.crossbowArm, kept, '가방의 쇠뇌 화살을 들고 간다');
  const dB = newBattle(dOpt.battle);
  dB.gear!.ammo.crossbowArm = kept - 1;
  dB.gear!.limbs.find((l) => l.kind === 'crossbowArm')!.dur -= 2;
  dB.over = 'fled';
  const dur0 = xbow.dur;
  applyDuel(dB, makeBear(P.x + 1, P.y), dOpt.start);
  assert.deepEqual([countItem(P.inv, 'crossbowBolt'), xbow.dur], [kept - 1, dur0 - 2], '쏜 화살과 닳은 내구도가 세계로 돌아온다');

  // 쇠갈고리 팔: 잃은 팔 자리에 끼우면 손일에서 팔 노릇을 한다. 싸움에서는 두 칸 떨어진 적을 걸어 붙인다
  takeOffLimb(xbow);
  const hook = gainLimb('hookArm');
  assert.equal(wearLimb(hook), null);
  assert.equal(missingArms(P), 0, '쇠갈고리 팔은 괭이 자루를 걸어 쥔다');
  hook.dur = 0;
  assert.equal(missingArms(P), 1, '다 닳은 갈고리는 팔 노릇을 못 한다');
  hook.dur = 100;
  const hookFoe: Foe = { kind: 'beast', name: '여섯다리 짐승', x: P.x + 2, y: P.y, hp: 30, max: 30, armor: 0, dmg: 1, hit: 0.1, sleep: 0, aggr: true, sight: 8, desc: '' };
  G.foes = [hookFoe];
  startCombat([hookFoe], '발견');
  const hookT = CB!.fighters.find((f) => f.ref === hookFoe)!;
  const hookAtk = attacksOf(CB!.pc).find((a) => a.uses === 'hook')!;
  assert.ok(hookAtk && hookAtk.range === 2 && hookAtk.pull, '쇠갈고리 팔 공격은 두 칸, 끌어오기');
  hookT.status.sleep = 1; // 잠든 상대는 반드시 맞는다
  doAttack(CB!.pc, hookAtk, hookT);
  assert.equal(hook.dur, 98, '걸 때마다 내구도 -2');
  hit(CB!.pc, hookAtk, hookT); // 지도 공격은 휘두른 뒤 타이머로 맞으므로 맞는 순간을 바로 부른다
  assert.equal(Math.max(Math.abs(hookFoe.x - P.x), Math.abs(hookFoe.y - P.y)), 1, '걸린 짐승이 한 칸 끌려와 붙는다');
  // 방패 팔: 맞는 피해 -3, 방패 자리를 맞으면 살도 의수도 안 다친다
  takeOffLimb(hook);
  const shield = gainLimb('shieldArm');
  assert.equal(wearLimb(shield), null);
  const hpSum = () => (['머리', '몸통', '오른팔', '왼다리', '오른다리'] as const).reduce((n, k) => n + P.body[k].hp, 0);
  for (let i = 0; i < 6 && CB; i++) {
    const before = hpSum();
    const dur0 = shield.dur;
    hit(hookT, { n: '시험 타격', range: 1, dmg: [6, 6], acc: 1000 }, CB.pc); // 명중 1000: 반드시 맞는다
    const loss = before - hpSum();
    if (shield.dur === dur0 - 5) assert.equal(loss, 0, '방패 자리를 맞으면 통째로 막는다');
    else {
      assert.equal(shield.dur, dur0 - 2, '방패로 받을 때마다 내구도 -2');
      assert.ok(loss === 3 || loss === 6, `방패가 피해를 3 줄인다 (6, 급소면 9 → 잃은 체력 ${loss})`);
    }
    assert.ok(!shield.broken, '방패 팔은 맞아도 부서지지 않는다');
    for (const k of ['머리', '몸통', '오른팔', '왼다리', '오른다리'] as const) P.body[k].hp = P.body[k].max;
  }
  if (CB) endCombat('flee');

  // 대치 전투: 갈고리는 떨어진 적에게 걸어 앞 칸으로 끌어내고, 방패는 피해를 줄인다
  const hb = newBattle({ seed: 3, foe: 'bear', gear: { limbs: [{ slot: 'larm', kind: 'hookArm', name: LIMBS.hookArm.name, dur: 100, broken: false }] }, body: { larm: { hp: 0, max: 20 } } });
  const hookInfo = () => battleActions(hb, 'hero').find((a) => a.id === 'limbHook');
  assert.ok(hookInfo(), '대치 메뉴에 쇠갈고리 팔');
  let hooked = false;
  let tried = 0;
  for (let i = 0; i < 12 && !hb.over && !hooked; i++) {
    hb.heroSlots = ['hero', null, null, null];
    hb.foeSlots = [null, 0, null, null];
    hb.order = ['hero', 'king'];
    hb.king.intent = 'roar';
    assert.ok(hookInfo()?.ok, '떨어진 적에게 쇠갈고리 팔을 쓸 수 있다');
    tried++;
    const d0 = hb.gear!.limbs[0].dur;
    battleAct(hb, 'limbHook', 'torso');
    assert.equal(hb.gear!.limbs[0].dur, d0 - 2, '대치에서도 걸 때마다 -2');
    hooked = battleFoeRank(hb, 0) === 0;
  }
  assert.ok(tried > 0 && (hooked || hb.over), `갈고리가 걸리면 앞 칸으로 끌어낸다 (${tried}번 걸어 봄)`);
  const sb = newBattle({ seed: 4, foe: 'bear', gear: { limbs: [{ slot: 'larm', kind: 'shieldArm', name: LIMBS.shieldArm.name, dur: 100, broken: false }] }, body: { larm: { hp: 0, max: 20 } } });
  for (let i = 0; i < 6 && !sb.over; i++) battleAct(sb, 'guard');
  assert.ok(sb.gear!.limbs[0].dur < 100 && !sb.gear!.limbs[0].broken, '대치에서 방패 팔이 받고 닳되 부서지지 않는다');

  for (const k of ['몸통', '머리', '왼팔', '오른팔', '왼다리', '오른다리'] as const) P.body[k] = prev.body[k];
  P.body.trans = prev.body.trans;
  P.limbs = prev.limbs;
  P.inv = prev.inv;
  P.arm = prev.arm;
  G.foes = prev.foes;
  P.x = prev.x;
  P.y = prev.y;
}

// ───────── 한 계절 작물 5종 (비율 2.0 · 27/57일 · 하루 더 버팀) ─────────
// 한 계절이 30일이 되면서(core/time.ts) 80일·170일이던 것을 일수·값 모두 1/3로 줄였다 (하루 이익은 그대로)
{
  const PREMIUM = ['whiteBellflower', 'honeyMelon', 'basinSongi', 'snowGinseng', 'goldSunflower'];
  assert.deepEqual(CROP_IDS.slice(-7, -2), PREMIUM, '한 계절 작물은 crops.json 뒤에 붙는다 (저장이 순서 번호를 쓴다)');
  assert.deepEqual(CROP_IDS.slice(-2), ['skyStalk', 'oneBodyGourd'], '새 작물은 하늘줄기 뒤에 붙는다');
  const dayProfit = (c: (typeof CROPS)[string]) => ((c.harvestYield ?? 1) * c.salePrice - c.seedPrice) / c.growthDays;
  const bestNormal = Math.max(...CROP_IDS.map((id) => CROPS[id]).filter((c) => !c.premium && !c.regrows).map(dayProfit));
  for (const id of PREMIUM) assert.ok(CROPS[id].growthDays < 30 || id === 'goldSunflower', `${CROPS[id].name}는 한 계절(30일) 안에 여문다`);
  assert.ok(CROPS.goldSunflower.growthDays < 60, '금빛해바라기는 두 계절(60일) 안에 여문다');
  for (const id of PREMIUM) {
    const c = CROPS[id];
    const ratio = ((c.harvestYield ?? 1) * c.salePrice) / c.seedPrice;
    assert.ok(c.premium && Math.abs(ratio - 2) < 0.01, `${c.name} 비율 2.0 (지금 ${ratio.toFixed(3)})`);
    const vs = dayProfit(c) / bestNormal;
    assert.ok(vs >= 1.5, `${c.name} 하루 이익이 일반 작물 최고의 1.5배 이상 (지금 ${vs.toFixed(2)})`);
    assert.ok(c.desc.includes('초에 심어야'), `${c.name} 설명에 철 초에 심으라는 말`);
  }
  // 빈 칸 하나를 빌려 규칙만 시험한다
  const i = cropRules.plantKind.findIndex((k, j) => !k && j > 0);
  const reset = () => cropRules.clearPlant(i);
  // 금빛해바라기: 젖은 자정 growthDays번이면 여문다
  cropRules.plant(i, 'goldSunflower', false);
  for (let d = 0; d < CROPS.goldSunflower.growthDays; d++) cropRules.growAt(i, true);
  assert.equal(cropRules.plantStage[i], CROPS.goldSunflower.growthDays + 1);
  assert.ok(cropRules.isRipe(i), 'growthDays번 젖은 자정이 지나면 여문다');
  assert.equal(cropRules.seasonTurnAt(i, '겨울'), false, '다 익은 작물은 철이 바뀌어도 죽지 않는다');
  reset();
  // 27일 작물: 철 4일째에 심어도 철 바뀌는 자정(성장이 먼저)에 여물어 살아남는다
  const bellDays = CROPS.whiteBellflower.growthDays;
  cropRules.plant(i, 'whiteBellflower', false);
  for (let d = 0; d < bellDays; d++) cropRules.growAt(i, true);
  assert.ok(cropRules.isRipe(i) && !cropRules.seasonTurnAt(i, '여름'));
  reset();
  cropRules.plant(i, 'whiteBellflower', false);
  for (let d = 0; d < bellDays - 1; d++) cropRules.growAt(i, true);
  assert.ok(!cropRules.isRipe(i) && cropRules.seasonTurnAt(i, '여름') && cropRules.isDead(i), '하루 모자라면 철이 바뀔 때 말라 죽는다');
  reset();
  // 하루 더 버팀: 일반 작물은 마른 자정 2번에 시들고 3번에 죽는다. 한 계절 작물은 3번에 시들고 4번에 죽는다
  const dryNights = (id: string, n: number) => {
    cropRules.plant(i, id, false);
    for (let d = 0; d < n; d++) cropRules.growAt(i, false);
    const s = cropRules.isDead(i) ? 'dead' : cropRules.isWilted(i) ? 'wilt' : 'ok';
    reset();
    return s;
  };
  assert.deepEqual([2, 3].map((n) => dryNights(WHEAT_ID, n)), ['wilt', 'dead']);
  assert.deepEqual([2, 3, 4].map((n) => dryNights('snowGinseng', n)), ['ok', 'wilt', 'dead']);
  // 그림: 4장을 자라는 날에 비율로 펼친다. 완숙은 마지막 그림, 기존 작물은 성장도마다 한 칸 그대로
  const ginseng = CROPS.snowGinseng;
  const gRipe = cropRules.ripeStageOf(ginseng);
  const frames = Array.from({ length: gRipe }, (_, k) => cropRules.growthFrame(ginseng, k + 1));
  assert.deepEqual([frames[0], frames[gRipe - 1]], [0, 3]);
  assert.ok(frames.every((f, k) => k === 0 || f >= frames[k - 1]), '자라는 그림은 뒤로 가지 않는다');
  assert.deepEqual(new Set(frames).size, 4, '네 그림을 모두 쓴다');
  const wheat = CROPS[WHEAT_ID];
  for (let s = 1; s <= cropRules.ripeStageOf(wheat); s++) assert.equal(cropRules.growthFrame(wheat, s), s - 1, '기존 작물 그림은 그대로');
  assert.equal(cropRules.growthFrame(wheat, cropRules.OVERNIGHT_SEED), 0, '하룻밤 씨앗은 씨앗 그림');
}

// ───────── 달력: 한 해 = 네 달, 한 달(30일) = 한 계절 ─────────
{
  assert.equal(YEAR_DAYS, 120);
  assert.deepEqual(calOf(0), { year: 412, month: 3, day: 1, season: '가을' }, '첫날은 412년 가을 1일');
  assert.equal(seasonOf(29), '가을');
  assert.equal(seasonOf(30), '겨울', '30일 뒤 겨울');
  assert.deepEqual(calOf(60), { year: 413, month: 1, day: 1, season: '봄' }, '60일째가 새해 봄 1일');
  assert.equal(seasonOf(90), '여름');
  assert.equal(seasonOf(180), '봄', '한 해(120일) 뒤 다시 봄');
  assert.equal(dayLabel(39), '겨울 10일');
  for (const id of ['springShepherd', 'fieldPea', 'basinPotato', 'dewPeony', 'vineBean']) assert.equal(CROPS[id].growthDays, 25, `${CROPS[id].name}는 25일`);
  for (const id of CROP_IDS) assert.ok(CROPS[id].seedDesc && describeItem(CROPS[id].seedItem).startsWith(CROPS[id].seedDesc), `${CROPS[id].name} 씨앗 설명`);
}

// ───────── 하늘줄기: 1만 닢, 한 해(120일) 동안 물 없이 자라고, 다 자라면 타고 올라 빈 하늘섬에 간다 ─────────
{
  const sky = CROPS.skyStalk;
  assert.ok(sky.sky && sky.noWater && sky.premium && sky.seedPrice === 10000 && sky.growthDays === YEAR_DAYS, '하늘줄기 값·자람');
  assert.ok(STORE_SEEDS.some((w) => w.item === 'skyStalkSeed' && w.price === 10000), '잡화점이 하늘줄기 씨앗을 판다');
  assert.ok(SKY && SKY_LAND && onSky(...SKY_LAND) && pass(...SKY_LAND), '하늘섬 땅에 설 수 있다');
  // 집 앞 밭 빈 고랑을 빌린다
  const i = tile.findIndex((t, j) => t === HOME_FIELD && !cropRules.plantKind[j]);
  assert.ok(i >= 0);
  const fx = i % W, fy = Math.floor(i / W);
  cropRules.plant(i, 'skyStalk', false);
  for (let d = 0; d < YEAR_DAYS - 1; d++) cropRules.growAt(i, false); // 물을 한 번도 안 줘도
  assert.ok(!cropRules.isRipe(i) && !cropRules.isWilted(i) && !cropRules.isDead(i), '물 없이 자라고 마르지 않는다');
  for (const s of ['봄', '여름', '가을', '겨울'] as const) assert.equal(cropRules.seasonTurnAt(i, s), false, '철이 바뀌어도 죽지 않는다');
  cropRules.growAt(i, false);
  assert.ok(cropRules.isRipe(i), '120번째 자정에 다 자란다');
  // 낫으로 베지 않는다
  const prev = { x: P.x, y: P.y, facing: P.facing, stamina: P.stamina, skyFrom: P.skyFrom };
  P.x = fx; P.y = fy + 1; P.facing = [0, -1]; P.stamina = 100;
  const r = applyFarm(P, i, 'sickle');
  assert.ok(r.status === 'failed' && cropRules.isRipe(i), '다 자란 하늘줄기는 낫으로 거두지 않는다');
  // 타고 오르고 내려온다
  assert.equal(ripeStalkNear(), i);
  let turns = 0;
  const fakeAct = (n: number) => { turns += n; };
  assert.equal(climbUp(fakeAct), null);
  assert.ok(onSkyIsland() && P.x === SKY_LAND![0] && P.y === SKY_LAND![1] && turns === 30, '한 시간 걸려 하늘섬에 닿는다');
  climbDown(fakeAct);
  assert.ok(!onSkyIsland() && P.x === fx && P.y === fy + 1 && !P.skyFrom, '오른 자리로 내려온다');
  cropRules.clearPlant(i);
  Object.assign(P, prev);
}

// 정거장 숙소: 경비대장 식구는 초소에 살고, 이주민은 방값을 내고 묵다가 돈이 떨어지면 거리로 나앉는다
{
  assert.ok(lodgeH, '정거장 숙소가 지도에 있어야 함');
  assert.ok(!houses.includes(lodgeH!), '정거장 숙소는 누구의 집도 아니다');
  const cap = G.npcs.find((n) => n.job === '경비대장');
  if (cap) assert.equal(cap.home, lodgeGuardH, '경비대장 식구는 경비 초소에 산다');
  const savedLord = lordH.money;
  lordH.money = 0; // 품삯 없이 방값만 빠지게 한다
  const a = mkNpc('흙꾼', VISIT_H, 30), k = mkNpc('아이', VISIT_H, 9);
  a.purse = LODGE_NIGHT * 2 - 1; // 이틀 밤은 못 버틴다
  assert.ok(checkInMigrants([a, k]), '첫날 밤 방값이 있으면 방을 잡는다');
  assert.ok(a.lodger && k.lodger && a.lodgeGroup === k.lodgeGroup && !a.nomad);
  assert.equal(planOf(a, 22).zone, 'lodge', '밤에는 숙소 객실에서 잔다');
  assert.equal(planOf(a, 10).key, 'lodgerWork', '낮에는 품일을 찾는다');
  stepLodging();
  assert.equal(a.purse, LODGE_NIGHT - 1, '아이 몫은 받지 않고 어른 방값만 낸다');
  stepLodging();
  assert.ok(!a.lodger && !k.lodger && a.nomad && k.nomad, '방값이 모자라면 방을 빼고 떠돈다');
  G.npcs = G.npcs.filter((n) => n !== a && n !== k);
  lordH.money = savedLord;
}

// 가게 일가가 가게로 옮겨 가며 비운 네 집은 영주 소유 빈집이고, 이주민이 영주에게 값을 치르고 산다
{
  for (const name of ['재봉사 집', '남쪽 이층집', '골목 서쪽 집', '약초꾼의 집']) {
    const h = houses.find((b) => b.name === name);
    assert.ok(h, `${name}이 집 목록에 있어야 함`);
    assert.ok(h!.lordOwned && !G.npcs.some((n) => n.home === h), `${name}은 아무도 살지 않는 영주 소유 빈집`);
  }
  assert.ok(!P.home.lordOwned, '주인공 집은 영주 것이 아니다');
  const sale = lordHouseForSale();
  assert.ok(sale, '팔 영주 빈집이 있어야 함');
  const poor = mkNpc('농부', VISIT_H, 30);
  poor.purse = LORD_HOUSE_PRICE - 1;
  assert.ok(!buyLordHouse([poor]), '집값이 모자라면 사지 못한다');
  assert.equal(poor.home, VISIT_H);
  const a = mkNpc('농부', VISIT_H, 30), b = mkNpc('흙꾼', VISIT_H, 28);
  a.purse = 20;
  b.purse = 10;
  const lordBefore = lordH.money;
  assert.ok(buyLordHouse([a, b]), '식구 지갑을 모아 집값을 내면 산다');
  assert.equal(lordH.money, lordBefore + LORD_HOUSE_PRICE, '집값은 영주 금고로 간다');
  assert.ok(a.home === sale && b.home === sale && !sale!.lordOwned, '산 집으로 들어가고 영주 소유가 풀린다');
  assert.equal(sale!.money >= 30 - LORD_HOUSE_PRICE, true, '남은 돈은 집 살림으로 합친다');
  assert.ok((sale!.pantry?.[WHEAT_ID] ?? 0) > 0, '첫 며칠 먹을 밀을 들고 온다');
  G.npcs = G.npcs.filter((n) => n !== a && n !== b && n !== poor);
  sale!.lordOwned = true;
  lordH.money = lordBefore;
}

function awaitWaitForMoveReset() {
  // move()의 걸음 박자 제한(performance.now() < nextStepAt)에 걸리지 않도록 앞 테스트 직후라도 여유를 둔다
  const until = performance.now() + 260;
  while (performance.now() < until) { /* spin wait for test step */ }
}

// 주민끼리 주고받는 말과 같은 방에서만 남는 수다 기록
{
  for (const [topic, lines] of Object.entries(chatterJson)) {
    assert.ok(lines.a.length >= 6, `${topic}: 대사 여섯 짝 이상`);
    assert.equal(lines.a.length, lines.b.length);
    assert.ok([...lines.a, ...lines.b].every((line) => line.length <= 40));
  }

  ensureLifeRecords();
  const residents = G.npcs.filter((n) => n.life && n.job !== '현자' && n.job !== '아이').slice(0, 2);
  assert.equal(residents.length, 2);
  const [a, b] = residents.map((n, i): Npc => ({
    ...n, x: 1 + i, y: 1, key: 'rest', trauma: 0, speech: undefined, chatterToday: undefined,
    life: { ...n.life!, rels: {}, events: [], ties: [] },
    outsider: false, fugitive: false, jailedUntil: undefined, transforming: undefined, lastConflictDay: undefined,
  }));
  b.home = a.home;
  G.npcs = [a, b];
  G.lastChatterLogMins = -9999;
  P.gone = false;
  P.x = 1;
  P.y = 2;
  cam.camX = cam.camY = 0;
  bidA[I(a.x, a.y)] = bidA[I(b.x, b.y)] = bidA[I(P.x, P.y)] = -1;
  const meet = (mins: number) => {
    G.mins = mins;
    a.life!.rels = {};
    b.life!.rels = {};
    seedEvents(7);
    stepNpcSocial(mins);
  };
  const witnessed = logLines.filter(({ t }) => t.includes(a.name) && t.includes(b.name)).length;
  meet(720);
  assert.ok(a.speech && b.speech, '만난 두 주민 모두 말풍선을 받는다');
  assert.equal(a.speech.at, 720);
  assert.ok(b.speech.at! > a.speech.at! && b.speech.at! >= a.speech.until, '첫 말이 끝나면 답한다');
  const expected = mulberry32(7);
  expected();
  assert.equal(eventRandom(), expected(), '대사 선택이 사건 난수를 더 뽑지 않는다');
  assert.equal(logLines.filter(({ t }) => t.includes(a.name) && t.includes(b.name)).length, witnessed + 1);
  const chatterLog = logLines.at(-1)!;
  assert.equal(chatterLog.kind, 'chatter', '주민 수다는 전체 기록에 남는다');
  log('적이 마을에 들어왔다.');
  const alert = logLines.at(-1)!;
  const previousAlert = { t: '시신을 발견했다.', at: chatterLog.at };
  const expiredAlert = { t: '지나간 알림', at: alert.at - 4500 };
  assert.equal(alert.kind, 'info');
  assert.deepEqual(
    toastLines([expiredAlert, previousAlert, alert, chatterLog], alert.at),
    [previousAlert, alert],
    '수다가 가장 최근 줄이어도 다른 알림 두 줄이 상단에 남는다',
  );
  const firstLines = [a.speech.text, b.speech.text];

  meet(760);
  assert.ok(a.speech.text !== firstLines[0] && b.speech.text !== firstLines[1], '같은 날 방금 한 말은 되풀이하지 않는다');
  assert.equal(G.lastChatterLogMins, 720, '한 시간 안의 두 번째 수다는 기록하지 않는다');

  const reserved = { text: '먼저 건넨 말', until: 850 };
  a.speech = reserved;
  delete b.speech;
  meet(800);
  assert.equal(a.speech, reserved);
  assert.equal(b.speech, undefined, '한 사람이 이미 말하고 있으면 쌍 모두 말풍선을 건너뛴다');
  assert.ok(getNpcRelScore(a, b.id) > 0, '말풍선을 건너뛰어도 교류는 일어난다');

  bidA[I(a.x, a.y)] = bidA[I(b.x, b.y)] = innH.id;
  const lastWitness = G.lastChatterLogMins;
  meet(860);
  assert.ok(a.speech && b.speech, '다른 방에서도 주민끼리 대화는 일어난다');
  assert.equal(G.lastChatterLogMins, lastWitness, '화면 안에 있어도 다른 방의 수다는 기록하지 않는다');
}

// 고른 주민 카드의 최근 발언은 유효한 동안만 한 줄로 그린다.
{
  const speech = { text: '저쪽을 봐.', at: 10, until: 12 };
  const before = logLines.length;
  const speaker = { x: P.x, y: P.y };
  const oldCamera = [cam.camX, cam.camY] as const;
  const oldGone = P.gone;
  P.gone = false;
  [cam.camX, cam.camY] = [speaker.x, speaker.y];
  assert.equal(selectionSpeechLine(speaker, 10, 166), '');
  assert.equal(selectionSpeechLine({ ...speaker, speech }, 9, 166), '', '말하기 전에는 보이지 않는다');
  assert.equal(selectionSpeechLine({ ...speaker, speech }, 10, 166), '방금 한 말: 저쪽을 봐.');
  assert.equal(selectionSpeechLine({ ...speaker, speech }, 11, 166), '방금 한 말: 저쪽을 봐.');
  assert.equal(selectionSpeechLine({ ...speaker, speech }, 12, 166), '', '만료 시각부터 숨긴다');
  assert.equal(selectionSpeechLine({ ...speaker, speech: { text: '저쪽을 봐.', until: 12 } }, 10, 166), '방금 한 말: 저쪽을 봐.');
  const clipped = selectionSpeechLine({ ...speaker, speech: { ...speech, text: '저기\n' + '아주 먼 곳에 누가 서 있어. '.repeat(20) } }, 10, 166);
  assert.match(clipped, /^방금 한 말: 저기 .*…$/);
  assert.ok(textWidth(clipped, 7) <= 166, '카드 안의 한 줄 폭을 넘지 않는다');
  cam.camX += cam.cols + 2;
  assert.equal(selectionSpeechLine({ ...speaker, speech }, 10, 166), '', '고른 주민이 화면 밖에 있으면 발언은 숨긴다');
  const otherRoom = houses.find((h) => h.warp && h.floors.length && h.id !== bidA[I(P.x, P.y)])!;
  const [x, y] = otherRoom.floors[0];
  [cam.camX, cam.camY] = [x, y];
  assert.equal(selectionSpeechLine({ x, y, speech }, 10, 166), '', '카메라에 잡혀도 다른 방의 직접 발언은 숨긴다');
  [cam.camX, cam.camY] = oldCamera;
  P.gone = oldGone;
  assert.equal(logLines.length, before, '카드를 읽어도 기록을 추가하지 않는다');
}

// 실제로 소문을 건넨 대화에서만 주인공의 기록을 한 번 남긴다.
{
  const resident = G.npcs[0];
  const speaker: Npc = {
    ...resident, name: '이웃 알릭', job: '농부', key: 'idle', met: true, bond: 0, trauma: 0,
    home: { ...resident.home, hunger: 0 }, callback: undefined, life: undefined, fugitive: false,
    tr: { 연방신뢰: 50, 인정: 50, 자기보호: 50, 야망: 50, 의리: 50, 사교성: 50 },
  };
  G.clues = [];
  G.chronicle = [];
  G.chronicleArchive = [];
  G.rumorFeed = [];
  rumors.length = 0;
  const distorted = emitWitnessedRumor({
    x: speaker.x, y: speaker.y, seedIds: [speaker.id], topic: 'quarrel', t: '일부러 사람에게 달려들었다더라.',
  });
  distorted.distortion = 2;
  const heardBy = [...distorted.heardBy];
  assert.equal(rumorForNpc(speaker)?.feed, distorted);
  assert.equal(distorted.playerHeard, undefined, '대사 후보를 고르는 일만으로는 들은 표시가 생기지 않는다');
  const countRumors = () => logLines.filter((l) => l.kind === 'rumor').length;
  const before = countRumors();
  seedEvents(1); // 마을 일(0.35)은 건너뛰고 소문(0.45)은 고른다.
  assert.equal(talkLine(speaker), distorted.t);
  const expected = mulberry32(1);
  expected();
  expected();
  assert.equal(eventRandom(), expected(), '소문을 기록해도 마을 일과 소문 판정 뒤의 난수가 밀리지 않는다');
  assert.deepEqual(distorted.playerHeard, { day: dayOf(), from: speaker.id });
  assert.deepEqual(distorted.heardBy, heardBy);
  const spokenLog = logLines.at(-1)!;
  assert.equal(spokenLog.t, `소문 · ${speaker.name}에게서: ${distorted.t}`);
  seedEvents(1);
  assert.equal(talkLine(speaker), distorted.t);
  assert.equal(countRumors(), before + 1, '한 소문을 다시 들어도 기록은 한 줄이다');
  assert.deepEqual(toastLines([spokenLog, { t: '수다', at: spokenLog.at, kind: 'chatter' }], spokenLog.at), [spokenLog]);

  rumor('방앗간에 밀 자루가 도착했다더라.');
  const boardFeed = G.rumorFeed.at(-1)!;
  assert.equal(rumorForNpc({ ...speaker, id: -20 })?.feed, boardFeed, '전역 소문과 같은 문장의 피드를 연결한다');
  const oldFeedCount = countRumors();
  assert.ok(villageBriefingText('board').includes(boardFeed.t));
  assert.deepEqual(boardFeed.playerHeard, { day: dayOf() });
  assert.equal(logLines.at(-1)?.t, `소문 · 마을 소식: ${boardFeed.t}`);
  villageBriefingText('inn');
  assert.equal(countRumors(), oldFeedCount + 1);

  G.rumorFeed = [];
  const orphan = rumorForNpc({ ...speaker, id: -20 })!;
  assert.equal(orphan.feed, undefined);
  notePlayerHeard(orphan, speaker);
  notePlayerHeard(orphan, speaker);
  assert.equal(countRumors(), oldFeedCount + 2, '피드에서 밀린 전역 소문도 한 번만 기록한다');

  const event = addChronicle({ kind: 'brawl', text: '장터에서 두 사람이 다퉜다.', who: [], houses: [] });
  while (hash01(speaker.id, dayOf(), G.mins + 23) >= 0.6) G.mins++;
  const gossip = rumorForNpc(speaker)!;
  assert.equal(gossip.chronicle, event);
  notePlayerHeard(gossip, speaker);
  assert.deepEqual(event.playerHeard, { day: dayOf(), from: speaker.id });

  rumor('경비병이 남문에서 순찰을 돈다더라.');
  const objectiveFeed = G.rumorFeed.at(-1)!;
  assert.ok(objectiveJournal().news.includes(event.text), '이미 들은 연대기는 마을 소식에서 읽을 수 있다');
  assert.equal(objectiveFeed.playerHeard, undefined);
  G.dead = false;
  openObjectives();
  assert.ok(!objectiveJournal().news.includes(objectiveFeed.t), '목표 장부는 아직 못 들은 소문을 보여 주지 않는다');
  closePanel();
  assert.equal(objectiveFeed.playerHeard, undefined, '목표 장부를 열고 닫아도 소문을 들은 것으로 기록하지 않는다');
}

// 같은 도둑 적발이라도 플레이어가 아는 만큼만 기록한다.
{
  const resident = G.npcs[0];
  const victim = houses.find((h) => h.warp && h !== P.home && h !== resident.home && !indoor(...outsideOf(h)))!;
  const [x, y] = outsideOf(victim);
  const robber: Npc = { ...resident, x, y, name: '밤손님', fugitive: false, leaving: false, leavingWest: false, path: [] };
  if (robber.home === P.home) robber.home = houses.find((h) => h !== P.home && h !== victim)!;
  G.npcs = [robber];
  G.dead = false;
  G.paused = false;
  G.monthRun = null;
  P.gone = false;
  G.mins = dayOf() * 1440 + 23 * 60;

  const caughtLine = `밤사이 ${J(robber.name, '이', '가')} 남의 집에서 도둑질하다 경비병에게 잡혔다.`;
  const logCount = () => logLines.filter((l) => l.t === caughtLine).length;
  const catchRobber = () => {
    const nextRumorId = G.nextRumorId;
    robber.jailedUntil = undefined;
    robber.theft = { victimIdx: victim.id, phase: 'return', startedAt: G.mins, caught: true, catchAfter: 1 };
    assert.ok(stepTheft(robber, () => {}));
    assert.equal(robber.theft, null);
    assert.ok(robber.jailedUntil > G.mins);
    assert.equal(G.nextRumorId, nextRumorId + 1, '기존 적발 소문을 한 번만 남긴다');
    assert.ok(G.rumorFeed.at(-1)?.t.includes(`${robber.name}이 도둑질하다 잡혔대.`));
  };

  P.x = x > HEAR + 8 ? x - HEAR - 8 : x + HEAR + 8;
  P.y = y;
  cam.camX = P.x;
  cam.camY = y;
  assert.equal(awareOf(x, y, 'sound'), null);
  const before = logCount();
  const lastLine = logLines.at(-1);
  seedEvents(412);
  catchRobber();
  assert.equal(logLines.at(-1), lastLine, '보지도 듣지도 못한 도둑 적발은 기록창에 바로 남지 않는다');

  toggleObserve();
  try {
    catchRobber();
    assert.equal(logCount(), before + 1, '관찰 중에는 화면 밖의 적발도 기록한다');
  } finally {
    stopObserve();
  }
  P.x = x;
  cam.camX = x;
  catchRobber();
  assert.equal(logCount(), before + 2);
  assert.equal(logLines.at(-1)?.t, caughtLine, '화면 안에서는 기존 문장 그대로 기록한다');
  assert.equal(eventRandom(), mulberry32(412)(), '인지 여부가 사건 난수 순서를 바꾸지 않는다');

  const [ix, iy] = firstOpenFloor(victim);
  const [doorX, doorY] = victim.door;
  const direction = doorX > 56 ? -1 : 1;
  P.x = doorX + direction * HEAR;
  P.y = doorY;
  cam.camX = P.x;
  cam.camY = P.y;
  const distressed: Npc = { ...robber, id: G.nextId++, name: '비명 당사자', x: ix, y: iy, home: victim, theft: null };
  G.npcs.push(distressed);
  assert.equal(awareOf(ix, iy, 'sight'), null, '다른 실내의 일은 직접 보이지 않는다');
  assert.equal(awareOf(ix, iy, 'sound'), 'heard', '실내 소리는 바깥 문에서 실제 거리로 잰다');
  assert.equal(awareOf(ix, iy, 'light'), indoor(P.x, P.y) ? null : 'seen');
  const notices = logLines.filter((l) => l.t === `멀리서 ${victim.name} 쪽 비명이 들린다.`).length;
  twistNpc(distressed, 'tantrumHome');
  assert.equal(logLines.filter((l) => l.t === `멀리서 ${victim.name} 쪽 비명이 들린다.`).length, notices + 1);
  assert.ok(!logLines.some((l) => l.t.includes(distressed.name)), '비명만 들으면 당사자의 이름은 공개하지 않는다');
  assert.ok(G.rumorFeed.at(-1)?.t.includes(distressed.name), '자세한 뒤틀림 소식은 소문에 남는다');
}

// 시신 신고, 몸싸움, 경비 호출, 적 출현, 길 위 방문객은 화면과 청취 거리로 기록을 고른다.
{
  const base = G.npcs[0];
  const [house, otherHouse] = houses.filter((h) => h !== P.home && h.warp && !indoor(...outsideOf(h)));
  const [x, y] = outsideOf(house);
  const dir = x > HEAR + 5 ? -1 : 1;
  const setView = (mode: 'far' | 'heard' | 'seen') => {
    P.x = x + (mode === 'far' ? HEAR + 5 : mode === 'heard' ? 26 : 0) * dir;
    P.y = y;
    cam.camX = mode === 'seen' ? x : x + 48 * dir - (dir < 0 ? cam.cols : 0);
    cam.camY = y;
  };
  const snapshot = () => logLines.at(-1);
  const resident = (name: string, home = house): Npc => ({
    ...base, id: G.nextId++, name, home, x, y, path: [], met: true, job: '농부', key: 'idle', stole: true,
    roadRole: undefined, theft: null, jailedUntil: undefined, fugitive: false, alarm: null,
    transforming: null, life: { ...base.life!, rels: {}, events: [], ties: [] },
  });
  const by = resident('신고자');
  G.foes = [];
  G.npcs = [by];
  for (const mode of ['far', 'heard', 'seen'] as const) {
    setView(mode);
    const body = resident(`시신 ${mode}`);
    dropCorpse(body, '시험 중');
    const corpse = G.corpses.at(-1)!;
    if (mode === 'heard') {
      [corpse.x, corpse.y] = [P.x, P.y];
      [cam.camX, cam.camY] = [P.x - (dir < 0 ? cam.cols - 2 : 2), P.y];
      assert.equal(awareOf(corpse.x, corpse.y, 'sight'), 'seen', '시신을 봐도 화면 밖 신고자의 이름까지 알 수는 없다');
      assert.equal(awareOf(by.x, by.y, 'sound'), 'heard');
    }
    const before = snapshot();
    reportCorpse(corpse, by);
    if (mode === 'far') assert.equal(snapshot(), before);
    if (mode === 'heard') assert.equal(snapshot()?.t, '멀리서 경비병을 부르는 고함이 들린다.');
    if (mode === 'seen') assert.equal(snapshot()?.t, `신고자가 초소에 ${body.name}의 시신을 발견했다고 알렸다.`);
    if (mode !== 'seen') assert.ok(G.rumorFeed.at(-1)?.t.includes(body.name));
  }
  G.corpses = [];

  for (const mode of ['far', 'heard', 'seen'] as const) {
    setView(mode);
    const a = resident('싸움 첫째');
    const b = resident('싸움 둘째', otherHouse);
    a.tr = { ...a.tr, 자기보호: 20 };
    G.npcs = [a, b];
    ensureNpcRel(a, b.id, b.name)!.score = -40;
    ensureNpcRel(b, a.id, a.name)!.score = -30;
    while (hash01(a.id, b.id, G.mins + 101) >= 0.48 || hash01(a.id, b.id, G.mins + 211) >= 0.45) G.mins++;
    G.chronicle = G.chronicle.filter((e) => e.kind !== 'brawl'); // 같은 날 같은 문장은 한 줄로 합쳐지므로 앞 판의 줄을 치운다
    const before = snapshot();
    assert.equal(maybeConflictInEncounter(a, b, '마을 길목'), 'brawl');
    const alert = disturbances.at(-1)!;
    if (mode !== 'seen') assert.equal(alert.text, '멀리서 몸싸움 소리가 들린다', '소란을 눌러도 이름이 드러나지 않는다');
    if (mode === 'far') assert.equal(snapshot(), before);
    if (mode === 'heard') assert.equal(snapshot()?.t, '멀리서 몸싸움 소리가 들린다.');
    if (mode === 'seen') assert.equal(snapshot()?.t, '마을 길목에서 싸움 첫째와 싸움 둘째가 감정을 참지 못하고 멱살을 잡는다!');
    assert.equal(G.rumorFeed.at(-1)?.topic, 'brawl');
    // 소리만 들은 몸싸움은 연대기에 들은 날을 남긴다(이름은 모르므로 playerHeard가 아니다)
    const brawlEntry = G.chronicle.findLast((e) => e.kind === 'brawl');
    assert.equal(brawlEntry?.playerNoise, mode === 'heard' ? dayOf() : undefined, `${mode}: 소리만 들은 날`);
    assert.equal(brawlEntry?.playerHeard, undefined);
  }

  const reportsBefore = G.rumorFeed.filter((r) => r.day === dayOf() && r.t === '사람을 덮치는 것이 있다고 누가 경비병에게 알렸대.').length;
  for (const mode of ['far', 'heard', 'seen'] as const) {
    setView(mode);
    const witness = resident('목격자');
    witness.alarm = 'foe';
    const guard = resident('경비', otherHouse);
    guard.job = '경비병';
    guard.body = structuredClone(guard.body);
    guard.body.몸통.hp = guard.body.몸통.max;
    G.npcs = [witness, guard];
    const before = snapshot();
    stepNpc(witness, 12);
    if (mode === 'far') assert.equal(snapshot(), before);
    if (mode === 'heard') assert.equal(snapshot()?.t, '멀리서 경비병을 부르는 고함이 들린다.');
    if (mode === 'seen') assert.equal(snapshot()?.t, '목격자가 가까운 경비에게 외친다. “사람을 덮치고 있어요!”');
    if (mode !== 'seen') assert.equal(G.rumorFeed.at(-1)?.t, '사람을 덮치는 것이 있다고 누가 경비병에게 알렸대.');
  }
  assert.equal(G.rumorFeed.filter((r) => r.day === dayOf() && r.t === '사람을 덮치는 것이 있다고 누가 경비병에게 알렸대.').length, reportsBefore + 1);

  G.npcs = [];
  cam.camX = W;
  const beforeBandits = snapshot();
  spawnBandits();
  assert.equal(snapshot(), beforeBandits);
  assert.ok(G.rumorFeed.at(-1)?.t.includes('도적들이 나왔대'));
  cam.camX = 0;
  cam.camY = EXIT_W[1] - 5;
  spawnBandits();
  assert.equal(snapshot()?.t, '서쪽 길목 바위 뒤에서 도적들이 뛰쳐나온다. 상단을 노린다.');

  // 짐승이 문까지 추적해 치는 실제 턴으로 소리와 주인공 집 예외를 확인한다.
  for (const mode of ['heard', 'home', 'seen'] as const) {
    const targetHouse = mode === 'home' ? P.home : house;
    const [dx, dy] = targetHouse.door;
    const [ax, ay] = outsideOf(targetHouse);
    const occupant = resident('집 안 주민', targetHouse);
    [occupant.x, occupant.y] = targetHouse.door;
    G.npcs = [occupant];
    const dog: Foe = {
      kind: 'dog', name: '들개', x: ax, y: ay, hp: 4, max: 4, armor: 0, dmg: 2,
      hit: 0.4, sleep: 0, aggr: true, sight: 10, chaseUntil: G.mins + 16, targetKey: `N:${occupant.id}`,
    };
    G.foes = [dog];
    const doorIdx = I(dx, dy);
    delete G.doorHp[doorIdx];
    P.x = dx + (dx > 50 ? -26 : 26);
    P.y = dy;
    cam.camX = mode === 'seen' ? dx : W;
    cam.camY = dy;
    updateFoe(dog, 0);
    assert.equal(doorHpAt(dx, dy), DOOR_MAX_HP - 1, '들개가 실제로 문을 들이받아야 한다');
    assert.equal(snapshot()?.t, mode === 'heard' ? '멀리서 문을 긁고 들이받는 소리가 들린다.'
      : `들개가 ${targetHouse.name} 문을 긁으며 들이받는다.`);
    if (mode === 'heard') assert.ok(G.rumorFeed.at(-1)?.t.includes(targetHouse.name));
  }

  G.foes = [];
  G.npcs = [];
  P.x = EXIT_W[0] + 10;
  P.y = EXIT_W[1];
  G.lastRoadEncounterKind = 'wounded';
  cam.camX = W;
  const beforeCart = snapshot();
  assert.equal(spawnRoadVisitor(true, true), true);
  assert.equal(snapshot(), beforeCart);
  assert.equal(G.rumorFeed.at(-1)?.t, '바깥 길에서 행상인의 수레가 기울어져 멈췄대.');
  const cart = G.npcs.find((n) => n.roadRole === 'peddler')!;
  G.npcs = [];
  G.lastRoadEncounterKind = 'wounded';
  cam.camX = cart.x - 10;
  cam.camY = cart.y - 5;
  assert.equal(spawnRoadVisitor(true, true), true);
  assert.equal(snapshot()?.t, '서쪽 길목에 짐수레 한 채가 기울어져 서 있다. 외지 행상인이 바퀴를 살피며 한숨을 쉰다.');

  G.npcs = [];
  [P.x, P.y] = EXIT_W;
  P.facing = [1, 0];
  G.lastRoadEncounterKind = 'peddler';
  cam.camX = W;
  assert.equal(spawnRoadVisitor(true, true), true);
  const wounded = G.npcs.find((n) => n.roadRole === 'wounded')!;
  assert.equal(awareOf(wounded.x, wounded.y, 'sound'), 'heard');
  assert.equal(snapshot()?.t, '멀리서 길가 바위 쪽 신음이 들린다.');
  assert.ok(G.rumorFeed.at(-1)?.t.includes(wounded.job));
}

// 두 번째 묶음의 기록과 소문, 직접 경험 예외를 실제 세계 사건으로 확인한다.
{
  initVillage();
  const remote = () => { cam.camX = W; cam.camY = 0; };
  const look = (x: number, y: number) => { cam.camX = x - 3; cam.camY = y - 3; };
  const last = () => logLines.at(-1);
  G.dead = false;
  G.paused = false;
  G.monthRun = null;
  P.gone = false;
  P.story = 'free';

  const student = G.students.find((n) => n.home !== P.home)!;
  G.students = [student];
  [student.x, student.y] = place('심판과 축제 광장');
  [P.x, P.y] = [student.x, student.y];
  remote();
  seedEvents(1); // 흔한 재질
  runJudgment(JDAY, 500);
  assert.equal(last()?.t, '학교 앞에서 흐린 빛이 번진다.');
  const beforeVerdict = last();
  runJudgment(JDAY, 516);
  assert.equal(last(), beforeVerdict);
  assert.ok(G.rumorFeed.at(-1)?.t.includes(student.name));
  look(student.x, student.y);
  runJudgment(JDAY, 516);
  assert.equal(last()?.t, `심판관이 머리카락을 자른다. “${student.mat}.” 현자가 될 빛은 아니다. 한숨이 흩어진다.`);

  const culprit = G.npcs.find((n) => n.id === G.mystery!.culpritId)!;
  culprit.key = 'noon';
  culprit.jailedUntil = undefined;
  G.mins = (JDAY + 1) * 1440 + 23 * 60;
  Object.assign(G.mystery!, { stage: 3, stage3At: G.mins - 120, agitated: false, suspectIds: [culprit.id] });
  const initialMystery = structuredClone(G.mystery!);
  const initialClues = [...G.clues];
  remote();
  const beforeSneak = last();
  mysteryEvents(dayOf(), 23 * 60);
  assert.equal(last(), beforeSneak, '화면 밖 동요를 바로 목격한 것처럼 적지 않는다');
  const nightRumor = G.rumorFeed.at(-1)!;
  assert.ok(!nightRumor.t.includes(culprit.name) && !nightRumor.heardBy.includes(culprit.id));
  assert.ok(villageBriefingText('board').includes(nightRumor.t), '동요 단서는 안내판으로도 들을 수 있다');
  assert.ok(mysteryObjective()?.includes('용의자 집 근처를 살펴라'));
  const unseenMystery = structuredClone(G.mystery!);
  Object.assign(G.mystery!, initialMystery);
  [P.x, P.y] = [culprit.x, culprit.y];
  look(culprit.x, culprit.y);
  mysteryEvents(dayOf(), 23 * 60);
  assert.ok(last()?.t.includes('증거를 치우려'));
  assert.deepEqual(G.mystery, unseenMystery, '목격 여부와 관계없이 미스터리 진행 상태가 같다');
  assert.deepEqual(G.clues, initialClues);

  remote();
  const beforeEscape = last();
  makeFugitive(student);
  assert.equal(last(), beforeEscape);
  assert.ok(G.rumorFeed.at(-1)?.t.includes(student.name));
  [P.x, P.y] = [student.x, student.y];
  look(student.x, student.y);
  makeFugitive(student);
  assert.equal(last()?.t, `새벽, ${J(student.name, '이', '가')} 집을 빠져나왔다.`);

  const deceased = mkNpc('농부', culprit.home, 26, { met: true });
  const prevRelic = G.craftedRelics.excalibur;
  padHotbar(P.inv);
  const prevSlot4 = P.inv[4];
  G.craftedRelics.excalibur = { id: 'excalibur', name: '시험 성검', maker: deceased.name, story: '', mat: '쇠' };
  P.inv[4] = relicMark('excalibur');
  P.hand = 4;
  const rumorId = G.nextRumorId;
  remote();
  npcDie(deceased, '보온석 없는 겨울밤에');
  assert.equal(last()?.t, '손에 쥔 [시험 성검]이 문득 무겁다.');
  assert.ok(G.chronicle.at(-1)?.text.includes(deceased.name));
  assert.equal(G.nextRumorId, rumorId, '추위 사망에서 별도 소문을 만들지 않는다');
  const relative = mkNpc('농부', P.home, 26);
  npcDie(relative, '추운 밤에');
  assert.equal(last()?.t, `농부 ${J(relative.name, '이', '가')} 추운 밤에 숨이 멎었다.`);
  P.hand = 0;
  // 시험용 유물을 걷어 뒤 테스트와 요약에 남지 않게 한다
  if (prevRelic) G.craftedRelics.excalibur = prevRelic;
  else delete G.craftedRelics.excalibur;
  P.inv[4] = prevSlot4;

  const livestockHome = houses.find((h) => h !== P.home && family(h).length && G.barns.some((b) => b.homeIdx === h.id))!;
  G.animals = [];
  const hen = addAnimalToHouse(livestockHome, 'chicken')!;
  const rooster = addAnimalToHouse(livestockHome, 'chicken')!;
  assert.ok(hen && rooster);
  G.animals = [hen, rooster];
  livestockHome.hunger = 0;
  const beforeBirth = last();
  seedEvents(7);
  stepAnimalsMorning();
  assert.equal(G.animals.length, 3);
  assert.equal(last(), beforeBirth);
  const birth = G.rumorFeed.at(-1)!;
  assert.equal(birth.houseIdx, livestockHome.id);
  [P.x, P.y] = [hen.x, hen.y];
  look(hen.x, hen.y);
  G.animals = [hen, rooster];
  seedEvents(7);
  stepAnimalsMorning();
  assert.ok(last()?.t.includes('병아리가 태어나'));

  const nomad = mkNpc('흙꾼', culprit.home, 26);
  [nomad.x, nomad.y] = outsideOf(culprit.home);
  [P.x, P.y] = [nomad.x + 1, nomad.y];
  nomad.nomad = { arrivedAt: G.mins - 5, leaveAt: G.mins };
  remote();
  seedEvents(7);
  stepNomads();
  assert.equal(last()?.t, '멀리서 길가 쪽 비명이 들린다.');
  assert.match(G.rumorFeed.at(-1)!.t, /이주민 하나가.*뒤틀렸대/);

  const artisan = G.npcs.find((n) => n.job === '대장장이' && n.home !== P.home)!;
  [P.x, P.y] = outsideOf(smithyH);
  remote();
  const beforeMood = last();
  const mood = startArtisanMood(artisan, dayOf(), 'knot');
  assert.equal(last(), beforeMood);
  G.mins = mood.deadline;
  stepArtisanMoodTick();
  assert.equal(last()?.t, `멀리서 ${smithyH.name} 쪽 비명이 들린다.`);
  assert.equal(disturbances.findLast((d) => d.kind === 'artisan')?.text, `${smithyH.name} 쪽에 소란이 있다`);
  assert.ok(G.rumorFeed.at(-1)?.t.includes(artisan.name));

  const hidden: Foe = { ...makeBear(student.x, student.y), kind: 'tw', settled: true, hidden: true, origin: '시험 은신자' };
  G.foes = [hidden];
  G.npcs = [];
  G.mins = 360;
  const beforeHunter = last();
  seedEvents(7);
  timedEvents(0, 360);
  assert.equal(hidden.hidden, false);
  assert.equal(last(), beforeHunter);
  assert.ok(G.rumorFeed.some((r) => r.t.includes('시험 은신자였던 것을 찾아냈대')));
}

// 기사의 몸 바꾸는 빛: 눈앞이면 누군지, 멀리 바깥(60칸)이면 빛만, 그 밖이면 소문으로 안다
{
  initVillage();
  const last = () => logLines.at(-1);
  P.gone = false;
  const knight = mkNpc('기사', VISIT_H, 30, { mat: '강철' });
  const glow = () => { knight.glowLogged = false; knightGlow(knight); };
  [knight.x, knight.y] = [20, 20];

  [P.x, P.y] = [22, 22];
  cam.camX = 17; cam.camY = 17;
  glow();
  assert.ok(last()?.t.includes('몸을 바꾼다. 강철 빛이 마을 끝에서도'), '눈앞이면 누가 바꾸는지까지 기록한다');

  cam.camX = W; cam.camY = 0;
  [P.x, P.y] = [60, 20];
  glow();
  assert.equal(last()?.t, '멀리서 강철 빛이 크게 번진다. 누군가 몸을 바꾸고 있다.');

  const before = last();
  [P.x, P.y] = [200, 200];
  glow();
  assert.equal(last(), before, '빛도 안 보이면 기록하지 않는다');
  assert.ok(G.rumorFeed.at(-1)?.t.includes('몸을 바꿨는데 강철 빛이'), '대신 소문으로 남는다');
}

// 소문 ③ 엿듣기: 주민이 소문을 옮길 때 주인공이 2칸 안·같은 방이면 함께 듣는다
{
  initVillage();
  P.gone = false;
  const rumorLines = () => logLines.filter((l) => l.kind === 'rumor').length;
  const others = houses.filter((h) => h !== P.home);
  const a = mkNpc('농부', others[0], 30, { met: true });
  const b = mkNpc('농부', others[1], 30, { met: true });
  [a.x, a.y] = [40, 40];
  [b.x, b.y] = [41, 40];
  a.speech = undefined;
  const seed = (t: string, houseIdx?: number) =>
    emitWitnessedRumor({ x: 0, y: 0, topic: 'other', t, houseIdx, seedIds: [a.id] });

  // 3칸 떨어지면 못 듣는다
  const far = seed('시험: 멀어서 못 들은 말이래.');
  [P.x, P.y] = [43, 40];
  const passedFar = spreadRumorOnMeet(a, b);
  assert.equal(passedFar, far);
  assert.equal(overhearRumor(far, a, b), false);
  assert.equal(far.playerHeard, undefined);

  // 2칸 안이면 듣고, 말한 사람 머리 위에 그 말이 뜬다
  const near = seed('시험: 가까이서 엿들은 말이래.');
  [P.x, P.y] = [42, 41];
  const before = rumorLines();
  assert.equal(overhearRumor(near, a, b), true);
  assert.equal(near.playerHeard?.from, a.id, '엿들은 소문도 누가 한 말인지 남는다');
  assert.equal(a.speech?.text, near.t);
  assert.equal(rumorLines(), before + 1);
  assert.ok(logLines.at(-1)!.t.includes(`${b.name}에게 하는 말을 엿들었다`));
  assert.equal(overhearRumor(near, a, b), true);
  assert.equal(rumorLines(), before + 1, '같은 소문은 두 번 기록하지 않는다');

  // 다른 방이면 못 듣는다
  const inside = seed('시험: 벽 너머 말이래.');
  [P.x, P.y] = firstOpenFloor(others[2]);
  assert.equal(overhearRumor(inside, a, b), false);

  // 제 집 이야기는 남의 소문처럼 하지 않는다
  [P.x, P.y] = [42, 40];
  const own = seed('시험: 그 집 이야기래.', B.indexOf(a.home));
  assert.equal(overhearRumor(own, a, b), false);

  // 주인공 이야기면 표시한다
  a.speech = undefined;
  const mine = seed(`시험: ${P.name} 이야기래.`);
  overhearRumor(mine, a, b);
  assert.ok(logLines.at(-1)!.t.endsWith('내 이야기다.'));
}

// 소문 ④ 아침 한마디: 아침에 곁을 지나는 주민이 어제 난 큰일 가운데 주인공이 못 들은 것을 하루 한 번 꺼낸다
{
  initVillage();
  P.story = 'free';
  P.gone = false;
  P.home.hunger = 0;
  P.stamina = P.maxStamina;
  G.weather = '맑음';
  for (const [, p] of Object.entries(P.body)) if (p && typeof p === 'object' && 'hp' in p) (p as { hp: number; max: number }).hp = (p as { max: number }).max;
  const today = 5;
  G.mins = (today - 1) * 1440 + 22 * 60;
  const others = houses.filter((h) => h !== P.home && family(h).length);
  const victim = family(others[1])[0];
  const yesterday = addChronicle({ kind: 'brawl', text: `시험: 대장간 앞에서 ${victim.name}이 멱살을 잡혔다.`, who: [victim.id], houses: [B.indexOf(others[1])] });
  G.mins = today * 1440 + 7 * 60;
  const ok = (n: (typeof G.npcs)[number]) => n.home === others[0] && !planOf(n, hourOf()).duty;
  const teller = G.npcs.find(ok)!;
  for (const n of G.npcs) n.remarkDay = today; // 다른 사람은 오늘 이미 말을 걸었다
  const ready = () => {
    teller.remarkDay = undefined;
    teller.met = true;
    teller.bond = 30;
    teller.key = 'idle';
    delete teller.callback;
    delete teller.speech;
    [P.x, P.y] = [teller.x, teller.y];
    G.lastRemarkMins = -9999;
  };
  const rumorLines = () => logLines.filter((l) => l.kind === 'rumor').length;

  ready();
  G.morningGossipDay = -1;
  logLines.splice(0); // 기록창은 300줄에서 오래된 줄을 밀어내므로, 앞 테스트가 남긴 줄 수와 상관없이 센다
  const before = rumorLines();
  stepNpcCare();
  assert.ok(teller.speech?.text.includes('어제 일 들었어?'), '아침엔 어제 난 큰일을 먼저 꺼낸다');
  const dir = D8.find(([dx, dy]) => bidA[I(teller.x + dx, teller.y + dy)] === bidA[I(teller.x, teller.y)] &&
    canStep(teller.x, teller.y, teller.x + dx, teller.y + dy))!;
  assert.ok(dir, '인사를 건넬 수 있는 같은 공간 한 칸');
  [P.x, P.y] = [teller.x + dir[0], teller.y + dir[1]];
  const facingBefore = [...(teller.facing ?? [])];
  assert.deepEqual(playerRemarkFacing(teller, P, G.mins), dir, '아침 한마디는 가까운 주인공을 향해 그린다');
  assert.deepEqual(npcBubbleOf(teller, G.mins), { kind: 'emotion', emotion: 'dots', tag: undefined });
  assert.deepEqual(playerRemarkFacing(teller, { ...P, x: teller.x + 4 }, G.mins), undefined, '주인공이 멀어지면 화면 방향을 바꾸지 않는다');
  assert.deepEqual(playerRemarkFacing(teller, P, teller.speech!.until), undefined, '인사가 끝나면 화면 방향을 바꾸지 않는다');
  assert.deepEqual(teller.facing ?? [], facingBefore, '표시를 계산해도 실제 시야를 바꾸지 않는다');
  assert.equal(yesterday.playerHeard?.from, teller.id, '들은 것으로 남는다');
  assert.equal(rumorLines(), before + 1, '기록창 소문 한 줄');
  assert.equal(G.morningGossipDay, today);

  // 같은 날 다시는 꺼내지 않는다 (다른 큰일이 있어도)
  G.mins = (today - 1) * 1440 + 23 * 60;
  const second = addChronicle({ kind: 'theft', text: '시험: 방앗간에서 자루가 없어졌다.', who: [], houses: [] });
  G.mins = today * 1440 + 8 * 60;
  ready();
  stepNpcCare();
  assert.ok(!teller.speech?.text.includes('방앗간'), '아침 한마디는 마을 전체 하루 한 번');
  assert.equal(second.playerHeard, undefined);

  // 이튿날 아침이면 다시 꺼낸다. 이틀 지난 일(방앗간)은 묵은 일이라 꺼내지 않는다
  G.mins = today * 1440 + 21 * 60;
  addChronicle({ kind: 'theft', text: '시험: 우물가에서 두레박이 없어졌다.', who: [], houses: [] });
  G.mins = (today + 1) * 1440 + 6 * 60;
  ready();
  stepNpcCare();
  assert.ok(teller.speech?.text.includes('우물가'), '이튿날엔 어제 난 큰일을 꺼낸다');
  assert.equal(second.playerHeard, undefined, '이틀 지난 일은 아침 한마디로 꺼내지 않는다');

  // 제 집 이야기는 꺼내지 않는다
  G.mins = (today + 2) * 1440 + 6 * 60 - 600;
  addChronicle({ kind: 'brawl', text: `시험: ${others[0].name} 식구가 다퉜다.`, who: [], houses: [B.indexOf(others[0])] });
  G.mins = (today + 2) * 1440 + 6 * 60;
  ready();
  stepNpcCare();
  assert.ok(!teller.speech?.text.includes('식구가 다퉜다'), '제 집 일은 남의 소문처럼 꺼내지 않는다');

  // 낮에는 아침 한마디를 하지 않는다
  G.mins = (today + 3) * 1440 - 600;
  addChronicle({ kind: 'theft', text: '시험: 여관 창고가 털렸다.', who: [], houses: [] });
  G.mins = (today + 3) * 1440 + 13 * 60;
  ready();
  stepNpcCare();
  assert.ok(!teller.speech?.text.includes('여관 창고'), '아침이 아니면 꺼내지 않는다');
}

// 소문 ⑤ 거짓 소문 드러내기: 당사자·처음 본 사람이 아니라고 하고, 전해 준 사람을 거슬러 올라 부풀린 사람을 찾는다
{
  initVillage();
  P.gone = false;
  const others = houses.filter((h) => h !== P.home);
  const culprit = mkNpc('농부', others[0], 30, { met: true });
  const framed = mkNpc('농부', others[1], 30, { met: true });
  const x = mkNpc('농부', others[2], 30, { met: true });
  const y = mkNpc('농부', others[3], 30, { met: true });
  ensureMysteryState();
  const m = G.mystery!;
  m.culpritId = culprit.id;
  m.falseSuspectId = framed.id;
  const stage0 = m.stage;
  G.mysteryEnd = '';
  G.clues = G.clues.filter((c) => c !== 'slander');

  // 범인이 누명 소문을 내고 x → y → 주인공 순으로 건너온다
  const r = emitSlander(culprit, framed, '시험: 그날 밤 그 집 뒤뜰에서 서성이는 걸 봤다더군.');
  r.heardBy = [culprit.id, x.id, y.id];
  r.toldBy = { [x.id]: culprit.id, [y.id]: x.id };
  assert.equal(canRefute(r, framed), false, '주인공이 듣기 전에는 물을 수 없다');
  r.playerHeard = { day: 0, from: y.id };
  assert.equal(canRefute(r, culprit), false, '부풀린 사람은 아니라고 하지 않는다');
  assert.equal(canRefute(r, x), false, '전해 들은 사람은 처음 본 사람이 아니다');
  assert.equal(canRefute(r, framed), true);
  assert.equal(rumorTruthOptions(framed).length, 1);

  // 기록창은 300줄에서 앞줄이 밀리므로 개수 대신 마지막 줄 뒤에 붙은 줄을 센다
  const markLine = logLines.at(-1);
  refuteRumor(r, framed);
  assert.equal(r.refuted?.by, framed.id);
  assert.equal(r.playerTrace?.ask, y.id, '들려준 사람부터 거슬러 오른다');
  assert.ok(logLines.slice(logLines.indexOf(markLine!) + 1).filter((l) => l.kind === 'rumor').length >= 2);
  assert.equal(canRefute(r, framed), false, '같은 소문은 두 번 반박하지 않는다');
  assert.equal(rumorTruthOptions(y).length, 1, '들려준 사람에게 누구에게 들었는지 묻는 선택지');
  assert.equal(rumorTruthOptions(x).length, 0, '아직 물을 차례가 아닌 사람에게는 없다');

  traceRumorStep(r, y);
  assert.equal(r.playerTrace?.ask, x.id);
  traceRumorStep(r, x);
  assert.equal(r.playerTrace?.ask, culprit.id);
  traceRumorStep(r, culprit);
  assert.equal(r.playerTrace?.found, culprit.id);
  assert.equal(r.playerTrace?.hops, 3);
  assert.ok(G.clues.includes('slander'), '누명 소문의 출처는 미스터리 단서가 된다');
  assert.equal(m.slanderSourceId, culprit.id);
  assert.equal(m.stage, stage0, '단서만 남고 진행 단계는 그대로');
  assert.equal(m.culpritId, culprit.id);
  assert.ok(!culprit.thoughts?.some((t) => t.kind === 'remorse'), '숨은 범인은 빚의 출처에서도 제외한다');
  G.mysteryEnd = 'told';
  culprit.tr.인정 = 100;
  culprit.tr.자기보호 = 0;
  const exposed = emitSlander(culprit, framed, '[test] public slander');
  const chronicleBefore = G.chronicle.length;
  traceRumorStep(exposed, culprit);
  assert.equal(G.chronicle.length, chronicleBefore, '출처 확인은 연대기 줄을 새로 만들지 않는다');
  assert.ok(culprit.thoughts?.some((t) => t.kind === 'remorse' && t.targetId === framed.id && t.causeId === exposed.chronicleId));
  traceRumorStep(exposed, culprit);
  assert.equal(culprit.thoughts?.filter((t) => t.kind === 'remorse' && t.targetId === framed.id).length, 1, '같은 소문으로 뉘우침을 다시 쌓지 않는다');
  assert.equal(rumorTruthOptions(culprit).length, 0, '찾은 뒤로는 더 묻지 않는다');

  // 출처가 없는 소문: 사람에게서 듣지 않았으면 거슬러 오를 수 없다
  const noFrom = emitWitnessedRumor({ x: 0, y: 0, topic: 'other', t: '시험: 크게 부푼 말.', seedIds: [x.id] });
  noFrom.distortion = 1;
  noFrom.actorId = framed.id;
  noFrom.playerHeard = { day: 0 };
  refuteRumor(noFrom, framed);
  assert.equal(noFrom.playerTrace?.deadEnd, true);

  // 어디서 들었는지 모르는 사람에게 닿으면 막힌다
  const lost = emitWitnessedRumor({ x: 0, y: 0, topic: 'other', t: '시험: 길을 잃은 말.', seedIds: [x.id] });
  lost.distortion = 1;
  lost.actorId = framed.id;
  lost.playerHeard = { day: 0, from: y.id };
  refuteRumor(lost, framed);
  traceRumorStep(lost, y);
  assert.equal(lost.playerTrace?.deadEnd, true);
  assert.equal(lost.playerTrace?.found, undefined);
}

// 이전 운영 지도에서 저장한 판: 초가의 옛 출구와 축소한 28×11밭의 작물을 복구한다.
{
  const key = 'midas-deungjan-v15';
  G.paused = false;
  saveGame();
  const current = localStorage.getItem(key)!;
  const old = JSON.parse(current);
  delete old.farmHutLayout;
  old.px = 42;
  old.py = 383;
  old.npcs[0].x = 42;
  old.npcs[0].y = 383;
  old.items.push({ kind: 'good', id: 'soap', qty: 1, x: 42, y: 383 });
  old.doorHp[I(182, 150)] = 3;
  const legacyCrops = [];
  for (let y = 155; y < 166; y++) for (let x = 171; x < 199; x++) {
    const i = I(x, y);
    legacyCrops.push(i);
    old.plantKind[i] = CROP_IDS.indexOf(WHEAT_ID) + 1;
    old.plantStage[i] = 123;
    old.plantDry[i] = 2;
    old.farmSoil[i] = WATERED;
  }
  old.clearedFields = [...new Set([...old.clearedFields, ...legacyCrops])];
  localStorage.setItem(key, JSON.stringify(old));
  loadGame();
  const home = houses[5], exit = home.warp!.exit;
  assert.deepEqual([P.x, P.y], exit, '옛 출구의 주인공은 새 방 출구로');
  assert.deepEqual([G.npcs[0].x, G.npcs[0].y], exit, '주민도 새 방 안으로');
  assert.ok(G.items.some(({ id, x, y }) => id === 'soap' && x === exit[0] && y === exit[1]), '옛 방에 떨어진 물건을 새 방으로');
  assert.equal(G.doorHp[I(...home.door)], 3);
  const verifyCropLocations = () => {
    const crops = Array.from(cropRules.plantStage.entries()).filter(([, stage]) => stage === 123).map(([i]) => i);
    assert.equal(crops.length, legacyCrops.length, '옛 밭을 가득 심었어도 포기 수 보존');
    for (const i of crops) {
      assert.equal(tile[i], HOME_FIELD, '옛 작물이 남은 모든 칸에서 밭일이 가능해야 함');
      assert.equal(cropRules.plantKind[i], CROP_IDS.indexOf(WHEAT_ID) + 1);
      assert.equal(cropRules.plantDry[i], 2);
      assert.equal(farmSoil[i], WATERED);
    }
    return crops;
  };
  assert.notEqual(tile[I(189, 156)], HOME_FIELD, '새 우물은 고랑으로 덮지 않음');
  const migratedCrops = verifyCropLocations();
  const savedPos = home.floors.find(([x, y]) => pass(x, y) && (x !== exit[0] || y !== exit[1]))!;
  [P.x, P.y] = savedPos;
  saveGame();
  loadGame();
  assert.deepEqual([P.x, P.y], savedPos, '새 좌표는 다시 옮기지 않음');
  assert.deepEqual(verifyCropLocations(), migratedCrops, '복구된 고랑은 다시 불러와도 유지');
  localStorage.setItem(key, current);
  loadGame();
  assert.equal(cropRules.plantStage.includes(123), false, '다른 저장을 불러오면 이전 저장의 작물이 남지 않음');
}

// 버려진 밭 잔해를 치우면 재료가 나온다: 돌 → 돌, 그루터기 → 나무, 잡초 → 풀 (하나씩). 맞지 않는 연장이면 아무것도 나오지 않고,
// 가방이 차면 치우지 않는다. 주인공 집 아래 나무·큰 바위·풀도 기존 채집 규칙(GATHER_INFO·G.depleted)으로 얻는다
{
  const saved = { inv: P.inv.map((st) => ({ ...st })), x: P.x, y: P.y, facing: P.facing, hand: P.hand, stamina: P.stamina, money: G.money };
  const tools = () => [{ id: 'hoe', n: 1 }, { id: 'wateringCan', n: 1 }, { id: 'sickle', n: 1 }, { id: 'seed', n: 4 }];
  /** 칸 cells 가운데 하나 곁 지나갈 수 있는 칸에 서서 그 칸을 바라본다. 선 자리가 없으면 false */
  const standBy = (cells: number[]) => {
    for (const c of cells) {
      const cx = c % W, cy = Math.floor(c / W);
      const nb = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(([dx, dy]) => pass(cx + dx, cy + dy));
      if (!nb) continue;
      P.x = cx + nb[0];
      P.y = cy + nb[1];
      P.facing = [-nb[0], -nb[1]];
      return true;
    }
    return false;
  };
  const debrisCases = [[FIELD_ROCK, 'hoe', 'sickle', 'stone'], [FIELD_STUMP, 'hoe', 'sickle', 'wood'], [FIELD_WEEDS, 'sickle', 'hoe', 'fiberGrass']] as const;
  for (const [kind, tool, wrong, item] of debrisCases) {
    const i = [...abandonedFields.keys()].find((c) => tile[c] === kind && standBy([c]));
    assert.ok(i !== undefined, `${item}이 나오는 밭 잔해가 있어야 함`);
    standBy([i!]);
    P.inv = tools();
    P.stamina = 100;
    P.hand = P.inv.findIndex((st) => st.id === wrong);
    assert.equal(applyFarm(P, i!, wrong).status, 'failed', '맞지 않는 연장으로는 잔해를 치울 수 없어야 함');
    assert.equal(countItem(P.inv, item), 0, '맞지 않는 연장으로는 재료가 나오지 않아야 함');
    assert.equal(tile[i!], kind);
    // 가방이 차면 치우지 않는다
    P.hand = P.inv.findIndex((st) => st.id === tool);
    for (const id of Object.keys(ITEM_NAMES).filter((id) => !['hoe', 'wateringCan', 'sickle', 'seed', item].includes(id)).slice(0, BAG_SLOTS + HOTBAR_SLOTS - 4)) addItem(P.inv, id, 1); // 가방 20칸 + 아이템 줄 빈 칸 4개까지 채운다
    const full = applyFarm(P, i!, tool);
    assert.ok(full.status === 'failed' && full.message === BAG_FULL_MSG, '가방이 차면 잔해를 치우지 않아야 함');
    assert.equal(tile[i!], kind, '가방이 차서 못 치우면 잔해가 그대로 남아야 함');
    P.inv = tools();
    const r = applyFarm(P, i!, tool);
    assert.equal(r.status, 'done', `${tool}로 잔해를 치울 수 있어야 함`);
    assert.equal(tile[i!], HOME_FIELD, '치운 잔해는 일굴 수 있는 밭이 되어야 함');
    const got = countItem(P.inv, item);
    assert.equal(got, 1, `잔해를 치우면 ${item}이 하나만 나와야 함`);
    assert.ok(r.status === 'done' && r.message.includes(`${ITEM_NAMES[item]} ${got}`) && r.message.includes('얻었다'), '얻은 재료를 기록창에 남겨야 함');
    tile[i!] = kind;
  }
  assert.ok(debrisCases.every(([, , , item]) => CARPENTER_BUYS[item] || TAILOR_BUYS[item]), '돌·나무는 목수가, 풀은 재봉사가 사 줘야 함');

  // 주인공 집 아래 채집거리
  const [hx, hy] = P.home.door;
  const homeTrees = LOGGING_TREES.filter((t) => t.kind === 'homeTree');
  assert.ok(homeTrees.length >= 2 && BOULDERS.length >= 2 && GRASS_NODES.length >= 5, '집 아래에 나무·큰 바위·풀이 있어야 함');
  for (const o of [...homeTrees, ...BOULDERS, ...GRASS_NODES]) assert.ok(Math.abs(o.x - hx) <= 25 && o.y >= hy - 2 && o.y - hy <= 20, '집 아래 채집거리는 주인공 집 남쪽 가까이 있어야 함');
  for (const b of BOULDERS) assert.ok(!pass(b.x, b.y) && !pass(b.x + 1, b.y), '큰 바위 두 칸은 지나갈 수 없어야 함');
  for (const g of GRASS_NODES) assert.ok(pass(g.x, g.y), '풀 칸은 지나갈 수 있어야 함');
  // 큰 바위: 곡괭이 없이는 못 깬다
  const boulder = BOULDERS.find((b) => standBy([I(b.x, b.y), I(b.x + 1, b.y)]))!;
  const bKey = I(boulder.x, boulder.y);
  standBy([bKey, I(boulder.x + 1, boulder.y)]);
  P.inv = tools();
  P.hand = 0;
  P.stamina = 100;
  const bCell = I(P.x + P.facing[0], P.y + P.facing[1]);
  const bare = applyGather(P, bCell);
  assert.ok(bare.status === 'failed' && bare.message.includes('곡괭이가 필요하다'), '곡괭이 없이는 큰 바위를 칠 수 없어야 함');
  assert.equal(isDepleted(bKey), false);
  assert.equal(countItem(P.inv, 'stone'), 0);
  addItem(P.inv, 'pickaxe', 1);
  holdTool('pickaxe');
  let broke = false;
  for (let k = 0; k < GATHER_INFO.boulder.hits; k++) {
    const r = applyGather(P, bCell);
    assert.equal(r.status, 'done', `큰 바위 곡괭이질 ${k + 1}번째가 되어야 함`);
    if (r.status === 'done') broke = r.finished;
  }
  assert.ok(broke, '정해진 횟수를 치면 큰 바위가 깨져야 함');
  const stones = countItem(P.inv, 'stone');
  assert.ok(stones >= 4 && stones <= 6 && stones === gatherCount('boulder', bKey), '큰 바위에서 돌이 4~6개 나와야 함');
  assert.equal(countItem(P.inv, 'oreCoal'), boulderCoal(bKey) ? 1 : 0, '석탄은 정해진 바위에서만 덤으로 나와야 함');
  assert.equal(isDepleted(bKey), true);
  assert.equal(GATHER_INFO.boulder.regrow, 60, '깬 큰 바위는 두 계절 뒤에 다시 생겨야 함');
  // 풀: 맨손으로 뜯는다 (겨울에도)
  const grass = GRASS_NODES.find((g) => standBy([I(g.x, g.y)]))!;
  standBy([I(grass.x, grass.y)]);
  const gKey = I(grass.x, grass.y);
  const pulled = applyGather(P, gKey);
  assert.equal(pulled.status, 'done', '풀은 맨손으로 뜯을 수 있어야 함');
  assert.equal(countItem(P.inv, 'fiberGrass'), gatherCount('grass', gKey));
  // 집 아래 나무: 도끼로 베면 잡목 '나무' 2~3개
  const tree = homeTrees.find((t) => standBy([I(t.x, t.y)]))!;
  standBy([I(tree.x, tree.y)]);
  const tKey = I(tree.x, tree.y);
  addItem(P.inv, 'axe', 1);
  holdTool('axe');
  for (let k = 0; k < GATHER_INFO.homeTree.hits; k++) applyGather(P, tKey);
  const wood = countItem(P.inv, 'wood');
  assert.ok(wood >= 2 && wood <= 3 && wood === gatherCount('homeTree', tKey), '집 아래 나무를 베면 나무 2~3개가 나와야 함');
  // 저장하고 불러와도 새 재료와 깬 상태가 남는다
  saveGame();
  loadGame();
  assert.equal(countItem(P.inv, 'stone'), stones, '돌은 저장·불러오기 뒤에도 남아야 함');
  assert.equal(countItem(P.inv, 'wood'), wood);
  assert.equal(isDepleted(bKey) && isDepleted(gKey) && isDepleted(tKey), true, '깬 바위·뜯은 풀·벤 나무는 불러온 뒤에도 그대로여야 함');
  delete G.depleted[bKey];
  delete G.depleted[gKey];
  delete G.depleted[tKey];
  P.inv = saved.inv;
  [P.x, P.y, P.facing, P.hand, P.stamina, G.money] = [saved.x, saved.y, saved.facing, saved.hand, saved.stamina, saved.money];
}

// 큰 바위 덤 석탄: 가방에 석탄 칸이 없으면 챙기지 못하고, 기록도 "나왔다"가 아니라 "챙기지 못했다"고 남긴다
{
  const saved = { inv: P.inv.map((st) => ({ ...st })), x: P.x, y: P.y, facing: P.facing, hand: P.hand, stamina: P.stamina, mins: G.mins };
  const b = BOULDERS.find((o) => [[0, 1], [0, -1], [-1, 0]].some(([dx, dy]) => pass(o.x + dx, o.y + dy)))!;
  const [dx, dy] = [[0, 1], [0, -1], [-1, 0]].find(([ddx, ddy]) => pass(b.x + ddx, b.y + ddy))!;
  const key = I(b.x, b.y);
  let day = dayOf();
  while (!boulderCoal(key, day)) day++;
  G.mins = day * 1440 + 10 * 60;
  delete G.depleted[key];
  [P.x, P.y, P.facing] = [b.x + dx, b.y + dy, [-dx, -dy]];
  P.inv = padHotbar([{ id: 'hoe', n: 1 }, { id: 'wateringCan', n: 1 }, { id: 'sickle', n: 1 }, { id: 'seed', n: 4 }, { id: 'pickaxe', n: 1 }, { id: 'stone', n: 1 }]);
  // 가방 20칸과 아이템 줄 빈 칸까지 모두 채운다
  for (const id of Object.keys(ITEM_NAMES).filter((id) => !['hoe', 'wateringCan', 'sickle', 'seed', 'pickaxe', 'stone', 'oreCoal'].includes(id))) if (hasRoom(P.inv, id)) addItem(P.inv, id, 1);
  P.hand = 4; // 곡괭이 칸
  P.stamina = 100;
  let last = applyGather(P, key);
  for (let k = 1; k < GATHER_INFO.boulder.hits; k++) last = applyGather(P, key);
  assert.ok(last.status === 'done' && last.finished, '가방이 차도 이미 가진 돌 칸이 있으면 큰 바위는 깨져야 함');
  assert.equal(countItem(P.inv, 'oreCoal'), 0, '석탄 칸이 없으면 석탄은 들어오지 않아야 함');
  assert.ok(last.status === 'done' && last.message.includes('챙기지 못했다') && !last.message.includes('석탄 한 덩이도 나왔다'), '못 챙긴 석탄을 나왔다고 쓰지 않아야 함');
  delete G.depleted[key];
  P.inv = saved.inv;
  [P.x, P.y, P.facing, P.hand, P.stamina, G.mins] = [saved.x, saved.y, saved.facing, saved.hand, saved.stamina, saved.mins];
}

// 소지품 칸: 핫바 4칸 + 가방 20칸. 가방이 차면 새 종류는 들어가지 않고, 돈을 치르는 사기는 돈을 쓰기 전에 막는다.
/** 시험용: 그 물건을 아이템 줄로 옮겨 손에 쥔다 (채집·밭일은 아이템 줄에서 고른 칸의 도구로만 한다) */
function holdTool(id: string) {
  padHotbar(P.inv);
  let k = P.inv.findIndex((s, i) => i < HOTBAR_SLOTS && s.id === id);
  if (k < 0) {
    const from = P.inv.findIndex((s) => s.id === id);
    assert.ok(from >= 0, `${id}를 가지고 있어야 함`);
    k = P.inv.findIndex((s, i) => i < HOTBAR_SLOTS && slotEmpty(s));
    if (k < 0) k = HOTBAR_SLOTS - 1;
    assert.equal(moveSlot(P.inv, from, k), true, `${id}를 아이템 줄로 옮길 수 있어야 함`);
  }
  P.hand = k;
}

// 아이템 줄: 어느 칸에든 물건이나 유물을 놓고, 가방과 자유롭게 오간다 (player/inventory.ts)
{
  const saved = { inv: P.inv.map((s) => ({ ...s })), hand: P.hand, dew: G.pdew, soap: P.soap };
  P.inv = padHotbar([{ id: 'hoe', n: 1 }, { id: 'wateringCan', n: 1 }, { id: 'sickle', n: 1 }, { id: 'seed', n: 4 }]);
  assert.equal(P.inv.length, HOTBAR_SLOTS, '처음 소지품은 아이템 줄 칸 수만큼이어야 함');
  assert.equal(addItem(P.inv, 'bread', 2), true);
  assert.equal(P.inv.findIndex((s) => s.id === 'bread'), BAG_FIRST, '새 물건은 가방 첫 칸에 들어가야 함');
  // 가방 물건을 5~8번 칸 어디로든 옮긴다
  assert.equal(moveSlot(P.inv, BAG_FIRST, 7), true, '가방 물건을 8번 칸으로 옮길 수 있어야 함');
  assert.equal(P.inv[7].id, 'bread');
  assert.equal(bagUsed(P.inv), 0);
  // 도구도 5~8번 칸으로 옮기고 다시 가방으로 뺀다
  assert.equal(moveSlot(P.inv, 0, 5), true, '괭이를 6번 칸으로 옮길 수 있어야 함');
  assert.equal(P.inv[5].id, 'hoe');
  assert.equal(slotEmpty(P.inv[0]), true);
  assert.equal(moveSlot(P.inv, 5, BAG_FIRST), true, '아이템 줄 물건을 가방으로 뺄 수 있어야 함');
  assert.equal(P.inv[BAG_FIRST].id, 'hoe');
  assert.equal(slotEmpty(P.inv[5]), true);
  // 유물: 끼우면 아이템 줄 빈 칸에 들어가고, 1번 칸에도 끼울 수 있다
  G.pdew = 2;
  P.soap = 1;
  assert.equal(putRelicInSlot(P.inv, 'dew', 0), true, '사흘 이슬을 1번 칸에 끼울 수 있어야 함');
  assert.equal(relicOfSlot(P.inv[0]), 'dew');
  assert.equal(equipped('dew'), true);
  P.hand = 0;
  assert.equal(heldRelic(), 'dew', '유물 칸을 고르면 그 유물을 든 것이어야 함');
  assert.equal(countItem(P.inv, 'dew'), 0, '유물 표시는 물건으로 세지 않아야 함');
  // 끼운 유물을 다른 칸으로 옮기면 자리를 바꾼다
  assert.equal(moveSlot(P.inv, 0, 7), true);
  assert.equal(relicOfSlot(P.inv[7]), 'dew', '유물을 8번 칸으로 옮길 수 있어야 함');
  assert.equal(P.inv[0].id, 'bread', '8번 칸에 있던 빵은 1번 칸으로 와야 함');
  // 유물을 가방 쪽으로 끌면 풀린다 (가방에는 들지 않는다)
  assert.equal(moveSlot(P.inv, 7, BAG_FIRST + 5), true);
  assert.equal(equipped('dew'), false, '유물을 가방 쪽으로 끌면 풀려야 함');
  assert.ok(!P.inv.slice(BAG_FIRST).some((s) => relicOfSlot(s)), '가방에는 유물 표시가 들지 않아야 함');
  // 가방 물건을 유물 칸에 놓으면 유물이 풀리고 물건이 그 칸에 든다
  assert.equal(placeRelicQuietly('soap'), 4, '비누는 아이템 줄의 첫 빈 칸(5번)에 끼워져야 함');
  assert.equal(moveSlot(P.inv, BAG_FIRST, 4), true);
  assert.equal(P.inv[4].id, 'hoe', '가방 괭이가 유물 칸으로 와야 함');
  assert.equal(equipped('soap'), false, '물건이 들어온 유물 칸의 유물은 풀려야 함');
  // 물건이 든 칸에 유물을 끼우면 그 물건은 가방으로 간다
  assert.equal(putRelicInSlot(P.inv, 'soap', 4), true);
  assert.equal(relicOfSlot(P.inv[4]), 'soap');
  assert.equal(countItem(P.inv, 'hoe'), 1, '밀려난 괭이는 가방에 남아야 함');
  assert.ok(P.inv.findIndex((s) => s.id === 'hoe') >= BAG_FIRST);
  P.inv = saved.inv;
  P.hand = saved.hand;
  G.pdew = saved.dew;
  P.soap = saved.soap;
}

// 옛 저장(도구 4칸 + 따로 둔 유물 칸 P.bar 4칸)을 불러오면 가방 앞에 빈 칸 6개를 넣고 유물을 5~8번 칸에 그대로 놓는다
{
  const saved = { inv: P.inv.map((s) => ({ ...s })), hand: P.hand, dew: G.pdew };
  G.pdew = 1;
  saveGame();
  const raw = JSON.parse(storage.get('midas-deungjan-v15')!);
  raw.P.inv = [{ id: 'hoe', n: 1 }, { id: '', n: 0 }, { id: 'sickle', n: 1 }, { id: 'seed', n: 4 }, { id: 'bread', n: 3 }, { id: 'axe', n: 1 }];
  raw.P.bar = [null, 'dew', null, null];
  raw.P.hand = 5;
  delete raw.P.invLayout;
  storage.set('midas-deungjan-v15', JSON.stringify(raw));
  loadGame();
  assert.deepEqual(P.inv.slice(0, 4).map((s) => s.id), ['hoe', '', 'sickle', 'seed'], '옛 도구 칸 1~4는 그대로여야 함');
  assert.deepEqual(P.inv.slice(4, BAG_FIRST).map((s) => relicOfSlot(s) ?? s.id), ['', 'dew', '', '', '', ''], '옛 유물 칸이 아이템 줄 5~8번에 그대로 와야 함');
  assert.deepEqual(P.inv.slice(BAG_FIRST).map((s) => s.id), ['bread', 'axe'], '옛 가방 물건은 가방에 그대로 있어야 함');
  assert.equal(P.hand, 5, '들고 있던 칸 번호가 그대로 맞아야 함');
  assert.equal(heldRelic(), 'dew');
  assert.equal(P.bar, undefined, '옛 유물 칸 필드는 지워져야 함');
  // 한 번 옮긴 판은 다시 저장·불러와도 또 옮기지 않는다
  saveGame();
  loadGame();
  assert.deepEqual(P.inv.slice(BAG_FIRST).map((s) => s.id), ['bread', 'axe'], '다시 불러와도 칸이 밀리지 않아야 함');
  P.inv = saved.inv;
  P.hand = saved.hand;
  G.pdew = saved.dew;
  saveGame();
}

// 소지품 창에서 칸을 끌어 놓으면 옮기거나 자리를 바꾼다 (player/inventory.ts moveSlot)
{
  const savedInv = P.inv.map((s) => ({ ...s }));
  const savedMoney = G.money;
  P.inv = [{ id: 'hoe', n: 1 }, { id: 'wateringCan', n: 1 }, { id: 'sickle', n: 1 }, { id: 'seed', n: 4 }];
  const fillers = Object.keys(ITEM_NAMES).filter((id) => !['hoe', 'wateringCan', 'sickle', 'seed', 'torch', 'bread'].includes(id)).slice(0, BAG_SLOTS + HOTBAR_SLOTS - 4); // 가방 20칸 + 아이템 줄 빈 칸 4개
  for (const id of fillers) assert.equal(addItem(P.inv, id, 2), true, '가방 20칸까지는 새 종류가 들어가야 함');
  assert.equal(bagUsed(P.inv), BAG_SLOTS);
  assert.equal(hasRoom(P.inv, 'bread'), false, '가방 20칸이 차면 새 종류 자리가 없어야 함');
  assert.equal(addItem(P.inv, 'bread', 1), false, '가방이 차면 새 종류는 들어가지 않아야 함');
  assert.equal(countItem(P.inv, 'bread'), 0);
  assert.equal(addItem(P.inv, fillers[0], 3), true, '가방이 차도 이미 가진 종류는 더 쌓여야 함');
  assert.equal(countItem(P.inv, fillers[0]), 5);
  G.money = 999;
  const full = buySupply(P, STORE_SUPPLIES[0], 1);
  assert.equal(full.ok, false, '가방이 차면 잡화점에서 새 종류를 살 수 없어야 함');
  assert.equal(!full.ok && full.reason, BAG_FULL_MSG);
  assert.equal(G.money, 999, '가방이 차서 못 사면 돈이 나가지 않아야 함');

  // 끌어 놓기: 가방 → 핫바 자리 바꾸기
  const first = P.inv[BAG_FIRST].id;
  assert.equal(moveSlot(P.inv, BAG_FIRST, 0), true);
  assert.equal(P.inv[0].id, first, '가방 칸을 핫바 칸에 놓으면 핫바로 가야 함');
  assert.equal(P.inv[BAG_FIRST].id, 'hoe', '핫바에 있던 것은 가방의 그 자리로 와야 함');
  // 가방 칸끼리 자리 바꾸기
  const [a5, a6] = [P.inv[BAG_FIRST + 1].id, P.inv[BAG_FIRST + 2].id];
  assert.equal(moveSlot(P.inv, BAG_FIRST + 1, BAG_FIRST + 2), true);
  assert.deepEqual([P.inv[BAG_FIRST + 1].id, P.inv[BAG_FIRST + 2].id], [a6, a5], '가방 칸끼리는 자리를 바꿔야 함');
  // 가방이 찼으면 핫바 칸을 빈 가방 칸으로 옮길 수 없다 (빈 가방 칸이 없다)
  assert.equal(moveSlot(P.inv, 1, BAG_FIRST + BAG_SLOTS), false, '가방이 차면 핫바 물건을 가방으로 뺄 수 없어야 함');
  // 가방을 하나 비우고 핫바 물뿌리개를 빈 가방 칸으로 옮기면 핫바 칸이 빈다
  removeItem(P.inv, P.inv[P.inv.length - 1].id, P.inv[P.inv.length - 1].n);
  assert.equal(bagUsed(P.inv), BAG_SLOTS - 1);
  assert.equal(moveSlot(P.inv, 1, BAG_FIRST + BAG_SLOTS - 1), true);
  assert.equal(slotEmpty(P.inv[1]), true, '핫바 물건을 빈 가방 칸에 놓으면 핫바 칸이 비어야 함');
  assert.equal(P.inv[P.inv.length - 1].id, 'wateringCan', '빈 가방 칸에 놓은 물건은 가방 맨 뒤로 가야 함');
  // 가방이 다시 찼을 때 새 물건은 빈 핫바 칸에 들어간다
  assert.equal(addItem(P.inv, 'bread', 1), true, '가방이 차도 빈 핫바 칸이 있으면 들어가야 함');
  assert.equal(P.inv[1].id, 'bread');
  // 핫바에 든 빵을 다 먹으면 칸이 빈다 (기본 연장은 0개가 되어도 자리를 지킨다)
  removeItem(P.inv, 'bread', 1);
  assert.equal(slotEmpty(P.inv[1]), true, '핫바의 빵을 다 쓰면 칸이 비어야 함');
  // 빈 칸은 끌어 옮기지 못한다
  assert.equal(moveSlot(P.inv, 1, 2), false, '빈 칸은 끌어 옮길 수 없어야 함');
  P.inv = savedInv;
  G.money = savedMoney;
}

// 제작법: 목수에게 돈을 내고 나무 상자 만드는 법을 배우고, 나무 10개로 상자를 만든다 (rules/recipes.ts).
// 만든 상자는 집 안이나 집 둘레에 놓고(칸을 막는다), 넣은 것은 저장·불러오기 뒤에도 남는다 (player/placeables.ts)
{
  const saved = { inv: P.inv.map((s) => ({ ...s })), known: [...(P.knownRecipes ?? [])], x: P.x, y: P.y, facing: P.facing, hand: P.hand, money: G.money, chests: G.placedChests };
  const carp = G.npcs.find((n) => n.job === '목수 겸 수레공')!;
  const smith = G.npcs.find((n) => n.job === '대장장이');
  P.knownRecipes = [];
  G.placedChests = [];
  P.inv = [{ id: 'hoe', n: 1 }, { id: 'wateringCan', n: 1 }, { id: 'sickle', n: 1 }, { id: 'seed', n: 4 }];
  addItem(P.inv, 'wood', 10);

  // 배우기 전에는 만들 수 없다. 재료는 그대로
  const before = craft(P, 'chest');
  assert.ok(!before.ok && before.msg.includes('모른다'), '배우기 전에는 나무 상자를 만들 수 없어야 함');
  assert.equal(countItem(P.inv, 'wood'), 10);

  // 가르치는 사람: 목수는 상자·작업대를, 대장장이는 용광로를 가르친다 (용광로가 생겨 대장장이도 가르칠 것이 생겼다)
  assert.deepEqual(learnableFrom(carp.job, P).map((r) => r.id), ['chest', 'workbench'], '목수는 나무 상자·작업대 만드는 법을 가르쳐야 함');
  if (smith) assert.deepEqual(recipesTaughtBy(smith.job).map((r) => r.id), ['furnace'], '대장장이는 용광로 만드는 법만 가르쳐야 함');
  // 돈이 모자라면 이유를 말하고 배우지 못한다
  G.money = RECIPES.chest.learnCost - 1;
  const poor = learnRecipe(P, carp, 'chest');
  assert.ok(!poor.ok && poor.msg.includes('돈이 모자란다'), '돈이 모자라면 배우지 못하고 이유를 말해야 함');
  assert.equal((P.knownRecipes ?? []).length, 0);
  // requires(먼저 배울 제작법·인연·날짜)를 읽는다
  RECIPES.testBox = { id: 'testBox', name: '시험 상자', teacher: '목수', learnCost: 0, requires: { recipes: ['chest'] }, ingredients: { wood: 1 }, result: { item: 'chest', n: 1 } };
  assert.ok(!canLearn(P, 'testBox', carp).ok && canLearn(P, 'testBox', carp).msg.includes('나무 상자'), '먼저 배울 제작법이 없으면 배우지 못해야 함');
  RECIPES.testBox.requires = { bond: (carp.bond ?? 0) + 1 };
  assert.equal(canLearn(P, 'testBox', carp).ok, false, '인연이 모자라면 배우지 못해야 함');
  RECIPES.testBox.requires = { day: dayOf() + 1 };
  assert.equal(canLearn(P, 'testBox', carp).ok, false, '정한 날 전에는 배우지 못해야 함');
  delete RECIPES.testBox;
  // 돈이 있으면 배운다: 목록에 들어가고 돈은 목수 집으로
  G.money = 100;
  const carpMoney = carp.home.money;
  const learned = learnRecipe(P, carp, 'chest');
  assert.equal(learned.ok, true, '돈이 있으면 목수에게서 나무 상자 만드는 법을 배워야 함');
  assert.deepEqual(P.knownRecipes, ['chest']);
  assert.equal(G.money, 100 - RECIPES.chest.learnCost);
  assert.equal(carp.home.money, carpMoney + RECIPES.chest.learnCost, '배운 값은 목수 집에 들어가야 함');
  assert.deepEqual(learnableFrom(carp.job, P).map((r) => r.id), ['workbench'], '배운 상자는 목록에서 빠져야 함');
  assert.equal(learnRecipe(P, carp, 'chest').ok, false, '같은 제작법을 두 번 배우지 않아야 함');

  // 재료가 모자라면 실패하고 아무것도 쓰지 않는다
  removeItem(P.inv, 'wood', 1);
  const short = craft(P, 'chest');
  assert.ok(!short.ok && short.msg.includes('나무 1개 더'), '나무가 모자라면 만들지 못하고 모자란 수를 말해야 함');
  assert.equal(countItem(P.inv, 'wood'), 9, '실패하면 재료가 줄지 않아야 함');
  addItem(P.inv, 'wood', 1);
  // 가방이 차고 재료를 써도 칸이 비지 않으면(나무가 남으면) 만들지 않는다 (재료도 그대로)
  const fillers = Object.keys(ITEM_NAMES).filter((id) => !['hoe', 'wateringCan', 'sickle', 'seed', 'wood', 'chest'].includes(id)).slice(0, BAG_SLOTS - 1 + HOTBAR_SLOTS - 4); // 가방 19칸 + 아이템 줄 빈 칸 4개
  for (const id of fillers) addItem(P.inv, id, 1);
  addItem(P.inv, 'wood', 1);
  const full = craft(P, 'chest');
  assert.ok(!full.ok && full.msg === BAG_FULL_MSG, '가방이 차고 재료 칸도 남으면 만들지 않아야 함');
  assert.equal(countItem(P.inv, 'wood'), 11);
  // 재료를 다 써서 칸이 비면, 가방이 차 있어도 그 칸에 만든다
  removeItem(P.inv, 'wood', 1);
  const freed = craft(P, 'chest');
  assert.equal(freed.ok, true, '나무 10개를 다 쓰면 빈 칸에 상자가 들어가야 함');
  assert.equal(countItem(P.inv, 'chest'), 1);
  assert.equal(bagUsed(P.inv), BAG_SLOTS);
  removeItem(P.inv, 'chest', 1);
  addItem(P.inv, 'wood', 10);
  for (const id of fillers) removeItem(P.inv, id, 1);
  // 재료가 넉넉하면 쓰고 상자를 얻는다
  const made = craft(P, 'chest');
  assert.equal(made.ok, true, '나무 10개로 나무 상자를 만들어야 함');
  assert.equal(countItem(P.inv, 'wood'), 0, '만들면 나무 10개를 써야 함');
  assert.equal(countItem(P.inv, 'chest'), 1);

  // 놓기: 집에서 먼 곳에는 못 놓고, 집 둘레 빈 땅에는 놓는다
  const [dx0, dy0] = P.home.door;
  const far = I(dx0 + HOME_REACH + 5, dy0 + 2);
  assert.ok(placeBlockReason(P, far)?.includes('집'), '집에서 먼 곳에는 상자를 놓을 수 없어야 함');
  let spot = -1;
  let stand: [number, number] = [0, 0];
  outer: for (let yy = dy0 - HOME_REACH; yy <= dy0 + HOME_REACH; yy++) for (let xx = dx0 - HOME_REACH; xx <= dx0 + HOME_REACH; xx++) {
    const i = I(xx, yy);
    if (placeBlockReason(P, i) !== null || !pass(xx, yy + 1) || bidA[I(xx, yy + 1)] >= 0) continue;
    spot = i;
    stand = [xx, yy + 1];
    break outer;
  }
  assert.ok(spot >= 0, '집 둘레에 상자를 놓을 빈 땅이 있어야 함');
  [P.x, P.y] = stand;
  P.facing = [0, -1];
  P.hand = P.inv.findIndex((s) => s.id === 'chest');
  assert.equal(heldPlaceable(P), null, '가방 칸에 든 상자는 손에 든 것이 아니어야 함');
  assert.equal(moveSlot(P.inv, P.hand, 3), true, '상자를 핫바로 옮길 수 있어야 함');
  P.hand = 3;
  assert.equal(heldPlaceable(P), 'chest', '핫바에서 고른 상자는 손에 든 것이어야 함');
  assert.equal(tryPlaceableAction(P, spot), true, '상자를 들고 [E]를 누르면 놓여야 함');
  const pc = placedChestAt(spot)!;
  assert.ok(pc, '놓은 상자가 그 칸에 있어야 함');
  assert.equal(countItem(P.inv, 'chest'), 0);
  assert.equal(pass(spot % W, Math.floor(spot / W)), false, '놓은 상자는 지나갈 수 없어야 함');
  // 넣고(돈·물건) 저장·불러오기
  pc.money = 7;
  pc.items.wood = 3;
  assert.equal(pickUpChest(P, pc).ok, false, '안에 든 것이 있으면 상자를 들 수 없어야 함');
  saveGame();
  loadGame();
  const back = placedChestAt(spot);
  assert.ok(back && back.money === 7 && back.items.wood === 3, '놓은 상자와 안에 든 것은 저장·불러오기 뒤에도 남아야 함');
  assert.deepEqual(P.knownRecipes, ['chest'], '배운 제작법은 저장·불러오기 뒤에도 남아야 함');
  assert.equal(pass(spot % W, Math.floor(spot / W)), false, '불러온 뒤에도 상자 칸은 막혀야 함');
  // 비우면 다시 든다
  back!.money = 0;
  back!.items.wood = 0;
  assert.equal(pickUpChest(P, back!).ok, true, '빈 상자는 다시 들 수 있어야 함');
  assert.equal(countItem(P.inv, 'chest'), 1);
  assert.equal(placedChestAt(spot), undefined);
  assert.equal(pass(spot % W, Math.floor(spot / W)), true, '상자를 들면 그 칸이 다시 열려야 함');
  // 옛 저장(제작법·놓은 상자가 없던 때)은 빈 목록으로 불러온다
  G.placedChests = [{ i: spot, money: 1, items: {} }];
  saveGame();
  const raw = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  delete raw.P.knownRecipes;
  delete raw.placedChests;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(raw));
  loadGame();
  assert.deepEqual(P.knownRecipes, [], '옛 저장은 배운 제작법이 없는 것으로 불러와야 함');
  assert.deepEqual(G.placedChests, [], '옛 저장은 놓은 상자가 없는 것으로 불러와야 함');

  P.inv = saved.inv;
  P.knownRecipes = saved.known;
  G.placedChests = saved.chests;
  [P.x, P.y, P.facing, P.hand, G.money] = [saved.x, saved.y, saved.facing, saved.hand, saved.money];
}

// 작업대·용광로·주괴: 목수에게 작업대를, 대장장이에게 용광로를 배워 만들고, 집 둘레에 놓아 광석을 녹인다.
// 용광로는 놓인 작업대 곁에서만 만들고, 집 안에는 못 놓는다. 다 녹았는지는 G.mins와 readyAt만 비교한다
// (rules/recipes.ts, rules/smelting.ts, player/placeables.ts)
{
  const saved = { inv: P.inv.map((s) => ({ ...s })), known: [...(P.knownRecipes ?? [])], x: P.x, y: P.y, facing: P.facing, hand: P.hand, money: G.money, machines: G.placedMachines, mins: G.mins };
  const carp = G.npcs.find((n) => n.job === '목수 겸 수레공')!;
  const smith = G.npcs.find((n) => n.job === '대장장이')!;
  assert.ok(smith, '대장장이가 있어야 함');
  P.knownRecipes = [];
  G.placedMachines = [];
  P.inv = [{ id: 'hoe', n: 1 }, { id: 'wateringCan', n: 1 }, { id: 'sickle', n: 1 }, { id: 'seed', n: 4 }];
  G.money = 1000;

  // 배우기: 용광로는 작업대를 먼저 배워야 하고, 낸 돈은 가르친 집으로 간다
  const noBench = canLearn(P, 'furnace', smith);
  assert.ok(!noBench.ok && noBench.msg.includes('작업대'), '작업대를 모르면 용광로를 배우지 못해야 함');
  const carpMoney = carp.home.money;
  assert.equal(learnRecipe(P, carp, 'workbench').ok, true, '목수에게 작업대를 배워야 함');
  assert.equal(carp.home.money, carpMoney + 40, '작업대 값 40닢은 목수 집으로 가야 함');
  const smithMoney = smith.home.money;
  assert.equal(learnRecipe(P, smith, 'furnace').ok, true, '작업대를 배운 뒤에는 대장장이에게 용광로를 배워야 함');
  assert.equal(smith.home.money, smithMoney + 120, '용광로 값 120닢은 대장장이 집으로 가야 함');
  assert.equal(G.money, 1000 - 160);

  // 작업대 만들기: 나무 20 + 돌 5
  addItem(P.inv, 'wood', 20);
  addItem(P.inv, 'stone', 5);
  assert.equal(craft(P, 'workbench').ok, true, '나무 20·돌 5로 작업대를 만들어야 함');
  assert.equal(countItem(P.inv, 'workbench'), 1);
  assert.equal(countItem(P.inv, 'wood') + countItem(P.inv, 'stone'), 0);
  // 용광로: 놓인 작업대 곁이 아니면 못 만들고 재료도 그대로
  addItem(P.inv, 'stone', 25);
  addItem(P.inv, 'oreCoal', 5);
  const noStation = craft(P, 'furnace');
  assert.ok(!noStation.ok && noStation.msg.includes('작업대 곁'), '작업대 곁이 아니면 용광로를 만들지 못해야 함');
  assert.equal(countItem(P.inv, 'stone'), 25, '실패하면 재료가 줄지 않아야 함');

  // 작업대 놓기: 집 안 바닥에 놓으면 가로 세 칸을 막는다
  let benchSpot = -1;
  for (let i = 0; i < tile.length && benchSpot < 0; i++) if (bidA[i] === P.home.id && placeBlockReason(P, i, 'workbench') === null) benchSpot = i;
  assert.ok(benchSpot >= 0, '집 안에 작업대를 놓을 자리가 있어야 함');
  const bx = benchSpot % W;
  const by = Math.floor(benchSpot / W);
  [P.x, P.y] = [bx, by + 1];
  P.facing = [0, -1];
  assert.equal(moveSlot(P.inv, P.inv.findIndex((s) => s.id === 'workbench'), 3), true);
  P.hand = 3;
  assert.equal(heldPlaceable(P), 'workbench', '핫바에서 고른 작업대는 손에 든 것이어야 함');
  assert.equal(tryPlaceableAction(P, benchSpot), true, '작업대를 들고 [E]를 누르면 놓여야 함');
  const bench = placedMachineAt(benchSpot)!;
  assert.ok(bench && bench.kind === 'workbench', '놓은 작업대가 그 칸에 있어야 함');
  for (const d of [-1, 0, 1]) {
    assert.equal(placedMachineAt(benchSpot + d), bench, '작업대는 가로 세 칸을 차지해야 함');
    assert.equal(pass(bx + d, by), false, '작업대가 놓인 세 칸은 지나갈 수 없어야 함');
  }
  // 옆을 보고 놓으면 내 칸을 비우도록 가운데가 한 칸 더 멀리 간다
  assert.equal(placeAnchor({ ...P, x: 10, y: 20 } as typeof P, I(11, 20), 'furnace'), I(12, 20));
  assert.equal(placeAnchor({ ...P, x: 10, y: 20 } as typeof P, I(11, 20), 'chest'), I(11, 20));

  // 작업대 곁(2칸 안)에서는 만들고, 3칸 밖에서는 못 만든다
  assert.equal(nearStation({ x: bx + STATION_REACH, y: by }, 'workbench'), true);
  assert.equal(nearStation({ x: bx + STATION_REACH + 1, y: by }, 'workbench'), false);
  assert.equal(craft(P, 'furnace').ok, true, '작업대 곁에서는 용광로를 만들어야 함');
  assert.equal(countItem(P.inv, 'furnace'), 1);
  assert.equal(countItem(P.inv, 'oreCoal') + countItem(P.inv, 'stone'), 0, '용광로를 만들면 돌 25·석탄 5를 써야 함');

  // 용광로는 집 안에 못 놓는다
  let indoor = -1;
  for (let i = 0; i < tile.length && indoor < 0; i++) if (bidA[i] === P.home.id && placeBlockReason(P, i, 'workbench') === null) indoor = i;
  assert.equal(placeBlockReason(P, indoor, 'furnace'), '불을 집 안에 들일 수는 없다.', '용광로는 집 안에 놓지 못해야 함');
  // 집 둘레 바깥 빈 땅에 놓는다
  const [dx0, dy0] = P.home.door;
  let spot = -1;
  outer: for (let yy = dy0 - HOME_REACH; yy <= dy0 + HOME_REACH; yy++) for (let xx = dx0 - HOME_REACH; xx <= dx0 + HOME_REACH; xx++) {
    const i = I(xx, yy);
    if (placeBlockReason(P, i, 'furnace') !== null || !pass(xx, yy + 1) || bidA[I(xx, yy + 1)] >= 0) continue;
    spot = i;
    break outer;
  }
  assert.ok(spot >= 0, '집 둘레에 용광로를 놓을 빈 땅이 있어야 함');
  [P.x, P.y] = [spot % W, Math.floor(spot / W) + 1];
  assert.equal(moveSlot(P.inv, P.inv.findIndex((s) => s.id === 'furnace'), 2), true);
  P.hand = 2;
  assert.equal(tryPlaceableAction(P, spot), true, '용광로를 들고 [E]를 누르면 놓여야 함');
  const fm = placedMachineAt(spot)!;
  assert.ok(fm && fm.kind === 'furnace' && !fm.job, '놓은 용광로는 비어 있어야 함');
  assert.equal(countItem(P.inv, 'furnace'), 0);

  // 재료가 모자라면 무엇이 모자란지 말하고 넣지 않는다
  assert.ok(smeltBlockReason(P, fm, 'ingotCopper')?.includes('구리 광석 5개'), '구리 광석이 모자란 것을 말해야 함');
  assert.equal(startSmelt(P, fm, 'ingotCopper').ok, false);
  // 넣고 불을 지핀다: 재료가 빠지고 두 시간 뒤가 readyAt
  addItem(P.inv, 'oreCopper', 5);
  addItem(P.inv, 'oreCoal', 1);
  const t0 = 2000 * 1440 + 8 * 60;
  G.mins = t0;
  const lit = startSmelt(P, fm, 'ingotCopper');
  assert.equal(lit.msg, '구리 광석을 넣고 불을 지폈다. 두 시간쯤 걸린다.');
  assert.equal(countItem(P.inv, 'oreCopper') + countItem(P.inv, 'oreCoal'), 0, '넣은 재료는 가방에서 빠져야 함');
  assert.deepEqual(fm.job, { out: 'ingotCopper', readyAt: t0 + SMELT.ingotCopper.mins });
  assert.ok(smeltBlockReason(P, fm, 'ingotIron')?.includes('이미'), '녹이는 중에는 다른 것을 넣지 못해야 함');
  // 녹는 중: 남은 때를 말하고, 들 수 없다
  G.mins = t0 + 60;
  assert.equal(collectSmelt(P, fm).msg, '아직 녹는 중이다. 한 시간쯤 남았다.');
  assert.equal(pickUpMachine(P, fm).ok, false, '녹이는 중인 용광로는 들 수 없어야 함');
  // 저장·불러오기 뒤에도 그대로. 시간이 흐르면(자는 동안이든 집을 비운 동안이든) G.mins만 보고 다 녹는다
  saveGame();
  loadGame();
  const fm2 = placedMachineAt(spot)!;
  assert.deepEqual(fm2.job, { out: 'ingotCopper', readyAt: t0 + 120 }, '녹이는 중인 용광로는 저장·불러오기 뒤에도 남아야 함');
  assert.equal(placedMachineAt(benchSpot)?.kind, 'workbench', '작업대도 저장·불러오기 뒤에 남아야 함');
  assert.equal(pass(bx, by), false, '불러온 뒤에도 작업대 칸은 막혀야 함');
  G.mins = t0 + 600;
  assert.equal(smeltState(fm2).kind, 'ready', '시간이 지나면 다 녹아야 함');
  assert.equal(pickUpMachine(P, fm2).ok, false, '주괴가 든 용광로는 들 수 없어야 함');
  // 가방이 차면 꺼내지 못하고 주괴는 안에 남는다
  const fillers: string[] = [];
  for (const id of Object.keys(ITEM_NAMES)) {
    if (!hasRoom(P.inv, 'ingotCopper')) break;
    if (id === 'ingotCopper' || countItem(P.inv, id) > 0) continue;
    if (addItem(P.inv, id, 1)) fillers.push(id);
  }
  assert.equal(hasRoom(P.inv, 'ingotCopper'), false, '시험용으로 가방이 차 있어야 함');
  assert.equal(collectSmelt(P, fm2).msg, BAG_FULL_MSG, '가방이 차면 가방이 찼다고 말해야 함');
  assert.ok(fm2.job, '가방이 차면 주괴는 용광로에 남아야 함');
  for (const id of fillers) removeItem(P.inv, id, 1);
  assert.equal(collectSmelt(P, fm2).ok, true, '다 녹은 주괴를 꺼내야 함');
  assert.equal(countItem(P.inv, 'ingotCopper'), 1);
  assert.equal(fm2.job, undefined);
  // 청동은 두 광석을 함께 넣는다
  addItem(P.inv, 'oreCopper', 2);
  addItem(P.inv, 'oreTin', 1);
  addItem(P.inv, 'oreCoal', 1);
  assert.equal(startSmelt(P, fm2, 'ingotBronze').msg, '구리 광석과 주석 광석을 넣고 불을 지폈다. 세 시간쯤 걸린다.');
  G.mins += SMELT.ingotBronze.mins;
  assert.equal(collectSmelt(P, fm2).ok, true);
  // 빈 용광로·작업대는 다시 든다
  assert.equal(pickUpMachine(P, fm2).ok, true, '빈 용광로는 다시 들 수 있어야 함');
  assert.equal(pass(spot % W, Math.floor(spot / W)), true, '용광로를 들면 칸이 다시 열려야 함');
  assert.equal(pickUpMachine(P, placedMachineAt(benchSpot)!).ok, true, '작업대는 다시 들 수 있어야 함');
  assert.equal(countItem(P.inv, 'furnace') + countItem(P.inv, 'workbench'), 2);

  // 대장장이는 주괴를 광석보다 비싸게 사고, 산 주괴는 대장장이 곳간(쇠 재료 묶음)에 들어간다
  assert.ok(INGOT_PRICES.ingotCopper > SMELT.ingotCopper.input.oreCopper * SMITH_BUYS.oreCopper + SMITH_BUYS.oreCoal, '구리 주괴는 들어간 광석·석탄보다 비싸야 함');
  assert.ok(INGOT_PRICES.ingotCopper < INGOT_PRICES.ingotBronze && INGOT_PRICES.ingotBronze < INGOT_PRICES.ingotIron, '얻기 어려운 주괴일수록 비싸야 함');
  assert.deepEqual(ARTISAN_MATERIALS.tool.slice(0, 3), ['ingotIron', 'ingotBronze', 'ingotCopper'], '대장장이는 주괴부터 써야 함');
  assert.equal(materialStock({ ingotIron: 2, oreIron: 1 }, 'tool'), 3, '주괴도 쇠 재료 수에 들어가야 함');
  smith.home.money = 10000;
  // 대장장이 메뉴는 품목마다 따로 판다: 광석만 팔아도 강화용 주괴·녹이기용 석탄은 남는다 (player/actions.ts openSmithSell)
  addItem(P.inv, 'oreCopper', 2);
  addItem(P.inv, 'oreCoal', 1);
  const barsKept = countItem(P.inv, 'ingotCopper') + countItem(P.inv, 'ingotBronze');
  const oneRows = sellableOne(P, SMITH_BUYS);
  assert.ok(oneRows.every((r) => Object.keys(r).length === 1), '파는 줄은 한 품목씩이어야 함');
  const copperRow = oneRows.find((r) => 'oreCopper' in r)!;
  assert.equal(sellGathered(P, smith, copperRow, '구리 광석').ok, true, '구리 광석만 팔 수 있어야 함');
  assert.equal(countItem(P.inv, 'oreCopper'), 0, '고른 광석은 다 팔려야 함');
  assert.equal(countItem(P.inv, 'ingotCopper') + countItem(P.inv, 'ingotBronze'), barsKept, '광석을 팔아도 주괴는 남아야 함');
  assert.equal(countItem(P.inv, 'oreCoal'), 1, '광석을 팔아도 석탄은 남아야 함');
  removeItem(P.inv, 'oreCoal', 1);
  const smithBars = smith.home.goods?.ingotCopper ?? 0;
  const before = G.money;
  const sold = sellGathered(P, smith, SMITH_BUYS, '광석이나 주괴');
  assert.equal(sold.ok, true, '대장장이에게 주괴를 팔 수 있어야 함');
  assert.ok(G.money - before >= INGOT_PRICES.ingotCopper + INGOT_PRICES.ingotBronze, '주괴 값을 받아야 함');
  assert.equal(smith.home.goods!.ingotCopper, smithBars + 1, '판 주괴는 대장장이 곳간에 들어가야 함');
  assert.equal(countItem(P.inv, 'ingotCopper') + countItem(P.inv, 'ingotBronze'), 0);

  // 옛 저장(작업대·용광로가 없던 때)은 빈 목록으로 불러온다
  G.placedMachines = [{ i: spot, kind: 'furnace' }];
  saveGame();
  const raw = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  delete raw.placedMachines;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(raw));
  loadGame();
  assert.deepEqual(G.placedMachines, [], '옛 저장은 놓은 작업대·용광로가 없는 것으로 불러와야 함');

  P.inv = saved.inv;
  P.knownRecipes = saved.known;
  G.placedMachines = saved.machines;
  [P.x, P.y, P.facing, P.hand, G.money, G.mins] = [saved.x, saved.y, saved.facing, saved.hand, saved.money, saved.mins];
}

// 연장 단계: 대장장이에게 주괴 5개 + 수수료로 연장을 한 단계씩 벼린다 (rules/tools.ts).
// 도끼·곡괭이는 칠 횟수가 줄고(rules/gathering.ts hitsNeeded), 괭이는 한 번에 가는 칸이 넓어진다(rules/farming.ts hoeCells)
{
  const saved = { inv: P.inv.map((s) => ({ ...s })), x: P.x, y: P.y, facing: P.facing, hand: P.hand, money: G.money, mins: G.mins, stamina: P.stamina, tier: P.toolTier, up: P.toolUpgrade, depleted: { ...G.depleted } };
  const smith = G.npcs.find((n) => n.job === '대장장이')!;
  P.toolTier = undefined;
  P.toolUpgrade = undefined;
  P.inv = [{ id: 'hoe', n: 1 }, { id: 'axe', n: 1 }, { id: 'pickaxe', n: 1 }, { id: 'seed', n: 1 }];
  G.money = 1000;

  // 효과 표: 고목 8번 → 구리 6 → 청동 4 → 철 3. 최소 1번
  assert.deepEqual([0, 1, 2, 3].map((t) => hitsNeeded('ancient', t as 0 | 1 | 2 | 3)), [8, 6, 4, 3], '고목 칠 횟수는 단계마다 8·6·4·3이어야 함');
  assert.equal(hitsNeeded('grass', 3), 1, '칠 횟수는 최소 1이어야 함');
  assert.equal(hitsNeeded('boulder', 1), Math.ceil(GATHER_INFO.boulder.hits / 1.5), '큰 바위에도 곡괭이 단계가 들어가야 함');

  // 단계는 건너뛸 수 없다. 주괴가 모자라면 맡기지 못한다. 청동 단계는 이제 새로 만들지 않는다
  addItem(P.inv, 'ingotBronze', UPGRADE_INGOTS);
  addItem(P.inv, 'ingotIron', UPGRADE_INGOTS);
  for (const t of [2, 3] as const) {
    assert.ok(upgradeBlockReason(P, 'axe', t)?.includes('순서대로'), '기본 도끼를 바로 청동·철로 벼릴 수 없어야 함');
    assert.equal(orderUpgrade(P, smith, 'axe', t).ok, false);
  }
  assert.deepEqual([countItem(P.inv, 'ingotBronze'), countItem(P.inv, 'ingotIron')], [UPGRADE_INGOTS, UPGRADE_INGOTS], '못 맡기면 주괴가 그대로여야 함');
  addItem(P.inv, 'ingotCopper', UPGRADE_INGOTS - 1);
  assert.ok(upgradeBlockReason(P, 'axe', 1)?.includes('구리 주괴 1개'), '주괴가 모자라면 모자란 수를 말해야 함');
  addItem(P.inv, 'ingotCopper', 1);

  // 맡긴다: 주괴 5개·수수료가 빠지고(수수료는 대장장이 집으로), 도끼는 가방에서 빠진다
  const smithMoney = smith.home.money;
  const day0 = dayOf();
  const ordered = orderUpgrade(P, smith, 'axe', 1);
  assert.equal(ordered.ok, true, '주괴 5개와 수수료로 도끼를 맡길 수 있어야 함');
  assert.equal(countItem(P.inv, 'ingotCopper'), 0);
  assert.equal(G.money, 1000 - TOOL_TIERS[1].fee);
  assert.equal(smith.home.money, smithMoney + TOOL_TIERS[1].fee, '수수료는 대장장이 집으로 가야 함');
  assert.equal(countItem(P.inv, 'axe'), 0, '맡긴 도끼는 내일 아침까지 쓸 수 없어야 함');
  assert.ok(upgradeBlockReason(P, 'pickaxe', 1)?.includes('맡겨'), '한 번에 하나만 맡겨야 함');
  // 저장·불러오기 뒤에도 맡긴 것과 단계가 남는다
  saveGame();
  loadGame();
  assert.deepEqual(P.toolUpgrade, { tool: 'axe', tier: 1, readyDay: day0 + 1 }, '맡긴 연장은 저장·불러오기 뒤에도 남아야 함');
  assert.equal(collectUpgrade(P, day0).ok, false, '맡긴 날에는 받을 수 없어야 함');
  assert.equal(collectUpgrade(P, day0 + 1).ok, true, '다음 날에는 받아야 함');
  assert.equal(toolTier(P, 'axe'), 1);
  assert.equal(tieredName(P, 'axe'), '구리 도끼', '단계 이름이 앞에 붙어야 함');
  assert.equal(countItem(P.inv, 'axe'), 1, '받은 도끼는 같은 id로 가방에 돌아와야 함');
  saveGame();
  loadGame();
  assert.equal(toolTier(P, 'axe'), 1, '연장 단계는 저장·불러오기 뒤에도 남아야 함');
  // 옛 저장(단계가 없던 때)은 모두 기본
  saveGame();
  const raw = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  delete raw.P.toolTier;
  delete raw.P.toolUpgrade;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(raw));
  loadGame();
  assert.equal(toolTier(P, 'axe'), 0, '옛 저장은 기본 도끼여야 함');
  assert.equal(P.toolUpgrade, undefined);
  P.toolTier = { axe: 1, pickaxe: 0, hoe: 0 };

  // 구리 도끼로 고목을 실제로 베면 6번에 쓰러진다
  let spot: { cell: number; px: number; py: number; f: [number, number] } | null = null;
  for (const q of BIG_TREES.filter((b) => b.kind === 'ancient' && b.base)) {
    for (let y = q.base!.y; y < q.base!.y + q.base!.h && !spot; y++) for (let x = q.base!.x; x < q.base!.x + q.base!.w && !spot; x++) {
      if (pass(x, y)) continue;
      for (const [ax, ay] of [[0, 1], [-1, 0], [1, 0]] as [number, number][]) if (!spot && pass(x + ax, y + ay)) spot = { cell: I(x, y), px: x + ax, py: y + ay, f: [-ax, -ay] };
    }
    if (spot) break;
  }
  assert.ok(spot, '고목 밑동 옆에 설 자리가 있어야 함');
  holdTool('axe'); // 대장장이에게서 돌려받은 도끼는 가방에 있다
  [P.x, P.y, P.facing] = [spot!.px, spot!.py, spot!.f];
  delete G.depleted[gatherTargetAt(spot!.cell)!.key];
  P.stamina = 100;
  let chops = 0;
  let felled = false;
  while (!felled && chops < 10) {
    const r = applyGather(P, spot!.cell);
    assert.equal(r.status, 'done');
    chops++;
    if (r.status === 'done') felled = r.finished;
  }
  assert.equal(chops, 6, '구리 도끼로는 고목을 6번에 베어야 함');

  // 구리 괭이: 앞으로 일직선 3칸을 한 번에 갈고, 가운데 길 칸은 건너뛴다
  let row = -1;
  for (let i = 0; i < tile.length && row < 0; i++) if (tile[i] === HOME_FIELD && tile[i + 1] === HOME_FIELD && tile[i + 2] === HOME_FIELD) row = i;
  assert.ok(row >= 0, '나란한 밭 세 칸이 있어야 함');
  const cells = [row, row + 1, row + 2];
  const keep = cells.map((c) => ({ t: tile[c], soil: farmSoil[c] }));
  for (const c of cells) farmSoil[c] = BARE;
  tile[row + 1] = ROAD;
  P.toolTier = { axe: 1, pickaxe: 0, hoe: 1 };
  [P.x, P.y, P.facing] = [(row % W) - 1, Math.floor(row / W), [1, 0]];
  assert.deepEqual(hoeCells(P), cells, '구리 괭이는 앞으로 일직선 3칸에 미쳐야 함');
  P.hand = P.inv.findIndex((st) => st.id === 'hoe');
  P.stamina = 100;
  const tilled = applyFarm(P, row, 'hoe');
  assert.equal(tilled.status, 'done', '구리 괭이로 밭을 갈 수 있어야 함');
  assert.notEqual(farmSoil[row], BARE, '첫 칸은 갈려야 함');
  assert.equal(farmSoil[row + 1], BARE, '가운데 길 칸은 건너뛰어야 함');
  assert.notEqual(farmSoil[row + 2], BARE, '셋째 칸도 한 번에 갈려야 함');
  assert.equal(P.stamina, 100 - hoeStaminaCost(2, 1), '기력은 실제로 간 칸 수만큼 단계 배수로 들어야 함');
  assert.ok(hoeStaminaCost(2, 1) < 2 * 2, '벼린 괭이는 칸당 기력이 적게 들어야 함');
  // 철 괭이는 앞 3×3칸
  P.toolTier = { axe: 1, pickaxe: 0, hoe: 3 };
  assert.equal(hoeCells(P).length, 9, '철 괭이는 앞 3×3칸에 미쳐야 함');
  cells.forEach((c, k) => {
    tile[c] = keep[k].t;
    farmSoil[c] = keep[k].soil;
  });

  // 맑은 날 간 고랑은 마른 채(TILLED)이고, 비 오는 날만 빗물에 바로 젖는다. 젖은 까닭은 말로 알린다
  {
    const keepWeather = G.weather;
    const keepSoil = farmSoil[row];
    P.toolTier = { axe: 1, pickaxe: 0, hoe: 0 };
    [P.x, P.y, P.facing] = [(row % W) - 1, Math.floor(row / W), [1, 0]];
    for (const [w, wet] of [['맑음', false], ['비', true]] as const) {
      G.weather = w;
      farmSoil[row] = BARE;
      P.stamina = 100;
      const r = applyFarm(P, row, 'hoe');
      assert.equal(r.status, 'done', `${w}에 밭을 갈 수 있어야 함`);
      assert.equal(farmSoil[row], wet ? WATERED : 1, `${w}에 간 고랑의 물기가 맞아야 함`);
      assert.equal(r.status === 'done' && r.message.includes('빗물'), wet, `${w}의 갈기 문장에 빗물 설명 여부가 맞아야 함`);
    }
    G.weather = keepWeather;
    farmSoil[row] = keepSoil;
  }

  // 큰 바위의 석탄 덤은 칸과 날로 정한다: 같은 칸·같은 날이면 늘 같다 (hash01, 난수를 새로 뽑지 않는다)
  for (const b of BOULDERS.slice(0, 3)) {
    const key = I(b.x, b.y);
    for (const d of [day0, day0 + 1, day0 + 7]) assert.equal(boulderCoal(key, d), boulderCoal(key, d), '같은 칸·같은 날의 석탄 덤은 같아야 함');
  }
  const outcomes = new Set<boolean>();
  for (let d = 0; d < 30; d++) outcomes.add(boulderCoal(I(BOULDERS[0].x, BOULDERS[0].y), d));
  assert.equal(outcomes.size, 2, '날이 바뀌면 석탄 덤이 나오기도 하고 안 나오기도 해야 함');

  P.inv = saved.inv;
  P.toolTier = saved.tier;
  P.toolUpgrade = saved.up;
  G.depleted = saved.depleted;
  [P.x, P.y, P.facing, P.hand, G.money, G.mins, P.stamina] = [saved.x, saved.y, saved.facing, saved.hand, saved.money, saved.mins, saved.stamina];
}

// 뒤틀린 주인공(4단계): 먹여 살린 식구가 옛 이름을 불러도 사람으로 돌아오지 않는다 (세계관 44번)
{
  const feeder = G.npcs.find((n) => !n.outsider && n.body.몸통.hp > 0)!;
  const keep = { nameless: P.nameless, form: P.form, feeder: P.feeder, x: P.x, y: P.y, paused: G.paused, dead: G.dead, gone: P.gone, carry: P.carryCorpse };
  const fKeep = { x: feeder.x, y: feeder.y };
  const foesKeep = G.foes;
  G.foes = G.foes.filter((f) => !f.nameless);
  P.nameless = true;
  P.form = 'twisted';
  P.feeder = feeder;
  P.gone = false;
  P.carryCorpse = undefined;
  G.paused = false;
  G.dead = false;
  feeder.x = P.x + 1;
  feeder.y = P.y;
  for (const n of G.npcs) if (n !== feeder && cheb(n, P) <= 1) n.x += 5;
  talk();
  assert.equal(P.nameless, true, '옛 이름을 들어도 이름 없는 것 그대로');
  assert.equal(P.form, 'twisted', '옛 이름을 들어도 갑옷이 벗겨지지 않음');
  assert.ok(logLines.some((l) => l.t.includes('아무것도 돌아오지 않는다')), '식구가 이름을 불러도 아무것도 돌아오지 않는다는 기록');
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Escape');
  G.foes = foesKeep;
  Object.assign(feeder, fKeep);
  P.nameless = keep.nameless; P.form = keep.form; P.feeder = keep.feeder; P.x = keep.x; P.y = keep.y; P.gone = keep.gone; P.carryCorpse = keep.carry;
  G.paused = keep.paused; G.dead = keep.dead;
}

// 7장 전반: 약을 먹기 전 오른팔은 작물로 굶주림이 40 아래로 안 내려가고, 밤마다 살을 갉고, 잠든 사이 곳간을 뒤진다
{
  const keep = { story: P.story, arm: P.arm, x: P.x, y: P.y, gone: P.gone, form: P.form, paused: G.paused, torso: P.body.몸통.hp };
  const home = P.home;
  const pantryKeep = { ...(home.pantry ?? {}) };
  P.story = 'ch6';
  P.gone = false;
  P.form = 'human';
  G.paused = false;
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Escape');
  P.arm = { name: FRIEND_NAME, hunger: 70, stage: 1, fed: 0 };
  addItem(P.inv, 'basinRadish', 2);
  foodMenu();
  const feedIdx = frontChoiceLabels().findIndex((l) => l.includes('오른팔에 먹인다'));
  assert.ok(feedIdx >= 0, '[먹을 것]에 오른팔에 먹이기가 있다');
  dialogKey(String(feedIdx + 1));
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Escape');
  assert.equal(P.arm.hunger, 40, '약 전에는 작물로 굶주림이 40 아래로 안 내려간다');
  assert.equal(P.arm.stage, 1, '프롤로그에서는 먹인 날 수로 단계가 오르지 않는다');
  foodMenu();
  const again = frontChoiceLabels().findIndex((l) => l.includes('오른팔에 먹인다'));
  dialogKey(String(again + 1)); // 바닥에 닿아 막힌 단추: 눌러도 아무 일 없다
  assert.equal(P.arm.hunger, 40, '바닥에 닿으면 더 먹일 수 없다');
  dialogKey(String(frontChoiceLabels().indexOf('그만둔다') + 1));
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Escape');
  P.body.몸통.hp = P.body.몸통.max;
  armDay(21 * 60 + 30);
  assert.equal(P.body.몸통.hp, P.body.몸통.max - 1, '작물만 먹은 오른팔은 밤에 살을 갉는다');
  assert.equal(P.arm.bites, 1, '살을 갉은 횟수를 센다 (연구자를 만나는 조건)');
  // 잠든 사이 곳간 뒤지기: 제 집에서 자는 동안에만
  home.pantry = { basinRadish: 3 };
  P.arm.hunger = 65;
  armDay(3 * 60);
  assert.equal(home.pantry.basinRadish, 3, '깨어 있으면 곳간을 뒤지지 않는다');
  const bed = home.beds?.[1] ?? home.floors[0];
  [P.x, P.y] = bed;
  startSleepRun(() => false, () => {});
  armDay(3 * 60);
  startSleepRun(() => true, () => {});
  sleepRunTick();
  assert.equal(home.pantry.basinRadish, 2, '잠든 사이 오른팔이 곳간 작물 하나를 먹는다');
  assert.equal(P.arm.hunger, 40, '곳간을 뒤져도 바닥 아래로는 안 내려간다');
  P.arm.potion = true;
  P.arm.hunger = 50;
  P.body.몸통.hp = P.body.몸통.max;
  armDay(21 * 60 + 30);
  assert.equal(P.body.몸통.hp, P.body.몸통.max, '약을 먹은 뒤에는 60 아래면 살을 갉지 않는다');
  home.pantry = pantryKeep;
  P.story = keep.story; P.arm = keep.arm; P.x = keep.x; P.y = keep.y; P.gone = keep.gone; P.form = keep.form;
  G.paused = keep.paused; P.body.몸통.hp = keep.torso;
}

// 7장: 살을 갉힌 밤이 쌓이면 성 밖에서 떠돌이 학자를 만난다. 학자는 영주 빈집을 사서 "떠돌이 학자의 집"에 든다
{
  const keep = { story: P.story, arm: P.arm, x: P.x, y: P.y, gone: P.gone, form: P.form, paused: G.paused };
  const lordMoney = lordH.money;
  const nextId = G.nextId;
  const houseKeep = houses.map((h) => ({ h, label: h.householdLabel, lord: h.lordOwned, pantry: h.pantry, goods: h.goods, seeds: h.seeds, money: h.money }));
  P.story = 'ch6';
  P.gone = false;
  P.form = 'human';
  G.paused = false;
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Escape');
  P.arm = { name: FRIEND_NAME, hunger: 40, stage: 1, fed: 0, bites: 0 };
  // 성 밖 바깥 칸
  let spot: [number, number] | null = null;
  for (let y = 5; y < 235 && !spot; y += 3) for (let x = 5; x < W - 5 && !spot; x += 3) {
    if (epass(x, y) && !indoor(x, y) && !inWalls(x, y) && epass(x + 1, y) && epass(x - 1, y) && epass(x, y + 1) && epass(x, y - 1)) spot = [x, y];
  }
  assert.ok(spot, '성 밖 바깥 칸이 있어야 함');
  [P.x, P.y] = spot!;
  G.scholarStage = 0;
  scholarTurn(8 * 60);
  assert.equal(G.scholarStage, 0, '살을 갉힌 밤이 없으면 나타나지 않는다');
  P.arm.bites = 1;
  scholarTurn(20 * 60);
  assert.equal(G.scholarStage, 0, '밤에는 나타나지 않는다');
  assert.ok(scholarObjective()?.includes('성 밖'), '갉힌 밤이 쌓이면 [목표]가 성 밖으로 이끈다');
  scholarTurn(8 * 60);
  assert.equal(G.scholarStage, 1, '성 밖 낮에 학자가 나타난다');
  const sc = scholarOf()!;
  assert.ok(sc && sc.plead && sc.name === '떠돌이 학자', '학자가 주인공 쪽으로 걸어온다');
  assert.notEqual(sc.home, P.home, '학자는 주인공 집에 살지 않는다');
  if (sc.home !== lodgeH) assert.equal(sc.home.householdLabel, SCHOLAR_HOUSE, '학자가 든 집은 떠돌이 학자의 집');
  sc.x = P.x + 1;
  sc.y = P.y;
  scholarTurn(8 * 60 + 2);
  assert.equal(G.scholarStage, 2, '만나면 거래가 된다');
  assert.ok(!sc.plead, '만난 뒤에는 일과로 돌아간다');
  for (let i = 0; i < 20 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  assert.deepEqual(frontChoiceLabels(), ['가져오겠다', '왜 도와주는지 묻는다'], '학자의 제안에 답하는 선택지');
  dialogKey('1');
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Enter');
  assert.ok(objectiveJournal().main.next.includes('숲의 왕의 핵'), '[목표]에 숲의 왕의 핵이 뜬다');
  G.npcs = G.npcs.filter((n) => n !== sc);
  for (const k of houseKeep) { k.h.householdLabel = k.label; k.h.lordOwned = k.lord; k.h.pantry = k.pantry; k.h.goods = k.goods; k.h.seeds = k.seeds; k.h.money = k.money; }
  lordH.money = lordMoney;
  G.nextId = nextId;
  G.scholarStage = 0;
  G.scholarId = -1;
  G.rumorFeed = G.rumorFeed.filter((r) => !r.t.includes('떠돌이 학자'));
  P.story = keep.story; P.arm = keep.arm; P.x = keep.x; P.y = keep.y; P.gone = keep.gone; P.form = keep.form;
  G.paused = keep.paused;
}

// 7장 끝 → 8장: 숲의 왕의 핵을 학자에게 건네면 약 한 병을 받고, [먹을 것]에서 먹이면 "가…자…"를 말하며 안전 단계가 된다
{
  const keep = { story: P.story, arm: P.arm, x: P.x, y: P.y, gone: P.gone, form: P.form, paused: G.paused };
  const lordMoney = lordH.money;
  const nextId = G.nextId;
  const houseKeep = houses.map((h) => ({ h, label: h.householdLabel, lord: h.lordOwned, pantry: h.pantry, goods: h.goods, seeds: h.seeds, money: h.money }));
  const foesKeep = G.foes.slice();
  const fkDead = G.forestKingDeadDay;
  P.story = 'ch6';
  P.gone = false;
  P.form = 'human';
  G.paused = false;
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Escape');
  P.arm = { name: FRIEND_NAME, hunger: 60, stage: 1, fed: 0, bites: 3 };
  let spot: [number, number] | null = null;
  for (let y = 5; y < 235 && !spot; y += 3) for (let x = 5; x < W - 5 && !spot; x += 3) {
    if (epass(x, y) && !indoor(x, y) && !inWalls(x, y) && epass(x + 1, y) && epass(x - 1, y) && epass(x, y + 1) && epass(x, y - 1)) spot = [x, y];
  }
  [P.x, P.y] = spot!;
  G.scholarStage = 0;
  scholarTurn(8 * 60);
  const sc = scholarOf()!;
  sc.x = P.x + 1;
  sc.y = P.y;
  scholarTurn(8 * 60 + 2);
  for (let i = 0; i < 30 && dialogOpen(); i++) dialogKey(frontChoiceLabels().length ? '1' : 'Enter');
  assert.equal(G.scholarStage, 2, '거래가 된 상태');
  sc.x = P.x + 1;
  sc.y = P.y;
  // 핵 없이 말을 걸면 바위산 자리만 다시 알려 준다
  assert.ok(scholarTalk(), '학자에게 말을 건다');
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Enter');
  assert.equal(G.scholarStage, 2, '핵이 없으면 그대로');
  addItem(P.inv, FOREST_KING_CORE, 1);
  assert.ok(scholarTalk(), '핵을 들고 말을 건다');
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Enter');
  assert.equal(G.scholarStage, 3, '핵을 건네면 약을 받는다');
  assert.equal(countItem(P.inv, FOREST_KING_CORE), 0, '핵은 학자에게 갔다');
  assert.equal(countItem(P.inv, MIND_POTION), 1, '약은 한 병');
  assert.ok(scholarObjective()?.includes('약'), '[목표]가 약을 먹이라고 한다');
  // [먹을 것]: 맨 앞에 약 먹이기
  foodMenu();
  assert.ok(lastChoiceLabels()[0].includes('사람 마음을 키우는 약'), '[먹을 것] 맨 앞에 약을 먹이는 선택지');
  dialogKey('1');
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Enter');
  assert.equal(P.arm.potion, true, '약을 먹었다');
  assert.equal(P.arm.stage, 2, '안전 단계로 오른다');
  assert.equal(countItem(P.inv, MIND_POTION), 0, '약은 다 썼다');
  assert.ok(scholarObjective()?.includes('가…자…'), '[목표]가 처음 한 말을 가리킨다');
  feedPotion();
  assert.equal(P.arm.stage, 2, '약이 없으면 다시 먹일 수 없다');
  // 9장: 집 안에서 작물 둘로 과자를 굽고, 첫 과자에 주인공 이름을 부른다
  const pickLabel = (part: string) => {
    const i = lastChoiceLabels().findIndex((l) => l.includes(part));
    assert.ok(i >= 0, `선택지 "${part}"가 있어야 함`);
    dialogKey(String(i + 1));
    for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  };
  foodMenu();
  assert.ok(!lastChoiceLabels().some((l) => l.includes('과자를 굽는다')), '성 밖에서는 과자를 굽지 못한다');
  for (let k = 0; k < 5 && dialogOpen(); k++) dialogKey('Escape');
  if (dialogOpen()) pickLabel('그만둔다');
  let inHome: [number, number] | null = null;
  for (let i = 0; i < W * MAP_H && !inHome; i++) {
    const x = i % W, y = Math.floor(i / W);
    if (indoor(x, y) && pass(x, y) && bidA[I(x, y)] === B.indexOf(P.home)) inHome = [x, y];
  }
  assert.ok(inHome, '주인공 집 안 칸');
  [P.x, P.y] = inHome!;
  P.stamina = Math.max(P.stamina, 50);
  const cropKeep = CROP_IDS.map((id) => countItem(P.inv, id));
  for (const id of CROP_IDS) removeItem(P.inv, id, countItem(P.inv, id));
  addItem(P.inv, CROP_IDS[0], 1);
  foodMenu();
  const bakeLbl = lastChoiceLabels().find((l) => l.includes('과자를 굽는다'));
  assert.ok(bakeLbl, '집 안에서는 과자 굽기 선택지가 뜬다');
  pickLabel('그만둔다');
  addItem(P.inv, CROP_IDS[0], 1);
  foodMenu();
  pickLabel('과자를 굽는다');
  assert.equal(countItem(P.inv, COOKIE), COOKIE_BATCH, '작물 둘로 과자 셋');
  assert.equal(countItem(P.inv, CROP_IDS[0]), 0, '작물 둘을 썼다');
  foodMenu();
  pickLabel('구운 과자를 오른팔에게');
  assert.equal(P.arm.cookies, 1, '첫 과자');
  assert.equal(P.arm.stage, 3, '첫 과자에 소속 단계');
  assert.equal(G.scholarStage, 4, '이름을 불렀다');
  assert.ok(scholarObjective()?.includes('알린다'), '[목표]가 학자에게 알리라고 한다');
  sc.x = P.x + 1;
  sc.y = P.y;
  assert.ok(scholarTalk());
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  assert.equal(G.scholarStage, 5, '학자에게 알렸다');
  assert.equal(G.scholarDay, dayOf(), '알린 날');
  assert.ok(scholarObjective()?.includes('내일'), '[목표]에 내일 오라는 말');
  assert.ok(scholarTalk());
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  assert.equal(G.scholarStage, 5, '이튿날이 되기 전에는 설명하지 않는다');
  G.scholarDay -= SCHOLAR_EXPLAIN_AFTER;
  assert.ok(scholarTalk());
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  assert.equal(G.scholarStage, 6, '이튿날 원리를 듣는다');
  feedCookie();
  assert.equal(P.arm.cookies, 2, '과자는 계속 먹일 수 있다');
  assert.equal(P.arm.stage, 3, '두 번째 과자로는 단계가 오르지 않는다 (10장에서 잇는다)');
  // 10장: 과자 다섯 개째에 존중 단계, 오른팔과 이야기할 수 있다
  assert.ok(scholarObjective()?.includes(`2/${RESPECT_COOKIES}`), '[목표]에 먹인 과자 수');
  addItem(P.inv, COOKIE, RESPECT_COOKIES);
  for (let k = 2; k < RESPECT_COOKIES; k++) {
    feedCookie();
    for (let j = 0; j < 20 && dialogOpen(); j++) dialogKey('Enter');
  }
  assert.equal(P.arm.cookies, RESPECT_COOKIES, '과자 다섯 개');
  assert.equal(P.arm.stage, 4, '존중 단계: 간단한 대화가 된다');
  foodMenu();
  assert.ok(lastChoiceLabels()[0].includes('오른팔과 이야기한다'), '[먹을 것] 맨 앞에 이야기하기');
  pickLabel('오른팔과 이야기한다');
  // 존중 단계가 되면 해가 바뀌기를 기다리지 않고 낮에 학자가 찾아와 입단을 권한다 (2026-12-17 겨울 25일 조건을 뺐다)
  const minsKeep = G.mins;
  const w24 = dayOf();
  G.mins = (w24 + 1) * 1440 + 7 * 60;
  scholarTurn(7 * 60);
  assert.equal(G.scholarStage, 6, '이른 아침에는 오지 않는다');
  G.mins = (w24 + 1) * 1440 + 9 * 60;
  sc.x = P.x + 10;
  scholarTurn(9 * 60);
  assert.equal(G.scholarStage, 7, '낮에 학자가 찾아온다');
  assert.ok(sc.plead, '학자가 주인공에게 걸어온다');
  G.mins = (w24 + 1) * 1440 + 20 * 60;
  scholarTurn(20 * 60);
  assert.equal(G.scholarStage, 6, '저녁까지 못 만나면 돌아간다');
  assert.ok(!sc.plead, '돌아갈 때는 일과로');
  G.mins = (w24 + 2) * 1440 + 9 * 60;
  scholarTurn(9 * 60);
  assert.equal(G.scholarStage, 7, '이튿날 다시 온다');
  sc.x = P.x + 1;
  sc.y = P.y;
  scholarTurn(9 * 60 + 2);
  assert.equal(G.scholarStage, 8, '만나면 입단 장면');
  for (let k = 0; k < 20 && dialogOpen() && !frontChoiceLabels().length; k++) dialogKey('Enter');
  assert.deepEqual(frontChoiceLabels(), ['들어간다', '왜 나인가 묻는다'], '입단 선택지');
  dialogKey('2');
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  assert.ok(scholarObjective()?.includes('마을 회관'), '[목표]에 회관 털기');
  P.story = 'main';
  P.arm.hunger = 0;
  // 본편 메인 목표는 클라라 되돌리기이고, 십자회 첫 명령은 서브 목표로 남는다 (docs/clara-restore.md)
  assert.ok(objectiveJournal().side.some((g) => g.id === 'heist' && g.next.includes('십자회 명령')), '본편 서브 [목표]에 십자회 첫 명령');
  // ── 클라라 되돌리기 1단계: 학자에게 계절 주문을 받고, 모은 재료를 바친다 (prologue/restore.ts)
  assert.equal(G.restore, null, '주문은 학자에게 말을 걸어야 받는다');
  assert.ok(objectiveJournal().main.title.includes('되돌리기'), '본편 메인 [목표]는 오른팔의 친구 되돌리기');
  assert.ok(objectiveJournal().main.next.includes(SCHOLAR_HOUSE), '처음에는 학자의 집에 가라고 한다');
  const rsKeep = ['herbHenbane', 'herbMushroom', 'oreIron'].map((id) => countItem(P.inv, id));
  for (const id of ['herbHenbane', 'herbMushroom', 'oreIron']) removeItem(P.inv, id, countItem(P.inv, id));
  assert.ok(scholarTalk());
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  assert.deepEqual([G.restore?.order, G.restore?.given], [0, [0, 0, 0, 0]], '봄 주문을 받았다');
  assert.equal(G.restore?.since, Math.floor(dayOf() / SEASON_DAYS), '받은 계절을 남긴다 (그 계절이 끝나야 판정)');
  assert.equal(objectiveJournal().main.lines?.length, RESTORE_ORDERS[0].length, '[목표]에 네 칸');
  assert.ok(objectiveJournal().main.next.includes(`0/${RESTORE_ORDERS[0].length}칸`), '[목표]에 채운 칸 수');
  addItem(P.inv, 'herbHenbane', 2);
  assert.ok(scholarTalk());
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  assert.equal(G.restore?.given[0], 2, '사리풀 둘을 바쳤다');
  assert.equal(countItem(P.inv, 'herbHenbane'), 0, '바친 만큼 가방에서 빠진다');
  addItem(P.inv, 'herbHenbane', 10);
  addItem(P.inv, 'herbMushroom', 5);
  addItem(P.inv, 'oreIron', 3);
  assert.ok(scholarTalk());
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  assert.deepEqual(G.restore?.given, [5, 5, 0, 3], '주문 수만큼만 받는다');
  assert.equal(countItem(P.inv, 'herbHenbane'), 7, '넘는 사리풀은 가방에 남는다');
  assert.equal(restoreFilled(), 3, '세 칸을 채웠다 (사람 칸은 아직 받을 길이 없다)');
  const rLines = objectiveJournal().main.lines ?? [];
  assert.ok(rLines[0].includes('5/5') && rLines[2].includes('0/1') && rLines[2].includes('의원'), `칸마다 진행과 구할 곳 표시 (${rLines.join(' / ')})`);
  assert.ok(scholarTalk(), '바칠 것이 없어도 학자는 대답한다');
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  assert.deepEqual(G.restore?.given, [5, 5, 0, 3]);
  // 존중 단계 전이면 주문이 열리지 않는다
  const armStage = P.arm.stage;
  P.arm.stage = 3;
  assert.ok(!objectiveJournal().main.title.includes('되돌리기'), '오른팔이 말을 못 하면 아직 주문이 없다');
  P.arm.stage = armStage;
  // ── 2단계: 새 계절 첫날 자정에 판정한다. 다 채웠으면 다음 주문 + 그날 아침 되찾는 장면, 못 채웠으면 같은 주문이 밀린다
  const s0 = Math.floor(dayOf() / SEASON_DAYS) + 1; // 다음 계절
  const d0 = s0 * SEASON_DAYS;
  G.restore = { order: 0, given: [5, 5, 0, 3], since: s0 }; // 이번 계절에 받은 주문
  restoreTurn(d0, 0);
  assert.equal(G.restore.late, undefined, '받은 계절이 끝나기 전에는 판정하지 않는다');
  G.restore.since = s0 - 1;
  restoreTurn(d0, 0);
  assert.deepEqual([G.restore.order, G.restore.given, G.restore.late], [0, [5, 5, 0, 3], 1], '못 채우면 같은 주문이 밀리고 바친 것은 남는다');
  assert.ok(objectiveJournal().main.next.includes('(밀린 계절 1)'), '[목표]에 밀린 계절');
  G.restore.given = [5, 5, 1, 3];
  restoreTurn(d0 + SEASON_DAYS, 0);
  assert.deepEqual([G.restore.order, G.restore.given, G.restore.scene], [1, [0, 0, 0, 0], 0], '다 채우면 여름 주문으로 넘어간다');
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  restoreTurn(d0 + SEASON_DAYS, 6 * 60);
  assert.ok(!dialogOpen(), '아침 7시 전에는 장면이 없다');
  restoreTurn(d0 + SEASON_DAYS, 7 * 60);
  assert.ok(dialogOpen() && frontText().includes('머리끈'), '아침에 오른팔이 머리끈을 알아본다');
  assert.equal(G.restore.scene, undefined, '장면은 한 번');
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  // 겨울 주문까지 다 채우면 끝 (엔딩은 5단계)
  G.restore = { order: 3, given: [3, 2, 1, 1], since: s0 };
  restoreTurn(d0 + SEASON_DAYS, 0);
  assert.ok(G.restore.done && G.restore.order === RESTORE_ORDERS.length, '겨울 주문을 채우면 끝');
  assert.ok(objectiveJournal().main.next.includes('다 모였다'), '[목표]가 약을 기다리라고 한다');
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  // ── 3단계: 사람 칸. 그 직업 주민과 인연이 PERSON_BOND 이상이면 말 걸기로 재료를 받는다
  G.restore = { order: 0, given: [5, 5, 0, 3], since: s0 };
  const doc = G.npcs.find((n) => n.job === '의원')!;
  const docBond = doc.bond;
  doc.bond = PERSON_BOND - 1;
  const ask0 = restorePersonOptions(doc);
  assert.ok(ask0.length === 1 && ask0[0].disabled, '인연이 모자라면 막혀 있다');
  doc.bond = PERSON_BOND;
  assert.equal(restorePersonOptions(G.npcs.find((n) => n.job === '대장장이')!).length, 0, '봄 주문에 없는 사람에게는 부탁하지 않는다');
  restorePersonOptions(doc)[0].fn!();
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  assert.equal(countItem(P.inv, 'driedHerbs'), 1, '의원이 말린 약초를 준다');
  assert.equal(restorePersonOptions(doc).length, 0, '들고 있으면 또 부탁하지 않는다');
  assert.ok(scholarTalk());
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  assert.deepEqual(G.restore.given, [5, 5, 1, 3], '말린 약초를 바쳐 봄 주문 네 칸이 다 찼다');
  doc.bond = docBond;
  // 가을: 숲 사냥꾼은 큰사슴 자리만 알려 주고, 큰사슴을 쓰러뜨리면 뿔이 나온다 (지도·대치 전투 공용 claimKills)
  G.restore = { order: 2, given: [0, 0, 0, 0], since: s0 };
  const hunter = G.npcs.find((n) => n.job === '숲 사냥꾼')!;
  const hunterBond = hunter.bond;
  hunter.bond = PERSON_BOND;
  const moneyKeep = G.money;
  const meatKeep = countItem(P.inv, 'meat');
  const mooseAt = { kind: 'moose', name: '큰사슴', x: P.x, y: P.y, hp: 0, max: 14, armor: 0, dmg: 3, hit: 0.45, sleep: 0, aggr: false, sight: 6, facing: [0, 1], desc: '' } as Foe;
  assert.ok(!claimKills([mooseAt]).join().includes('뿔'), '자리를 듣기 전에는 뿔이 나오지 않는다');
  restorePersonOptions(hunter)[0].fn!();
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  assert.ok(G.restore.told, '사냥꾼이 큰사슴 자리를 알려 준다');
  assert.equal(restorePersonOptions(hunter).length, 0, '한 번 들으면 다시 묻지 않는다');
  assert.ok(claimKills([mooseAt]).join().includes(ITEM_NAMES.mooseAntler), '자리를 들은 뒤 큰사슴을 쓰러뜨리면 뿔');
  assert.equal(countItem(P.inv, 'mooseAntler'), 1);
  assert.ok(!claimKills([mooseAt]).join().includes(ITEM_NAMES.mooseAntler), '뿔은 하나면 된다');
  hunter.bond = hunterBond;
  removeItem(P.inv, 'mooseAntler', 1);
  // ── 4단계: 여름 위험 칸. 큰문어를 쓰러뜨리면 미리 들을 것 없이 먹물주머니가 나온다 (호수·해자 어느 쪽이든)
  const foesKeep4 = G.foes.slice();
  const krakenAt = { kind: 'kraken', name: '큰문어', x: P.x, y: P.y, hp: 0, max: 30, armor: 0, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 6, facing: [0, 1], desc: '' } as Foe;
  assert.ok(!claimKills([krakenAt]).join().includes(ITEM_NAMES.krakenInk), '가을 주문에는 큰문어 칸이 없다');
  G.restore = { order: 1, given: [0, 0, 0, 0], since: s0 };
  assert.ok(claimKills([krakenAt]).join().includes(ITEM_NAMES.krakenInk), '여름 주문이면 큰문어에게서 먹물주머니');
  assert.ok(!claimKills([krakenAt]).join().includes(ITEM_NAMES.krakenInk), '먹물주머니는 하나면 된다');
  assert.ok(scholarTalk());
  for (let k = 0; k < 20 && dialogOpen(); k++) dialogKey('Enter');
  assert.equal(G.restore.given[3], 1, '먹물주머니를 바쳐 여름 위험 칸을 채운다');
  assert.ok((objectiveJournal().main.lines ?? [])[3].includes('1/1'), '[목표]에 위험 칸이 찼다');
  G.foes = foesKeep4;
  removeItem(P.inv, 'meat', countItem(P.inv, 'meat') - meatKeep);
  G.money = moneyKeep;
  G.restore = null;
  for (const id of ['herbHenbane', 'herbMushroom', 'oreIron']) removeItem(P.inv, id, countItem(P.inv, id));
  ['herbHenbane', 'herbMushroom', 'oreIron'].forEach((id, i) => addItem(P.inv, id, rsKeep[i]));
  P.story = 'ch6';
  G.mins = minsKeep;
  removeItem(P.inv, COOKIE, countItem(P.inv, COOKIE));
  CROP_IDS.forEach((id, i) => addItem(P.inv, id, cropKeep[i]));
  G.scholarDay = -1;
  G.npcs = G.npcs.filter((n) => n !== sc);
  for (const k of houseKeep) { k.h.householdLabel = k.label; k.h.lordOwned = k.lord; k.h.pantry = k.pantry; k.h.goods = k.goods; k.h.seeds = k.seeds; k.h.money = k.money; }
  lordH.money = lordMoney;
  G.nextId = nextId;
  G.foes = foesKeep;
  G.forestKingDeadDay = fkDead;
  G.scholarStage = 0;
  G.scholarId = -1;
  G.rumorFeed = G.rumorFeed.filter((r) => !r.t.includes('떠돌이 학자'));
  P.story = keep.story; P.arm = keep.arm; P.x = keep.x; P.y = keep.y; P.gone = keep.gone; P.form = keep.form;
  G.paused = keep.paused;
}

// 7장: 바위산 꼭대기의 숲의 왕. 늘 같은 자리에 있고, 쓰러뜨리면 고유한 "숲의 왕의 핵"이 나오며, 열흘 뒤 다시 선다
{
  const keep = { story: P.story, arm: P.arm, x: P.x, y: P.y, gone: P.gone, form: P.form, paused: G.paused, knots: G.pknots, dead: G.forestKingDeadDay, stage: G.scholarStage };
  const keepGender = P.gender;
  P.gender = 'M';
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Escape');
  G.paused = false;
  G.foes = G.foes.filter((f) => !f.forestKing);
  G.forestKingDeadDay = -99;
  ensureForestKing();
  ensureForestKing();
  const fk = forestKingOf()!;
  assert.ok(fk && fk.kind === 'tw' && fk.name === '숲의 왕', '숲의 왕이 선다');
  assert.equal(G.foes.filter((f) => f.forestKing).length, 1, '숲의 왕은 하나뿐');
  assert.deepEqual([fk.x, fk.y], FOREST_KING_ANCHOR, '바위산 꼭대기 자리에 선다');
  // 멀리 있으면 움직이지 않고, 밀려났으면 자리로 돌아간다 (우연을 쓰지 않는다)
  P.x = 60; P.y = 60;
  updateFoe(fk, 0);
  updateFoe(fk, 1);
  assert.deepEqual([fk.x, fk.y], FOREST_KING_ANCHOR, '숲의 왕은 자리를 떠나지 않는다');
  fk.x = FOREST_KING_ANCHOR[0] + 2;
  for (let t = 0; t < 4; t++) updateFoe(fk, t);
  assert.deepEqual([fk.x, fk.y], FOREST_KING_ANCHOR, '밀려나면 자리로 돌아간다');
  // 꼭대기에 올라온 주인공을 바라본다 (보이면 '발견'으로 싸움이 난다)
  P.x = FOREST_KING_ANCHOR[0];
  P.y = FOREST_KING_ANCHOR[1] - 3;
  updateFoe(fk, 0);
  assert.deepEqual(fk.facing, [0, -1], '가까이 온 주인공 쪽을 본다');
  // 주인공이 쓰러뜨리면 흔한 핵 대신 숲의 왕의 핵
  P.x = FOREST_KING_ANCHOR[0];
  P.y = FOREST_KING_ANCHOR[1] - 1;
  const cores = countItem(P.inv, FOREST_KING_CORE);
  // 숲의 왕과의 싸움은 지도 전투가 아니라 대치 전투로 넘어간다 (combat/duel.ts). 화면 대신 받은 옵션으로 판을 끝까지 돌린 셈 친다
  const cap: { opts?: DuelOptions; done?: (b: DuelBattle) => void } = {};
  setDuelView((o, _w, done) => {
    cap.opts = o;
    cap.done = done;
    return { destroy() {} };
  });
  startCombat([fk], '선제공격');
  assert.ok(!CB && duelOpen() && G.paused, '숲의 왕과는 대치 전투가 열린다');
  assert.equal(cap.opts?.fighter, 'protagonist', '남자 주인공으로 싸운다');
  const mins0 = G.mins;
  const duelB = newBattle(cap.opts!);
  duelB.clock += 10;
  duelB.over = 'win';
  cap.done!(duelB);
  setDuelView(null);
  assert.ok(!duelOpen() && !G.paused, '돌아가면 세계가 다시 돈다');
  assert.equal(G.mins - mins0, 10, '싸운 시간만큼 세계 시계가 간다');
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Enter');
  assert.equal(countItem(P.inv, FOREST_KING_CORE), cores + 1, '숲의 왕의 핵이 소지품에 들어온다');
  assert.equal(G.pknots, keep.knots, '흔한 핵은 나오지 않는다');
  assert.equal(G.forestKingDeadDay, dayOf(), '쓰러진 날을 적어 둔다');
  assert.ok(!forestKingOf(), '쓰러진 숲의 왕은 지도에서 사라진다');
  assert.equal(ITEM_NAMES[FOREST_KING_CORE], '숲의 왕의 핵', '물건 이름');
  // 학자와 거래 중이면 [목표]가 학자의 집으로 이끈다
  P.story = 'ch6';
  P.arm = { name: FRIEND_NAME, hunger: 10, stage: 1, fed: 0, bites: 3 };
  G.scholarStage = 2;
  assert.ok(scholarObjective()?.includes(SCHOLAR_HOUSE), '핵을 들고 있으면 학자의 집으로 가라는 목표');
  // 열흘이 지나야 다시 선다
  ensureForestKing(dayOf() + FOREST_KING_RESPAWN - 1);
  assert.ok(!forestKingOf(), '열흘이 안 되면 다시 서지 않는다');
  ensureForestKing(dayOf() + FOREST_KING_RESPAWN);
  assert.ok(forestKingOf(), '열흘 뒤 다시 선다');
  // 다른 사람이 쓰러뜨리면 핵은 주인공에게 오지 않고, 쓰러진 날만 적힌다
  G.forestKingDeadDay = -99;
  killFoe(forestKingOf()!, G.npcs[0]);
  assert.equal(countItem(P.inv, FOREST_KING_CORE), cores + 1, '남이 잡으면 주인공 소지품은 그대로');
  assert.equal(G.forestKingDeadDay, dayOf(), '남이 잡아도 쓰러진 날을 적는다');
  removeItem(P.inv, FOREST_KING_CORE, countItem(P.inv, FOREST_KING_CORE));
  G.foes = G.foes.filter((f) => !f.forestKing);
  G.forestKingDeadDay = keep.dead;
  G.scholarStage = keep.stage;
  P.gender = keepGender;
  P.story = keep.story; P.arm = keep.arm; P.x = keep.x; P.y = keep.y; P.gone = keep.gone; P.form = keep.form;
  G.paused = keep.paused;
}

/** (x, y) 가까운 집 밖 칸: 바깥 지도에서 건물 안이 아닌 다닐 수 있는 칸 (클라라 부모는 주인공이 집 밖에 나서야 온다) */
function outdoorSpotNear(x0: number, y0: number): [number, number] {
  for (let r = 1; r < 30; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = x0 + dx, y = y0 + dy;
    if (y < OUTDOOR_H && pass(x, y) && !indoor(x, y)) return [x, y];
  }
  throw Error('집 밖 칸이 없다');
}

// 프롤로그 이름 고정: 주인공은 미카, {친구}는 클라라(여자). 같은 이름의 다른 주민은 다른 이름으로 바뀐다
{
  const keep = { name: P.name, gender: P.gender, story: P.story };
  const f = friendOf()!;
  const other = [...G.npcs, ...G.students].find((n) => n !== f)!;
  const fKeep = { name: f.name, gender: f.gender, bond: f.bond, met: f.met, attitude: f.attitude };
  const otherName = other.name;
  other.name = FRIEND_NAME;
  setupPrologue();
  assert.equal(P.name, PROLOGUE_NAME, '프롤로그 주인공 이름은 고정');
  assert.equal(PROLOGUE_NAME, '미카', '프롤로그 주인공 이름은 미카');
  assert.equal(f.name, '클라라', '{친구}는 클라라');
  assert.equal(f.gender, 'F', '클라라는 여자');
  assert.notEqual(other.name, FRIEND_NAME, '클라라라는 이름의 다른 주민은 다른 이름으로 바뀜');
  assert.equal([...new Set([...G.npcs, ...G.students])].filter((n) => n.name === FRIEND_NAME).length, 1, '클라라는 한 명뿐');
  other.name = otherName;
  Object.assign(f, fKeep);
  Object.assign(P, keep);
}

// 대장장이 무기·방어구와 [내 정보] 장비 칸 (rules/weapons.ts): 사기, 입기·벗기, 전투 공격, 방어구, 저장, 숲의 왕 기대값
{
  const smithW = G.npcs.find((n) => n.job === '대장장이' && !n.dead)!;
  const keep = { inv: P.inv, money: G.money, story: P.story, form: P.form, gear: P.gear, body: JSON.parse(JSON.stringify(P.body)), smithMoney: smithW.home.money };
  const freshInv = () => [{ id: 'hoe', n: 1 }, { id: 'wateringCan', n: 1 }, { id: 'sickle', n: 1 }, { id: 'seed', n: 4 }];
  const fillBag = () => {
    for (const id of Object.keys(ITEM_NAMES).filter((id) => !GEAR_IDS.includes(id) && !['hoe', 'wateringCan', 'sickle', 'seed'].includes(id))) {
      if (!hasRoom(P.inv, id)) break; // 가방 20칸과 아이템 줄 빈 칸까지 채운다
      addItem(P.inv, id, 1);
    }
  };
  P.form = undefined as unknown as typeof P.form;
  if (P.story === 'ch1' || P.story === 'ch2') P.story = 'ch6' as typeof P.story;
  P.inv = freshInv();
  P.gear = undefined;
  assert.equal(GEAR_IDS.length, 11, '무기 일곱(나무 봉 포함)·방어구 넷');
  for (const id of GEAR_IDS) assert.ok(ITEM_NAMES[id] && hasItemIcon(id), `${id}는 이름과 그림이 있어야 함`);
  for (const id of GEAR_IDS) assert.ok(!describeItem(id).includes('변환'), `${id} 설명에 '변환'이 없어야 함`);

  // 사기: 돈이 모자라면 이유를 말하고 아무것도 바뀌지 않는다
  G.money = GEAR.longsword.price - 1;
  const poorW = buyGear(P, smithW, 'longsword');
  assert.ok(!poorW.ok && poorW.msg.includes('돈이 모자란다') && poorW.msg.includes(`${GEAR.longsword.price}닢`), '돈이 모자라면 값을 말하고 사지 못해야 함');
  assert.equal(countItem(P.inv, 'longsword'), 0);
  // 가방이 차면 돈을 쓰지 않는다
  G.money = 10000;
  fillBag();
  const fullW = buyGear(P, smithW, 'longsword');
  assert.ok(!fullW.ok && fullW.msg === BAG_FULL_MSG, '가방이 차면 사지 못해야 함');
  assert.equal(G.money, 10000, '가방이 차서 못 사면 돈을 쓰지 않아야 함');
  P.inv = freshInv();
  // 사면 돈은 대장장이 집으로 간다
  const smithBefore = smithW.home.money;
  const okW = buyGear(P, smithW, 'longsword');
  assert.ok(okW.ok && okW.msg.includes('[내 정보] 장비 칸'), '롱소드를 사고 장비 칸을 알려 줘야 함');
  assert.equal(G.money, 10000 - GEAR.longsword.price, '롱소드 값만큼 돈이 줄어야 함');
  assert.equal(smithW.home.money, smithBefore + GEAR.longsword.price, '값은 대장장이 집 돈이 되어야 함');
  assert.equal(countItem(P.inv, 'longsword'), 1);
  assert.ok(buyGear(P, smithW, 'longsword').msg.includes('이미'), '같은 무기는 두 번 사지 않아야 함');
  for (const id of GEAR_IDS.filter((id) => id !== 'longsword')) assert.ok(buyGear(P, smithW, id).ok, `${id}를 살 수 있어야 함`);

  // 공격: 무기 칸이 비면 단검. 가방에 있기만 한 무기는 공격이 없다
  const pF = () => mkFighter(P, 'p');
  const names = () => attacksOf(pF()).map((a) => a.n);
  assert.ok(names().includes('단검 찌르기'), '무기 칸이 비면 [단검 찌르기]');
  for (const n of ['롱소드 베기', '대검 내려치기', '창 찌르기', '손도끼 찍기', '도리깨 후려치기', '도끼 내려찍기']) assert.ok(!names().includes(n), `들지 않은 무기의 [${n}]은 없어야 함`);

  // 입기: 가방에서 빠지고 칸에 들어간다
  const usedBefore = bagUsed(P.inv);
  assert.ok(equipGear(P, 'longsword').ok, '롱소드를 들 수 있어야 함');
  assert.equal(P.gear?.weapon, 'longsword');
  assert.equal(countItem(P.inv, 'longsword'), 0, '든 무기는 가방에서 빠져야 함');
  assert.equal(bagUsed(P.inv), usedBefore - 1, '가방 한 칸이 비어야 함');
  assert.ok(names().includes('롱소드 베기') && !names().includes('단검 찌르기'), '롱소드를 들면 [롱소드 베기]만 나오고 단검 찌르기는 없어야 함');
  assert.ok(buyGear(P, smithW, 'longsword').msg.includes('이미'), '들고 있는 무기도 다시 사지 않아야 함');
  // 싸우는 중에는 바꾸지 못한다
  const inFight = equipGear(P, 'spear', true);
  assert.ok(!inFight.ok && inFight.msg.includes('싸우는 중'), '싸우는 중에는 들 수 없어야 함');
  assert.equal(unequipGear(P, 'weapon', true).ok, false, '싸우는 중에는 벗을 수 없어야 함');
  assert.equal(P.gear?.weapon, 'longsword');
  // 새 무기 셋
  const atkOf = (id: string) => { equipGear(P, id); return attacksOf(pF()); };
  assert.ok(atkOf('handAxe').some((a) => a.n === '손도끼 찍기' && a.range === 1 && a.bleed === 1), '손도끼: 1칸, 출혈 1');
  assert.equal(countItem(P.inv, 'longsword'), 1, '맞바꾼 롱소드는 가방으로 돌아와야 함');
  assert.ok(atkOf('flail').some((a) => a.n === '도리깨 후려치기' && a.range === 1 && a.stun === 0.25), '쇠도리깨: 1칸, 기절 25%');
  assert.ok(atkOf('battleAxe').some((a) => a.n === '도끼 내려찍기' && a.range === 1 && a.bleed === 2), '전투 도끼: 1칸, 출혈 2');
  assert.ok(atkOf('spear').some((a) => a.n === '창 찌르기' && a.range === 2), '창: 2칸');
  // 맞바꾸기는 가방이 차도 된다. 벗기는 가방이 차면 막힌다
  fillBag();
  assert.equal(bagUsed(P.inv), BAG_SLOTS);
  assert.ok(equipGear(P, 'longsword').ok, '가방이 차도 맞바꾸기는 되어야 함');
  assert.equal(countItem(P.inv, 'spear'), 1);
  const stuck = unequipGear(P, 'weapon');
  assert.ok(!stuck.ok && stuck.msg === BAG_FULL_MSG, '가방이 차면 벗지 않아야 함');
  assert.equal(P.gear?.weapon, 'longsword');
  P.inv = P.inv.slice(0, BAG_FIRST).concat(P.inv.slice(BAG_FIRST).filter((it) => GEAR_IDS.includes(it.id)));
  assert.ok(unequipGear(P, 'weapon').ok, '자리가 있으면 벗어야 함');
  assert.ok(P.gear?.weapon === undefined && countItem(P.inv, 'longsword') === 1, '벗은 무기는 가방으로 돌아와야 함');

  // 양손 무기와 방패
  assert.ok(equipGear(P, 'longsword').ok && equipGear(P, 'plateShield').ok, '한손 무기일 때 방패를 들 수 있어야 함');
  fillBag(); // 대검이 빠진 자리에는 롱소드가 들어가고, 방패를 넣을 데가 없다
  const noRoom = equipGear(P, 'greatsword');
  assert.ok(!noRoom.ok && P.gear?.shield === 'plateShield' && countItem(P.inv, 'greatsword') === 1, '가방이 차서 방패를 넣을 데가 없으면 대검을 들지 않아야 함');
  P.inv = P.inv.slice(0, BAG_FIRST).concat(P.inv.slice(BAG_FIRST).filter((it) => GEAR_IDS.includes(it.id)));
  assert.ok(equipGear(P, 'greatsword').ok, '대검을 들 수 있어야 함');
  assert.ok(P.gear?.shield === undefined && countItem(P.inv, 'plateShield') === 1, '대검을 들면 방패를 벗어 가방에 넣어야 함');
  const shieldBlocked = equipGear(P, 'plateShield');
  assert.ok(!shieldBlocked.ok && shieldBlocked.msg.includes('양손'), '대검을 든 채 방패를 들 수 없어야 함');
  // 양손 무기에 한 팔이면 단검, 두 팔이 없으면 물어뜯기
  assert.ok(names().includes('대검 내려치기') && names().includes('대검 휩쓸기'), '대검을 들면 내려치기·휩쓸기');
  P.body.왼팔.hp = 0;
  assert.ok(names().includes('단검 찌르기') && !names().includes('대검 내려치기'), '양손 무기에 한 팔이면 [단검 찌르기]');
  assert.equal(weaponAttacks(P, 1), null);
  P.body.오른팔.hp = 0;
  assert.ok(names().includes('물어뜯기') && !names().includes('단검 찌르기'), '두 팔이 없으면 [물어뜯기]');
  P.body = JSON.parse(JSON.stringify(keep.body));
  equipGear(P, 'longsword');
  P.body.왼팔.hp = 0;
  assert.ok(names().includes('롱소드 베기'), '한손 무기는 한 팔로도 쓴다');
  // 팔 감점은 단검처럼 무기 피해에도 들어간다 (한 팔을 잃으면 −1)
  const sword = attacksOf(pF()).find((a) => a.n === '롱소드 베기')!;
  assert.deepEqual(sword.dmg, [GEAR.longsword.attacks![0].dmg[0] - 1, GEAR.longsword.attacks![0].dmg[1] - 1], '한 팔을 잃으면 롱소드 피해도 1 줄어야 함');
  assert.deepEqual(weaponAttacks(P, 1, -20)![0].dmg, [1, 2], '감점이 커도 피해는 최소 1~2');
  P.body = JSON.parse(JSON.stringify(keep.body));

  // 방어구: 입은 것만 더한다
  const bare = pF();
  assert.deepEqual(armorBonus(P), { armor: 0, dodge: 0, moveMax: 0 }, '가방에 있기만 한 방어구는 효과가 없어야 함');
  for (const id of ['plateHelm', 'plateArmor', 'plateBoots']) assert.ok(equipGear(P, id).ok, `${id}를 입을 수 있어야 함`);
  const plated = pF();
  assert.deepEqual(armorBonus(P), { armor: 4, dodge: -10, moveMax: -1 }, '투구+흉갑+장화: 갑옷 +4, 회피 −10, 이동 −1');
  assert.equal(plated.armor, bare.armor + 4);
  assert.equal(plated.dodge, Math.max(0, bare.dodge - 10));
  assert.equal(plated.moveMax, Math.max(1, bare.moveMax - 1));
  assert.ok(equipGear(P, 'plateShield').ok);
  assert.equal(pF().dodge, Math.max(0, bare.dodge - 10) + 8, '방패를 들면 회피 +8');
  // 괴물 몸·프롤로그 1장에는 더하지 않는다
  P.form = 'twisted' as typeof P.form;
  assert.equal(mkFighter(P, 'p').armor, 2, '괴물 몸은 방어구를 더하지 않아야 함');
  P.form = undefined as unknown as typeof P.form;
  const storyKeep = P.story;
  P.story = 'ch1' as typeof P.story;
  assert.equal(mkFighter(P, 'p').armor, 2, '프롤로그 1장 장군 몸은 방어구를 더하지 않아야 함');
  P.story = storyKeep;

  // 저장: 입은 장비가 그대로. P.gear가 없는 옛 저장은 단검·맨몸
  const gearSnap = JSON.stringify(P.gear);
  saveGame();
  P.gear = undefined;
  loadGame();
  assert.equal(JSON.stringify(P.gear), gearSnap, '저장하고 불러와도 입은 장비가 그대로여야 함');
  const oldSave = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  delete oldSave.P.gear;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(oldSave));
  loadGame();
  assert.equal(P.gear, undefined, '옛 저장은 장비가 없어야 함');
  assert.ok(names().includes('단검 찌르기') && armorBonus(P).armor === 0, '옛 저장은 단검·맨몸');

  // 숲의 왕을 잡을 만한가 (기대값, 치명타·막기·기절은 빼고 셈한다)
  //   숲의 왕은 combat/ai.ts scoreAttack처럼 (평균 - 갑옷) × 명중이 가장 큰 붙어 치는 공격을 고른다.
  //   주인공이 죽는 것은 머리·몸통이 0이 될 때다. 가장 많이 맞는 몸통(무게 35/99) 쪽 기대 피해로 본다.
  const avgAfter = (dmg: [number, number], armor: number) => {
    let t = 0;
    for (let d = dmg[0]; d <= dmg[1]; d++) t += Math.max(0, d - armor);
    return t / (dmg[1] - dmg[0] + 1);
  };
  const kingF = mkFighter(makeForestKing(), 'e');
  const kingHp = makeForestKing().hp;
  const incoming = (pf: ReturnType<typeof mkFighter>) => {
    const atk = attacksOf(kingF).filter((a) => a.range === 1 && a.dmg[1] > 0)
      .sort((a, b) => avgAfter(b.dmg, pf.armor) * b.acc - avgAfter(a.dmg, pf.armor) * a.acc)[0];
    return (Math.max(0, atk.acc - pf.dodge) / 100) * avgAfter(atk.dmg, pf.armor);
  };
  const torsoShare = 35 / 99;
  const torsoHp = makeBody().몸통.max;
  const killRounds = (id: string) => Math.ceil(kingHp / Math.max(...GEAR[id].attacks!.filter((a) => !a.area).map((a) => (Math.max(0, a.acc - kingF.dodge) / 100) * avgAfter(a.dmg, kingF.armor))));
  P.inv = freshInv();
  P.gear = { weapon: 'longsword' };
  const inBare = incoming(pF());
  P.gear = { weapon: 'longsword', body: 'plateArmor' };
  const inChest = incoming(pF());
  P.gear = { weapon: 'longsword', head: 'plateHelm', body: 'plateArmor', feet: 'plateBoots', shield: 'plateShield' };
  const inFull = incoming(pF());
  const rounds = killRounds('longsword');
  const report = `롱소드 ${rounds}차례, 몸통 기대 피해 맨몸 ${(rounds * inBare * torsoShare).toFixed(1)} / 흉갑 ${(rounds * inChest * torsoShare).toFixed(1)} / 다 입음 ${(rounds * inFull * torsoShare).toFixed(1)} (몸통 ${torsoHp})`;
  assert.ok(rounds * inChest * torsoShare < torsoHp, `롱소드 + 흉갑만 입어도 버틸 만해야 함: ${report}`);
  assert.ok(rounds * inBare * torsoShare >= torsoHp * 0.8, `롱소드 + 맨몸이면 위험해야 함: ${report}`);
  assert.ok(inFull > 0, `다 입어도 숲의 왕 공격이 들어와야 함: ${report}`);
  const others: Record<string, number> = {};
  for (const id of GEAR_IDS.filter((id) => GEAR[id].attacks)) others[id] = killRounds(id);
  const daggerBest = (Math.max(0, 85 - kingF.dodge) / 100) * avgAfter([3, 5], kingF.armor);
  assert.ok(Math.ceil(kingHp / daggerBest) > 30, '단검만으로는 숲의 왕을 잡기 어려워야 함');
  console.log('대장장이 무기로 숲의 왕:', report, '· 무기별 차례', others);

  P.inv = keep.inv;
  G.money = keep.money;
  P.story = keep.story;
  P.form = keep.form;
  P.gear = keep.gear;
  P.body = keep.body;
  smithW.home.money = keep.smithMoney;
}

// 모든 부위 체력이 0인 몸을 또 때려도 멈추지 않는다 (집 난동이 쓰러진 사람을 거듭 때려 1,000일 시뮬이 멈췄다).
// 난수는 다른 경우와 똑같이 한 번만 뽑는다
{
  const body = makeBody();
  for (const [part] of PARTS) body[part].hp = 0;
  const r = hurt(body, 2);
  assert.ok(r.dead && !r.lost, '맞을 부위가 없으면 죽은 것으로 돌려줘야 함');
  assert.ok(PARTS.every(([part]) => body[part].hp === 0), '체력이 0 밑으로 내려가지 않아야 함');
}

// 공방과 의원은 제 곳간의 재료를 쓰고, 모자라면 만들거나 돌볼 수 있는 양이 줄어든다.
{
  initVillage();
  P.story = 'free';
  const smith = G.npcs.find((n) => n.job === '대장장이')!;
  const carpenter = G.npcs.find((n) => n.job === '목수 겸 수레공')!;
  const doctor = G.npcs.find((n) => n.job === '의원')!;
  const tailor = G.npcs.find((n) => n.job === '재봉사')!;
  const startStock = [
    [smith.home, { oreIron: 120, oreCoal: 360 }],
    [carpenter.home, { wood: 240 }],
    [doctor.home, { herbHenbane: 360 }],
    [tailor.home, { fiberLinen: 240 }],
  ] as const;
  for (const [home, expected] of startStock) {
    for (const [id, qty] of Object.entries(expected)) assert.equal(home.goods?.[id], qty, '새 마을의 장인 시작 재고');
  }
  assert.equal(G.artisanStockSeeded, true);

  for (const h of houses) h.money = 30;
  tailor.jailedUntil = G.mins + 1;
  smith.home.goods = { oreIron: 1, oreCopper: 1, oreTin: 1, oreCoal: 3 };
  carpenter.home.goods = { wood: 2, stone: 2, logOak: 1, logPine: 1 };
  const craft = (day: number) => stepTradeEconomy(day, 13 * 60 + 30);
  craft(1);
  assert.deepEqual(smith.home.goods, { oreCopper: 1, oreTin: 1, tool: 1 }, '철 한 개로 농기구 하나, 석탄 세 개로 정비 세 곳');
  assert.equal(smith.dailyPay, 6);
  assert.deepEqual(carpenter.home.goods, { stone: 2, logOak: 1, logPine: 1 }, '돌보다 잡목을 먼저 두 개 사용');
  assert.equal(carpenter.dailyPay, 6);
  smith.home.goods.oreCoal = 1;
  craft(2);
  assert.deepEqual(smith.home.goods, { oreTin: 1, tool: 2 }, '구리가 주석에 앞서고 남은 석탄을 사용');
  assert.equal(smith.dailyPay, 10, '석탄 정비 한 곳 뒤 손으로 한 곳을 더 정비');
  assert.deepEqual(carpenter.home.goods, { logOak: 1, logPine: 1 }, '통나무보다 돌을 먼저 사용');
  craft(3);
  assert.deepEqual(smith.home.goods, { tool: 3 }, '마지막 주석으로 농기구 제작');
  assert.equal(smith.dailyPay, 12, '석탄이 처음부터 없으면 한 곳만 정비');
  assert.deepEqual(carpenter.home.goods, {}, '잡목과 돌이 없으면 통나무 사용');
  smith.home.goods.tool = 1;
  const carpenterPay = carpenter.dailyPay!;
  craft(4);
  assert.equal(smith.home.goods.tool, 1, '광석이 없으면 재고가 세 개 미만이어도 제작하지 않는다');
  assert.equal(carpenter.dailyPay, carpenterPay + 3, '수리 재료가 없으면 한 곳만 수리');
  carpenter.home.goods = { logOak: 1, logPine: 2, logMaple: 1 };
  craft(5);
  assert.deepEqual(carpenter.home.goods, { logPine: 1, logMaple: 1 }, '통나무는 낮은 가격부터, 동가면 이름 순서');

  const patient = G.npcs.find((n) => n.home !== doctor.home)!;
  const torso = patient.body.몸통;
  torso.hp = torso.max - 4;
  doctor.home.goods = { herbHenbane: 1, herbMushroom: 2, herbPoppy: 1 };
  const clinic = (day: number) => stepTradeEconomy(day, 16 * 60);
  const doctorMoney = doctor.home.money;
  clinic(1);
  assert.equal(torso.hp, torso.max - 2, '약초를 쓰면 체력 2 회복');
  assert.equal(doctor.home.money, doctorMoney + 6, '진료 한 명과 상비약·검진 한 집');
  assert.deepEqual(doctor.home.goods, { herbMushroom: 1, herbPoppy: 1 }, '진료와 검진 모두 싼 약초를 이름 순으로 하나씩 사용');
  doctor.home.goods = {};
  clinic(2);
  assert.equal(torso.hp, torso.max - 1, '약초 없이도 체력 1 회복');
  assert.equal(doctor.home.money, doctorMoney + 9, '약초가 없으면 진료비만 받는다');
  clinic(3);
  clinic(4);
  assert.equal(doctor.home.money, doctorMoney + 12, '약초도 환자도 없으면 검진 수입이 없다');

  for (const h of houses) {
    h.money = 0;
    h.goods = {};
  }
  generalStore.goods = {};
  tailor.jailedUntil = undefined;
  tailor.home.goods = { fiberGrass: 1, fiberHemp: 1, fiberLinen: 1, fiberRamie: 1 };
  const crafted = G.econStats.craftedGoods;
  craft(6);
  assert.deepEqual(tailor.home.goods, { fiberLinen: 1, fiberRamie: 1, cloth: 1 }, '풀과 동가에서 먼저인 대마를 써 천 하나만 제작');
  assert.equal(G.econStats.craftedGoods, crafted + 1);
  tailor.home.goods = { fiberLinen: 1, cloth: 1 };
  craft(7);
  assert.deepEqual(tailor.home.goods, { fiberLinen: 1, cloth: 1 }, '섬유가 하나면 쓰지 않는다');
  assert.equal(G.econStats.craftedGoods, crafted + 1);

  const key = 'midas-deungjan-v15';
  saveGame();
  const old = JSON.parse(localStorage.getItem(key)!);
  const smithIdx = B.indexOf(smith.home);
  delete old.artisanStockSeeded;
  for (const [home] of startStock) old.houses[B.indexOf(home)].goods = {};
  old.houses[smithIdx].goods = { oreIron: 4 };
  localStorage.setItem(key, JSON.stringify(old));
  loadGame();
  assert.equal(G.artisanStockSeeded, true, '옛 저장을 보충한 표시');
  for (const [home, expected] of startStock) {
    for (const [id, qty] of Object.entries(expected)) assert.equal(home.goods?.[id], qty + (id === 'oreIron' ? 4 : 0), '옛 재고에 시작 수량을 더한다');
    home.goods = {};
  }
  saveGame();
  assert.equal(JSON.parse(localStorage.getItem(key)!).artisanStockSeeded, true);
  loadGame();
  for (const [home] of startStock) assert.deepEqual(home.goods, {}, '이미 받은 시작 재료는 다 썼어도 다시 받지 않는다');

  old.npcs = old.npcs.filter((n: { job: string }) => n.job !== carpenter.job);
  localStorage.setItem(key, JSON.stringify(old));
  loadGame();
  assert.deepEqual(carpenter.home.goods, {}, '해당 장인이 사라진 집에는 시작 재료를 주지 않는다');
}

// 경제 3단계: 장인 곳간의 재료 묶음이 열흘 몫 이하로 줄면 사는 값이 오르고(품귀 +50%, 바닥이면 급구 ×2), 장인이 대화로 알린다
{
  initVillage();
  P.story = 'free';
  const smith = G.npcs.find((n) => n.job === '대장장이')!;
  const carpenter = G.npcs.find((n) => n.job === '목수 겸 수레공')!;
  const doctor = G.npcs.find((n) => n.job === '의원')!;
  const tailor = G.npcs.find((n) => n.job === '재봉사')!;
  const farmer = G.npcs.find((n) => !JOB_MATERIALS[n.job])!;

  // 시작 재고는 묶음마다 하루 최대 사용량 × 120일이다
  for (const [job, stock] of Object.entries(ARTISAN_START_STOCK)) {
    for (const group of JOB_MATERIALS[job]) assert.equal(materialStock(stock, group), MATERIAL_DAILY_USE[group] * 120, `${job} ${group} 시작 재고`);
  }
  for (const n of [smith, carpenter, doctor, tailor]) {
    assert.deepEqual(artisanShortages(n), [], '시작 재고로는 품귀가 아니다');
    assert.equal(shortageSaleTag(n), '');
    assert.equal(withShortageLine('“어서 와.”', n), '“어서 와.”', '넉넉하면 첫마디 그대로');
  }
  assert.deepEqual(artisanShortages(farmer), [], '장인이 아니면 품귀를 말하지 않는다');

  // 단계 문턱: 0이면 급구, 열흘 몫 이하이면 품귀
  assert.equal(materialTierAt(0, 'tool'), 2);
  assert.equal(materialTierAt(1, 'tool'), 1);
  assert.equal(materialTierAt(10, 'tool'), 1);
  assert.equal(materialTierAt(11, 'tool'), 0);
  assert.equal(materialTierAt(30, 'forging'), 1);
  assert.equal(materialTierAt(31, 'forging'), 0);

  // 묶음 안의 재료는 서로 대신 쓰므로 합계로 센다
  smith.home.goods = { oreCopper: 6, oreTin: 5, oreCoal: 100 };
  assert.deepEqual(artisanShortages(smith), [], '구리·주석 합계가 열흘 몫을 넘으면 쇠광석 품귀가 아니다');
  smith.home.goods = { oreIron: 3 };
  assert.equal(shortageSaleTag(smith), ' · 쇠광석 품귀 +50%, 석탄 급구 ×2');
  const smithTalk = withShortageLine('“어서 와.”', smith);
  assert.ok(smithTalk.startsWith('“어서 와.” “') && smithTalk.includes('쇠광석이 떨어져 간다') && smithTalk.includes('석탄이 다 떨어졌어'), smithTalk);
  tailor.home.goods = {};
  assert.equal(shortageSaleTag(tailor), ' · 섬유 급구 ×2');
  tailor.home.goods = { fiberGrass: 5 };
  assert.equal(shortageSaleTag(tailor), ' · 섬유 품귀 +50%', '풀도 섬유 묶음에 든다');

  // 값은 하나씩 넘길 때의 곳간 수로 정한다: 철광석(6닢) 12개를 빈 곳간에 팔면 1개 ×2, 10개 ×1.5, 마지막 1개는 보통 값
  smith.home.goods = { oreCoal: 100 };
  smith.home.money = 10000;
  P.inv = P.inv.filter((it) => !ORE_PRICES[it.id]);
  assert.ok(addItem(P.inv, 'oreIron', 12));
  const wallet = G.money;
  const res = sellGathered(P, smith, ORE_PRICES, '광석');
  assert.ok(res.ok);
  assert.equal(G.money, wallet + 12 + 10 * 9 + 6, '모자란 만큼만 품귀 값');
  assert.equal(smith.home.money, 10000 - 108);
  assert.equal(smith.home.goods.oreIron, 12);
  assert.ok(res.msg.includes('36닢을 더 쳐 줬다'), res.msg);
  assert.equal(shortageSaleTag(smith), '', '열흘 몫을 넘기면 품귀가 풀린다');
  assert.ok(addItem(P.inv, 'oreIron', 2));
  const plain = sellGathered(P, smith, ORE_PRICES, '광석');
  assert.equal(G.money, wallet + 108 + 12, '넉넉해진 뒤에는 보통 값');
  assert.ok(!plain.msg.includes('더 쳐 줬다'));

  // 집 돈 한도는 그대로: 잡목(1닢)은 급구·품귀 모두 2닢. 3닢 있는 목수는 하나만 산다
  carpenter.home.goods = {};
  carpenter.home.money = 3;
  P.inv = P.inv.filter((it) => !CARPENTER_BUYS[it.id]);
  assert.ok(addItem(P.inv, 'wood', 5));
  const w2 = G.money;
  assert.ok(sellGathered(P, carpenter, CARPENTER_BUYS, '나무나 돌').ok);
  assert.equal(G.money, w2 + 2);
  assert.equal(carpenter.home.money, 1);
  assert.equal(countItem(P.inv, 'wood'), 4, '돈이 모자라 못 판 잡목은 가방에 남는다');
  assert.deepEqual(carpenter.home.goods, { wood: 1 });

  // 의원: 가방에 약초가 없어도 약초가 모자라면 대화가 열려 먼저 말하고, 파는 선택지는 없다
  G.mysteryEnd = 'silent';
  P.wantedLevel = 0;
  P.form = 'human';
  P.inv = P.inv.filter((it) => !HERB_PRICES[it.id]);
  doctor.home.goods = {};
  doctor.key = 'work';
  G.sel = doctor;
  P.x = doctor.x;
  P.y = doctor.y + 1;
  P.facing = [0, -1];
  const herbGoal = `supply-${doctor.id}-clinic`;
  assert.ok(!objectiveJournal().side.some((goal) => goal.id === herbGoal), '직접 듣기 전에는 약초 품귀를 목표로 띄우지 않는다');
  talk();
  assert.equal(dialogOpen(), true, '약초가 모자란 의원은 약초 없이도 대화창을 연다');
  assert.ok(objectiveJournal().side.some((goal) => goal.id === herbGoal && goal.next.includes('[약초를 판다]')));
  const docLabels = frontChoiceLabels();
  assert.ok(!docLabels.some((l) => l.startsWith('약초를 판다')), docLabels.join(' | '));
  assert.ok(docLabels.includes('다른 이야기를 한다'), '보통 대화로 넘어갈 수 있다');
  dialogKey(String(docLabels.indexOf('그만 간다') + 1));
  assert.equal(dialogOpen(), false, '그만 가면 대화창이 닫힌다');
  assert.ok(addItem(P.inv, 'herbHenbane', 2));
  talk();
  assert.ok(frontChoiceLabels().includes('약초를 판다 · 약초 급구 ×2'), frontChoiceLabels().join(' | '));
  dialogKey(String(frontChoiceLabels().indexOf('그만 간다') + 1));
  assert.equal(dialogOpen(), false);
  const savesBefore = localStorage.getItem('midas-deungjan-v15');
  saveGame();
  const savedGoals = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  assert.deepEqual(savedGoals.P.knownArtisanShortages[doctor.id], ['clinic']);
  loadGame();
  assert.ok(objectiveJournal().side.some((goal) => goal.id === herbGoal), '직접 들은 품귀가 저장에서 이어진다');
  const learnedDoctor = G.npcs.find((n) => n.id === doctor.id)!;
  learnedDoctor.home.goods = { herbHenbane: 31 };
  assert.ok(!objectiveJournal().side.some((goal) => goal.id === herbGoal), '재고가 차면 납품 목표를 숨긴다');
  delete savedGoals.P.knownArtisanShortages;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(savedGoals));
  loadGame();
  assert.ok(!objectiveJournal().side.some((goal) => goal.id === herbGoal), '옛 저장에는 모르는 품귀를 채워 넣지 않는다');
  if (savesBefore === null) localStorage.removeItem('midas-deungjan-v15');
  else localStorage.setItem('midas-deungjan-v15', savesBefore);
}

// 쓰러짐: 난동에 맞아 머리나 몸통이 0이 되면 쓰러지고, 사흘 안에 의원이 약초로 일으키지 못하면 죽는다
{
  initVillage();
  P.story = 'free';
  for (const n of G.npcs) n.trauma = 0;
  const doctor = G.npcs.find((n) => n.job === '의원')!;
  const home = houses.find((h) => h !== P.home && h !== doctor.home && !h.visitor && family(h).filter((m) => m.job !== '아이' && !m.outsider).length >= 2)!;
  const [rampager, victim] = family(home).filter((m) => m.job !== '아이' && !m.outsider);
  const roomBid = B.indexOf(home);
  for (const n of G.npcs) {
    if (n !== rampager && n !== victim && bidA[I(n.x, n.y)] === roomBid) [n.x, n.y] = innH.floors[0];
  }
  [rampager.x, rampager.y] = home.floors[0];
  [victim.x, victim.y] = home.floors[1] ?? home.floors[0];
  // 맞을 수 있는 곳은 머리·몸통뿐이고 둘 다 1이라, 한 대면 쓰러진다
  for (const [part] of PARTS) victim.body[part].hp = part === '머리' || part === '몸통' ? 1 : 0;
  const oldPath = roadPath(victim.x, victim.y, ...innH.door)!;
  assert.ok(oldPath.length > 1, '걸어갈 수 있는 기존 길이 있어야 함');
  victim.path = oldPath.slice();
  rampager.tavernSlot = undefined;
  let d = dayOf();
  const tantrumDay = (from: number) => {
    let k = from;
    crisis(rampager);
    while (breakdownOf({ ...rampager, trauma: 100 } as typeof rampager, k) !== 'tantrum') k++;
    return k;
  };
  rampager.trauma = 100;
  crisis(rampager);
  d = tantrumDay(d);
  G.mins += (d - dayOf()) * 1440;
  const rampageArrears = addChronicle({ kind: 'noStone', text: 'rampage arrears', houses: [roomBid] });
  stepHomeBreakdowns(d);
  assert.equal(G.chronicle.find((e) => e.kind === 'rampage')?.causeId, rampageArrears.id);
  assert.ok(isDowned(victim.body), '머리나 몸통이 0이 되어 쓰러져야 함');
  assert.equal(victim.downSince, d, '쓰러진 날이 적혀야 함');
  assert.ok(G.npcs.includes(victim), '쓰러졌다고 바로 죽지는 않는다');
  assert.deepEqual(victim.path, [], '쓰러지는 순간 가던 길을 버린다');
  const collapseRumor = rumors.at(-1)!;
  assert.match(collapseRumor.t, /맞고 쓰러져/);
  assert.equal(collapseRumor.houseIdx, roomBid, '전역 쓰러짐 소문에 피해자 가구를 남긴다');
  assert.equal(G.rumorFeed.find((r) => r.t === collapseRumor.t)?.houseIdx, roomBid, '피드에도 같은 가구를 남긴다');

  // 쓰러진 사람은 다시 맞지 않는다: 방에 쓰러진 사람뿐이면 아무도 맞지 않는다
  const bodyBefore = JSON.stringify(victim.body);
  rampager.trauma = 100;
  crisis(rampager);
  const d2 = tantrumDay(d + 1);
  G.mins += (d2 - dayOf()) * 1440;
  stepHomeBreakdowns(d2);
  assert.equal(JSON.stringify(victim.body), bodyBefore, '쓰러진 사람은 난동 대상이 아니다');
  // 쓰러진 사람은 난동을 부리지도 않는다
  victim.trauma = 100;
  crisis(victim);
  victim.tavernSlot = undefined;
  const rampBody = JSON.stringify(rampager.body);
  rampager.trauma = 0;
  stepHomeBreakdowns(d2);
  assert.equal(JSON.stringify(rampager.body), rampBody, '쓰러진 사람은 난동을 부리지 못한다');
  victim.trauma = 0;

  // 옛 저장이나 재계산에서 경로가 남아 있어도 두 이동 경로 모두 막힌다
  for (const part of ['왼다리', '오른다리'] as const) victim.body[part].hp = victim.body[part].max;
  victim.path = oldPath.slice();
  const downedSpot: [number, number] = [victim.x, victim.y];
  const residents = G.npcs;
  G.npcs = [victim]; // 다른 주민이 통로를 막아 테스트가 통과하지 않게 한다
  finishWalkingTurn();
  G.npcs = residents;
  assert.deepEqual([victim.x, victim.y], downedSpot, '턴 사이에 남아 있던 길을 걷지 않는다');
  stepNpc(victim, hourOf());
  assert.deepEqual([victim.x, victim.y], downedSpot, '세계 턴에서도 새 목적지로 걷지 않는다');
  assert.equal(victim.label, '쓰러져 있다');
  assert.deepEqual(victim.path, []);

  const tavernVictim = G.npcs.find((n) => n !== victim && n.home !== innH && !n.outsider &&
    !['여관 주인', '조리사', '제빵사', '아이', '현자'].includes(n.job))!;
  const tavernSpot: [number, number] = [tavernVictim.x, tavernVictim.y];
  const torsoHp = tavernVictim.body.몸통.hp;
  tavernVictim.body.몸통.hp = 0;
  tavernVictim.trauma = 100;
  crisis(tavernVictim);
  tavernVictim.tavernSlot = undefined;
  [tavernVictim.x, tavernVictim.y] = innH.floors[0];
  let tavernDay = d2;
  while (breakdownOf(tavernVictim, tavernDay) !== 'tantrum') tavernDay++;
  stepTavernVisit(tavernVictim, tavernDay);
  assert.equal(tavernVictim.tavernSlot, undefined, '쓰러진 사람은 여관 행동을 시작하지 않는다');
  assert.equal(tavernVictim.trauma, 100, '여관에서 난동을 부리지 않는다');
  tavernVictim.body.몸통.hp = torsoHp;
  tavernVictim.trauma = 0;
  [tavernVictim.x, tavernVictim.y] = tavernSpot;

  // 사흘이 차기 전에는 살아 있다
  victim.downSince = d2;
  stepDownedDeaths(d2 + DOWNED_DAYS - 1);
  assert.ok(G.npcs.includes(victim), '사흘 전에는 죽지 않는다');

  // 의원: 약초가 없으면 일으키지 못한다
  const cd = d2 + 1;
  G.mins += (cd - dayOf()) * 1440;
  doctor.trauma = 0;
  doctor.otDay = cd;
  // 의원은 의원 1층에 누운 사람만 본다 (누군가 업어 와야 한다: village/downedHelp.ts)
  doctor.home.goods = { herbHenbane: 1 };
  victim.home.money = 20;
  stepTradeEconomy(cd, 16 * 60);
  assert.ok(isDowned(victim.body), '의원 밖에 쓰러진 사람은 약초가 있어도 16시 진료에서 보지 않는다');
  [victim.x, victim.y] = workFloors(clinicH)[0];
  doctor.home.goods = {};
  stepTradeEconomy(cd, 16 * 60);
  assert.ok(isDowned(victim.body), '약초가 없으면 쓰러진 사람을 일으키지 못한다');
  assert.equal(victim.home.money, 20, '일으키지 못했으면 돈도 받지 않는다');
  // 쓰러진 사람은 일과 이름이 여관 모임으로 남아 있어도 어울리지 못한다 (일상 만남·시비 후보 모두 canSocializeNow로 거른다)
  for (const key of ['tavern', 'eve']) {
    victim.key = key;
    assert.equal(canSocializeNow(victim), false, '쓰러진 사람은 ' + key + ' 일과여도 교류 후보가 아니다');
  }
  // 약초가 있으면 쓰러진 사람부터 일으키고 약초 하나를 쓴다
  victim.path = oldPath.slice();
  victim.key = 'hurt';
  victim.plan = { key: 'hurt', zone: 'inn' };
  victim.anchor = innH.door;
  doctor.home.goods = { herbHenbane: 1 };
  stepTradeEconomy(cd, 16 * 60);
  assert.ok(!isDowned(victim.body), '약초가 있으면 일으킨다');
  assert.deepEqual([victim.body.머리.hp, victim.body.몸통.hp].sort(), [1, 2], '0이던 부위만 2로 올리고, 맞지 않은 부위는 그대로');
  assert.equal(victim.downSince, undefined, '일어나면 쓰러진 날을 지운다');
  assert.equal(doctor.home.goods.herbHenbane, undefined, '약초 하나를 쓴다');
  assert.equal(victim.home.money, 17, '약값 3닢');
  assert.deepEqual(victim.path, [], '치료 직후에는 예전 길을 이어 걷지 않는다');
  assert.equal(victim.plan, null, '치료 뒤에는 일과를 다시 잡는다');
  G.foes = [];
  stepNpc(victim, 16);
  assert.equal(victim.plan?.zone, 'bed', '일어난 주민은 현재 부상에 맞는 일과로 복귀한다');
  const healedKey = victim.key;
  victim.key = 'tavern';
  assert.equal(canSocializeNow(victim), true, '의원이 일으킨 뒤에는 다시 어울릴 수 있다');
  victim.key = healedKey;

  // 옛 저장처럼 날이 적히지 않은 쓰러진 사람은 오늘부터 센다
  const other = G.npcs.find((n) => n !== victim && n !== rampager && n !== doctor && n.job !== '아이' && n.home !== P.home)!;
  other.body.몸통.hp = 0;
  delete other.downSince;
  stepDownedDeaths(cd);
  assert.equal(other.downSince, cd, '날이 없으면 오늘부터 센다');
  saveGame();
  loadGame();
  const otherLoaded = G.npcs.find((n) => n.id === other.id)!;
  assert.equal(otherLoaded.downSince, cd, '저장하고 불러와도 쓰러진 날이 남는다');
  assert.equal(G.rumorFeed.find((r) => r.t === collapseRumor.t)?.houseIdx, roomBid, '불러온 피드에서도 쓰러짐 소문의 가구가 남는다');
  // 사흘째 결산에서 숨이 멎고 시신이 남는다
  stepDownedDeaths(cd + DOWNED_DAYS);
  assert.ok(!G.npcs.some((n) => n.id === other.id), '사흘이 지나면 죽는다');
  assert.ok(G.corpses.some((c) => c.name === other.name && c.cause === '쓰러진 채 일어나지 못하고'), '시신이 남는다');

  const deathRumor = rumors.at(-1)!;
  const deathFeed = G.rumorFeed.at(-1)!;
  const deathHouse = B.indexOf(otherLoaded.home);
  assert.match(deathRumor.t, /끝내 일어나지 못했대/);
  assert.equal(deathRumor.houseIdx, deathHouse, '전역 사망 소문에 피해자 가구를 남긴다');
  assert.equal(deathFeed.houseIdx, deathHouse, '피드에도 같은 가구를 남긴다');

  G.chronicle = [];
  G.chronicleArchive = [];
  G.rumorFeed = [deathFeed];
  rumors.splice(0, rumors.length, deathRumor);
  const kinSpeaker = { ...otherLoaded, home: B[deathHouse] };
  const neighbor = G.npcs.find((n) => n.home !== kinSpeaker.home)!;
  assert.equal(rumorForNpc(kinSpeaker), null, '식구는 자기 집 사망 소문을 고르지 않는다');
  assert.equal(rumorForNpc(neighbor)?.feed, deathFeed, '다른 집은 사망 소문을 전할 수 있다');
  assert.ok(!villageBriefingText('inn', kinSpeaker).includes(deathRumor.t), '여관 브리핑에서도 화자의 집 소문을 뺀다');
  assert.ok(villageBriefingText('board').includes(deathRumor.t), '공개 안내판에는 소문이 나온다');

  for (let i = 0; i < 48; i++) {
    emitWitnessedRumor({ x: 0, y: 0, topic: 'other', t: `멀리서 난 마을 소식 ${i}` });
  }
  assert.ok(!G.rumorFeed.includes(deathFeed));
  assert.equal(rumorForNpc(kinSpeaker), null, '피드에서 밀린 뒤에도 식구는 자기 집 소문을 고르지 않는다');
  assert.equal(rumorForNpc(neighbor)?.fallback, deathRumor, '다른 집은 피드에서 밀린 소문도 전할 수 있다');

  const oldRumor = { t: '우물가로 새 나무통이 들어왔다더라.', day: dayOf() };
  rumors.push(oldRumor); // 가구 정보가 없는 옛 v15 저장 소문
  saveGame();
  loadGame();
  assert.ok(rumors.some((r) => r.t === deathRumor.t && r.houseIdx === deathHouse), '저장 후에도 소문에 가구가 남는다');
  assert.deepEqual(rumorForNpc({ ...kinSpeaker, home: B[deathHouse] })?.fallback, oldRumor, '불러온 뒤에도 자기 집 소문은 걸러지고 옛 소문은 읽을 수 있다');
}

// NPC끼리 이야기할 때 서로 마주보고 잠깐 선다 (units/chat.ts)
{
  initVillage();
  P.story = 'free';
  G.foes = [];
  G.corpses = [];
  const [a, b] = G.npcs.filter((n) => n.job !== '아이' && n.job !== '농부' && !n.outsider && !n.home.visitor).slice(0, 2);
  let spot: [number, number] | undefined;
  for (let y = 90; y < 160 && !spot; y++) {
    for (let x = 110; x < 190 && !spot; x++) {
      if ([-1, 0, 1, 2].every((dx) => pass(x + dx, y) && bidA[I(x + dx, y)] < 0)) spot = [x, y];
    }
  }
  assert.ok(spot, '바깥에 빈 칸 넷이 나란한 곳이 있어야 함');
  const [sx, sy] = spot!;
  [a.x, a.y] = [sx, sy];
  [b.x, b.y] = [sx + 2, sy];
  startChat(a, b);
  assert.deepEqual(a.facing, [1, 0], '왼쪽 사람은 오른쪽을 본다');
  assert.deepEqual(b.facing, [-1, 0], '오른쪽 사람은 왼쪽을 본다');
  assert.equal(a.chat?.withId, b.id);
  assert.deepEqual(a.chat?.spot, [sx + 1, sy], '말을 건 쪽은 상대 바로 옆칸을 고른다');

  // 이야기하는 동안은 가던 길이 있어도 원래 길로 걷지 않고, 상대 옆칸으로 붙은 뒤 제자리에 선다
  a.path = [I(sx - 1, sy)];
  stepNpc(a, hourOf());
  assert.deepEqual([a.x, a.y], [sx + 1, sy], '상대 바로 왼쪽 칸으로 와서 선다');
  assert.equal(a.chat?.spot, undefined, '도착하면 자리 표시를 지운다');
  assert.deepEqual(a.facing, [1, 0], '도착 뒤에도 오른쪽 상대를 본다');
  a.facing = [-1, 0];
  stepNpc(a, hourOf());
  assert.deepEqual([a.x, a.y], [sx + 1, sy], '도착한 뒤에는 제자리에 선다');
  assert.deepEqual(a.facing, [1, 0], '다시 상대 쪽을 본다');
  assert.ok(a.path.length > 0, '가던 길은 그대로 남는다');

  // 시간이 다 되면 끝난다
  G.mins += CHAT_MINS;
  assert.equal(holdChat(a), false, '시간이 지나면 이야기가 끝난다');
  assert.equal(a.chat, undefined);

  // 상대가 멀어지면 끝난다
  startChat(a, b);
  b.x = sx + 10;
  assert.equal(holdChat(a), false, '상대가 멀어지면 끝난다');
  assert.equal(a.chat, undefined);
  // 위아래로 서 있으면 대화 밖 faceToward는 4방향 그대로, 대화 중엔 오른쪽 빈칸으로 붙어 좌우([±1,0])로만 마주본다
  [a.x, a.y] = [sx, sy];
  [b.x, b.y] = [sx, sy + 1];
  faceToward(a, b);
  faceToward(b, a);
  assert.deepEqual(a.facing, [0, 1], '대화 밖 faceToward는 위아래 4방향 그대로');
  assert.deepEqual(b.facing, [0, -1]);
  startChat(a, b);
  assert.deepEqual(a.chat?.spot, [sx + 1, sy + 1], '같은 x이면 오른쪽 빈칸부터 고른다');
  assert.deepEqual(a.facing, [-1, 0], '대화 중에는 좌우([±1,0])로만 마주본다');
  assert.deepEqual(b.facing, [1, 0]);

  // 평소 만남: 쉬는 중이면 멈춰 서고, 밭일 중인 사람이 있으면 서로 돌아본다
  delete a.chat;
  delete b.chat;
  [b.x, b.y] = [sx + 2, sy];
  a.key = 'rest';
  b.key = 'tavern';
  meetChat(a, b);
  assert.equal(a.chat?.withId, b.id, '둘 다 쉬는 중(여관 모임 포함)이면 멈춰 선다');
  assert.equal(b.chat?.withId, a.id);
  const [first, second] = [a, b].sort((left, right) => left.id - right.id);
  const bubblesAt = (ms: number) => [first, second].map((n) => npcBubbleOf(n, G.mins, ms));
  const dots = { kind: 'emotion', emotion: 'dots', tag: undefined };
  assert.deepEqual(bubblesAt(0), [dots, null], '두 주민 중 한 사람에게만 대화 그림을 띄운다');
  assert.deepEqual(bubblesAt(999), [dots, null]);
  assert.deepEqual(bubblesAt(1000), [null, dots], '현실 1초마다 화자를 바꾸며 평소 여관 음표도 숨긴다');
  assert.deepEqual(bubblesAt(2000), [dots, null]);
  const urgent = [
    [{ ...first, body: { ...first.body, 머리: { ...first.body.머리, hp: 0 } } }, 'ko'],
    [{ ...first, alarm: 'foe' as const }, 'shock'],
    [{ ...first, key: 'flee2' }, 'fear'],
    [{ ...first, key: 'fight' }, 'angry'],
  ] as const;
  for (const [npc, emotion] of urgent) {
    const bubble = npcBubbleOf(npc, G.mins, 0);
    assert.equal(bubble?.kind === 'emotion' && bubble.emotion, emotion, '급한 감정이 대화 그림보다 먼저 보인다');
  }
  delete a.chat;
  delete b.chat;
  assert.equal(npcBubbleOf(b, G.mins, 1000)?.kind, 'emotion', '대화가 끝나면 평소 그림을 보여 준다');
  a.facing = [-1, 0];
  b.facing = [1, 0];
  b.key = 'f1';
  meetChat(a, b);
  assert.equal(a.chat, undefined, '상대가 밭일 중이면 일상 만남에서 멈추지 않는다');
  assert.equal(b.chat, undefined);
  assert.deepEqual(a.facing, [1, 0], '서로 한 번 돌아본다');
  assert.deepEqual(b.facing, [-1, 0]);
}

// 이야기 중 이동과 상대 맞추기 (units/chat.ts): 턴 사이 걸음(walkTick)과 세계 턴(stepNpc)이 같은 판정(chatPartner)으로 멈추고,
// 끝나면 가던 길을 잇는다. 이야기는 두 사람이 서로를 상대할 때만 성립하고, 앞선 일(잠 등)이 턴을 가져가면 끝난다
{
  initVillage();
  P.story = 'free';
  G.foes = [];
  G.corpses = [];
  const day = G.mins - (G.mins % 1440);
  G.mins = day + 12 * 60;
  const pickable = G.npcs.filter((n) => n.job !== '아이' && n.job !== '농부' && !n.outsider && !n.home.visitor && !n.follow && !n.chaseP && !n.watch && !n.plead);
  const [a, b, c] = pickable;
  let spot: [number, number] | undefined;
  for (let y = 90; y < 160 && !spot; y++) {
    for (let x = 110; x < 190 && !spot; x++) {
      if ([0, 1, 2, 3, 4, 5, 6].every((dx) => pass(x + dx, y) && bidA[I(x + dx, y)] < 0)) spot = [x, y];
    }
  }
  assert.ok(spot, '바깥에 빈 칸 일곱이 나란한 곳이 있어야 함');
  const [sx, sy] = spot!;
  const residents = G.npcs;
  G.npcs = [a, b, c]; // 다른 주민이 길을 막아 테스트가 통과하지 않게 한다
  for (const n of G.npcs) { n.key = 'rest'; delete n.chat; n.path = []; }
  [a.x, a.y] = [sx + 3, sy];
  [b.x, b.y] = [sx + 4, sy];
  [c.x, c.y] = [sx + 5, sy];

  // 턴 사이에도 이야기하는 동안은 가던 길(세 칸)을 남겨 둔 채 서 있는다
  startChat(a, b);
  a.path = [I(sx + 2, sy), I(sx + 1, sy), I(sx, sy)];
  finishWalkingTurn();
  assert.deepEqual([a.x, a.y], [sx + 3, sy], '이야기하는 동안 턴 사이 걸음도 멈춘다');
  assert.equal(a.path.length, 3, '가던 길은 그대로 남는다');
  stepNpc(a, hourOf());
  assert.deepEqual([a.x, a.y], [sx + 3, sy], '세계 턴에서도 제자리');
  assert.equal(a.chat?.withId, b.id, '평소 일과 자리에서는 이야기가 이어진다');

  // A와 B가 이야기하던 중 A와 C의 사건이 시작되면 B는 풀려 가던 길을 간다
  [b.x, b.y] = [sx + 5, sy];
  [c.x, c.y] = [sx + 4, sy];
  // 이 시각 a의 실제 일과는 일이라 stepNpc가 overdue를 남겼다. 여기서는 상대 바꾸기만 보므로 쉬는 시간으로 맞춘다
  delete a.overdue;
  startChat(a, c);
  assert.equal(a.chat?.withId, c.id);
  assert.equal(b.chat, undefined, '새 이야기를 시작하면 옛 상대의 이야기도 풀린다');
  b.chat = { withId: a.id, until: G.mins + CHAT_MINS }; // 옛 저장처럼 한쪽만 남은 기록
  assert.equal(chatPartner(b), undefined, '상대가 다른 사람과 이야기하면 성립하지 않는다');
  assert.equal(holdChat(b), false);
  b.chat = { withId: a.id, until: G.mins + CHAT_MINS };
  b.path = [I(sx + 6, sy), I(sx + 5, sy)];
  finishWalkingTurn();
  assert.deepEqual([b.x, b.y], [sx + 6, sy], 'B는 혼자 멈춰 서 있지 않는다');
  assert.deepEqual([a.x, a.y], [sx + 3, sy], 'A는 C와 이야기하는 동안 그대로 선다');

  // 이미 이야기하는 사람은 새 일상 만남에 끼지 않는다
  for (const n of G.npcs) for (const o of G.npcs) if (n !== o) ensureNpcRel(n, o.id, o.name).score = 50;
  [b.x, b.y] = [sx + 5, sy];
  for (let seed = 1; seed <= 10; seed++) {
    startChat(a, c);
    for (const n of G.npcs) for (const o of G.npcs) if (n !== o) ensureNpcRel(n, o.id, o.name).lastMins = -9999;
    seedEvents(seed);
    stepNpcSocial(G.mins % 1440); // 하루 안의 분을 받는다
    assert.equal(a.chat?.withId, c.id, '이야기하는 A는 새 만남에 끌려가지 않는다');
    assert.equal(c.chat?.withId, a.id);
    assert.notEqual(ensureNpcRel(b, a.id, a.name).lastMins, G.mins, 'B와 이야기 중인 A의 만남이 생기지 않는다');
    assert.notEqual(ensureNpcRel(b, c.id, c.name).lastMins, G.mins, 'B와 이야기 중인 C의 만남이 생기지 않는다');
  }
  assert.ok(inChat(a) && inChat(c) && !inChat(b));

  // 이야기가 끝나면 가던 길을 이어 걷는다
  G.mins += CHAT_MINS;
  finishWalkingTurn();
  assert.ok(a.x < sx + 3, '이야기가 끝나면 남겨 둔 길을 이어 간다');

  // 쓰러지면 하던 이야기가 끝나고 상대도 풀린다
  [a.x, a.y] = [sx + 3, sy];
  a.path = [];
  startChat(a, c);
  const torso = c.body.몸통.hp;
  c.body.몸통.hp = 0;
  assert.equal(chatPartner(a), undefined, '상대가 쓰러지면 이야기는 성립하지 않는다');
  stepNpc(c, hourOf());
  assert.equal(c.chat, undefined, '쓰러진 사람의 이야기는 끝난다');
  assert.equal(a.chat, undefined, '상대도 풀린다');
  c.body.몸통.hp = torso;

  // 잠처럼 평소 일과보다 앞선 일이 턴을 가져가면 이야기가 끝난다
  const sleeper = pickable.find((n) => plan(n, 23).key === 'sleep');
  assert.ok(sleeper, '밤 11시에 자는 주민이 있어야 함');
  const mate = pickable.find((n) => n !== sleeper)!;
  G.npcs = [sleeper!, mate];
  G.mins = day + 23 * 60;
  [sleeper!.x, sleeper!.y] = [sx + 3, sy];
  [mate.x, mate.y] = [sx + 4, sy];
  startChat(sleeper!, mate);
  stepNpc(sleeper!, 23);
  assert.equal(sleeper!.chat, undefined, '잠자리로 가는 턴에는 이야기를 끝낸다');
  assert.equal(mate.chat, undefined, '상대도 풀려 혼자 서 있지 않는다');
  G.npcs = residents;
}

// 밭일 중인 주민은 말풍선을 주고받으며 이동한다. 멈춰서 하는 대화는 끊기면 말풍선도 닫힌다.
{
  initVillage();
  P.story = 'free';
  P.gone = true;
  G.foes = [];
  G.corpses = [];
  const dayStart = G.mins - (G.mins % 1440);
  // 1) 일하는 사람 둘이 점심때 만나 말풍선을 주고받으면 둘 다 20분 멈추고, 끝나면 다시 걷는다
  ensureLifeRecords();
  const workers = G.npcs.filter((n) => !n.outsider && !n.home.visitor && !n.follow && !n.chaseP && !n.watch && !n.plead && !n.roadRole && !['아이', '현자', '학생', '농부'].includes(n.job) && plan(n, 11).key !== 'sleep' && !!n.life);
  assert.ok(workers.length >= 2);
  const [w1, w2] = [workers[0], workers[1]];
  const blockers = G.npcs.filter((n) => n !== w1 && n !== w2 && n.job !== '아이');
  const [blocker1, blocker2] = [blockers[0], blockers[1]];
  let openSpot: [number, number] | undefined;
  for (let y = 90; y < 160 && !openSpot; y++) {
    for (let x = 110; x < 190 && !openSpot; x++) {
      const ok = [-1, 0, 1, 2, 3].every((dx) => [-1, 0, 1].every((dy) => pass(x + dx, y + dy) && bidA[I(x + dx, y + dy)] < 0 && insideTownWalls(x + dx, y + dy)));
      if (ok) openSpot = [x, y];
    }
  }
  assert.ok(openSpot);
  const [ox, oy] = openSpot!;
  const keepNpcs = G.npcs;
  G.npcs = [w1, w2];
  G.mins = dayStart + 11 * 60; // 11:00 (20분 슬롯 · stepNpcSocial 일하는 중 만남 가능)
  for (const w of [w1, w2]) {
    delete w.chat;
    delete w.speech;
    delete w.chatterToday;
    w.key = 'work';
    w.plan = { key: 'work', label: '일과', zone: 'home' };
    w.path = [];
    w.carry = null;
  }
  [w1.x, w1.y] = [ox, oy];
  [w2.x, w2.y] = [ox + 2, oy + 1]; // 2칸 대각선 (y도 다름)
  for (let s = 1; s <= 30 && !w1.chat; s++) {
    seedEvents(s);
    ensureNpcRel(w1, w2.id, w2.name).score = 80;
    ensureNpcRel(w1, w2.id, w2.name).lastMins = -9999;
    ensureNpcRel(w2, w1.id, w1.name).lastMins = -9999;
    stepNpcSocial(11 * 60);
  }
  assert.ok(w1.chat && w2.chat, '일하는 중이어도 일상 만남에서 둘 다 chat 상태가 되어야 함');
  assert.ok(w1.speech && w2.speech && w2.speech.at === G.mins + 10 && w2.speech.until === w2.speech.at + 10, '일하는 사람 말풍선은 첫 말 10분 + 답 10분(replyAt + 10)이어야 함');
  assert.equal(w1.chat!.until, G.mins + 20, '일하는 사람 대화 멈춤 시간은 20분이어야 함');
  assert.equal(w2.chat!.until, G.mins + 20);
  assert.deepEqual(w1.chat!.spot, [ox + 1, oy + 1], '먼저 말을 건 w1이 w2 바로 옆(x-1, 같은 y)을 목표로 잡아야 함');

  // 대화 중 facing이 끝날 때까지 좌우로 고정되고 한 번도 안 바뀌며, 도착 뒤에는 걷지 않는다
  const f1Init = [...w1.facing!];
  const f2Init = [...w2.facing!];
  assert.deepEqual(f1Init, [1, 0]);
  assert.deepEqual(f2Init, [-1, 0]);
  const originalPath = [I(ox - 1, oy), I(ox - 1, oy + 1)];
  w1.path = [...originalPath];
  for (let i = 0; i < 6; i++) {
    finishWalkingTurn();
    stepNpc(w1, hourOf());
    stepNpc(w2, hourOf());
    assert.deepEqual(w1.facing, f1Init, '대화 중 w1 facing이 한 번도 안 바뀌어야 함');
    assert.deepEqual(w2.facing, f2Init, '대화 중 w2 facing이 한 번도 안 바뀌어야 함');
  }
  assert.deepEqual([w1.x, w1.y], [ox + 1, oy + 1], '말을 건 w1이 w2 바로 왼쪽 옆칸에 도착해 서야 함');
  assert.deepEqual([w2.x, w2.y], [ox + 2, oy + 1], '듣는 w2는 제자리에 서 있어야 함');
  assert.equal(w1.chat?.spot, undefined, '도착 후 spot은 비어야 함');
  assert.deepEqual(w1.path.slice(-2), originalPath, '원래 가던 길은 남겨 둔다');
  const resume = w1.path[0];
  const resumeX = resume % W, resumeY = (resume / W) | 0;
  assert.equal(cheb(w1, { x: resumeX, y: resumeY }), 1, '첫 걸음은 대화 자리 바로 옆이어야 함');
  assert.ok(canStep(w1.x, w1.y, resumeX, resumeY), '원래 길까지 걸어서 잇는다');

  // 20분 말풍선이 끝날 때까지 이어지고, 끝나면 둘 다 다시 걷는다
  G.mins += 18; // 총 18분 경과 (아직 20분 전)
  stepNpc(w1, hourOf());
  stepNpc(w2, hourOf());
  assert.ok(w1.chat && w2.chat, '20분 전에는 대화가 계속 이어져야 함');
  assert.deepEqual(w1.facing, f1Init);
  assert.deepEqual(w2.facing, f2Init);
  G.mins += 4; // 20분 초과 → 대화 종료
  stepNpc(w1, hourOf());
  stepNpc(w2, hourOf());
  assert.equal(w1.chat, undefined, '20분 말풍선이 끝나면 대화가 끝나야 함');
  assert.equal(w2.chat, undefined);
  w2.path = [I(ox + 3, oy + 1), I(ox + 3, oy)];
  finishWalkingTurn();
  assert.notDeepEqual([w1.x, w1.y], [ox + 1, oy + 1], '대화가 끝나면 w1이 남겨 둔 원래 길로 다시 걸어야 함');
  assert.notDeepEqual([w2.x, w2.y], [ox + 2, oy + 1], '대화가 끝나면 w2도 다시 걸어야 함');

  // 1-b) 쉬는 사람끼리(rest · tavern) 만나면 첫 말 10분 + 답 30분 = 40분 멈춘다
  const d1 = G.mins - (G.mins % 1440) + 1440;
  G.mins = d1 + 12 * 60;
  [w1.x, w1.y] = [ox + 1, oy];
  [w2.x, w2.y] = [ox + 2, oy];
  for (const w of [w1, w2]) { delete w.chat; delete w.speech; delete w.chatterToday; delete w.overdue; w.path = []; }
  w1.key = 'rest';
  w2.key = 'tavern';
  for (let s = 1; s <= 30 && !w1.chat; s++) {
    seedEvents(s);
    ensureNpcRel(w1, w2.id, w2.name).score = 80;
    ensureNpcRel(w1, w2.id, w2.name).lastMins = -9999;
    ensureNpcRel(w2, w1.id, w1.name).lastMins = -9999;
    stepNpcSocial(12 * 60);
  }
  assert.ok(w1.chat && w2.chat);
  assert.equal(w2.speech?.until, w2.speech!.at! + 30, '쉬는 사람끼리는 답 말풍선이 30분 남아야 함');
  assert.equal(w1.chat!.until, G.mins + 40, '쉬는 사람끼리는 40분 멈춰야 함');
  assert.equal(w2.chat!.until, G.mins + 40);
  G.mins += 38;
  stepNpc(w1, 12);
  stepNpc(w2, 12);
  assert.ok(w1.chat && w2.chat, '쉬는 사람끼리는 38분에도 대화가 이어져야 함');
  G.mins += 4;
  stepNpc(w1, 12);
  stepNpc(w2, 12);
  assert.equal(w1.chat, undefined, '40분이 지나면 쉬는 사람 대화도 끝난다');

  // 1-c) 한쪽만 일하는 중(rest · work)이어도 20분(replyAt + 10)만 멈춘다
  const d2 = d1 + 1440;
  G.mins = d2 + 12 * 60;
  for (const w of [w1, w2]) { delete w.chat; delete w.speech; delete w.chatterToday; delete w.overdue; w.path = []; }
  w1.key = 'rest';
  w2.key = 'work';
  for (let s = 1; s <= 30 && !w1.chat; s++) {
    seedEvents(s);
    ensureNpcRel(w1, w2.id, w2.name).score = 80;
    ensureNpcRel(w1, w2.id, w2.name).lastMins = -9999;
    ensureNpcRel(w2, w1.id, w1.name).lastMins = -9999;
    stepNpcSocial(12 * 60);
  }
  assert.ok(w1.chat && w2.chat);
  assert.equal(w2.speech?.until, w2.speech!.at! + 10, '한쪽만 일하는 중이어도 답 말풍선은 replyAt + 10이어야 함');
  assert.equal(w1.chat!.until, G.mins + 20, '한쪽만 일하는 중이어도 20분만 멈춰야 함');
  assert.equal(w2.chat!.until, G.mins + 20);
  endChat(w1);

  // 1-d) 오후 밭일 중인 농부가 먼저 말을 걸면 둘 다 경로를 잇고 20분 동안 번갈아 말한다
  const farmer = keepNpcs.find((n) => n.job === '농부' && !n.outsider && !n.home.visitor)!;
  assert.ok(farmer);
  G.npcs = [farmer, w2];
  G.mins = d2 + 17 * 60;
  [farmer.x, farmer.y] = [ox + 1, oy];
  [w2.x, w2.y] = [ox + 2, oy + 1];
  farmer.key = 'f2';
  w2.key = 'work';
  delete farmer.chat;
  delete farmer.speech;
  delete farmer.chatterToday;
  delete w2.chatterToday;
  farmer.path = [I(ox, oy), I(ox - 1, oy)];
  w2.path = [I(ox + 3, oy + 1), I(ox + 3, oy)];
  for (let s = 1; s <= 30 && !farmer.speech; s++) {
    seedEvents(s);
    ensureNpcRel(farmer, w2.id, w2.name).score = 80;
    stepNpcSocial(17 * 60);
  }
  assert.equal(farmer.chat, undefined);
  assert.equal(w2.chat, undefined);
  assert.deepEqual(farmer.facing, [1, 1]);
  assert.deepEqual(w2.facing, [-1, -1]);
  assert.equal(farmer.speech?.until, G.mins + 10);
  assert.equal(w2.speech?.at, G.mins + 10);
  assert.equal(w2.speech?.until, G.mins + 20);
  const dots = { kind: 'emotion', emotion: 'dots', tag: undefined };
  assert.deepEqual(npcBubbleOf(farmer, G.mins), dots);
  assert.notDeepEqual(npcBubbleOf(w2, G.mins), dots);
  finishWalkingTurn();
  assert.deepEqual([farmer.x, farmer.y], [ox, oy], '농부가 말하는 중에도 가던 경로를 걷는다');
  assert.deepEqual([w2.x, w2.y], [ox + 3, oy + 1], '대화 상대도 가던 경로를 걷는다');
  G.mins += 10;
  assert.notDeepEqual(npcBubbleOf(farmer, G.mins), dots);
  assert.deepEqual(npcBubbleOf(w2, G.mins), dots);
  G.mins += 10;
  assert.notDeepEqual(npcBubbleOf(w2, G.mins), dots);

  // 2) 양옆이 막히면 지금 자리에서 그대로 대화한다
  G.npcs = [w1, w2, blocker1, blocker2];
  [w1.x, w1.y] = [ox + 1, oy - 1];
  [w2.x, w2.y] = [ox + 1, oy];
  [blocker1.x, blocker1.y] = [ox, oy];
  [blocker2.x, blocker2.y] = [ox + 2, oy];
  for (const n of G.npcs) { delete n.chat; n.path = []; }
  w1.facing = [-1, 0];
  w2.facing = [1, 0];
  startChat(w1, w2);
  assert.equal(w1.chat?.spot, undefined, '양옆(x±1)이 막혔으면 그 자리에서 그대로 해야 함');
  assert.deepEqual(w1.facing, [-1, 0], '같은 x이면 지난 좌우를 유지해야 함');
  assert.deepEqual(w2.facing, [1, 0]);
  stepNpc(w1, hourOf());
  assert.deepEqual([w1.x, w1.y], [ox + 1, oy - 1], '양옆 막힘 시 제자리에서 대화');
  assert.deepEqual(w1.facing, [-1, 0], '대화 중 facing 유지');

  // 3) endChat으로 끊기면 두 사람의 대화 말풍선도 닫히고, alarm 말풍선은 닫히지 않는다
  G.npcs = [w1, w2];
  for (const w of [w1, w2]) delete w.overdue; // 앞 단계 stepNpc가 남긴 '일하러 갈 사람' 표시를 지운다 (여기서는 말풍선 닫기만 본다)
  w1.speech = { kind: 'chatter', text: '안녕', at: G.mins, until: G.mins + 40 };
  w2.speech = { kind: 'chatter', text: '잘 지냈어', at: G.mins + 10, until: G.mins + 40 };
  startChat(w1, w2, 40);
  assert.ok(w1.speech && w2.speech);
  endChat(w1);
  assert.equal(w1.chat, undefined);
  assert.equal(w2.chat, undefined);
  assert.equal(w1.speech, undefined, 'endChat 시 대화 말풍선이 닫혀야 함');
  assert.equal(w2.speech, undefined, '상대방의 대화 말풍선도 함께 닫혀야 함');

  // 비명(alarm) 말풍선은 endChat이 닫지 않아야 함
  startChat(w1, w2, 30);
  w1.speech = { kind: 'alarm', text: '도망쳐!', at: G.mins, until: G.mins + 30 };
  w2.speech = { kind: 'event', text: '무슨 일이야?', until: G.mins + 30 };
  endChat(w1);
  assert.equal(w1.speech?.kind, 'alarm', '대화 말풍선이 아닌 alarm은 유지되어야 함');
  assert.equal(w2.speech, undefined, 'event 대화 말풍선은 닫혀야 함');

  // 4) 사건 대화(socialDrama): leakSecretToNpc 및 앙갚음(confront) 대화가 일하던 사람도 옆칸 좌우로 멈춰 세우고 말풍선 길이(30분)만큼 이어지며 endChat 시 말풍선 닫힘
  [w1.x, w1.y] = [ox, oy];
  [w2.x, w2.y] = [ox + 2, oy + 1];
  delete w1.speech;
  delete w2.speech;
  ensureLifeRecords();
  leakSecretToNpc(w1, w2, { id: 1, houseIdx: 0, kind: 'theftRing', culpritId: 999999, culpritName: '제삼자', day: 1, clues: [], status: 'active', fedMeat: 0, starveNights: 0 }, '마을 길목');
  assert.equal(w1.chat?.withId, w2.id, '사건 대화도 일하던 사람끼리 chat 시작');
  assert.deepEqual(w1.chat?.spot, [ox + 1, oy + 1], '사건 대화도 옆칸으로 붙는다');
  assert.deepEqual(w1.facing, [1, 0]);
  assert.deepEqual(w2.facing, [-1, 0]);
  endChat(w1);

  [w1.x, w1.y] = [ox, oy];
  [w2.x, w2.y] = [ox + 1, oy];
  delete w1.speech;
  delete w2.speech;
  w1.lastConflictDay = -1;
  w2.lastConflictDay = -1;
  const tie1 = { targetId: w2.id, name: w2.name, kind: '원수' as const, note: '테스트' };
  const tie2 = { targetId: w1.id, name: w1.name, kind: '원수' as const, note: '테스트' };
  w1.life!.ties.push(tie1);
  w2.life!.ties.push(tie2);
  w1.key = 'work';
  w2.key = 'work';
  w1.injuredUntil = 0;
  w2.injuredUntil = 0;
  w1.confront = { targetId: w2.id, why: 'revenge', hops: 0, until: G.mins + 60 };
  stepNpc(w1, 11);
  assert.equal(w1.chat?.withId, w2.id, '앙갚음 사건 대화도 멈춰 서서 시작');
  assert.equal(w1.chat!.until, G.mins + 30, '사건 대화 멈춤 시간이 말풍선 길이(30분)와 같아야 함');
  assert.ok(w1.speech && w2.speech, '사건 대화 말풍선이 둘 다 떠야 함');
  endChat(w1);
  assert.equal(w1.speech, undefined, '사건 대화 endChat 시 양쪽 말풍선도 함께 닫혀야 함');
  assert.equal(w2.speech, undefined);
  w1.life!.ties = w1.life!.ties.filter((t) => t !== tie1);
  w2.life!.ties = w2.life!.ties.filter((t) => t !== tie2);

  G.npcs = keepNpcs;
  P.gone = false;
}


// 귀가 중 주인공이 길을 막으면 목적지를 유지해 우회하거나, 다른 길이 없는 문을 지나간다.
{
  initVillage();
  P.story = 'free';
  G.foes = [];
  const resident = G.npcs.find((n) => n.home.warp && plan(n, 23).key === 'sleep')!;
  assert.ok(resident, '워프 집으로 귀가하는 주민이 있어야 함');
  G.npcs = [resident];
  G.mins = dayOf() * 1440 + 23 * 60;
  resident.plan = { key: 'sleep', zone: 'bed' };
  resident.key = 'goSleep';

  const at = (x: number, y: number): Pos => [30 + x, 30 + y];
  const before = new Map<number, number>();
  for (let y = 1; y <= 5; y++) for (let x = 0; x <= 6; x++) {
    const cell = I(...at(x, y));
    before.set(cell, tile[cell]);
    tile[cell] = WALL;
  }
  for (let x = 1; x <= 5; x++) {
    tile[I(...at(x, 2))] = SOIL;
    tile[I(...at(x, 4))] = SOIL;
  }
  tile[I(...at(1, 3))] = SOIL;
  tile[I(...at(5, 3))] = SOIL;

  const streetEnd = at(5, 2);
  [resident.x, resident.y] = at(1, 2);
  [P.x, P.y] = at(2, 2);
  resident.anchor = streetEnd;
  resident.path = roadPath(resident.x, resident.y, ...streetEnd)!;
  assert.equal(resident.path[0], I(P.x, P.y), '원래 귀가 경로에 주인공이 서 있다');
  stepNpc(resident, 23);
  assert.deepEqual([resident.x, resident.y], at(1, 2), '한 박자는 길이 열리기를 기다린다');
  const blocked = I(P.x, P.y);
  for (let i = 0; i < 12 && resident.path.length; i++) {
    stepNpc(resident, 23);
    assert.notEqual(I(resident.x, resident.y), blocked, '우회로가 있으면 주인공 칸을 밟지 않는다');
  }
  assert.deepEqual([resident.x, resident.y], streetEnd, '같은 목적지에 실제로 도착한다');
  assert.deepEqual(resident.anchor, streetEnd, '우회가 침대 목적지를 바꾸지 않는다');
  for (const [cell, value] of before) tile[cell] = value;

  const home = resident.home;
  const exit = home.warp!.exit;
  const bed = home.beds?.[0] ?? firstOpenFloor(home);
  [resident.x, resident.y] = home.door;
  [P.x, P.y] = exit;
  resident.key = 'goSleep';
  resident.anchor = bed;
  resident.path = roadPath(resident.x, resident.y, ...bed)!;
  assert.equal(resident.path[0], I(...exit), '실제 집의 워프 출구가 막혀 있다');
  stepNpc(resident, 23);
  assert.deepEqual([resident.x, resident.y], home.door, '문이 막혔을 때 즉시 통과하지 않는다');
  const steps: [number, number, number, string | null][] = [];
  for (let i = 0; i < 30 && resident.key !== 'sleep'; i++) {
    stepNpc(resident, 23);
    steps.push([resident.x, resident.y, resident.path.length, resident.key]);
  }
  assert.equal(resident.key, 'sleep', `다른 길이 없는 문도 유한한 대기 뒤 지나가 잠든다 ${JSON.stringify({ steps, bed, exit, door: home.door })}`);
  assert.deepEqual([P.x, P.y], exit, '주인공 위치는 그대로다');

  [resident.x, resident.y] = home.door;
  resident.key = 'goSleep';
  resident.path = roadPath(resident.x, resident.y, ...bed)!;
  stepNpc(resident, 23);
  [P.x, P.y] = outsideOf(home);
  stepNpc(resident, 23);
  assert.deepEqual([resident.x, resident.y], exit, '주인공이 비켜서면 대기 중이던 경로를 바로 이어 걷는다');
}

// 집 난동 기록도 목격·청취 규칙을 따른다 (village/tradeEconomy.ts handleBreakdown, village/awareness.ts):
// 같은 방에서 보면 이름과 까닭까지, 문 밖에서 소리만 들리면 어디서 났는지만, 들리는 거리 밖이면 기록창에 남기지 않고 소문으로만 퍼진다
{
  initVillage();
  P.story = 'free';
  G.foes = [];
  for (const n of G.npcs) n.trauma = 0;
  const home = houses.find((h) => h !== P.home && !h.visitor && h.warp && !indoor(...outsideOf(h)) &&
    family(h).filter((m) => m.job !== '아이' && !m.outsider).length >= 2)!;
  assert.ok(home, '식구 둘 이상이 사는 워프 집이 있어야 함');
  const [rampager, other] = family(home).filter((m) => m.job !== '아이' && !m.outsider);
  const roomBid = B.indexOf(home);
  for (const n of G.npcs) {
    if (n !== rampager && n !== other && bidA[I(n.x, n.y)] === roomBid) [n.x, n.y] = innH.floors[0];
  }
  const [ox, oy] = outsideOf(home);
  const dir = ox > HEAR + 5 ? -1 : 1;
  const heardLine = `멀리서 ${home.name} 쪽에서 무언가 깨지고 부서지는 소리가 들린다.`;
  let d = dayOf();
  for (const mode of ['seen', 'heard', 'far'] as const) {
    [rampager.x, rampager.y] = home.floors[0];
    [other.x, other.y] = home.floors[1] ?? home.floors[0];
    for (const [part] of PARTS) other.body[part].hp = other.body[part].max;
    delete other.downSince;
    rampager.tavernSlot = undefined;
    d += 1;
    crisis(rampager);
    while (breakdownOf({ ...rampager, trauma: 100 } as typeof rampager, d) !== 'tantrum') d++;
    G.mins += (d - dayOf()) * 1440;
    rampager.trauma = 100;
    crisis(rampager);
    if (mode === 'seen') {
      [P.x, P.y] = home.floors[2] ?? home.floors[0];
      [cam.camX, cam.camY] = [rampager.x - 3, rampager.y - 3];
    } else {
      P.x = ox + (mode === 'heard' ? 26 : HEAR + 5) * dir;
      P.y = oy;
      [cam.camX, cam.camY] = [P.x - (dir < 0 ? cam.cols - 2 : 2), P.y];
    }
    assert.equal(awareOf(rampager.x, rampager.y, 'sound'), mode === 'far' ? null : mode, `${mode}: 위치 맞추기`);
    const lastBefore = logLines.at(-1); // 기록창은 300줄 한도라 길이 대신 직전 마지막 줄로 새 줄을 가린다
    const feed = G.rumorFeed.length;
    stepHomeBreakdowns(d);
    const added = logLines.slice(lastBefore ? logLines.lastIndexOf(lastBefore) + 1 : 0).map((l) => l.t);
    if (mode === 'seen') {
      assert.ok(added.some((t) => t.includes('울분을 참지 못하고 세간을 집어던진다')), '같은 방에서 보면 누가 왜 난동을 부리는지 기록한다');
    } else if (mode === 'heard') {
      assert.ok(added.includes(heardLine), '소리만 들리면 어디서 났는지만 알린다');
      assert.ok(!added.some((t) => t.includes(rampager.name) || t.includes('세간을 집어던진다')), '소리만 들으면 누가 왜 그랬는지 기록하지 않는다');
    } else {
      assert.ok(!added.some((t) => t.includes(rampager.name) || t.includes('세간을 집어던진다') || t === heardLine), '들리지도 않는 난동은 기록창에 바로 남지 않는다');
    }
    assert.ok(G.rumorFeed.length > feed && G.rumorFeed.slice(feed).some((r) => r.t.includes(rampager.name)), `${mode}: 자세한 이야기는 소문으로 퍼진다`);
  }
}

// 우물 펌프: 주인공 집 앞 밭과 마을 밭 곁의 우물 칸에 Farm 펌프를 그린다(render/render.ts). 농부는 이 칸에서 물을 긷는다(farmEconomy.ts nearestWell)
{
  assert.ok(assetCfg.world.farmProps?.out && assetCfg.world.farmPropsShadow?.out, 'Farm 소품 그림이 assets.json에 있어야 펌프를 그린다');
  const nearField = ([wx, wy]: [number, number], kinds: number[]) => {
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (kinds.includes(tile[I(wx + dx, wy + dy)])) return true;
    return false;
  };
  assert.equal(tile[I(...homeWell)], WELL_TILE, '주인공 집 앞 우물 칸');
  assert.ok(!pass(...homeWell), '우물 칸은 막혀 있다');
  assert.ok(nearField(homeWell, [HOME_FIELD_TILE, FIELD_TILE, FIELD_ROCK, FIELD_STUMP, FIELD_WEEDS]), '주인공 집 우물은 (버려진 밭을 포함한) 집 앞 밭 바로 곁에 있다');
  assert.ok(villageWells.length >= 1, '마을 밭 우물이 있어야 함');
  for (const w of villageWells) {
    assert.equal(tile[I(...w)], WELL_TILE);
    assert.ok(nearField(w, [FIELD_TILE]), '마을 우물은 농부 밭 바로 곁에 있다');
  }
}

// 쓰러진 사람은 의원만 일으킨다. 주인공과 주민은 업고 의원 1층까지 데려간다 (village/downedHelp.ts)
{
  initVillage();
  P.story = 'free';
  G.foes = [];
  const doctor = G.npcs.find((n) => n.job === '의원')!;
  const patients = G.npcs.filter((n) => n !== doctor && n.home !== doctor.home && n.home !== P.home && n.job !== '아이' && !n.outsider && !n.home.visitor);
  const [a, b] = patients;
  const floors = workFloors(clinicH);
  const outside = outsideOf(clinicH);
  const knock = (n: Npc, x = outside[0] + 2, y = outside[1] + 2) => {
    n.body.몸통.hp = 0;
    n.downSince = dayOf();
    n.carriedBy = undefined;
    [n.x, n.y] = [x, y];
  };
  const onDuty = (herbs: Record<string, number>) => {
    [doctor.x, doctor.y] = floors[floors.length - 1];
    doctor.key = 'med2';
    doctor.home.goods = { ...herbs };
  };

  // 1) 주인공이 업고 걸으면 업힌 사람도 따라오고, 의원 밖에 내려놓으면 그대로 쓰러져 있다
  knock(a);
  [P.x, P.y] = [a.x, a.y];
  P.carryCorpse = undefined;
  P.carryDowned = undefined;
  const up = pickUpDowned(a);
  assert.ok(up.ok, up.text);
  assert.equal(P.carryDowned, a.id);
  assert.equal(a.carriedBy, PLAYER_CARRIER);
  assert.equal(pickUpDowned(b).ok, false, '한 번에 한 사람만 업는다');
  P.x += 1;
  syncCarriedDowned();
  assert.deepEqual([a.x, a.y], [P.x, P.y], '업힌 사람은 주인공과 같은 칸으로 옮겨진다');
  assert.equal(downedActionLabel(), '내려놓기');
  const dropped = dropCarriedDowned()!;
  assert.equal(dropped.delivery, undefined, '의원 밖에서는 의원이 보지 않는다');
  assert.ok(isDowned(a.body), '의원만 일으킬 수 있다');
  assert.equal(a.carriedBy, undefined);
  assert.equal(P.carryDowned, undefined);

  // 2) 의원 1층에 눕히면 문을 연 의원이 곧바로 일으키고 그 집이 약값을 낸다. 업어다 준 일을 고마워한다
  onDuty({ herbHenbane: 2 });
  a.home.money = 20;
  a.bond = 0;
  delete a.callback;
  const kin = family(a.home).find((m) => m !== a);
  const kinBond = kin?.bond ?? 0;
  const docMoney = doctor.home.money;
  [P.x, P.y] = [a.x, a.y];
  pickUpDowned(a);
  [P.x, P.y] = floors[0];
  syncCarriedDowned();
  assert.equal(downedActionLabel(), '의원에 눕히기');
  const delivered = dropCarriedDowned()!;
  assert.equal(delivered.delivery?.result, 'revived', '의원이 있으면 곧바로 본다');
  assert.ok(!isDowned(a.body));
  assert.equal(a.body.몸통.hp, 2);
  assert.equal(a.home.money, 17, '그 집이 약값 3닢을 낸다');
  assert.equal(doctor.home.money, docMoney + 3);
  assert.equal(doctor.home.goods.herbHenbane, 1, '의원 약초 하나를 쓴다');
  assert.ok((a.bond ?? 0) >= 10, '업어다 준 사람과 인연이 깊어진다');
  if (kin) assert.ok((kin.bond ?? 0) > kinBond, '식구도 고마워한다');
  assert.equal(a.callback?.kind, 'revived', '며칠 뒤 그 일을 먼저 꺼낸다');
  const carriedRumor = rumors.at(-1)!;
  assert.ok(carriedRumor.t.includes(P.name) && carriedRumor.t.includes(a.name), '업어다 준 일이 소문으로 퍼진다');
  assert.equal(carriedRumor.houseIdx, B.indexOf(a.home), '그 집 식구는 제 집 일을 남의 소문처럼 꺼내지 않는다');
  G.mins += 6 * 1440;
  assert.ok(takeCallbackLine(a), '며칠 뒤 고마움 대사가 있다');

  // 3) 의원이 없으면 의원 바닥에 누워 기다리고, 약초가 없으면 못 일으키며, 약값을 못 내는 집은 주인공이 대신 낼 수 있다
  knock(a, ...floors[0]);
  doctor.key = 'sleep';
  assert.equal(treatInClinic(a).result, 'noDoctor');
  assert.ok(waitingInClinic().includes(a), '의원 바닥에 누워 의원을 기다린다');
  onDuty({});
  a.home.money = 20;
  assert.equal(treatInClinic(a).result, 'noHerb');
  assert.ok(isDowned(a.body));
  assert.equal(a.home.money, 20, '못 일으켰으면 돈도 받지 않는다');
  onDuty({ herbHenbane: 1 });
  a.home.money = 0;
  doctor.tr.인정 = 0;
  doctor.tr.의리 = 0;
  assert.equal(treatInClinic(a).result, 'refused', '약값을 못 내는 집이면 의원이 머뭇거린다');
  G.money = 2;
  assert.equal(treatInClinic(a, true).result, 'refused', '주인공도 3닢이 없으면 대신 못 낸다');
  assert.ok(isDowned(a.body));
  G.money = 10;
  assert.equal(treatInClinic(a, true).result, 'revived', '주인공이 약값을 내면 일으킨다');
  assert.equal(G.money, 7);
  assert.equal(a.home.money, 0, '그 집 돈은 그대로');

  // 4) 주민: 식구가 업으러 가서 업고 의원까지 걸어가 눕히고, 의원이 일으킨다
  const kinOf = (n: Npc) => family(n.home).filter((m) => m !== n && m.job !== '아이' && !m.outsider);
  const carried = patients.find((n) => n !== a && kinOf(n).length > 0)!;
  knock(carried);
  for (const m of family(carried.home)) if (m !== carried) {
    m.key = null;
    m.path = [];
    m.body.몸통.hp = m.body.몸통.max;
    m.body.머리.hp = m.body.머리.max;
  }
  onDuty({ herbHenbane: 3 });
  doctor.tr.인정 = 80;
  carried.home.money = 20;
  G.mins = Math.floor(G.mins / 1440) * 1440 + 10 * 60;
  downedTurn(10, 10);
  const rescuer = G.npcs.find((n) => n.rescueId === carried.id)!;
  assert.ok(rescuer, '쓰러진 사람을 업으러 갈 사람을 정한다');
  assert.equal(rescuer.home, carried.home, '식구가 먼저 간다');
  let pickedAt = -1;
  for (let i = 0; i < 3000 && isDowned(carried.body); i++) {
    stepNpc(rescuer, 10);
    if (pickedAt < 0 && carried.carriedBy === rescuer.id) {
      pickedAt = i;
      assert.deepEqual([carried.x, carried.y], [rescuer.x, rescuer.y], '업힌 사람은 업은 사람과 같은 칸에 있다');
    }
    if (carried.carriedBy === rescuer.id) assert.deepEqual([carried.x, carried.y], [rescuer.x, rescuer.y], '걷는 동안 업힌 사람이 따라온다');
  }
  assert.ok(pickedAt >= 0, '곁에 닿으면 업는다');
  assert.ok(!isDowned(carried.body), '의원까지 업어 오면 의원이 일으킨다');
  assert.ok(inClinic(carried), '의원 1층에 눕혔다');
  assert.equal(rescuer.rescueId, undefined, '데려다 준 뒤 하던 일로 돌아간다');

  // 중앙 여관 바깥 문에 누운 사람은 건물 번호가 다른 보도에서도 바로 업을 수 있다
  const innThreshold: Pos = [innH.door[0], innH.door[1] + 1];
  knock(carried, ...innH.door);
  [rescuer.x, rescuer.y] = innThreshold;
  rescuer.rescueId = carried.id;
  rescuer.key = 'rescue';
  rescuer.path = [];
  assert.notEqual(bidA[I(...innThreshold)], bidA[I(...innH.door)], '보도와 바깥 문은 건물 번호가 다르다');
  assert.ok(canStep(...innThreshold, ...innH.door), '보도에서 바깥 문으로 직접 닿을 수 있다');
  stepNpc(rescuer, 10);
  assert.equal(carried.carriedBy, rescuer.id, '바깥 문 앞에서 구조가 멈추지 않는다');

  // 문이 부서진 의원에 이미 도착했다면 대피 판단 전에 환자를 바닥에 눕힌다
  const clinicFloor = floors.find(([x, y]) => pass(x, y))!;
  knock(carried, ...clinicFloor);
  [rescuer.x, rescuer.y] = clinicFloor;
  rescuer.rescueId = carried.id;
  rescuer.key = 'rescue';
  carried.carriedBy = rescuer.id;
  const clinicDoor = I(...clinicH.door);
  assert.equal(doorHpAt(...clinicH.door), DOOR_MAX_HP, '수리된 의원 문으로 시작한다');
  G.doorHp[clinicDoor] = 0;
  assert.equal(doorHpAt(...clinicH.door), 0, '의원 문이 부서진 상태');
  G.foes = [{ ...dogFoe, x: clinicH.door[0], y: clinicH.door[1] }];
  [doctor.x, doctor.y] = outside;
  stepNpc(rescuer, 10);
  assert.equal(rescuer.rescueId, undefined, '부서진 문 대피로 이송 완료가 밀리지 않는다');
  assert.equal(carried.carriedBy, undefined, '의원이 자리에 없어도 등에 업은 채로 기다리지 않는다');
  assert.ok(waitingInClinic().includes(carried), '환자는 의원 1층에서 진료를 기다린다');
  stepNpc(rescuer, 10);
  assert.equal(rescuer.key, 'flee2', '환자를 내려놓은 다음 턴에는 대피한다');
  onDuty({ herbHenbane: 1 });
  assert.equal(treatInClinic(carried).result, 'revived', '돌아온 의원이 환자를 일으킨다');
  delete G.doorHp[clinicDoor];
  G.foes = [];

  // 5) 업은 사람이 쓰러지면 업힌 사람은 그 자리에 내려진다
  knock(b);
  const helper = G.npcs.find((n) => n !== b && n !== doctor && !n.outsider && n.job !== '아이')!;
  helper.rescueId = b.id;
  b.carriedBy = helper.id;
  helper.body.몸통.hp = 0;
  downedTurn(1, 10);
  assert.equal(b.carriedBy, undefined, '업은 사람도 쓰러지면 내려진다');
  assert.equal(helper.rescueId, undefined);
  helper.body.몸통.hp = helper.body.몸통.max;

  /** 선택지 창은 Escape로 닫히지 않는다: 마지막 선택지(그만 둔다·그만 간다)를 고르고 남은 말은 넘긴다 */
  const closeByLastChoice = () => {
    for (let i = 0; i < 50 && dialogOpen(); i++) {
      const labels = frontChoiceLabels();
      dialogKey(labels.length ? String(labels.length) : 'Escape');
    }
    assert.equal(dialogOpen(), false, '대화창이 닫혀야 함');
  };
  // 6) 실제 대화: 쓰러진 사람을 누르면 업는 선택지가 뜨고(약초 먹이기는 없다), 업은 채 누르면 내려놓기 메뉴가 뜬다
  knock(b);
  [P.x, P.y] = [b.x + 1, b.y];
  G.sel = b;
  addItem(P.inv, 'herbMushroom', 1);
  talk();
  const labels = frontChoiceLabels();
  assert.ok(labels.some((l) => l.includes('업고 의원으로 간다')), '업는 선택지가 뜬다 ' + labels);
  assert.ok(!labels.some((l) => l.includes('먹여')), '주인공은 약초를 먹여 일으키지 못한다 ' + labels);
  dialogKey('1');
  while (dialogOpen() && !frontChoiceLabels().length) dialogKey('Escape');
  assert.equal(P.carryDowned, b.id, '선택지를 고르면 업는다');
  talk();
  assert.ok(frontChoiceLabels().some((l) => l.includes('내려놓는다')), '업은 채 누르면 내려놓기 메뉴 ' + frontChoiceLabels());
  closeByLastChoice();
  assert.equal(P.carryDowned, b.id, '계속 업고 간다');
  // 의원 1층에 누운 사람이 있으면 의원 대화에서 봐 달라고 할 수 있다
  dropCarriedDowned();
  knock(b, ...floors[0]);
  onDuty({});
  [P.x, P.y] = [doctor.x - 1, doctor.y];
  G.sel = doctor;
  talk();
  assert.ok(frontChoiceLabels().some((l) => l.includes('봐 달라고 한다')), '의원 대화에 누워 있는 사람을 봐 달라는 선택지가 뜬다 ' + frontChoiceLabels());
  closeByLastChoice();
}

// 여관 손님은 탁자 양옆 의자에 앉아 건너편 사람과 마주본다 (units/seats.ts)
{
  initVillage();
  P.story = 'free';
  const seats = innSeats();
  assert.ok(seats.length >= 6, `여관 홀에 의자가 여럿 있어야 함 (${seats.length})`);
  // 의자 표는 생성기 TAVERN 방(17×17, 출구 8,15) 기준이다. 방이 바뀌면 이 확인이 먼저 깨진다
  assert.deepEqual(innH.warp?.exit, [innH.warp!.x + 8, innH.warp!.y + 15], '여관 방 출구가 생성기 TAVERN과 같아야 의자 자리가 맞음');
  for (const st of seats) {
    assert.equal(st.across[0] - st.pos[0], 3 * st.face[0], '건너편 자리는 두 칸 탁자 너머 의자');
    assert.ok(pass(st.pos[0], st.pos[1]), '의자 칸은 걸어 들어가 앉을 수 있어야 함 ' + st.pos);
    assert.equal(seatAt(st.pos[0], st.pos[1])?.face[0], st.face[0]);
  }
  const pair = seats.find((st) => seats.some((o) => o.pos[0] === st.across[0] && o.pos[1] === st.across[1]))!;
  assert.ok(pair, '탁자 양쪽에 의자가 짝으로 있어야 함');
  const guests = G.npcs.filter((n) => n.job !== '아이' && !n.outsider && !n.home.visitor && n.home !== innH).slice(0, 3);
  const [a, friend, stranger] = guests;
  for (const g of guests) {
    [g.x, g.y] = innH.floors[0];
    g.anchor = null;
  }
  const others = [a, friend, stranger];

  // 아무도 없으면 빈 의자 전부가 후보
  assert.equal(innSeatChoices(a, others).length, seats.length, '아무도 없으면 빈 의자 전부');
  // 누가 앉아 있으면 그 건너편, 친한 사람이 있으면 그 건너편이 먼저
  const strangerSeat = seats.find((st) => st !== pair && seats.some((o) => o.pos[0] === st.across[0] && o.pos[1] === st.across[1]) && !(st.across[0] === pair.pos[0] && st.across[1] === pair.pos[1]))!;
  [stranger.x, stranger.y] = strangerSeat.pos;
  assert.deepEqual(innSeatChoices(a, others), [strangerSeat.across], '누군가 앉은 탁자의 건너편에 앉는다');
  [friend.x, friend.y] = pair.across;
  ensureNpcRel(a, friend.id, friend.name).score = 30;
  ensureNpcRel(a, stranger.id, stranger.name).score = 0; // 처음 만든 마을에서 이미 친한 사이일 수 있다
  assert.deepEqual(innSeatChoices(a, others), [pair.pos], '친한 사람이 앉은 탁자의 건너편이 먼저');
  // 이미 앉아 있으면 그 자리
  [a.x, a.y] = pair.pos;
  assert.deepEqual(innSeatChoices(a, others), [pair.pos], '앉은 자리를 지킨다');
  // 손님 일과로 자리를 고르면 그 의자가 목적지가 된다
  [a.x, a.y] = innH.floors[0];
  a.plan = { key: 'tavern', label: '여관에 모여 식사와 이야기를 나눈다', zone: 'inn', wander: 1 };
  a.key = 'tavern';
  const cand = innSeatChoices(a, G.npcs); // 마을의 다른 사람(여관 일가 등)도 홀에 있을 수 있어 실제 후보로 본다
  retarget(a, false);
  assert.ok(a.anchor && seatAt(a.anchor[0], a.anchor[1]) && cand.some((c) => c[0] === a.anchor![0] && c[1] === a.anchor![1]), '여관 손님은 의자를 목적지로 잡는다 ' + a.anchor);
  // 의자가 다 차면 후보가 없다 (예전처럼 홀 바닥에 선다)
  const crowd = G.npcs.filter((n) => !others.includes(n)).slice(0, seats.length);
  crowd.forEach((n, k) => { [n.x, n.y] = seats[k].pos; });
  [a.x, a.y] = innH.floors[0];
  assert.deepEqual(innSeatChoices(a, [...others, ...crowd]), [], '의자가 다 차면 후보가 없다');
  // 앉은 그림: 의자에 닿아 멈춘 손님만 앉은 것으로 본다 (render/render.ts가 다리를 잘라 그린다)
  [a.x, a.y] = pair.pos;
  a.path = [];
  assert.ok(isSeated(a), '의자에 멈춘 여관 손님은 앉아 있다');
  a.path = [I(pair.pos[0], pair.pos[1] + 1)];
  assert.ok(!isSeated(a), '의자를 지나가는 중이면 앉지 않는다');
  a.path = [];
  a.plan = { key: 'inn2', label: '여관 손님에게 식사를 내온다', zone: 'inn', wander: 1 };
  a.key = 'inn2';
  assert.ok(!isSeated(a), '여관 일가는 의자 칸에 서도 앉지 않는다');
  a.plan = { key: 'tavern', label: '여관에 모여 식사와 이야기를 나눈다', zone: 'inn', wander: 1 };
  a.key = 'tavern';
  [a.x, a.y] = innH.floors.find(([x, y]) => !seatAt(x, y))!;
  assert.ok(!isSeated(a), '의자가 아닌 칸에서는 앉지 않는다');
}

// ── 알아차림 층 1단계 (units/perception.ts): 주민은 위험을, 위험은 사람을 알아채고 잠깐 기억한다. 행동은 아직 안 바꾼다 ──
{
  G.mins = Math.floor(G.mins / 1440) * 1440 + 12 * 60; // 한낮 (밤에는 시야가 반으로 준다)
  // 가로 아홉 칸이 다 트인 바깥 줄을 찾는다
  let row: [number, number] | null = null;
  for (let y = 120; y < 230 && !row; y++) for (let x = 120; x < 220 && !row; x++) {
    let ok = true;
    for (let k = -1; k <= 8 && ok; k++) ok = pass(x + k, y) && bidA[I(x + k, y)] < 0;
    if (ok) row = [x, y];
  }
  assert.ok(row, '알아차림 시험용 트인 줄이 있어야 함');
  const [rx, ry] = row!;
  const watcher = G.npcs.find((n) => !FIGHTERS.includes(n.job))!;
  const keepW = { x: watcher.x, y: watcher.y, facing: watcher.facing, key: watcher.key, downSince: watcher.downSince, threat: watcher.threat };
  const keepGone = P.gone;
  P.gone = true; // 주인공은 이 시험에 끼지 않는다
  const tw = { kind: 'tw', name: '뒤틀린 자', x: rx + 5, y: ry, hp: 26, max: 26, armor: 2, dmg: 4, hit: 0.5, sleep: 0, aggr: false, sight: 6, slow: true, facing: [-1, 0], desc: '' } as Foe;
  watcher.x = rx; watcher.y = ry; watcher.key = null; watcher.downSince = undefined; watcher.threat = undefined;

  // 바라보는 쪽 5칸: 눈으로 본다
  watcher.facing = [1, 0];
  assert.equal(senseOf(watcher, tw), 'sight', '앞쪽 시야 안이면 본다');
  senseThreatsFor(watcher, [tw]);
  assert.ok(watcher.threat && watcher.threat.how === 'sight' && watcher.threat.kind === 'tw' && !watcher.threat.hostile, '순한 뒤틀린 자도 위험으로 기억해야 함');
  assert.ok(threatLine(watcher).includes('뒤틀린 자를 봤다'), '고른 주민 카드에 경계 줄이 나와야 함: ' + threatLine(watcher));

  // 등을 돌리면 5칸은 못 보고, 2칸이면 기척으로 안다
  watcher.facing = [-1, 0];
  watcher.threat = undefined;
  assert.equal(senseOf(watcher, tw), null, '등 뒤 5칸은 모른다');
  tw.x = rx + 2;
  assert.equal(senseOf(watcher, tw), 'near', '등 뒤라도 2칸이면 기척으로 안다');
  // 자는 사람·쓰러진 사람은 바로 곁이어도 모른다
  tw.x = rx + 1;
  watcher.key = 'sleep';
  assert.equal(senseOf(watcher, tw), null, '자는 사람은 모른다');
  assert.equal(senseThreatsFor(watcher, [tw]), undefined);
  watcher.key = null;
  watcher.downSince = 1;
  assert.equal(senseThreatsFor(watcher, [tw]), undefined, '쓰러진 사람은 모른다');
  watcher.downSince = undefined;

  // 사나운 것을 가까운 순한 것보다 먼저 기억한다
  watcher.facing = [1, 0];
  const dog = { ...tw, kind: 'dog', name: '들개', x: rx + 6, aggr: true, sight: 10 } as Foe;
  senseThreatsFor(watcher, [tw, dog]);
  assert.ok(watcher.threat?.kind === 'dog' && watcher.threat.hostile, '사나운 들개를 먼저 기억해야 함');

  // 위험이 사라져도 MEMORY_MINS 동안은 기억하고, 그 뒤에 잊는다
  const seenAt = G.mins;
  senseThreatsFor(watcher, [], seenAt + MEMORY_MINS - 2);
  assert.ok(watcher.threat, '기억하는 시간 안에는 남아야 함');
  senseThreatsFor(watcher, [], seenAt + MEMORY_MINS);
  assert.equal(watcher.threat, undefined, '시간이 지나면 잊어야 함');

  // 숨어 사는 것·호수 생물·순한 들짐승은 위험으로 세지 않는다
  assert.ok(isThreatFoe(tw) && isThreatFoe(dog));
  assert.ok(!isThreatFoe({ ...tw, settled: true } as Foe) && !isThreatFoe({ ...tw, aquatic: true } as Foe) && !isThreatFoe({ ...tw, kind: 'squirrel' } as Foe));

  // 위험 쪽: 가장 가까운 사람을 기억한다
  tw.x = rx + 3;
  tw.facing = [-1, 0];
  sensePeopleFor(tw, [watcher]);
  assert.ok(tw.seen?.key === `N:${watcher.id}` && tw.seen.how === 'sight', '뒤틀린 자도 앞에 선 주민을 알아채야 함');

  Object.assign(watcher, keepW);
  P.gone = keepGone;
}

// ── 알아차림 층 2단계 (units/npcAI.ts waryTurn): 순한 위험을 알아챈 주민은 거리를 두고, 아이는 숨고, 성향 따라 초소에 알린다 ──
{
  G.mins = Math.floor(G.mins / 1440) * 1440 + 12 * 60;
  const noon = hourOf();
  let row: [number, number] | null = null;
  for (let y = 120; y < 230 && !row; y++) for (let x = 120; x < 220 && !row; x++) {
    let ok = true;
    for (let k = -6; k <= 8 && ok; k++) for (let dy = -2; dy <= 2 && ok; dy++) ok = pass(x + k, y + dy) && bidA[I(x + k, y + dy)] < 0 && inWalls(x + k, y + dy); // 신고는 성벽 안 위험만
    if (ok) row = [x, y];
  }
  assert.ok(row, '경계 시험용 트인 자리가 있어야 함');
  const [rx, ry] = row!;
  const keepFoes = G.foes;
  const keepGone = P.gone;
  P.gone = true;
  const mkTw = (aggr: boolean) => ({ kind: 'tw', name: '뒤틀린 자', x: rx + 3, y: ry, hp: 26, max: 26, armor: 2, dmg: 4, hit: 0.5, sleep: 0, aggr, sight: 6, slow: true, facing: [1, 0], desc: '' } as Foe);
  const civs = G.npcs.filter((n) => !FIGHTERS.includes(n.job) && n.job !== '아이' && !n.home.visitor && n.name !== IRON_KNIGHT);
  const others = G.npcs.slice();
  const park = () => { for (const o of others) if (cheb(o, { x: rx, y: ry }) <= 14) { o.x = o.home.door[0]; o.y = o.home.door[1]; o.path = []; } };
  const setUp = (n: Npc, trust: number) => {
    park();
    const keep = { x: n.x, y: n.y, facing: n.facing, key: n.key, alarm: n.alarm, alarmPos: n.alarmPos, threat: n.threat, speech: n.speech, tr: { ...n.tr }, path: n.path, plan: n.plan, label: n.label };
    n.x = rx; n.y = ry; n.facing = [1, 0]; n.key = null; n.alarm = null; n.alarmPos = undefined; n.threat = undefined; n.speech = undefined; n.path = [];
    n.tr.연방신뢰 = trust; n.tr.인정 = Math.min(n.tr.인정, 40);
    return () => Object.assign(n, keep, { tr: keep.tr });
  };

  // 성향이 신고와 먼 어른: 말풍선을 남기고 물러나 거리를 둔다
  const calm = civs[0];
  let tw = mkTw(false);
  G.foes = [tw];
  let undo = setUp(calm, 20);
  senseTurn();
  assert.ok(calm.threat && !calm.threat.hostile, '순한 뒤틀린 자를 기억해야 함');
  stepNpc(calm, noon);
  assert.equal(calm.alarm ?? null, null, '신고 성향이 낮으면 초소로 가지 않는다');
  assert.ok(calm.key === 'wary' && cheb(calm, tw) > 3, '물러나 거리를 둬야 함: ' + calm.key + ' ' + cheb(calm, tw));
  assert.equal(calm.speech?.kind, 'alarm', '경계 말풍선을 남긴다');
  undo();

  // 연방을 믿는 어른: 초소로 알리러 가고, 닿으면 경비가 그 뒤틀린 자를 사냥한다
  const loyal = civs[1];
  tw = mkTw(false);
  G.foes = [tw];
  undo = setUp(loyal, 80);
  senseTurn();
  stepNpc(loyal, noon);
  assert.equal(loyal.alarm, 'wary', '연방을 믿는 어른은 초소로 알리러 간다');
  assert.deepEqual(loyal.alarmPos, [tw.x, tw.y]);
  const post = lodgeGuardH.floors[lodgeGuardH.floors.length - 1];
  [loyal.x, loyal.y] = post;
  stepNpc(loyal, noon);
  assert.ok(tw.hunted && !loyal.alarm, '초소에 닿으면 그 뒤틀린 자를 사냥하게 해야 함');
  undo();

  // 그 뒤틀린 자의 식구는 연방을 믿어도 알리지 않는다
  const kinN = civs[2];
  tw = mkTw(false);
  tw.originHome = kinN.home;
  G.foes = [tw];
  undo = setUp(kinN, 90);
  senseTurn();
  stepNpc(kinN, noon);
  assert.ok(kinN.alarm !== 'wary' && !tw.hunted, '식구는 알리지 않아야 함');
  undo();

  // 아이는 가까운 건물로 숨는다
  const child = G.npcs.find((n) => n.job === '아이');
  if (child) {
    tw = mkTw(false);
    G.foes = [tw];
    undo = setUp(child, 50);
    senseTurn();
    stepNpc(child, noon);
    assert.ok(child.key === 'flee2' && child.plan?.zone === 'to', '아이는 건물로 숨으러 가야 함: ' + child.key);
    undo();
  }

  // 사나운 뒤틀린 자는 이 갈래가 아니라 기존 비명·대피가 맡는다
  tw = mkTw(true);
  G.foes = [tw];
  undo = setUp(calm, 90);
  senseTurn();
  assert.ok(calm.threat?.hostile, '사나운 것으로 기억해야 함');
  stepNpc(calm, noon);
  assert.notEqual(calm.alarm, 'wary', '사나운 것은 순한 위험 신고 갈래로 가지 않는다');
  undo();

  // 근무 중인 경비는 성벽 안에 들어온 순한 뒤틀린 자를 보면 사냥에 나선다. 성 밖 황무지를 떠도는 것은 쫓지 않는다
  // (성 밖까지 쫓게 했더니 30일 시뮬에서 뒤틀림이 두세 배로 늘었다)
  const guard = G.npcs.find((n) => n.job === '경비병' && planOf(n, noon).duty);
  if (guard) {
    tw = mkTw(false);
    G.foes = [tw];
    undo = setUp(guard, 50);
    senseTurn();
    stepNpc(guard, noon);
    assert.ok(tw.hunted, '근무 중인 경비는 성 안의 순한 뒤틀린 자를 사냥하러 나서야 함');
    undo();
    // 성 밖 트인 자리
    let outRow: [number, number] | null = null;
    for (let y = 20; y < 230 && !outRow; y += 2) for (let x = 10; x < 300 && !outRow; x += 2) {
      let ok = !inBasin(x, y);
      for (let k = -1; k <= 4 && ok; k++) ok = pass(x + k, y) && bidA[I(x + k, y)] < 0 && !inWalls(x + k, y);
      if (ok) outRow = [x, y];
    }
    if (outRow) {
      tw = mkTw(false);
      G.foes = [tw];
      undo = setUp(guard, 50);
      [guard.x, guard.y] = outRow;
      [tw.x, tw.y] = [outRow[0] + 3, outRow[1]];
      senseTurn();
      stepNpc(guard, noon);
      assert.ok(!tw.hunted, '성 밖 뒤틀린 자는 보는 족족 쫓지 않아야 함');
      undo();
    }
  }

  G.foes = keepFoes;
  P.gone = keepGone;
}

// ── 알아차림 층 3단계 (units/perception.ts shoutFrom, npcAI shoutedShelterTurn): 본 사람이 외치면 8칸 안 같은 공간 주민이 전해 듣고, 사나운 것이면 미리 피한다 ──
{
  G.mins = Math.floor(G.mins / 1440) * 1440 + 12 * 60;
  const noon = hourOf();
  let row: [number, number] | null = null;
  for (let y = 120; y < 230 && !row; y++) for (let x = 120; x < 220 && !row; x++) {
    let ok = true;
    for (let k = -12; k <= 6 && ok; k++) for (let dy = -1; dy <= 1 && ok; dy++) ok = pass(x + k, y + dy) && bidA[I(x + k, y + dy)] < 0;
    if (ok) row = [x, y];
  }
  assert.ok(row, '외침 시험용 트인 줄이 있어야 함');
  const [rx, ry] = row!;
  const keepFoes = G.foes;
  const keepGone = P.gone;
  P.gone = true;
  const civs = G.npcs.filter((n) => !FIGHTERS.includes(n.job) && n.job !== '아이' && !n.home.visitor && n.name !== IRON_KNIGHT);
  const [A, Bn, D, C] = civs;
  const roomB = B.find((b) => !b.visitor && b.floors.length > 2)!;
  const cast = [A, Bn, D, C];
  const keeps = cast.map((n) => ({ x: n.x, y: n.y, facing: n.facing, key: n.key, alarm: n.alarm, threat: n.threat, speech: n.speech, tr: { ...n.tr }, path: n.path, plan: n.plan, label: n.label, hideUntil: n.hideUntil, downSince: n.downSince }));
  for (const o of G.npcs) if (!cast.includes(o) && cheb(o, { x: rx, y: ry }) <= 20) { o.x = o.home.door[0]; o.y = o.home.door[1]; o.path = []; o.threat = undefined; }
  for (const n of cast) { n.key = null; n.alarm = null; n.threat = undefined; n.speech = undefined; n.path = []; n.downSince = undefined; n.tr.자기보호 = 20; }
  // A는 동쪽 4칸의 사나운 뒤틀린 자를 본다. B는 A의 5칸 뒤(서쪽)에서 등지고 있어 못 본다. D는 B의 6칸 뒤라 A에게서 11칸이다. C는 건물 안이다
  A.x = rx; A.y = ry; A.facing = [1, 0];
  Bn.x = rx - 5; Bn.y = ry; Bn.facing = [-1, 0];
  D.x = rx - 11; D.y = ry; D.facing = [-1, 0];
  [C.x, C.y] = roomB.floors[1];
  const tw = { kind: 'tw', name: '뒤틀린 자', x: rx + 4, y: ry, hp: 26, max: 26, armor: 2, dmg: 4, hit: 0.5, sleep: 0, aggr: true, sight: 6, slow: true, facing: [1, 0], desc: '' } as Foe;
  G.foes = [tw];
  assert.equal(senseOf(Bn, tw), null, 'B는 제 눈으로 못 본다');
  senseTurn();
  assert.equal(A.threat?.how, 'sight', 'A는 제 눈으로 본다');
  assert.ok(Bn.threat?.how === 'told' && Bn.threat.hostile && Bn.threat.x === tw.x, 'B는 A의 외침으로 전해 들어야 함: ' + JSON.stringify(Bn.threat));
  assert.equal(D.threat, undefined, '전해 들은 사람은 다시 외치지 않는다 (한 다리만)');
  assert.equal(C.threat, undefined, '건물 안에서는 바깥 외침을 못 듣는다');
  assert.equal(A.speech?.kind, 'alarm', '외친 사람은 말풍선을 남긴다');
  assert.ok(threatLine(Bn).includes('외침을 들었다'), '전해 들은 사람 카드: ' + threatLine(Bn));
  assert.ok(tw.shoutedAt === G.mins || tw.shoutedAt === undefined);

  // 같은 위험을 계속 보고 있으면 다시 외치지 않는다 (새로 알아챘을 때만)
  A.speech = undefined;
  G.mins += 2;
  senseTurn();
  assert.equal(A.threat?.how, 'sight');
  assert.equal(A.speech, undefined, '계속 보고 있는 위험으로는 다시 외치지 않는다');

  // 전해 들은 사나운 위험: 싸우지 않는 B는 미리 건물로 피한다
  stepNpc(Bn, noon);
  assert.ok(Bn.key === 'flee2' && Bn.plan?.zone === 'to' && (Bn.label ?? '').includes('고함'), '고함을 들은 주민은 건물로 피해야 함: ' + Bn.key + ' ' + Bn.label);

  // 순한 위험은 전해 들어도 피하지 않는다 (2단계 경계 갈래가 맡는다)
  Bn.key = null; Bn.path = []; Bn.x = rx - 5; Bn.y = ry; Bn.threat = undefined; Bn.hideUntil = undefined;
  A.threat = undefined;
  tw.aggr = false;
  senseTurn();
  assert.ok(Bn.threat?.how === 'told' && !Bn.threat.hostile, '순한 위험도 전해 듣는다');
  stepNpc(Bn, noon);
  assert.notEqual(Bn.key, 'flee2', '순한 위험을 전해 들었다고 숨지는 않는다');

  cast.forEach((n, i) => Object.assign(n, keeps[i], { tr: keeps[i].tr }));
  G.foes = keepFoes;
  P.gone = keepGone;
}

// ── 알아차림 층 4단계 (units/foes.ts seenLead): 사나운 것은 기억한 사람 자리를 찾아가고, 순한 것은 본 사람에게서 비켜 간다 ──
{
  G.mins = Math.floor(G.mins / 1440) * 1440 + 12 * 60;
  let row: [number, number] | null = null;
  for (let y = 120; y < 230 && !row; y++) for (let x = 120; x < 220 && !row; x++) {
    let ok = true;
    for (let k = -8; k <= 8 && ok; k++) for (let dy = -2; dy <= 2 && ok; dy++) ok = pass(x + k, y + dy) && bidA[I(x + k, y + dy)] < 0;
    if (ok) row = [x, y];
  }
  assert.ok(row, '추적 시험용 트인 자리가 있어야 함');
  const [rx, ry] = row!;
  const keepFoes = G.foes;
  const keepNpcs = G.npcs;
  const keepGone = P.gone;
  P.gone = true;
  G.npcs = []; // 아무도 보이지 않는 상태에서 기억만으로 움직이는지 본다
  const mk = (aggr: boolean) => ({ kind: 'tw', name: '뒤틀린 자', origin: '시험', x: rx, y: ry, hp: 40, max: 40, armor: 2, dmg: 4, hit: 0.5, sleep: 0, aggr, sight: 6, slow: true, facing: [1, 0], desc: '' } as Foe);
  const spot = { x: rx + 6, y: ry };

  // 사나운 것: 6칸 앞에서 본 사람 자리로 다가간다
  let tw = mk(true);
  G.foes = [tw];
  tw.seen = { key: 'N:1', ...spot, at: G.mins - 4, until: G.mins + 56, how: 'sight' };
  assert.deepEqual(seenLead(tw), { ...spot, away: false });
  updateFoe(tw, 0);
  assert.ok(cheb(tw, spot) < 6, '사나운 것은 기억한 자리로 다가가야 함: ' + cheb(tw, spot));
  // 본 지 오래면(SEARCH_MINS 넘게) 찾지 않는다
  tw.seen.at = G.mins - SEARCH_MINS - 2;
  assert.equal(seenLead(tw), null, '오래된 기억으로는 찾아가지 않는다');
  // 와 보니 아무도 없으면 잊는다
  tw.seen.at = G.mins;
  [tw.x, tw.y] = [spot.x - 1, spot.y];
  assert.equal(seenLead(tw), null);
  assert.ok(tw.seen.until <= G.mins, '빈자리에 닿으면 기억을 지운다');
  // 황무지에서 온 것은 성 쪽 깊이까지 찾아 들어오지 않는다
  tw = mk(true);
  tw.origin = undefined;
  tw.seen = { key: 'N:1', ...spot, at: G.mins, until: G.mins + 60, how: 'sight' };
  assert.equal(seenLead(tw), null, '황무지 것은 동쪽 깊이 본 사람을 쫓지 않는다');
  // 문 닫힌 집 안에서 본 사람은 이 갈래가 아니다
  const room = B.find((b) => !b.visitor && b.floors.length > 2 && !isDoorBroken(b.door[0], b.door[1]))!;
  tw = mk(true);
  [tw.x, tw.y] = [room.door[0], room.door[1] + 4];
  tw.seen = { key: 'N:1', x: room.floors[1][0], y: room.floors[1][1], at: G.mins, until: G.mins + 60, how: 'sight' };
  assert.equal(seenLead(tw), null, '닫힌 집 안은 쫓지 않는다');

  // 순한 것: 3칸 곁에서 방금 본 사람에게서 멀어진다
  tw = mk(false);
  G.foes = [tw];
  const near = { x: rx + 3, y: ry };
  tw.seen = { key: 'N:1', ...near, at: G.mins, until: G.mins + 60, how: 'sight' };
  assert.deepEqual(seenLead(tw), { ...near, away: true });
  updateFoe(tw, 0);
  assert.ok(cheb(tw, near) > 3, '순한 것은 본 사람에게서 비켜 가야 함: ' + cheb(tw, near));
  // 멀리서 봤으면 신경 쓰지 않는다
  tw.seen = { key: 'N:1', x: tw.x + 9, y: tw.y, at: G.mins, until: G.mins + 60, how: 'sight' };
  assert.equal(seenLead(tw), null);

  G.foes = keepFoes;
  G.npcs = keepNpcs;
  P.gone = keepGone;
}

// ── 성 안에서 연고 없이 죽은 뒤틀린 자 시신은 경비병이 무덤 터에 갑옷째 묻는다 (map/corpses.ts guardBury) ──
// 예전에는 아무도 안 와서('none') 광장 곁에 열흘 넘게 남았고, 지나는 사람마다 괴로움이 쌓여 여관에서 줄줄이 무너졌다
{
  G.mins = Math.floor(G.mins / 1440) * 1440 + 12 * 60;
  const keepFoes = G.foes;
  G.foes = [];
  let spotIn: [number, number] | null = null;
  for (let y = 60; y < 230 && !spotIn; y++) for (let x = 60; x < 260 && !spotIn; x++) if (inWalls(x, y) && pass(x, y) && bidA[I(x, y)] < 0 && pass(x, y + 1) && !corpseAt(x, y)) spotIn = [x, y];
  let spotOut: [number, number] | null = null;
  for (let y = 20; y < 230 && !spotOut; y += 2) for (let x = 10; x < 300 && !spotOut; x += 2) if (!inWalls(x, y) && pass(x, y) && bidA[I(x, y)] < 0 && !corpseAt(x, y)) spotOut = [x, y];
  assert.ok(spotIn && spotOut, '성 안·밖 빈자리가 있어야 함');
  const mkTwF = (x: number, y: number) => ({ kind: 'tw' as const, name: '뒤틀린 자', x, y, hp: 1, max: 1, armor: 0, dmg: 1, hit: 0.5, sleep: 0, aggr: false, sight: 5, desc: '', origin: '떠돌이', originHome: null, mat: '화강암' });
  dropTwistedCorpse(mkTwF(...spotOut!));
  const outC = corpseAt(...spotOut!)!;
  assert.equal(outC.plan, 'none', '성 밖에서 죽은 연고 없는 뒤틀린 자는 아무도 찾으러 가지 않는다');
  G.corpses = G.corpses.filter((c) => c !== outC);

  dropTwistedCorpse(mkTwF(...spotIn!));
  const inC = corpseAt(...spotIn!)!;
  assert.equal(inC.plan, 'guardBury', '성 안에서 죽은 연고 없는 뒤틀린 자는 경비병이 묻는다');
  assert.ok(inC.claimAt <= G.mins, '기다리지 않고 바로 치운다');
  // 옛 저장('none')도 다음 턴에 경비병 몫으로 바뀐다
  inC.plan = 'none';
  corpseTurn(1);
  assert.equal(inC.plan, 'guardBury', '옛 저장의 성 안 뒤틀린 시신도 경비병이 묻는다');

  // 신고를 받은 경비병이 와서 무덤 터로 끌고 가 묻는다 (소각로가 아니다)
  const g = G.npcs.find((n) => n.job === '경비병' && n.body.몸통.hp > 6 && n.body.머리.hp > 2 && lostParts(n.body).length < 2)!;
  const keepG = { x: g.x, y: g.y, key: g.key, corpse: g.corpse, inspectCorpse: g.inspectCorpse, alarm: g.alarm, path: g.path, label: g.label, wait: g.wait };
  Object.assign(g, { corpse: undefined, inspectCorpse: undefined, alarm: null, follow: undefined, chaseP: undefined, watch: undefined, plead: undefined, arrest: undefined, transforming: undefined, key: null, wait: 0 });
  inC.handler = undefined;
  const by = G.npcs.find((n) => n !== g && !FIGHTERS.includes(n.job))!;
  reportCorpse(inC, by, g);
  assert.equal(g.corpse, inC.id, '경비병이 그 시신을 맡아야 함');
  [g.x, g.y] = [spotIn![0], spotIn![1] + 1];
  g.path = [];
  stepNpc(g, 12);
  assert.equal(inC.carrier, g.id, '경비병이 갑옷째 묶어 끌기 시작한다');
  assert.notDeepEqual(inC.dest, crematoriumSpot(), '갑옷은 타지 않으니 소각로로 가지 않는다');
  [g.x, g.y] = inC.dest!;
  stepNpc(g, 12);
  assert.ok(!G.corpses.includes(inC), '무덤 터에 닿으면 묻는다');
  Object.assign(g, keepG);
  G.foes = keepFoes;
}

{
  // 싸우지 않는 사람의 둘러보기·바라보기 일과는 성 밖(강둑·서쪽 길목·동쪽 철교)으로 나가지 않는다
  assert.ok(townPatrolT.length >= 3 && townPatrolT.every(([x, y]) => inWalls(x, y)), '성 안 둘러보기 자리는 모두 성벽 안이다');
  assert.ok(moatShoreT.length && moatShoreT.every(([x, y]) => inWalls(x, y)), '해자 물가는 성벽 안이다');
  const walker = G.npcs.find((n) => !FIGHTERS.includes(n.job) && !n.outsider && !n.home.visitor)!;
  const keepW = { x: walker.x, y: walker.y, plan: walker.plan, key: walker.key, path: walker.path, anchor: walker.anchor };
  [walker.x, walker.y] = marketCells[0];
  for (const zone of ['townPatrol', 'moat', 'bank']) {
    for (let k = 0; k < 12; k++) {
      walker.plan = { key: 'test', label: '', zone, wander: 1 };
      retarget(walker, false);
      assert.ok(walker.anchor && inWalls(walker.anchor[0], walker.anchor[1]), `${zone} 목적지는 성벽 안이다 ${walker.anchor}`);
    }
  }
  for (const job of ['운반꾼', '영주', '학자']) {
    const h = job === '학자' ? 7 : 15;
    const base = planOf({ ...walker, job, nomad: undefined, roadRole: undefined, fugitive: undefined, lodger: undefined, buildSiteId: undefined } as Npc, h);
    if (['haul2', 'lord2', 'survey'].includes(base.key ?? '')) assert.equal(base.zone, 'townPatrol', `${job} 둘러보기는 성 안만 돈다`);
  }
  Object.assign(walker, keepW);
  // 농부가 물 긷는 우물은 성 안 우물이다. 밭 어느 칸에서 재도 남문 밖 움막 곁 버려진 우물로 나가지 않는다
  for (const [fx, fy] of fieldT) {
    const w = nearestWell(fx, fy);
    assert.notEqual(w, I(...abandonedWell), `밭 ${fx},${fy}의 우물이 성 밖 버려진 우물이면 안 된다`);
    const [wx, wy] = [w % W, (w / W) | 0];
    // inWalls 구역은 남쪽 성벽(y 172)보다 조금 짧아서, 성벽 바로 안쪽 띠(y 167~171)도 성 안으로 친다
    assert.ok(inWalls(wx, wy) || (wx >= 100 && wx <= 202 && wy >= 68 && wy <= 171), `밭 ${fx},${fy}의 우물 ${wx},${wy}는 성 안이다`);
  }
}

// ───────── 전투 출연진 (battle/cast.ts·cast.json, scripts/build-cast.mjs) ─────────
{
  const ids = new Set(CAST.map((c) => c.id));
  assert.equal(ids.size, CAST.length, '출연진 id는 겹치지 않는다');
  for (const c of CAST) {
    assert.ok(c.gender === 'M' || c.gender === 'F', `${c.id}: 성별은 M·F`);
    assert.ok(c.id.startsWith(`${c.job}-${c.gender.toLowerCase()}-`), `${c.id}: id는 직업-성별-번호`);
    assert.ok(existsSync(`art/combat/cast/${c.id}.png`), `${c.id}: 오린 그림이 있다 (node scripts/build-cast.mjs)`);
  }
  // 같은 seed면 같은 그림, 직업·성별이 맞는다
  const k1 = castFor('hunter', 'M', 5);
  assert.equal(k1?.id, castFor('hunter', 'M', 5)?.id, '같은 seed는 같은 그림');
  assert.equal(k1?.job, 'hunter');
  assert.equal(k1?.gender, 'M');
  assert.ok(castFor('hunter', 'F', -3), '음수 seed도 고른다');
  // 그 성별 그림이 없으면 다른 성별, 직업 그림이 아예 없으면 null
  assert.equal(castFor('lord', 'F', 0)?.id, 'lord-m-01', '여자 영주 그림이 없으면 남자 영주');
  assert.equal(castFor('없는직업', 'M', 0), null);
  assert.equal(castById('knight-f-01')?.flip, true, '왼쪽을 보던 기사 그림은 뒤집었다');
  // 공격·피격 그림: 직업·성별이 같고 얼굴만 다른 사람은 한 장을 함께 쓴다 (제 것 → poseFrom → 같은 직업·성별)
  const poseOf = (id: string) => poseIds(id).find((p) => existsSync(`art/combat/cast-attack/${p}.png`));
  assert.equal(poseOf('scout-f-03'), 'scout-f-01', '척후 여자 셋은 scout-f-01 공격 그림을 함께 쓴다');
  assert.equal(poseOf('hunter-m-02'), 'hunter-m-03');
  assert.equal(poseOf('guard-f-02'), 'guard-f-02', '제 그림이 있으면 제 것');
  assert.equal(poseOf('forestHunter-m-01'), 'forestHunter-m-01', '남자 숲 사냥꾼은 제 공격 그림');
  assert.equal(poseOf('lord-m-01'), 'lord-m-01', '영주 공격 그림');
  assert.equal(poseOf('farmer-m-02'), 'farmer-m-01', '농부 남자 둘은 farmer-m-01 공격 그림을 함께 쓴다');
  assert.ok(!poseIds('scout-m-02').some((p) => p.startsWith('scout-f-')), 'poseFrom 없이 다른 성별 그림은 빌리지 않는다');
  for (const c of CAST) {
    if (c.job === 'hero') continue;
    assert.ok(poseOf(c.id), `${c.id}: 공격 그림(제 것이나 같은 직업·성별 것)이 있다`);
  }
}

// ───────── 대치 전투 시험장 (battle/engine.ts, docs/combat.md "대치 전투 시험장") ─────────
{
  // 같은 시드면 같은 싸움 (전투 안 난수만 쓴다)
  const r1 = battlePlayOut(77, breakerPolicy);
  const r2 = battlePlayOut(77, breakerPolicy);
  assert.equal(r1.outcome, r2.outcome);
  assert.deepEqual(r1.b.log, r2.b.log, '같은 시드는 같은 기록');

  // 싸움꾼 선택을 넣기 전의 기록과 기력별 자동 플레이 결과.
  // 2026-12-18 대치 전투 개편 B: 0-1 disarmed 손 판정·무기별 4기술·전 적 균형으로 지문 갱신 (사용자 승인)
  const legacy = [
    [tellPolicy, '311a732cc9a1f560e522af97cbfb10f28283a94e754bcbb4d73ade6b55de47dc', [[356, 0, 0, 0, 644], [247, 0, 0, 0, 753]]],
    [breakerPolicy, '6c3aeb0a7dde032f9b2703ffc33689648526c663c63f4d82558aeb150313ca64', [[649, 0, 0, 0, 351], [294, 0, 0, 0, 706]]],
    [calmPolicy, '35d1623c3be03d36334ca2cd79e6e574ddd0096912322d474eb796112bebdbaa', [[0, 0, 927, 0, 73], [0, 0, 933, 0, 67]]],
    [battleRandom, '3d96ac3e28c0ada235da731350ac16ccef4492ab80a948f1df0f3882738f096c', [[3, 0, 17, 388, 592], [2, 0, 17, 377, 604]]],
  ] as const;
  for (const [policy, digest, counts] of legacy) {
    const logs = [3, 77, 412, 1000].map((seed) => battlePlayOut(seed, policy).b.log);
    assert.equal(createHash('sha256').update(JSON.stringify(logs)).digest('hex'), digest, `${policy.name} 기본 주인공 기록`);
    for (const [i, stamina] of [70, 25].entries()) {
      const { win, subdued, calm, fled, lose } = winRates(policy, 1000, { stamina }).count;
      assert.deepEqual([win, subdued, calm, fled, lose], counts[i], `${policy.name} 기력 ${stamina} 결과`);
    }
  }

  // 내려찍기 예고를 보고 물러서면 주먹이 빈 바닥에 박히고, 그 틈에 명중이 오른다
  const dodge = newBattle({ seed: 3, dist: 0 });
  dodge.order = ['hero', 'king'];
  dodge.king.intent = 'smash';
  dodge.king.intentHidden = false;
  const torsoBefore = dodge.hero.parts.torso.hp;
  const hitBefore = battleHit(dodge, 'slash', 'torso');
  battleAct(dodge, 'retreat');
  assert.ok(dodge.log.some((l) => l.includes('빈 바닥')), '물러서면 내려찍기가 헛친다');
  assert.equal(dodge.hero.parts.torso.hp, torsoBefore, '헛친 내려찍기는 피해가 없다');
  if (dodge.king.stuck) assert.ok(battleHit(dodge, 'slash', 'torso') > hitBefore, '주먹이 박힌 동안은 맞히기 쉽다');

  // 오른팔이 부서지면 내려찍기를 계획하지 않는다
  const noArm = newBattle({ seed: 9, dist: 0 });
  noArm.king.parts.rarm.hp = 0;
  for (const k of ['head', 'torso', 'larm', 'rarm', 'legs'] as const) noArm.hero.parts[k] = { ...noArm.hero.parts[k], hp: 999, max: 999 };
  for (let i = 0; i < 25 && !noArm.over; i++) {
    battleAct(noArm, 'guard');
    assert.notEqual(noArm.king.intent, 'smash', '오른팔 없이 내려찍기 예고는 없다');
  }

  // 지쳤을 때 먹이면 싸움을 거두고, 아닐 때 먹이면 배가 차서 날뛴다
  const tired = newBattle({ seed: 4 });
  tired.order = ['hero', 'king'];
  tired.king.tired = 1;
  battleAct(tired, 'feed');
  assert.equal(tired.over, 'calm', '지친 숲의 왕에게 먹이 → 물러남');
  const full = newBattle({ seed: 4 });
  full.order = ['hero', 'king'];
  full.king.intent = 'approach';
  full.king.hunger = 60;
  battleAct(full, 'feed');
  assert.equal(full.over, null);
  assert.ok(full.king.hunger <= 60 - 40 + 12, '먹이를 먹으면 허기가 준다');
  assert.ok(full.log.some((l) => l.includes('말린 고기')));

  // 기력이 바닥나면 명중이 떨어지고, 행동마다 긴장이 오른다
  const rested = newBattle({ seed: 5, stamina: 70, dist: 0 });
  const spent = newBattle({ seed: 5, stamina: 0, dist: 0 });
  assert.equal(battleHit(rested, 'slash', 'torso') - battleHit(spent, 'slash', 'torso'), 15, '기력 바닥이면 명중 -15');
  spent.order = ['hero', 'king'];
  spent.king.intent = 'approach';
  const st = spent.hero.stress;
  const clock0 = spent.clock;
  battleAct(spent, 'slash', 'torso');
  assert.ok(spent.hero.stress >= st + 5 || spent.over, '기력 없이 휘두르면 긴장이 오른다');
  assert.ok(spent.clock >= clock0 + HERO_SKILLS.slash.mins, '행동 하나마다 시간이 흐른다');
  assert.ok(battleActions(rested).some((a) => a.id === 'slash' && a.ok) && battleActions(rested).find((a) => a.id === 'flee')!.ok, '1번 칸에서도 언제든 도망을 시도할 수 있다');

  // 난이도: 2026-12-18 예고 없는 infoPolicy·infoCalmPolicy 기준으로 숲의 왕 혼자 승률과 달래기를 확인한다
  const N = 300;
  const breakRested = winRates(breakerPolicy, N, { stamina: 70 });
  const breakTired = winRates(breakerPolicy, N, { stamina: 25 });
  const info = winRates(infoPolicy, N, { fighter: 'protagonist', stamina: 70 });
  const rnd = winRates(battleRandom, N, { stamina: 70 });
  const calm = winRates(infoCalmPolicy, N, { fighter: 'protagonist', stamina: 70 });
  // 6단계 최종 균형 (300판 표본 오차 감안)
  assert.ok(info.count.win / N >= 0.14 && info.count.win / N <= 0.32, `예고 없는 infoPolicy 승률 ${info.count.win / N}`);
  assert.ok(rnd.count.win / N <= 0.05, `아무렇게나 승률 ${rnd.count.win / N}`);
  assert.ok(calm.count.calm / N >= 0.85, `예고 없는 달래기 성공률 ${calm.count.calm / N}`);
  assert.ok(breakTired.count.win < breakRested.count.win, '기력이 적으면 더 어렵다');
  assert.ok(breakRested.avgMinutes >= 15 && breakRested.avgMinutes <= 120, `싸움 한 판 ${breakRested.avgMinutes}분`);

  // 기술 성격: 공격 기술은 모두 성격이 있고, 강타는 기본보다 잘 빗나간다
  for (const s of Object.values(HERO_SKILLS)) assert.ok(s.tier in BATTLE_TIERS, `${s.name}에 기술 성격이 있다`);
  const tierB = newBattle({ seed: 6, dist: 0 });
  assert.ok(battleHit(tierB, 'cleave', 'torso') < battleHit(tierB, 'slash', 'torso'), '강타는 기본 공격보다 명중이 낮다');
  assert.ok(HERO_SKILLS.cleave.stamina > HERO_SKILLS.slash.stamina, '강타는 기력이 더 든다');
  // 맞힌 피해는 성격의 피해 폭 - 갑옷 안에 든다 (치명타는 1.5배·갑옷 무시)
  for (let seed = 1; seed <= 40; seed++) {
    const tb = newBattle({ seed, dist: 0 });
    tb.order = ['hero', 'king'];
    tb.king.intent = 'approach';
    const before = tb.king.parts.legs.hp;
    battleAct(tb, 'slash', 'legs');
    const hit = before - tb.king.parts.legs.hp;
    if (hit > 0) assert.ok(hit <= Math.ceil(BATTLE_TIERS.basic.dmg[1] * 1.5), `베기 피해 ${hit}`);
  }
  // 응급 지혈: 가장 다친 부위를 되살리고, 쓰러진 몸통이면 문턱에서 끌어낸다. 천은 두 번
  const bandaged = newBattle({ seed: 8 });
  bandaged.order = ['hero', 'king'];
  bandaged.king.intent = 'approach';
  bandaged.hero.parts.torso.hp = 0;
  bandaged.hero.atDoor = true;
  battleAct(bandaged, 'bandage');
  assert.ok(bandaged.hero.parts.torso.hp > 0 || bandaged.over, '지혈하면 몸통이 되살아난다');
  if (!bandaged.over && bandaged.hero.parts.head.hp > 0) assert.equal(bandaged.hero.atDoor, false, '머리·몸통이 살아 있으면 문턱에서 물러선다');
  assert.equal(bandaged.hero.bandage, 1, '천이 하나 준다');
  const lostArm = newBattle({ seed: 8 });
  lostArm.hero.parts.larm.hp = 0;
  assert.ok(!battleActions(lostArm).find((a) => a.id === 'bandage')!.ok, '잃은 팔만 있으면 지혈할 데가 없다');

  // 화면 말: "변환"을 쓰지 않는다
  const texts = [
    ...Object.values(HERO_SKILLS).flatMap((s) => [s.name, s.desc]),
    ...Object.values(KING_MOVES).flatMap((m) => [m.name, m.tell]),
    ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((s) => battlePlayOut(s, battleRandom).b.log),
  ];
  assert.ok(!texts.some((t) => t.includes('변환')), '전투 문장에 "변환"이 없다');
}

// ───────── 출연진 싸움꾼과 전용 기술 ─────────
{
  for (const job of new Set(CAST.map((c) => c.job))) {
    assert.ok(Object.hasOwn(FIGHTER_PROFILES, job), `${job} 싸움꾼 정보`);
    const b = newBattle({ fighter: job, seed: 77 });
    assert.equal(b.hero.name, b.fighter.name);
    assert.equal(b.hero.staminaMax, b.fighter.staminaMax);
    assert.deepEqual(battleActions(b).map((a) => a.id), b.fighter.skills);
    assert.ok(battleActions(b).every((a) => ![a.name, a.desc].some((s) => s.includes('변환'))));
    for (const key of BATTLE_PARTS) {
      assert.deepEqual([b.hero.parts[key].max, b.hero.parts[key].armor], b.fighter.parts[key]);
    }
  }
  assert.equal(fighterFor('farmer'), FIGHTER_PROFILES.farmer, '농부는 제 싸움꾼 정보가 있다');
  assert.equal(fighterFor('없는직업'), FIGHTER_PROFILES.hero);
  assert.deepEqual(newBattle({ fighter: 'constructor' }), newBattle(), '없는 직업은 주인공으로 대체한다');

  const river = newBattle({ fighter: 'riverWorker' });
  assert.ok(!battleActions(river).some((a) => ['slash', 'cleave', 'thrust', 'lunge'].includes(a.id)));
  river.heroSlots = ['hero', null, null, null];
  river.foeSlots = [0, null, null, null];
  assert.ok(battleActions(river).find((a) => a.id === 'stoneArm')?.ok);
  river.order = ['hero', 'king'];
  river.king.intent = 'approach';
  drainBattleEvents(river);
  battleAct(river, 'stoneArm');
  const stoneStrike = drainBattleEvents(river);
  assert.ok(stoneStrike.some((e) => e.t === 'act' && e.name === '돌 팔뚝 내려치기' && e.strike));
  assert.ok(!stoneStrike.some((e) => e.t === 'frost'), '굳은 팔은 치는 동안 빛나지 않는다');
  river.heroSlots = ['hero', null, null, null];
  river.foeSlots = [0, null, null, null];
  river.hero.parts.rarm.hp = 0;
  assert.equal(battleActions(river).find((a) => a.id === 'stoneArm')?.ok, false);

  const scout = newBattle({ fighter: 'scout' });
  scout.heroSlots = [null, null, 'hero', null];
  assert.ok(battleActions(scout).find((a) => a.id === 'bow')?.ok);
  assert.equal(battleActions(scout).find((a) => a.id === 'bow')?.slotPenalty, undefined);
  assert.equal(tellPolicy(scout, () => 0)[0], 'bow');
  scout.heroSlots = ['hero', null, null, null];
  // 2단계(2026-12-18): 1번 칸에서도 활을 쏠 수 있되 명중 -15 감점이 붙는다
  assert.equal(battleActions(scout).find((a) => a.id === 'bow')?.ok, true);
  assert.equal(battleActions(scout).find((a) => a.id === 'bow')?.slotPenalty, 15);

  const guard = newBattle({ fighter: 'guard' });
  for (const slot of [0, 1, 2] as const) {
    guard.heroSlots = [0, 1, 2, 3].map((i) => (i === slot ? 'hero' : null));
    guard.foeSlots = [0, null, null, null];
    assert.equal(battleActions(guard).find((a) => a.id === 'spear')?.ok, slot < 2);
  }
  assert.equal(battleActions(guard).find((a) => a.id === 'guard')?.name, '방패 막기');

  const incoming = [true, false].map((armored) => {
    const b = newBattle({ fighter: 'knight' });
    if (!armored) for (const part of Object.values(b.hero.parts)) part.armor = 0;
    b.rng = 0;
    b.heroSlots = ['hero', null, null, null];
    b.foeSlots = [0, null, null, null];
    b.order = ['hero', 'king'];
    b.king.intent = 'sweep';
    drainBattleEvents(b);
    battleAct(b, 'breathe');
    const hit = drainBattleEvents(b).find((e) => e.t === 'hit' && e.who === 'hero');
    assert.ok(hit?.t === 'hit');
    return hit;
  });
  assert.equal(incoming[0].part, incoming[1].part);
  const armor = FIGHTER_PROFILES.knight.parts[incoming[0].part][1];
  assert.ok(armor > 0);
  assert.equal(incoming[0].dmg, Math.max(1, incoming[1].dmg - armor));

  const frost = newBattle({ fighter: 'frostMage', seed: 8 });
  frost.king.parts.torso.hp = frost.king.parts.torso.max = 999;
  for (let n = 10; n > 0; n--) {
    frost.order = ['hero', 'king'];
    frost.king.stunned = 3;
    drainBattleEvents(frost);
    const aim = n === 10 ? 'larm' : 'torso';
    battleAct(frost, 'frost', aim);
    const events = drainBattleEvents(frost);
    const charge = events.findIndex((e) => e.t === 'frost' && e.charging);
    const nextTurn = events.findIndex((e) => e.t === 'turn' && e.who === 'hero');
    const release = events.findIndex((e) => e.t === 'frost' && !e.charging);
    const shot = events.findIndex((e) => e.t === 'act' && e.name === '얼음 손톱');
    assert.ok(0 <= charge && charge < nextTurn && nextTurn < release && release < shot, '손톱을 모은 뒤 다음 차례에 한 발 쏜다');
    assert.deepEqual(events.filter((e) => e.t === 'frost').map((e) => e.nails), [n, n - 1]);
    const hit = events.find((e) => e.t === 'hit' && e.who === 'king');
    if (hit?.t === 'hit') assert.ok(hit.part === 'rarm' || hit.part === 'larm' || hit.part === 'torso', '얼음 손톱은 정해진 팔(부서지면 몸통)을 맞힌다');
    assert.equal(frost.hero.nails, n - 1);
    assert.equal(frost.hero.frostTarget, null);
  }
  assert.equal(battleActions(frost).find((a) => a.id === 'frost')?.why, '남은 손톱이 없다');

  const interrupted = newBattle({ fighter: 'frostMage' });
  interrupted.rng = 0;
  interrupted.heroSlots = ['hero', null, null, null];
  interrupted.foeSlots = [0, null, null, null];
  interrupted.order = ['hero', 'king'];
  interrupted.king.intent = 'sweep';
  drainBattleEvents(interrupted);
  battleAct(interrupted, 'frost', 'head');
  const cut = drainBattleEvents(interrupted);
  assert.ok(cut.some((e) => e.t === 'hit' && e.who === 'hero'));
  assert.ok(cut.some((e) => e.t === 'call' && e.text.includes('손톱 바꾸기가 끊겼다')));
  assert.ok(!cut.some((e) => e.t === 'act' && e.name === '얼음 손톱'));
  assert.equal(interrupted.hero.frostTarget, null);
  assert.equal(interrupted.hero.nails, 10, '날아가지 않은 손톱은 남는다');

  for (const [job, item, total] of [['braceletMage', 'bracelet', 5], ['wandMage', 'wand', 1]] as const) {
    const b = newBattle({ fighter: job, seed: 8 });
    b.king.parts.torso.hp = b.king.parts.torso.max = 999;
    for (let n = total; n > 0; n--) {
      b.heroSlots = ['hero', null, null, null];
      b.foeSlots = [0, null, null, null];
      b.order = ['hero', 'king'];
      b.king.intent = 'approach';
      drainBattleEvents(b);
      battleAct(b, item);
      assert.equal(b.hero[item], n - 1);
      assert.ok(!drainBattleEvents(b).some((e) => e.t === 'frost'), '일반 유물은 쓰는 동안 빛나지 않는다');
    }
    b.heroSlots = ['hero', null, null, null];
    b.foeSlots = [0, null, null, null];
    assert.equal(battleActions(b).find((a) => a.id === item)?.ok, false);
    assert.equal(newBattle({ fighter: job }).hero[item], total, '새 판은 시작 소지품을 다시 받는다');
  }
}
// ───────── 대치 전투: 2번 칸 동료 (battle/engine.ts, docs/combat.md "동료") ─────────
{
  const solo = newBattle({ seed: 5 });
  assert.equal(solo.ally, null, '동료를 고르지 않으면 혼자 싸운다');
  assert.ok(!solo.order.includes('ally'));

  // 동료는 2번 칸에서 시작해 1칸 더 멀다. 도망만 못 하고 앞뒤 칸 옮기기는 할 수 있다
  const duo = newBattle({ seed: 5, ally: 'guard' });
  assert.ok(duo.ally && duo.allyFighter === FIGHTER_PROFILES.guard, '동료가 경비병으로 선다');
  assert.equal(battleDistOf(duo, 'hero'), 0);
  assert.equal(battleDistOf(duo, 'ally'), 1, '주인공이 1번 칸이면 동료는 2번 칸');
  duo.heroSlots = [null, null, 'hero', 'ally'];
  assert.equal(battleDistOf(duo, 'ally'), 2, '멀리(2)보다 커지지 않는다');
  duo.heroSlots = ['hero', 'ally', null, null];
  duo.order = ['ally', 'hero', 'king'];
  assert.equal(battleActor(duo), 'ally');
  const allyActs = battleActions(duo);
  assert.ok(!allyActs.some((a) => a.id === 'flee'), '동료는 도망치지 못한다');
  assert.ok(allyActs.some((a) => a.id === 'advance') && allyActs.some((a) => a.id === 'retreat'), '동료도 앞뒤 칸으로 옮길 수 있다');
  assert.ok(allyActs.find((a) => a.id === 'spear')?.ok, '경비병 동료는 2번 칸에서 창으로 닿는다');
  const smith = newBattle({ seed: 5, ally: 'blacksmith' });
  smith.order = ['ally', 'hero', 'king'];
  // 무기 길이 (docs/combat.md 8장): 망치(길이 1)는 붙었을 때 2번 칸에서도 맨 앞 적에게 닿는다
  assert.ok(battleActions(smith).find((a) => a.id === 'slash')?.ok, '망치는 붙었을 때 2번 칸에서 닿는다');
  assert.ok(battleActions(smith).find((a) => a.id === 'cleave')?.ok, '망치 내려치기도 닿는다');
  assert.ok(battleActions(smith, 'hero').find((a) => a.id === 'slash')?.ok, '주인공 메뉴는 따로 본다');
  smith.heroSlots = [null, 'hero', 'ally', null];
  assert.ok(!battleActions(smith).find((a) => a.id === 'slash')?.ok, '3번 칸으로 떨어지면 망치도 닿지 않는다');
  // 단검(길이 0)은 2번 칸에서 닿지 않는다
  const knifeAlly = newBattle({ seed: 5, ally: 'tailor' });
  knifeAlly.order = ['ally', 'hero', 'king'];
  const knifeSwing = battleActions(knifeAlly).find((a) => a.id === 'slash')!;
  assert.ok(!knifeSwing.ok && knifeSwing.why?.includes('앞 칸'), '단검은 2번 칸에서 닿지 않는다');
  // 돌손(길이 0)도 1번 칸에서만
  const stoneAlly = newBattle({ seed: 5, ally: 'riverWorker' });
  stoneAlly.order = ['ally', 'hero', 'king'];
  assert.ok(!battleActions(stoneAlly).find((a) => a.id === 'stoneArm')?.ok, '돌손은 2번 칸에서 닿지 않는다');
  // 자동 플레이에서도 2번 칸 망치 동료가 친다
  const smithRun = battlePlayOut(77, tellPolicy, { ally: 'blacksmith' });
  assert.ok(smithRun.b.log.some((l) => l.includes('대장장이의')), '자동 플레이에서 망치 동료도 싸운다');
  assert.deepEqual(smithRun.b.log, battlePlayOut(77, tellPolicy, { ally: 'blacksmith' }).b.log, '같은 시드는 같은 기록');

  // 동료 차례에 고른 행동은 동료가 한다 (기력·긴장도 동료 것)
  const turn = newBattle({ seed: 5, ally: 'guard' });
  turn.order = ['ally', 'hero', 'king'];
  const heroSt = turn.hero.stamina;
  const allySt = turn.ally!.stamina;
  battleAct(turn, 'spear', 'torso');
  assert.equal(turn.hero.stamina, heroSt, '주인공 기력은 그대로');
  assert.equal(turn.ally!.stamina, allySt - HERO_SKILLS.spear.stamina, '동료 기력이 준다');
  assert.ok(turn.log.some((l) => l.includes(`${turn.ally!.name}의`)), '기록에 동료 이름으로 남는다');

  // 내려찍기는 1번 칸만, 휩쓸기·땅울림은 둘 다 친다
  const firstKingMove = (b: ReturnType<typeof newBattle>) => {
    const ev = drainBattleEvents(b);
    const i = ev.findIndex((e) => e.t === 'act' && e.who === 'king');
    const end = ev.findIndex((e, j) => j > i && (e.t === 'turn' || e.t === 'round'));
    return ev.slice(i, end < 0 ? undefined : end);
  };
  const hits = (ev: ReturnType<typeof drainBattleEvents>, who: string) => ev.filter((e) => (e.t === 'hit' || e.t === 'miss') && e.who === who).length;
  for (let seed = 1; seed <= 20; seed++) {
    const smash = newBattle({ seed, ally: 'guard' });
    smash.heroSlots = ['hero', 'ally', null, null];
    smash.foeSlots = [0, null, null, null];
    smash.order = ['hero', 'king'];
    smash.king.intent = 'smash';
    drainBattleEvents(smash);
    battleAct(smash, 'guard');
    const ev = firstKingMove(smash);
    assert.equal(hits(ev, 'ally'), 0, '내려찍기는 동료에게 닿지 않는다');
    assert.equal(hits(ev, 'hero'), 1, '내려찍기는 주인공을 노린다');

    const sweep = newBattle({ seed, ally: 'guard' });
    sweep.heroSlots = ['hero', 'ally', null, null];
    sweep.foeSlots = [0, null, null, null];
    sweep.order = ['hero', 'king'];
    sweep.king.intent = 'sweep';
    drainBattleEvents(sweep);
    battleAct(sweep, 'guard');
    const sev = firstKingMove(sweep);
    assert.equal(hits(sev, 'hero'), 1, '휩쓸기는 주인공을 친다');
    assert.equal(hits(sev, 'ally'), 1, '휩쓸기는 2번 칸 동료까지 닿는다');

    const quake = newBattle({ seed, ally: 'guard', dist: 1 });
    quake.order = ['hero', 'king'];
    quake.king.intent = 'quake';
    drainBattleEvents(quake);
    battleAct(quake, 'guard');
    const qev = firstKingMove(quake);
    assert.equal(hits(qev, 'hero'), 1, '땅울림은 주인공을 친다');
    assert.equal(hits(qev, 'ally'), 1, '땅울림은 동료도 친다');
  }

  // 뿌리는 둘 중 하나를 감고, 동료가 감기면 대열은 그대로다
  let rootAlly = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const rb = newBattle({ seed, ally: 'guard', dist: 2 });
    rb.order = ['hero', 'king'];
    rb.king.intent = 'roots';
    drainBattleEvents(rb);
    battleAct(rb, 'guard');
    const ev = firstKingMove(rb);
    if (ev.some((e) => e.t === 'hit' && e.who === 'ally')) {
      rootAlly++;
      assert.ok(ev.some((e) => e.t === 'call' && e.text === `${rb.ally!.name} — 다리가 묶였다 (2차례)`), '감긴 동료가 묶인다');
      assert.equal(hits(ev, 'hero'), 0, '뿌리는 한 사람만 감는다');
      assert.ok(!ev.some((e) => e.t === 'dist'), '동료가 감기면 주인공이 끌려가지 않는다');
    }
  }
  assert.ok(rootAlly > 0, '뿌리가 동료를 감는 판이 있다');

  // 동료가 문턱에서 쓰러지면 싸움에서 빠지고 싸움은 이어진다
  let fell = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const fb = newBattle({ seed, ally: 'youth', dist: 1 });
    fb.ally!.atDoor = true;
    fb.ally!.doorHits = 10;
    fb.order = ['hero', 'king'];
    fb.king.intent = 'quake';
    const stress0 = fb.hero.stress;
    drainBattleEvents(fb);
    battleAct(fb, 'guard');
    if (!fb.ally!.down) continue;
    fell++;
    assert.notEqual(fb.over, 'lose', '동료가 쓰러져도 지지 않는다');
    assert.ok(!fb.order.includes('ally'), '쓰러진 동료는 순서에서 빠진다');
    assert.ok(fb.log.some((l) => l.includes('더는 일어서지 못한다')));
    assert.ok(fb.hero.stress > stress0, '지켜본 주인공이 흔들린다');
    if (!fb.over) assert.equal(battleActor(fb), 'hero', '이제 주인공만 고른다');
    if (!fb.over) {
      battleAct(fb, 'guard');
      assert.ok(!fb.order.includes('ally'), '다음 라운드에도 동료는 빠져 있다');
    }
  }
  assert.ok(fell > 0, '동료가 쓰러지는 판이 있다');

  // 동료가 있어도 같은 시드면 같은 싸움
  const a1 = battlePlayOut(77, tellPolicy, { ally: 'guard' });
  const a2 = battlePlayOut(77, tellPolicy, { ally: 'guard' });
  assert.deepEqual(a1.b.log, a2.b.log, '동료 판도 같은 시드는 같은 기록');
  assert.ok(a1.b.log.some((l) => l.includes('경비병의')), '자동 플레이에서 동료도 싸운다');
}
// ───────── 대치 전투: 남자 주인공의 오른팔 분사 (battle/engine.ts ARM, docs/combat.md "오른팔") ─────────
{
  const plain = newBattle({ seed: 3 });
  assert.equal(plain.arm, null, '칼 든 주인공에게는 오른팔이 없다');
  assert.ok(!battleActions(plain).some((a) => ARM_SKILLS.has(a.id)), '오른팔 기술이 메뉴에 없다');
  const man = newBattle({ seed: 3, fighter: 'protagonist', dist: 1 });
  assert.equal(man.fighter, FIGHTER_PROFILES.protagonist);
  assert.deepEqual(man.arm, { hunger: 0 });
  const menu = battleActions(man, 'hero');
  for (const id of ARM_SKILLS) assert.ok(menu.some((a) => a.id === id), `${id}가 메뉴에 있다`);
  assert.equal(menu.find((a) => a.id === 'slash')?.name, '봉 휘두르기', '남자 주인공은 봉을 쓴다');
  // 동료는 오른팔 기술을 쓰지 않는다
  const withAlly = newBattle({ seed: 3, fighter: 'protagonist', ally: 'guard' });
  assert.ok(!battleActions(withAlly, 'ally').some((a) => ARM_SKILLS.has(a.id)));

  // 쓰면 굶주리고, 가끔 말을 안 듣는다 (기력은 들지 않는다)
  let obeyed = 0;
  let refused = 0;
  let pushed = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const b = newBattle({ seed, fighter: 'protagonist' });
    b.heroSlots = ['hero', null, null, null];
    b.foeSlots = [0, null, null, null];
    b.order = ['hero', 'king'];
    const st = b.hero.stamina;
    drainBattleEvents(b);
    battleAct(b, 'jetShot', 'torso');
    const ev = drainBattleEvents(b);
    assert.equal(b.hero.stamina, st, '분사는 기력을 쓰지 않는다');
    if (b.log.some((l) => l.includes('오른팔이 말을 듣지 않는다'))) {
      refused++;
      assert.equal(b.arm!.hunger, 0, '말을 안 들으면 굶주리지 않는다');
      continue;
    }
    obeyed++;
    assert.equal(b.arm!.hunger, ARM.perUse, '한 번 쓰면 굶주림이 오른다');
    const shot = ev.findIndex((e) => e.t === 'act' && e.who === 'hero');
    if (ev[shot + 1]?.t === 'hit' && ev.slice(shot).some((e) => e.t === 'call' && e.text === '숲의 왕이 한 걸음 밀려난다')) pushed++;
  }
  assert.ok(obeyed > 0 && refused > 0, `말을 듣는 판과 안 듣는 판이 다 있다 (${obeyed}/${refused})`);
  assert.ok(pushed > 0, '분사 쏘기에 맞으면 숲의 왕이 밀린다');

  // 굶주림 100이면 멈추고, 오른팔이 부서져도 못 쓴다
  const starving = newBattle({ seed: 4, fighter: 'protagonist' });
  starving.arm!.hunger = ARM.stop;
  assert.equal(battleActions(starving, 'hero').find((a) => a.id === 'jetShot')?.why, '오른팔이 굶주려 움직이지 않는다');
  const broke = newBattle({ seed: 4, fighter: 'protagonist' });
  broke.hero.parts.rarm.hp = 0;
  assert.equal(battleActions(broke, 'hero').find((a) => a.id === 'jetShot')?.why, '오른팔이 부서졌다');
  broke.hero.parts.rarm.hp = 5;
  broke.hero.bound = 2;
  assert.equal(battleActions(broke, 'hero').find((a) => a.id === 'jetFly')?.why, '다리가 묶였다');

  // 분사 비행: 떠 있는 동안 내려찍기는 빈 바닥을, 휩쓸기는 허공을 친다. 다음 내 차례에 내려선다
  let flew = 0;
  for (let seed = 1; seed <= 40; seed++) {
    for (const intent of ['smash', 'sweep'] as const) {
      const b = newBattle({ seed, fighter: 'protagonist' });
      b.heroSlots = ['hero', null, null, null];
      b.foeSlots = [0, null, null, null];
      b.order = ['hero', 'king'];
      b.king.intent = intent;
      b.king.intentHidden = false;
      drainBattleEvents(b);
      battleAct(b, 'jetFly');
      const ev = drainBattleEvents(b);
      if (!ev.some((e) => e.t === 'air' && e.on)) continue;
      flew++;
      const k = ev.findIndex((e) => e.t === 'act' && e.who === 'king');
      const kingPart = ev.slice(k, ev.findIndex((e, j) => j > k && (e.t === 'turn' || e.t === 'round')));
      assert.ok(!kingPart.some((e) => e.t === 'hit' && e.who === 'hero'), `떠 있으면 ${intent}가 닿지 않는다`);
      if (intent === 'smash') assert.ok(b.king.stuck, '내려찍기 주먹이 땅에 박힌다');
      assert.ok(ev.some((e) => e.t === 'air' && !e.on), '다음 차례에 내려선다');
      if (!b.over) assert.equal(b.hero.airborne, false);
    }
  }
  assert.ok(flew > 0, '분사 비행으로 뜨는 판이 있다');

  // 60 넘게 굶주리면 내 차례가 올 때마다 몸통을 갉아먹는다
  const bite = newBattle({ seed: 9, fighter: 'protagonist', dist: 2 });
  bite.order = ['hero', 'king'];
  bite.arm!.hunger = ARM.bite;
  bite.king.intent = 'rest';
  bite.king.tired = 1;
  const torso0 = bite.hero.parts.torso.hp;
  drainBattleEvents(bite);
  battleAct(bite, 'breathe');
  const bev = drainBattleEvents(bite);
  assert.ok(bev.some((e) => e.t === 'call' && e.text === '굶주린 오른팔이 몸통을 갉아먹는다'));
  assert.ok(bite.hero.parts.torso.hp < torso0, '몸통이 깎인다');

  // 같은 시드는 같은 싸움, 자동 플레이에서 분사를 쓴다
  const m1 = battlePlayOut(91, tellPolicy, { fighter: 'protagonist' });
  const m2 = battlePlayOut(91, tellPolicy, { fighter: 'protagonist' });
  assert.deepEqual(m1.b.log, m2.b.log, '남자 주인공 판도 같은 시드는 같은 기록');
  const used = [1, 2, 3, 4, 5, 6].some((sd) => battlePlayOut(sd, tellPolicy, { fighter: 'protagonist' }).b.log.some((l) => l.includes('점토')));
  assert.ok(used, '자동 플레이에서 오른팔을 쓴다');
}
// ───────── 마을 싸움 → 대치 전투 (combat/duel.ts, docs/combat.md "마을에서 넘어오는 대치 전투") ─────────
{
  const keep = {
    body: JSON.parse(JSON.stringify(P.body)), inv: JSON.parse(JSON.stringify(P.inv)), arm: P.arm, stamina: P.stamina, stress: P.stress,
    affl: P.affl, bracelet: P.bracelet, wand: P.wand, x: P.x, y: P.y, form: P.form, foes: G.foes.slice(), dead: G.forestKingDeadDay,
  };
  const king = makeForestKing();
  // 누구를 넘기나: 숲의 왕 일대일만
  assert.equal(duelTarget([king]), king);
  assert.equal(duelTarget([{ ...king, forestKing: false }]), null, '다른 적은 아직 지도 전투');
  assert.equal(duelTarget([king, { ...king }]), null, '여럿이면 지도 전투');
  P.form = 'twisted';
  assert.equal(duelTarget([king]), null, '뒤틀린 몸이면 지도 전투');
  P.form = keep.form;

  // 세계의 몸·물건을 대치 전투 옵션으로
  for (const n of ['몸통', '머리', '왼팔', '오른팔', '왼다리', '오른다리'] as const) P.body[n].hp = P.body[n].max;
  for (const n of ['몸통', '머리', '왼팔', '오른팔', '왼다리', '오른다리'] as const) P.body.trans[n] = false;
  P.body.왼다리.hp = 3;
  P.arm = null;
  P.stamina = 40;
  P.stress = 30;
  P.bracelet = 1;
  P.wand = 0;
  P.inv = P.inv.filter((it) => it.id !== 'cloth' && it.id !== 'meat');
  addItem(P.inv, 'cloth', 2);
  addItem(P.inv, 'meat', 1);
  const { battle: o, start } = duelOptions();
  assert.deepEqual(o.body!.torso, { hp: P.body.몸통.max * 2, max: P.body.몸통.max * 2 }, '머리·몸통·팔은 두 배로');
  assert.deepEqual(o.body!.legs, { hp: 3 + P.body.오른다리.hp, max: P.body.왼다리.max + P.body.오른다리.max }, '두 다리는 합친다');
  assert.equal(o.armHunger, null, '친구 팔이 없으면 오른팔이 없다');
  assert.ok(o.extraSkills!.includes('bracelet'), '가진 팔찌를 쓸 수 있다');
  const b = newBattle(o);
  assert.equal(b.arm, null);
  assert.ok(!battleActions(b, 'hero').some((a) => ARM_SKILLS.has(a.id)), '오른팔 기술이 메뉴에 없다');
  assert.ok(battleActions(b, 'hero').some((a) => a.id === 'bracelet'), '팔찌가 메뉴에 있다');
  assert.equal(b.hero.bandage, 2, '천 2장이 지혈 2번');
  assert.ok(b.hero.food >= 1, '고기를 먹이로 던진다');
  assert.equal(b.hero.stamina, 40);
  assert.equal(b.hero.stress, 30);
  // 오른팔 자리에 친구가 묶여 있으면 오른팔 기술을 쓰고, 굶주림을 들고 들어간다
  P.arm = { name: '친구', hunger: 24 };
  P.body.오른팔.hp = 0;
  const keepGender = P.gender;
  P.gender = 'M';
  const withArm = duelOptions();
  assert.equal(withArm.battle.armHunger, 24);
  assert.equal(withArm.battle.body!.rarm!.hp, P.body.오른팔.max * 2, '친구 팔은 성한 팔로 싸운다');
  const ba = newBattle(withArm.battle);
  assert.deepEqual(ba.arm, { hunger: 24 });
  assert.equal(withArm.battle.fighter, 'protagonist', '남자 주인공은 봉과 분사');
  // 자유 시작의 여자 주인공은 칼(예전 여주인공 그림)로 싸우고, 묶인 친구가 있으면 분사를 더한다
  P.gender = 'F';
  const her = duelOptions();
  assert.ok(her.heroine && her.battle.fighter === 'hero');
  const hb = newBattle(her.battle);
  assert.deepEqual(hb.arm, { hunger: 24 }, '여자 주인공도 친구 팔의 굶주림을 들고 간다');
  assert.ok(battleActions(hb, 'hero').some((a) => a.id === 'jetShot') && battleActions(hb, 'hero').some((a) => a.id === 'slash'), '칼과 분사를 함께 쓴다');
  P.gender = keepGender;

  // 끝난 판을 세계로: 몸통 반, 왼팔 잃음, 다리 2 깎임, 오른팔(친구)은 그대로, 쓴 물건 빠짐
  ba.hero.parts.torso.hp = 9;
  ba.hero.parts.larm.hp = 0;
  ba.hero.parts.legs.hp -= 2;
  ba.hero.parts.rarm.hp = 1;
  ba.hero.bandage = 1;
  ba.hero.food = withArm.start.food - 1;
  ba.hero.bracelet = 0;
  ba.hero.stamina = 25;
  ba.hero.stress = 50;
  ba.arm!.hunger = 48;
  ba.over = 'calm';
  const leftBefore = P.body.왼다리.hp;
  const rightBefore = P.body.오른다리.hp;
  G.foes = [...G.foes, king];
  applyDuel(ba, king, withArm.start);
  assert.equal(P.body.몸통.hp, 5, '몸통 9 → 세계 5 (반올림 위로)');
  assert.equal(P.body.왼팔.hp, 0, '0이 된 팔은 잃는다');
  assert.equal(P.body.오른팔.hp, 0, '친구 팔의 피해는 살에 돌려주지 않는다');
  assert.equal(leftBefore + rightBefore - P.body.왼다리.hp - P.body.오른다리.hp, 2, '다리 피해 2');
  assert.equal(P.body.왼다리.hp, leftBefore, '성한 다리부터 깎인다');
  assert.equal(countItem(P.inv, 'cloth'), 1, '쓴 천이 빠진다');
  assert.equal(countItem(P.inv, 'meat'), 0, '던진 고기가 빠진다');
  assert.equal(P.bracelet, 0, '쓴 팔찌가 빠진다');
  assert.equal(P.stamina, 25);
  assert.equal(P.stress, 30 + 20, '긴장은 오른 만큼');
  assert.equal(P.arm!.hunger, 48, '오른팔 굶주림을 들고 나온다');
  assert.ok(G.foes.includes(king) && !king.provoked && king.sleep >= 60, '달래면 숲의 왕이 남아 물러난다');

  // 달아나면 숲의 왕에게서 멀어진다
  P.x = FOREST_KING_ANCHOR[0];
  P.y = FOREST_KING_ANCHOR[1] + 1;
  const fled = newBattle(duelOptions().battle);
  fled.over = 'fled';
  applyDuel(fled, king, duelOptions().start);
  assert.ok(Math.max(Math.abs(P.x - king.x), Math.abs(P.y - king.y)) > 1, '달아나면 숲의 왕에게서 떨어진다');

  // 이기면 숲의 왕의 핵, 쓰러진 날, 지도에서 사라짐
  const cores = countItem(P.inv, FOREST_KING_CORE);
  const won = newBattle(duelOptions().battle);
  won.over = 'win';
  applyDuel(won, king, duelOptions().start);
  assert.equal(countItem(P.inv, FOREST_KING_CORE), cores + 1);
  assert.equal(G.forestKingDeadDay, dayOf());
  assert.ok(!G.foes.includes(king));

  Object.assign(P, { arm: keep.arm, stamina: keep.stamina, stress: keep.stress, affl: keep.affl, bracelet: keep.bracelet, wand: keep.wand, x: keep.x, y: keep.y, form: keep.form });
  P.body = keep.body;
  P.inv = keep.inv;
  G.foes = keep.foes;
  G.forestKingDeadDay = keep.dead;
}

// ───────── 곰·도적 대치 전투 (battle/foes.ts, combat/duel.ts 2단계) ─────────
{
  // 엔진: 적마다 이름·부위·능력치가 다르다
  const bearB = newBattle({ seed: 5, foe: 'bear' });
  assert.equal(bearB.king.name, '곰');
  assert.equal(bearB.king.parts.larm.name, '왼 앞발');
  assert.equal(bearB.foe.stats.speed, FOES.bear.stats.speed);
  const banditB = newBattle({ seed: 5, foe: 'bandit' });
  assert.equal(banditB.king.name, '도적');
  assert.equal(newBattle({ seed: 5 }).king.name, '숲의 왕', '생략하면 숲의 왕');
  assert.equal(newBattle({ seed: 5, foe: 'nope' }).king.name, '숲의 왕', '모르는 적이면 숲의 왕');
  // 도적은 먹이 투척을 받지 않는다. 항복은 성향과 체력으로 판정한다.
  const feedB = battleActions(banditB, 'hero').find((a) => a.id === 'feed')!;
  assert.ok(!feedB.ok && feedB.why === '먹이로 달랠 상대가 아니다');
  battleAct(banditB, 'talk');
  assert.equal(banditB.over, null, '이 시드에서 성한 도적은 설득을 거절한다');
  assert.ok(banditB.log.some((l) => l.includes('설득이 통하지 않았다')));
  const giveUp = newBattle({ seed: 6, foe: 'bandit' });
  giveUp.king.parts.torso.hp = giveUp.king.parts.torso.max / 2;
  battleAct(giveUp, 'talk');
  assert.equal(giveUp.over, 'calm', '체력 절반 이하이고 기본 자기보호가 65인 도적은 항복한다');
  // 도적은 날래서 처음부터 한 라운드에 두 번 움직인다. 곰은 성나기 전엔 한 번
  const countKingTurns = (foe: string) => {
    const b = newBattle({ seed: 17, foe, stamina: 100 });
    const ev = drainBattleEvents(b);
    for (let i = 0; i < 12 && !b.over && b.round < 4; i++) {
      battleAct(b, 'guard');
      ev.push(...drainBattleEvents(b));
    }
    const per: number[] = [];
    for (const e of ev) {
      if (e.t === 'round') per.push(0);
      else if (e.t === 'turn' && e.who === 'king' && per.length) per[per.length - 1]++;
    }
    return per.slice(0, 3);
  };
  assert.deepEqual(countKingTurns('bandit'), [2, 2, 2], '도적은 라운드마다 두 번');
  assert.deepEqual(countKingTurns('bear'), [1, 1, 1], '곰은 성나기 전엔 한 번');
  // 곰의 물어뜯기·도적의 내려베기는 물러서면 헛치고 틈이 난다 (숲의 왕 내려찍기와 같은 읽기)
  for (const [foe, move, whiff] of [['bear', 'bite', '이빨이 허공을 문다.'], ['bandit', 'chop', '칼이 빈 바닥을 찍는다.']] as const) {
    const b = newBattle({ seed: 3, foe });
    b.heroSlots = [null, 'hero', null, null];
    b.foeSlots = [0, null, null, null];
    b.king.intent = move;
    b.king.intentHidden = false;
    b.order = ['hero', 'king'];
    battleAct(b, 'guard');
    assert.ok(b.log.includes(whiff), `${foe}: 떨어져 있으면 ${move}가 빈 데를 친다`);
  }
  // 곰의 들이받기는 멀리서 단숨에 붙는다
  const charge = newBattle({ seed: 3, foe: 'bear' });
  charge.heroSlots = [null, null, 'hero', null];
  charge.foeSlots = [0, null, null, null];
  charge.king.intent = 'charge';
  charge.order = ['hero', 'king'];
  battleAct(charge, 'guard');
  assert.ok(charge.log.includes('곰이 땅을 박차고 들이받는다.') && battleFoeDist(charge, 0) <= 1, '들이받기는 앞 칸으로 파고든다');
  // 같은 시드는 같은 싸움
  for (const foe of ['bear', 'bandit']) {
    assert.deepEqual(battlePlayOut(33, tellPolicy, { foe }).b.log, battlePlayOut(33, tellPolicy, { foe }).b.log, `${foe}: 같은 시드는 같은 기록`);
  }
  // 난이도: 숲의 왕보다 쉽고, 아무렇게나 누르면 진다
  const N2 = 400;
  const rate = (foe: string, policy: typeof tellPolicy) => winRates(policy, N2, { foe, fighter: 'protagonist' }).count.win / N2;
  // 최종 균형 (300판 표본 오차 감안)
  const bearInfo = rate('bear', infoPolicy);
  const banditInfo = rate('bandit', infoPolicy);
  assert.ok(bearInfo >= 0.14 && bearInfo <= 0.32, `곰 infoPolicy 승률 ${bearInfo}`);
  assert.ok(banditInfo >= 0.14 && banditInfo <= 0.32, `도적 infoPolicy 승률 ${banditInfo}`);
  assert.ok(rate('bear', battleRandom) < 0.05 && rate('bandit', battleRandom) < 0.1, '아무렇게나 누르면 대개 진다');

  // 세계: 누구를 넘기나
  const keep = { foes: G.foes.slice(), x: P.x, y: P.y, money: G.money, inv: JSON.parse(JSON.stringify(P.inv)), body: JSON.parse(JSON.stringify(P.body)), stress: P.stress, stamina: P.stamina };
  const bear = makeBear(P.x + 1, P.y);
  const mkBandit = (x: number, y: number) => {
    const r = { kind: 'bandit' as const, name: '도적', x, y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: true, sight: 12, facing: [1, 0] as [number, number], desc: '시험 도적' };
    attachBanditLife(r);
    return r;
  };
  const bandit = mkBandit(P.x + 1, P.y);
  assert.equal(duelTarget([bear]), bear, '곰 일대일은 대치 전투');
  assert.equal(duelTarget([bandit]), bandit, '도적 일대일은 대치 전투');
  const wb = { ...bandit, kind: 'wandbandit' as const, charges: 2 };
  assert.equal(duelTarget([wb]), wb, '지팡이 도적도 대치 전투');
  assert.equal(duelOptions(wb).battle.foe, 'wandBandit');
  assert.equal(duelOptions(wb).battle.foeCharges, 2, '쓰고 남은 번개를 들고 온다');
  // 같은 편이 더 붙으면 적 무리로 함께 대치 전투에 선다 (넷까지, 숲의 왕은 늘 혼자)
  const bear2 = makeBear(P.x + 2, P.y);
  assert.equal(duelTarget([bear], { enemies: [bear, bear2], allies: [] }), bear, '같은 편이 더 붙으면 적 무리로 대치 전투');
  assert.deepEqual(duelPack(bear, { enemies: [bear, bear2] }), [bear2], '뒤에 붙은 곰은 2번 칸');
  assert.equal(duelTarget([bear], { enemies: [bear, bear2, makeBear(P.x + 3, P.y), makeBear(P.x + 4, P.y), makeBear(P.x + 5, P.y)], allies: [] }), null, '다섯이면 지도 전투');
  assert.equal(duelTarget([bear], { enemies: [bear, { ...bear, kind: 'beast' }], allies: [] }), null, '넘기지 못하는 적이 섞이면 지도 전투');
  assert.equal(duelTarget([bandit], { enemies: [bandit], allies: [G.npcs[0]] }), bandit, '우리 편이 한 사람이면 동료로 함께 대치 전투');
  // 우리 편 사람은 셋까지 2~4번 칸으로 함께 대치 전투에 선다 (docs/combat.md 8장 결정 4, 예전에는 둘이면 지도 전투였다)
  assert.equal(duelTarget([bandit], { enemies: [bandit], allies: [G.npcs[0], G.npcs[1]] }), bandit, '우리 편 둘도 대치 전투');
  assert.equal(duelTarget([bandit], { enemies: [bandit], allies: [G.npcs[0], G.npcs[1], G.npcs[2]] }), bandit, '우리 편 셋까지 대치 전투');
  assert.equal(duelTarget([bandit], { enemies: [bandit], allies: G.npcs.slice(0, 4) }), null, '우리 편이 넷이면 지도 전투');
  {
    const crew = G.npcs.filter((n) => n.age >= 20 && n.age <= 55 && !n.dead).slice(0, 3);
    assert.deepEqual(duelAllies({ allies: crew }), crew, '가까운 순서 그대로 2~4번 칸');
    const mo = duelOptions(bandit, crew[0], [], undefined, null, crew.slice(1));
    assert.equal(mo.battle.more?.length, 2, '3·4번 칸 동료를 엔진에 넘긴다');
    assert.equal(mo.moreCasts?.length, 2, '3·4번 칸 동료 그림');
    // 끝나면 3·4번 칸 동료의 몸도 세계로 돌아간다
    const mb = newBattle(mo.battle);
    const torso0 = crew[2].body['몸통'].hp;
    mb.more[1].state.parts.torso.hp = Math.max(1, mb.more[1].state.parts.torso.hp - 6);
    mb.over = 'fled';
    const keepMoney = G.money;
    applyDuel(mb, bandit, mo.start, crew[0], [], null, crew.slice(1));
    assert.ok(crew[2].body['몸통'].hp < torso0, '4번 칸 동료가 다친 만큼 세계 몸도 다쳤다');
    G.money = keepMoney;
  }
  assert.equal(duelTarget([bandit], { enemies: [bandit], allies: [makeBear(P.x + 3, P.y)] }), null, '짐승 동료는 아직 지도 전투');
  assert.equal(duelAlly({ allies: [G.npcs[0]] }), G.npcs[0]);
  assert.equal(duelAlly({ allies: [] }), null);
  assert.equal(duelOptions(bear).battle.foe, 'bear');
  assert.equal(duelOptions(bandit).battle.foe, 'bandit');

  // 실제로 싸움이 나면: 둘레에 아무도 없는 바위고원에서 곰과 마주친다
  P.x = FOREST_KING_ANCHOR[0] - 4;
  P.y = FOREST_KING_ANCHOR[1] + 2;
  for (const o of G.npcs) if (Math.max(Math.abs(o.x - P.x), Math.abs(o.y - P.y)) <= 12) {
    o.x = o.home.door[0];
    o.y = o.home.door[1];
    o.path = [];
  }
  const cap: { opts?: DuelOptions; done?: (b: DuelBattle) => void } = {};
  setDuelView((o, _w, done) => {
    cap.opts = o;
    cap.done = done;
    return { destroy() {} };
  });
  const lone = makeBear(P.x + 1, P.y);
  G.foes = [lone];
  const sides = combatSides([lone]);
  assert.deepEqual([sides.enemies.length, sides.allies.length], [1, 0], '둘레에 끼어들 이가 없다');
  startCombat([lone], '발견');
  assert.ok(!CB && duelOpen() && cap.opts?.foe === 'bear', '혼자 덤빈 곰과는 대치 전투');
  const meat0 = countItem(P.inv, 'meat');
  const hide0 = countItem(P.inv, 'hide');
  const money0 = G.money;
  const wonBear = newBattle(cap.opts!);
  wonBear.over = 'win';
  cap.done!(wonBear);
  assert.ok(!duelOpen() && !G.foes.includes(lone), '이기면 곰이 지도에서 사라진다');
  assert.deepEqual([countItem(P.inv, 'meat') - meat0, countItem(P.inv, 'hide') - hide0, G.money - money0], [2, 1, 2], '지도 전투와 같은 곰 전리품');
  // 곰이 둘이면 둘 다 맞은편 무리로 대치 전투에 선다 (적 무리 3단계). 둘 다 쓰러뜨리면 둘의 전리품
  const pair = [makeBear(P.x + 1, P.y), makeBear(P.x + 2, P.y)];
  G.foes = [...pair];
  startCombat([pair[0]], '발견');
  assert.ok(!CB && duelOpen(), '곰이 둘이면 적 무리로 대치 전투');
  assert.deepEqual(cap.opts?.pack?.map((p) => p.foe), ['bear'], '뒤에 붙은 곰이 2번 칸');
  const meatPair = countItem(P.inv, 'meat');
  const wonPair = newBattle(cap.opts!);
  wonPair.pack[0].out = wonPair.pack[1].out = 'win';
  wonPair.over = 'win';
  cap.done!(wonPair);
  assert.ok(!duelOpen() && pair.every((f) => !G.foes.includes(f)), '곰 둘이 지도에서 사라진다');
  assert.equal(countItem(P.inv, 'meat') - meatPair, 4, '곰 둘의 고기');
  // 먹이를 받은 곰은 물러난다
  const fedBear = makeBear(P.x + 1, P.y);
  G.foes = [fedBear];
  const fedB = newBattle(duelOptions(fedBear).battle);
  fedB.over = 'calm';
  applyDuel(fedB, fedBear, duelOptions(fedBear).start);
  assert.ok(fedBear.fleeing && (fedBear.calmUntil ?? 0) > G.mins && !fedBear.provoked, '먹이를 받은 곰은 한동안 덤비지 않고 물러난다');
  // 도적: 이기면 지닌 돈, 항복하면 길 밖으로, 힘 조절로 쓰러뜨리면 생포 처분 창
  const robber = mkBandit(P.x + 1, P.y);
  G.foes = [robber];
  const m1 = G.money;
  const wonBandit = newBattle(duelOptions(robber).battle);
  wonBandit.over = 'win';
  applyDuel(wonBandit, robber, duelOptions(robber).start);
  assert.ok(G.money - m1 >= 10 && G.money - m1 < 30 && !G.foes.includes(robber), '도적이 지닌 돈 10~29닢');
  const quitter = mkBandit(P.x + 1, P.y);
  G.foes = [quitter];
  const quitB = newBattle(duelOptions(quitter).battle);
  quitB.over = 'calm';
  applyDuel(quitB, quitter, duelOptions(quitter).start);
  assert.ok(quitter.fleeing && G.foes.includes(quitter), '항복한 도적은 달아난다');
  const sleeper = mkBandit(P.x + 1, P.y);
  G.foes = [sleeper];
  startCombat([sleeper], '선제공격');
  assert.ok(duelOpen() && cap.opts?.foe === 'bandit', '혼자 덤빈 도적과는 대치 전투');
  const subB = newBattle(cap.opts!);
  subB.over = 'subdued';
  cap.done!(subB);
  assert.ok(dialogOpen(), '쓰러뜨린 도적을 어떻게 할지 묻는다');
  drainDialog('3'); // ③ 그대로 두고 떠나기
  assert.ok(G.foes.includes(sleeper) && sleeper.sleep >= 40, '두고 떠나면 도적이 잠든 채 남는다');

  // 동료 합류 (3단계): 8칸 안 우리 편이 한 사람이면 2번 칸에 선다
  const guard = G.npcs.find((n) => n.job === '경비병')!;
  Object.assign(guard, { age: 20, item: undefined, mat: '화강암' });
  assert.equal(allyFighterKey(guard), 'guard', '경비병은 경비병 싸움꾼');
  assert.equal(allyFighterKey({ ...guard, job: '대장장이', age: 20, item: undefined, mat: '화강암' }), 'blacksmith');
  assert.equal(allyFighterKey({ ...guard, job: '농부', age: 80, item: undefined, mat: '화강암' }), 'elder', '늙은 몸은 늙은이 싸움꾼');
  assert.equal(allyFighterKey({ ...guard, job: '농부', age: 20, item: undefined, mat: '화강암' }), 'farmer', '농부는 괭이를 든 농부 싸움꾼');
  assert.equal(castFor('farmer', 'M', 1)?.job, 'farmer', '농부 출연진 그림이 있다');
  const gBody0 = JSON.parse(JSON.stringify(guard.body));

  guard.x = P.x - 2;
  guard.y = P.y;
  guard.path = [];
  const helped = mkBandit(P.x + 1, P.y);
  G.foes = [helped];
  // 초반(프롤로그 + 본편 첫 해)에도 경비병('경비병'·'경비대장')은 우리 편으로 합류한다 (docs/combat.md 8장 "4단계 균형")
  const hs = combatSides([helped]);
  assert.deepEqual([hs.enemies.length, hs.allies.length, hs.allies[0]], [1, 1, guard], '초반에도 곁의 경비병이 우리 편으로 선다');
  startCombat([helped], '발견');
  assert.ok(!CB && duelOpen(), '경비병 하나가 곁에 있으면 함께 대치 전투');
  assert.equal(cap.opts?.ally, 'guard');
  assert.equal(cap.opts?.allyName, who(guard));
  assert.equal(cap.opts?.allyBody?.torso?.max, guard.body['몸통'].max * 2, '동료 몸도 세계 몸 그대로');
  const allyB = newBattle(cap.opts!);
  assert.ok(allyB.ally && allyB.ally.parts.torso.max === guard.body['몸통'].max * 2, '엔진이 동료 몸을 받는다');
  // 동료가 다쳐서 이기면 다친 몸이 마을로 돌아간다
  allyB.ally!.parts.torso.hp = 2;
  allyB.ally!.parts.legs.hp = allyB.ally!.parts.legs.max - 3;
  allyB.over = 'win';
  cap.done!(allyB);
  assert.ok(!duelOpen() && G.npcs.includes(guard), '버틴 동료는 산다');
  assert.equal(guard.body['몸통'].hp, 1, '동료 몸통 피해가 남는다');
  const legSum = (b: typeof guard.body) => b['왼다리'].hp + b['오른다리'].hp;
  assert.equal(legSum(gBody0) - legSum(guard.body), 3, '동료 다리 피해가 남는다');
  // 동료가 문턱에서 쓰러지면 죽는다 (지도 전투에서 문턱을 넘은 것과 같다)
  const doomed = mkBandit(P.x + 1, P.y);
  G.foes = [doomed];
  const deadB = newBattle(duelOptions(doomed, guard).battle);
  deadB.ally!.down = true;
  deadB.over = 'win';
  applyDuel(deadB, doomed, duelOptions(doomed, guard).start, guard);
  assert.ok(!G.npcs.includes(guard), '쓰러진 동료는 숨이 멎는다');
  assert.ok(logLines.some((l) => l.t.includes('도적에게 당해 숨이 멎었다')), '동료가 죽은 것을 본다');

  // 동료 장비: 팔찌를 찬 헌터는 헌터 기술에 공기포를 더한다. 사흘 이슬은 쓴 만큼 세계에서 준다
  const kit = G.npcs.find((n) => n.job === '헌터')!;
  const kit0 = { item: kit.item, dew: kit.dew, age: kit.age, mat: kit.mat };
  Object.assign(kit, { item: '바람통 팔찌', dew: 1, age: 20, mat: '화강암' });
  const kitFoe = mkBandit(P.x + 1, P.y);
  G.foes = [kitFoe];
  const kitOpt = duelOptions(kitFoe, kit);
  assert.equal(allyFighterKey(kit), 'braceletMage', '그림은 초상화처럼 팔찌 마법사');
  assert.equal(kitOpt.battle.ally, 'hunter', '싸움은 헌터 직업 그대로');
  const kitB = newBattle(kitOpt.battle);
  kitB.heroSlots = ['hero', 'ally', null, null];
  kitB.foeSlots = [0, null, null, null];
  kitB.order = ['ally', 'hero', 'king'];
  const kitActs = battleActions(kitB, 'ally');
  // 2번 칸이라 칼은 닿지 않는다. 헌터 동료도 팔찌가 있으면 뒤에서 공기포를 쏜다
  assert.ok(kitActs.some((a) => a.id === 'slash') && ['bracelet', 'dew'].every((id) => kitActs.some((a) => a.id === id && a.ok)), '헌터 칼에 팔찌·이슬을 더한다');
  assert.equal(kitB.ally!.bracelet, FIGHTER_PROFILES.braceletMage.items.bracelet, '팔찌 공기포 수');
  const pdew0 = G.pdew;
  battleAct(kitB, 'dew', 'torso');
  assert.equal(kitB.allyRelics?.dew, 0, '동료가 이슬 하나를 쓴다');
  assert.ok(!battleActions(kitB, 'ally').find((a) => a.id === 'dew')?.ok, '다 쓴 이슬은 못 고른다');
  kitB.over = 'win';
  applyDuel(kitB, kitFoe, kitOpt.start, kit);
  assert.equal(kit.dew, 0, '쓴 이슬이 세계에서 준다');
  assert.equal(G.pdew, pdew0, '주인공 이슬은 그대로');
  assert.equal(kit.item, '바람통 팔찌', '마을 사람 팔찌는 닳지 않는다 (지도 전투와 같다)');
  // 팔을 잃은 동료: 다 잃으면 물어뜯고 크게 못 휘두른다. 활은 두 손이 있어야 당긴다
  const armless = newBattle({ seed: 3, foe: 'bandit', dist: 0, ally: 'hunter', allyExtraSkills: ['bracelet'], allyItems: { bracelet: 2 } });
  armless.ally!.parts.larm.hp = armless.ally!.parts.rarm.hp = 0;
  const armlessActs = battleActions(armless, 'ally');
  assert.equal(armlessActs.find((a) => a.id === 'slash')?.name, '물어뜯기', '팔이 없으면 물어뜯는다');
  assert.ok(!armlessActs.some((a) => a.id === 'cleave'), '팔이 없으면 내려베기가 없다');
  assert.ok(!armlessActs.find((a) => a.id === 'bracelet')?.ok, '팔이 없으면 팔찌도 못 쓴다');
  const oneArm = newBattle({ seed: 3, foe: 'bandit', dist: 1, ally: 'forestHunter' });
  oneArm.ally!.parts.larm.hp = 0;
  assert.ok(!battleActions(oneArm, 'ally').find((a) => a.id === 'bow')?.ok, '한 팔로는 활을 못 당긴다');
  assert.ok(battleActions(newBattle({ seed: 3, foe: 'bandit', dist: 1, ally: 'forestHunter' }), 'ally').find((a) => a.id === 'bow')?.ok, '두 팔이면 활을 쏜다');
  Object.assign(kit, kit0);
  // 돌손 강꾼 동료: 세계의 굳은 왼팔을 들고 와서, 그 팔은 맞아도 다치지 않고 무기를 쥐지 못한다
  const river = G.npcs.find((n) => n !== kit && n.job !== '헌터' && n.job !== '아이' && G.npcs.includes(n))!;
  const river0 = { job: river.job, item: river.item, dew: river.dew, age: river.age, mat: river.mat, trans: river.body.trans };
  Object.assign(river, { job: '강꾼', item: undefined, dew: 0, age: 20, mat: '화강암' });
  river.body.trans = { 왼팔: true };
  const riverOpt = duelOptions(kitFoe, river).battle;
  assert.equal(riverOpt.ally, 'riverWorker');
  assert.deepEqual(riverOpt.allyStoneArms, ['larm'], '돌손은 왼팔');
  let blocked = false;
  for (let seed = 1; seed <= 200 && !blocked; seed++) {
    const rb = newBattle({ ...riverOpt, seed, foe: 'forestKing', dist: 0, stamina: 100, body: undefined });
    const larm0 = rb.ally!.parts.larm.hp;
    for (let i = 0; i < 80 && !rb.over; i++) battleAct(rb, 'guard');
    blocked = rb.events.some((e) => e.t === 'call' && e.text.includes('굳은 왼팔이 막아냈다'));
    assert.equal(rb.ally!.parts.larm.hp, larm0, '굳은 팔은 다치지 않는다');
  }
  assert.ok(blocked, '숲의 왕의 공격을 돌손이 막아내는 판이 있다');
  Object.assign(river, { job: river0.job, item: river0.item, dew: river0.dew, age: river0.age, mat: river0.mat });
  river.body.trans = river0.trans;
  setDuelView(null);

  // ── 적 무리 (다키스트 던전식): 적이 여럿이면 1번 칸부터 서고, 뒤 칸은 한 걸음씩 멀다 ──
  {
    const pk = newBattle({ seed: 21, foe: 'bandit', pack: [{ foe: 'bandit' }], dist: 0 });
    pk.foeSlots = [0, 1, null, null];
    assert.equal(pk.pack.length, 2, '도적 둘이 선다');
    assert.deepEqual([battleFoeDist(pk, 0), battleFoeDist(pk, 1)], [0, 1], '뒤 칸 도적은 한 걸음 더 멀다');
    pk.order = ['hero', 'king', 'king1'];
    battleTarget(pk, 1);
    assert.equal(pk.king, pk.pack[1].king, '고른 적을 가리킨다');
    // 무기 길이 (docs/combat.md 8장): 칼(길이 1)은 붙었을 때 1번 칸에서 적 2번 칸까지 닿는다. 주먹(길이 0)은 맨 앞만
    assert.ok(battleActions(pk, 'hero').find((a) => a.id === 'slash')?.ok, '붙었을 때 칼은 뒤 칸 적에게도 닿는다');
    const fist = newBattle({ seed: 21, foe: 'bandit', pack: [{ foe: 'bandit' }], dist: 0, fighter: 'alleyYouth' });
    fist.foeSlots = [0, 1, null, null];
    fist.order = ['hero', 'king', 'king1'];
    battleTarget(fist, 1);
    assert.equal(battleActions(fist, 'hero').find((a) => a.id === 'slash')?.why, '맨 앞 적에게만 닿는다', '주먹은 뒤 칸 적에게 닿지 않는다');
    const packAlly = newBattle({ seed: 21, foe: 'bandit', pack: [{ foe: 'bandit' }], dist: 0, ally: 'blacksmith' });
    packAlly.foeSlots = [0, 1, null, null];
    packAlly.order = ['ally', 'hero', 'king', 'king1'];
    battleTarget(packAlly, 1);
    assert.ok(!battleActions(packAlly, 'ally').find((a) => a.id === 'slash')?.ok, '2번 칸 망치는 뒤 칸 적에게 닿지 않는다');
    battleTarget(packAlly, 0);
    assert.ok(battleActions(packAlly, 'ally').find((a) => a.id === 'slash')?.ok, '2번 칸 망치는 맨 앞 적에게 닿는다');
    battleTarget(pk, 0);
    assert.ok(battleActions(pk, 'hero').find((a) => a.id === 'slash')?.ok, '앞 칸 적은 벤다');
    // 앞 적이 쓰러져도 판은 이어지고, 뒤 적이 앞으로 선다
    pk.pack[0].king.parts.torso.hp = 1;
    pk.pack[0].king.parts.torso.armor = 0;
    for (let i = 0; i < 30 && !pk.pack[0].out && !pk.over; i++) {
      if (battleActor(pk) === 'hero') battleAct(pk, 'slash', 'torso', 0);
      else battleAct(pk, 'guard');
    }
    assert.equal(pk.pack[0].out, 'win', '앞 도적이 쓰러진다');
    assert.equal(pk.over, null, '남은 도적이 있으면 판이 이어진다');
    assert.deepEqual(battleStanding(pk), [1]);
    assert.equal(battleFoeRank(pk, 1), 0, '남은 도적이 맨 앞 칸에 선다');
    assert.ok(!pk.order.includes('king'), '쓰러진 적은 차례가 없다');
    assert.equal(pk.target, 1, '노리던 적이 빠지면 곧바로 남은 적을 노린다');
    pk.pack[1].king.parts.torso.hp = 1;
    pk.pack[1].king.parts.torso.armor = 0;
    for (let i = 0; i < 40 && !pk.over; i++) {
      if (battleActor(pk) === 'hero' && battleGap(pk, 'hero', 1) <= 1) battleAct(pk, 'slash', 'torso');
      else if (battleActor(pk) === 'hero') battleAct(pk, 'advance');
      else battleAct(pk, 'guard');
    }
    assert.equal(pk.over, 'win', '모두 쓰러지면 이긴다');
    // 뒤 칸 적의 행동에는 칸 번호가 붙고, 같은 시드는 같은 기록
    const packRun = () => battlePlayOut(33, tellPolicy, { foe: 'bandit', pack: [{ foe: 'bandit' }, { foe: 'bandit' }] }).b;
    const r1 = packRun();
    assert.ok(r1.over, '도적 셋과의 판이 끝난다');
    assert.deepEqual(r1.log, packRun().log, '같은 시드 같은 기록');
    assert.ok(r1.pack.every((p, i) => i === 0 || p.out !== undefined), '무리 상태가 남는다');
  }

  // ── 지팡이 도적·독사·큰사슴 (4단계) ──
  // 엔진: 번개는 들고 온 만큼만 쏘고, 다하면 고르지 않는다
  const wbB = newBattle({ seed: 8, foe: 'wandBandit', foeCharges: 1, dist: 2 });
  assert.equal(wbB.king.charges, 1);
  assert.equal(newBattle({ seed: 8, foe: 'wandBandit' }).king.charges, 3, '기본 번개 세 번');
  wbB.king.intent = 'bolt';
  wbB.king.intentHidden = false;
  wbB.order = ['hero', 'king'];
  battleAct(wbB, 'guard');
  assert.ok(wbB.log.some((l) => l.includes('번개가 뻗어 온다')) && wbB.king.charges === 0, '번개를 쏘면 하나 준다');
  for (let i = 0; i < 20 && !wbB.over; i++) {
    assert.notEqual(wbB.king.intent, 'bolt', '번개가 다하면 번개를 고르지 않는다');
    battleAct(wbB, 'guard');
  }
  // 독사: 물리면 독이 남아 내 차례마다 몸통이 상하고, 천으로 동여매면 짜낸다
  const snB = newBattle({ seed: 4, foe: 'snake', dist: 0, items: { bandage: 2 } });
  snB.hero.poison = 2;
  snB.order = ['hero', 'king'];
  snB.king.intent = 'slither';
  drainBattleEvents(snB);
  battleAct(snB, 'guard');
  assert.ok(snB.hero.poison === 1 && drainBattleEvents(snB).some((e) => e.t === 'hit' && e.who === 'hero' && e.part === 'torso' && e.dmg === 1), '독이 돌면 내 차례에 몸통이 1 상한다');
  assert.ok(battleActions(snB, 'hero').find((a) => a.id === 'bandage')?.ok, '독이 들면 천을 쓸 수 있다');
  if (snB.order[0] === 'hero' && !snB.over) {
    battleAct(snB, 'bandage');
    assert.ok(drainBattleEvents(snB).some((e) => e.t === 'call' && e.text === '독을 짜냈다'), '천으로 독을 짜낸다');
  }
  const fangB = newBattle({ seed: 2, foe: 'snake', dist: 0 });
  for (let i = 0; i < 30 && !fangB.hero.poison && !fangB.over; i++) {
    fangB.king.intent = 'fangs';
    fangB.order = ['hero', 'king'];
    battleAct(fangB, 'guard');
  }
  assert.ok(fangB.log.some((l) => l.includes('독사가 튀어 올라 문다')) && fangB.hero.poison > 0, '독니에 물리면 독이 든다');
  // 짐승은 크게 다치면 달아난다 (꼬리·뒷다리를 부수면 못 달아난다)
  const mooseB = newBattle({ seed: 9, foe: 'moose', dist: 0 });
  mooseB.king.intent = 'runoff';
  mooseB.order = ['hero', 'king'];
  battleAct(mooseB, 'guard');
  assert.equal(mooseB.over, 'calm', '큰사슴이 달아나면 싸움이 끝난다');
  assert.ok(mooseB.log.includes(FOES.moose.texts.runOff!));
  const lame = newBattle({ seed: 9, foe: 'moose', dist: 0 });
  lame.king.parts.legs.hp = 0;
  lame.king.parts.torso.hp = 3;
  for (let i = 0; i < 15 && !lame.over; i++) {
    assert.notEqual(lame.king.intent, 'runoff', '뒷다리가 꺾이면 달아나지 못한다');
    battleAct(lame, 'guard');
  }
  // 뿔은 물러서면 헛친다
  const antB = newBattle({ seed: 3, foe: 'moose' });
  antB.heroSlots = [null, 'hero', null, null];
  antB.foeSlots = [0, null, null, null];
  antB.king.intent = 'antler';
  antB.king.intentHidden = false;
  antB.order = ['hero', 'king'];
  battleAct(antB, 'guard');
  assert.ok(antB.log.includes('뿔이 덤불을 헤집는다.'), '떨어져 있으면 뿔이 빈 데를 친다');
  for (const foe of ['wandBandit', 'snake', 'moose']) {
    assert.deepEqual(battlePlayOut(33, tellPolicy, { foe }).b.log, battlePlayOut(33, tellPolicy, { foe }).b.log, `${foe}: 같은 시드는 같은 기록`);
  }
  const wbInfo = rate('wandBandit', infoPolicy);
  assert.ok(wbInfo >= 0.12 && wbInfo <= 0.35, `지팡이 도적 infoPolicy 승률 ${wbInfo}`);
  const lostTo = (foe: string) => winRates(tellPolicy, N2, { foe, fighter: 'protagonist' }).count.lose / N2;
  assert.ok(lostTo('snake') < 0.25 && lostTo('moose') < 0.25, '독사·큰사슴은 예고를 읽으면 대부분 살아남는다');

  // 세계: 누구를 넘기나와 결과
  const snake = makeSnake(P.x + 1, P.y);
  const moose = makeMoose(P.x + 1, P.y);
  const wand = wandBandit(P.x + 1, P.y);
  assert.equal(duelTarget([snake]), snake, '독사 일대일은 대치 전투');
  assert.equal(duelTarget([moose]), moose, '큰사슴 일대일은 대치 전투');
  assert.equal(duelTarget([wand]), wand, '지팡이 도적 일대일은 대치 전투');
  // 독사를 잡으면 지도 전투와 같이 2닢
  G.foes = [snake];
  const mSn = G.money;
  const snWin = newBattle(duelOptions(snake).battle);
  snWin.over = 'win';
  applyDuel(snWin, snake, duelOptions(snake).start);
  assert.ok(!G.foes.includes(snake) && G.money - mSn === 2, '독사 전리품 2닢');
  // 큰사슴: 잡으면 고기 1·2닢, 달아나면 한동안 덤비지 않는다
  G.foes = [moose];
  const meatM = countItem(P.inv, 'meat');
  const mMo = G.money;
  const moWin = newBattle(duelOptions(moose).battle);
  moWin.over = 'win';
  applyDuel(moWin, moose, duelOptions(moose).start);
  assert.deepEqual([countItem(P.inv, 'meat') - meatM, G.money - mMo], [1, 2], '큰사슴 전리품');
  const runner = makeMoose(P.x + 1, P.y);
  G.foes = [runner];
  const runB = newBattle(duelOptions(runner).battle);
  runB.over = 'calm';
  applyDuel(runB, runner, duelOptions(runner).start);
  assert.ok(runner.fleeing && (runner.calmUntil ?? 0) > G.mins && G.foes.includes(runner), '달아난 큰사슴은 남지만 덤비지 않는다');
  assert.ok(logLines.at(-1)?.t.includes('덤불을 뚫고 달아난다'));
  // 지팡이 도적: 번개를 쓴 만큼 줄고, 이기면 남은 번개째 지팡이를 챙긴다
  G.foes = [wand];
  const wand0 = P.wand || 0;
  const wbWin = newBattle(duelOptions(wand).battle);
  wbWin.king.charges = 1;
  wbWin.over = 'win';
  applyDuel(wbWin, wand, duelOptions(wand).start);
  assert.equal((P.wand || 0) - wand0, 1, '남은 번개 1번째 지팡이를 챙긴다');
  const wandQuit = wandBandit(P.x + 1, P.y);
  G.foes = [wandQuit];
  const wqB = newBattle(duelOptions(wandQuit).battle);
  wqB.king.charges = 0;
  wqB.over = 'calm';
  applyDuel(wqB, wandQuit, duelOptions(wandQuit).start);
  assert.ok(wandQuit.fleeing && wandQuit.charges === 0, '항복한 지팡이 도적은 다 쓴 지팡이를 들고 달아난다');
  P.wand = wand0;

  // 적 무리 (3단계): 들개 무리·도적 둘이 대치 전투로 넘어가고, 결과는 적마다 세계로 돌아간다
  const survive = (opts: DuelOptions) => 1 - (winRates(infoPolicy, 300, { fighter: 'protagonist', ...opts }).count.lose ?? 0) / 300;
  const twoBandits = survive({ foe: 'bandit', pack: [{ foe: 'bandit' }] });
  const threeDogs = survive({ foe: 'dog', pack: [{ foe: 'dog' }, { foe: 'dog' }] });
  assert.ok(twoBandits >= 0.1 && twoBandits <= 0.4, `도적 둘 혼자 infoPolicy 생존율 ${twoBandits}`);
  assert.ok(threeDogs >= 0.3 && threeDogs <= 0.65, `들개 셋 혼자 infoPolicy 생존율 ${threeDogs}`);
  const dogAt = (x: number): Foe => ({ kind: 'dog', name: '들개', x, y: P.y, hp: 4, max: 4, armor: 0, dmg: 2, hit: 0.4, sleep: 0, aggr: true, sight: 10, desc: '' });
  const [d1, d2, d3] = [dogAt(P.x + 1), dogAt(P.x + 2), dogAt(P.x + 3)];
  assert.equal(duelTarget([d1, d2, d3], { enemies: [d1, d2, d3], allies: [] }), d1, '들개 무리는 대치 전투');
  assert.deepEqual(duelPack(d1, { enemies: [d1, d2, d3] }), [d2, d3]);
  const dogOpt = duelOptions(d1, null, [d2, d3]);
  assert.deepEqual(dogOpt.battle.pack?.map((p) => p.foe), ['dog', 'dog'], '뒤 칸 들개 둘');
  G.foes = [d1, d2, d3];
  const dogB = newBattle(dogOpt.battle);
  assert.equal(dogB.pack.length, 3);
  dogB.pack[0].out = 'win';
  dogB.pack[1].out = 'calm';
  dogB.pack[1].outText = dogB.pack[1].foe.texts.runOff;
  dogB.over = 'fled';
  applyDuel(dogB, d1, dogOpt.start, null, [d2, d3]);
  assert.ok(!G.foes.includes(d1), '쓰러진 들개는 지도에서 빠진다');
  assert.ok(G.foes.includes(d2) && d2.fleeing, '다쳐 달아난 들개는 남되 덤비지 않는다');
  assert.ok(G.foes.includes(d3) && !d3.provoked && d3.sleep >= 20, '끝까지 서 있던 들개는 주인공이 달아나면 더 쫓아오지 않는다');
  // 도적과 지팡이 도적: 둘 다 쓰러뜨리면 둘의 돈과 남은 번개째 지팡이를 한 번에 거둔다
  const b1: Foe = { kind: 'bandit', name: '도적', x: P.x + 1, y: P.y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: true, sight: 12, desc: '' };
  const w1 = wandBandit(P.x + 2, P.y);
  G.foes = [b1, w1];
  const pairOpt = duelOptions(b1, null, [w1]);
  assert.equal(pairOpt.battle.pack?.[0].charges, 3, '뒤 칸 지팡이 도적도 남은 번개를 들고 온다');
  const pairB = newBattle(pairOpt.battle);
  pairB.pack[1].king.charges = 2;
  pairB.pack[0].out = pairB.pack[1].out = 'win';
  pairB.over = 'win';
  const mPair = G.money;
  const wPair = P.wand || 0;
  applyDuel(pairB, b1, pairOpt.start, null, [w1]);
  assert.equal(G.foes.length, 0, '둘 다 지도에서 빠진다');
  assert.ok(G.money - mPair >= 20 && G.money - mPair <= 58, `두 도적의 돈 ${G.money - mPair}`);
  assert.equal((P.wand || 0) - wPair, 2, '남은 번개 2번째 지팡이');
  P.wand = wand0;

  Object.assign(P, { x: keep.x, y: keep.y, stress: keep.stress, stamina: keep.stamina });
  P.inv = keep.inv;
  P.body = keep.body;
  G.money = keep.money;
  G.foes = keep.foes;
}

// ───────── 재질별 뒤틀린 자 대치 전투 (5단계) ─────────
{
  const legacy = {
    // 2026-12-18 대치 전투 개편 B: 무기별 4기술·전 적 균형으로 지문 갱신 (사용자 승인)
    // 2026-12-24 [임시] 문장을 채우며 갱신. 새 기록의 문장을 옛 문장으로 되돌리면 옛 지문이 그대로 나온다(싸움 내용은 같다)
    forestKing: 'a0c4434426f91d5db383fe6605e0732e293c00f1e3180cb603d5a9d4750761fb',
    bear: '1eb8cd9a831b8aa200fa75169cdd2a898a5706b0d76dc4c43aa1f3688ec31359',
    bandit: '00cb9dbd338e08f965084241b0c36f5c5f07dc6a2550b02ab1a542cf11f8620f',
    wandBandit: '9aa2a18b2999a546e7e82e7c3d2392a54f6fbecf2f7f94733737588bae30fee7',
    snake: '391032da01558693b22b2f7ea088dda6a793b9e1b9c86aa24e92def7e0f9243a',
    moose: 'b56d0a46f31909669012695def0d740851b7bdd44c8e158734ea36b795966ff6',
    twisted: 'db7a1715e65febe90016f379e0b3d14cea9f6a2554ff7da55bb5d9867a35e91f',
  };
  for (const [foe, digest] of Object.entries(legacy)) {
    const logs = [1, 7, 77, 412, 1000].flatMap((seed) =>
      [tellPolicy, battleRandom, calmPolicy].map((policy) => battlePlayOut(seed, policy, {
        foe, fighter: 'protagonist', stamina: 70, twisted: { material: '냉기', part: '왼팔' },
      }).b.log));
    assert.equal(createHash('sha256').update(JSON.stringify(logs)).digest('hex'), digest, `${foe}: 고정 시드 기록`);
  }
  const hard = twistedFoe('화강암', '왼팔');
  const soft = twistedFoe('진흙', '머리');
  const ranged = twistedFoe('냉기', '왼팔');
  assert.deepEqual([hard.twisted?.family, soft.twisted?.family, ranged.twisted?.family], ['hard', 'soft', 'ranged']);
  assert.ok(hard.stats.speed < soft.stats.speed && hard.parts.torso[2] > soft.parts.torso[2]);
  assert.equal(hard.parts.larm[1], hard.parts.rarm[1] + 3);
  assert.equal(soft.parts.head[0], '진흙 머리');
  assert.ok(hard.options(0, () => true, false, null).some(([m]) => m === 'twSmash'));
  assert.ok(soft.options(1, () => true, false, null).some(([m]) => m === 'charge'));
  assert.ok(ranged.options(2, () => true, false, null).some(([m]) => m === 'twShot'));

  const opts = { foe: 'twisted', fighter: 'protagonist', stamina: 70 };
  const cold = newBattle({ ...opts, twisted: { material: '냉기', part: '왼팔' } });
  cold.rng = 0;
  cold.heroSlots = [null, null, 'hero', null];
  cold.foeSlots = [0, null, null, null];
  cold.king.intent = 'twShot';
  cold.king.hunger = 95;
  cold.order = ['hero', 'king', 'hero'];
  drainBattleEvents(cold);
  battleAct(cold, 'guard');
  const shot = drainBattleEvents(cold);
  assert.ok(shot.some((e) => e.t === 'act' && e.name === '서리 조각 쏘기'));
  assert.ok(shot.some((e) => e.t === 'hit' && e.who === 'hero'), '준비 차례 없이 발사해 맞힌다');
  assert.ok(cold.hero.bound > 0 && cold.king.tired > 0, '발이 묶이고 공격한 적에게 허기가 쌓인다');
  cold.king.tired = 0;
  cold.king.intent = 'twShot';
  cold.order = ['hero', 'king', 'hero'];
  cold.king.parts.larm.hp = 0;
  battleAct(cold, 'guard');
  assert.ok(!drainBattleEvents(cold).some((e) => e.t === 'act' && e.name === '서리 조각 쏘기'), '갑옷 부위를 잃으면 발사하지 못한다');
  assert.doesNotMatch(KING_MOVES.twShot.tell, /빛|번쩍/, '발사 예고는 자세만 보여 준다');
  const preparedShot = (material: string, slot: 0 | 1) => {
    const b = newBattle({ ...opts, twisted: { material } });
    b.rng = 0;
    b.heroSlots = slot === 0 ? ['hero', null, null, null] : [null, 'hero', null, null];
    b.foeSlots = [0, null, null, null];
    b.king.intent = 'twShot';
    b.order = ['hero', 'king'];
    battleAct(b, 'guard');
    return b;
  };
  assert.ok(preparedShot('독', 1).hero.poison > 0, '독을 맞으면 중독된다');
  assert.equal(battleRank(preparedShot('돌풍', 0), 'hero'), 1, '쏘기 전에 붙은 주인공은 돌풍에 뒤 칸으로 밀린다');

  for (const [material, part] of [['화강암', '팔'], ['진흙', '머리'], ['불', '왼팔']] as const) {
    const profile = { ...opts, twisted: { material, part } };
    const run = () => battlePlayOut(77, tellPolicy, profile).b.log;
    assert.deepEqual(run(), run(), `${material}: 같은 시드는 같은 기록`);
    assert.ok(!run().some((line) => /변환|빛이 모인다/.test(line)));
    const wins = winRates(tellPolicy, 300, profile).count.win;
    const random = winRates(battleRandom, 300, profile).count;
    assert.ok(wins >= 30 && wins <= 135, `${material} 예고 읽기 ${wins}/300`);
    // 2단계(2026-12-18): 어느 칸에서든 도망 시도 가능해 무작위 정책은 자주 도망친다 (이기지는 못한다)
    assert.ok(random.win <= 20 && random.lose + random.fled > 180, `${material} 아무렇게나 이김 ${random.win}/300, 짐 ${random.lose}/300, 도망 ${random.fled}/300`);
  }

  const keep = { foes: G.foes, inv: P.inv, x: P.x, y: P.y };
  P.x = FOREST_KING_ANCHOR[0] - 4;
  P.y = FOREST_KING_ANCHOR[1] + 2;
  P.inv = [];
  addItem(P.inv, 'stew', 2);
  const makeTw = (extra: Partial<Foe> = {}): Foe => ({
    kind: 'tw', name: '뒤틀린 자', x: P.x + 1, y: P.y, hp: 40, max: 40, armor: 2, dmg: 4, hit: 0.55,
    sleep: 0, aggr: true, sight: 7, mat: '화강암', desc: '', ...extra,
  });
  const wild = makeTw({ twistedPart: '팔' });
  const injured = newBattle(duelOptions(makeTw({ hp: 20 })).battle).king.parts.torso;
  assert.equal(injured.hp, Math.ceil(injured.max / 2), '이미 다친 개체의 체력을 들고 온다');
  assert.equal(duelTarget([wild]), wild);
  assert.equal(duelTarget([wild], { enemies: [wild], allies: [G.npcs[0]] }), wild);
  assert.equal(duelTarget([wild], { enemies: [wild, makeTw()], allies: [] }), wild, '뒤틀린 자 둘도 적 무리로 대치 전투');
  // 우리 편 사람은 셋까지 대치 전투에 선다 (docs/combat.md 8장 결정 4. 예전에는 둘이면 지도 전투)
  assert.equal(duelTarget([wild], { enemies: [wild], allies: G.npcs.slice(0, 2) }), wild);
  assert.equal(duelTarget([wild], { enemies: [wild], allies: G.npcs.slice(0, 4) }), null);
  for (const extra of [
    { hidden: true }, { settled: true }, { nameless: true }, { classmate: true },
    { feedingSecretId: 0 }, { anchor: [1, 1] as [number, number] }, { attacks: [] }, { mat: undefined }, { mat: '생기' },
  ]) assert.equal(duelTarget([makeTw(extra)]), null, JSON.stringify(extra));
  // 물속 뒤틀린 자(물 재질)도 땅에서와 똑같이 대치 전투로 넘어간다
  const waterTw = makeTw({ aquatic: true, mat: '물' });
  assert.equal(duelTarget([waterTw]), waterTw, '물 재질 뒤틀린 자도 대치 전투');
  const scripted = makeTw();
  G.foes = [scripted];
  startCombat([scripted], '발견', { noHurt: true });
  assert.ok(CB && !duelOpen(), '대본 판은 지도 전투로 연다');
  endCombat('flee');

  const captured: { opts?: DuelOptions; done?: (b: DuelBattle) => void } = {};
  setDuelView((battle, _weather, done) => {
    captured.opts = battle;
    captured.done = done;
    return { destroy() {} };
  });
  G.foes = [wild];
  startCombat([wild], '발견');
  assert.ok(!CB && duelOpen() && captured.opts?.foe === 'twisted');
  assert.equal(captured.opts?.twisted?.part, '팔');
  const knots = G.pknots;
  const won = newBattle(captured.opts!);
  won.over = 'win';
  captured.done!(won);
  assert.ok(!duelOpen() && !G.foes.includes(wild));
  assert.equal(G.pknots, knots + 1);
  assert.equal(G.twDeadDay, dayOf());

  const resident = G.npcs[0];
  const bond = resident.bond ?? 0;
  const gold = makeTw({ mat: '금', origin: '시험 가족', originHome: resident.home });
  G.foes = [gold];
  const goldOpts = duelOptions(gold);
  const goldBattle = newBattle(goldOpts.battle);
  goldBattle.over = 'win';
  applyDuel(goldBattle, gold, goldOpts.start);
  assert.equal(G.pknots, knots + 2);
  const corpse = G.corpses.find((c) => c.name === gold.origin);
  assert.equal(corpse?.kind, 'twisted');
  assert.equal(corpse?.plan, 'collect', '금 갑옷 시신은 연방이 거둔다');
  assert.equal(corpse?.claimAt, (dayOf() + 1) * 1440 + 8 * 60);
  assert.equal(resident.bond, Math.max(-50, bond - 40));
  assert.ok(rumors.some((r) => r.t.includes('시험 가족')));

  for (const action of ['talk', 'feed'] as const) {
    const named = makeTw(action === 'talk' ? { origin: '먹이를 받는 사람', needTier: 2 } : {});
    G.foes = [named];
    const { battle, start } = duelOptions(named);
    const b = newBattle(battle);
    b.order = ['hero', 'king'];
    if (action === 'feed') b.king.tired = 1;
    assert.equal(battleActions(b, 'hero').find((a) => a.id === 'talk')?.ok, action === 'talk');
    const food = countItem(P.inv, 'stew');
    battleAct(b, action);
    assert.equal(b.over, 'calm');
    applyDuel(b, named, start);
    assert.equal(countItem(P.inv, 'stew'), food - 1);
    assert.equal(named.calmUntil, G.mins + 360);
    assert.equal(named.needTier, action === 'talk' ? 3 : undefined);
    assert.ok(!named.aggr && !named.provoked && G.foes.includes(named));
  }
  const live = makeTw();
  G.foes = [live];
  const liveOpts = duelOptions(live);
  const sub = newBattle(liveOpts.battle);
  sub.king.parts.torso.hp = 1;
  sub.heroSlots = ['hero', null, null, null];
  sub.foeSlots = [0, null, null, null];
  sub.order = ['hero', 'king'];
  sub.rng = 0;
  battleAct(sub, 'gentle');
  battleAct(sub, 'slash');
  assert.equal(sub.over, 'subdued');
  const corpses = G.corpses.length;
  applyDuel(sub, live, liveOpts.start);
  assert.equal(live.hp, 1);
  assert.equal(live.sleep, 0, '지도 전투처럼 제압으로 수면을 걸지 않는다');
  assert.ok(G.foes.includes(live) && G.pknots === knots + 2 && G.corpses.length === corpses);
  setDuelView(null);
  G.foes = keep.foes;
  Object.assign(P, { inv: keep.inv, x: keep.x, y: keep.y });
}

// ───────── 지도·대치 전투의 협상과 위협 추방 ─────────
{
  const common = DEFAULT_COMBAT_TRAITS;
  const stubborn = { ...common, 야망: 95, 자기보호: 40, 인정: 20, 의리: 20 };
  const almost = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} ≠ ${expected}`);
  assert.equal(surrenderOdds(common, 0.5), 1);
  almost(surrenderOdds(stubborn, 0.5), 0.46);
  assert.equal(surrenderOdds(stubborn, 1), 0.1);
  assert.equal(surrenderOdds({ ...common, 자기보호: 100, 인정: 100 }, 0.51), 0.88);
  assert.deepEqual([bribeSilverCost(common, 1), bribeSilverCost(common, 0.5), bribeSilverCost(stubborn, 0.5), bribeSilverCost({ ...common, 야망: 0 }, 0.5)], [33, 16, 21, 8]);
  almost(bondAppealChance(common), 0.33);
  almost(bondAppealChance(common, 0), 0.34);
  assert.equal(bondAppealChance(common, 20), 1);
  assert.deepEqual([bribeFoodChance(stubborn, 1), bribeFoodChance(stubborn, 0.75), bribeFoodChance(common, 1),
    bribeFoodChance({ ...stubborn, 인정: 30 }, 1)], [0.7, 1, 1, 1]);
  almost(scareChance('torch', true, 2, 1), 0.75);
  almost(scareChance('bracelet', true, 1, 0.5), 0.825);
  almost(scareChance('torch', false, 1, 1), 0.85);
  almost(scareChance('bracelet', false, 1, 1), 0.92);
  assert.equal(scareChance('bracelet', false, 2, 0.25), 0.96);

  const banditOpts = { foe: 'bandit', parley: { traits: stubborn } };
  for (const [action, result] of [['talk', 'surrender'], ['appeal', 'bond']] as const) {
    const attempt = (seed: number) => {
      const b = newBattle({ ...banditOpts, seed, stress: 10 });
      b.order = ['hero', 'king'];
      b.hero.stress = 10;
      drainBattleEvents(b);
      battleAct(b, action);
      return b;
    };
    const seeds = Array.from({ length: 30 }, (_, i) => i);
    const okSeed = seeds.find((s) => attempt(s).over === 'calm')!;
    const failSeed = seeds.find((s) => attempt(s).over === null)!;
    const success = attempt(okSeed);
    assert.equal(success.over, 'calm');
    assert.equal(success.peace?.kind, result);
    assert.equal(success.hero.stress, 7, '지도 전투처럼 협상 성공 때 긴장 -3');
    const fail = attempt(failSeed);
    assert.equal(fail.over, null);
    assert.ok(fail.events.some((e) => e.t === 'act' && e.who === 'king'), '실패한 차례 뒤 적이 움직인다');
    assert.deepEqual(attempt(okSeed).log, success.log);
    assert.deepEqual(attempt(failSeed).log, fail.log);
  }
  const poor = newBattle({ ...banditOpts, parley: { ...banditOpts.parley, money: 7 } });
  assert.equal(battleActions(poor).find((a) => a.id === 'bribeSilver')?.ok, false);
  const poorState = [poor.clock, poor.rng, poor.parley?.money];
  battleAct(poor, 'bribeSilver');
  assert.deepEqual([poor.clock, poor.rng, poor.parley?.money], poorState, '돈이 모자라면 차례와 난수를 쓰지 않는다');

  const noTools = newBattle({ foe: 'bear', fighter: 'protagonist' });
  assert.ok(!battleActions(noTools).some((a) => a.id.startsWith('scare')));
  const stowed = newBattle({ foe: 'bear', items: { bracelet: 1 }, scare: { bracelet: false } });
  assert.ok(!battleActions(stowed).some((a) => a.id === 'scareBracelet'));
  for (const foe of ['forestKing', 'twisted']) {
    const b = newBattle({ foe, scare: { torch: true }, parley: { money: 50 } });
    assert.ok(!battleActions(b, 'hero').some((a) => a.id.startsWith('scare') || a.id.startsWith('bribe') || a.id === 'appeal'));
  }
  const scareFail = (() => {
    for (let s = 1; s <= 30; s++) {
      const b = newBattle({ foe: 'bear', seed: s, scare: { torch: true } });
      b.order = ['hero', 'king'];
      drainBattleEvents(b);
      battleAct(b, 'scareTorch');
      if (b.over === null) return b;
    }
    throw new Error('scareFail seed not found');
  })();
  assert.equal(scareFail.over, null);
  assert.equal(scareFail.scare?.attempts, 1);
  assert.ok(scareFail.events.some((e) => e.t === 'act' && e.name === '휘청임'));
  almost(battleActions(scareFail, 'hero').find((a) => a.id === 'scareTorch')!.peace!.chance, 0.75);

  const keep = { money: G.money, inv: P.inv, foes: G.foes, bracelet: P.bracelet };
  G.money = 50;
  P.inv = [];
  addItem(P.inv, 'stew', 1);
  addItem(P.inv, 'bread', 1);
  addItem(P.inv, 'torch', 1);
  P.inv[0] = relicMark('bracelet');
  P.bracelet = 1;
  const makeRobber = (kind: 'bandit' | 'wandbandit' = 'bandit'): Foe => ({
    kind, name: '도적', x: P.x + 1, y: P.y, hp: 12, max: 12, armor: 0, dmg: 3,
    hit: 0.55, sleep: 0, aggr: true, sight: 12, desc: '', tr: stubborn,
  });
  const robber = makeRobber('wandbandit');
  robber.hp = 6;
  G.foes = [robber];
  const silverOpt = duelOptions(robber);
  const silver = newBattle(silverOpt.battle);
  silver.order = ['hero', 'king'];
  const moneyRng = silver.rng;
  battleAct(silver, 'bribeSilver');
  assert.equal(silver.rng, moneyRng, '돈 거래는 난수를 쓰지 않는다');
  assert.equal(silver.peace?.kind, 'silver');
  applyDuel(silver, robber, silverOpt.start);
  assert.equal(G.money, 50 - 21, '세계에서 실제로 부른 값을 낸다');
  assert.equal(robber.hp, 6);
  assert.ok(robber.fleeing && robber.sleep === 20 && robber.calmUntil === G.mins + 240 && robber.leaveAt === G.mins + 20);

  const hungry = makeRobber();
  G.foes = [hungry];
  const foodOpt = duelOptions(hungry);
  const food = (() => {
    for (let s = 1; s <= 30; s++) {
      const b = newBattle({ ...foodOpt.battle, seed: s, fighter: 'hero' });
      b.order = ['hero', 'king'];
      battleAct(b, 'bribeFood');
      if (b.over === null) return b;
    }
    throw new Error('food fail seed not found');
  })();
  assert.equal(food.over, null, '70% 음식 거래도 실패한다');
  assert.deepEqual(food.parley?.spentFoods, ['stew']);
  assert.equal(countItem(P.inv, 'stew'), 1, '가방 기록은 세계에 돌아갈 때 반영한다');
  food.king.parts.torso.hp = food.king.parts.torso.max / 2;
  food.order = ['hero', 'king'];
  const foodRng = food.rng;
  battleAct(food, 'bribeFood');
  assert.equal(food.rng, foodRng, '음식 확정 조건은 난수를 쓰지 않는다');
  assert.equal(food.peace?.kind === 'food' && food.peace.food.id, 'bread');
  applyDuel(food, hungry, foodOpt.start);
  assert.deepEqual([countItem(P.inv, 'stew'), countItem(P.inv, 'bread')], [0, 0], '실패에 쓴 음식과 마지막에 받은 음식을 종류별로 뺀다');
  assert.equal(hungry.hp, 6);

  const animal = makeBear(P.x + 1, P.y);
  animal.scares = 1;
  G.foes = [animal];
  const animalOpt = duelOptions(animal);
  const scare = newBattle({ ...animalOpt.battle, fighter: 'hero', seed: 0 });
  scare.order = ['hero', 'king'];
  almost(battleActions(scare, 'hero').find((a) => a.id === 'scareBracelet')!.peace!.chance, 0.9);
  battleAct(scare, 'scareBracelet');
  assert.equal(scare.peace?.kind === 'scare' && scare.peace.method, 'bracelet');
  applyDuel(scare, animal, animalOpt.start);
  assert.equal(animal.scares, 2);
  assert.equal(P.bracelet, 0);
  assert.equal(countItem(P.inv, 'torch'), 1);
  assert.ok(animal.fleeing && !animal.aggr && animal.sleep === 15 && animal.calmUntil === G.mins + 360);
  Object.assign(P, { inv: keep.inv, bracelet: keep.bracelet });
  Object.assign(G, { money: keep.money, foes: keep.foes });
}

// ───────── 대치 전투의 주인공 장비 ─────────
{
  const swords: BattleGearOptions = { weapon: { hands: 2, attacks: GEAR.greatsword.attacks! }, bow: true };
  const armed = newBattle({ gear: swords, ally: 'hero' });
  armed.heroSlots = ['hero', 'ally', null, null];
  armed.foeSlots = [0, null, null, null];
  const ready = (b: DuelBattle, id: Parameters<typeof battleAct>[1]) => battleActions(b, 'hero').find((a) => a.id === id);
  assert.equal(ready(armed, 'slash')?.name, '대검 내려치기');
  assert.deepEqual(ready(armed, 'slash')?.damage, [14, 18]);
  assert.equal(ready(armed, 'slash')?.tier, 'heavy');
  assert.equal(ready(armed, 'cleave')?.name, '대검 휩쓸기');
  assert.equal(battleActions(armed, 'ally').find((a) => a.id === 'slash')?.name, '베기');
  assert.equal(ready(armed, 'gearBow')?.ok, true);
  assert.equal(ready(armed, 'gearBow')?.slotPenalty, 15, '1번 칸에서는 활 명중이 깎인다');
  armed.heroSlots = [null, null, 'hero', 'ally'];
  assert.equal(ready(armed, 'gearBow')?.ok, true);
  assert.equal(ready(armed, 'gearBow')?.slotPenalty, undefined, '3번 칸에서는 활 명중이 그대로다');
  armed.hero.parts.rarm.hp = 0;
  assert.equal(ready(armed, 'slash')?.name, '단검 찌르기');
  assert.equal(ready(armed, 'cleave')?.name, '손목 긋기', '한 팔로 대검을 못 쥐면 단검 4기술로 바뀐다');
  armed.hero.parts.larm.hp = 0;
  assert.equal(ready(armed, 'slash')?.name, '물어뜯기');
  assert.equal(ready(armed, 'gearBow')?.why, '쓸 수 있는 팔이 없다');

  const hard = newBattle({ gear: { fixedArms: ['larm'], hardenedMaterial: '화강암' } });
  hard.heroSlots = ['hero', null, null, null];
  hard.foeSlots = [0, null, null, null];
  hard.order = ['hero', 'hero'];
  assert.equal(ready(hard, 'hardenedStrike')?.name, '화강암 팔 후려치기');
  assert.equal(ready(hard, 'hardenedStrike')?.tier, 'heavy');
  drainBattleEvents(hard);
  battleAct(hard, 'hardenedStrike');
  assert.ok(drainBattleEvents(hard).some((e) => e.t === 'act' && e.name === '화강암 팔 후려치기' && !e.glow));
  assert.ok(!ready(newBattle({ gear: { hardenedMaterial: '화강암' } }), 'hardenedStrike'));

  const iron: BattleLimb = { slot: 'lleg', kind: 'ironLeg', name: '쇠받침 다리', dur: 100, broken: false };
  const spring: BattleLimb = { slot: 'rleg', kind: 'springLeg', name: '용수철 다리', dur: 100, broken: false };
  const legs = { legs: { hp: 0, max: 14 } };
  const supported = newBattle({ body: legs, gear: { limbs: [iron] } });
  assert.equal(ready(supported, 'flee')?.ok, true);
  const oddsWithIron = battleFleeChance(supported, 'hero');
  supported.gear!.limbs[0].broken = true;
  assert.ok(battleFleeChance(supported, 'hero') < oddsWithIron, '다리 의수가 부서지면 도망 확률이 크게 떨어진다');
  const stepping = newBattle({ body: legs, gear: { limbs: [spring] } });
  stepping.heroSlots = [null, null, 'hero', null];
  stepping.foeSlots = [0, null, null, null];
  stepping.order = ['hero', 'hero'];
  battleAct(stepping, 'advance');
  assert.equal(battleRank(stepping, 'hero'), 0);
  assert.equal(stepping.gear?.limbs[0].dur, 98);
  assert.equal(spring.dur, 100, '판은 장비 시작 정보에 영향을 주지 않는다');
  const rooted = newBattle({ body: legs, gear: { limbs: [iron] } });
  rooted.heroSlots = [null, 'hero', null, null];
  rooted.foeSlots = [0, null, null, null];
  rooted.rng = 0;
  rooted.king.intent = 'roots';
  rooted.order = ['hero', 'king', 'hero'];
  const torso = rooted.hero.parts.torso.hp;
  battleAct(rooted, 'guard');
  assert.equal(rooted.gear?.limbs[0].broken, true, '살 대신 다리 의수를 맞혀 꺾는다');
  assert.equal(rooted.hero.parts.torso.hp, torso);
  const braced = newBattle({ body: { legs: { hp: 7, max: 14 } }, gear: { limbs: [iron] } });
  braced.heroSlots = ['hero', null, null, null];
  braced.foeSlots = [0, null, null, null];
  braced.rng = 0;
  braced.order = ['hero', 'king', 'hero'];
  braced.king.intent = 'smash';
  battleAct(braced, 'guard');
  assert.equal(battleRank(braced, 'hero'), 0);
  assert.equal(braced.gear?.limbs[0].dur, 95, '밀림을 버티면 내구도 5가 닳는다');

  const legendary = newBattle({ gear: { relics: { excalibur: 1, skyCloak: 1 } } });
  legendary.heroSlots = ['hero', null, null, null];
  legendary.foeSlots = [0, null, null, null];
  legendary.rng = 0;
  legendary.king.parts.torso.armor = 99;
  legendary.order = ['hero', 'hero'];
  drainBattleEvents(legendary);
  battleAct(legendary, 'excalibur');
  const flash = drainBattleEvents(legendary);
  assert.ok(flash.some((e) => e.t === 'act' && e.glow));
  assert.ok(flash.some((e) => e.t === 'hit' && e.who === 'king' && e.dmg >= 10), '엑스칼리버는 갑옷 무시');
  assert.equal(legendary.gear?.relics.excalibur, 1);
  legendary.heroSlots = [null, null, 'hero', null];
  legendary.foeSlots = [0, null, null, null];
  legendary.rng = 0;
  legendary.order = ['hero', 'hero'];
  battleAct(legendary, 'skyLeap');
  assert.equal(battleRank(legendary, 'hero'), 0, '바람 도약은 1번 칸으로 붙는다');
  assert.equal(battleFoeRank(legendary, 0), 1, '바람 도약은 맞힌 상대를 뒤 칸으로 민다');
  assert.equal(legendary.gear?.relics.skyCloak, 1);
  assert.ok(!drainBattleEvents(legendary).some((e) => e.t === 'act' && e.glow));

  const keep = {
    body: P.body, mat: P.mat, inv: P.inv, gear: P.gear, limbs: P.limbs, arm: P.arm,
    x: P.x, y: P.y, soap: P.soap, rubberBand: P.rubberBand, excalibur: P.excalibur, skyCloak: P.skyCloak,
  };
  const worldKeep = { pdew: G.pdew, foes: G.foes };
  P.body = { ...makeBody(), trans: {} };
  P.inv = [];
  P.arm = undefined;
  P.mat = '화강암';
  P.x = FOREST_KING_ANCHOR[0] - 4;
  P.y = FOREST_KING_ANCHOR[1] + 2;
  addItem(P.inv, 'bow', 1);
  P.gear = { weapon: 'longsword' };
  (['dew', 'soap', 'rubberBand', 'excalibur'] as const).forEach((id, k) => { P.inv[k] = relicMark(id); });
  P.excalibur = P.skyCloak = 1;
  G.pdew = P.soap = P.rubberBand = 2;
  const bear = makeBear(P.x + 1, P.y);
  const worldGear = duelOptions(bear);
  const sleep = newBattle(worldGear.battle);
  assert.equal(ready(sleep, 'slash')?.name, '롱소드 베기');
  assert.ok(ready(sleep, 'gearBow') && ready(sleep, 'excalibur'));
  assert.ok(!ready(sleep, 'skyLeap'), '유물 칸에 끼운 것만 가져온다');
  assert.equal(ready(sleep, 'rubberBand')?.ok, false, '짐승은 고무줄로 포박하지 않는다');
  sleep.rng = 0;
  sleep.heroSlots = ['hero', null, null, null];
  sleep.foeSlots = [0, null, null, null];
  sleep.order = ['hero', 'hero'];
  battleAct(sleep, 'dew');
  assert.equal(sleep.king.sleep, 3);
  assert.equal(sleep.gearEnd, 'dew');
  applyDuel(sleep, bear, worldGear.start);
  assert.equal(G.pdew, 1);
  assert.equal(bear.sleep, 300, '잠든 짐승은 지도에서 이슬을 맞은 것처럼 오래 잔다');

  const duelView: { opts?: DuelOptions; done?: (b: DuelBattle) => void } = {};
  setDuelView((opts, _weather, done) => {
    Object.assign(duelView, { opts, done });
    return { destroy() {} };
  });
  for (const action of ['soap', 'rubberBand'] as const) {
    const bandit = wandBandit(P.x + 1, P.y);
    G.foes = [bandit];
    startDuel(bandit);
    const b = newBattle(duelView.opts!);
    b.heroSlots = ['hero', null, null, null];
    b.foeSlots = [0, null, null, null];
    b.king.parts.torso.hp = Math.floor(b.king.parts.torso.max / 2);
    b.rng = 0;
    b.order = ['hero', 'hero'];
    battleAct(b, action);
    assert.equal(b.over, 'subdued');
    assert.equal(b.gearEnd, action);
    if (action === 'rubberBand') assert.equal(b.king.bound, 4);
    duelView.done!(b);
    assert.equal(P[action], 1, '제압에 쓴 유물은 세계로 돌아올 때 줄어든다');
    assert.ok(dialogOpen(), '제압한 도적은 지도 전투의 생포 처분 창으로 간다');
    drainDialog('3');
    assert.equal(bandit.sleep, 40);
    assert.ok(bandit.hp > 1, '비누와 고무줄은 상대 체력을 1로 깎지 않는다');
  }
  setDuelView(null);
  const washed = newBattle({ foe: 'bear', gear: { relics: { soap: 1 } } });
  washed.heroSlots = ['hero', null, null, null];
  washed.foeSlots = [0, null, null, null];
  washed.rng = 0;
  washed.order = ['hero', 'hero'];
  battleAct(washed, 'soap');
  assert.equal(washed.over, null);
  assert.equal(washed.king.stunned, 2);
  assert.ok(Object.values(washed.king.parts).every((p) => p.armor === 0));
  assert.equal(ready(washed, 'soap')?.why, '남은 유물이 없다');

  P.body['왼다리'].hp = 0;
  P.limbs = [{ id: 'ironLeg', on: '왼다리', dur: 100 }];
  const limbOpt = duelOptions(bear);
  const limbBattle = newBattle(limbOpt.battle);
  limbBattle.gear!.limbs[0].dur = 95;
  limbBattle.gear!.limbs[0].broken = true;
  applyDuel(limbBattle, bear, limbOpt.start);
  assert.deepEqual([P.limbs[0].dur, P.limbs[0].broken, P.body['왼다리'].hp], [95, true, 0]);
  Object.assign(P, keep);
  Object.assign(G, worldKeep);
}

// 전투 중 팔 굳히기: 두 번 막고, 빛나는 팔을 맞으면 끊기고, 끝까지 굳은 팔만 세계에 남는다.
{
  const harden = { material: '화강암', skilled: false, risk: 0 };
  const skill = (b: DuelBattle, id: string) => battleActions(b, 'hero').find((a) => a.id === id);
  const slow = newBattle({ ally: 'hero', harden });
  slow.order = ['hero', 'ally', 'hero'];
  assert.ok(skill(slow, 'harden')?.ok);
  assert.ok(!battleActions(slow, 'ally').some((a) => a.id === 'harden'));
  battleAct(slow, 'harden');
  assert.equal(slow.harden!.charging, 'larm');
  assert.equal(slow.harden!.blocks, 2);
  assert.ok(!skill(slow, 'hardenedStrike'), '빛나는 팔은 아직 둔기로 쓸 수 없다');
  battleAct(slow, 'guard');
  assert.deepEqual(slow.order, ['hero'], '굳히기가 끝나도 다음 행동을 고른다');
  assert.deepEqual(slow.gear!.fixedArms, ['larm']);
  assert.equal(skill(slow, 'hardenedStrike')?.name, '화강암 팔 후려치기');
  assert.deepEqual(drainBattleEvents(slow).flatMap((e) => e.t === 'harden' ? [e.arm] : []), ['larm', null]);

  const interrupted = newBattle({ harden });
  interrupted.heroSlots = ['hero', null, null, null];
  interrupted.foeSlots = [0, null, null, null];
  interrupted.king.intent = 'sweep'; // 5단계: 휩쓸기가 왼팔에 닿아 팔 굳히기를 끊는다.
  interrupted.rng = 0;
  interrupted.order = ['hero', 'king', 'hero'];
  battleAct(interrupted, 'harden');
  assert.equal(interrupted.harden!.charging, null);
  assert.equal(interrupted.harden!.blocks, 0);
  assert.deepEqual(interrupted.gear!.fixedArms, []);
  assert.ok(interrupted.log.some((s) => s.includes('팔 굳히기가 끊겼다')));

  const atDoor = newBattle({ harden: { ...harden, skilled: true } });
  atDoor.heroSlots = ['hero', null, null, null];
  atDoor.foeSlots = [0, null, null, null];
  atDoor.hero.atDoor = true;
  atDoor.hero.parts.torso.hp = 0;
  atDoor.hero.parts.larm.hp = 1;
  atDoor.king.intent = 'sweep';
  atDoor.rng = 0;
  atDoor.order = ['hero', 'king', 'hero'];
  battleAct(atDoor, 'harden');
  assert.equal(atDoor.hero.doorHits, 1, '굳은 팔을 맞아도 문턱에서는 버티기를 판정한다');
  assert.equal(atDoor.hero.parts.larm.hp, 1, '굳은 팔 자체는 부서지지 않는다');

  const fast = newBattle({ harden: { ...harden, skilled: true } });
  const plain = newBattle();
  fast.order = ['hero', 'hero'];
  battleAct(fast, 'harden');
  assert.deepEqual(fast.gear!.fixedArms, ['larm'], '숙련자는 행동한 차례에 굳는다');
  assert.equal(fast.harden!.charging, null);
  const hit = (b: DuelBattle) => {
    drainBattleEvents(b);
    b.heroSlots = ['hero', null, null, null];
    b.foeSlots = [0, null, null, null];
    b.king.intent = 'smash';
    b.rng = 0; // 5단계: 내려찍기가 머리에 닿는다
    b.order = ['hero', 'king', 'hero'];
    battleAct(b, 'breathe');
    return drainBattleEvents(b).find((e) => e.t === 'hit' && e.who === 'hero');
  };
  const full = hit(plain);
  assert.ok(full?.t === 'hit' && full.part === 'head');
  const first = hit(fast);
  assert.ok(first?.t === 'hit' && first.dmg < full.dmg);
  assert.equal(fast.harden!.blocks, 1);
  const second = hit(fast);
  assert.ok(second?.t === 'hit' && second.dmg < full.dmg);
  assert.equal(fast.harden!.blocks, 0);
  const third = hit(fast);
  assert.ok(third?.t === 'hit' && third.dmg === full.dmg);
  fast.order = ['hero', 'hero'];
  battleAct(fast, 'harden');
  assert.deepEqual(fast.gear!.fixedArms, ['larm', 'rarm']);
  assert.ok(!skill(fast, 'harden'));

  for (const torsoHp of [11, 10]) {
    const b = newBattle({ harden: { ...harden, risk: 0.2, wounded: { torsoHp: 10, risk: 0.3 } } });
    b.hero.parts.torso.hp = torsoHp;
    b.rng = 0; // 첫 판정은 20%보다 크고 30%보다 작다.
    b.order = ['hero', 'hero'];
    assert.ok(skill(b, 'harden')?.desc.includes(torsoHp === 10 ? '30%' : '20%'));
    battleAct(b, 'harden');
    assert.equal(b.over, torsoHp === 10 ? 'twist' : null);
  }

  const keep = { body: P.body, mat: P.mat, form: P.form, nameless: P.nameless, arm: P.arm };
  P.body = { ...makeBody(), trans: {} };
  P.mat = '진흙';
  P.form = 'human';
  P.nameless = false;
  P.arm = undefined;
  const bear = makeBear(P.x + 1, P.y);
  assert.equal(duelOptions(bear).battle.harden, undefined, '무른 재질은 굳히기 메뉴가 없다');
  P.mat = '화강암';
  const world = duelOptions(bear);
  assert.equal(world.battle.harden?.material, '화강암');
  applyDuel(interrupted, bear, world.start);
  assert.ok(!P.body.trans.왼팔);
  applyDuel(slow, bear, world.start);
  assert.equal(P.body.trans.왼팔, true);
  assert.ok(!P.body.trans.오른팔);

  const capture: { opts?: DuelOptions; done?: (b: DuelBattle) => void } = {};
  setDuelView((opts, _weather, done) => {
    Object.assign(capture, { opts, done });
    return { destroy() {} };
  });
  const wild: Foe = {
    ...bear, kind: 'tw', name: '뒤틀린 자', mat: '화강암', hp: 40, max: 40,
  };
  startDuel(wild);
  const fail = () => {
    const b = newBattle({ ...capture.opts!, seed: 42, harden: { ...harden, risk: 1 } });
    const torso = b.king.parts.torso;
    torso.hp = Math.floor(torso.max / 2);
    b.order = ['hero', 'king'];
    battleAct(b, 'harden');
    return b;
  };
  const twisted = fail();
  assert.equal(twisted.over, 'twist');
  assert.equal(twisted.harden!.charging, null);
  assert.deepEqual(twisted.harden!.completed, []);
  assert.deepEqual(twisted.log, fail().log, '같은 시드의 뒤틀림 기록은 같다');
  capture.done!(twisted);
  assert.ok(!duelOpen() && dialogOpen());
  assert.deepEqual(lastChoiceLabels(), ['고통을 견딘다', '놓아버린다']);
  assert.equal(wild.hp, Math.ceil(40 * twisted.king.parts.torso.hp / twisted.king.parts.torso.max));
  assert.ok(!P.body.trans.오른팔, '굳히기에 실패한 팔은 세계 몸에 남지 않는다');
  setDuelView(null);
  Object.assign(P, keep);
}

// 음악은 발견한 위험과 실제 전투 참가자를 읽고, 판이 끝나면 평소 곡으로 돌아간다.
{
  initVillage();
  G.dead = false;
  P.gone = false;
  P.story = 'free';
  P.form = 'human';
  P.stage = 0;
  P.nameless = false;
  P.arm = undefined;
  const knight = G.npcs.find((n) => n.job === '경비대장')!;
  G.npcs = [];
  const bear = makeBear(P.x + 1, P.y);
  G.foes = [bear];
  assert.equal(worldMusicTrack(), 'town', '알려지지 않은 강적');
  bear.roadGuard = bear.roadPrompted = true;
  assert.equal(worldMusicTrack(), 'threat', '알아챈 길목 대치');
  bear.roadGuard = false;
  assert.equal(worldMusicTrack(), 'town', '길목 대치를 벗어남');

  P.story = 'ch4chase';
  assert.equal(worldMusicTrack(), 'threat', '프롤로그 추격');
  P.story = 'free';
  const fox: Foe = { ...makeSnake(P.x + 1, P.y), kind: 'fox' };
  setDuelKinds(['forestKing']);
  startCombat([fox], '선제공격');
  setDuelKinds(null);
  assert.ok(CB);
  assert.equal(worldMusicTrack(), 'battle', '일반 지도 전투');
  endCombat('down');
  setDuelKinds(['forestKing']);
  startCombat([knight], '선제공격');
  setDuelKinds(null);
  assert.ok(CB);
  assert.equal(worldMusicTrack(), 'threat', '지도에서 싸우는 전투 직업 NPC');
  endCombat('down');
  assert.equal(worldMusicTrack(), 'town', '지도 전투 종료');

  const capture: { opts?: DuelOptions; done?: (b: DuelBattle) => void } = {};
  setDuelView((opts, _weather, done) => {
    Object.assign(capture, { opts, done });
    return { destroy() {} };
  });
  const snake = makeSnake(P.x + 1, P.y);
  const twisted: Foe = { ...bear, kind: 'tw', mat: '화강암' };
  const farmerNpc: Npc = { ...knight, id: 9901, job: '농부', name: '농부A' };
  for (const [foes, track] of [
    [[snake], 'battle'],
    [[bear], 'threat'],
    [[twisted], 'threat'],
    [[snake, { ...snake }, { ...snake }], 'threat'],
    [[knight], 'threat'],
    [[farmerNpc], 'battle'],
  ] as const) {
    const [lead, ...pack] = foes;
    G.foes = [lead, ...pack].filter((u): u is Foe => 'kind' in u);
    G.npcs = [lead, ...pack].filter((u): u is Npc => !('kind' in u));
    startDuel(lead, null, pack);
    assert.equal(worldMusicTrack(), track, '대치 전투 음악');
    const battle = newBattle(capture.opts!);
    battle.over = 'fled';
    capture.done!(battle);
    assert.equal(worldMusicTrack(), 'town', '대치에서 돌아온 뒤 평소 음악');
  }
  // 여섯다리 짐승·여우도 대치로 넘어가 제 이름과 예고 문장으로 싸운다
  for (const [kind, name, tell] of [['sixleg', '여섯다리 짐승', 'charge'], ['fox', '여우', 'dogLunge']] as const) {
    const beast: Foe = { ...makeSnake(P.x + 1, P.y), kind };
    G.foes = [beast];
    startDuel(beast, null, []);
    assert.equal(capture.opts?.foe, kind, `${name} 대치`);
    const battle = newBattle(capture.opts!);
    assert.equal(battle.foe.name, name);
    assert.ok(battle.foe.texts.tells?.[tell], `${name} 예고 문장`);
    battle.over = 'fled';
    capture.done!(battle);
  }
  setDuelView(null);
}

// 길거리 마을 사람과의 싸움도 넷까지 대치 전투로 넘어가고, 출연진 그림을 뒤집어 쓰며 생사·생포가 지도 전투와 같다.
{
  const closeAll = () => {
    for (let i = 0; i < 40 && dialogOpen(); i++) {
      dialogKey('Escape');
      if (dialogOpen()) dialogKey('1');
    }
    G.paused = false;
  };
  closeAll();
  initVillage();
  G.dead = false;
  P.gone = false;
  P.story = 'free';
  P.form = 'human';
  P.stage = 0;
  P.nameless = false;
  P.arm = undefined;
  P.stress = 0;
  P.wantedLevel = 0;
  P.bounty = 0;

  const cap5 = { opts: undefined as DuelOptions | undefined, foeCast: undefined as string | undefined, packCasts: undefined as (string | undefined)[] | undefined, done: undefined as ((b: DuelBattle) => void) | undefined };
  setDuelView((opts, _w, done, extra) => {
    cap5.opts = opts;
    cap5.foeCast = extra?.foeCast;
    cap5.packCasts = extra?.packCasts;
    cap5.done = done;
    return { destroy() {} };
  });

  // 1) 주민 하나에게 싸움 걸기 → 대치로 넘어간다
  const kinHouse = houses.find((h) => h !== P.home && !h.visitor && family(h).filter((m) => m.job !== '아이').length >= 2)!;
  const farmer = family(kinHouse).find((m) => m.job !== '아이')!;
  const kinMember = family(kinHouse).find((m) => m !== farmer && m.job !== '아이')!;
  farmer.job = '농부';
  farmer.met = true;
  farmer.age = 30;
  farmer.x = P.x + 1;
  farmer.y = P.y;
  // 다른 주민·경비를 8칸 밖으로 치워 혼자 맞서게 한다
  for (const n of G.npcs) if (n !== farmer) { n.x = P.x + 30; n.y = P.y + 30; }
  startCombat([farmer], '선제공격');
  assert.equal(CB, null, '주민과 싸움 시 지도 전투로 떨어지지 않아야 함');
  assert.ok(duelOpen(), '주민과 싸움 시 대치 전투가 열려야 함');
  assert.equal(cap5.opts!.foe, 'person');
  assert.equal(cap5.opts!.person!.name, farmer.name);
  assert.equal(cap5.opts!.person!.sub, '농부 · 사람');
  {
    const fleeB = newBattle(cap5.opts!);
    fleeB.over = 'fled';
    cap5.done!(fleeB);
  }
  assert.equal(duelOpen(), false);
  assert.equal(farmer.attitude, '경계', '대치에서 달아나면 적대 주민은 경계로 내려감');

  // 2) 근처 경비가 끼면 적 무리(pack)로 선다
  const guards = G.npcs.filter((n) => FIGHTERS.includes(n.job) && n !== farmer).slice(0, 4);
  assert.equal(guards.length, 4);
  guards[0].x = P.x + 2;
  guards[0].y = P.y;
  startCombat([farmer], '선제공격');
  assert.ok(duelOpen(), '주민 + 경비 1명은 2인 적 무리로 대치에 섬');
  assert.equal(cap5.opts!.pack?.length, 1);
  assert.equal(cap5.opts!.pack?.[0].foe, 'person');
  assert.ok(cap5.packCasts?.[0], '뒤 칸 경비의 출연진 그림 키가 넘어감');
  {
    const fleeB = newBattle(cap5.opts!);
    fleeB.over = 'fled';
    cap5.done!(fleeB);
  }

  // 3) 적 다섯 이상이면 지도 전투 그대로, 짐승·사람이 섞여도 지도 전투 그대로
  for (let i = 0; i < 4; i++) {
    guards[i].x = P.x + 2 + i;
    guards[i].y = P.y;
  }
  startCombat([farmer], '선제공격');
  assert.equal(duelOpen(), false, '적이 다섯 이상이면 대치 전투로 넘어가지 않음');
  assert.ok(CB, '적이 다섯 이상이면 지도 전투 그대로');
  assert.equal(CB!.fighters.filter((f) => f.side === 'e').length, 5);
  endCombat('down');
  const mixedWolf = makeBear(P.x + 1, P.y);
  assert.equal(duelTarget([mixedWolf, farmer], { enemies: [mixedWolf, farmer], allies: [] }), null, '짐승과 사람이 섞이면 지도 전투');
  for (const g of guards) { g.x = P.x + 30; g.y = P.y + 30; }

  // 4) 동료 직업 프로필(나이·냉기 재질·팔찌·굳은 돌팔)과 출연진 그림 뒤집기
  const bracNpc: Npc = { ...farmer, id: 9911, job: '헌터', gender: 'F', item: '바람통 팔찌', body: makeBody() };
  bracNpc.body.trans = { 왼팔: true };
  const coldNpc: Npc = { ...farmer, id: 9912, job: '농부', gender: 'M', mat: '냉기' };
  const elderNpc: Npc = { ...farmer, id: 9913, job: '농부', gender: 'M', age: 60 };
  const { battle: bracB, foeCast: bracCast } = duelOptions(bracNpc);
  const { battle: coldB } = duelOptions(coldNpc);
  const { battle: elderB } = duelOptions(elderNpc);
  assert.equal(bracB.person!.fighter, 'hunter', '몸·직업 프로필은 직업 기준');
  assert.deepEqual(bracB.person!.extraSkills, ['bracelet'], '바람통 팔찌 기술 추가');
  assert.deepEqual(bracB.person!.stoneArms, ['larm'], '굳은 돌팔 반영');
  assert.equal(coldB.person!.fighter, 'frostMage', '냉기 재질이면 냉기 마법사 프로필');
  assert.equal(elderB.person!.fighter, 'elder', '56세 이상 일반 직은 어르신 프로필');
  assert.ok(bracCast && bracCast.startsWith('braceletMage-'), '팔찌를 차면 팔찌 마법사 출연진 그림');
  const flippedArt = castFoeArt(bracCast!);
  assert.equal(flippedArt.flip, true, '사람 적 그림은 좌우 뒤집기');
  assert.equal(flippedArt.idle, castUrl(bracCast!) ?? '');
  assert.equal(flippedArt.attack, castAttackUrl(bracCast!) ?? undefined);
  assert.equal(flippedArt.hit, castHitUrl(bracCast!) ?? undefined);

  // 5) 대치에서 입은 부위 피해가 body에 남고, 살아남으면 몸통·머리 0 → 1, key/path 초기화
  farmer.attitude = '적대';
  farmer.key = 'work';
  farmer.path = [[P.x, P.y]];
  startCombat([farmer], '선제공격');
  assert.ok(duelOpen());
  {
    const dmgB = newBattle(cap5.opts!);
    dmgB.king.parts.larm.hp = 0;
    dmgB.king.parts.torso.hp = 0;
    dmgB.over = 'fled';
    cap5.done!(dmgB);
  }
  assert.equal(farmer.body.왼팔.hp, 0, '대치에서 잃은 팔은 세계 몸에서도 0');
  assert.equal(farmer.body.몸통.hp, 1, '살아남았으면 몸통 0은 1로 복원');
  assert.equal(farmer.key, null, '생존 시 일과 키 초기화');
  assert.deepEqual(farmer.path, [], '생존 시 경로 초기화');
  assert.equal(farmer.attitude, '경계', '도망 후 적대 → 경계');

  // 6) 힘 조절 기절 제압이면 생포 처리 (엔진 + 세계 선택 창)
  const gentleB = newBattle({ foe: 'person', person: { fighter: 'farmer', name: '농부', sub: '농부 · 사람' }, dist: 0, seed: 5 });
  gentleB.king.atDoor = true;
  gentleB.hero.gentle = true;
  gentleB.king.parts.torso.armor = 0;
  gentleB.order = ['hero', 'king'];
  for (let i = 0; i < 15 && !gentleB.over; i++) {
    if (battleActor(gentleB) === 'hero') battleAct(gentleB, 'slash', 'torso');
    else break;
  }
  assert.equal(gentleB.over, 'subdued', '힘 조절 타격은 문턱의 사람 적을 죽이지 않고 제압');
  farmer.body = makeBody();
  startCombat([farmer], '선제공격');
  assert.ok(duelOpen());
  {
    const subB = newBattle(cap5.opts!);
    subB.over = 'subdued';
    cap5.done!(subB);
  }
  assert.equal(dialogOpen(), true, '사람 적 기절 제압 시 생포 처분 창이 열려야 함');
  dialogKey('3');
  closeAll();

  // 7) 급소로 죽으면 npcDie · 식구 사이 -60 · 살인 목격 처리
  const killTarget = G.npcs.find((n) => n !== farmer && n !== kinMember && n.job !== '아이' && family(n.home).length >= 2 && !FIGHTERS.includes(n.job)) ?? farmer;
  const killKin = family(killTarget.home).find((m) => m !== killTarget)!;
  const witnessNpc = G.npcs.find((n) => n !== killTarget && n !== killKin && !FIGHTERS.includes(n.job) && n.job !== '아이')!;
  witnessNpc.x = P.x + 2;
  witnessNpc.y = P.y;
  witnessNpc.facing = [-1, 0];
  witnessNpc.key = 'work';
  killTarget.met = true;
  killTarget.x = P.x + 1;
  killTarget.y = P.y;
  killKin.bond = 30;
  const bondBeforeKill = killKin.bond;
  const stressBeforeKill = P.stress;
  // 엔진에서 문턱(atDoor) 추가 타격으로 사망 판정 검증
  const lethalB = newBattle({ foe: 'person', person: { fighter: 'farmer', name: killTarget.name, sub: `${killTarget.job} · 사람` }, dist: 0, seed: 11 });
  lethalB.king.atDoor = true;
  lethalB.king.doorHits = 5;
  lethalB.king.parts.torso.armor = 0;
  for (let i = 0; i < 20 && !lethalB.over; i++) {
    lethalB.order = ['hero', 'king'];
    battleAct(lethalB, 'slash', 'torso');
  }
  assert.equal(lethalB.over, 'win', '문턱에서 계속 맞으면 사람이 죽음');
  assert.equal(lethalB.king.dead, true);
  // 주인공이 낸 출혈로 문턱을 넘어도 주인공이 죽인 것이다 (식구 사이·살인 목격이 빠지지 않게)
  const bleedB = newBattle({ foe: 'person', person: { fighter: 'farmer', name: killTarget.name, sub: `${killTarget.job} · 사람` }, dist: 0, seed: 12 });
  bleedB.king.atDoor = true;
  bleedB.king.doorHits = 5;
  for (let i = 0; i < 30 && !bleedB.over; i++) {
    bleedB.king.bleeding = [{ damage: 2, turns: 3, by: 'hero' }];
    bleedB.order = ['hero', 'king'];
    battleAct(bleedB, 'guard');
  }
  assert.equal(bleedB.king.dead, true, '출혈로 문턱을 넘으면 사람이 죽는다');
  assert.equal(bleedB.king.killer, 'hero', '주인공이 낸 출혈로 죽으면 죽인 쪽은 주인공');

  startCombat([killTarget], '선제공격');
  assert.ok(duelOpen());
  {
    const winB = newBattle(cap5.opts!);
    winB.pack[0].king.dead = true;
    winB.pack[0].king.killer = 'hero';
    winB.pack[0].king.parts.torso.hp = 0;
    winB.pack[0].out = 'win';
    winB.over = 'win';
    cap5.done!(winB);
  }
  assert.equal(G.npcs.includes(killTarget), false, '죽은 마을 사람은 목록에서 제거');
  assert.ok(corpseAt(killTarget.x, killTarget.y), '죽은 자리에 시체가 남아야 함');
  assert.equal(killKin.bond ?? 0, bondBeforeKill - 60, '죽인 사람 식구 인연 -60');
  assert.ok(P.stress >= stressBeforeKill + 25, '사람을 죽이면 스트레스 +25');
  assert.ok((P.wantedLevel ?? 0) >= 1, '목격자가 살아있으면 살인 신고(crimeHook.onMurder)가 들어가야 함');

  setDuelView(null);
  setDuelKinds(null);
  closeAll();
}

// 48.1 기억은 날짜에 따라 흐려지고, 같은 기억과 목록 전체에 한도가 있다.
{
  const base: Thought = { targetId: -1, kind: 'brawl', strength: -32, day: 2, expires: 10 };
  assert.equal(thoughtStrength(base, 6), -16);
  assert.deepEqual(expireThoughts([base], 10), []);
  let stack: Thought[] = [];
  for (let i = 0; i < 4; i++) stack = addThought(stack, { ...base, causeId: i });
  assert.deepEqual(stack.map((t) => t.strength), [-32, -16, -8]);
  assert.deepEqual(addThought(stack, { ...base, causeId: 0 }), stack, '같은 사건은 같은 기억을 또 남기지 않는다');
  assert.equal(thoughtsAbout(stack, -1, 6).strongest?.causeId, 0);
  for (let i = 0; i < 16; i++) stack = addThought(stack, { ...base, targetId: i, strength: -20 });
  assert.equal(stack.length, 16);
  assert.ok(!stack.some((t) => t.strength === -8));
  let fear = addThought([], { ...base, kind: 'fear' });
  fear = addThought(fear, base);
  const feelings = thoughtsAbout(fear, -1, 6);
  assert.equal(feelings.fear, 16);
  assert.equal(feelings.sum, -16, '겁은 원한 합에 섞이지 않는다');

  initVillage();
  G.paused = false;
  P.gone = true;
  G.npcs[0].thoughts = [base];
  G.mins = 10 * 1440 - 2;
  stepWorld();
  assert.deepEqual(G.npcs[0].thoughts, [], '만료된 기억은 자정에 정리한다');
}

// 48.2 몸싸움의 실제 식구 기억, 가장 강한 원한, 대면 뒤 겁, 사과로 막힌 앙갚음
{
  initVillage();
  ensureLifeRecords();
  P.gone = true;
  const eligible = G.npcs.filter((n) => n.life && !n.outsider && n.job !== '아이' && n.job !== '현자');
  const victim = eligible.find((n) => eligible.some((other) => n !== other && n.home === other.home))!;
  const kin = eligible.find((n) => n !== victim && n.home === victim.home)!;
  const actor = eligible.find((n) => n.home !== victim.home)!;
  const other = eligible.find((n) => n.home !== victim.home && n.home !== actor.home)!;
  for (const n of G.npcs) {
    n.tr.연방신뢰 = 90;
    n.key = 'noon';
  }
  kin.tr.연방신뢰 = 0;
  kin.tr.야망 = 90;
  kin.tr.자기보호 = 30;
  actor.tr.야망 = 80;
  actor.tr.인정 = 0;
  actor.tr.자기보호 = 40;
  const stand = (n: Npc) => { [n.x, n.y] = marketCells[0]; };
  for (const n of [actor, victim, kin, other]) stand(n);
  let d = 6;
  while (hash01(kin.id, actor.id, d + 619) >= 0.6) d++;
  G.mins = d * 1440 + 10 * 60;
  const [lo, hi] = [actor.id, victim.id].sort((a, b) => a - b);
  while (hash01(lo, hi, G.mins + 101) >= 0.48 || hash01(actor.id, victim.id, G.mins + 211) >= 0.45 ||
    hash01(actor.id, victim.id, G.mins + 331) >= 0.5 || hash01(victim.id, actor.id, G.mins + 337) >= 0.25) G.mins++;
  ensureNpcRel(actor, victim.id, victim.name)!.score = -45;
  ensureNpcRel(victim, actor.id, actor.name)!.score = -20;
  assert.equal(maybeConflictInEncounter(actor, victim, '장터 앞'), 'brawl');
  const brawl = G.chronicle.find((e) => e.kind === 'brawl')!;
  const harm = (n: Npc) => n.thoughts!.find((t) => t.kind === 'brawl')!.strength;
  assert.ok(harm(victim) < harm(actor));
  assert.ok(victim.thoughts?.some((t) => t.kind === 'injury' && t.strength < harm(victim) &&
    G.chronicle.some((entry) => entry.id === t.causeId && entry.kind === 'injury')));
  assert.ok(kin.thoughts?.some((t) => t.kind === 'kinBrawl' && t.causeId === brawl.id));
  assert.ok(family(victim.home).filter((n) => n.job === '아이').every((child) => !child.thoughts?.length));

  ensureNpcRel(kin, other.id, other.name)!.score = -50;
  addLifeTie(kin.life, { targetId: other.id, name: other.name, kind: '원수' });
  const seek = (time: number, target: Npc, accept = () => true) => {
    G.mins = time;
    while (hash01(kin.id, target.id, dayOf() * 24 + hourOf() + 601) >= 0.45 || !accept()) G.mins++;
  };
  assert.ok(!kin.life?.ties.some((t) => t.kind === '원수' && t.targetId === actor.id));
  const now = G.mins;
  seek(now, other);
  const kinMemory = kin.thoughts!;
  kin.thoughts = [];
  assert.equal(stepRevenge(), 0, '원수 인연과 관계 점수만으로는 나서지 않는다');
  kin.thoughts = addThought(kinMemory, { targetId: other.id, kind: 'brawl', strength: -24, day: d, expires: d + 8 });
  seek(G.mins, actor, () => hash01(actor.id, kin.id, G.mins + 337) < 0.25);
  kin.revengeSlanders = { [actor.id]: 2 };
  assert.equal(stepRevenge(), 1);
  assert.equal(kin.confront?.targetId, actor.id, '원수 인연이 있는 다른 주민보다 기억 합이 나쁜 상대를 고른다');
  assert.equal(kin.confront?.causeId, brawl.id);
  assert.equal(stepConfront(kin, stepCell), true);
  const done = G.chronicle.find((e) => e.kind === 'revenge')!;
  assert.equal(done.causeId, brawl.id);
  assert.ok(!brawl.who.includes(kin.id));
  assert.ok(kin.thoughts?.some((t) => t.kind === 'revengeDone' && t.causeId === done.id && t.strength > 0));
  const fear = kin.thoughts!.find((t) => t.kind === 'fear')!;
  assert.equal(G.chronicle.find((e) => e.id === fear.causeId)?.kind, 'injury');
  seek((d + 3) * 1440 + 10 * 60, actor);
  kin.thoughts = [fear, { targetId: actor.id, kind: 'brawl', strength: -42, day: dayOf(), expires: dayOf() + 8 }];
  assert.equal(stepRevenge(), 0, '부상이 나은 뒤에도 살아 있는 겁 기억이 앙갚음을 막는다');

  seek((d + 4) * 1440 + 10 * 60, other, () => hash01(other.id, kin.id, G.mins + 307) < 0.6);
  other.tr.의리 = 90;
  other.tr.인정 = 90;
  kin.thoughts = [{ targetId: other.id, kind: 'brawl', strength: -34, day: dayOf(), expires: dayOf() + 8 }];
  kin.confront = { targetId: other.id, why: 'rumor', hops: 0, until: G.mins + 30 };
  assert.equal(stepConfront(kin, stepCell), true);
  const apology = G.chronicle.at(-1)!;
  assert.equal(apology.kind, 'apology');
  assert.ok(kin.thoughts?.some((t) => t.kind === 'apology' && t.causeId === apology.id && t.strength > 0));
  const blocked: number[] = [];
  revengeObserver.record = (event) => { if (event.kind === 'repair' && event.causeId !== undefined) blocked.push(event.causeId); };
  try {
    assert.equal(stepRevenge(), 0);
    assert.deepEqual(blocked, [apology.id]);
    assert.equal(G.chronicle.at(-1), apology, '막힌 행동을 새 연대기나 소문으로 만들지 않는다');

    actor.tr.인정 = 90;
    ensureNpcRel(actor, kin.id, kin.name)!.score = 40;
    ensureNpcRel(actor, other.id, other.name)!.score = 40;
    ensureNpcRel(kin, other.id, other.name)!.score = -20;
    ensureNpcRel(other, kin.id, kin.name)!.score = -20;
    for (const n of G.npcs) if (n.life) n.life.ties = n.life.ties.filter((t) => t.kind !== '원수');
    addLifeTie(kin.life, { targetId: other.id, name: other.name, kind: '원수' });
    addLifeTie(other.life, { targetId: kin.id, name: kin.name, kind: '원수' });
    kin.tr.의리 = 90;
    other.tr.의리 = 90;
    const [first, second] = [kin.id, other.id].sort((a, b) => a - b);
    let peaceDay = dayOf() + 1;
    while (hash01(first, second, peaceDay + 701) >= 0.35) peaceDay++;
    G.mins = peaceDay * 1440 + 18 * 60;
    kin.thoughts = [{ targetId: other.id, kind: 'brawl', strength: -36, day: dayOf(), expires: dayOf() + 8 }];
    assert.equal(stepReconcile(), 1);
    const peace = G.chronicle.at(-1)!;
    assert.equal(peace.kind, 'reconcile');
    assert.ok(kin.thoughts?.some((t) => t.targetId === other.id && t.kind === 'reconcile' && t.causeId === peace.id));
    seek((peaceDay + 1) * 1440 + 10 * 60, other);
    assert.equal(stepRevenge(), 0);
    assert.deepEqual(blocked, [apology.id, peace.id]);
  } finally {
    delete revengeObserver.record;
  }
}

// 48.3 기억이 없는 옛 v15만 묵은 원한을 받으며, 저장 후에는 빈 목록도 그대로 읽는다.
{
  initVillage();
  ensureLifeRecords();
  G.paused = false;
  const n = G.npcs.find((npc) => npc.life)!;
  const f = G.npcs.find((npc) => npc.life && npc.home !== n.home)!;
  const id = n.id;
  for (const [a, b, score] of [[n, f, -30], [f, n, -29]] as const) {
    ensureNpcRel(a, b.id, b.name)!.score = score;
    addLifeTie(a.life, { targetId: b.id, name: b.name, kind: '원수' });
  }
  saveGame();
  const key = 'midas-deungjan-v15';
  const old = JSON.parse(storage.get(key)!);
  for (const npc of old.npcs) delete npc.thoughts;
  storage.set(key, JSON.stringify(old));
  loadGame();
  const restored = G.npcs.find((npc) => npc.id === id)!;
  const memory = restored.thoughts!.find((t) => t.targetId === f.id)!;
  assert.equal(memory.kind, 'oldGrudge');
  assert.equal(memory.expires - memory.day, 10);
  assert.ok(!G.npcs.find((npc) => npc.id === f.id)?.thoughts?.some((t) => t.targetId === id));
  G.paused = false;
  saveGame();
  loadGame();
  assert.deepEqual(G.npcs.find((npc) => npc.id === id)?.thoughts, [memory]);
  G.npcs.find((npc) => npc.id === id)!.thoughts = [];
  G.paused = false;
  saveGame();
  loadGame();
  assert.deepEqual(G.npcs.find((npc) => npc.id === id)?.thoughts, []);
}

// 48.4 몸싸움 뒤 기억이 부른 사과, 새 대면 계획 저장, 받아들임과 물리침
{
  initVillage();
  ensureLifeRecords();
  G.paused = false;
  P.gone = true;
  G.mystery = null;
  const candidates = G.npcs.filter((n) => n.life && !n.outsider && n.job !== '아이' && n.job !== '현자');
  let a = candidates[0];
  let b = candidates.find((n) => n.home !== a.home && n.home.warp)!;
  const aId = a.id, bId = b.id;
  for (const n of G.npcs) n.tr.연방신뢰 = 90;
  b.tr.자기보호 = 20; // 맞고도 겁먹지 않는 사람이어야 앙심을 품는다 (마을마다 성격이 달라 여기서 정해 둔다)
  const outside = () => {
    for (const n of [a, b]) {
      [n.x, n.y] = marketCells[0];
      n.key = 'noon';
    }
  };
  const brawl = (day: number, empathy: number, caution: number, hurt: boolean) => {
    outside();
    a.tr.인정 = empathy;
    a.tr.야망 = 90;
    a.tr.자기보호 = caution;
    ensureNpcRel(a, b.id, b.name)!.score = -45;
    ensureNpcRel(b, a.id, a.name)!.score = -20;
    const [lo, hi] = [a.id, b.id].sort((x, y) => x - y);
    G.mins = day * 1440 + 10 * 60;
    while (hash01(lo, hi, G.mins + 101) >= 0.48 || hash01(a.id, b.id, G.mins + 211) >= 0.45 ||
      (hash01(a.id, b.id, G.mins + 331) < 0.5) !== hurt || hash01(b.id, a.id, G.mins + 337) < 0.25 ||
      hash01(a.id, b.id, G.mins + day + 739) >= 0.6) G.mins++;
    assert.equal(dayOf(), day);
    assert.equal(maybeConflictInEncounter(a, b, '장터 앞'), 'brawl');
    return G.chronicle.findLast((event) => event.kind === 'brawl')!;
  };
  brawl(10, 54, 20, false);
  assert.ok(!a.thoughts?.some((thought) => thought.kind === 'remorse'));
  brawl(17, 95, 85, false);
  assert.ok(!a.thoughts?.some((thought) => thought.kind === 'remorse'));
  const light = brawl(24, 95, 20, false);
  const lightRemorse = a.thoughts!.find((t) => t.kind === 'remorse' && t.causeId === light.id)!;
  assert.ok(lightRemorse && !b.thoughts?.some((t) => t.kind === 'remorse'));
  const heavy = brawl(33, 95, 20, true);
  const remorse = a.thoughts!.find((t) => t.kind === 'remorse' && t.causeId === heavy.id)!;
  assert.equal(remorse.strength - lightRemorse.strength, 14);
  assert.equal(remorse.expires - remorse.day, 8);

  const original = a.thoughts!;
  a.thoughts = [...original, { targetId: b.id, kind: 'oldGrudge', strength: -100, day: dayOf(), expires: dayOf() + 5 }];
  assert.equal(stepSettleDebts(), 0, '뉘우침보다 원한이 크면 출발하지 않는다');
  a.thoughts = original;
  const seekingDay = dayOf() + 2;
  G.mins = seekingDay * 1440 + 10 * 60;
  b.tr.연방신뢰 = 0;
  b.tr.야망 = 90;
  b.revengeSlanders = { [a.id]: 2 };
  while (hash01(b.id, a.id, dayOf() * 24 + hourOf() + 601) >= 0.45) G.mins++;
  assert.equal(stepRevenge(), 1);
  assert.equal(b.confront?.why, 'revenge');
  assert.equal(stepSettleDebts(), 1);
  const plan = a.confront!;
  assert.equal(plan.why, 'apologize');
  assert.equal(plan.causeId, heavy.id);
  saveGame();
  loadGame();
  a = G.npcs.find((n) => n.id === aId)!;
  b = G.npcs.find((n) => n.id === bId)!;
  assert.deepEqual(a.confront, plan);
  assert.ok(a.thoughts?.some((t) => t.kind === 'remorse' && t.causeId === heavy.id));
  outside();
  [b.x, b.y] = firstOpenFloor(b.home);
  assert.equal(stepConfront(a, stepCell), false);
  assert.equal(a.confront?.why, 'apologize', '남의 집에 들어가 사과하지 않고 기다린다');
  outside();
  const blocked: number[] = [];
  revengeObserver.record = (event) => { if (event.kind === 'repair' && event.causeId !== undefined) blocked.push(event.causeId); };
  try {
    assert.equal(stepConfront(a, stepCell), true);
    const accepted = G.chronicle.at(-1)!;
    assert.equal(accepted.kind, 'apology');
    assert.equal(accepted.causeId, heavy.id);
    assert.deepEqual(blocked, [accepted.id]);
    assert.equal(b.confront, undefined, '사과를 받은 상대가 준비 중이던 앙갚음을 접는다');
    assert.ok(b.thoughts?.some((t) => t.kind === 'apology' && t.causeId === accepted.id));
    assert.ok(!a.thoughts?.some((t) => t.kind === 'remorse'));
    assert.ok(a.thoughts?.some((t) => t.kind === 'helped' && t.targetId === b.id && t.causeId === accepted.id && t.strength === 12));
  } finally {
    delete revengeObserver.record;
  }

  G.mins += 1440;
  const d = dayOf();
  a.thoughts = [{ targetId: b.id, kind: 'remorse', strength: 55, day: d, expires: d + 8, causeId: heavy.id }];
  b.thoughts = [{ targetId: a.id, kind: 'oldGrudge', strength: -90, day: d, expires: d + 8 }];
  assert.equal(stepSettleDebts(), 1);
  const hp = [a.body.몸통.hp, b.body.몸통.hp];
  assert.equal(stepConfront(a, stepCell), true);
  const rejected = G.chronicle.at(-1)!;
  assert.equal(rejected.kind, 'apologyRejected');
  assert.equal(rejected.causeId, heavy.id);
  assert.deepEqual([a.body.몸통.hp, b.body.몸통.hp], hp, '거절은 다시 몸싸움으로 번지지 않는다');
  assert.ok(a.thoughts?.some((t) => t.kind === 'apologyRejected' && t.causeId === rejected.id));
  assert.equal(stepSettleDebts(), 0, '거절된 같은 사과를 곧장 반복하지 않는다');

  a.thoughts = [];
  b.thoughts = [];
  const fresh = brawl(dayOf() + 1, 95, 20, true);
  assert.equal(thoughtsAbout(b.thoughts ?? [], a.id, dayOf()).sum, -78);
  assert.equal(stepSettleDebts(), 1);
  assert.equal(stepConfront(a, stepCell), true);
  assert.equal(G.chronicle.at(-1)?.kind, 'apologyRejected', '실제 몸싸움과 부상만 겹쳐도 사과를 거절한다');
  assert.equal(G.chronicle.at(-1)?.causeId, fresh.id);
}

// 48.5 인물 카드는 들은 이름만 보여 주며, 더 급한 상태와 비밀을 우선한다.
{
  initVillage();
  ensureLifeRecords();
  G.mystery = null;
  G.secrets = [];
  const [a, b] = G.npcs.filter((n) => n.life && n.home !== P.home);
  a.key = 'noon';
  a.alarm = null;
  a.dramaState = undefined;
  a.trauma = 0;
  a.home.hunger = 0;
  a.home.noStone = false;
  const event = addChronicle({ kind: 'brawl', text: 'card fixture', who: [a.id, b.id] });
  a.thoughts = [{ targetId: b.id, kind: 'brawl', strength: -36, day: dayOf(), expires: dayOf() + 8, causeId: event.id }];
  assert.ok(moodOf(a)?.why?.includes('누군가'));
  assert.ok(!moodOf(a)?.why?.includes(b.name));
  const feed = emitWitnessedRumor({ x: a.x, y: a.y, topic: 'brawl', t: 'card fixture rumor', actorId: a.id, targetId: b.id });
  feed.chronicleId = event.id;
  feed.distortion = 2;
  notePlayerHeard({ text: feed.t, feed });
  assert.ok(!moodOf(a)?.why?.includes(b.name), '부풀린 소문으로는 상대를 밝히지 않는다');
  feed.distortion = 0;
  notePlayerHeard({ text: feed.t, feed });
  assert.ok(moodOf(a)?.why?.includes(b.name));
  delete event.playerHeard;
  event.playerWitnessed = true;
  const frozen = JSON.stringify(a.thoughts);
  assert.ok(moodOf(a)?.why?.includes(b.name));
  assert.equal(JSON.stringify(a.thoughts), frozen);
  a.life!.events.push({ day: dayOf(), tag: 'brawl', text: b.name });
  assert.ok(recentMemoryLine(a).includes(b.name));
  a.alarm = 'foe';
  assert.equal(moodOf(a)?.word, '겁에 질렸다');
  assert.equal(npcBubbleOf(a, G.mins)?.tag, '비상!');
  a.alarm = null;
  assert.ok(createSecret({ kind: 'theftRing', house: b.home, culprit: b }));
  assert.ok(!moodOf(a)?.why?.includes(b.name));
  assert.ok(!recentMemoryLine(a).includes(b.name));
}

// 48.6 가구에 남은 기억은 문턱과 원한을 함께 읽고, 실제 음식과 다음 도움 기억으로 이어진다.
{
  initVillage();
  ensureLifeRecords();
  G.paused = false;
  P.story = 'free';
  P.gone = true;
  G.mystery = null;
  const a = G.npcs.find((n) => n.job === '농부' && !n.outsider && n.home !== P.home && n.home !== parentsH)!;
  const b = G.npcs.find((n) => n.job === '농부' && !n.outsider && n.home !== P.home && n.home !== a.home && n.home !== parentsH)!;
  const standTogether = () => {
    for (const n of [a, b]) {
      [n.x, n.y] = marketCells[0];
      n.key = 'noon';
      n.home.noStone = false;
    }
  };
  const help = (giver: Npc, receiver: Npc, strength: number) => {
    const aid = addChronicle({ kind: 'aid', text: `repayment fixture ${giver.id} ${receiver.id} ${dayOf()}`, who: [giver.id, receiver.id] });
    receiver.thoughts = [{ kind: 'helped', targetId: giver.id, strength, day: dayOf(), expires: dayOf() + 14, causeId: aid.id }];
    return aid;
  };
  standTogether();
  G.mins = 7 * 1440 + 12 * 60;
  a.home.hunger = 1;
  b.home.hunger = 0;
  b.home.money = 16;
  b.home.pantry = {};
  b.tr.의리 = 90;
  ensureNpcRel(b, a.id, a.name)!.score = 40;
  let seed = 1;
  while (mulberry32(seed)() >= 0.55) seed++;
  seedEvents(seed);
  const village = G.npcs;
  G.npcs = [b, a];
  try { stepNpcSocial(12 * 60); } finally { G.npcs = village; }
  const source = G.chronicle.at(-1)!;
  assert.equal(source.kind, 'aid');
  assert.ok(a.thoughts?.some((t) => t.kind === 'helped' && t.targetId === b.id && t.causeId === source.id));
  a.home.hunger = 0;
  b.home.hunger = 1;
  a.home.goods = { bread: 30 };
  a.thoughts = [{ ...a.thoughts!.find((t) => t.causeId === source.id)!, strength: 29 }];
  assert.equal(stepSettleDebts(), 0, '도움 기억이 문턱 미만이면 찾아가지 않는다');
  a.thoughts = addThought([{ ...a.thoughts![0], strength: 44 }], {
    kind: 'oldGrudge', targetId: b.id, strength: -65, day: dayOf(), expires: dayOf() + 10,
  });
  assert.equal(stepSettleDebts(), 0, '강한 원한이 도움보다 크면 찾아가지 않는다');
  a.thoughts = a.thoughts.filter((thought) => thought.kind === 'helped');
  const privateAid = createSecret({ kind: 'theftRing', house: b.home, culprit: b })!;
  assert.equal(stepSettleDebts(), 0, '비밀을 숨기는 상대에게 보답하러 움직이지 않는다');
  privateAid.status = 'reported';
  const beforeLogs = logLines.at(-1);
  const oldStock = b.home.goods?.bread ?? 0;
  assert.equal(stepSettleDebts(), 1);
  assert.equal(a.home.goods.bread, 30, '도착하기 전에는 빵을 차감하지 않는다');
  assert.equal(stepConfront(a, stepCell), true);
  assert.equal(logLines.at(-1), beforeLogs, '주인공이 보지 못한 보답을 기록창에 바로 쓰지 않는다');
  assert.equal(a.home.goods.bread, 29);
  assert.equal(b.home.goods?.bread, oldStock + 1);
  assert.equal(b.home.hunger, 0);
  const payment = G.chronicle.at(-1)!;
  assert.equal(payment.kind, 'repay');
  assert.deepEqual(chainOf(payment).map((event) => event.id), [source.id, payment.id]);
  assert.ok(b.thoughts?.some((t) => t.kind === 'helped' && t.targetId === a.id && t.causeId === payment.id));
  assert.ok(!a.thoughts?.some((t) => t.kind === 'helped'));

  a.home.noStone = true;
  b.home.goods = { bread: 30 };
  b.home.money = 30;
  const cash = a.home.money;
  G.mins += 5 * 1440;
  help(a, b, 44);
  assert.equal(stepSettleDebts(), 0, '쿨다운은 반대 방향의 즉시 보답도 막는다');
  G.mins += 1440;
  assert.equal(stepSettleDebts(), 1);
  assert.equal(stepConfront(b, stepCell), true);
  assert.equal(a.home.money, cash + 4, '보온석 값이 밀린 집에는 실제 돈으로 보답한다');
  assert.equal(b.home.money, 26);
  a.home.noStone = false;
  G.mins += 6 * 1440;
  b.home.hunger = 1;
  help(b, a, 44);
  assert.equal(stepSettleDebts(), 0, '한 쌍의 30일 왕복 한도는 양방향 두 번이다');
}

// 48.7 굶는 집에 준 한 끼가 저장을 건너 실제 보답으로 돌아온다.
{
  initVillage();
  ensureLifeRecords();
  G.paused = false;
  P.story = 'free';
  P.gone = false;
  P.form = 'human';
  G.mystery = null;
  let n = G.npcs.find((npc) => npc.job === '농부' && !npc.outsider && npc.home !== P.home && npc.home !== parentsH)!;
  const id = n.id;
  n.key = 'noon';
  n.home.hunger = 1;
  n.home.noStone = false;
  n.home.goods = { bread: 30 };
  G.mins = 8 * 1440 + 12 * 60;
  P.inv = [{ id: 'bread', n: 1 }];
  assert.ok(giveGift(n, 'bread'));
  const aid = G.chronicle.at(-1)!;
  assert.equal(aid.kind, 'aid');
  assert.ok(family(n.home).every((member) =>
    member.thoughts?.some((thought) => thought.kind === 'helped' && thought.targetId === PLAYER_ID && thought.causeId === aid.id)));
  for (const member of family(n.home)) if (member !== n) member.key = 'sleep';
  const [doorX, doorY] = P.home.door;
  n.x = doorX;
  n.y = doorY;
  P.home.noStone = true;
  const stock = n.home.goods.bread;
  assert.equal(stepSettleDebts(), 1);
  saveGame();
  loadGame();
  n = G.npcs.find((npc) => npc.id === id)!;
  n.key = 'noon';
  n.x = doorX;
  n.y = doorY;
  n.trauma = 0;
  n.dramaState = undefined;
  assert.equal(n.confront?.why, 'repay');
  assert.ok(n.thoughts?.some((thought) => thought.targetId === PLAYER_ID && thought.causeId === aid.id));
  assert.ok(moodOf(n)?.why?.includes(P.name), '주인공이 준 도움은 별도로 소문을 듣지 않아도 이름을 보인다');
  [P.x, P.y] = [doorX, doorY];
  const seen: number[] = [];
  repayObserver.record = (event) => seen.push(event.to);
  try {
    assert.equal(stepConfront(n, stepCell), true);
    assert.deepEqual(seen, [PLAYER_ID]);
  } finally {
    delete repayObserver.record;
  }
  assert.equal(countItem(P.inv, 'bread'), 1);
  assert.equal(n.home.goods?.bread, stock - 1);
  assert.equal(G.chronicle.at(-1)?.causeId, aid.id);
  assert.equal(n.repayHistory?.[0]?.targetId, PLAYER_ID);
  n.thoughts = [{ kind: 'helped', targetId: PLAYER_ID, strength: 44, day: dayOf(), expires: dayOf() + 14 }];
  G.mins += 1440;
  assert.equal(stepSettleDebts(), 0, '주인공에게도 쿨다운 중 다시 찾아오지 않는다');
  G.paused = false;
  saveGame();
  loadGame();
  n = G.npcs.find((npc) => npc.id === id)!;
  assert.equal(n.repayHistory?.[0]?.targetId, PLAYER_ID);
  G.mins += 6 * 1440;
  n.key = 'noon';
  n.x = doorX;
  n.y = doorY;
  [P.x, P.y] = marketCells[0];
  P.home.noStone = true;
  assert.equal(stepSettleDebts(), 0, '첫 도움은 쿨다운이 끝날 때쯤 이미 문턱 아래로 흐려졌다');
  n.home.hunger = 1;
  P.inv = [{ id: 'bread', n: 2 }];
  assert.ok(giveGift(n, 'bread'));
  for (const member of family(n.home)) if (member !== n) member.key = 'sleep';
  const pantryBefore = P.home.goods?.bread ?? 0;
  assert.equal(stepSettleDebts(), 1);
  assert.equal(stepConfront(n, stepCell), true);
  assert.equal(countItem(P.inv, 'bread'), 1);
  assert.equal(P.home.goods?.bread, pantryBefore + 1, '집에 없으면 기존 곳간에서 보답을 찾을 수 있다');
}

// 48.8 소문은 마주쳤을 때 막고, 보이거나 들릴 때만 말풍선과 반박 표시를 남긴다.
{
  initVillage();
  ensureLifeRecords();
  P.gone = false;
  P.form = 'human';
  G.mystery = null;
  G.mins = 8 * 1440 + 12 * 60;
  const n = G.npcs.find((npc) => npc.job === '농부' && !npc.outsider && npc.home !== P.home && npc.home !== parentsH)!;
  const listener = G.npcs.find((npc) => npc.id !== n.id && npc.home !== n.home)!;
  n.key = 'noon';
  n.home.hunger = 0;
  n.home.noStone = false;
  n.tr.자기보호 = 40;
  [n.x, n.y] = P.home.door;
  [P.x, P.y] = P.home.door;
  const aid = addChronicle({ kind: 'aid', text: '[test] repay by refuting a rumor', who: [n.id] });
  n.thoughts = [{ kind: 'helped', targetId: PLAYER_ID, strength: 44, day: dayOf(), expires: dayOf() + 14, causeId: aid.id }];
  const publicRumor = emitWitnessedRumor({ x: n.x, y: n.y, topic: 'other', t: '[test] public player rumor', actorId: PLAYER_ID });
  publicRumor.distortion = 1;
  publicRumor.heardBy = [n.id];
  while (hash01(n.id, publicRumor.id, dayOf() + 811) >= 0.7) publicRumor.id++;
  const records = G.chronicle.length;
  const bond = n.bond;
  P.gone = true;
  n.thoughts = n.thoughts.map((t) => ({ ...t, kind: 'remorse' }));
  assert.equal(spreadRumorOnMeet(n, listener), null);
  assert.equal(n.speech, undefined);
  assert.equal(publicRumor.refuted, undefined);
  P.gone = false;
  assert.equal(spreadRumorOnMeet(n, listener), null);
  assert.equal(publicRumor.refuted?.by, n.id);
  assert.ok(n.speech?.text, '은인에 대한 나쁜 소문을 반박하는 말풍선이 떠야 함');
  assert.deepEqual(publicRumor.heardBy, [n.id]);
  assert.equal(publicRumor.playerTrace, undefined);
  assert.equal(n.bond, bond);
  const secretRumor = emitWitnessedRumor({ x: n.x, y: n.y, topic: 'secretLeak', t: '[test] secret player rumor', actorId: PLAYER_ID, secretId: 99 });
  secretRumor.distortion = 1;
  secretRumor.heardBy = [n.id];
  assert.equal(spreadRumorOnMeet(n, listener), secretRumor);
  assert.equal(secretRumor.refuted, undefined);
  assert.equal(G.chronicle.length, records);
  assert.ok(n.thoughts.some((t) => t.causeId === aid.id));
  assert.equal(n.confront, undefined);
}

// 48.9 실제 전투에 합류한 중립 주민만 기억을 써서 보답한다.
{
  initVillage();
  P.gone = false;
  P.form = 'human';
  P.story = 'free';
  P.wantedLevel = 0;
  G.mystery = null;
  const ally = G.npcs.find((n) => FIGHTERS.includes(n.job) && n.job !== '경비병' && n.job !== '경비대장')!;
  const enemy = G.npcs.find((n) => n.home !== ally.home && n.home !== parentsH && n.job === '농부')!;
  G.npcs = [enemy, ally];
  G.foes = [];
  [P.x, P.y] = marketCells[0];
  [ally.x, ally.y] = [P.x + 1, P.y];
  [enemy.x, enemy.y] = [P.x + 2, P.y];
  ally.attitude = '중립';
  ally.met = true;
  ally.key = null;
  const aid = addChronicle({ kind: 'aid', text: '[test] gratitude combat', who: [ally.id] });
  // 초반(프롤로그 + 본편 첫 해)에는 마음의 빚이 있어도 반 친구·경비병이 아닌 주민은 동료로 끼지 않는다 (docs/combat.md 8장 "4단계 균형")
  ally.thoughts = [{ kind: 'helped', targetId: PLAYER_ID, strength: 44, day: dayOf(), expires: dayOf() + 14, causeId: aid.id }];
  assert.ok(!combatSides([enemy]).allies.includes(ally), '초반에는 빚이 있어도 반 친구·경비병이 아니면 끼지 않는다');
  // 본편 둘째 해(414년 봄 1일)부터는 마음의 빚을 떠올린 주민이 싸움에 합류한다. 블록 끝에서 G.mins를 되돌린다
  const minsBeforeDebt = G.mins;
  G.mins = 180 * 1440 + (minsBeforeDebt % 1440);
  try {
    const help: Thought = { kind: 'helped', targetId: PLAYER_ID, strength: 44, day: dayOf(), expires: dayOf() + 14, causeId: aid.id };
    ally.thoughts = [{ ...help, strength: 34 }];
    assert.ok(!combatSides([enemy]).allies.includes(ally));
    ally.thoughts = [help, { ...help, kind: 'oldGrudge', strength: -20 }];
    assert.ok(!combatSides([enemy]).allies.includes(ally));
    ally.thoughts = [help, { ...help, targetId: enemy.id }];
    assert.ok(!combatSides([enemy]).allies.includes(ally));
    ally.thoughts = [help];
    const previousHome = enemy.home;
    enemy.home = ally.home;
    assert.ok(!combatSides([enemy]).allies.includes(ally));
    enemy.home = previousHome;
    P.wantedLevel = 2;
    assert.ok(!combatSides([enemy]).allies.includes(ally));
    P.wantedLevel = 0;
    P.form = 'twisted';
    assert.ok(!combatSides([enemy]).allies.includes(ally));
    P.form = 'human';
    const allyHome = ally.home;
    ally.home = parentsH;
    assert.ok(combatSides([enemy]).allies.includes(ally));
    ally.home = allyHome;
    assert.deepEqual(combatSides([enemy]).allies, [ally]);
    assert.deepEqual(ally.thoughts, [help], '편성 조회에는 부작용이 없다');
    const cap: { opts?: DuelOptions; done?: (b: DuelBattle) => void } = {};
    setDuelView((opts, _weather, done) => {
      cap.opts = opts;
      cap.done = done;
      return { destroy() {} };
    });
    try {
      startCombat([enemy], '대화');
      assert.ok(duelOpen() && !CB);
      startCombat([enemy], '대화');
      assert.ok(duelOpen() && !CB, '열린 대치 전투에 새 전투가 겹치지 않는다');
      const battle = newBattle(cap.opts!);
      assert.equal(battle.ally?.name, ally.name, '실제 대치 전투의 2번 칸 동료');
      assert.deepEqual(ally.thoughts, [help], '전투 중에는 기억을 유지한다');
      battle.over = 'fled';
      cap.done!(battle);
    } finally {
      setDuelView(null);
    }
    assert.equal(G.chronicle.at(-1)?.kind, 'repay');
    assert.equal(G.chronicle.at(-1)?.causeId, aid.id);
    assert.deepEqual(ally.thoughts, []);
    assert.ok(!combatSides([enemy]).allies.includes(ally));
  } finally {
    G.mins = minsBeforeDebt;
  }
}

// 48.10 기존 편들기, 중재, 이웃 돕기의 판단이 도움 기억으로 바뀐다.
{
  initVillage();
  ensureLifeRecords();
  P.gone = true;
  G.mystery = null;
  const [a, b, w] = [...new Map(G.npcs.filter((n) => n.job === '농부' && !n.outsider && n.home !== P.home &&
    n.home !== parentsH).map((n) => [n.home, n])).values()];
  G.npcs = [a, b, w];
  G.foes = [];
  for (const n of G.npcs) {
    [n.x, n.y] = marketCells[0];
    n.key = 'noon';
    n.trauma = 0;
    n.tr.연방신뢰 = 0;
    n.home.noStone = false;
  }
  w.tr.의리 = 70;
  w.tr.인정 = 90;
  while (hash01(w.id, a.id + b.id, dayOf() + 31) >= 0.7 || hash01(a.id, b.id, dayOf() + 701) >= 0.15) G.mins += 1440;
  const help = (targetId: number): Thought => ({ kind: 'helped', targetId, strength: 44, day: dayOf(), expires: dayOf() + 14 });
  ensureNpcRel(w, a.id, a.name)!.score = 0;
  ensureNpcRel(w, b.id, b.name)!.score = -14;
  assert.deepEqual(resolveBystanders(a, b, '장터').supportersA, []);
  w.thoughts = [{ ...help(a.id), kind: 'remorse' }];
  const watched = resolveBystanders(a, b, '장터');
  assert.deepEqual(watched.supportersA, [w]);
  assert.ok(w.life!.events.some((event) => event.tag === 'quarrel'));
  assert.equal(getNpcRelScore(w, b.id), -20);
  let conflictDay = dayOf() + 1;
  while (hash01(Math.min(w.id, b.id), Math.max(w.id, b.id), conflictDay * 1440 + 101) >= 0.48 ||
      hash01(w.id, b.id, conflictDay * 1440 + 211) < 0.45) conflictDay++;
  const mediationMins = G.mins;
  G.mins = conflictDay * 1440;
  assert.equal(maybeConflictInEncounter(w, b, '장터'), 'quarrel', '편들기가 내려놓은 관계 점수에서 다음 시비가 시작된다');
  w.lastConflictDay = undefined;
  b.lastConflictDay = undefined;
  G.mins = mediationMins;
  addLifeTie(a.life, { targetId: b.id, name: b.name, kind: '원수', note: '' });
  assert.equal(stepReconcile(), 0);
  w.thoughts.push(help(b.id));
  assert.equal(stepReconcile(), 1);
  const peace = G.chronicle.at(-1)!;
  assert.equal(peace.kind, 'reconcile');
  for (const neighbor of [a, b]) assert.ok(neighbor.thoughts?.some((t) =>
    t.kind === 'helped' && t.targetId === w.id && t.causeId === peace.id && t.strength === 12));

  G.npcs = [w, b];
  w.chat = undefined;
  b.chat = undefined;
  w.life!.events = [];
  w.life!.rels[b.id]!.score = 15;
  w.life!.rels[b.id]!.lastMins = -9999;
  w.tr.인정 = 50;
  w.home.money = 10;
  w.home.pantry = {};
  w.home.hunger = 0;
  b.home.hunger = 1;
  let seed = 1;
  while (mulberry32(seed)() >= 0.55) seed++;
  G.mins = dayOf() * 1440 + 12 * 60;
  w.repayHistory = [{ targetId: b.id, day: dayOf() }];
  seedEvents(seed);
  stepNpcSocial(12 * 60);
  assert.equal(w.home.money, 10, '먼저 보답한 집에는 같은 날 다시 주지 않는다');
  G.mins += 1440;
  delete w.repayHistory;
  w.life!.rels[b.id]!.lastMins = -9999;
  seedEvents(seed);
  stepNpcSocial(12 * 60);
  assert.equal(w.home.money, 6, '은인에게는 친분 문턱을 낮춰 이웃 도움을 준다');
  assert.equal(G.chronicle.at(-1)?.kind, 'aid');
  w.home.goods = { bread: 30 };
  assert.equal(stepSettleDebts(), 0, '이웃을 먼저 도왔으면 정시 보답으로 같은 집에 다시 주지 않는다');
  G.mins += 1440;
  assert.equal(stepSettleDebts(), 1, '형편이 다음 날도 어려우면 평소 보답 후보가 된다');

  w.confront = undefined;
  w.thoughts = [];
  w.tr.인정 = 100;
  w.tr.자기보호 = 0;
  w.home.pantry = {};
  w.home.goods = {};
  w.home.money = 0;
  w.life!.rels[b.id]!.score = 26;
  w.life!.rels[b.id]!.lastMins = -9999;
  b.home.hunger = 1;
  seedEvents(seed);
  const chronicleBeforeRefusal = G.chronicle.length;
  stepNpcSocial(12 * 60);
  assert.equal(G.chronicle.length, chronicleBeforeRefusal, '거절의 뉘우침은 연대기 줄을 새로 만들지 않는다');
  assert.ok(w.thoughts?.some((t) => t.kind === 'remorse' && t.targetId === b.id && t.causeId === hungerCause(b.home)?.id));
  w.life!.rels[b.id]!.lastMins = -9999;
  seedEvents(seed);
  stepNpcSocial(12 * 60);
  assert.equal(w.thoughts?.filter((t) => t.kind === 'remorse' && t.targetId === b.id).length, 1, '같은 굶주림 동안 다시 쌓지 않는다');
}

// 48.11 마음의 빚은 상대의 현재 형편과 원한에 따라 다른 대면을 고른다.
{
  initVillage();
  ensureLifeRecords();
  P.gone = true;
  G.mystery = null;
  G.secrets = [];
  let [a, b, c] = [...new Map(G.npcs.filter((n) => n.job === '농부' && n.home !== P.home &&
    n.home !== parentsH).map((n) => [n.home, n])).values()];
  G.npcs = [a, b, c];
  G.mins = 8 * 1440 + 12 * 60;
  const day = dayOf();
  for (const n of G.npcs) {
    n.key = 'noon';
    n.trauma = 0;
    n.home.hunger = 0;
    n.home.noStone = false;
  }
  const legacyDebt: Thought[] = [
    { kind: 'remorse', targetId: b.id, day, expires: day + 8, strength: 24 },
    { kind: 'helped', targetId: b.id, day, expires: day + 14, strength: 20 },
    { kind: 'helped', targetId: c.id, day, expires: day + 14, strength: 35 },
  ];
  a.thoughts = legacyDebt;
  a.home.goods = { bread: 30 };
  c.home.hunger = 1;
  saveGame();
  loadGame();
  [a, b, c] = [a, b, c].map(({ id }) => G.npcs.find((n) => n.id === id)!);
  G.mystery = null;
  P.gone = true;
  for (const n of [a, b, c]) n.key = 'noon';
  assert.deepEqual(a.thoughts, legacyDebt);
  assert.equal(thoughtsAbout(a.thoughts!, b.id, day).owe, 44);
  assert.equal(stepSettleDebts(), 0, '가장 큰 빚의 상대가 멀쩡하면 그보다 작은 빚을 먼저 갚으러 가지 않는다');
  b.home.hunger = 1;
  assert.equal(stepSettleDebts(), 1, '가장 큰 빚의 상대가 굶으면 보답을 고른다');
  assert.equal(a.confront?.why, 'repay');
  assert.equal(a.confront?.targetId, b.id);
  a.confront = undefined;
  b.thoughts = [{ kind: 'oldGrudge', targetId: a.id, day, expires: day + 10, strength: -26 }];
  assert.equal(stepSettleDebts(), 1);
  assert.equal(a.confront?.why, 'apologize', '굶주림과 원한이 함께 있으면 사과를 먼저 한다');
}

// 56. 마주보고 이야기할 때는 가만히 시트의 고개 돌리는 프레임(Minifantasy 주민 시트 8~10번)을 건너뛴다
{
  const FR = 32, n = 16, rows = 4, width = FR * n, height = FR * rows;
  const px = new Uint8ClampedArray(width * height * 4).fill(255);
  const paint = (frame: number, count: number) => {
    for (let r = 0; r < rows; r++) for (let k = 0; k < count; k++) {
      const i = ((r * FR + 10 + (k >> 3)) * width + frame * FR + 8 + (k & 7)) * 4;
      px[i] = 0;
    }
  };
  for (let f = 1; f < n; f++) paint(f, f % 4 === 3 ? 4 : 2); // 숨쉬기·눈 깜빡임
  for (const f of [8, 9, 10]) paint(f, 24); // 고개를 옆으로 돌린다
  assert.deepEqual(calmFrameIndices(px, width, height, n), [0, 1, 2, 3, 4, 5, 6, 7, 11, 12, 13, 14, 15]);
  const still = new Uint8ClampedArray(width * height * 4).fill(255);
  assert.equal(calmFrameIndices(still, width, height, n).length, n, '둘러보는 프레임이 없으면 모두 쓴다');
  assert.deepEqual(calmFrameIndices(px, FR * 3, height, 3), [0, 1, 2]);
}

// 57. 연대기 한 줄의 "주인공이 봤다"는 얽힌 사람이 주인공 눈에 보이는지로 정한다 (village/chronicle.ts playerSaw)
{
  initVillage();
  G.paused = false;
  P.gone = false;
  P.story = 'free';
  const [a, b] = G.npcs.filter((n) => n.life && n.home !== P.home);
  const outside = outsideOf(a.home);
  [a.x, a.y] = outside;
  [P.x, P.y] = outside;
  cam.camX = a.x - 3;
  cam.camY = a.y - 3;
  assert.equal(addChronicle({ kind: 'test57', text: '57 보이는 곳', who: [a.id] }).playerWitnessed, true, '눈앞에서 난 일은 본 것이다');
  assert.equal(addChronicle({ kind: 'test57', text: '57 호출부가 못 봤다고 정함', who: [a.id], witnessed: false }).playerWitnessed, undefined, '호출부가 정한 값을 따른다');
  cam.camX = W;
  assert.equal(addChronicle({ kind: 'test57', text: '57 화면 밖', who: [a.id, b.id] }).playerWitnessed, undefined, '화면 밖의 일은 보지 못했다');
  assert.equal(addChronicle({ kind: 'test57', text: '57 주인공 본인', who: [PLAYER_ID, a.id] }).playerWitnessed, true, '주인공 본인의 일은 늘 본 것이다');
  assert.equal(addChronicle({ kind: 'test57', text: '57 집안 일', houses: [B.indexOf(a.home)] }).playerWitnessed, undefined, '얽힌 사람이 없으면 보지 못했다');
  // 이미 지도에서 빠진 사람(죽은 사람)은 쓰러진 자리로 본다
  cam.camX = a.x - 3;
  assert.equal(addChronicle({ kind: 'test57', text: '57 빠진 사람', who: [999999], at: [{ x: a.x, y: a.y }] }).playerWitnessed, true);
  P.gone = true;
  assert.equal(addChronicle({ kind: 'test57', text: '57 주인공 없음', who: [a.id] }).playerWitnessed, undefined, '관찰 시뮬(주인공 없음)은 보지 않는다');
  P.gone = false;

  // 57a. 주인공과 한 집에 사는 식구의 일은 보지 못했어도 식구에게서 듣는다 (chronicle.ts householdTeller)
  const homes = [a.home, b.home];
  a.home = P.home;
  b.home = P.home;
  const kin = G.npcs.filter((n) => n.home === P.home);
  const stranger = G.npcs.find((n) => n.life && n.home !== P.home)!;
  cam.camX = W;
  const kinFight = addChronicle({ kind: 'test57', text: '57a 식구 싸움', who: [a.id, stranger.id] });
  assert.equal(kinFight.playerWitnessed, undefined, '식구 일도 화면 밖이면 본 것은 아니다');
  assert.equal(kinFight.playerHeard?.day, dayOf(), '식구 일은 그날 듣는다');
  assert.ok(kin.some((n) => n.id === kinFight.playerHeard?.from && n.id !== a.id), '얽히지 않은 식구가 전한다');
  assert.ok(logLines.slice(-3).some((l) => l.kind === 'rumor' && l.t.includes('57a 식구 싸움')), '기록창에 소문 줄로 남는다');
  assert.ok(addChronicle({ kind: 'test57', text: '57a 집안 일', houses: [B.indexOf(P.home)] }).playerHeard, '주인공 집 일은 듣는다');
  assert.equal(addChronicle({ kind: 'test57', text: '57a 남의 집 일', who: [stranger.id], houses: [B.indexOf(stranger.home)] }).playerHeard, undefined, '남의 집 일은 듣지 않는다');
  const lastLog = logLines.at(-1);
  cam.camX = a.x - 3;
  assert.equal(addChronicle({ kind: 'test57', text: '57a 눈앞 식구 일', who: [a.id] }).playerHeard, undefined, '본 일은 들은 줄을 따로 남기지 않는다');
  assert.equal(logLines.at(-1), lastLog, '기록창에 새 줄이 없다');
  P.gone = true;
  cam.camX = W;
  assert.equal(addChronicle({ kind: 'test57', text: '57a 주인공 없음', who: [a.id] }).playerHeard, undefined, '관찰 시뮬(주인공 없음)은 듣지 않는다');
  P.gone = false;
  [a.home, b.home] = homes;

  // 57b. 소리만 들은 일(playerNoise)은 아침 한마디가 가장 최근 일보다 먼저 꺼낸다 (rumor.ts morningGossipFor)
  cam.camX = W;
  const listener = G.npcs.find((n) => n.life && n.home !== P.home && n.home !== stranger.home && n !== a && n !== b)!;
  const heardNoise = addChronicle({ kind: 'test57', text: '57b 멀리서 들린 일', who: [stranger.id], houses: [B.indexOf(stranger.home)] });
  heardNoise.playerNoise = dayOf();
  const newer = addChronicle({ kind: 'test57', text: '57b 더 최근 일', who: [stranger.id], houses: [B.indexOf(stranger.home)] });
  assert.equal(morningGossipFor(listener)?.chronicle, heardNoise, '소리만 들은 일을 먼저 꺼낸다');
  heardNoise.playerHeard = { day: dayOf() };
  assert.equal(morningGossipFor(listener)?.chronicle, newer, '이미 들은 뒤에는 가장 최근 일로 돌아간다');

  // 57c. 브리핑의 [최근 큰일]은 주인공이 모르는 일을 먼저 짚고, 읽은 줄은 들은 일이 된다 (village/briefing.ts)
  for (const e of G.chronicle) e.playerHeard ??= { day: dayOf() };
  const missed = addChronicle({ kind: 'test57', text: '57c 놓친 일', who: [stranger.id], houses: [B.indexOf(stranger.home)] });
  const ownNews = addChronicle({ kind: 'test57', text: '57c 말하는 사람 집 일', who: [listener.id], houses: [B.indexOf(listener.home)] });
  for (const t of ['57c 아는 일 하나', '57c 아는 일 둘', '57c 아는 일 셋']) {
    addChronicle({ kind: 'test57', text: t, who: [stranger.id], houses: [B.indexOf(stranger.home)] }).playerHeard = { day: dayOf() };
  }
  const briefed = recentChronicleEntries(3, listener);
  assert.equal(briefed[0], missed, '모르는 일을 최근 아는 일보다 먼저 짚는다');
  assert.ok(!briefed.includes(ownNews), '말하는 사람 제 집 일은 꺼내지 않는다');
  assert.equal(briefed.length, 3, '모자라면 아는 일로 채운다');
  assert.ok(villageBriefingText('inn', listener).includes('57c 놓친 일'));
  assert.equal(missed.playerHeard?.day, dayOf(), '브리핑으로 읽은 일은 들은 일이 된다');
  assert.equal(ownNews.playerHeard, undefined);
}

// 58. 이야기 삽화: say·choose에 그림 이름을 넘기면 그 말이 떠 있는 동안만 그림이 붙는다 (ui/storyArt.ts)
{
  while (dialogOpen()) dialogKey('Escape') || dialogKey('Enter');
  for (const id of ['iron-hand-flesh', 'iron-hand-iron', 'iron-hand-blade', 'iron-hand-revert'] as const) {
    assert.ok(storyArtUrl(id), `${id} 그림 파일이 art/story에 있어야 함`);
  }
  say('나레이션', '그림 하나', undefined, 'iron-hand-flesh');
  say('나레이션', '그림 없음');
  choose('그림 둘', [{ label: '본다' }], '나레이션', 'iron-hand-iron');
  assert.equal(frontArt(), 'iron-hand-flesh');
  dialogKey('Enter');
  assert.equal(frontArt(), undefined, '그림을 넘기지 않은 말에는 그림이 없다');
  dialogKey('Enter');
  assert.equal(frontArt(), 'iron-hand-iron');
  dialogKey('Enter');
  assert.equal(dialogOpen(), false);
  assert.equal(frontArt(), undefined);
}

// 58b. 4장(코드 ch5) 첫머리는 클라라가 뒤틀리고 오른팔에 묶이는 그림 넷을 차례로 보여 준다
{
  initVillage();
  for (let guard = 0; dialogOpen() && guard < 50; guard++) dialogKey('Enter');
  const { chapter5 } = await import('../src/game/prologue/ch5');
  const order = ['clara-twist-glow', 'clara-twist-beast', 'clara-bind-chains', 'clara-bind-arm'] as const;
  for (const id of order) assert.ok(storyArtUrl(id), `${id} 그림 파일이 art/story에 있어야 함`);
  const keepArm = { arm: P.arm, body: JSON.parse(JSON.stringify(P.body)) as typeof P.body, foes: G.foes };
  chapter5('클라라');
  const seen: string[] = [];
  for (let guard = 0; dialogOpen() && guard < 20 && seen.length < order.length; guard++) {
    const art = frontArt();
    if (art && seen.at(-1) !== art) seen.push(art);
    if (seen.length < order.length) dialogKey('Enter');
  }
  assert.deepEqual(seen, [...order]);
  // 남은 말과 마지막 선택지(무너진 틈으로 달린다 → 탈출 전투)를 넘기고, 열린 전투는 닫는다.
  // 선택지 위의 Escape는 아무것도 하지 않고 true를 돌려주므로 Enter만, 개수를 제한해 누른다
  for (let guard = 0; dialogOpen() && guard < 10; guard++) dialogKey('Enter');
  if (CB) endCombat('flee');
  for (let guard = 0; dialogOpen() && guard < 10; guard++) dialogKey('Enter');
  assert.ok(!CB, '탈출 전투가 닫혀야 함');
  assert.ok(!dialogOpen(), '4장 첫머리 대화가 정리되어야 함');
  [P.arm, P.body, G.foes] = [keepArm.arm, keepArm.body, keepArm.foes];
  P.story = 'free';
}

// 59. 철의 기사 셋째 시간은 손 그림 넷을 사람 손 → 1단계 쇠 손 → 3단계 칼날 → 2단계 되돌리기 → 사람 손 순서로 보여 준다
{
  initVillage();
  while (dialogOpen()) dialogKey('Escape') || dialogKey('Enter');
  const { setupPrologue, knightOf } = await import('../src/game/prologue/ch4');
  const { chapter3, ch3Talk } = await import('../src/game/prologue/ch3');
  setupPrologue();
  chapter3();
  const arts: string[] = [];
  const drain = () => {
    for (let guard = 0; dialogOpen() && guard < 200; guard++) {
      const art = frontArt();
      if (art && arts.at(-1) !== art) arts.push(art);
      dialogKey('Enter');
    }
  };
  drain();
  const knight = knightOf()!;
  for (let period = 0; period < 2; period++) {
    ch3Talk(knight);
    drain();
  }
  arts.length = 0;
  ch3Talk(knight); // 셋째 시간
  drain();
  assert.deepEqual(arts, ['iron-hand-flesh', 'iron-hand-iron', 'iron-hand-blade', 'iron-hand-revert', 'iron-hand-flesh']);
  P.story = 'free';
}

// 60. 집 안 난동·돌손 소문은 그 집 식구를 빼고 문 밖 이웃에게만 처음 들어가며 연대기 줄과 이어진다.
//     들을 이웃이 없으면 집 번호를 붙인 공용 소문(rumors)으로 남는다
{
  // 60a. 집 안 난동 (tradeEconomy.ts handleBreakdown)
  initVillage();
  G.foes = [];
  P.gone = true;
  for (const n of G.npcs) n.trauma = 0;
  const home = houses.find((h) => h !== P.home && !h.visitor && family(h).filter((m) => m.job !== '아이' && !m.outsider).length >= 2)!;
  const [rampager, kin] = family(home).filter((m) => m.job !== '아이' && !m.outsider);
  const neighbor = G.npcs.find((n) => n.home !== home && n.home !== P.home && n.job !== '아이')!;
  const [ox, oy] = outsideOf(home);
  for (const n of G.npcs) {
    if (n !== rampager && n !== kin) [n.x, n.y] = [0, 0];
  }
  [rampager.x, rampager.y] = home.floors[0];
  [kin.x, kin.y] = home.floors[1] ?? home.floors[0];
  [neighbor.x, neighbor.y] = [ox, oy];
  neighbor.key = null;
  let d = dayOf() + 1;
  crisis(rampager);
  while (breakdownOf({ ...rampager, trauma: 100 } as typeof rampager, d) !== 'tantrum') d++;
  G.mins += (d - dayOf()) * 1440;
  rampager.trauma = 100;
  crisis(rampager);
  G.rumorFeed = [];
  stepHomeBreakdowns(d);
  const rampageChron = G.chronicle.findLast((e) => e.kind === 'rampage' && e.who.includes(rampager.id))!;
  const rampageRumor = G.rumorFeed.find((r) => r.t.includes(`${rampager.name}네 집에서 밤새 뭐가 깨지는 소리가 났대`))!;
  assert.ok(rampageChron, '집 안 난동 연대기가 남아야 함');
  assert.ok(rampageRumor, '문 밖에 깨어 있는 이웃이 있으면 집 안 난동 소문이 생겨야 함');
  assert.equal(rampageRumor.chronicleId, rampageChron.id, '집 안 난동 소문에 연대기 chronicleId가 붙어야 함');
  assert.ok(rampageRumor.heardBy.includes(neighbor.id), '문 밖 이웃이 처음 소문을 들어야 함');
  assert.ok(family(home).every((m) => !rampageRumor.heardBy.includes(m.id)), '그 집 식구는 첫 귀에 들지 않아야 함');

  // 문 밖에 들을 이웃이 없으면 처음 들은 사람 없이 집 번호를 붙인 공용 소문으로 남긴다
  G.rumorFeed = [];
  rumors.length = 0;
  [neighbor.x, neighbor.y] = [0, 0];
  rampager.trauma = 100;
  crisis(rampager);
  d += 1;
  crisis(rampager);
  while (breakdownOf({ ...rampager, trauma: 100 } as typeof rampager, d) !== 'tantrum') d++;
  G.mins += (d - dayOf()) * 1440;
  stepHomeBreakdowns(d);
  const lonelyRampage = G.rumorFeed.find((r) => r.t.includes('밤새 뭐가 깨지는 소리가'));
  assert.ok(lonelyRampage, '문 밖 이웃이 없어도 집 안 난동은 공용 소문으로 남아야 함');
  assert.equal(lonelyRampage.heardBy.length, 0, '문 밖 이웃이 없으면 처음 들은 사람이 없어야 함');
  assert.equal(lonelyRampage.houseIdx, B.indexOf(home), '공용 소문에도 그 집 번호가 붙어 식구가 남 일처럼 꺼내지 않아야 함');
  assert.ok(rumors.some((r) => r.t.includes('밤새 뭐가 깨지는 소리가') && r.houseIdx === B.indexOf(home)), '공용 소문 목록(rumors)에 들어가야 함');

  // 60b. 돌손 (economy.ts finishTransform)
  initVillage();
  G.foes = [];
  P.gone = true;
  const stonerHome = houses.find((h) => h !== P.home && !h.visitor && family(h).some((m) => m.job !== '아이' && m.job !== '강꾼'))!;
  const stoner = family(stonerHome).find((m) => m.job !== '아이' && m.job !== '강꾼')!;
  const stoneNeighbor = G.npcs.find((n) => n.home !== stonerHome && n.home !== P.home && n.job !== '아이')!;
  const [sx, sy] = outsideOf(stonerHome);
  for (const n of G.npcs) {
    if (n.home !== stonerHome) [n.x, n.y] = [0, 0];
  }
  [stoneNeighbor.x, stoneNeighbor.y] = [sx, sy];
  stoneNeighbor.key = null;
  G.rumorFeed = [];
  stoner.transforming = { until: G.mins, fail: false, isEarth: true };
  finishTransform(stoner);
  const stoneChron = G.chronicle.findLast((e) => e.kind === 'stoneHand' && e.who.includes(stoner.id))!;
  const stoneRumor = G.rumorFeed.find((r) => r.t.includes('손을 돌로 굳혔어'))!;
  assert.ok(stoneChron, '돌손 연대기가 남아야 함');
  assert.ok(stoneRumor, '문 밖 이웃이 있으면 돌손 소문이 생겨야 함');
  assert.equal(stoneRumor.chronicleId, stoneChron.id, '돌손 소문에 연대기 chronicleId가 붙어야 함');
  assert.ok(stoneRumor.heardBy.includes(stoneNeighbor.id), '문 밖 이웃이 돌손 소문을 처음 들어야 함');
  assert.ok(family(stonerHome).every((m) => !stoneRumor.heardBy.includes(m.id)), '돌손 집 식구는 첫 귀에 들지 않아야 함');

  // 돌손도 문 밖 이웃이 없으면 집 번호를 붙인 공용 소문으로 남긴다
  const nextHome = houses.find((h) => h !== P.home && h !== stonerHome && !h.visitor && family(h).some((m) => m.job !== '아이' && m.job !== '강꾼'))!;
  const stoner2 = family(nextHome).find((m) => m.job !== '아이' && m.job !== '강꾼')!;
  for (const n of G.npcs) {
    if (n.home !== nextHome) [n.x, n.y] = [0, 0];
  }
  G.rumorFeed = [];
  stoner2.transforming = { until: G.mins, fail: false, isEarth: true };
  finishTransform(stoner2);
  const lonelyStone = G.rumorFeed.find((r) => r.t.includes('손을 돌로 굳혔어'));
  assert.ok(lonelyStone, '문 밖 이웃이 없어도 돌손은 공용 소문으로 남아야 함');
  assert.equal(lonelyStone.heardBy.length, 0, '문 밖 이웃이 없으면 돌손 소문을 처음 들은 사람이 없어야 함');
  assert.equal(lonelyStone.houseIdx, B.indexOf(nextHome), '돌손 공용 소문에도 그 집 번호가 붙어야 함');
}

// 61. 마을 공용 소문(rumor)이 연대기 줄(chronicleId)과 이어져 피드·fallback 어느 쪽으로 들어도 playerHeard가 남는다
{
  initVillage();
  G.foes = [];
  P.gone = false;
  P.story = 'free';
  const teller = G.npcs.find((n) => n.home !== P.home && n.job !== '아이')!;
  const other = G.npcs.find((n) => n.home !== P.home && n.home !== teller.home && n.job !== '아이')!;
  const otherHome = B.indexOf(other.home);

  // ① 피드에 남은 공용 소문을 들으면 그 연대기 줄에 playerHeard가 남는다
  G.rumorFeed = [];
  rumors.length = 0;
  const c1 = addChronicle({ kind: 'test61', text: '61 피드 공용 소문 사건', who: [other.id], houses: [otherHome], witnessed: false });
  rumor('61 피드에 남은 공용 소문', otherHome, c1.id);
  const sel1 = globalRumorSelection(rumors.at(-1)!);
  assert.ok(sel1.feed && sel1.feed.chronicleId === c1.id, '피드 항목에 chronicleId가 붙어야 함');
  notePlayerHeard(sel1, teller);
  assert.deepEqual(c1.playerHeard, { day: dayOf(), from: teller.id }, '피드 공용 소문을 들으면 연대기 줄에 playerHeard가 남아야 함');

  // ② 피드에서 밀려나 fallback으로 들어도 playerHeard가 남고, 이미 있으면 덮어쓰지 않는다
  const c2 = addChronicle({ kind: 'test61', text: '61 폴백 공용 소문 사건', who: [other.id], houses: [otherHome], witnessed: false });
  rumor('61 피드에서 밀려날 공용 소문', otherHome, c2.id);
  const savedRumor = rumors.at(-1)!;
  assert.equal(savedRumor.chronicleId, c2.id, '공용 목록 항목에도 chronicleId가 남아야 함');
  G.rumorFeed = []; // 피드에서 밀려난 상태
  const sel2 = globalRumorSelection(savedRumor);
  assert.ok(sel2.fallback && !sel2.feed, '피드에서 밀려나면 fallback으로 가야 함');
  notePlayerHeard(sel2, teller);
  assert.deepEqual(c2.playerHeard, { day: dayOf(), from: teller.id }, 'fallback 공용 소문을 들어도 연대기 줄에 playerHeard가 남아야 함');
  notePlayerHeard(sel2); // 두 번째 들어도 기존 playerHeard를 덮어쓰지 않음
  assert.deepEqual(c2.playerHeard, { day: dayOf(), from: teller.id }, '이미 있는 playerHeard는 덮어쓰지 않아야 함');

  // ③ chronicleId 없는 공용 소문은 예전처럼 아무 연대기 줄도 건드리지 않는다
  const c3 = addChronicle({ kind: 'test61', text: '61 연결 없는 사건', who: [other.id], houses: [otherHome], witnessed: false });
  rumor('61 연결 없는 공용 소문', otherHome);
  notePlayerHeard(globalRumorSelection(rumors.at(-1)!), teller);
  assert.equal(c3.playerHeard, undefined, 'chronicleId 없는 공용 소문은 연대기 줄을 건드리지 않아야 함');

  // ④ 옛 저장 꼴(chronicleId 없는 rumors)을 불러와도 깨지지 않는다
  saveGame();
  const raw = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  raw.rumors = [{ t: '옛 저장 공용 소문', day: dayOf() }];
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(raw));
  loadGame();
  assert.equal(rumors.length, 1);
  assert.equal(rumors[0].t, '옛 저장 공용 소문');
  assert.equal(rumors[0].chronicleId, undefined);
  notePlayerHeard(globalRumorSelection(rumors[0]));
}

// 62. 새 3장(코드 4장, prologue/ch4.ts) 소문·기록창 튜토리얼: 뜨는 지점 · 끝 판정 · 건너뛰기 · 옛 저장 호환
{
  const clearDialogs = () => {
    for (let i = 0; i < 60 && dialogOpen(); i++) {
      const labels = frontChoiceLabels();
      if (!labels.length) { dialogKey('Enter'); continue; }
      const idx = labels.findIndex((l) => l === '다 봤다' || l === '“불” 병' || l === '“알 수 없음” 병');
      if (idx >= 4) { dialogKey('5'); dialogKey(String(idx - 3)); }
      else dialogKey(String(idx >= 0 ? idx + 1 : 1));
    }
    assert.equal(dialogOpen(), false, '이전 테스트의 대화창이 정리되어야 함');
  };
  clearDialogs();
  const runCh4JudgmentToGold = () => {
    initVillage();
    setupPrologue();
    G.foes = [];
    logLines.length = 0;
    rumors.length = 0;
    G.rumorFeed = [];
    G.mins = JDAY * 1440 + 10 * 60 + 40;
    runJudgment(JDAY, 10 * 60 + 40);
    assert.equal(dialogOpen(), true, '10:40 주인공 심판 선택지가 열려야 함');
    drainDialog('1'); // 머리카락을 바꾼다
    G.mins = JDAY * 1440 + 10 * 60 + 56;
    runJudgment(JDAY, 10 * 60 + 56);
  };

  // ① 뜨는 지점 + 구경꾼 소문 발화 우선 + 소문 적재 + 기록창 [소문] 전환으로 끝 판정
  runCh4JudgmentToGold();
  assert.equal(P.registered, true, '프롤로그 심판은 금광인으로 등록되어야 함');
  const goldRumor = logLines.find((l) => l.kind === 'rumor' && l.t.includes(P.name));
  assert.ok(goldRumor, '심판 직후 들은 소문이 기록창 rumor로 남아야 함');
  assert.equal(dialogOpen(), true, '심판 직후 소문 대화창이 떠야 함');
  assert.notEqual(frontSpeakerName(), '나레이션', '나레이션보다 먼저 구경꾼이 소문을 말해야 함');
  assert.equal(frontText(), rumors.at(-1)!.t, '구경꾼 대사는 기존 소문 문장 그대로여야 함');
  dialogKey('Enter'); // 구경꾼 대사 닫기
  assert.equal(frontSpeakerName(), '나레이션', '구경꾼 대사 바로 뒤에 안내 나레이션이 이어져야 함');
  assert.ok(frontText().includes('방금 들은 수군거림'), '안내 나레이션이 나와야 함');
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  assert.equal(frontChoiceLabels().length, 2, '튜토리얼 진행/건너뛰기 선택지 둘이 떠야 함');
  drainDialog('1'); // 기록창에서 찾아본다
  assert.equal(P.ch4RumorTut, 'active', '진행을 고르면 튜토리얼이 활성 상태가 되어야 함');
  assert.ok(objectiveJournal().main.title.includes('소문'), '[목표]에 소문 확인 안내가 떠야 함');

  openLog();
  setLogFilter('rumor');
  assert.equal(P.ch4RumorTut, 'done', '기록창에서 [소문] 필터를 누르면 튜토리얼이 끝나야 함');
  assert.equal(dialogOpen(), true, '완료 직후 짧은 마무리 나레이션이 떠야 함');
  drainDialog();
  closePanel();
  assert.equal(objectiveJournal().main.title, '집으로 돌아가기', '튜토리얼이 끝나면 원래 [목표]로 돌아가야 함');

  // ② 건너뛰기 경로 (두 번째 플레이)
  runCh4JudgmentToGold();
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  drainDialog('2'); // 건너뛴다
  assert.equal(P.ch4RumorTut, 'done', '건너뛰기를 고르면 바로 완료 상태가 되어야 함');
  assert.equal(objectiveJournal().main.title, '집으로 돌아가기');

  // ③ 옛 저장 불러오기 — 심판 뒤(ch4RumorTut 없음)에서도 막히지 않고 19:00 밤 장면으로 이어진다
  saveGame();
  const rawAfter = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  delete rawAfter.P.ch4RumorTut;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(rawAfter));
  loadGame();
  assert.equal(P.story, 'ch4');
  assert.equal(P.registered, true);
  assert.equal(P.ch4RumorTut, undefined, '옛 저장에는 ch4RumorTut 필드가 없어야 함');
  assert.equal(objectiveJournal().main.title, '집으로 돌아가기', '옛 저장 심판 뒤에는 막히지 않고 집으로 돌아가기가 떠야 함');
  goldNight();
  assert.equal(dialogOpen(), true, '옛 저장에서 19:00 밤 장면이 정상 시작되어야 함');
  drainDialog('1');

  // ④ 옛 저장 불러오기 — 심판 전(ch4RumorTut 없음)에서 불러와도 10:56 심판 뒤 튜토리얼이 정상 뜬다
  initVillage();
  setupPrologue();
  G.foes = [];
  G.mins = JDAY * 1440 + 10 * 60;
  saveGame();
  const rawBefore = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  delete rawBefore.P.ch4RumorTut;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(rawBefore));
  loadGame();
  G.mins = JDAY * 1440 + 10 * 60 + 40;
  runJudgment(JDAY, 10 * 60 + 40);
  drainDialog('1');
  G.mins = JDAY * 1440 + 10 * 60 + 56;
  runJudgment(JDAY, 10 * 60 + 56);
  assert.equal(dialogOpen(), true, '심판 전 옛 저장에서도 심판 뒤 튜토리얼이 정상 떠야 함');
  drainDialog('2');
  // ⑤ 구경꾼(speaker)이 없을 때는 나레이션부터 바로 뜬다
  initVillage();
  setupPrologue();
  G.foes = [];
  const fOnly = friendOf();
  const kOnly = knightOf();
  G.npcs = G.npcs.filter((n) => n.home === P.home || n === fOnly || n === kOnly);
  G.mins = JDAY * 1440 + 10 * 60 + 40;
  runJudgment(JDAY, 10 * 60 + 40);
  drainDialog('1');
  G.mins = JDAY * 1440 + 10 * 60 + 56;
  runJudgment(JDAY, 10 * 60 + 56);
  assert.equal(frontSpeakerName(), '나레이션', '구경꾼이 없으면 소문 발화를 건너뛰고 나레이션이 바로 떠야 함');
  drainDialog('2');
}

// 63. twistNpc isTantrum 갈래 소문은 집·여관 어디서 뒤틀려도 당사자 집 번호가 붙어 식구가 남의 소문처럼 꺼내지 않는다
{
  for (const reason of ['tantrumHome', 'tantrum'] as const) {
    initVillage();
    G.foes = [];
    P.gone = false;
    const h = houses.find((b) => b !== P.home && !b.visitor && family(b).filter((m) => m.job !== '아이' && !m.outsider).length >= 2)!;
    const [victim, kin] = family(h).filter((m) => m.job !== '아이' && !m.outsider);
    const outsider = G.npcs.find((n) => n.home !== h && n.home !== P.home && n.job !== '아이')!;
    const hIdx = B.indexOf(h);
    G.rumorFeed = [];
    rumors.length = 0;
    G.chronicle = [];
    G.chronicleArchive = [];
  G.chronicleArchive = [];
    twistNpc(victim, reason);
    const latestRumor = rumors.at(-1)!;
    const latestFeed = G.rumorFeed.at(-1)!;
    assert.ok(latestRumor && latestFeed, `${reason} 난동 뒤틀림 소문이 남아야 함`);
    assert.equal(latestRumor.houseIdx, hIdx, `${reason} 난동 뒤틀림 공용 소문에 당사자 집 번호가 붙어야 함`);
    assert.equal(latestFeed.houseIdx, hIdx, `${reason} 난동 뒤틀림 피드 소문에도 당사자 집 번호가 붙어야 함`);
    assert.equal(rumorForNpc(kin), null, `${reason} 난동 뒤틀림 소문을 그 집 식구가 남의 소문처럼 꺼내지 않아야 함`);
    // 엿듣기 경로에서도 제 집 소문은 말하지 않는다
    [kin.x, kin.y] = [P.x, P.y];
    assert.equal(overhearRumor(latestFeed, kin, outsider), false, `${reason} 난동 뒤틀림 소문을 그 집 식구가 엿듣기로도 말하지 않아야 함`);
    assert.ok(rumorForNpc(outsider)?.text.includes(victim.name), `${reason} 난동 뒤틀림 소문은 다른 집 주민이 꺼낼 수 있어야 함`);
  }
}

// 64. 새 2장(코드 3장, prologue/ch3.ts) 인물 고르기·인물 카드 튜토리얼:
//     쉬는 시간 트리거 · 반 친구 카드로 완료(철의 기사/주인공 제외) · 건너뛰기 · 둘째 시간 미차단 · 학교 중 저장/불러오기 · 옛 저장 호환
{
  const drainCh3IntroToBreak = () => {
    initVillage();
    setupPrologue();
    G.foes = [];
    chapter3();
    // 교실은 워프 실내 방이다: 철의 기사와 반 친구 모두 교실 안에 서고, 반 친구끼리 한 칸에 겹치지 않는다
    const inSchool = (x: number, y: number) => school.floors.some(([fx, fy]) => fx === x && fy === y);
    assert.ok(inSchool(knightOf()!.x, knightOf()!.y), `철의 기사가 교실 안에 서야 함 (${knightOf()!.x},${knightOf()!.y})`);
    assert.ok(G.students.every((s) => inSchool(s.x, s.y)), '반 친구가 모두 교실 안에 앉아야 함');
    assert.equal(new Set(G.students.map((s) => `${s.x},${s.y}`)).size, G.students.length, '반 친구가 한 칸에 겹쳐 앉지 않아야 함');
    assert.ok(!G.students.some((s) => s.x === knightOf()!.x && s.y === knightOf()!.y), '철의 기사 자리에 학생이 앉지 않아야 함');
    for (let i = 0; i < 40 && dialogOpen(); i++) dialogKey('Enter');
    assert.equal(dialogOpen(), false);
    const knight = knightOf()!;
    ch3Talk(knight); // 첫째 시간 시작
    for (let i = 0; i < 30 && dialogOpen() && !frontChoiceLabels().some((l) => l.includes('열어 본다')); i++) {
      dialogKey('Enter');
    }
    assert.equal(dialogOpen(), true, '첫째 시간 뒤 쉬는 시간에 인물 카드 튜토리얼 선택지가 떠야 함');
    assert.equal(frontChoiceLabels().length, 2, '인물 카드 튜토리얼 진행/건너뛰기 선택지 둘이 떠야 함');
  };

  // ① 뜨는 지점 + 철의 기사/주인공 카드는 무시 + 반 친구(클라라) 카드로 완료
  drainCh3IntroToBreak();
  drainDialog('1'); // 열어 본다
  assert.equal(ch3CardTutActive(), true, '진행을 고르면 인물 카드 튜토리얼이 활성 상태가 되어야 함');
  assert.ok(objectiveJournal().main.title.includes('인물 카드'), '[목표]에 인물 카드 보기 안내가 떠야 함');

  openRecord(knightOf()!);
  assert.equal(ch3CardTutActive(), true, '철의 기사 카드로는 튜토리얼이 끝나지 않아야 함');
  closeRecord();

  openStats();
  assert.equal(ch3CardTutActive(), true, '주인공 자신(내 정보) 카드로는 튜토리얼이 끝나지 않아야 함');
  closePanel();

  openRecord(friendOf()!);
  assert.equal(ch3CardTutActive(), false, '반 친구(클라라) 카드를 열면 튜토리얼이 끝나야 함');
  assert.equal(dialogOpen(), true, '완료 직후 마무리 나레이션이 떠야 함');
  drainDialog();
  closeRecord();
  assert.equal(objectiveJournal().main.title, '수업 이어 가기', '완료 후 원래 [목표]로 돌아와야 함');

  // ② 건너뛰기 경로 (쉬는 시간 선택지 + 시작 메뉴 skipChapter3)
  drainCh3IntroToBreak();
  drainDialog('2'); // 건너뛴다
  assert.equal(ch3CardTutActive(), false, '건너뛰기를 고르면 바로 끝나야 함');
  assert.equal(objectiveJournal().main.title, '수업 이어 가기');

  initVillage();
  setupPrologue();
  skipChapter3();
  assert.equal(ch3CardTutActive(), false);
  assert.equal(P.story, 'ch4');

  // ③ 끝내지 않고 철의 기사에게 말을 걸어도 둘째 시간으로 진행되며 튜토리얼이 정리된다
  drainCh3IntroToBreak();
  drainDialog('1'); // 열어 본다
  assert.equal(ch3CardTutActive(), true);
  ch3Talk(knightOf()!);
  assert.equal(ch3CardTutActive(), false, '둘째 시간에 들어가면 진행 중이던 튜토리얼이 정리되어야 함');
  assert.equal(dialogOpen(), true, '둘째 시간 대화가 열려야 함');
  assert.ok(frontText().includes('둘째 시간'), '둘째 시간으로 바로 넘어가야 함');
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  // 견본 병("불", "알 수 없음")을 보고 닫기
  for (let i = 0; i < 40 && dialogOpen(); i++) {
    const labels = frontChoiceLabels();
    if (!labels.length) { dialogKey('Enter'); continue; }
    const idx = labels.findIndex((l) => l === '다 봤다' || l === '“불” 병' || l === '“알 수 없음” 병');
    if (idx >= 4) { dialogKey('5'); dialogKey(String(idx - 3)); }
    else dialogKey(String(idx >= 0 ? idx + 1 : 1));
  }
  assert.equal(dialogOpen(), false);

  // ④ 학교 도중 저장·불러오기 뒤에도 상태가 유지된다 (활성 유지 → 다른 반 친구 카드로 완료 / 완료 유지)
  drainCh3IntroToBreak();
  drainDialog('1'); // 열어 본다 (active)
  saveGame();
  initVillage(); // 메모리 초기화
  loadGame();
  assert.equal(P.story, 'ch3');
  assert.equal(ch3CardTutActive(), true, '활성 상태에서 저장했다 불러와도 유지되어야 함');
  assert.ok(objectiveJournal().main.title.includes('인물 카드'));
  const classmate = G.students[1] ?? friendOf()!;
  openRecord(classmate);
  assert.equal(ch3CardTutActive(), false, '불러온 뒤 반 친구 카드를 열어도 완료되어야 함');
  drainDialog();
  closeRecord();
  saveGame();
  loadGame();
  assert.equal(ch3CardTutActive(), false, '완료 후 저장했다 불러와도 다시 켜지지 않아야 함');

  // ⑤ 옛 저장(school.cardTut 없음) 불러오기: 깨지지 않고 둘째 시간 진행이 막히지 않는다
  drainCh3IntroToBreak();
  drainDialog('1');
  saveGame();
  const oldBreakSave = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  delete oldBreakSave.school.cardTut;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(oldBreakSave));
  loadGame();
  assert.equal(P.story, 'ch3');
  assert.equal(ch3CardTutActive(), false);
  ch3Talk(knightOf()!);
  assert.ok(frontText().includes('둘째 시간'), '옛 저장에서 쉬는 시간 불러오기 뒤에도 둘째 시간이 정상 시작되어야 함');
  for (let i = 0; i < 40 && dialogOpen(); i++) {
    const labels = frontChoiceLabels();
    if (!labels.length) { dialogKey('Enter'); continue; }
    const idx = labels.findIndex((l) => l === '다 봤다' || l === '“불” 병' || l === '“알 수 없음” 병');
    if (idx >= 4) { dialogKey('5'); dialogKey(String(idx - 3)); }
    else dialogKey(String(idx >= 0 ? idx + 1 : 1));
  }
  assert.equal(dialogOpen(), false);
}

// 65. 새 5장(코드 6장, prologue/ch6.ts) ① 날씨·계절 · ② 인연 튜토리얼:
//     둘째 날 아침 트리거 · 날씨 운 무관 완료 · 방문 뒤 1회 인연 튜토리얼 · 말 걸기 후 카드/[내 정보] 완료 · 건너뛰기 · 본편 정리 · 저장/옛 저장 호환
{
  const resetCh6Test = () => {
    seedEvents(412);
    G.cmDay = -1;
    G.cmStage = 0;
    G.claraDay = -1;
    G.claraStage = 0;
    G.scholarStage = 0;
    G.scholarId = -1;
    G.scholarDay = -1;
    G.paused = false;
    G.dead = false;
    initVillage();
    G.foes = [];
    startChapter6();
    assert.equal(P.ch6Ambush, 'due', '5장을 시작하면 첫날 도적이 기다린다');
    P.ch6Ambush = 'done'; // 도적 장면은 아래 66번에서 따로 본다
    for (let i = 0; i < 40 && dialogOpen(); i++) dialogKey('Enter');
    assert.equal(dialogOpen(), false);
  };

  // ① 날씨·계절: "5장 농사부터"(startChapter6) 직후 첫날에는 안 뜨고 둘째 날 아침 06:02에 뜬다
  resetCh6Test();
  const day1 = dayOf();
  hiddenLifeTurn(day1, 6 * 60 + 2);
  assert.equal(dialogOpen(), false, '첫날 아침에는 날씨·계절 튜토리얼이 뜨지 않아야 함');

  // 둘째 날 06:00 정각에는 잠 기상을 끊지 않도록 안 뜨고, 06:02에 뜬다
  G.mins = (day1 + 1) * 1440 + 6 * 60;
  G.weather = '맑음';
  hiddenLifeTurn(day1 + 1, 6 * 60);
  assert.equal(dialogOpen(), false, '둘째 날 06:00 정각에는 뜨지 않아야 함');
  G.mins = (day1 + 1) * 1440 + 6 * 60 + 2;
  hiddenLifeTurn(day1 + 1, 6 * 60 + 2);
  assert.equal(dialogOpen(), true, '둘째 날 아침 06:02에 날씨·계절 튜토리얼이 떠야 함');
  assert.ok(frontText().includes('맑음'), '오늘 날씨를 읽어 안내에 넣어야 함');
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  drainDialog('1'); // 밭에서 해 본다
  assert.equal(P.ch6WeatherTut, 'active');
  assert.ok(objectiveJournal().main.title.includes('날씨'), '[목표]에 날씨·밭일 안내가 떠야 함');

  // 맑은 날 밭일 1회(괭이질) 완료 → 완료 나레이션 + 원래 [목표] 복귀
  const [fx, fy] = homePlot;
  const fCell = I(fx, fy);
  farmSoil[fCell] = BARE;
  P.x = fx;
  P.y = fy - 1;
  P.facing = [0, 1];
  P.hand = P.inv.findIndex((s) => s.id === 'hoe');
  assert.ok(P.hand >= 0);
  workFarm(P, fCell);
  farmWork.until = 0;
  farmWorkTick();
  assert.equal(P.ch6WeatherTut, 'done', '맑은 날 밭일 1회를 마치면 완료되어야 함');
  assert.equal(dialogOpen(), true, '완료 뒤 마무리 나레이션이 떠야 함');
  drainDialog();
  assert.equal(objectiveJournal().main.title, '스무 살이 될 때까지 버티기');

  // 비 오는 날: 이미 젖은 고랑을 물뿌리개로 짚어 확인해도 날씨 운에 묶이지 않고 완료된다
  resetCh6Test();
  const rainDay = dayOf() + 1;
  G.mins = rainDay * 1440 + 6 * 60 + 2;
  G.weather = '비';
  hiddenLifeTurn(rainDay, 6 * 60 + 2);
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  drainDialog('1');
  const [rx, ry] = homePlot;
  const rCell = I(rx, ry);
  farmSoil[rCell] = WATERED;
  P.x = rx;
  P.y = ry - 1;
  P.facing = [0, 1];
  P.hand = P.inv.findIndex((s) => s.id === 'wateringCan');
  workFarm(P, rCell);
  assert.equal(P.ch6WeatherTut, 'done', '비 오는 날 이미 젖은 고랑 확인으로도 완료되어야 함');
  drainDialog();

  // ② 인연: 클라라의 반 친구가 찾아와 동료가 된 뒤 1회 발동 → 말 걸기 전엔 안 끝남 → 말 걸기로 인연 오름 → 카드 또는 [인연] 창으로 완료
  // 숨은 날 처음 집 밖에 나서면 반 친구가 찾아온다. 곁에 닿으면 묻고, 고른 번호(pick)로 대답한다
  const visitTexts: string[] = [];
  const friendVisit = (pick: string) => {
    const d = dayOf();
    G.mins = d * 1440 + 8 * 60;
    [P.x, P.y] = outdoorSpotNear(P.home.door[0], P.home.door[1]);
    classmateTurn(d, 8 * 60);
    const mate = classmateFriend()!;
    assert.ok(mate && mate.plead, '클라라의 반 친구가 찾아와야 함');
    mate.x = P.x + 1;
    mate.y = P.y;
    classmateTurn(d, 8 * 60 + 2);
    for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
    dialogKey(pick);
    visitTexts.length = 0;
    // 동료가 된 자리에서 떠돌이 학자가 엿듣고 말을 건다 (2026-12-17): 학자의 선택지는 [가져오겠다]로 넘긴다
    for (let i = 0; i < 40 && dialogOpen() && !frontText().includes('인연'); i++) {
      visitTexts.push(frontText());
      dialogKey(frontChoiceLabels().length ? '1' : 'Enter');
    }
    return mate;
  };
  resetCh6Test();
  P.ch6WeatherTut = 'done';
  friendVisit('3'); // 대답하지 않는다
  assert.equal(dialogOpen(), true, '방문 선택지 바로 뒤에 인연 튜토리얼이 이어져야 함');
  assert.ok(frontText().includes('인연'), '방문 뒤 인연 튜토리얼 나레이션이 떠야 함');
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  assert.equal(frontChoiceLabels().length, 2);
  drainDialog('1'); // 확인해 본다
  assert.equal(P.ch6BondTut, 'talk');

  // 튜토리얼이 인연을 직접 올리지 않으며, 말 걸기 전에는 카드/[내 정보]로 끝나지 않는다
  const villager = G.npcs.find((n) => n.job === '농부' && n.home !== P.home && !n.watch && !n.roadRole)!;
  villager.home.hunger = 0;
  villager.home.noStone = false;
  const bondBefore = villager.bond ?? 0;
  villager.met = true;
  openRecord(villager);
  assert.equal(P.ch6BondTut, 'talk', '말 걸기 전에는 인물 카드로 인연 튜토리얼이 끝나지 않아야 함');
  closeRecord();
  openSocial();
  assert.equal(P.ch6BondTut, 'talk', '말 걸기 전에는 [인연] 창으로도 끝나지 않아야 함');
  closePanel();
  assert.equal(villager.bond ?? 0, bondBefore, '튜토리얼이 주민 인연을 직접 올리지 않아야 함');
  // 마을 일로 저절로 오른 인연(말 걸기가 아님)은 확인 단계로 넘기지 않는다
  const bystander = G.npcs.find((n) => n !== villager && n.home !== P.home && !n.watch)!;
  addBond(bystander, 5);
  assert.equal(P.ch6BondTut, 'talk', '말 걸기가 아닌 인연 상승으로는 확인 단계로 넘어가지 않아야 함');

  // 주민에게 말을 걸어 기존 대화가 인연을 올리면 'check'로 넘어간다
  const closeTalkMenu = () => {
    for (let i = 0; i < 40 && dialogOpen(); i++) {
      const labels = frontChoiceLabels();
      if (!labels.length) { dialogKey('Enter'); continue; }
      const q = labels.findIndex((l) => l.includes('그만') || l === '돌아간다');
      if (q >= 4) { dialogKey('5'); continue; }
      dialogKey(String(q >= 0 ? q + 1 : labels.length));
    }
    assert.equal(dialogOpen(), false, '대화 선택지가 닫혀야 함');
  };
  [P.x, P.y] = [villager.x, villager.y - 1];
  P.facing = [0, 1];
  villager.key = 'noon';
  G.sel = null;
  talk();
  assert.equal(villager.bond, bondBefore + 2, '기존 말 걸기가 인연을 올려야 함');
  assert.equal(P.ch6BondTut, 'check', '인연이 오르면 확인 단계로 넘어가야 함');
  closeTalkMenu();
  // 반 친구가 찾아온 자리에서 학자를 만나 학자 목표가 메인이 되므로, 튜토리얼은 서브 목표(ch6-tut)에 뜬다 (2026-12-17)
  { const j = objectiveJournal(); assert.ok([j.main, ...j.side].some((g) => g.title.includes('인연 확인')), '[목표]에 인연 확인 안내'); }

  // 저장·불러오기 뒤에도 'check' 상태가 유지되고, 이후 카드 열기로 완료된다
  saveGame();
  initVillage();
  loadGame();
  assert.equal(P.ch6BondTut, 'check', '저장·불러오기 뒤에도 인연 튜토리얼 상태가 유지되어야 함');
  const loadedVillager = G.npcs.find((n) => n.id === villager.id)!;
  openRecord(loadedVillager);
  assert.equal(P.ch6BondTut, 'done', '인연 상승 뒤 상대 인물 카드를 열면 완료되어야 함');
  drainDialog();
  closeRecord();

  // 완료 후 저장·불러오기, 그리고 이튿날 동료가 다시 붙어도 튜토리얼이 두 번 뜨지 않는다
  saveGame();
  loadGame();
  assert.equal(P.ch6BondTut, 'done');
  G.mins = (dayOf() + 1) * 1440 + 7 * 60;
  classmateTurn(dayOf(), 7 * 60);
  assert.equal(dialogOpen(), false);
  assert.equal(P.ch6BondTut, 'done');

  // [모른다고 한다]를 골라도 동료가 되고 인연 튜토리얼이 1회 뜨며, [인연] 창으로 완료 가능
  resetCh6Test();
  P.ch6WeatherTut = 'done';
  friendVisit('1');
  assert.equal(dialogOpen(), true, '모른다고 해도 인연 튜토리얼이 떠야 함');
  assert.equal(G.claraStage, 2, '모른다고 해도 동료가 되어야 함');
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  drainDialog('1'); // talk 상태
  const v2 = G.npcs.find((n) => n.job === '농부' && n.home !== P.home && !n.watch && !n.roadRole)!;
  v2.home.hunger = 0;
  v2.home.noStone = false;
  [P.x, P.y] = [v2.x, v2.y - 1];
  P.facing = [0, 1];
  v2.key = 'noon';
  talk();
  closeTalkMenu();
  assert.equal(P.ch6BondTut, 'check');
  openSocial();
  assert.equal(P.ch6BondTut, 'done', '[인연] 창을 열어도 인연 튜토리얼이 완료되어야 함');
  drainDialog();
  closePanel();

  // 클라라의 반 친구(2026-12-17): 팔을 보여 주면 되돌릴 길을 찾는다고 말하고 동료가 된다 → 아침 7시~저녁 8시 뒤를 따른다 →
  // 숲의 왕이 쓰러진 다음 날 새벽 4시 뒤틀린 채 문을 두드린다 → 집에 숨긴다 (소문 없음, 집 안 빈 바닥, 먹이 주기)
  resetCh6Test();
  P.ch6WeatherTut = 'done';
  P.ch6BondTut = 'done';
  const clara = P.arm!.name;
  const mate = classmateFriend()!;
  assert.ok(mate, '반 친구가 정해져 있어야 함');
  assert.notEqual(mate, friendOf(), '클라라가 아닌 다른 반 친구');
  if (G.students.some((k) => k.gender === 'F' && k !== friendOf() && G.npcs.includes(k))) assert.equal(mate.gender, 'F', '여자아이가 있으면 여자아이가 온다');
  // 집 안에 있으면 오지 않는다
  const dv = dayOf();
  [P.x, P.y] = P.home.floors[0];
  classmateTurn(dv, 8 * 60);
  assert.equal(G.claraStage, 0, '집 안에 있으면 찾아오지 않는다');
  friendVisit('2'); // 오른팔을 보여 준다
  assert.equal(G.claraStage, 2, '팔을 보여 주면 동료가 된다');
  // 그 자리에서 떠돌이 학자가 둘의 이야기를 엿듣고 말을 걸어 숲의 왕의 핵 거래를 한다
  const overheard = scholarOf();
  assert.ok(overheard && cheb(overheard, P) <= 3, '학자가 주인공 곁에 나타난다');
  assert.equal(G.scholarStage, 2, '엿들은 학자와 바로 거래가 된다 (숲의 왕의 핵)');
  assert.ok(visitTexts.some((t) => t.includes('옆에서 들었다')), `학자가 엿들었다며 말을 건다 (${visitTexts.length}줄)`);
  assert.ok(visitTexts.some((t) => t.includes('숲의 왕')), '숲의 왕의 핵을 부탁한다');
  assert.ok(mate.follow && attitudeOf(mate) === '우호', '동료는 뒤를 따르고 우리 편이다');
  assert.equal(G.rumorFeed.some((r) => r.t.includes('머리끈')), false, '클라라의 비밀은 소문이 되지 않는다');
  // 저녁 8시에 집으로 돌아가고, 이튿날 아침 7시 곁으로 온다 (멀리 있어도)
  classmateTurn(dv, 20 * 60);
  assert.equal(mate.follow, false, '저녁 8시가 되면 집으로 돌아간다');
  mate.x = P.x + 40;
  G.mins = (dv + 1) * 1440 + 7 * 60;
  classmateTurn(dv + 1, 7 * 60);
  assert.ok(mate.follow && cheb(mate, P) <= 1, '이튿날 아침 곁에 붙는다');
  // 건물에 들어가면 곁으로 건너온다
  [P.x, P.y] = P.home.floors[0];
  classmateTurn(dv + 1, 9 * 60);
  assert.ok(cheb(mate, P) <= 1, '집 안으로도 따라 들어온다');
  // [오늘은 집에 가 있으라고 한다] → 그날은 따르지 않고, 이튿날 다시 온다
  const off = companionOptions(mate);
  assert.deepEqual(off.map((o) => o.label), ['오늘은 집에 가 있으라고 한다']);
  off[0].fn!();
  drainDialog();
  classmateTurn(dv + 1, 10 * 60);
  assert.equal(mate.follow, false, '떼어 놓은 날은 따르지 않는다');
  classmateTurn(dv + 2, 7 * 60);
  assert.equal(mate.follow, true, '이튿날은 다시 따른다');
  // 곁에 선 동료는 가만히 서 있는다: 숨어 지내는 주인공을 피하는 마을 사람처럼 비켜서지 않고(hidingTurn),
  // FOLLOW_SLACK칸 안이면 다시 걷지 않는다. 그보다 멀어지면 곁까지 걸어온다
  standStill: {
    [P.x, P.y] = P.home.door;
    const spot = [[P.x + 1, P.y + 1], [P.x - 1, P.y + 1], [P.x, P.y + 1]].find(([x, y]) => pass(x, y) && !indoor(x, y));
    if (!spot) break standStill;
    [mate.x, mate.y] = spot as [number, number];
    mate.path = [];
    const at = [mate.x, mate.y];
    for (let k = 0; k < 6; k++) {
      stepNpc(mate, 10);
      hidingTurn(10 * 60);
    }
    assert.deepEqual([mate.x, mate.y], at, '곁에 선 동료는 비켜서거나 들썩이지 않는다');
    const far = [P.x, P.y + FOLLOW_SLACK + 2];
    if (pass(far[0], far[1]) && !indoor(far[0], far[1])) {
      [mate.x, mate.y] = far as [number, number];
      for (let k = 0; k < 8 && cheb(mate, P) > 1; k++) stepNpc(mate, 10);
      assert.ok(cheb(mate, P) <= 1, `멀어진 동료는 곁까지 걸어온다 (거리 ${cheb(mate, P)})`);
    }
    break standStill;
  }
  // 싸움이 나면 곁의 동료가 우리 편 2번 칸으로 선다 (대치 전투 duelAlly)
  besideTest: {
    const foe: Foe = { kind: 'bear', name: '곰', x: P.x + 3, y: P.y, hp: 15, max: 15, armor: 1, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 8, color: [145, 95, 58], facing: [0, 1], desc: '' };
    const sides = combatSides([foe]);
    assert.ok(sides.allies.includes(mate), '동료는 싸움에 우리 편으로 낀다');
    if (sides.allies.length === 1) assert.equal(duelAlly(sides), mate, '혼자 곁에 있으면 대치 전투 2번 칸 동료');
    break besideTest;
  }
  // 숲의 왕이 쓰러지기 전에는 문을 두드리지 않는다
  classmateTurn(dv + 3, KNOCK_AT);
  assert.equal(G.cmStage, 0);
  G.forestKingDeadDay = dv + 2;
  [P.x, P.y] = P.home.floors[0];
  G.mins = (dv + 3) * 1440 + KNOCK_AT;
  classmateTurn(dv + 3, KNOCK_AT);
  assert.equal(G.cmStage, 1, '숲의 왕이 쓰러진 다음 날 새벽 문을 두드린다');
  assert.ok(!G.npcs.includes(mate), '반 친구는 뒤틀려 사람 목록에서 빠진다');
  const tw = G.foes.find((f) => f.classmate)!;
  assert.equal(tw.origin, mate.name);
  assert.equal(G.claraStage, 3, '동료는 끝난다');
  for (let i = 0; i < 20 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  assert.deepEqual(frontChoiceLabels(), ['집에 숨긴다', '죽이고 핵을 얻는다 (전투)', `“${mate.name}.” 이름을 부른다`, '아직 정하지 못한다']);
  dialogKey('1');
  drainDialog();
  assert.equal(G.cmStage, 2, '집에 숨겼다');
  assert.ok(tw.settled && tw.homeHidden && indoor(tw.x, tw.y), '집 안 바닥에 웅크린다');
  assert.equal(attitudeOf(tw), '중립');
  assert.equal(G.rumorFeed.some((r) => r.t.includes(mate.name)), false, '숨긴 일은 소문이 되지 않는다');
  // 곁에서 말을 걸면 작물을 먹인다 (하루 한 번)
  receive('basinRadish');
  const radish = countItem(P.inv, 'basinRadish');
  [P.x, P.y] = [tw.x + (epass(tw.x + 1, tw.y) ? 1 : -1), tw.y];
  P.facing = [tw.x - P.x, 0];
  assert.ok(classmateTalk(), '숨긴 아이 곁에서 말을 걸면 먹이 메뉴가 뜬다');
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  dialogKey(String(frontChoiceLabels().findIndex((l) => l.includes('분지무')) + 1));
  drainDialog();
  assert.equal(countItem(P.inv, 'basinRadish'), radish - 1, '작물 하나를 먹인다');
  assert.equal(tw.lastVisitMeal, dayOf());
  assert.equal(visitTexts.some((t) => t.includes('되돌릴 길')), true, '팔을 보여 주면 되돌릴 길을 찾는다고 말한다');
  void clara;
  G.foes = G.foes.filter((f) => !f.classmate);


  // 건너뛰기 · 미완료 상태 학자 미차단 · 본편(endPrologue) 전환 시 정리 · 옛 저장 호환
  resetCh6Test();
  const dSkip = dayOf() + 1;
  G.mins = dSkip * 1440 + 6 * 60 + 2;
  hiddenLifeTurn(dSkip, 6 * 60 + 2);
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  drainDialog('2'); // 날씨 튜토리얼 건너뛰기
  assert.equal(P.ch6WeatherTut, 'done');

  // 미완료 상태로 학자 조건 충족 시 막히지 않고 학자가 나타난다 + endPrologue 시 튜토리얼 정리
  P.ch6WeatherTut = 'active';
  P.ch6BondTut = 'talk';
  P.arm!.bites = 3;
  [P.x, P.y] = [180, 190]; // 성 밖 바깥 칸 근처
  scholarTurn(10 * 60);
  assert.equal(G.scholarStage, 1, '튜토리얼을 끝내지 않아도 학자 진행이 막히지 않아야 함');
  endPrologue();
  assert.equal(P.story, 'main');
  assert.equal(P.ch6WeatherTut, 'done', '5장이 끝나면 진행 중이던 날씨 튜토리얼이 정리되어야 함');
  assert.equal(P.ch6BondTut, 'done', '5장이 끝나면 진행 중이던 인연 튜토리얼이 정리되어야 함');
  drainDialog();

  // 옛 저장(ch6WeatherTut/ch6BondTut 없음) 불러오기: 둘째 날 이후에는 뒤늦게 다시 뜨지 않는다
  resetCh6Test();
  const lateDay = dayOf() + 2; // 셋째 날
  G.mins = lateDay * 1440 + 7 * 60;
  saveGame();
  const rawCh6Old = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  delete rawCh6Old.P.ch6WeatherTut;
  delete rawCh6Old.P.ch6BondTut;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(rawCh6Old));
  loadGame();
  assert.equal(P.ch6WeatherTut, undefined);
  assert.equal(P.ch6BondTut, undefined);
  hiddenLifeTurn(lateDay, 7 * 60);
  assert.equal(dialogOpen(), false, '옛 저장에서 둘째 날 이후로 불러와도 날씨 튜토리얼이 뒤늦게 뜨지 않아야 함');
  P.story = 'free';
}

// 66. 새 6장(코드 6장 전반, prologue/ch6.ts) 채집 → 장인에게 팔기 → 닢 → 장터 튜토리얼:
//     bites >= 1 트리거 · 순서대로 전이 · 순서 건너뛰기/꽃/저절로 생긴 아이템/주민 거래 무시 · 학자 [목표] 비가림 · 건너뛰기 · 본편 정리 · 저장/옛 저장 호환
{
  const resetGatherTest = () => {
    seedEvents(412);
    G.cmDay = -1;
    G.cmStage = 0;
    G.claraDay = -1;
    G.claraStage = 0;
    G.scholarStage = 0;
    G.scholarId = -1;
    G.scholarDay = -1;
    G.paused = false;
    G.dead = false;
    G.sleeping = false;
    initVillage();
    G.foes = [];
    startChapter6();
    P.ch6Ambush = 'done'; // 첫날 도적은 88번에서 따로 본다
    for (let i = 0; i < 40 && dialogOpen(); i++) dialogKey('Enter');
    assert.equal(dialogOpen(), false);
    P.ch6WeatherTut = 'done';
    P.ch6BondTut = 'done';
  };

  /** 메인 목표나 서브 목표 제목 가운데 하나에 들어 있나 (학자 목표가 함께 뜨면 튜토리얼은 서브 목표로 간다) */
  const inJournal = (word: string) => { const j = objectiveJournal(); return [j.main, ...j.side].some((g) => g.title.includes(word)); };

  // ① 뜨는 지점: bites === 0이나 잠자는 중에는 안 뜨고, bites >= 1 깨어 있는 턴에 1회 뜬다
  resetGatherTest();
  const curDay = dayOf();
  hiddenLifeTurn(curDay, 10 * 60);
  assert.equal(dialogOpen(), false, '오른팔이 살을 갉기 전(bites 0)에는 채집 튜토리얼이 뜨지 않아야 함');
  P.arm!.bites = 1;
  G.sleeping = true;
  hiddenLifeTurn(curDay, 10 * 60 + 2);
  assert.equal(dialogOpen(), false, '잠자는 중에는 채집 튜토리얼이 뜨지 않아야 함');
  G.sleeping = false;
  hiddenLifeTurn(curDay, 18 * 60);
  assert.equal(dialogOpen(), false, '가게·장인이 문을 닫은 저녁에는 채집 튜토리얼이 뜨지 않아야 함');
  hiddenLifeTurn(curDay, 10 * 60 + 4);
  assert.equal(dialogOpen(), true, 'bites >= 1이고 깨어 있을 때 채집 튜토리얼이 떠야 함');
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  assert.equal(frontChoiceLabels().length, 2);
  drainDialog('1'); // 해 본다
  assert.equal(P.ch6GatherTut, 'gather');
  assert.ok(inJournal('채집'), '[목표]에 채집 안내가 떠야 함');

  // ② 순서를 건너뛴 구매, 저절로 생긴 아이템, 꽃 꺾기, 주민 장터 거래로는 넘어가지 않는다
  G.money = 30;
  const openMarketBuy = () => {
    const merchant = G.npcs.find((n) => n.job === '상인') ?? G.npcs[0];
    openMerchantStore(merchant, false);
  };
  openMarketBuy();
  const preBuy = storeSnapshot().entries.find((e) => e.actionLabel === '사기' && e.maxQty >= 1)!;
  assert.ok(preBuy, '장터에 살 수 있는 품목이 있어야 함');
  executeEntryTrade(preBuy, 1);
  closeStore();
  assert.equal(P.ch6GatherTut, 'gather', '채집 전에 가게에서 사도 다음 단계로 넘어가지 않아야 함');

  addItem(P.inv, 'herbHenbane', 1);
  assert.equal(P.ch6GatherTut, 'gather', '저절로 생긴 아이템으로는 채집 단계가 넘어가지 않아야 함');

  const fl = FLOWER_NODES[0];
  [P.x, P.y] = [fl.x, fl.y + 1];
  P.facing = [0, -1];
  assert.equal(tryGather(P), true);
  farmWork.until = 0;
  gatherWorkTick();
  assert.equal(P.ch6GatherTut, 'gather', '팔지 않는 꽃을 꺾어서는 채집 단계가 넘어가지 않아야 함');

  const otherHouse = houses.find((h) => h !== P.home && !h.visitor && family(h).length > 0)!;
  otherHouse.money = 50;
  buyFoodAtMarket(otherHouse, family(otherHouse)[0]);
  assert.equal(P.ch6GatherTut, 'gather', '주민의 장터 거래로는 넘어가지 않아야 함');

  // ③ 1단계 채집 완료 (약초 맨손 채집) → 'sell'
  const hb = HERB_NODES[0];
  [P.x, P.y] = [hb.x, hb.y + 1];
  P.facing = [0, -1];
  P.stamina = 50;
  assert.equal(tryGather(P), true);
  farmWork.until = 0;
  gatherWorkTick();
  assert.equal(P.ch6GatherTut, 'sell', '약초 맨손 채집 완료 시 팔기 단계로 넘어가야 함');
  assert.ok(inJournal('팔기'));

  // 'sell' 단계에서 장터 구매를 먼저 해도 넘어가지 않는다
  openMarketBuy();
  const midBuy = storeSnapshot().entries.find((e) => e.actionLabel === '사기' && e.maxQty >= 1)!;
  executeEntryTrade(midBuy, 1);
  closeStore();
  assert.equal(P.ch6GatherTut, 'sell', '장인에게 팔기 전에 사도 완료되지 않아야 함');

  // 저장·불러오기 뒤에도 'sell' 상태가 유지되고 두 번 뜨지 않는다
  saveGame();
  initVillage();
  loadGame();
  assert.equal(P.ch6GatherTut, 'sell', '저장·불러오기 뒤에도 진행 단계가 유지되어야 함');
  hiddenLifeTurn(dayOf(), 10 * 60 + 6);
  assert.equal(dialogOpen(), false, '불러온 뒤 튜토리얼이 두 번 뜨지 않아야 함');

  // ④ 2단계 장인에게 팔기 완료 (의원에게 약초 판매) → 'buy'
  const doc = G.npcs.find((n) => n.job === '의원')!;
  doc.home.money = Math.max(doc.home.money, 50);
  const soldRes = sellGathered(P, doc, HERB_PRICES, '약초');
  assert.equal(soldRes.ok, true, '의원에게 약초를 팔 수 있어야 함');
  assert.equal(P.ch6GatherTut, 'buy', '장인에게 팔면 장터 구매 단계로 넘어가야 함');
  assert.ok(inJournal('사기'));

  // 'buy' 단계에서 주민 장터 구매로는 끝나지 않는다
  buyFoodAtMarket(otherHouse, family(otherHouse)[0]);
  assert.equal(P.ch6GatherTut, 'buy', '주민 거래로는 사기 단계가 끝나지 않아야 함');

  // 학자 목표(bites >= 1, 아직 학자를 못 만남)가 떠 있을 때는 학자 목표를 main에 유지하고 튜토리얼을 side에 함께 표시한다
  P.arm!.bites = 1;
  G.scholarStage = 0;
  const journalBoth = objectiveJournal();
  assert.ok(journalBoth.main.next.includes('성 밖'), '학자 목표가 main에서 가려지지 않아야 함');
  assert.ok(journalBoth.side.some((g) => g.id === 'ch6-tut' && g.title.includes('사기')), '튜토리얼은 보조 목표로 함께 보여야 함');

  // ⑤ 3단계 장터·가게에서 사기 완료 → 'done' + 마무리 나레이션
  openMarketBuy();
  const finalBuy = storeSnapshot().entries.find((e) => e.actionLabel === '사기' && e.maxQty >= 1)!;
  executeEntryTrade(finalBuy, 1);
  closeStore();
  assert.equal(P.ch6GatherTut, 'done', '장터·가게에서 사기를 마치면 튜토리얼이 끝나야 함');
  assert.equal(dialogOpen(), true, '완료 뒤 마무리 나레이션이 떠야 함');
  drainDialog();

  // 완료 후 저장·불러오기 뒤에도 두 번 뜨지 않는다
  saveGame();
  loadGame();
  assert.equal(P.ch6GatherTut, 'done');
  hiddenLifeTurn(dayOf(), 10 * 60 + 8);
  assert.equal(dialogOpen(), false);

  // ⑥ 건너뛰기 · 학자 진행 미차단 · 본편 전환 정리 · 옛 저장(필드 없음) 호환
  resetGatherTest();
  P.arm!.bites = 1;
  hiddenLifeTurn(dayOf(), 10 * 60);
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  drainDialog('2'); // 건너뛴다
  assert.equal(P.ch6GatherTut, 'done');

  resetGatherTest();
  P.ch6GatherTut = 'gather';
  P.arm!.bites = 3;
  [P.x, P.y] = [180, 190]; // 성 밖 바깥 칸
  scholarTurn(10 * 60);
  assert.equal(G.scholarStage, 1, '채집 튜토리얼을 끝내지 않아도 학자가 정상 등장해야 함');
  endPrologue();
  assert.equal(P.story, 'main');
  assert.equal(P.ch6GatherTut, 'done', '본편 전환 시 진행 중이던 채집 튜토리얼이 정리되어야 함');
  drainDialog();

  resetGatherTest();
  saveGame();
  const rawOld6 = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  delete rawOld6.P.ch6GatherTut;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(rawOld6));
  loadGame();
  assert.equal(P.ch6GatherTut, undefined, '옛 저장에는 ch6GatherTut 필드가 없어야 함');
  P.story = 'free';
}

// 67. 새 8장(코드 ch6, 약을 먹인 뒤) 아침 소문·꽃 선물·연대기 튜토리얼 + 첫 제작법 [제작] 안내
{
  const drainDialog = (pick?: string) => {
    for (let i = 0; i < 30 && dialogOpen(); i++) {
      dialogKey(frontChoiceLabels().length && pick ? pick : 'Enter');
    }
  };
  const pickChoiceContaining = (needle: string) => {
    for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
    const labels = frontChoiceLabels();
    const idx = labels.findIndex((l) => l.includes(needle));
    assert.ok(idx >= 0, `선택지 '${needle}'가 있어야 함 (실제: ${labels.join(' | ')})`);
    dialogKey(String(idx + 1));
  };
  const resetMindTest = (day = 15) => {
    seedEvents(412);
    initVillage();
    startChapter6();
    drainDialog();
    P.ch6WeatherTut = 'done';
    P.ch6BondTut = 'done';
    P.ch6GatherTut = 'done';
    P.ch6MindTut = undefined;
    P.potionDay = undefined;
    G.paused = false;
    G.sleeping = false;
    G.scholarStage = 4;
    G.mins = day * 1440 + 10 * 60;
    addItem(P.inv, MIND_POTION, 1);
    feedPotion();
    drainDialog();
  };

  // ① 약을 먹인 그날에는 뜨지 않고, 다음 날 18시에는 안 뜨며, 채집 튜토리얼 진행 중이면 기다린다
  resetMindTest(15);
  assert.equal(P.potionDay, 15, 'feedPotion에서 약을 먹인 날을 기록해야 함');
  assert.equal(P.arm?.potion, true);
  hiddenLifeTurn(15, 10 * 60 + 2);
  assert.equal(dialogOpen(), false, '약을 먹인 그날에는 8장 튜토리얼이 뜨지 않아야 함');

  // 다음 날 18시에는 뜨지 않는다
  G.mins = 16 * 1440 + 18 * 60;
  hiddenLifeTurn(16, 18 * 60);
  assert.equal(dialogOpen(), false, '18시에는 8장 튜토리얼이 뜨지 않아야 함');

  // 다음 날 낮이지만 6장 채집 튜토리얼이 진행 중이면 뜨지 않는다
  G.mins = 16 * 1440 + 10 * 60;
  P.ch6GatherTut = 'gather';
  hiddenLifeTurn(16, 10 * 60);
  assert.equal(dialogOpen(), false, '6장 채집 튜토리얼 진행 중에는 8장 튜토리얼이 뜨지 않아야 함');

  // 채집 튜토리얼이 끝난 뒤 다음 날 낮에 뜬다 + 건너뛰기
  P.ch6GatherTut = 'done';
  hiddenLifeTurn(16, 10 * 60 + 2);
  assert.equal(dialogOpen(), true, '다음 날 낮에는 8장 튜토리얼이 떠야 함');
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  assert.equal(frontChoiceLabels().length, 2);
  drainDialog('2'); // 건너뛴다
  assert.equal(P.ch6MindTut?.done, true, '건너뛰면 done이어야 함');

  // ② 해 본다 → 학자 목표(과자 굽기)와 함께 보조 목표('ch6-tut')로 표시 + 순서 A (연대기 → 선물 → 엿듣기)
  resetMindTest(15);
  G.mins = 16 * 1440 + 10 * 60;
  hiddenLifeTurn(16, 10 * 60);
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  drainDialog('1'); // 해 본다
  assert.ok(P.ch6MindTut && !P.ch6MindTut.done);
  const jMind0 = objectiveJournal();
  assert.ok(jMind0.side.some((g) => g.id === 'ch6-tut' && g.next.includes('소문') && g.next.includes('꽃 선물') && g.next.includes('연대기')), '학자 목표가 있을 때 보조 목표에 남은 행동 셋이 표시되어야 함');

  // ③-1 연대기 열기 (openChronicle)
  openChronicle();
  assert.equal(P.ch6MindTut?.chronicle, true, 'openChronicle로 연대기 단계가 표시되어야 함');
  assert.equal(P.ch6MindTut?.done, undefined, '하나만 해서는 끝나지 않아야 함');
  closePanel();
  const jMind1 = objectiveJournal();
  assert.ok(jMind1.side.some((g) => g.id === 'ch6-tut' && !g.next.includes('연대기')), '끝낸 연대기는 남은 일에서 빠져야 함');

  // ③-2 가을에는 꽃이 아닌 선물로는 ②가 표시되지 않고, 꽃 선물이어야 표시된다
  const friend = G.npcs.find((n) => n.job !== '경비병' && n.job !== '경비대장' && n.home !== parentsH && !n.watch && !n.outsider && n.job !== '현자')!;
  friend.met = true;
  friend.bond = 20;
  [P.x, P.y] = [TX, TY];
  [friend.x, friend.y] = [TX + 1, TY];
  P.facing = [1, 0];
  addItem(P.inv, 'bread', 1);
  addItem(P.inv, 'flowerCornflower', 1);
  P.giftLog = {};
  talk();
  pickChoiceContaining('선물한다');
  pickChoiceContaining('빵');
  drainDialog();
  assert.equal(P.ch6MindTut?.flower, undefined, '가을에는 꽃이 아닌 선물로 ②가 완료되지 않아야 함');

  P.giftLog = {};
  talk();
  pickChoiceContaining('선물한다');
  pickChoiceContaining('수레국화');
  drainDialog();
  assert.equal(P.ch6MindTut?.flower, true, '꽃을 선물하면 ②가 완료되어야 함');
  assert.equal(P.ch6MindTut?.done, undefined, '둘만 해서는 끝나지 않아야 함');

  // ③-3 엿듣기(overhearRumor)로 ① 완료 → 셋 다 완료되어 done + 마무리 나레이션
  const listener = G.npcs.find((n) => n !== friend && n.home !== friend.home && n.home !== parentsH && !n.outsider)!;
  [listener.x, listener.y] = [TX + 2, TY];
  const r67 = emitWitnessedRumor({ x: TX, y: TY, topic: 'quarrel', t: '장터에서 큰 소리가 났대.' });
  assert.equal(overhearRumor(r67, friend, listener), true);
  assert.equal(P.ch6MindTut?.gossip, true, '엿듣기로 소문 단계가 완료되어야 함');
  assert.equal(P.ch6MindTut?.done, true, '세 행동을 모두 마치면 done이어야 함');
  assert.equal(dialogOpen(), true, '세 행동을 모두 마치면 마무리 나레이션이 떠야 함');
  drainDialog();

  // ③ 순서 B: 겨울 예외(아무 선물이나 허용) + 엿듣기 먼저 + switchGrimTab('chronicle')
  resetMindTest(34); // 겨울 5일 (seasonOf(34) === '겨울')
  assert.equal(seasonOf(35), '겨울');
  G.mins = 35 * 1440 + 8 * 60;
  hiddenLifeTurn(35, 8 * 60);
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  drainDialog('1');

  // 엿듣기로 ① 완료 (ch6에서는 villageLifeStarted()가 false라 stepNpcCare 아침 한마디가 돌지 않음)
  const speaker = G.npcs.find((n) => n.job !== '경비병' && n.job !== '경비대장' && n.home !== parentsH && !n.watch && !n.outsider && n.job !== '현자')!;
  const listener2 = G.npcs.find((n) => n !== speaker && n.home !== speaker.home && n.home !== parentsH && !n.outsider)!;
  speaker.met = true;
  speaker.bond = 20;
  [P.x, P.y] = [TX, TY];
  [speaker.x, speaker.y] = [TX + 1, TY];
  [listener2.x, listener2.y] = [TX + 2, TY];
  P.facing = [1, 0];
  const r67b = emitWitnessedRumor({ x: TX, y: TY, topic: 'quarrel', t: '겨울 장터에서 말다툼이 있었대.' });
  assert.equal(overhearRumor(r67b, speaker, listener2), true);
  assert.equal(P.ch6MindTut?.gossip, true, '엿듣기로 소문 단계가 완료되어야 함');

  // 겨울에는 꽃이 아닌 선물(빵)도 ②로 인정
  addItem(P.inv, 'bread', 1);
  P.giftLog = {};
  talk();
  pickChoiceContaining('선물한다');
  pickChoiceContaining('빵');
  drainDialog();
  assert.equal(P.ch6MindTut?.flower, true, '겨울에는 꽃이 아닌 선물도 ②로 인정되어야 함');

  // switchGrimTab('chronicle')로 ③ 완료 → done
  switchGrimTab('chronicle');
  assert.equal(P.ch6MindTut?.chronicle, true, 'switchGrimTab(chronicle)에서도 ③이 표시되어야 함');
  assert.equal(P.ch6MindTut?.done, true, '겨울 순서 B에서도 셋 다 마치면 done이어야 함');
  closePanel();
  drainDialog();

  // ④ 본편 전환 시 미완료 상태 정리 + 옛 저장(새 필드 없음) 호환
  resetMindTest(15);
  P.ch6MindTut = { gossip: true };
  endPrologue();
  assert.equal(P.ch6MindTut?.done, true, '본편 전환 시 진행 중이던 8장 튜토리얼이 done으로 정리되어야 함');
  drainDialog();

  resetMindTest(15);
  saveGame();
  const rawOld8 = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  delete rawOld8.P.potionDay;
  delete rawOld8.P.ch6MindTut;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(rawOld8));
  loadGame();
  assert.equal(P.potionDay, undefined, '옛 저장에는 potionDay가 없어야 함');
  assert.equal(P.ch6MindTut, undefined, '옛 저장에는 ch6MindTut이 없어야 함');

  // ⑤ 덤: 본편에서 첫 제작법을 배울 때만 [제작] 안내 로그가 나오고, 두 번째에는 나오지 않는다
  P.story = 'main';
  P.knownRecipes = [];
  G.money = 200;
  const carp = G.npcs.find((n) => recipesTaughtBy(n.job).length >= 2)!;
  assert.ok(carp, '제작법을 2개 이상 가르치는 목수가 있어야 함');
  [P.x, P.y] = [TX, TY];
  [carp.x, carp.y] = [TX + 1, TY];
  P.facing = [1, 0];
  const craftHintCount = () => logLines.filter((l) => l.t.includes('[제작]') && l.t.includes('[C]')).length;
  const beforeCraftHints = craftHintCount();
  talk();
  pickChoiceContaining('제작법을 배운다');
  dialogKey('1');
  drainDialog();
  assert.equal(P.knownRecipes.length, 1, '첫 제작법을 배웠어야 함');
  assert.equal(craftHintCount(), beforeCraftHints + 1, '첫 제작법을 배울 때 [제작] 안내가 한 줄 나와야 함');

  talk();
  pickChoiceContaining('제작법을 배운다');
  dialogKey('1');
  drainDialog();
  assert.equal(P.knownRecipes.length, 2, '두 번째 제작법을 배웠어야 함');
  assert.equal(craftHintCount(), beforeCraftHints + 1, '두 번째 제작법을 배울 때는 [제작] 안내가 다시 나오지 않아야 함');

  P.story = 'free';
}

// 68. 새 7장(코드 ch6 후반, 숲의 왕 첫 대치) 대치 전투 본격 튜토리얼
{
  const drainDialog = (pick?: string) => {
    for (let i = 0; i < 30 && dialogOpen(); i++) {
      dialogKey(frontChoiceLabels().length && pick ? pick : 'Enter');
    }
  };
  const resetDuelTutTest = (scholarStage = 2) => {
    seedEvents(412);
    initVillage();
    startChapter6();
    drainDialog();
    P.ch6WeatherTut = 'done';
    P.ch6BondTut = 'done';
    P.ch6GatherTut = 'done';
    P.ch6DuelTut = undefined;
    G.paused = false;
    G.sleeping = false;
    G.scholarStage = scholarStage;
    G.forestKingDeadDay = -99;
    G.foes = G.foes.filter((f) => !f.forestKing);
    ensureForestKing();
    const fk = forestKingOf()!;
    [P.x, P.y] = [fk.x, fk.y - 1];
    return fk;
  };
  const captureDuel = () => {
    const cap: { opts?: DuelOptions; done?: (b: DuelBattle) => void } = {};
    setDuelView((o, _w, done) => {
      cap.opts = o;
      cap.done = done;
      return { destroy() {} };
    });
    return cap;
  };

  // ① scholarStage !== 2이거나 다른 적(곰)이면 안내 없이 바로 대치 화면이 열린다
  const fkNotReady = resetDuelTutTest(1);
  const cap1 = captureDuel();
  startCombat([fkNotReady], '선제공격');
  assert.equal(dialogOpen(), false, 'scholarStage가 2가 아니면 7장 안내가 뜨지 않아야 함');
  assert.equal(duelOpen(), true, '바로 대치 전투가 열려야 함');
  const b1 = newBattle(cap1.opts!);
  b1.over = 'fled';
  cap1.done!(b1);

  resetDuelTutTest(2);
  const bear68 = makeBear(TX, TY);
  G.foes.push(bear68);
  [P.x, P.y] = [TX, TY - 1];
  const capBear = captureDuel();
  startCombat([bear68], '선제공격');
  assert.equal(dialogOpen(), false, '다른 적(곰)에게는 7장 안내가 뜨지 않아야 함');
  assert.equal(duelOpen(), true);
  const bBear = newBattle(capBear.opts!);
  bBear.over = 'fled';
  capBear.done!(bBear);

  // ② ch6 + scholarStage 2 + 숲의 왕 첫 대치 → 안내 뜸, '바로 싸운다' → 'done'
  const fkSkip = resetDuelTutTest(2);
  const capSkip = captureDuel();
  startCombat([fkSkip], '선제공격');
  assert.equal(dialogOpen(), true, '숲의 왕 첫 대치에서 안내 대화창이 떠야 함');
  assert.equal(duelOpen(), false, '대치 화면은 안내가 끝날 때까지 열리지 않아야 함');
  assert.equal(G.paused, true, '안내 동안 세계가 멈춰 있어야 함');
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  assert.equal(frontChoiceLabels().length, 2);
  drainDialog('2'); // 바로 싸운다
  assert.equal(P.ch6DuelTut, 'done', '바로 싸운다를 고르면 done이어야 함');
  assert.equal(duelOpen(), true, '선택 뒤 곧장 대치 화면이 열려야 함');
  assert.equal(G.paused, true, '안내를 닫고 열린 대치 화면 동안에도 세계가 멈춰 있어야 함 (choice.ts close가 G.paused를 푼 뒤 콜백을 부름)');
  const bSkip = newBattle(capSkip.opts!);
  bSkip.over = 'fled';
  capSkip.done!(bSkip);

  // ③ '요령을 떠올린다' → 4줄 안내 뒤 열림 → 기본 공격(몸통)만 쓴 판은 'active' 유지
  const fkLearn = resetDuelTutTest(2);
  const capBasic = captureDuel();
  startCombat([fkLearn], '선제공격');
  for (let i = 0; i < 10 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  dialogKey('1'); // 요령을 떠올린다
  assert.equal(P.ch6DuelTut, 'active');
  assert.equal(duelOpen(), false, '4줄 안내가 끝날 때까지 대치 화면이 열리지 않아야 함');
  drainDialog('1'); // 4줄 나레이션 + [임시] 맞선다
  assert.equal(duelOpen(), true, '안내가 끝나면 대치 화면이 열려야 함');
  assert.equal(G.paused, true, '4줄 안내 뒤 열린 대치 화면 동안에도 세계가 멈춰 있어야 함');
  const jDuel = objectiveJournal();
  assert.ok(jDuel.side.some((g) => g.id === 'ch6-tut' && g.title.includes('숲의 왕')), '학자 목표가 있을 때 보조 목표에 7장 튜토리얼이 보여야 함');

  const bBasic = newBattle(capBasic.opts!);
  // 기본 공격(몸통)만 실행하고 도주
  bBasic.heroSlots = ['hero', null, null, null];
  bBasic.foeSlots = [0, null, null, null];
  bBasic.order = ['hero', 'king'];
  battleAct(bBasic, 'slash', 'torso');
  bBasic.over = 'fled';
  capBasic.done!(bBasic);
  assert.equal(P.ch6DuelTut, 'active', '기본 공격(몸통)만 쓴 판이면 active로 남아야 함');

  // ④ 두 번째 대치에서는 안내가 다시 뜨지 않고, ①~④ 중 하나를 쓰면 'done' + 로그 1줄
  [P.x, P.y] = [fkLearn.x, fkLearn.y - 1];
  const capSecond = captureDuel();
  startCombat([fkLearn], '선제공격');
  assert.equal(dialogOpen(), false, '두 번째 대치에서는 안내가 다시 뜨지 않아야 함');
  assert.equal(duelOpen(), true);
  const beforeDuelLogs = logLines.filter((l) => l.t.includes('실전에 써 보았다')).length;
  const bSecond = newBattle(capSecond.opts!);
  bSecond.heroSlots = ['hero', null, null, null];
  bSecond.foeSlots = [0, null, null, null];
  bSecond.order = ['hero', 'king'];
  bSecond.rng = 0;
  battleAct(bSecond, 'jetSlam'); // ① 부위 노리기 (머리)
  bSecond.over = 'fled';
  capSecond.done!(bSecond);
  assert.equal(P.ch6DuelTut, 'done', '부위 노리기를 쓴 판이 끝나면 done이어야 함');
  assert.equal(logLines.filter((l) => l.t.includes('실전에 써 보았다')).length, beforeDuelLogs + 1, '완료 로그가 한 줄 남아야 함');

  // 오른팔 기술(④), 긴장 다루기(②), 몸 바꾸기(③)도 각각 완료 판정이 되는지 확인
  for (const actId of ['jetShot', 'breathe', 'harden'] as const) {
    const fkCase = resetDuelTutTest(2);
    P.ch6DuelTut = 'active';
    const capCase = captureDuel();
    startCombat([fkCase], '선제공격');
    const bCase = newBattle(capCase.opts!);
    bCase.order = ['hero', 'king'];
    battleAct(bCase, actId, 'torso');
    bCase.over = 'fled';
    capCase.done!(bCase);
    assert.equal(P.ch6DuelTut, 'done', `${actId}를 쓴 판이 끝나면 done이어야 함`);
  }

  // ⑤ 본편 전환 정리 + 옛 저장(ch6DuelTut 없음) 호환
  resetDuelTutTest(2);
  P.ch6DuelTut = 'active';
  endPrologue();
  assert.equal(P.ch6DuelTut, 'done', '본편 전환 시 진행 중이던 7장 튜토리얼이 done으로 정리되어야 함');
  drainDialog();

  resetDuelTutTest(2);
  saveGame();
  const rawOld7 = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  delete rawOld7.P.ch6DuelTut;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(rawOld7));
  loadGame();
  assert.equal(P.ch6DuelTut, undefined, '옛 저장에는 ch6DuelTut 필드가 없어야 함');

  setDuelView(null);
  P.story = 'free';
}

// 69. 새 1장(코드 ch2, 16세 골목 싸움) 대치 전투 전환 · 기본 안내 · 5라운드 버팀 · 회상 무흔적
{
  const drainDialog = (pick?: string) => {
    for (let i = 0; i < 30 && dialogOpen(); i++) {
      dialogKey(frontChoiceLabels().length && pick ? pick : 'Enter');
    }
  };
  const captureDuel = () => {
    const cap: { opts?: DuelOptions; done?: (b: DuelBattle) => void; extra?: { foeCast?: string; packCasts?: (string | undefined)[] } } = {};
    setDuelView((o, _w, done, extra) => {
      cap.opts = o;
      cap.done = done;
      cap.extra = extra;
      return { destroy() {} };
    });
    return cap;
  };

  // ① 안내 보기 → 대치 전투 시작 · 옵션·스킬 확인 · 5라운드 버팀 · 끝 카드 제목 · 사내 곁 여행자 · 회상 무흔적
  seedEvents(412);
  initVillage();
  const snapBefore = {
    body: structuredClone(P.body),
    stamina: P.stamina,
    stress: P.stress,
    inv: structuredClone(P.inv),
    money: G.money,
    mins: G.mins,
  };
  let ch2Done = false;
  const cap1 = captureDuel();
  chapter2(() => { ch2Done = true; });
  assert.equal(dialogOpen(), true);
  // 안내 보기 선택지까지 진행
  for (let i = 0; i < 15 && dialogOpen() && !frontChoiceLabels().length; i++) {
    assert.notEqual(frontSpeakerName(), '조작', '기존 say(조작)은 없어야 함');
    dialogKey('Enter');
  }
  assert.equal(frontChoiceLabels().length, 2, '안내 보기 / 바로 싸우기 두 선택지가 있어야 함');
  dialogKey('1'); // 안내 보기
  for (let i = 0; i < 15 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  dialogKey('1'); // 달려든다
  assert.equal(CB, null, '새 1장 골목 싸움은 지도 전투가 아니라 대치 전투여야 함');
  assert.equal(duelOpen(), true, '대치 전투 화면이 열려야 함');
  assert.equal(G.paused, true, '대치 화면이 열린 동안 세계가 멈춰 있어야 함');

  // 옵션·스킬·그림 검증
  assert.equal(cap1.opts?.fighter, 'alleyYouth');
  assert.equal(cap1.opts?.harden, undefined, '16세 주인공은 몸 바꾸기(harden)가 없어야 함');
  assert.equal(cap1.opts?.armHunger, null, '16세 주인공은 오른팔이 없어야 함');
  assert.equal(cap1.opts?.noParley, true);
  assert.equal(cap1.opts?.surviveRounds, 5);
  assert.equal(cap1.opts?.pack?.length, 1, '낯선 사내 둘(1번+2번 칸)이 서야 함');
  assert.equal(cap1.extra?.foeCast, 'scout-m-01');
  assert.equal(cap1.extra?.packCasts?.[0], 'scout-m-02');

  const b1 = newBattle(cap1.opts!);
  assert.equal(b1.parley, undefined, '항복·뇌물·호소 갈래가 꺼져 있어야 함');
  assert.equal(b1.arm, null);
  const acts1 = battleActions(b1);
  const actIds = new Set(acts1.map((a) => a.id));
  const actNames = new Set(acts1.map((a) => a.name));
  assert.ok(actNames.has('주먹질') && actNames.has('돌 던지기') && actNames.has('숨 고르기') && actNames.has('도망치기'), '네 기본 행동이 모두 있어야 함');
  assert.ok(!actIds.has('harden') && !actIds.has('jetDash') && !actIds.has('bribeSilver') && !actIds.has('appeal'), '금지 행동이 나오면 안 됨');

  // 5라운드 버팀 종료 확인 (숨 고르기 반복, 체력 유지해 5라운드 끝까지 도달)
  let guardLoops = 0;
  while (!b1.over && guardLoops++ < 20) {
    b1.hero.parts.torso.hp = b1.hero.parts.torso.max;
    b1.hero.parts.head.hp = b1.hero.parts.head.max;
    battleAct(b1, 'breathe');
  }
  assert.equal(b1.over, 'calm', '5라운드 버팀 완료 시 판이 끝나야 함');
  assert.equal(b1.survived, true, 'surviveRounds로 끝난 판은 survived 표시가 있어야 함');
  const endCopy = battleEndCopy(b1, b1.over!, true);
  assert.ok(endCopy.title.includes('버텨 냈다'), `버팀 끝 카드 제목이어야 함 (실제: ${endCopy.title})`);
  assert.ok(!endCopy.title.includes('싸움을 멈췄다'), 'calm 기본 제목이 나오면 안 됨');

  const beforeFirstLogs = logLines.filter((l) => l.t.includes('첫 대치 전투')).length;
  cap1.done!(b1);
  assert.equal(duelOpen(), false);
  assert.equal(logLines.filter((l) => l.t.includes('첫 대치 전투')).length, beforeFirstLogs + 1, '첫 행동 완료 로그가 남아야 함');
  assert.ok(G.foes.some((f) => f.name === '낯선 사내'), '끝난 뒤에도 사내들이 G.foes에 남아 있어야 함');
  assert.ok(G.foes.some((f) => f.name === '여행자'), 'knife()가 사내 곁에 여행자를 세워야 함');
  drainDialog('1');
  assert.equal(ch2Done, true, '이야기가 끝나고 onDone2가 불려야 함');
  assert.equal(P.sawPilgrim, true);

  // 회상 무흔적 확인 (giveBack 뒤 모든 상태가 시작 전과 동일)
  assert.deepEqual(P.body, snapBefore.body, '회상 뒤 몸 상태가 시작 전과 같아야 함');
  assert.equal(P.stamina, snapBefore.stamina, '회상 뒤 기력이 시작 전과 같아야 함');
  assert.equal(P.stress, snapBefore.stress, '회상 뒤 긴장이 시작 전과 같아야 함');
  assert.deepEqual(P.inv, snapBefore.inv, '회상 뒤 소지품이 시작 전과 같아야 함');
  assert.equal(G.money, snapBefore.money, '회상 뒤 소지금이 시작 전과 같아야 함');
  assert.equal(G.mins, snapBefore.mins, '회상 뒤 세계 시각이 시작 전과 같아야 함');

  // ② 바로 싸우기 + 쓰러짐(lose) → die() 미호출, after2('down') 선택지
  seedEvents(412);
  initVillage();
  const capDown = captureDuel();
  chapter2(() => {});
  for (let i = 0; i < 15 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  dialogKey('2'); // 바로 싸우기
  assert.equal(duelOpen(), true);
  const bDown = newBattle(capDown.opts!);
  bDown.over = 'lose';
  capDown.done!(bDown);
  assert.equal(G.dead, false, 'noDeath 판에서 쓰러져도 죽지 않아야 함');
  assert.ok(frontChoiceLabels().includes('침을 뱉는다'), '쓰러짐 시 after2(down) 선택지가 떠야 함');
  drainDialog('1');

  // ③ 도주(fled) → after2('flee')
  seedEvents(412);
  initVillage();
  const capFlee = captureDuel();
  chapter2(() => {});
  for (let i = 0; i < 15 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  dialogKey('2');
  const bFlee = newBattle(capFlee.opts!);
  bFlee.over = 'fled';
  capFlee.done!(bFlee);
  assert.ok(frontText().includes('골목 어귀까지 달렸다'), '도주 시 after2(flee) 갈래로 이어져야 함');
  drainDialog('1');

  // ④ 다른 대본 전투는 여전히 지도 전투(CB)로 열린다
  seedEvents(412);
  initVillage();
  const bearScript = makeBear(TX, TY);
  G.foes.push(bearScript);
  [P.x, P.y] = [TX, TY - 1];
  startCombat([bearScript], '대본', { noDeath: true });
  assert.ok(CB && !duelOpen(), '다른 대본 전투는 지도 전투 그대로 열려야 함');
  endCombat();

  setDuelView(null);
  P.story = 'free';
}

// 70. 말 걸기가 제 기억을 말한다 (6단계 보이게 하기, units/dialogue.ts memoryLine)
//     오늘 첫 말 걸기에만 가장 큰 기억을 꺼내고, 남과 얽힌 일은 들은 일이 되며, 비밀 가진 사람이 끼면 말하지 않는다
{
  initVillage();
  G.foes = [];
  G.secrets = [];
  G.mystery = null;
  P.gone = false;
  P.story = 'free';
  P.bondTalk = {};
  const speaker = G.npcs.find((n) => n.home !== P.home && n.job !== '아이' && n.job !== '학생')!;
  const foe = G.npcs.find((n) => n.home !== P.home && n.home !== speaker.home && n.job !== '아이')!;
  const fight = addChronicle({ kind: 'brawl', text: '70 장터 몸싸움', who: [speaker.id, foe.id], houses: [B.indexOf(speaker.home), B.indexOf(foe.home)], witnessed: false });
  speaker.thoughts = addThought([], { targetId: foe.id, kind: 'brawl', strength: -80, day: dayOf(), expires: dayOf() + 8, causeId: fight.id });

  // ① 오늘 첫 말 걸기: 상대 이름과 맞는 조사로 제 일을 말하고, 그 몸싸움은 들은 일이 된다
  const said = memoryLine(speaker);
  assert.ok(said?.includes(`${J(foe.name, '과', '와')} 주먹다짐`), `기억을 말해야 함: ${said}`);
  assert.deepEqual(fight.playerHeard, { day: dayOf(), from: speaker.id }, '말한 일은 들은 일로 남아야 함');

  // ② 같은 날 다시 말을 걸면(인연이 이미 쌓였으면) 평소 말로 돌아간다
  P.bondTalk[speaker.id] = dayOf();
  assert.equal(memoryLine(speaker), undefined, '같은 날 두 번째부터는 기억을 꺼내지 않음');
  P.bondTalk = {};

  // ③ 주인공과 얽힌 기억이면 주인공에게 하는 말이고, 연대기 줄은 건드리지 않는다
  const quiet = G.npcs.find((n) => n.home !== P.home && n !== speaker && n !== foe && n.job !== '아이' && n.job !== '학생')!;
  const withPlayer = addChronicle({ kind: 'brawl', text: '70 주인공과 몸싸움', who: [quiet.id], houses: [B.indexOf(quiet.home)], witnessed: false });
  quiet.thoughts = addThought([], { targetId: PLAYER_ID, kind: 'brawl', strength: -80, day: dayOf(), expires: dayOf() + 8, causeId: withPlayer.id });
  assert.ok(memoryLine(quiet)?.includes('너랑은 길게 할 말'), '주인공에게 하는 말');
  assert.equal(withPlayer.playerHeard, undefined);

  // ④ 상대가 비밀을 가진 사람이면 그 기억은 꺼내지 않는다 (체크리스트 4)
  const fight2 = addChronicle({ kind: 'brawl', text: '70 비밀 가진 사람과 몸싸움', who: [speaker.id, foe.id], houses: [B.indexOf(speaker.home), B.indexOf(foe.home)], witnessed: false });
  speaker.thoughts = addThought([], { targetId: foe.id, kind: 'brawl', strength: -80, day: dayOf(), expires: dayOf() + 8, causeId: fight2.id });
  G.mystery = { culpritId: foe.id } as typeof G.mystery;
  assert.equal(memoryLine(speaker), undefined, '비밀 가진 사람과 얽힌 일은 말하지 않음');
  assert.equal(fight2.playerHeard, undefined);
  G.mystery = null;
}

// 71. 개발자 보기: 주민의 기억·상대별 합·문턱과 연대기(주인공이 아는지)를 글로 보여 주고, 상태는 바꾸지 않는다 (dev/inspect.ts)
{
  initVillage();
  G.foes = [];
  G.secrets = [];
  G.mystery = null;
  const a = G.npcs.find((n) => n.home !== P.home && n.job !== '아이')!;
  const b = G.npcs.find((n) => n.home !== P.home && n.home !== a.home && n.job !== '아이')!;
  const fight = addChronicle({ kind: 'brawl', text: '71 몸싸움', who: [a.id, b.id], houses: [B.indexOf(a.home), B.indexOf(b.home)], witnessed: false });
  const hurt = addChronicle({ kind: 'injury', text: '71 다침', who: [a.id], houses: [B.indexOf(a.home)], causeId: fight.id, witnessed: false });
  hurt.playerHeard = { day: dayOf() };
  a.thoughts = addThought([], { targetId: b.id, kind: 'injury', strength: -42, day: dayOf(), expires: dayOf() + 4, causeId: hurt.id });
  a.thoughts = addThought(a.thoughts, { targetId: b.id, kind: 'brawl', strength: -36, day: dayOf(), expires: dayOf() + 8, causeId: fight.id });
  const before = JSON.stringify({ t: a.thoughts, c: G.chronicle.length, h: hurt.playerHeard, f: fight.playerHeard });
  const lines = inspectNpc(a).join('\n');
  assert.ok(lines.includes(`injury·anger → ${b.name}: -42`), lines);
  assert.ok(lines.includes('앙갚음 문턱 넘음'), '합 -78은 앙갚음 문턱을 넘는다');
  assert.ok(lines.includes(`←#${fight.id} 71 몸싸움`), '기억의 원인 줄을 보여 준다');
  const chron = inspectChronicle(5).join('\n');
  assert.ok(chron.includes(`#${hurt.id}`) && chron.includes('injury·들음') && chron.includes('brawl·모름'), chron);
  assert.deepEqual(inspectChain(hurt.id).map((l) => l.split(' ')[0]), [`#${hurt.id}`, `#${fight.id}`], '사슬을 원인 쪽으로 따라간다');
  assert.equal(JSON.stringify({ t: a.thoughts, c: G.chronicle.length, h: hurt.playerHeard, f: fight.playerHeard }), before, '읽기만 한다');
}

// 72. 부상 표식(6단계 2a): 다친 일은 일손을 놓는 기간이 끝나고도 며칠 붕대로 남고, 대화·기분 카드·개발자 보기가 그것을 읽는다 (units/body.ts markBandage)
{
  initVillage();
  G.foes = [];
  G.secrets = [];
  G.mystery = null;
  P.story = 'free';
  P.bondTalk = {};
  const [downed, walker] = G.npcs.filter((n) => n.home !== P.home && n.job !== '아이' && n.job !== '학생');
  // ① 쓰러졌다가 일으켜진 사람은 일손은 놓지 않지만 붕대를 감는다 (두 번째 출처)
  downed.body.몸통.hp = 0;
  downed.downSince = G.mins;
  raiseDowned(downed);
  assert.equal(downed.bandageUntil, (dayOf() + 2 + BANDAGE_EXTRA_DAYS) * 1440 + 6 * 60);
  assert.ok(hasBandage(downed, G.mins) && !isDowned(downed.body));
  assert.ok(inspectNpc(downed).join('\n').includes('붕대'), '개발자 보기에 붕대 기한');
  // ② 이미 더 긴 붕대를 감았으면 짧은 기한으로 덮지 않는다
  const long = downed.bandageUntil!;
  markBandage(downed, long - 1440);
  assert.equal(downed.bandageUntil, long);

  // ③ 겪은 일이 없으면 기분 카드에 붕대가 보인다
  walker.thoughts = [];
  walker.trauma = 0;
  walker.key = 'square';
  walker.home.hunger = 0;
  walker.home.noStone = false;
  if (walker.life) walker.life.romance.stage = '없음';
  assert.equal(moodOf(walker), null, '붕대 전에는 카드에 줄이 없음');
  markBandage(walker, G.mins + 4 * 1440);
  assert.ok(moodOf(walker)?.word.includes('붕대'), `기분 카드: ${moodOf(walker)?.word}`);

  // ④ 붕대 대화: 일손을 놓은 동안은 부상 말이 먼저라 하지 않고, 날마다 반쯤은 다른 말을 하도록 hash01로 고른다
  walker.injuredUntil = G.mins + 600;
  assert.equal(bandageLine(walker), undefined, '일손을 놓은 동안은 부상 말이 먼저');
  delete walker.injuredUntil;
  const start = G.mins;
  let said: string | undefined;
  for (let i = 0; i < 6 && !said; i++) {
    G.mins = start + i * 1440;
    said = bandageLine(walker);
  }
  assert.ok(!!said && /붕대|머리/.test(said), `붕대 말: ${said}`);
  assert.equal(bandageLine(walker), said, '같은 날에는 같은 말');
  G.mins = walker.bandageUntil!;
  assert.equal(hasBandage(walker, G.mins), false, '기한이 지나면 붕대가 풀린다');
  assert.equal(bandageLine(walker), undefined);
  G.mins = start;
}

// 73. 주인공을 상대 후보에(6단계 3): 주인공과 싸우거나 도둑질을 들킨 집은 주인공을 향한 원한을 갖고,
//     같은 앙갚음 문턱으로 주인공을 고른다. 뒤에서 험담하거나 찾아와 따지고, 주먹질까지는 가지 않는다 (village/playerGrudge.ts)
{
  initVillage();
  G.foes = [];
  G.secrets = [];
  G.mystery = null;
  G.rumorFeed = [];
  P.gone = false;
  P.story = 'free';
  P.form = 'human';
  P.wantedLevel = 0;
  // 겁 많은 사람은 몸싸움을 원한이 아니라 겁으로 남기므로(thoughts.ts feelFor), 맞붙을 사람은 겁으로 받지 않는 사람으로 고른다
  const adultsOf = (h: typeof houses[number]) => family(h).filter((n) => n.life && n.job !== '아이');
  const homes = houses.filter((h) => h !== P.home && adultsOf(h).length >= 2 &&
    feelFor(adultsOf(h)[0], { kind: 'brawl', targetId: PLAYER_ID, day: dayOf() }) !== 'fear');
  const [rival, kin] = adultsOf(homes[0]);
  const victim = family(homes[1]).find((n) => n.life && n.job !== '아이')!;
  for (const n of G.npcs) n.thoughts = [];

  // ① 싸움: 맞붙은 사람은 몸싸움, 같은 집 식구는 "식구가 맞붙음"으로 주인공을 기억한다
  rememberPlayerFight([rival]);
  assert.equal(thoughtsAbout(rival.thoughts!, PLAYER_ID, dayOf()).sum, THOUGHT_VALUES.brawl[0]);
  assert.ok(kin.thoughts!.some((t) => t.targetId === PLAYER_ID && t.kind === 'kinBrawl'), '식구도 기억');
  assert.ok(!family(P.home).some((n) => n.thoughts?.length), '주인공 집 식구는 원한을 품지 않음');
  // ② 들킨 도둑질: 그 집 식구 모두 "털림"
  rememberPlayerTheft([victim]);
  assert.ok(family(victim.home).every((n) => !n.life || n.thoughts!.some((t) => t.targetId === PLAYER_ID && t.kind === 'robbed')));
  // ③ 뒤틀린 모습이면 주인공인 줄 모른다
  const before = JSON.stringify(victim.thoughts);
  P.form = 'twisted';
  rememberPlayerTheft([victim]);
  assert.equal(JSON.stringify(victim.thoughts), before);
  P.form = 'human';

  // ④ 앙갚음 후보: 앙심을 품는 성향이면 원한이 가장 깊은 상대로 주인공을 고른다. 험담을 두 번 한 뒤라 직접 찾아온다
  for (const n of G.npcs) { n.tr.야망 = 10; n.tr.연방신뢰 = 90; n.confront = undefined; delete n.revengeDay; }
  rival.tr.야망 = 80; rival.tr.연방신뢰 = 30; rival.tr.자기보호 = 30;
  rival.key = null;
  rival.revengeSlanders = { [PLAYER_ID]: 2 };
  let d = dayOf();
  while (hash01(rival.id, PLAYER_ID, d * 24 + 10 + 601) >= 0.45) d++;
  G.mins = d * 1440 + 10 * 60;
  rival.thoughts = [{ targetId: PLAYER_ID, kind: 'brawl', strength: -36, day: d, expires: d + 8 }];
  assert.equal(stepRevenge(d), 1, '주인공을 향한 원한도 같은 문턱으로 읽힌다');
  assert.equal(rival.confront?.targetId, PLAYER_ID);
  assert.equal(rival.confront?.why, 'revenge');

  // ⑤ 성 안 바깥에서 주인공 곁에 닿으면 따진다: 주인공 일이라 본 것으로 남고, 분을 푼 기억이 생긴다
  let spot: [number, number] | undefined;
  for (let y = 120; y < 200 && !spot; y++) for (let x = 60; x < 240 && !spot; x++) {
    if (pass(x, y) && pass(x + 1, y) && bidA[I(x, y)] < 0 && bidA[I(x + 1, y)] < 0) spot = [x, y];
  }
  assert.ok(spot);
  [P.x, P.y] = spot!;
  [rival.x, rival.y] = [spot![0] + 1, spot![1]];
  rival.path = [];
  const len = G.chronicle.length;
  assert.equal(stepConfront(rival, () => {}), true);
  const met = G.chronicle.at(-1)!;
  assert.equal(G.chronicle.length, len + 1);
  assert.equal(met.kind, 'revenge');
  assert.ok(met.playerWitnessed, '주인공 앞에서 난 일');
  assert.equal(rival.confront, undefined);
  assert.ok(rival.thoughts!.some((t) => t.targetId === PLAYER_ID && t.kind === 'revengeDone'));
  assert.equal(P.body.몸통.hp, P.body.몸통.max, '주먹질은 하지 않는다');

  // ⑥ 몸을 사리는 사람은 뒤에서 험담한다: 주인공을 당사자로 한 부풀린 소문이 생긴다
  const teller = victim;
  teller.tr.야망 = 80; teller.tr.연방신뢰 = 30; teller.tr.자기보호 = 80;
  teller.key = null;
  let d2 = d + 1;
  while (hash01(teller.id, PLAYER_ID, d2 * 24 + 10 + 601) >= 0.45) d2++;
  G.mins = d2 * 1440 + 10 * 60;
  teller.thoughts = [{ targetId: PLAYER_ID, kind: 'robbed', strength: -34, day: d2, expires: d2 + 10 }];
  rival.thoughts = [];
  stepRevenge(d2);
  const sl = G.rumorFeed.at(-1)!;
  assert.equal(sl?.actorId, PLAYER_ID, '주인공 험담');
  assert.equal(sl.distortedBy, teller.id);
  assert.equal(teller.revengeSlanders?.[PLAYER_ID], 1);

  // ⑦ 주인공을 향한 기억이 없으면 주인공은 후보가 되지 않는다
  for (const n of G.npcs) n.thoughts = [];
  G.mins = (d2 + 5) * 1440 + 10 * 60;
  assert.equal(stepRevenge(d2 + 5), 0);
}

// 74. 원한 둘이 비켜 감(6단계 2b): 원한 합이 앙갚음 문턱 이하거나 겁이 있는 사람은 마주친 상대를 피해 한 칸 비켜서고,
//     "비켜 감" 표시·기분 카드가 30분 남으며 그동안 잡담하지 않는다. 주인공에게 원한이 있어도 같다 (socialDrama.ts maybeAvoid)
{
  initVillage();
  G.foes = [];
  G.secrets = [];
  G.mystery = null;
  P.gone = false;
  P.story = 'free';
  P.form = 'human';
  const people = G.npcs.filter((n) => n.life && canSocializeNow(n) && n.home !== P.home && n.job !== '아이');
  const a = people[0];
  const b = people.find((n) => n.home !== a.home)!;
  const c = people.find((n) => n.home !== a.home && n.home !== b.home)!;
  let row: [number, number] | undefined;
  for (let y = 120; y < 200 && !row; y++) for (let x = 60; x < 240 && !row; x++) {
    let ok = true;
    for (let k = -2; k < 6 && ok; k++) for (let dy = -1; dy <= 1 && ok; dy++) ok = pass(x + k, y + dy) && bidA[I(x + k, y + dy)] < 0;
    if (ok) row = [x, y];
  }
  assert.ok(row);
  // 다른 사람은 모두 멀리 둔다
  for (const n of G.npcs) { [n.x, n.y] = [5, 5]; n.thoughts = []; n.dramaState = undefined; n.trauma = 0; n.key = null; n.path = []; }
  [P.x, P.y] = [5, 30];
  [a.x, a.y] = row!;
  [b.x, b.y] = [row![0] + 1, row![1]];
  [c.x, c.y] = [row![0] + 40, row![1]];
  G.mins = dayOf() * 1440 + 10 * 60;
  const d = dayOf();

  // ① 기억이 없으면 아무 일도 없다
  stepSocialDrama(G.mins % 1440);
  assert.equal(a.dramaState, undefined);

  // ② a만 b에게 원한: a가 한 칸 비켜서고 등을 돌린다. b는 그대로
  a.thoughts = addThought([], { targetId: b.id, kind: 'brawl', strength: -36, day: d, expires: d + 8 });
  stepSocialDrama(G.mins % 1440);
  assert.equal(a.dramaState?.kind, 'avoid');
  assert.equal(a.dramaState?.otherId, b.id);
  assert.equal(b.dramaState, undefined, '원한 없는 쪽은 비키지 않는다');
  assert.equal(cheb(a, b), 2, '한 칸 비켜선다');
  assert.ok(avoidingNow(a, b.id));
  assert.equal(npcBubbleOf(a, G.mins)?.tag, '외면');
  assert.ok(moodOf(a)?.word.includes('피해'), `기분 카드: ${moodOf(a)?.word}`);
  assert.ok(inspectNpc(a).join('\n').includes('마주치면 비켜 감'));
  // 30분이 지나면 풀린다
  G.mins += 31;
  assert.equal(avoidingNow(a, b.id), false);

  // ③ 겁만 있어도 비킨다
  a.dramaState = undefined;
  a.thoughts = addThought([], { targetId: b.id, kind: 'fear', strength: -36, day: d, expires: d + 8 });
  [a.x, a.y] = row!;
  G.mins = d * 1440 + 11 * 60;
  stepSocialDrama(G.mins % 1440);
  assert.equal(a.dramaState?.kind, 'avoid', '겁도 피하게 한다');

  // ④ 주인공에게 원한이 있는 사람은 곁에 온 주인공을 피한다. 카드의 까닭에 주인공 이름
  c.thoughts = addThought([], { targetId: PLAYER_ID, kind: 'robbed', strength: -34, day: d, expires: d + 10 });
  [P.x, P.y] = [c.x - 1, c.y];
  G.mins = d * 1440 + 12 * 60;
  stepSocialDrama(G.mins % 1440);
  assert.equal(c.dramaState?.kind, 'avoid');
  assert.equal(c.dramaState?.otherId, PLAYER_ID);
  assert.ok(moodOf(c)?.why?.includes(P.name), `까닭: ${moodOf(c)?.why}`);
  assert.equal(cheb(c, P), 2);
}

// 75. 닫힌 가게(6단계 2c): 가게 어른이 모두 일을 못 하는 날(다침 등)은 영업시간이어도 문이 잠기고 쪽지가 붙으며,
//     마을 사람도 그 집 물건을 사 가지 못한다. 주인공에게 원한이 깊은 사람은 주인공과 장사하지 않는다 (village/shopClosure.ts)
{
  initVillage();
  P.gone = false;
  P.form = 'human';
  const shop = B.find((b) => b !== innH && b !== generalStore && shopOfB(b) && family(b).some((n) => n.job !== '아이' && n.job !== '학생'))!;
  assert.ok(shop, '가게 집');
  const keepers = family(shop).filter((n) => n.job !== '아이' && n.job !== '학생');
  for (const n of G.npcs) { n.injuredUntil = undefined; n.thoughts = []; n.jailedUntil = undefined; }
  const s = shopOfB(shop)!;
  const h = [...Array(24).keys()].find((k) => shopOpenAt(s, k))!;
  assert.notEqual(h, undefined);
  G.mins = dayOf() * 1440 + 60;

  // ① 평소에는 열려 있다
  assert.equal(shopShut(shop), false);
  assert.equal(shopDoorLocked(shop.door[0], shop.door[1], 5, 5, h, shopShut), undefined);

  // ② 어른이 모두 다치면 닫힌다: 문이 잠기고 쪽지는 몸이 상했다고 한다
  for (const n of keepers) n.injuredUntil = G.mins + 3 * 1440;
  assert.equal(shopShut(shop), true);
  assert.equal(shopDoorLocked(shop.door[0], shop.door[1], 5, 5, h, shopShut)?.name, s.name);
  assert.equal(shopDoorLocked(shop.door[0], shop.door[1], 5, 5, h), undefined, '닫힌 날 판단을 넘기지 않으면 시간만 본다');
  assert.ok(shutNote(shop).includes('몸을 다쳐'));
  // 한 사람이라도 나으면 다시 연다
  keepers[0].injuredUntil = undefined;
  assert.equal(shopShut(shop), false);
  for (const n of keepers) n.injuredUntil = G.mins + 3 * 1440;

  // ③ 닫은 가게의 물건은 마을 사람도 못 산다. 다시 열면 산다
  for (const b of [...houses, generalStore]) if (b.goods) b.goods.flour = 0;
  shop.goods = { ...(shop.goods ?? {}), flour: 3 };
  innH.money = 500;
  assert.equal(buyGoodFromVillage(innH, 'flour', 2), 0, '닫힌 날은 못 산다');
  for (const n of keepers) n.injuredUntil = undefined;
  assert.equal(buyGoodFromVillage(innH, 'flour', 2), 2, '열면 산다');

  // ④ 주인공에게 원한이 깊은 사람은 주인공과 장사하지 않는다. 기억이 없으면 한다
  const k = keepers[0];
  assert.equal(refusesPlayerTrade(k), false);
  k.thoughts = addThought([], { targetId: PLAYER_ID, kind: 'robbed', strength: -34, day: dayOf(), expires: dayOf() + 10 });
  assert.equal(refusesPlayerTrade(k), true);

  // ⑤ 잡화점 식구가 모두 다친 날은 길에서 만나도 진열대를 열지 않는다
  const storeKin = family(generalStore).filter((n) => n.job !== '아이' && n.job !== '학생');
  if (storeKin.length) {
    const clerk = storeKin[0];
    clerk.key = null;
    for (const n of storeKin) n.injuredUntil = undefined;
    const open = atCounter(clerk);
    for (const n of storeKin) n.injuredUntil = G.mins + 1440;
    if (open) assert.equal(atCounter(clerk), false, '닫힌 잡화점');
    for (const n of storeKin) n.injuredUntil = undefined;
  }
}

// 76. 굶던 날 거절당한 기억(다음 단계 2): 굶는 집 사람이 낯선 이웃에게 청했다 거절당하면 그 이웃을 향한 약한 원한(-14, 6일)이 남는다.
//     혼자로는 앙갚음 문턱(-22)에 못 미치고, 같은 날 같은 사람에게는 다시 남지 않는다 (lifeStories.ts maybeHelpInEncounter)
{
  initVillage();
  G.secrets = [];
  G.mystery = null;
  const people = G.npcs.filter((n) => n.life && n.home && !n.home.visitor && n.job !== '아이');
  const a = people[0];
  const b = people.find((n) => n.home !== a.home && n.home !== P.home)!;
  for (const n of [a, b]) { n.thoughts = []; n.life!.ties = []; n.life!.events = []; }
  if (a.life!.rels) delete a.life!.rels[b.id];
  a.tr.인정 = 30;
  b.home.hunger = 1;
  const d = dayOf();
  assert.equal(maybeHelpInEncounter(a, b, '장터'), true, '낯선 사람의 청을 거절했다');
  const t = b.thoughts!.find((x) => x.kind === 'refused' && x.targetId === a.id)!;
  assert.ok(t, '거절당한 기억');
  assert.equal(t.strength, THOUGHT_VALUES.refused[0]);
  assert.equal(t.expires - t.day, THOUGHT_VALUES.refused[1]);
  assert.ok(!a.thoughts?.length, '거절한 쪽에는 새 기억이 없다');
  assert.ok(thoughtsAbout(b.thoughts!, a.id, d).sum > -22, '혼자로는 앙갚음 문턱에 못 미친다');
  assert.equal(maybeHelpInEncounter(a, b, '장터'), false, '같은 날 다시 거절하지 않는다');
  assert.equal(b.thoughts!.filter((x) => x.kind === 'refused').length, 1);
  b.home.hunger = 0;
}

// 77. 사건 구조화(다음 단계 3): 연대기 한 줄은 틀 이름·역할·장소를 자료로 갖고, 문장은 볼 때 틀에 끼운다.
//     틀로 만든 문장은 그동안 남기던 문장과 같다. 플레이어 연대기 창은 주인공이 아는 만큼만 보인다 (village/chronicleText.ts)
{
  initVillage();
  P.gone = false;
  G.chronicle = [];
  G.chronicleArchive = [];
  // 서로 다른 집 사람끼리: 식구 사이면 관계 빈칸(테스트 81)이 붙어 예전 문장과 달라진다
  const [a, b, m] = G.npcs.filter((n) => n.home !== P.home && n.life)
    .filter((n, i, all) => all.findIndex((x) => x.home === n.home) === i).slice(0, 3);
  const mk = (tpl: string, roles: NonNullable<Parameters<typeof addChronicle>[0]['roles']>, place?: string) => {
    const names = Object.fromEntries(Object.entries(roles).map(([k, id]) => [k, id === PLAYER_ID ? P.name : G.npcs.find((n) => n.id === id)!.name]));
    const text = fill(CHRONICLE_TEMPLATES[tpl][0], { ...names, place });
    return addChronicle({ kind: tpl, tpl, roles, place, text, who: Object.values(roles).filter((id) => id !== PLAYER_ID), witnessed: false });
  };
  // ① 틀마다 문장이 예전 문장 모양 그대로 나온다 (조사까지)
  const brawl = mk('brawl', { actor: a.id, target: b.id }, '장터 좌판 앞');
  assert.equal(brawl.text, `장터 좌판 앞에서 ${J(a.name, '과', '와')} ${b.name} 사이에 몸싸움이 났다.`);
  assert.equal(entryText(brawl), brawl.text);
  const rev = mk('revenge', { actor: a.id, target: PLAYER_ID }, '마을 길목');
  assert.equal(entryText(rev), `${J(a.name, '이', '가')} 묵은 원한으로 마을 길목에서 ${J(P.name, '을', '를')} 찾아갔다.`);
  const peace = mk('reconcile', { actor: a.id, target: b.id, mediator: m.id });
  assert.equal(entryText(peace), `${m.name}의 주선으로 ${J(a.name, '과', '와')} ${J(b.name, '이', '가')} 원한을 풀었다.`);
  // 나머지 틀도 각 호출부가 남기던 문장과 같다 (socialDrama.ts)
  assert.equal(entryText(mk('injury', { actor: a.id })), `몸싸움 끝에 ${J(a.name, '이', '가')} 다쳐 이틀 동안 일손을 놓았다.`);
  assert.equal(entryText(mk('fightApology', { actor: a.id, target: b.id })), `${a.name} 쪽의 사과를 ${b.name} 쪽에서 받아들였다.`);
  assert.equal(entryText(mk('fightApologyRejected', { actor: a.id, target: b.id })), `${a.name} 쪽이 내민 사과를 ${b.name} 쪽에서 물리쳤다.`);
  assert.equal(entryText(mk('rumorApology', { actor: b.id, target: a.id })), `${J(b.name, '이', '가')} 부풀린 소문을 ${a.name}에게 사과했다.`);
  assert.equal(entryText(mk('reconcileUneasy', { actor: a.id, target: b.id, mediator: m.id })), `${m.name}의 주선으로 ${J(a.name, '과', '와')} ${J(b.name, '이', '가')} 마주 앉았지만 앙금은 남았다.`);
  for (const tpl of Object.keys(CHRONICLE_TEMPLATES)) assert.ok(!CHRONICLE_TEMPLATES[tpl][0].includes('[임시]'), `이름 문장은 기존 문장: ${tpl}`);

  // ② 아는 만큼: 모르는 일은 안 보이고, 소리만 들은 몸싸움은 이름 없이, 본 일은 이름째
  assert.equal(playerEntryText(brawl), undefined, '모르는 일');
  assert.ok(!chronicleLines().some((l) => l.includes(a.name) && l.includes('몸싸움')));
  brawl.playerNoise = dayOf();
  const heard = playerEntryText(brawl)!;
  assert.ok(heard.includes('장터 좌판 앞') && !heard.includes(a.name) && !heard.includes(b.name), `소리만: ${heard}`);
  brawl.playerWitnessed = true;
  assert.equal(playerEntryText(brawl), brawl.text);
  // 주인공 본인 일은 늘 보인다
  assert.equal(playerEntryText(rev), entryText(rev));
  // 인물 기록 창도 같다: b의 내력에는 본 몸싸움만, 모르는 화해는 없다
  const hist = npcHistoryLines(b);
  assert.ok(hist.some((l) => l.includes('몸싸움')) && !hist.some((l) => l.includes('주선')));
  // 사슬은 아는 고리만 잇는다
  const lines = chronicleLines();
  assert.ok(lines.some((l) => l.includes('몸싸움')) && !lines.some((l) => l.includes('주선')));

  // ③ 이름을 찾을 수 없는 사람(지도에서 빠진 사람)이 얽혔으면 그때 남긴 문장을 쓴다
  const ghost = addChronicle({ kind: 'brawl', tpl: 'brawl', roles: { actor: 999999, target: b.id }, place: '장터', text: '그때 남긴 문장', who: [b.id], witnessed: false });
  assert.equal(entryText(ghost), '그때 남긴 문장');
  // 틀이 없는 옛 줄은 text 그대로
  const old = addChronicle({ kind: 'other', text: '옛 줄', who: [] });
  assert.equal(entryText(old), '옛 줄');

  // ④ 기록할 때의 이름이 남아, 지도에서 빠진 사람도 틀 문장에 이름이 들어간다 (죽음·뒤틀림·떠남)
  const gone = m;
  const death = addChronicle({ kind: 'death', tpl: 'death', roles: { actor: gone.id }, vars: { job: gone.job, cause: '병으로' }, text: `${gone.job} ${J(gone.name, '이', '가')} 병으로 죽었다.`, who: [gone.id], witnessed: true });
  assert.equal(death.vars?.actor, gone.name, '역할 이름을 같이 남긴다');
  G.npcs = G.npcs.filter((n) => n !== gone);
  assert.equal(entryText(death), death.text);
  assert.equal(playerEntryText(death), death.text);
  // 빈칸을 못 채우면 그때 문장
  const half = addChronicle({ kind: 'theftLoss', tpl: 'theftLoss', vars: { house: 'X네' }, text: '그때 문장', houses: [] });
  assert.equal(entryText(half), '그때 문장', 'building 빈칸이 없으면 그때 문장');

  // ⑤ 고함만 들은 도둑 붙잡힘은 이름 없이 보인다
  const caughtE = addChronicle({ kind: 'theft', tpl: 'theftAt', roles: { actor: a.id }, vars: { house: 'Y네' }, text: `${J(a.name, '이', '가')} Y네 집에서 도둑질하다 붙잡혔다.`, who: [a.id], witnessed: false });
  assert.equal(entryText(caughtE), caughtE.text);
  assert.equal(playerEntryText(caughtE), undefined);
  caughtE.playerNoise = dayOf();
  const noise = playerEntryText(caughtE)!;
  assert.ok(noise.includes('고함') && !noise.includes(a.name) && !noise.includes('Y네'), `고함만: ${noise}`);
}

// 78. 이야기 묶음(다음 단계 4): 원인으로 이어진 줄들이 이야기 하나가 되고, 종류·제목·끝남이 정해진다.
//     연대기 창은 아는 고리로만 제목을 짓고, 주민은 세 고리 넘는 이야기를 처음부터 들려주며 첫 줄도 들은 일이 된다 (village/stories.ts)
{
  initVillage();
  P.gone = false;
  G.chronicle = [];
  G.chronicleArchive = [];
  G.rumorFeed = [];
  const [a, b, m, teller] = G.npcs.filter((n) => n.home !== P.home && n.life && n.job !== '아이')
    .filter((n, i, all) => all.findIndex((x) => x.home === n.home) === i).slice(0, 4);
  const add = (kind: string, tpl: string, roles: NonNullable<Parameters<typeof addChronicle>[0]['roles']>, causeId?: number, vars?: Record<string, string>) => {
    const names = Object.fromEntries(Object.entries(roles).map(([k, id]) => [k, G.npcs.find((n) => n.id === id)!.name]));
    const text = fill(CHRONICLE_TEMPLATES[tpl][0], { ...names, ...vars, place: '장터' });
    return addChronicle({ kind, tpl, roles, vars, place: '장터', text, who: Object.values(roles), houses: Object.values(roles).map((id) => B.indexOf(G.npcs.find((n) => n.id === id)!.home)), causeId: causeId ?? null, witnessed: false });
  };
  const brawl = add('brawl', 'brawl', { actor: a.id, target: b.id });
  const injury = add('injury', 'injury', { actor: b.id }, brawl.id);
  const revenge = add('revenge', 'revenge', { actor: b.id, target: a.id }, injury.id);
  const lone = addChronicle({ kind: 'other', text: '외톨이 줄', who: [], causeId: null });

  // ① 묶음: 이어진 세 줄이 원한 이야기 하나, 외톨이는 묶음이 아니다
  const stories = villageStories();
  assert.equal(stories.length, 1);
  assert.equal(stories[0].kind, 'grudge');
  assert.deepEqual(stories[0].entries.map((e) => e.id), [brawl.id, injury.id, revenge.id]);
  assert.equal(stories[0].ended, false);
  assert.equal(storyOf(lone), undefined);
  assert.equal(storyTitle(stories[0]), `${J(a.name, '과', '와')} ${b.name} 사이의 원한`);

  // ② 화해로 끝나면 끝난 이야기다
  const peace = add('reconcile', 'reconcile', { actor: a.id, target: b.id, mediator: m.id }, revenge.id);
  const ended = storyOf(peace)!;
  assert.equal(ended.ended, true);
  assert.ok(storyTitle(ended)!.includes('(지난 일)'));

  // ③ 주민의 옛이야기: 처음부터 들려준다. 제 이야기면 꺼내지 않는다
  const told = storyTell(peace, '오늘', dayOf(), teller)!;
  assert.ok(told.text.includes(brawl.text) && told.text.includes(peace.text), told.text);
  assert.equal(told.first, brawl);
  assert.equal(storyTell(peace, '오늘', dayOf(), a), undefined, '제 이야기는 남의 소문처럼 꺼내지 않는다');
  assert.equal(storyTell(brawl, '오늘', dayOf(), teller), undefined, '첫 줄이면 처음부터 들려줄 게 없다');
  // 들려준 첫 줄도 주인공이 들은 일이 된다
  notePlayerHeard({ text: told.text, chronicle: peace, alsoHeard: told.first }, teller);
  assert.ok(brawl.playerHeard && peace.playerHeard);
  assert.equal(injury.playerHeard, undefined, '가운데 줄은 듣지 않았다');

  // ④ 연대기 창: 아는 고리로만 제목을 짓는다. 아는 줄이 하나면 제목 없이 한 줄
  const lines = chronicleLines();
  assert.ok(lines.some((l) => l.includes('사이의 원한')), lines.join('|'));
  assert.ok(!lines.some((l) => l.includes(injury.text)), '모르는 가운데 줄은 안 보인다');
  for (const e of [brawl, peace]) delete e.playerHeard;
  peace.playerWitnessed = true;
  const one = chronicleLines();
  assert.ok(!one.some((l) => l.includes('사이의 원한')) && one.some((l) => l.includes(peace.text)), one.join('|'));
}

// 79. 영구 기록과 기록이 다시 원인이 되기(다음 단계 5): 240줄 창에서 밀려난 큰일·잘못·이야기의 시작은 보관소에 남고,
//     새로 서운한 일을 겪으면 기록에 남은 옛일이 묵은 앙금으로 되살아난다 (village/chronicleStore.ts, village/oldWounds.ts)
{
  initVillage();
  P.gone = false;
  G.chronicle = [];
  G.chronicleArchive = [];
  const [a, b, c] = G.npcs.filter((n) => n.home !== P.home && n.life && n.job !== '아이')
    .filter((n, i, all) => all.findIndex((x) => x.home === n.home) === i).slice(0, 3);
  const day = dayOf();
  const brawl = addChronicle({ kind: 'brawl', tpl: 'brawl', roles: { actor: a.id, target: b.id }, place: '장터', text: `장터에서 ${J(a.name, '과', '와')} ${b.name} 사이에 몸싸움이 났다.`, who: [a.id, b.id], causeId: null, witnessed: true });
  const small = addChronicle({ kind: 'other', text: '작은 일', who: [], causeId: null });
  const root = addChronicle({ kind: 'hunger', text: '굶주림 시작', who: [], causeId: null });
  const child = addChronicle({ kind: 'aid', text: '도움', who: [], causeId: root.id });
  for (let k = 0; k < 240; k++) addChronicle({ kind: 'other', text: `채우는 줄 ${k}`, who: [], causeId: null });
  // ① 밀려남: 몸싸움(잘못을 남긴 일)과 창 안 줄의 원인은 보관소에 남고, 작은 일은 사라진다
  assert.equal(G.chronicle.length, 240);
  assert.ok(!G.chronicle.includes(brawl) && !G.chronicle.includes(root));
  assert.equal(chronicleById(brawl.id), brawl);
  assert.equal(chronicleById(small.id), undefined, '작은 일은 보관하지 않는다');
  if (G.chronicle.includes(child)) assert.equal(chronicleById(root.id), root, '창 안 줄의 원인은 남는다');
  // ② 기록이 다시 원인이 된다: 기억이 사라졌을 만큼 오래된 몸싸움이 새 서운함에 얹힌다
  brawl.day = day - 20;
  b.thoughts = addThought([], { targetId: a.id, kind: 'refused', strength: THOUGHT_VALUES.refused[0], day, expires: day + THOUGHT_VALUES.refused[1] });
  assert.ok(thoughtsAbout(b.thoughts, a.id, day).sum > REVENGE_THRESHOLD, '거절 하나로는 앙갚음 문턱에 못 미친다');
  reopenOldWound(b, { targetId: a.id, kind: 'refused', day });
  const revived = b.thoughts.find((t) => t.kind === 'oldGrudge');
  assert.ok(revived && revived.causeId === brawl.id && revived.targetId === a.id, JSON.stringify(b.thoughts));
  assert.equal(revived.strength, THOUGHT_VALUES.oldGrudge[0] * REOPEN_SCALE);
  assert.ok(thoughtsAbout(b.thoughts, a.id, day).sum <= REVENGE_THRESHOLD, '옛일과 겹치면 문턱을 넘는다');
  reopenOldWound(b, { targetId: a.id, kind: 'refused', day });
  assert.equal(b.thoughts.filter((t) => t.kind === 'oldGrudge').length, 1, '같은 옛일은 앙금이 남아 있는 동안 다시 얹히지 않는다');
  // 고마운 기억은 옛일을 들추지 않는다. 몸싸움은 서로에게 잘못이다. 상관없는 사람에게는 없다
  const c0 = c.thoughts?.length ?? 0;
  reopenOldWound(c, { targetId: a.id, kind: 'brawl', day });
  assert.equal(c.thoughts?.length ?? 0, c0);
  assert.equal(oldWrongBy(a, b.id, day), brawl);
  a.thoughts = [];
  reopenOldWound(a, { targetId: b.id, kind: 'helped', day });
  assert.equal(a.thoughts.length, 0);
  // 아직 기억에 남을 만큼 가까운 일은 다시 읽지 않는다
  brawl.day = day - 5;
  assert.equal(oldWrongBy(a, b.id, day), undefined);
  brawl.day = day - 20;
  // ③ 둘이 풀었다는 기록이 그 뒤에 있으면 옛일은 다시 들춰지지 않는다
  addChronicle({ kind: 'reconcile', tpl: 'reconcile', roles: { actor: b.id, target: a.id, mediator: c.id }, text: '화해', who: [a.id, b.id, c.id], causeId: null });
  assert.equal(oldWrongBy(b, a.id, day), undefined);
  // ④ 연대기 창·인물 내력은 보관소의 아는 일도 보인다
  assert.ok(chronicleLines().some((l) => l.includes(brawl.text)), '본 옛 몸싸움은 연대기 창에 남는다');
  assert.ok(npcHistoryLines(a).some((l) => l.includes(brawl.text)));
}

// 80. 프롤로그 4장 밤 추격의 싸움(경비병·아버지)은 지도 전투가 아니라 대치 전투로 넘어가고,
//     곁의 친구(클라라)는 2번 칸 동료로 제 그림을 쓴다 (prologue/ch4.ts scuffle, battle/view.ts allyCast 'clara')
{
  seedEvents(412);
  initVillage();
  setupPrologue();
  G.foes = [];
  P.story = 'ch4chase';
  const f = friendOf()!;
  f.follow = true;
  [f.x, f.y] = [P.x + 1, P.y];
  const g = G.npcs.find((n) => n.job === '경비병')!;
  g.bribed = false;
  const cap: { opts?: DuelOptions; done?: (b: DuelBattle) => void; extra?: { allyCast?: string } } = {};
  setDuelView((o, _w, done, extra) => Object.assign(cap, { opts: o, done, extra }) && { destroy() {} });
  assert.ok(chaseTalk(g));
  dialogKey('1'); // 도와 달라고 한다
  for (let i = 0; i < 20 && dialogOpen() && frontChoiceLabels()[0] !== '맞선다'; i++) dialogKey('Enter');
  dialogKey('1'); // 맞선다
  assert.equal(CB, null, '추격 싸움은 지도 전투가 아니어야 함');
  assert.ok(duelOpen() && G.paused, '대치 전투 화면이 열려야 함');
  assert.equal(cap.opts?.fighter, 'alleyYouth', '아무것도 들지 않은 주인공');
  assert.equal(cap.opts?.noParley, true);
  assert.equal(cap.opts?.allyName, who(f), '친구가 동료로 선다');
  assert.equal(cap.extra?.allyCast, 'clara', '친구는 클라라 그림');
  assert.ok(isClara(f), '전용 초상화는 프롤로그 친구 클라라에게 붙는다');
  assert.equal(isClara({ id: f.id + 1, name: FRIEND_NAME }), false, '이름만 같은 주민은 제 초상화를 쓴다');
  assert.equal(isClara(G.students[1]), false);
  const hp0 = P.body['몸통'].hp;
  const b = newBattle(cap.opts!);
  b.over = 'lose';
  cap.done!(b);
  setDuelView(null);
  assert.ok(!duelOpen() && !G.paused, '돌아가면 세계가 다시 돈다');
  assert.equal(P.body['몸통'].hp, hp0, '대본 싸움은 몸에 흔적을 남기지 않는다');
  assert.equal(P.gone, false, '쓰러져도 죽지 않는다');
  assert.equal(g.attitude, '경계');
  P.story = 'free';
}

// 81. 관계 빈칸: 연대기 줄은 기록하는 순간 두 사람의 관계를 남기고, 볼 때 대상 이름 앞에 관계 말을 붙인다 (village/chronicleText.ts)
{
  initVillage();
  P.gone = false;
  G.chronicle = [];
  G.chronicleArchive = [];
  const home = G.npcs.find((n) => n.home !== P.home && n.life && n.job !== '아이' &&
    G.npcs.filter((m) => m.home === n.home && m.life && m.job !== '아이').length >= 2)!.home;
  const [k1, k2] = G.npcs.filter((n) => n.home === home && n.life && n.job !== '아이');
  const brawlOf = (a: Npc, b: Npc) => addChronicle({ kind: 'brawl', tpl: 'brawl', roles: { actor: a.id, target: b.id }, place: '장터',
    text: `장터에서 ${J(a.name, '과', '와')} ${b.name} 사이에 몸싸움이 났다.`, who: [a.id, b.id], causeId: null, witnessed: true });
  // ① 한 집 식구 사이의 일
  const kinFight = brawlOf(k1, k2);
  assert.equal(kinFight.vars?.rel, 'kin');
  assert.equal(entryText(kinFight), `장터에서 ${J(k1.name, '과', '와')} ${RELATION_WORDS.kin} ${k2.name} 사이에 몸싸움이 났다.`);
  assert.equal(entryText(kinFight, { plain: true }), kinFight.text, '관계 말을 빼면 그때 문장 그대로');
  // ② 연인 끈, 그리고 관계는 기록할 때 것으로 남는다
  const other = G.npcs.find((n) => n.home !== home && n.home !== P.home && n.life && n.job !== '아이')!;
  k1.life!.ties.push({ targetId: other.id, name: other.name, kind: '연인' });
  const loverFight = brawlOf(k1, other);
  assert.equal(loverFight.vars?.rel, 'lover');
  k1.life!.ties = k1.life!.ties.filter((t) => t.targetId !== other.id);
  assert.equal(relationBetween(k1.id, other.id), undefined);
  assert.ok(entryText(loverFight).includes(`${RELATION_WORDS.lover} ${other.name}`), '끈이 끊겨도 옛 줄은 그때 관계로 읽힌다');
  // ③ 남이면 붙지 않는다. 대상 빈칸이 없는 틀에도 붙지 않는다
  const stranger = G.npcs.find((n) => n.home !== home && n.home !== other.home && n.home !== P.home && n.life && n.job !== '아이' &&
    relationBetween(other.id, n.id) === undefined)!;
  const plainFight = brawlOf(other, stranger);
  assert.equal(plainFight.vars?.rel, undefined);
  assert.equal(entryText(plainFight), plainFight.text);
  // ④ 주인공과 한 집 식구가 주인공을 찾아가면 주인공 쪽 식구로 읽힌다
  const kid = G.npcs.find((n) => n.home === P.home && n.life && n.job !== '아이');
  if (kid) assert.equal(relationBetween(kid.id, PLAYER_ID), 'kin');
}

// 82. 감정 넓히기 1차: 기억에 감정이 붙고, 맞거나 털린 일은 성향에 따라 분노와 두려움으로 갈리며(두려움은 원한 합이 아니라 겁에 든다),
//     상대 없는 기억(굶주림·식구의 죽음·냉골·잔치)이 기분 카드와 말 걸기에 보인다 (units/thoughts.ts)
{
  initVillage();
  P.gone = false;
  const [a, b] = G.npcs.filter((n) => n.home !== P.home && n.life && n.job !== '아이')
    .filter((n, i, all) => all.findIndex((x) => x.home === n.home) === i).slice(0, 2);
  const day = dayOf();
  // ① 같은 몸싸움도 겁 많은 사람(자기보호 높고 의리 낮음)은 두려움, 의리 깊은 사람은 분노
  const timid = { id: a.id, tr: { ...a.tr, 자기보호: 95, 의리: 10 } };
  const loyal = { id: a.id, tr: { ...a.tr, 자기보호: 10, 의리: 95 } };
  const brawlT = { targetId: b.id, kind: 'brawl' as const, day };
  assert.equal(feelFor(timid, brawlT), 'fear');
  assert.equal(feelFor(loyal, brawlT), 'anger');
  assert.equal(feelFor(timid, { ...brawlT, kind: 'helped' }), 'thanks', '갈리지 않는 종류는 기본 감정');
  assert.ok(FEAR_SPLIT > 0);
  const [s, days] = THOUGHT_VALUES.brawl;
  const scared = addThought([], { targetId: b.id, kind: 'brawl', strength: s, day, expires: day + days }, timid);
  assert.equal(scared[0].feel, 'fear');
  const f = thoughtsAbout(scared, b.id, day);
  assert.equal(f.sum, 0, '두려움으로 남은 몸싸움은 원한 합에 들지 않는다');
  assert.ok(f.fear >= REVENGE_FEAR, '겁으로 든다: 앙갚음 대신 비켜 간다');
  const angry = addThought([], { targetId: b.id, kind: 'brawl', strength: s, day, expires: day + days }, loyal);
  assert.equal(angry[0].feel, undefined, '기본 감정이면 따로 남기지 않는다(저장 모양 그대로)');
  assert.equal(feelOf(angry[0]), 'anger');
  assert.ok(thoughtsAbout(angry, b.id, day).sum <= REVENGE_THRESHOLD);
  // ② 상대 없는 기억은 원한 합에 들지 않고 기분 카드·말 걸기에 보인다
  a.thoughts = [];
  rememberAlone(a, 'grief', day);
  assert.equal(a.thoughts[0].targetId, NO_TARGET);
  assert.equal(thoughtsAbout(a.thoughts, b.id, day).sum, 0);
  a.dramaState = undefined;
  a.key = null;
  a.trauma = 0;
  if (a.home) { a.home.hunger = 0; a.home.noStone = false; }
  assert.ok(moodLine(a, G.mins).includes('가까운 사람을 잃어서'), moodLine(a, G.mins));
  delete P.bondTalk[a.id];
  assert.ok(memoryLine(a)?.includes('가까운 사람을 잃고'), memoryLine(a));
  // ③ 출처: 식구가 죽으면 남은 식구에게 슬픔이 남는다
  const kin = G.npcs.filter((n) => n.home === b.home && n !== b);
  if (kin.length) {
    for (const k of kin) k.thoughts = [];
    npcDie(b, '병으로');
    assert.ok(kin.every((k) => k.thoughts?.some((t) => t.kind === 'grief' && t.targetId === NO_TARGET)), '식구는 슬픔을 품는다');
  }
}

// 83. 감정 넓히기 2차: 괴로움 두 층. 짧은 층(지금 품은 괴로운 기억)이 높은 날은 트라우마(긴 층)가 쌓이고, 큰 일 없는 날은 삭으며,
//     무너짐은 두 층이 모두 높을 때만 온다 (units/thoughts.ts distressOf, units/coping.ts distressDrift·breakdownOf)
{
  initVillage();
  const n = G.npcs.find((m) => m.home !== P.home && m.life && m.job !== '아이' && !m.mat.startsWith('아직'))!;
  const day = dayOf();
  n.thoughts = [];
  assert.equal(distressOf(n.thoughts, day), 0);
  rememberAlone(n, 'grief', day);
  assert.equal(distressOf(n.thoughts, day), 60, '슬픔 한 겹');
  rememberAlone(n, 'festive', day);
  assert.equal(distressOf(n.thoughts, day), 48, '좋은 일은 절반만큼 덜어 준다');
  // 짧은 층이 높으면 쌓이고, 없으면 삭는다
  n.trauma = 50;
  assert.equal(distressDrift(n, day), DISTRESS_RISE);
  // 짧은 층만으로는 DRIFT_CEIL(90) 위로 오르지 않는다. 95 이상은 실제 사건으로만 (다음 단계 7)
  n.trauma = DRIFT_CEIL - 1;
  assert.equal(distressDrift(n, day), 1);
  n.trauma = 96;
  assert.equal(distressDrift(n, day), 0);
  n.trauma = 50;
  n.thoughts = [];
  assert.equal(distressDrift(n, day), -QUIET_RELIEF);
  n.trauma = 0;
  assert.equal(distressDrift(n, day), 0, '트라우마가 없으면 더 삭지 않는다');
  // 무너짐: 트라우마가 높아도 요즘 괴로운 일이 없으면 무너지지 않는다
  n.trauma = 100;
  assert.ok([...Array(60).keys()].every((dd) => breakdownOf(n, dd) === 'none'), '긴 층만 높으면 무너지지 않는다');
  crisis(n);
  assert.ok([...Array(60).keys()].some((dd) => breakdownOf(n, dd) !== 'none'), '두 층이 모두 높으면 무너진다');
  assert.ok(BREAK_DISTRESS > DISTRESS_QUIET);
  n.trauma = 0;
}

// 84. 다음 단계 6 겪은 일이 사람을 바꾸기: 며칠 품은 아주 강한 기억이 21시에 성향 하나를 조금 옮긴다(units/traitShift.ts).
//     기억 하나는 한 번만, 하루 한 번만, 처음 값에서 ETCH_CAP 넘게는 못 간다. 그 일을 아는 주인공에게는 인물 내력에 보인다
{
  initVillage();
  G.chronicle = []; G.chronicleArchive = [];
  const n = G.npcs.find((m) => m.home !== P.home && m.life && m.job !== '아이' && !m.mat.startsWith('아직'))!;
  const other = G.npcs.find((m) => m !== n && m.home !== n.home && m.home !== P.home)!;
  const day = dayOf();
  n.shifts = undefined; n.trBase = undefined;
  n.tr = { ...n.tr, 인정: 50, 자기보호: 50 };
  // 도움받은 일(고마움) → 인정이 오른다
  const help = addChronicle({ kind: 'help', text: '도움', who: [other.id, n.id] });
  n.thoughts = addThought([], { targetId: other.id, kind: 'helped', strength: 50, day, expires: day + 14, causeId: help.id });
  assert.equal(etchCandidate(n.thoughts, day), undefined, '갓 생긴 기억은 아직 사람을 바꾸지 않는다');
  assert.equal(stepTraitShift(n, day + 1), undefined);
  const shift = stepTraitShift(n, day + ETCH_HOLD)!;
  assert.ok(shift, '며칠 품은 강한 기억은 성향을 옮긴다');
  assert.equal(shift.trait, '인정');
  assert.equal(n.tr.인정, 50 + ETCH_STEP);
  assert.equal(n.trBase?.인정, 50, '처음 값을 남긴다');
  assert.ok(n.thoughts!.every((t) => t.etched), '옮긴 기억에 표시가 남는다');
  assert.equal(stepTraitShift(n, day + ETCH_HOLD + 1), undefined, '같은 기억은 두 번 옮기지 않는다');
  // 약한 기억은 사람을 바꾸지 않는다
  n.thoughts = addThought(n.thoughts!, { targetId: other.id, kind: 'refused', strength: -14, day, expires: day + 6 });
  assert.equal(stepTraitShift(n, day + ETCH_HOLD), undefined);
  // 간격: 옮긴 뒤 ETCH_GAP일 안에는 다시 옮기지 않는다
  n.thoughts = [{ targetId: other.id, kind: 'reconcile', strength: 54, day: day + 1, expires: day + 13, feel: 'thanks' }];
  assert.equal(stepTraitShift(n, day + ETCH_HOLD + 1), undefined, '방금 바뀐 사람은 며칠 쉬어 간다');
  assert.ok(stepTraitShift(n, day + ETCH_HOLD + ETCH_GAP), '간격이 지나면 다시 옮긴다');
  // 한도: 같은 쪽 기억이 아무리 쌓여도 처음 값 + ETCH_CAP에서 멈춘다
  for (let i = 0; i < 20; i++) {
    const at = day + 10 + i * ETCH_GAP;
    n.thoughts = [{ targetId: other.id, kind: 'reconcile', strength: 54, day: at, expires: at + 12, feel: 'thanks' }];
    stepTraitShift(n, at + ETCH_HOLD);
  }
  assert.equal(n.tr.인정, 50 + ETCH_CAP, '처음 값에서 한도 넘게 가지 않는다');
  // 겁을 먹은 일 → 자기보호가 오른다. 21시 결산(stepCopingRelief)이 부른다
  const hurt = addChronicle({ kind: 'injury', text: '다침', who: [n.id] });
  const late = day + 10 + 20 * ETCH_GAP;
  n.thoughts = [{ targetId: other.id, kind: 'injury', strength: -42, day: late, expires: late + 4, feel: 'fear', causeId: hurt.id }];
  stepCopingRelief(late + ETCH_HOLD);
  assert.equal(n.tr.자기보호, 50 + ETCH_STEP, '21시 결산이 성향을 옮긴다');
  // 인물 내력: 원인을 모르면 안 보이고, 들은 일이면 보인다
  const last = n.shifts!.at(-1)!;
  assert.equal(last.trait, '자기보호');
  const hist = () => npcHistoryLines(n).filter((l) => l.startsWith('[달라짐]'));
  assert.equal(hist().length, 0, '주인공이 모르는 일로 달라진 것은 보이지 않는다');
  hurt.playerHeard = true;
  assert.ok(hist().some((l) => l.includes('다침')), '들은 일로 달라진 것은 내력에 보인다');
  assert.ok(!hist().some((l) => l.includes('도움')), '모르는 일은 여전히 안 보인다');
  n.thoughts = []; n.shifts = undefined; n.trBase = undefined;
}

// 85. 다음 단계 7 상태 전염: 눈앞의 뒤틀림이 곁의 사람을 섬뜩하게 하고(shaken, 상대 없음, 두려움) 식구에게 슬픔을 남긴다.
//     슬픔·두려움이 큰 사람은 75~94에서 난동 대신 넋을 놓고 틀어박힌다(dazedToday → withdrawnToday). 분노형은 그대로 터진다
{
  initVillage();
  G.chronicle = []; G.chronicleArchive = [];
  const day = dayOf();
  // 무너짐 갈래
  const n = G.npcs.find((m) => m.home !== P.home && m.life && m.job !== '아이' && !m.mat.startsWith('아직') && !m.outsider && !m.home.visitor)!;
  n.tr = { ...n.tr, 인정: 60, 자기보호: 45, 야망: 40, 사교성: 50, 의리: 50 };
  assert.notEqual(copingOf(n), '틀어박힘');
  assert.notEqual(copingOf(n), '분노');
  n.trauma = 80;
  n.thoughts = [{ targetId: NO_TARGET, kind: 'grief', strength: -60, day, expires: day + 20 }];
  assert.equal(dominantPain(n.thoughts, day), 'sorrow');
  assert.ok(dazedToday(n, day), '슬픔에 잠긴 깊은 상처는 넋을 놓는다');
  assert.ok(withdrawnToday(n, day), '틀어박힘형이 아니어도 집에 틀어박힌다');
  assert.equal(breakdownOf(n, day), 'none', '75~94에서는 난동 대신 틀어박힌다');
  assert.equal(copingReliefToday(n, day), COPING_RELIEF, '넋을 놓고 틀어박힌 날도 조금 삭는다');
  n.thoughts = [{ targetId: 1, kind: 'brawl', strength: -60, day, expires: day + 20 }];
  assert.equal(dominantPain(n.thoughts, day), 'anger');
  assert.ok(!dazedToday(n, day), '분한 마음이 크면 넋을 놓지 않는다');
  n.trauma = 60;
  n.thoughts = [{ targetId: NO_TARGET, kind: 'grief', strength: -60, day, expires: day + 20 }];
  assert.ok(!dazedToday(n, day), '상처가 아직 얕으면 넋을 놓지 않는다');
  n.trauma = 0; n.thoughts = [];
  // 전염: 눈앞의 뒤틀림
  const a = G.npcs.find((m) => m !== n && m.home !== P.home && !m.mat.startsWith('아직') && m.job !== '아이' && family(m.home).length >= 2)!;
  const kin = family(a.home).find((m) => m !== a)!;
  const by = G.npcs.find((m) => m.home !== a.home && m.home !== P.home && m.job !== '아이')!;
  [by.x, by.y] = [a.x + 1, a.y];
  for (const m of [kin, by]) m.thoughts = [];
  twistNpc(a, 'tantrum');
  assert.ok(kin.thoughts!.some((t) => t.kind === 'grief' && t.targetId === NO_TARGET), '식구는 슬픔을 받는다');
  const sh = by.thoughts!.find((t) => t.kind === 'shaken');
  assert.ok(sh && sh.targetId === NO_TARGET && feelOf(sh) === 'fear', '곁에서 본 사람은 섬뜩해진다');
  // 섬뜩함 하나만으로는 무너지지 않는다(서로의 난동을 보고 번갈아 터지는 고리를 막는다). 다른 괴로움과 겹치면 넘는다
  assert.ok(distressOf(by.thoughts, dayOf()) > 0 && distressOf(by.thoughts, dayOf()) < BREAK_DISTRESS, '섬뜩함 하나로는 무너질 만큼 괴롭지 않다');
  by.thoughts = addThought(by.thoughts!, { targetId: NO_TARGET, kind: 'hunger', strength: -20, day: dayOf(), expires: dayOf() + 5 });
  assert.ok(distressOf(by.thoughts, dayOf()) >= BREAK_DISTRESS, '다른 괴로움과 겹치면 무너질 수 있다');
  assert.equal(thoughtsAbout(by.thoughts!, a.id, dayOf()).sum, 0, '누구를 향한 원한도 아니다');
  for (const m of [kin, by]) m.thoughts = [];
}

// 86. 다음 단계 8 이야기꾼: 사망 직후·큰일이 몰린 날은 바깥 위협이 물러서고, 오래 잠잠하면 공급 위기가 한 번 더 굴린다(village/storyteller.ts).
//     굴림은 그대로 하고 결과만 거르며, 새 상태는 없다
{
  G.chronicle = []; G.chronicleArchive = [];
  const d = 20;
  assert.equal(paceOf(d), 'quiet', '큰일 없이 오래 지나면 잠잠하다');
  assert.equal(paceOf(QUIET_DAYS - 1), 'normal', '첫 주는 잠잠함으로 치지 않는다');
  G.chronicle.push({ id: 9001, day: d - 1, kind: 'death', text: '죽음', who: [], houses: [] });
  assert.equal(paceOf(d), 'calm', '사망 직후는 물러선다');
  assert.equal(paced('dogs', true, d), false, '물러섬이면 들개가 오지 않는다');
  assert.equal(paced('bandits', true, d), false);
  assert.equal(paceOf(d - 1 + CALM_AFTER_DEATH), 'normal', '며칠 지나면 예전대로');
  assert.equal(paced('dogs', true, d - 1 + CALM_AFTER_DEATH), true);
  G.chronicle = [];
  for (let i = 0; i < CALM_BIG; i++) G.chronicle.push({ id: 9100 + i, day: d, kind: 'rampage', text: '난동', who: [], houses: [] });
  assert.equal(paceOf(d), 'calm', '큰일이 몰리면 물러선다');
  G.chronicle.pop();
  assert.equal(paceOf(d), 'normal', '조금 적으면 예전대로');
  // 잠잠할 때: 굴림이 실패해도 공급 위기만 hash01로 한 번 더 (들개는 당기지 않는다)
  G.chronicle = [];
  const days = [...Array(40).keys()].map((i) => 100 + i);
  const pushed = days.filter((dd) => paced('crisis', false, dd)).length;
  assert.ok(pushed > 0 && pushed < days.length, `잠잠할 때 공급 위기는 일부 날만 당겨진다: ${pushed}/${days.length}`);
  assert.ok(days.every((dd) => !paced('dogs', false, dd)), '들개는 당기지 않는다');
  assert.deepEqual(days.map((dd) => paced('crisis', false, dd)), days.map((dd) => paced('crisis', false, dd)), '같은 날은 같은 답');
}

// 87. 겨울 추위 사망 원인 고치기: 씨앗값이 잡화점 금고에 고이기만 해서 겨울 들머리에 집집이 빈털터리였다.
//     농가는 거둘 때 한 칸에 한 단을 씨앗으로 남기고(핵심 규칙 56), 잡화점은 못 팔린 농가 곡식을 사들이고 비축분 넘는 몫을 바깥에 넘긴다
{
  const farm = houses.find((h) => family(h).length > 0 && plotTilesOf(h).length > 0 && h !== generalStore)!;
  const others = houses.map((h) => [h, h.forSale, h.money] as const);
  const store0 = { money: generalStore.money, forSale: generalStore.forSale, todayLog: generalStore.todayLog };
  const seeds0 = { ...farm.seeds };
  for (const h of houses) h.forSale = {};
  ensureHouseFields(farm);
  const wheat = CROPS[WHEAT_ID];
  // 잡화점은 운영 자금을 남기고 남는 돈만큼 장터 값에 산다
  generalStore.forSale = {};
  generalStore.money = STORE_INITIAL_MONEY + wheat.salePrice * 10;
  farm.forSale = { [WHEAT_ID]: 20 };
  const farmMoney = farm.money;
  const spent = storeBuysFarmSurplus();
  assert.equal(spent, wheat.salePrice * 10, '운영 자금을 뺀 만큼 산다');
  assert.equal(farm.money, farmMoney + spent, '판 돈은 농가로 간다');
  assert.equal(generalStore.money, STORE_INITIAL_MONEY, '운영 자금은 남긴다');
  assert.equal(generalStore.forSale[WHEAT_ID], 10, '산 곡식은 잡화점 장터 매물이 된다');
  assert.equal(farm.forSale[WHEAT_ID], 10);
  assert.ok(marketOffersFor(farm).some((o) => o.seller === generalStore && o.cropId === WHEAT_ID), '주민이 잡화점에서 다시 사 갈 수 있다');
  // 쌓인 곡식이 한도면 더 사지 않는다
  generalStore.money = STORE_INITIAL_MONEY + 100;
  generalStore.forSale = { [WHEAT_ID]: Math.ceil(STORE_STOCK_CAP_MEALS / wheat.foodMeals) };
  assert.equal(storeBuysFarmSurplus(), 0, '한도가 차면 사지 않는다');
  // 비축분을 넘는 곡식만 바깥에 절반 값으로 넘긴다 (행상이면 하루 48끼니까지)
  generalStore.forSale = { [WHEAT_ID]: (STORE_GRAIN_RESERVE_MEALS + 20) / wheat.foodMeals };
  const before = generalStore.money;
  const rev = storeExportsGrain(false);
  assert.equal(generalStore.forSale[WHEAT_ID], STORE_GRAIN_RESERVE_MEALS / wheat.foodMeals, '비축분은 남긴다');
  assert.equal(rev, (20 / wheat.foodMeals) * Math.max(1, Math.floor(wheat.salePrice / 2)), '도매값은 장터 값의 절반');
  assert.equal(generalStore.money, before + rev);
  generalStore.forSale = { [WHEAT_ID]: STORE_GRAIN_RESERVE_MEALS / wheat.foodMeals };
  assert.equal(storeExportsGrain(true), 0, '비축분만 있으면 내보내지 않는다');
  // 씨 받기: 두 단 넘게 거두면 한 단을 씨앗으로, 밭 칸만큼 모이면 그만. 하룻밤 씨앗(1단)·비싼 작물은 받지 않는다
  farm.seeds![wheat.seedItem] = 0;
  assert.equal(keepSeedFromHarvest(farm, WHEAT_ID, 3), 1, '한 단을 씨앗으로 남긴다');
  assert.equal(farm.seeds![wheat.seedItem], 1);
  assert.equal(keepSeedFromHarvest(farm, WHEAT_ID, 1), 0, '한 단뿐이면(하룻밤 씨앗) 씨를 남기지 않는다');
  farm.seeds![wheat.seedItem] = plotTilesOf(farm).length;
  assert.equal(keepSeedFromHarvest(farm, WHEAT_ID, 3), 0, '밭 칸만큼 있으면 더 남기지 않는다');
  const premiumId = Object.keys(CROPS).find((id) => CROPS[id].premium && (CROPS[id].harvestYield ?? 1) >= 2)!;
  assert.equal(keepSeedFromHarvest(farm, premiumId, 3), 0, '비싼 한 계절 작물은 씨를 받지 않는다');
  farm.seeds = seeds0;
  for (const [h, fs, m] of others) { h.forSale = fs; h.money = m; }
  Object.assign(generalStore, store0);
}

/** 요즘 괴로운 일을 겪은 사람으로 만든다: 무너짐은 긴 층(트라우마)과 짧은 층(지금 품은 괴로운 기억)이 둘 다 높아야 온다 (감정 넓히기 2차, units/coping.ts breakdownOf) */
function crisis(n: { thoughts?: Thought[] }) {
  // 분한 마음(분노). 슬픔·두려움이면 75~94에서 난동 대신 틀어박히므로(다음 단계 7) 난동을 보려는 테스트는 분노를 준다
  n.thoughts = [{ targetId: NO_TARGET, kind: 'grief', feel: 'anger', strength: -60, day: 0, expires: 1_000_000 }];
}

// 동쪽 광산: 성벽 동남쪽 노천 광산에 철·구리 광맥 6개. 다른 광맥처럼 3일이면 다시 드러나고, 곁에서는 조우가 잦다(같은 chance() 한 번에 배율만)
{
  assert.ok(MINE, '지도에 동쪽 광산(type mine)이 있다');
  const inside = ORE_NODES.filter((o) => inMine(o.x, o.y));
  assert.equal(inside.filter((o) => o.ore === 'iron').length, 3, '광산 안 철 광맥 3개');
  assert.equal(inside.filter((o) => o.ore === 'copper').length, 3, '광산 안 구리 광맥 3개');
  assert.ok(inside.every((o) => o.ore === 'iron' || o.ore === 'copper'), '광산에는 철·구리만 있다(금·은·보석은 땅에서 캐지 않는다)');
  const mineOre = inside[0], outsideOre = ORE_NODES.find((o) => !inMine(o.x, o.y, 2))!;
  assert.equal(regrowDaysOf(I(mineOre.x, mineOre.y)), 3, '광산 광맥도 3일 뒤 다시 드러난다');
  assert.equal(regrowDaysOf(I(outsideOre.x, outsideOre.y)), 3, '다른 광맥도 3일');
  // 남문에서 광산 광맥마다 걸어서 닿는다(막힌 곳이 없다)
  const gate = places.find((p) => p.type === 'walk' && p.name === '남문 통로')!;
  const gx = Math.floor((Number(gate.x) + Number(gate.width) / 2) / 8), gy = Math.floor((Number(gate.y) + Number(gate.height)) / 8);
  for (const o of inside) {
    const reach = D8.map(([dx, dy]) => [o.x + dx, o.y + dy]).find(([x, y]) => pass(x, y) && bfs(gx, gy, x, y));
    assert.ok(reach, `남문에서 광산 광맥(${o.x},${o.y})까지 길이 있다`);
  }
  // 종이 지도 기호: 같은 광석 이웃은 한 무리, 구역 한 줄 설명에 철·구리가 들어간다
  const mineNodes = places.filter((p) => p.type === 'oreNode' && inMine(Math.floor(Number(p.x) / 8), Math.floor(Number(p.y) / 8)))
    .map((p) => ({ type: p.type, name: p.name, x: Number(p.x), y: Number(p.y) }));
  const cl = clusterNodes(mineNodes);
  assert.deepEqual(cl.map((c) => c.name).sort(), ['copper', 'iron'], '광산 광맥은 철 무리·구리 무리 둘로 묶인다');
  const line = yieldLine(mineNodes, { x: MINE!.x * 8, y: MINE!.y * 8, width: MINE!.w * 8, height: MINE!.h * 8 });
  assert.ok(line.includes('철') && line.includes('구리'), `구역 설명에 철·구리가 적힌다: ${line}`);
}

// ───────── 한몸박: 다 익은 2×2가 자정에 합쳐지고, 씨앗은 몬스터에게서만 나온다 ─────────
{
  const G_ID = 'oneBodyGourd', gourd = CROPS[G_ID];
  // 밭 한가운데처럼 쓸 빈 네모 자리 (5×3칸)
  const free = (i: number) => !cropRules.plantKind[i];
  const base = cropRules.plantKind.findIndex((_, i) => i % W < W - 6 && i > W && [0, 1, 2].every((y) => [0, 1, 2, 3, 4].every((x) => free(i + y * W + x))));
  const at = (x: number, y: number) => base + y * W + x;
  const ripe = (x: number, y: number, id = G_ID) => { cropRules.plant(at(x, y), id, false); cropRules.plantStage[at(x, y)] = cropRules.ripeStageOf(CROPS[id]); };
  const wipe = () => { for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) cropRules.clearPlant(at(x, y)); };
  const square = (w: number, h: number, id = G_ID) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) ripe(x, y, id); };
  assert.equal(cropRules.bigPlants.size, 0);
  // 세 칸만 익음 / 한 칸이 죽음 / 다른 작물 → 합쳐지지 않는다
  square(2, 2);
  cropRules.plantStage[at(1, 1)] = gourd.growthDays;
  assert.equal(cropRules.mergeRipePlants(), 0, '세 칸만 익으면 기다린다');
  // 실제 자정 성장에서 마지막 칸이 익는 그 밤에 합쳐진다
  const soilKeep = farmSoil.slice(), kindKeep = cropRules.plantKind.slice(), stageKeep = cropRules.plantStage.slice(), dryKeep = cropRules.plantDry.slice();
  farmSoil[at(1, 1)] = WATERED;
  assert.equal(growFarmOvernight('맑음').merged, 1, '마지막 칸이 익은 자정에 합쳐진다');
  farmSoil.set(soilKeep); cropRules.plantKind.set(kindKeep); cropRules.plantStage.set(stageKeep); cropRules.plantDry.set(dryKeep);
  wipe();
  square(2, 2);
  cropRules.plantStage[at(0, 1)] = 3;
  cropRules.plantDry[at(0, 1)] = cropRules.DIE_AT;
  assert.equal(cropRules.mergeRipePlants(), 0, '죽은 칸이 있으면 합쳐지지 않는다');
  wipe();
  square(2, 2, 'lampWheat');
  assert.equal(cropRules.mergeRipePlants(), 0, '한몸박만 합쳐진다');
  wipe();
  square(3, 2);
  assert.equal(cropRules.mergeRipePlants(), 1, '2×3은 하나만');
  assert.equal(cropRules.mergeRipePlants(), 0, '합쳐진 칸은 다시 쓰지 않는다');
  assert.equal(cropRules.harvestQtyAt(at(2, 0)), 1, '남은 칸은 한 통');
  wipe();
  assert.equal(cropRules.bigPlants.size, 0, '칸을 비우면 큰 박도 사라진다');
  square(4, 2);
  assert.equal(cropRules.mergeRipePlants(), 2, '2×4는 둘');
  wipe();
  // 어느 칸을 베어도 6통, 네 칸이 빈다
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    square(2, 2);
    cropRules.mergeRipePlants();
    assert.equal(cropRules.seasonTurnAt(at(x, y), '겨울'), false, '큰 박은 철이 바뀌어도 남는다');
    assert.deepEqual(sickleCropCell(at(x, y), '가을'), { kind: 'harvested', cropId: G_ID, qty: 6 });
    assert.ok([at(0, 0), at(1, 0), at(0, 1), at(1, 1)].every(free) && cropRules.bigPlants.size === 0);
  }
  // 저장하고 불러와도 그대로, 옛 저장(bigPlants 없음)도 열린다. 네 칸이 온전하지 않으면 버린다
  const key = 'midas-deungjan-v15', current = localStorage.getItem(key);
  square(2, 2);
  cropRules.mergeRipePlants();
  saveGame();
  const st = JSON.parse(localStorage.getItem(key)!);
  cropRules.bigPlants.clear();
  loadGame();
  assert.deepEqual([...cropRules.bigPlants], [at(0, 0)], '큰 박이 저장에 남는다');
  delete st.bigPlants;
  localStorage.setItem(key, JSON.stringify(st));
  loadGame();
  assert.equal(cropRules.bigPlants.size, 0, '옛 저장도 열리고, 앞 판의 큰 박이 남지 않는다');
  cropRules.restoreBigPlants([at(0, 0), at(1, 0), at(3, 0), 'x', -5]);
  assert.deepEqual([...cropRules.bigPlants], [at(0, 0)], '온전하고 겹치지 않는 것만 되살린다');
  wipe();
  saveGame();
  if (current === null) localStorage.removeItem(key); else localStorage.setItem(key, current);
  // 가게·농가·취향·축제에는 나오지 않는다
  assert.ok(!STORE_SEEDS.some((w) => w.item === gourd.seedItem), '잡화점은 한몸박 씨앗을 팔지 않는다');
  assert.ok(!cropRules.ORDINARY_CROP_IDS.includes(G_ID) && cropRules.ORDINARY_CROP_IDS.length === CROP_IDS.length - 2, '취향·축제 목록은 전과 같다');
  const seedsKeep = houses[0].seeds;
  houses[0].seeds = { [gourd.seedItem]: 5 };
  assert.equal(inSeasonSeedCount(houses[0], '가을'), 0, 'NPC 농가는 한몸박을 심지 않는다');
  houses[0].seeds = seedsKeep;
  // 씨앗 전리품: 같은 자리·같은 날이면 늘 같고, 센 적은 네 알, 사람이었던 것·물속 생물·도적에게서는 안 나온다
  const foe = (over: Partial<Foe>) => ({ ...makeBear(40, 40), ...over }) as Foe;
  assert.deepEqual(seedDropOf(foe({}), 3), { item: gourd.seedItem, n: 4 });
  assert.deepEqual(seedDropOf(foe({ kind: 'tw' }), 3), { item: gourd.seedItem, n: 4 });
  for (const over of [{ kind: 'bandit' }, { kind: 'squirrel' }, { kind: 'shark' }, { kind: 'tw', origin: '한스' }, { kind: 'tw', aquatic: true }, { kind: 'tw', nameless: true }] as Partial<Foe>[]) assert.equal(seedDropOf(foe(over), 3), null);
  let dogs = 0;
  for (let x = 0; x < 100; x++) for (let d = 0; d < 10; d++) if (seedDropOf(foe({ kind: 'dog', x }), d)) dogs++;
  assert.ok(dogs > 230 && dogs < 370, `들개는 열에 셋쯤 (${dogs}/1000)`);
  // 두 전투 길 모두 주인공 가방에 들어온다. 주민이 잡으면 들어오지 않는다
  const keep = { inv: P.inv, foes: G.foes, money: G.money, crisis: G.crisis, paused: G.paused, sel: G.sel };
  G.crisis = null;
  P.inv = P.inv.slice(0, 4).map((x) => ({ ...x }));
  const seeds = () => countItem(P.inv, gourd.seedItem);
  const b1 = foe({});
  G.foes = [b1];
  killFoe(b1, G.npcs[0]);
  assert.equal(seeds(), 0, '주민이 잡으면 주인공이 얻지 않는다');
  const b2 = foe({});
  G.foes = [b2];
  killFoe(b2, P);
  assert.equal(seeds(), 4);
  const b3 = foe({ x: P.x + 1, y: P.y });
  G.foes = [b3];
  startCombat([b3], '대본', {});
  CB!.kills.push(b3);
  endCombat('win');
  assert.equal(seeds(), 8, '턴제 전투에서 이겨도 나온다');
  // 대치 전투로 쓰러뜨려도 같은 전리품 함수(claimKills)로 나온다
  const b4 = foe({ x: P.x + 1, y: P.y });
  G.foes = [b4];
  const o4 = duelOptions(b4), d4 = newBattle(o4.battle);
  d4.over = 'win';
  const body4 = structuredClone(P.body), st4 = [P.stamina, P.stress] as const;
  applyDuel(d4, b4, o4.start);
  assert.equal(seeds(), 12, '대치 전투에서 이겨도 나온다');
  P.body = body4;
  [P.stamina, P.stress] = st4;
  Object.assign(P, { inv: keep.inv });
  Object.assign(G, { foes: keep.foes, money: keep.money, crisis: keep.crisis, paused: keep.paused, sel: keep.sel });
}

// ── 제작자 모드 (player/creatorMode.ts) ──
{
  const keep = { body: structuredClone(P.body), hunger: P.hunger, stress: P.stress, affl: P.affl, doll: P.doll, money: G.money, foes: G.foes, paused: G.paused, dead: G.dead, sel: G.sel, gone: P.gone, inv: P.inv };
  Object.assign(P, { stress: 0, affl: null, doll: 0, gone: false });
  assert.ok(!creatorOn() && creatorStepMul() === 1 && creatorAttackMul() === 1, '켜지 않은 판은 그대로다');
  enterCreatorMode();
  assert.ok(creatorOn());
  assert.equal(G.money, 100000);
  G.money = 5;
  enterCreatorMode();
  assert.equal(G.money, 5, '다시 켜도 돈을 또 주지 않는다');
  assert.equal(creatorStepMul(), 1 / 3);
  // 공격 10배, 맞아도 그대로, 크게 다쳐야 이어지는 대본도 이어진다
  const foe: Foe = { ...makeBear(P.x + 1, P.y), hp: 1000, max: 1000, armor: 0 };
  G.foes = [foe];
  let low = 0;
  startCombat([foe], '대본', { onLow: () => low++ });
  const foeF = CB!.fighters.find((f) => f.isFoe)!;
  const body = JSON.stringify(P.body);
  const atk = { ...attacksOf(CB!.pc)[0], dmg: [7, 7] as [number, number], acc: 999, bleed: 2, stun: 1 };
  hit(CB!.pc, atk, foeF);
  assert.ok([930, 895].includes(foe.hp), `피해 7이 70(급소 105)이 된다 (남은 체력 ${foe.hp})`);
  for (let i = 0; i < 5; i++) hit(foeF, { ...atk, dmg: [999, 999] }, CB!.pc);
  assert.equal(JSON.stringify(P.body), body, '맞아도 몸이 닳지 않는다');
  assert.ok(!CB!.pc.dead && !CB!.pc.door && !CB!.pc.status.stun && !CB!.pc.status.bleed.length);
  assert.equal(low, 1);
  endCombat('flee');
  // 대치 전투(battle/)에서도 같다: 다치지도 긴장하지도 않고, 주는 피해는 10배
  const duelWith = (creator: boolean) => {
    if (creator) P.creator = true; else delete P.creator;
    const d = newBattle({ ...duelOptions(makeBear(P.x + 1, P.y)).battle, seed: 7, dist: 0 });
    return d;
  };
  assert.equal(duelWith(false).creatorAttack, undefined, '켜지 않은 판에는 배율이 없다');
  const db = duelWith(true);
  assert.equal(db.creatorAttack, 10);
  const partsAt = JSON.stringify(db.hero.parts), stressAt = db.hero.stress;
  const bearHp = db.king.parts.torso.hp;
  // 무기 칸이 빈 주인공은 단검뿐이다: 닿으면 찌르고, 떨어지면 다가간다
  for (let i = 0; i < 12 && !db.over; i++) battleAct(db, (battleActions(db).find((x) => x.ok && x.damage && x.tier !== 'support') ?? battleActions(db).find((x) => x.ok && x.id === 'advance'))!.id);
  assert.equal(JSON.stringify(db.hero.parts), partsAt, '대치 전투에서도 다치지 않는다');
  assert.ok(db.hero.stress <= stressAt && !db.hero.atDoor);
  assert.ok(db.over === 'win' && db.king.parts.torso.hp < bearHp, `곰이 금방 쓰러진다 (${db.over})`);
  // 굶어도 죽지 않는다
  P.body.몸통.hp = 0;
  P.hunger = 9;
  die('시험');
  assert.ok(!G.dead && P.body.몸통.hp === P.body.몸통.max && P.hunger === 0);
  // 가구: 제작법·재료 없이 하나씩 가방에 채운다. 이미 있으면 더 주지 않고, 하나를 놓아 비면 다음 턴에 다시 생긴다
  const kinds = Object.keys(PLACEABLES);
  P.inv = [{ id: 'hoe', n: 1 }];
  creatorStockFurniture();
  for (const k of kinds) assert.equal(countItem(P.inv, k), 1, `제작자 모드면 ${k}가 하나 생긴다`);
  creatorStockFurniture();
  for (const k of kinds) assert.equal(countItem(P.inv, k), 1, `${k}를 겹쳐 주지 않는다`);
  removeItem(P.inv, 'chest', 1);
  stepWorld();
  assert.equal(countItem(P.inv, 'chest'), 1, '놓아서 빈 가구는 다음 턴에 다시 생긴다');
  delete P.creator;
  P.inv = [{ id: 'hoe', n: 1 }];
  creatorStockFurniture();
  assert.ok(kinds.every((k) => countItem(P.inv, k) === 0), '켜지 않은 판에는 가구를 주지 않는다');
  P.creator = true;
  // 저장에 남는다. 켜지 않은 옛 저장을 불러오면 꺼진다
  const key = 'midas-deungjan-v15';
  const current = localStorage.getItem(key);
  G.paused = false;
  saveGame();
  const st = JSON.parse(localStorage.getItem(key)!);
  delete P.creator;
  loadGame();
  assert.ok(creatorOn(), '저장에 남는다');
  delete st.P.creator;
  localStorage.setItem(key, JSON.stringify(st));
  loadGame();
  assert.ok(!creatorOn(), '제작자 모드가 아닌 저장을 불러오면 꺼진다');
  if (current === null) localStorage.removeItem(key); else localStorage.setItem(key, current);
  const { body: b, foes, money, paused, dead, sel, ...p } = keep;
  Object.assign(P, p, { body: b });
  Object.assign(G, { foes, money, paused, dead, sel });
}

// 우리 집 늘리기 1단계: 낚시꾼의 집을 우물 오른쪽으로 옮기고, 오른쪽 축사 터와 새 방 넷을 지도에 둔다
// (docs/homestead-upgrade-request.md 3·7장, 테스트 2번). 새 방은 아직 아무 문과도 이어지지 않는다
{
  initVillage();
  const rect = (name: string) => {
    const p = places.find((q) => q.type === 'warp' && q.name === name);
    assert.ok(p, `${name} 방이 지도에 있어야 함`);
    return { x: Number(p.x) / 8, y: Number(p.y) / 8, w: Number(p.width) / 8, h: Number(p.height) / 8 };
  };
  // 낚시꾼의 집: 문은 (195,158), 집 안 방 자리는 예전 그대로(옛 저장의 사람·물건이 그 좌표를 쓴다)
  assert.deepEqual([fishHouse.door[0], fishHouse.door[1]], [195, 158], '낚시꾼의 집 문이 우물 오른쪽 새 자리에 있어야 함');
  assert.deepEqual([fishHouse.warp?.x, fishHouse.warp?.y], [100, 368], '낚시꾼의 집 실내 방은 옮기지 않는다');
  assert.deepEqual(warpIn.get(I(...fishHouse.door)), fishHouse.warp!.exit, '새 문이 실내 방으로 이어져야 함');
  const front: [number, number] = [fishHouse.door[0], fishHouse.door[1] + 1];
  const southGate = place('남쪽 농지길'); // 남문을 지나 성 밖 남쪽 길 끝
  assert.ok(bfs(...front, ...southGate), '낚시꾼의 집 문 앞에서 남문을 지나 성 밖까지 걸어갈 수 있어야 함');
  assert.ok(bfs(...fishHouse.warp!.exit, ...southGate), '집 안에서 나와 남문까지 갈 수 있어야 함');
  assert.ok(bfs(...front, homeWell[0], homeWell[1] + 1), '우물에 그대로 닿아야 함');
  const homeDoor = B.find((b) => b.name === '주인공 집')!.door;
  assert.ok(bfs(homeDoor[0], homeDoor[1] + 1, 180, 160), '주인공 집에서 밭에 그대로 닿아야 함');
  // 골목이 밭을 넓힐 자리(x 173~186, y 161~166)를 지나지 않는다
  for (let y = 161; y <= 166; y++) for (let x = 173; x <= 186; x++) assert.notEqual(tile[I(x, y)], ROAD, `(${x},${y}) 밭 넓힐 자리에 길이 나면 안 됨`);
  // 축사 터 둘: 집(177..185) 양옆에 한 칸씩 띄워 대칭이다. 게임은 [0]을 왼쪽으로 읽는다
  assert.equal(BARN_LOTS.length, 2, '축사 터가 둘이어야 함');
  const [lotL, lotR] = BARN_LOTS;
  assert.deepEqual([lotL.x, lotL.y, lotL.w, lotL.h, lotR.x, lotR.y, lotR.w, lotR.h], [169, 144, 7, 6, 187, 144, 7, 6]);
  assert.equal(177 - (lotL.x + lotL.w), lotR.x - 186, '두 터가 집과 같은 간격이어야 함');
  for (let y = lotR.y; y < lotR.y + lotR.h; y++) for (let x = lotR.x; x < lotR.x + lotR.w; x++) {
    assert.equal(bidA[I(x, y)], -1, `오른쪽 축사 터 (${x},${y})는 빈터여야 함`);
    assert.ok(pass(x, y), `오른쪽 축사 터 (${x},${y})에 나무·소품이 없어야 함`);
  }
  // 새 방 넷: 정한 자리·크기이고, 증축 전에 열 부분('… 1차')이 출구를 품는다. 아직 어느 문도 이 방으로 이어지지 않는다
  const NEW_ROOMS: [string, number, number, number, number][] = [
    ['주인공 축사 오른쪽', 281, 277, 28, 13], ['주인공 큰 축사 왼쪽', 109, 271, 56, 20],
    ['주인공 큰 축사 오른쪽', 175, 275, 56, 20], ['우리 집 지하실', 241, 271, 30, 18],
  ];
  const inR = (r: { x: number; y: number; w: number; h: number }, [x, y]: [number, number]) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  for (const [name, x, y, w, h] of NEW_ROOMS) {
    const r = rect(name);
    assert.deepEqual([r.x, r.y, r.w, r.h], [x, y, w, h], `${name} 자리`);
    const ex = places.find((q) => q.type === 'warpExit' && q.name === `${name} 출구`)!;
    const exit: [number, number] = [Math.floor(Number(ex.x) / 8), Math.floor(Number(ex.y) / 8)];
    assert.ok(inR(r, exit), `${name} 출구가 방 안에 있어야 함`);
    const part = places.find((q) => q.type === 'roomPart' && q.name === `${name} 1차`);
    if (name !== '주인공 축사 오른쪽') {
      assert.ok(part, `${name}에 1차로 열 부분이 있어야 함`);
      assert.ok(inR({ x: Number(part.x) / 8, y: Number(part.y) / 8, w: Number(part.width) / 8, h: Number(part.height) / 8 }, exit), `${name} 1차 부분이 출구를 품어야 함`);
    }
    for (const to of [...warpIn.values(), ...warpOut.values()]) assert.ok(!inR(r, to as [number, number]), `${name}으로 이어진 문이 아직 없어야 함`);
  }
  assert.ok(!B.some((b) => b.cellar && b.name === '주인공 집'), '지하실 공사 전에는 주인공 집에 지하가 없다');
  const st = places.find((q) => q.type === 'cellarStairs' && q.name === '우리 집 지하실 계단')!;
  const stairs: [number, number] = [Math.floor(Number(st.x) / 8), Math.floor(Number(st.y) / 8)];
  const home = B.find((b) => b.name === '주인공 집')!;
  assert.ok(home.floors.some(([x, y]) => x === stairs[0] && y === stairs[1]), '지하실 계단 칸은 주인공 집 바닥이어야 함');
  assert.ok(!home.floors.some(([x, y]) => x === stairs[0] && y === stairs[1] - 1), '계단 칸은 바닥 맨 윗줄(북쪽 벽 아래)이어야 함');
  // 옛 저장: 새 낚시꾼의 집 자리에 서 있던 사람은 불러올 때 가까운 빈칸으로 옮겨진다
  const key = 'midas-deungjan-v15';
  const before = localStorage.getItem(key);
  G.paused = false;
  saveGame();
  const saved = JSON.parse(localStorage.getItem(key)!);
  saved.npcs[0].x = 194; saved.npcs[0].y = 155;
  localStorage.setItem(key, JSON.stringify(saved));
  loadGame();
  const moved = G.npcs[0];
  assert.ok(pass(moved.x, moved.y) && Math.max(Math.abs(moved.x - 194), Math.abs(moved.y - 155)) <= 6, `새 집 자리에 서 있던 사람이 곁 빈칸으로 옮겨져야 함 (${moved.x},${moved.y})`);
  if (before === null) localStorage.removeItem(key); else localStorage.setItem(key, before);
}

// 우리 집 늘리기 2단계: 목수의 "집을 손본다" 공사 목록, 공사 기록 G.homeOrder, 오른쪽 외양간
// (docs/homestead-upgrade-request.md 2·3장, 테스트 1·3·4번)
{
  initVillage();
  const key = 'midas-deungjan-v15';
  const keep = localStorage.getItem(key);
  G.paused = false;
  const carp = activeCarpenter()!;
  const rightW = HOME_WORKS.find((w) => w.kind === 'barnRight')!;
  const leftW = HOME_WORKS.find((w) => w.kind === 'barnLeft')!;
  const setHeld = (id: string, n: number) => {
    while (countItem(P.inv, id) > 0) removeItem(P.inv, id, countItem(P.inv, id));
    if (n) addItem(P.inv, id, n);
  };
  assert.equal(G.homeOrder, null, '새 게임은 맡긴 공사 없이 시작한다');
  assert.deepEqual(openHomeWorks().map((w) => w.kind), ['barnLeft', 'barnRight'], '처음 목록에는 두 외양간이 보여야 함');
  // 왼쪽 없이는 오른쪽을 맡길 수 없다. 아무것도 줄지 않는다
  G.money = 1000;
  setHeld('wood', 40);
  setHeld('stone', 30);
  assert.equal(workBlocker(rightW), '왼쪽 외양간이 먼저 있어야 한다');
  assert.equal(orderHomeWork(carp, 'barnRight').ok, false, '왼쪽 외양간 없이 오른쪽을 맡길 수 없어야 함');
  assert.deepEqual([G.money, countItem(P.inv, 'wood'), countItem(P.inv, 'stone'), G.homeOrder], [1000, 40, 30, null], '못 맡긴 공사는 아무것도 가져가지 않아야 함');
  // 왼쪽 외양간을 맡기면 공사 중에는 다른 공사를 못 맡긴다
  const carpMoney = carp.home.money;
  assert.equal(orderHomeWork(carp, 'barnLeft').ok, true);
  assert.equal(G.money, 1000 - leftW.cost);
  assert.equal(carp.home.money, carpMoney + leftW.cost, '공사 값은 목수 집으로 간다');
  assert.equal(workBlocker(rightW), '목수가 다른 공사를 하는 중이다');
  assert.equal(orderHomeWork(carp, 'barnRight').ok, false, '공사 중에는 다른 공사를 못 맡긴다');
  assert.deepEqual([G.money, countItem(P.inv, 'wood'), countItem(P.inv, 'stone')], [1000 - leftW.cost, 40, 30]);
  // 공사 중에 저장하고 불러와도 정한 날에 끝난다
  const order = { ...G.homeOrder! };
  saveGame();
  loadGame();
  assert.deepEqual(G.homeOrder, order, '불러온 뒤에도 같은 공사가 같은 날 끝나야 함');
  // 옛 저장의 barnOrder는 왼쪽 외양간 공사로 읽는다
  const old = JSON.parse(localStorage.getItem(key)!);
  delete old.homeOrder;
  old.barnOrder = { startedAt: order.startedAt, finishAt: order.finishAt, carpenterId: order.carpenterId };
  localStorage.setItem(key, JSON.stringify(old));
  loadGame();
  assert.deepEqual(G.homeOrder, { kind: 'barnLeft', startedAt: order.startedAt, finishAt: order.finishAt, carpenterId: order.carpenterId }, '옛 저장의 축사 공사는 왼쪽 외양간 공사로 이어져야 함');
  G.mins = order.finishAt - 1;
  stepHomeOrder();
  assert.equal(playerBarnState(), 'building', '정한 날 전에는 서지 않는다');
  G.mins = order.finishAt;
  stepHomeOrder();
  assert.equal(G.homeOrder, null);
  assert.equal(G.barns.filter((b) => b.homeIdx === P.home.id).length, 1, '정한 날에 왼쪽 외양간이 서야 함');
  // 오른쪽: 돈·재료가 모자라면 까닭을 보이고 아무것도 줄지 않는다
  const carp2 = activeCarpenter()!;
  setHeld('stone', 15);
  assert.equal(workBlocker(rightW), '돌 15개가 모자란다');
  G.money = 100;
  assert.equal(workBlocker(rightW), '돈 50닢이 모자란다');
  assert.equal(orderHomeWork(carp2, 'barnRight').ok, false);
  assert.deepEqual([G.money, countItem(P.inv, 'wood'), countItem(P.inv, 'stone'), G.homeOrder], [100, 40, 15, null]);
  // 다 갖추면 맡긴다. 돈과 재료를 한 번에 낸다
  G.money = 1000;
  setHeld('stone', 30);
  const carp2Money = carp2.home.money;
  assert.equal(workBlocker(rightW), null);
  assert.equal(orderHomeWork(carp2, 'barnRight').ok, true);
  assert.deepEqual([G.money, countItem(P.inv, 'wood'), countItem(P.inv, 'stone'), carp2.home.money], [850, 0, 0, carp2Money + 150], '150닢과 나무 40·돌 30을 낸다');
  G.mins = G.homeOrder!.finishAt;
  stepHomeOrder();
  // 오른쪽 외양간이 (187,144)에 서고, 문 앞까지 걸어갈 수 있다. 두 외양간은 집 양옆에 대칭이다
  const barnL = G.barns.find((b) => b.homeIdx === P.home.id && !b.side)!;
  const barnR = G.barns.find((b) => b.homeIdx === P.home.id && b.side === 'R')!;
  assert.ok(barnR, '오른쪽 외양간이 서야 함');
  assert.deepEqual([barnR.x, barnR.y, barnR.w, barnR.h], [187, 144, 7, 6]);
  const doorL = B[barnL.bid!].door, doorR = B[barnR.bid!].door;
  assert.equal(tile[I(...doorR)], DOOR);
  assert.deepEqual([doorL[0] + doorR[0], doorL[1]], [2 * 181, doorR[1]], '두 외양간 문이 집 가운데를 두고 대칭이어야 함');
  const homeDoor = P.home.door;
  assert.ok(bfs(homeDoor[0], homeDoor[1] + 1, doorR[0], doorR[1] + 1), '집 앞에서 오른쪽 외양간 문 앞까지 걸어갈 수 있어야 함');
  assert.deepEqual(warpIn.get(I(...doorR)), BARN_ROOM_R!.exit, '오른쪽 외양간 문은 오른쪽 방으로 이어진다');
  assert.deepEqual(warpOut.get(I(...BARN_ROOM_R!.exit)), doorR);
  // 세 번째는 없다: 목록에서 외양간이 빠지고 더 맡길 수 없다
  assert.deepEqual(openHomeWorks().map((w) => w.kind), [], '다 지은 공사는 목록에서 빠져야 함');
  assert.equal(orderHomeWork(carp2, 'barnRight').ok, false);
  assert.equal(orderHomeWork(carp2, 'barnLeft').ok, false);
  assert.equal(G.money, 850);
  // 오른쪽 가축은 저장하고 불러와도 오른쪽 외양간에 있다
  const hen = addAnimalToHouse(P.home, 'chicken', false, 'R')!;
  assert.equal(bidA[I(hen.x, hen.y)], barnR.bid, '오른쪽에 들인 닭은 오른쪽 외양간 바닥에 있어야 함');
  const sides = G.barns.map((b) => [b.homeIdx, b.bid, b.side ?? 'L']);
  saveGame();
  loadGame();
  assert.deepEqual(G.barns.map((b) => [b.homeIdx, b.bid, b.side ?? 'L']), sides, '불러온 뒤에도 외양간 번호와 쪽이 같아야 함');
  const hen2 = G.animals.find((a) => a.id === hen.id)!;
  const barnR2 = G.barns.find((b) => b.homeIdx === P.home.id && b.side === 'R')!;
  assert.equal(bidA[I(hen2.x, hen2.y)], barnR2.bid, '불러온 뒤에도 오른쪽 닭은 오른쪽 외양간에 있어야 함');
  assert.deepEqual(warpIn.get(I(...B[barnR2.bid!].door)), BARN_ROOM_R!.exit);
  if (keep === null) localStorage.removeItem(key); else localStorage.setItem(key, keep);
}

// ── [제작] 탭 (docs/craft-tab-request.md 4절): 배운 것은 재료만 있으면 몇 번이든, 안 배운 것은 배우는 곳만 ──
{
  const keep = { inv: P.inv, known: P.knownRecipes, creator: P.creator, machines: G.placedMachines };
  delete P.creator;
  G.placedMachines = [];
  // 1) 배운 제작법은 재료가 있는 한 몇 번이든: 나무 30이면 나무 상자 3개, 네 번째는 막힌다
  P.knownRecipes = ['chest'];
  P.inv = [{ id: 'wood', n: 30 }];
  assert.equal(craftableCount(P, 'chest'), 3, '나무 30이면 상자를 3번 만든다');
  for (let k = 0; k < 3; k++) assert.equal(craft(P, 'chest').ok, true, `${k + 1}번째 상자`);
  const fourth = craft(P, 'chest');
  assert.ok(!fourth.ok && fourth.msg.includes('재료가 모자란다'), '네 번째는 재료가 모자라 막힌다');
  assert.equal(countItem(P.inv, 'chest'), 3);
  // 4) 지금 몇 번: 재료마다 floor(가진/필요)의 가장 작은 값 (작업대: 나무 20·돌 5)
  P.inv = [{ id: 'wood', n: 45 }, { id: 'stone', n: 22 }];
  assert.equal(craftableCount(P, 'workbench'), 2, '나무 45·돌 22면 작업대 2개');
  // 2) 안 배운 것은 craft가 막고, 목록에는 가르치는 사람과 값이 담긴다
  assert.equal(craft(P, 'workbench').ok, false, '안 배운 작업대는 못 만든다');
  const rows = craftRows(P);
  const wb = rows.find((r) => r.id === 'workbench')!;
  assert.ok(!wb.known && !wb.ready && wb.learn[0].includes('목수') && wb.learn[0].includes(`${RECIPES.workbench.learnCost}닢`), '작업대 줄에 목수·값이 담긴다');
  // 3) 용광로는 작업대를 배우기 전이면 '먼저 작업대'가 담긴다
  const fu = rows.find((r) => r.id === 'furnace')!;
  assert.ok(fu.learn[0].includes('대장장이') && fu.learn.some((l) => l.includes('먼저') && l.includes('작업대')), '용광로 줄에 먼저 작업대');
  // 순서: 지금 만들 수 있는 것 → 배웠지만 막힌 것 → 안 배운 것
  P.inv = [{ id: 'wood', n: 10 }];
  assert.deepEqual(craftRows(P).map((r) => r.id), ['chest', 'workbench', 'furnace'], '만들 수 있는 상자가 맨 위');
  P.inv = [];
  assert.equal(craftRows(P)[0].id, 'chest', '배운 것은 막혀도 안 배운 것보다 위');
  assert.ok(craftRows(P).every((r) => !r.ready));
  // 작업대 곁 조건은 그대로다
  P.knownRecipes = ['chest', 'workbench', 'furnace'];
  P.inv = [{ id: 'stone', n: 25 }, { id: 'oreCoal', n: 5 }];
  const far = craftRows(P).find((r) => r.id === 'furnace')!;
  assert.ok(far.known && !far.ready && far.lacks.some((l) => l.includes('작업대 곁')), '작업대 곁이 아니면 막힌다');
  // 5) 제작자 모드면 안 배운 것도 만든다. 끄면 다시 막히고 P.knownRecipes는 그대로다
  P.knownRecipes = [];
  P.inv = [{ id: 'wood', n: 20 }, { id: 'stone', n: 5 }];
  P.creator = true;
  assert.ok(knows(P, 'furnace') && craftRows(P).every((r) => r.known), '제작자 모드는 모두 안다');
  assert.equal(craft(P, 'workbench').ok, true, '제작자 모드는 안 배운 작업대도 만든다');
  assert.deepEqual(P.knownRecipes, [], '배운 목록은 건드리지 않는다');
  delete P.creator;
  P.inv = [{ id: 'wood', n: 20 }, { id: 'stone', n: 5 }];
  assert.equal(craft(P, 'workbench').ok, false, '끄면 다시 막힌다');
  // 6) [C]·톱니 메뉴 '제작 (C)'는 소지품 창의 [제작] 탭을 연다
  closePanel();
  bagView.craft = false;
  openCraft();
  assert.ok(panel.kind === 'bag' && bagView.craft, '제작 탭이 열린다');
  closePanel();
  bagView.craft = false;
  Object.assign(P, { inv: keep.inv, knownRecipes: keep.known });
  if (keep.creator) P.creator = keep.creator; else delete P.creator;
  G.placedMachines = keep.machines;
}

// 빈 집과 서랍 5칸 (home-horse-smelting-request.md 1단계): 주인공 집 궤짝은 서랍이라 부르고, 물건은 5가지까지 넣는다.
// 같은 종류는 더 넣고, 빼기는 늘 된다. 5가지 넘게 든 옛 저장은 그대로 열리고 빼기만 된다
{
  const h = P.home!;
  const keep = { inv: P.inv, chest: h.chest, x: P.x, y: P.y };
  const spot = houseSpots(h).chest;
  [P.x, P.y] = spot;
  h.chest = { money: 0, items: {} };
  P.inv = [{ id: 'wood', n: 3 }, { id: 'stone', n: 3 }, { id: 'oreCoal', n: 3 }, { id: 'oreCopper', n: 3 }, { id: 'oreIron', n: 3 }, { id: 'fiberLinen', n: 3 }];
  const labels = () => frontChoiceLabels();
  // 선택지가 다섯 개를 넘으면 네 개씩 쪽으로 나뉘고, 쪽 끝 자리가 '다른 선택지 ▶'다 (ui/choice.ts visibleOpts). 지금 쪽을 따라간다
  let page = 0;
  const pick = (needle: string) => {
    // 글이 길어 여러 쪽이면 선택지는 마지막 쪽에서만 받는다. Esc는 글만 넘기고 선택지 쪽에서는 아무것도 하지 않는다
    for (let k = 0; k < 6; k++) dialogKey('Escape');
    const all = labels();
    const idx = all.findIndex((l) => l.includes(needle));
    assert.ok(idx >= 0, `선택지 '${needle}' (실제: ${all.join(' | ')})`);
    if (all.length <= 5) { dialogKey(String(idx + 1)); return; }
    const pages = Math.ceil(all.length / 4);
    while (page !== Math.floor(idx / 4)) {
      dialogKey(String(Math.min(4, all.length - page * 4) + 1));
      page = (page + 1) % pages;
    }
    dialogKey(String(idx - page * 4 + 1));
    if (labels() !== all && labels().join() !== all.join()) page = 0; // 골라서 창이 새로 열렸다
  };
  const putLabel = (name: string) => labels().find((l) => l.includes(name) && l.includes('넣기'));
  openStorageMenu({ nearPantry: false, nearChest: true });
  assert.ok(frontText().includes('서랍'), '주인공 집 궤짝은 서랍으로 보인다');
  pick('넣는다');
  for (const name of ['나무', '돌', '석탄', '구리 광석', '철광석']) pick(`${name} 1개 넣기`);
  assert.equal(drawerKinds(h.chest.items), DRAWER_KINDS, '다섯 가지가 들었다');
  // 여섯째 종류는 못 넣는다(아무것도 빠지지 않는다), 같은 종류는 더 넣는다
  assert.ok(drawerRefuses(h.chest.items, 'fiberLinen') && !drawerRefuses(h.chest.items, 'wood'));
  const linenBefore = countItem(P.inv, 'fiberLinen');
  pick(putLabel('아마 줄기')!);
  assert.equal(countItem(P.inv, 'fiberLinen'), linenBefore, '여섯째 종류는 들어가지 않는다');
  assert.ok(!h.chest.items.fiberLinen);
  assert.ok(frontText().includes(DRAWER_FULL_MSG), '왜 못 넣는지 보인다');
  pick('나무 1개 넣기');
  assert.equal(h.chest.items.wood, 2, '같은 종류는 더 들어간다');
  // 한 종류를 다 빼면 다시 새 종류가 들어간다
  pick('뒤로');
  pick('꺼낸다');
  pick('석탄 1개 꺼내기');
  assert.ok(!drawerRefuses(h.chest.items, 'fiberLinen'), '하나를 비우면 새 종류 자리가 난다');
  pick('뒤로');
  pick('그만둔다');
  // 5가지 넘게 든 옛 저장: 그대로 불러오고, 빼기는 되며 새 종류는 막힌다
  h.chest = { money: 4, items: { wood: 1, stone: 1, oreCoal: 1, oreCopper: 1, oreIron: 1, fiberLinen: 1, fiberCotton: 1 } };
  saveGame();
  loadGame();
  const h2 = P.home!;
  assert.equal(drawerKinds(h2.chest!.items), 7, '넘친 서랍도 그대로 열린다');
  assert.ok(drawerRefuses(h2.chest!.items, 'fiberGrass') && !drawerRefuses(h2.chest!.items, 'wood'));
  Object.assign(P, { inv: keep.inv, x: keep.x, y: keep.y });
  h2.chest = keep.chest;
}

// 용광로 5:1과 큰 용광로 화면 (home-horse-smelting-request.md 2단계): 구리·철 주괴는 광석 5 + 석탄 1. 하나라도 모자라면 아무것도 빠지지 않는다.
// 창은 ui/furnacePanel.ts. 누르기(hitAt)와 키(furnaceKey) 둘 다로 고르고, 넣고, 꺼내고, 닫는다
{
  const keep = { inv: P.inv, mins: G.mins, paused: G.paused, machines: G.placedMachines };
  assert.deepEqual(SMELT.ingotBronze.input, { oreCopper: 2, oreTin: 1, oreCoal: 1 }, '청동은 그대로다');
  for (const [bar, ore] of [['ingotCopper', 'oreCopper'], ['ingotIron', 'oreIron']]) {
    const m: PlacedMachine = { i: 0, kind: 'furnace' };
    P.inv = [];
    addItem(P.inv, ore, 4);
    addItem(P.inv, 'oreCoal', 1);
    assert.equal(startSmelt(P, m, bar).ok, false, `${ore} 4개로는 넣지 못한다`);
    assert.deepEqual([countItem(P.inv, ore), countItem(P.inv, 'oreCoal'), m.job], [4, 1, undefined], '아무것도 빠지지 않는다');
    addItem(P.inv, ore, 1);
    assert.equal(startSmelt(P, m, bar).ok, true);
    assert.equal(countItem(P.inv, ore) + countItem(P.inv, 'oreCoal'), 0);
    G.mins += SMELT[bar].mins - 1;
    assert.equal(collectSmelt(P, m).ok, false, '정한 시간 전에는 꺼내지 못한다');
    G.mins += 1;
    assert.equal(collectSmelt(P, m).ok, true);
    assert.equal(countItem(P.inv, bar), 1, '주괴 하나가 나온다');
  }

  const browser = globalThis as Record<string, unknown>;
  const was = { document: browser.document, Image: browser.Image };
  browser.document = { querySelector: () => null, createElement: () => ({ getContext: () => ({ save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, fillRect() {}, strokeRect() {}, drawImage() {}, getImageData: () => ({ data: [] }), putImageData() {} }) }) };
  browser.Image = class { onload?: () => void; set src(_url: string) { this.onload?.(); } };
  try {
    initScreen();
    // 화면 전체를 훑어 그 단추를 눌러 본다. 없거나(흐림) 다른 것에 가려지면 false
    const tap = (id: string) => {
      clearHits();
      drawPanels();
      for (let y = 0; y < 180; y += 2) for (let x = 0; x < 320; x += 2) {
        const hit = hitAt(x, y);
        if (hit?.id === id) { hit.fn(); return true; }
      }
      return false;
    };
    const m: PlacedMachine = { i: 0, kind: 'furnace' };
    P.inv = [];
    addItem(P.inv, 'oreIron', 5);
    addItem(P.inv, 'oreCopper', 3);
    addItem(P.inv, 'oreCoal', 1);
    openMachineMenu(P, m);
    assert.ok(furnaceOpen() && panelOpen() && G.paused, '용광로를 쓰면 큰 창이 열리고 시간이 멈춘다');
    assert.equal(dialogOpen(), false);
    assert.equal(furnacePicked(), 'ingotIron', '지금 넣을 수 있는 주괴를 먼저 고른다');
    assert.deepEqual(smeltParts(P, 'ingotCopper').map((p) => `${p.name} ${p.have}/${p.need}`), ['구리 광석 3/5', '석탄 1/1']);
    assert.equal(tap('fn-row-ingotCopper'), true);
    assert.equal(furnacePicked(), 'ingotCopper');
    assert.equal(tap('fn-put'), false, '모자라면 넣는다 단추가 눌리지 않는다');
    furnaceKey('Enter');
    assert.equal(m.job, undefined, '키로도 넣지 못한다');
    assert.equal(tap('fn-take'), false, '빈 용광로에서는 꺼내지 못한다');
    furnaceKey('ArrowDown');
    assert.equal(furnacePicked(), 'ingotIron');
    assert.equal(tap('fn-put'), true);
    assert.equal(m.job?.out, 'ingotIron');
    assert.equal(tap('fn-take') || tap('fn-pickup'), false, '녹는 동안은 꺼내지도 들지도 못한다');
    tap('fn-close');
    assert.ok(!furnaceOpen() && !panelOpen() && !G.paused, '닫으면 시간이 다시 흐른다');
    G.mins = m.job!.readyAt;
    openMachineMenu(P, m);
    assert.equal(tap('fn-take'), true);
    assert.deepEqual([countItem(P.inv, 'ingotIron'), m.job], [1, undefined]);
    furnaceKey('Escape');
    assert.equal(furnaceOpen(), false, 'Esc로 닫는다');
    // 빈 용광로는 창에서 들어 가방에 넣고, 창은 닫힌다
    G.placedMachines = [m];
    openMachineMenu(P, m);
    assert.equal(tap('fn-pickup'), true);
    assert.deepEqual([countItem(P.inv, 'furnace'), G.placedMachines.length, furnaceOpen()], [1, 0, false]);
  } finally {
    closePanel();
    browser.document = was.document;
    browser.Image = was.Image;
  }
  P.inv = keep.inv;
  G.mins = keep.mins;
  G.paused = keep.paused;
  G.placedMachines = keep.machines;
}

// 도끼와 쇠 곡괭이를 처음부터 (tools-hotbar-ore-request.md 3장): 새 판은 아이템 줄 5·6번에 가지고 시작하고, 파는 곳은 없다.
// 사서 쓰던 옛 저장은 불러올 때 한 번만 없는 것을 챙겨 준다. 맡긴 것·상자에 둔 것은 가진 것이라 둘이 되지 않는다
{
  assert.deepEqual(startingInventory().map((s) => s.id), ['hoe', 'wateringCan', 'sickle', 'seed', 'axe', 'pickaxe']);
  const keep = { inv: P.inv.map((s) => ({ ...s })), tier: P.toolTier, up: P.toolUpgrade, steps: P.firstSteps, chests: G.placedChests };
  P.toolTier = undefined;
  assert.deepEqual([tieredName(P, 'pickaxe'), tieredName(P, 'axe')], ['쇠 곡괭이', '도끼'], '기본 곡괭이만 쇠 곡괭이라 부른다');
  assert.deepEqual([sellPrice('axe'), sellPrice('pickaxe')], [null, null], '가게는 도끼·곡괭이를 사 주지 않는다');
  const keeper = G.npcs.find((n) => n.job.startsWith('잡화점') && !n.dead) ?? G.npcs[0];
  openStore(keeper, '어서 와');
  assert.ok(!storeSnapshot().entries.some((e) => e.icon === 'axe' || e.icon === 'pickaxe'), '잡화점도 팔지 않는다');
  closeStore();

  type RawSave = { P: Record<string, unknown>; placedChests: unknown };
  const loadOld = (edit: (raw: RawSave) => void) => {
    saveGame();
    const raw = JSON.parse(localStorage.getItem('midas-deungjan-v15')!) as RawSave;
    delete raw.P.startTools;
    raw.P.toolUpgrade = undefined;
    raw.placedChests = [];
    edit(raw);
    localStorage.setItem('midas-deungjan-v15', JSON.stringify(raw));
    loadGame();
  };
  const basic = [{ id: 'hoe', n: 1 }, { id: 'wateringCan', n: 1 }, { id: 'sickle', n: 1 }, { id: 'seed', n: 4 }];
  const tools = () => [countItem(P.inv, 'axe'), countItem(P.inv, 'pickaxe')];
  // 둘 다 없던 판: 빈 아이템 줄 칸에 들어가고 첫걸음 번호가 하나 당겨진다
  loadOld((raw) => { raw.P.inv = basic; raw.P.firstSteps = 3; });
  assert.deepEqual(P.inv.slice(0, 6).map((s) => s.id), ['hoe', 'wateringCan', 'sickle', 'seed', 'axe', 'pickaxe']);
  assert.equal(P.firstSteps, 2);
  // 한 번만 한다
  saveGame();
  loadGame();
  assert.deepEqual([...tools(), P.firstSteps], [1, 1, 2], '다시 불러와도 또 옮기지 않는다');
  // 첫 단계였으면 그대로 첫 단계, 다 마쳤으면 그대로 마친 것, 열리지 않았으면 그대로 닫힌 것
  for (const [was, now] of [[0, 0], [5, FIRST_STEPS.length], [undefined, undefined]]) {
    loadOld((raw) => { raw.P.inv = basic; raw.P.firstSteps = was; });
    assert.equal(P.firstSteps, now);
  }
  // 이미 가졌거나, 맡겼거나, 상자에 둔 것은 더 주지 않는다
  loadOld((raw) => { raw.P.inv = [...basic, { id: 'axe', n: 1 }]; raw.P.toolUpgrade = { tool: 'pickaxe', tier: 1, readyDay: 99999 }; });
  assert.deepEqual(tools(), [1, 0]);
  loadOld((raw) => { raw.P.inv = basic; raw.placedChests = [{ i: 0, money: 0, items: { axe: 1 } }]; });
  assert.deepEqual(tools(), [0, 1]);
  // 아이템 줄도 가방도 꽉 찼어도 잃지 않는다
  const full = Object.keys(ITEM_NAMES).filter((id) => id !== 'axe' && id !== 'pickaxe').slice(0, HOTBAR_SLOTS + BAG_SLOTS).map((id) => ({ id, n: 1 }));
  loadOld((raw) => { raw.P.inv = full; });
  assert.deepEqual(tools(), [1, 1]);

  P.inv = keep.inv;
  P.toolTier = keep.tier;
  P.toolUpgrade = keep.up;
  P.firstSteps = keep.steps;
  G.placedChests = keep.chests;
  saveGame();
}

// 아이템 줄 10칸 (tools-hotbar-ore-request.md 4장): 손 10칸 + 가방 20칸. 8칸이던 저장은 가방 앞에 빈 칸 2개를 한 번만 끼운다
{
  const keep = { inv: P.inv.map((s) => ({ ...s })), hand: P.hand, dew: G.pdew };
  assert.deepEqual([HOTBAR_SLOTS, BAG_FIRST, BAG_SLOTS], [10, 10, 20]);
  assert.deepEqual([0, 8, 9].map(slotKey), ['1', '9', '0'], '10번 칸은 0으로 적는다');
  assert.deepEqual(['1', '9', '0', 'e', 'F1'].map(slotOfKey), [0, 8, 9, -1, -1], '0 키는 10번 칸을 고른다');

  P.inv = padHotbar(startingInventory());
  addItem(P.inv, 'bread', 2);
  assert.equal(P.inv[10].id, 'bread', '새 물건은 가방 첫 칸으로');
  assert.equal(moveSlot(P.inv, BAG_FIRST, 9), true);
  assert.equal(P.inv[9].id, 'bread', '10번 칸에 놓을 수 있다');
  assert.equal(moveSlot(P.inv, 9, BAG_FIRST), true, '다시 가방으로 뺄 수 있다');
  G.pdew = 1;
  assert.equal(putRelicInSlot(P.inv, 'dew', 9), true);
  P.hand = 9;
  assert.equal(heldRelic(), 'dew', '10번 칸의 유물도 손에 든다');

  // 가방이 차도 손 칸에 빈칸이 있으면 받고, 30칸이 다 차면 받지 않는다
  P.inv = padHotbar([]);
  const kinds = Object.keys(ITEM_NAMES).filter((id) => id !== 'bread');
  for (const id of kinds.slice(0, 29)) assert.equal(addItem(P.inv, id, 1), true);
  assert.deepEqual([bagUsed(P.inv), hasRoom(P.inv, 'bread')], [20, true]);
  addItem(P.inv, kinds[29], 1);
  assert.equal(hasRoom(P.inv, 'bread'), false);

  // 판 2 저장 (8칸, 7번 칸에 유물, 가방에 둘)
  saveGame();
  const raw = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  raw.P.inv = [...startingInventory(), { id: 'relic:dew', n: 0 }, { id: '', n: 0 }, { id: 'bread', n: 3 }, { id: 'stone', n: 2 }];
  raw.P.invLayout = 2;
  raw.P.hand = 6;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(raw));
  for (let k = 0; k < 2; k++) {
    loadGame();
    assert.deepEqual(P.inv.slice(BAG_FIRST).map((s) => `${s.id}${s.n}`), ['bread3', 'stone2'], '가방 물건은 순서 그대로');
    assert.deepEqual([heldRelic(), P.inv[7].id, P.inv[8].id, P.inv[9].id], ['dew', '', '', ''], '유물은 7번 칸 그대로, 새 칸은 빈다');
    saveGame(); // 다시 저장하고 불러와도 밀리지 않는다
  }
  P.inv = keep.inv;
  P.hand = keep.hand;
  G.pdew = keep.dew;
  saveGame();
}

// 돌 광맥·광맥 3일·곡괭이 단계·석탄 사기·[도구 강화] (tools-hotbar-ore-request.md 5·6장)
{
  const keep = {
    inv: P.inv.map((s) => ({ ...s })), hand: P.hand, x: P.x, y: P.y, facing: P.facing, tier: P.toolTier, up: P.toolUpgrade,
    money: G.money, mins: G.mins, stamina: P.stamina, depleted: { ...G.depleted },
  };
  G.depleted = {};
  P.toolUpgrade = undefined;

  // 지도: 성 밖 네 지대에 여섯 곳씩, 광산 안에는 없다. 곁에 설 자리가 있어야 캔다
  const stones = ORE_NODES.filter((o) => o.ore === 'stone');
  assert.equal(stones.length, 24);
  assert.ok(stones.every((o) => !inMine(o.x, o.y, 2)), '동쪽 광산 안에는 돌 광맥이 없다');
  assert.ok(stones.every((o) => !pass(o.x, o.y) && D8.some(([dx, dy]) => pass(o.x + dx, o.y + dy))), '돌 광맥은 칸을 막고 곁에 설 수 있다');
  assert.equal(new Set(ORE_NODES.map((o) => I(o.x, o.y))).size, ORE_NODES.length, '광맥끼리 겹치지 않는다');
  const picked = new Set([...HERB_NODES, ...FLOWER_NODES, ...FIBER_NODES, ...GRASS_NODES].map((h) => I(h.x, h.y)));
  assert.ok(stones.every((o) => !picked.has(I(o.x, o.y))), '약초·꽃·섬유 자리를 덮지 않는다');

  /** 이 광석 광맥 곁에 곡괭이를 들고 선다 */
  const standAt = (ore: string) => {
    for (const o of ORE_NODES.filter((q) => q.ore === ore)) {
      const at = [[0, 1], [-1, 0], [1, 0], [0, -1]].find(([dx, dy]) => pass(o.x + dx, o.y + dy));
      if (!at) continue;
      [P.x, P.y, P.facing] = [o.x + at[0], o.y + at[1], [-at[0], -at[1]]];
      P.inv = padHotbar([{ id: 'pickaxe', n: 1 }]);
      P.hand = 0;
      P.stamina = 100;
      G.depleted = {}; // 앞 단계에서 이어 친 횟수로 다 캐졌어도 새 광맥처럼
      return I(o.x, o.y);
    }
    throw new Error(`${ore} 광맥 곁에 설 자리가 없다`);
  };
  const tierAt = (pickaxe: 0 | 1 | 2 | 3) => { P.toolTier = { axe: 0, pickaxe, hoe: 0 }; };

  // 쇠 곡괭이로 돌·구리·철, 구리 곡괭이부터 석탄·주석. 못 캐면 기력이 그대로이고 버튼도 없다
  for (const tier of [0, 1, 2, 3] as const) for (const ore of ['stone', 'copper', 'iron', 'coal', 'tin']) {
    tierAt(tier);
    const cell = standAt(ore);
    const can = tier >= 1 || (ore !== 'coal' && ore !== 'tin');
    const dry = applyGather(P, cell, true);
    assert.deepEqual([dry.status, P.stamina], [can ? 'done' : 'failed', 100], `${tier}단계 곡괭이와 ${ore} (확인만)`);
    assert.equal(gatherLabelAhead(P), can ? '광석 캐기' : '');
    const real = applyGather(P, cell);
    assert.equal(real.status, can ? 'done' : 'failed', `${tier}단계 곡괭이와 ${ore}`);
    if (!can) {
      assert.equal(P.stamina, 100, '못 캐는 광맥에는 기력을 쓰지 않는다');
      assert.ok(real.message.includes('구리 곡괭이'), '어느 곡괭이가 필요한지 말한다');
    }
  }
  assert.deepEqual([newlyMined(0, 1), newlyMined(1, 3), newlyMined(0, 3)], [['석탄 광맥', '주석 광맥'], [], ['석탄 광맥', '주석 광맥']]);

  // 돌 8~12개. 같은 칸·같은 날이면 같은 수. 사흘째에 다시 드러난다
  tierAt(3);
  const vein = standAt('stone');
  for (let k = 0; k < 10 && !isDepleted(vein); k++) applyGather(P, vein);
  const got = countItem(P.inv, 'stone');
  assert.ok(got >= 8 && got <= 12 && got === gatherCount('stone', vein), `돌 ${got}개`);
  const counts = new Set(stones.flatMap((o) => [0, 1, 2, 3].map((d) => gatherCount('stone', I(o.x, o.y), d))));
  assert.deepEqual([Math.min(...counts), Math.max(...counts)], [8, 12]);
  for (const ore of ['stone', 'copper', 'iron', 'coal', 'tin'] as const) assert.equal(GATHER_INFO[ore].regrow, 3);
  G.mins += 2 * 1440;
  regrowGathered();
  assert.equal(isDepleted(vein), true, '이틀 뒤에는 아직 빈 바위');
  G.mins += 1440;
  regrowGathered();
  assert.equal(isDepleted(vein), false, '사흘 뒤에는 다시 캔다');
  assert.ok(clusterNodes([{ type: 'oreNode', name: 'stone', x: 0, y: 0 }, { type: 'oreNode', name: 'iron', x: 8, y: 0 }]).length === 2, '지도에서 돌 광맥은 철과 따로 묶인다');
  assert.ok(yieldLine([{ type: 'oreNode', name: 'stone', x: 0, y: 0 }], { x: 0, y: 0, width: 8, height: 8 }).includes('돌 광맥'));
  assert.ok(LEGEND_ROWS.some(([, t]) => t.startsWith('돌 광맥')), '범례에 돌 광맥이 있다');

  // 석탄 사기: 값은 대장장이 집으로, 석탄은 대장간 곳간에서. 되팔아도 남지 않는다
  const smith = G.npcs.find((n) => n.job === '대장장이' && !n.dead)!;
  const home = smith.home;
  const keepHome = { money: home.money, goods: { ...home.goods }, earned: home.dailyEarned };
  P.inv = padHotbar([]);
  home.goods = { ...home.goods, oreCoal: 6 };
  G.money = 37;
  const before = home.money;
  assert.equal(buySmithCoal(P, smith, 5).ok, true);
  assert.deepEqual([G.money, home.money - before, countItem(P.inv, 'oreCoal'), home.goods.oreCoal], [7, 30, 5, 1]);
  assert.equal(buySmithCoal(P, smith, 5).ok, false, '곳간에 모자라면 못 산다');
  home.goods.oreCoal = 50;
  assert.equal(buySmithCoal(P, smith, 5).ok, false, '돈이 모자라면 못 산다');
  G.money = 1000;
  P.inv = Object.keys(ITEM_NAMES).filter((id) => id !== 'oreCoal').slice(0, HOTBAR_SLOTS + BAG_SLOTS).map((id) => ({ id, n: 1 }));
  assert.equal(buySmithCoal(P, smith, 1).ok, false, '가방이 차면 못 산다');
  assert.deepEqual([G.money, home.goods.oreCoal, home.money - before], [1000, 50, 30], '못 사면 아무것도 바뀌지 않는다');
  assert.ok(COAL_PRICE >= ORE_PRICES.oreCoal * 2, '급구일 때 되팔아도 이익이 없다');

  // 상단이 대장간 석탄을 채운다: 목표까지, 대장장이 집이 치를 수 있는 만큼만, 값은 집 돈에서 (쇠 곡괭이로는 석탄을 못 캐서 막히지 않게)
  const moneyBeforeCaravan = home.money;
  home.goods.oreCoal = 10;
  home.money = 1000;
  assert.equal(caravanRestockCoal(), CARAVAN_COAL_TARGET - 10);
  assert.deepEqual([home.goods.oreCoal, home.money], [CARAVAN_COAL_TARGET, 1000 - (CARAVAN_COAL_TARGET - 10) * ORE_PRICES.oreCoal]);
  assert.equal(caravanRestockCoal(), 0, '곳간이 차 있으면 사지 않는다');
  home.goods.oreCoal = 0;
  home.money = ORE_PRICES.oreCoal * 2 + 1;
  assert.equal(caravanRestockCoal(), 2, '돈이 모자라면 치를 수 있는 만큼만 산다');
  assert.deepEqual([home.goods.oreCoal, home.money], [2, 1]);
  home.money = moneyBeforeCaravan;
  home.goods.oreCoal = 50;

  // 구리 주괴 5개·200닢 → 구리, 철 주괴 5개·700닢 → 철. 하나라도 모자라면 까닭을 말하고 막는다
  assert.deepEqual([nextTier(0), nextTier(1), nextTier(2), nextTier(3)], [1, 3, 3, null], '청동은 건너뛰고, 옛 청동 연장은 철로 간다');
  const startWith = (money: number, items: Record<string, number>) => {
    P.inv = padHotbar([{ id: 'pickaxe', n: 1 }, { id: 'axe', n: 1 }, ...Object.entries(items).map(([id, n]) => ({ id, n }))]);
    G.money = money;
    P.toolUpgrade = undefined;
  };
  tierAt(0);
  startWith(200, { ingotCopper: 4 });
  assert.ok(upgradeBlockReason(P, 'pickaxe', 1)!.includes('1개'));
  startWith(199, { ingotCopper: 5 });
  assert.ok(upgradeBlockReason(P, 'pickaxe', 1)!.includes('200닢'));
  startWith(200, { ingotCopper: 5 });
  const m0 = home.money;
  assert.equal(orderUpgrade(P, smith, 'pickaxe', 1, 10).ok, true);
  assert.deepEqual([G.money, countItem(P.inv, 'ingotCopper'), home.money - m0], [0, 0, 200]);
  assert.ok(upgradeBlockReason(P, 'axe', 1)!.includes('맡겨'), '하나를 맡긴 동안 다른 것은 못 맡긴다');
  assert.equal(collectUpgrade(P, 11).ok, true);
  assert.equal(tieredName(P, 'pickaxe'), '구리 곡괭이');
  startWith(700, { ingotCopper: 5, ingotBronze: 5 });
  assert.ok(upgradeBlockReason(P, 'pickaxe', 3)!.includes('철 주괴'), '철 도구에는 철 주괴만 쓴다');
  startWith(700, { ingotIron: 5 });
  assert.equal(orderUpgrade(P, smith, 'pickaxe', 3, 12).ok, true);
  assert.deepEqual([collectUpgrade(P, 13).ok, tieredName(P, 'pickaxe'), G.money], [true, '철 곡괭이', 0]);
  // 옛 저장의 청동 연장과, 청동으로 맡겨 둔 것은 그대로 쓰고 다음은 철
  P.toolTier = { axe: 2, pickaxe: 3, hoe: 0 };
  P.toolUpgrade = { tool: 'hoe', tier: 2, readyDay: 5 };
  saveGame();
  loadGame();
  assert.deepEqual([tieredName(P, 'axe'), collectUpgrade(P, 5).ok, tieredName(P, 'hoe')], ['청동 도끼', true, '청동 괭이']);
  startWith(700, { ingotIron: 5 });
  assert.equal(upgradeBlockReason(P, 'axe', 3), null);

  // 대화: [도구 강화]·[석탄을 산다]는 늘 보인다. 맡긴 것이 있으면 받는 줄, 올릴 것이 없으면 까닭이 나온다
  const sm = G.npcs.find((n) => n.job === '대장장이' && !n.dead)!;
  /** 지금 창에서 이 줄을 누른다. 줄이 많으면 넉 줄씩 넘긴다 */
  const press = (label: string) => {
    const labels = frontChoiceLabels();
    const at = labels.findIndex((l) => l.startsWith(label));
    assert.ok(at >= 0, `'${label}' 줄이 있어야 함: ${labels.join(' | ')}`);
    for (let k = 0; k < 4; k++) dialogKey('Escape');
    const page = labels.length > 5 ? Math.floor(at / 4) : 0;
    for (let k = 0; k < page; k++) dialogKey('5');
    dialogKey(String(at - page * 4 + 1));
  };
  sm.met = true;
  sm.key = 'work';
  /** 첫 대화에서 이 줄을 눌러 나온 다음 줄들 */
  const under = (label: string) => {
    if (dialogOpen()) press('그만둔다');
    [sm.x, sm.y] = outsideOf(sm.home);
    [P.x, P.y] = [sm.x, sm.y];
    G.sel = sm;
    talk();
    press(label);
    return frontChoiceLabels();
  };
  tierAt(0);
  startWith(200, { ingotCopper: 5 });
  const rows = under('도구 강화');
  assert.deepEqual(rows, ['도끼 → 구리 도끼 (구리 주괴 5개 · 200닢)', '쇠 곡괭이 → 구리 곡괭이 (구리 주괴 5개 · 200닢)', '그만둔다']);
  assert.ok(frontText().includes('석탄 광맥·주석 광맥'), '곡괭이를 올리면 무엇을 더 캐는지 말한다');
  // 못 맡기는 줄을 누르면 까닭을 말하고 돌아온다. 맡길 수 있으면 바로 맡긴다
  G.money = 199;
  under('도구 강화');
  press('쇠 곡괭이');
  assert.ok(frontText().includes('200닢') && !P.toolUpgrade, frontText());
  press('돌아간다');
  G.money = 200;
  under('도구 강화');
  press('쇠 곡괭이');
  assert.equal((P.toolUpgrade as { tool: string } | undefined)?.tool, 'pickaxe');
  for (let k = 0; k < 6 && dialogOpen(); k++) dialogKey('Enter');
  startWith(200, {});
  P.toolUpgrade = { tool: 'axe', tier: 1, readyDay: dayOf() + 1 };
  assert.deepEqual(under('도구 강화'), ['맡긴 도끼는 내일 아침부터 받는다', '그만둔다']);
  P.toolUpgrade = undefined;
  P.toolTier = { axe: 3, pickaxe: 3, hoe: 3 };
  assert.deepEqual(under('도구 강화'), ['그만둔다'], '올릴 것이 없어도 버튼은 보인다');
  assert.deepEqual(under('석탄을 산다 (하나 6닢)'), ['석탄 1개를 산다 (6닢)', '석탄 5개를 산다 (30닢)', '그만둔다']);
  press('그만둔다');
  assert.equal(dialogOpen(), false);
  G.sel = null;

  const h2 = sm.home;
  h2.money = keepHome.money;
  h2.goods = keepHome.goods;
  h2.dailyEarned = keepHome.earned;
  P.inv = keep.inv;
  [P.hand, P.x, P.y, P.facing, P.toolTier, P.toolUpgrade] = [keep.hand, keep.x, keep.y, keep.facing, keep.tier, keep.up];
  [G.money, G.mins, P.stamina, G.depleted] = [keep.money, keep.mins, keep.stamina, keep.depleted];
  saveGame();
}

console.log('TEST SUITE PASSED:', {
  dialogueTemplates: tplCount,
  iconsChecked: allIds.length,
  boughtFromStore: bought.units,
  knightPortraits: ikPortraits.size,
  meatDelivPay: delivRes.money,
  spiralOrigin: spiralTw.origin,
  craftedExcalibur: G.craftedRelics.excalibur?.name,
});

// 클라라의 반 친구가 뒤틀려 문을 두드렸을 때 [죽이고 핵을 얻는다]를 고르면 그 자리에서 싸움이 난다.
// 싸움은 세계 난수를 써서 뒤 테스트의 마을 생성을 흔들므로 파일 맨 끝에 둔다
{
  seedEvents(412);
  G.cmDay = -1; G.cmStage = 0; G.claraDay = -1; G.claraStage = 0;
  G.scholarStage = 0; G.scholarId = -1; G.scholarDay = -1;
  G.paused = false; G.dead = false;
  initVillage();
  G.foes = [];
  startChapter6();
  P.ch6Ambush = 'done'; // 첫날 도적은 88번에서 따로 본다
  for (let i = 0; i < 40 && dialogOpen(); i++) dialogKey('Enter');
  P.ch6WeatherTut = 'done';
  P.ch6BondTut = 'done';
  const mate = classmateFriend()!;
  assert.ok(mate);
  G.claraStage = 2;
  G.claraDay = dayOf();
  G.forestKingDeadDay = dayOf();
  [P.x, P.y] = P.home.floors[0];
  G.mins = (dayOf() + 1) * 1440 + KNOCK_AT;
  classmateTurn(dayOf(), KNOCK_AT);
  for (let i = 0; i < 20 && dialogOpen() && !frontChoiceLabels().length; i++) dialogKey('Enter');
  dialogKey('2');
  for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Enter');
  assert.ok(CB && CB.fighters.some((fi) => fi.isFoe && (fi.ref as Foe).origin === mate.name), '뒤틀린 반 친구와 싸움이 시작된다');
  assert.equal(G.cmStage, 3);
  endCombat('flee');
  G.foes = G.foes.filter((f) => !f.classmate);
}

// ───────── 영주 저택 지하 던전 1단계: 배치도(scripts/dungeon/manor.txt)대로 방 12개가 출구에서 모두 걸어 닿는다 ─────────
{
  assert.ok(MANOR_DUNGEON, '지도에 영주 저택 지하가 있어야 함');
  const dungeon = MANOR_DUNGEON!;
  assert.equal(DUNGEON_ROOMS.length, 12, '던전 방은 12개');
  const reach = new Set(dungeon.floors.map(([x, y]) => I(x, y)));
  // 2단계 소품·물은 칸을 막는다(STALL). 방 안의 나머지 칸은 모두 출구에서 걸어 닿고, 방마다 3분의 1 넘게 비어 있다(4번 깊은 수로는 물이 절반을 넘는다)
  let roomProps = 0;
  for (const r of DUNGEON_ROOMS) {
    let n = 0, p = 0;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if (reach.has(I(x, y))) n++;
      else if (tile[I(x, y)] === STALL) p++;
    }
    assert.equal(n + p, r.w * r.h, `${r.name}: 소품·물이 아닌 칸은 출구에서 모두 걸어 닿아야 함`);
    assert.ok(n * 3 > r.w * r.h, `${r.name}: 방의 3분의 1 넘게 걸을 수 있어야 함 (${n}/${r.w * r.h})`);
    roomProps += p;
  }
  assert.ok(roomProps >= 60, `던전 방에 소품·물이 놓여 있어야 함 (${roomProps}칸)`);
  const room4 = DUNGEON_ROOMS.find((r) => r.name === '지하 4')!;
  let water4 = 0;
  for (let x = room4.x; x < room4.x + room4.w; x++) for (const y of [room4.y, room4.y + room4.h - 1]) if (tile[I(x, y)] === STALL) water4++;
  assert.equal(water4, room4.w * 2, '4번 깊은 수로는 맨 윗줄·맨 아랫줄이 물이다');
  const [ex, ey] = dungeon.exit;
  assert.ok(reach.has(I(ex, ey - 1)), '출구 바로 위는 바닥');
  for (const [x, y] of dungeon.floors) assert.ok(x >= dungeon.x && x < dungeon.x + dungeon.w && y >= dungeon.y && y < dungeon.y + dungeon.h, '던전 바닥은 던전 사각형 안');

  // 제작자 모드에서만 해자 물가 한 칸이 던전 출구와 이어진다
  const door = creatorDungeonDoor();
  assert.ok(door && moatCells.has(I(door[0], door[1] - 1)), '입구는 바로 위가 해자 물인 물가 칸');
  const wasCreator = P.creator;
  P.creator = undefined;
  for (const i of [I(...door!), I(ex, ey)]) { warpIn.delete(i); warpOut.delete(i); }
  openCreatorDungeon();
  assert.ok(!warpIn.has(I(...door!)) && !warpOut.has(I(ex, ey)), '보통 판에서는 던전에 들어갈 길이 없다');
  P.creator = true;
  openCreatorDungeon();
  assert.deepEqual(warpIn.get(I(...door!)), [ex, ey], '제작자 모드: 물가에서 던전 출구로');
  assert.deepEqual(warpOut.get(I(ex, ey)), door, '제작자 모드: 던전 출구에서 물가로');
  G.paused = false; G.dead = false;
  // 걸음 박자(move의 nextStepAt)가 지나야 다음 걸음을 뗀다
  const stepTo = (dx: number, dy: number) => { while (!playerCanStep()) { /* 걸음 박자 기다림 */ } move(dx, dy); };
  [P.x, P.y] = door!;
  stepTo(0, -1);
  assert.deepEqual([P.x, P.y], [ex, ey], '물가에서 위로 가면 던전 출구에 선다');
  stepTo(0, -1);
  assert.deepEqual([P.x, P.y], [ex, ey - 1], '출구에서 위로 한 걸음이면 1번 방 바닥');
  stepTo(0, 1);
  stepTo(0, 1);
  assert.deepEqual([P.x, P.y], door, '출구에서 아래로 가면 해자 물가로 나온다');
  P.creator = wasCreator;
}

// ───────── 반 친구의 스무 살 (docs/classmate-paths.md): 한 명 전쟁 재질, 부모 직업 잇기, 가난한 집 강꾼, 연방 2년 ─────────
{
  seedEvents(412);
  G.paused = false; G.dead = false;
  initVillage();
  G.foes = [];
  const kids = G.students.slice();
  const clara = kids[0];

  // 1) 판정: 클라라를 뺀 아이 하나만 전쟁 재질. 난수를 부르는 수는 예전 judge()와 같다
  const wk = warKid()!;
  assert.ok(wk && wk !== clara, '전쟁 재질 아이는 클라라가 아닌 반 친구 하나');
  seedEvents(77); const plain = judge(); const after1 = eventRandom();
  seedEvents(77); const other = kids.find((k) => k !== wk && k !== clara)!; const same = judgeKid(other); const after2 = eventRandom();
  assert.deepEqual(same, plain, '다른 아이는 예전 판정 그대로');
  assert.equal(after2, after1, '다른 아이 판정 뒤 난수 흐름이 같다');
  seedEvents(77); const war = judgeKid(wk); const after3 = eventRandom();
  assert.equal(war.kind, 'war');
  assert.ok(WAR.some(([m]) => m === war.mat), '전쟁 재질은 불·강철·전기 가운데 하나');
  assert.equal(after3, after1, '전쟁 재질 아이도 난수를 똑같이 쓴다');

  // 2) 그림: lookJob이 있으면 직업이 바뀌어도 학생 옷 그대로
  const sample = kids[1];
  assert.deepEqual(layersOf({ ...sample, job: '강꾼', lookJob: '학생' }, undefined).list, layersOf({ ...sample, job: '학생' }, undefined).list, '강꾼이 된 반 친구도 학생 그림');

  // 3) 부모 직업 잇기: 모두 스무 살, 흔한 재질. 새해 자정에 한 번만 정한다
  const year = calOf(dayOf()).year;
  for (const k of kids) { k.age = 20; k.mat = '잿가루'; k.job = '학생'; k.adultPath = undefined; k.follow = false; k.plead = false; }
  const lordKid = kids.find((k) => k.home === lordH);
  const expectJob = new Map(kids.map((k) => [k.id, heirParent(k, year)?.job ?? '농사 품꾼']));
  comingOfAgeTurn(dayOf(), 0);
  assert.equal(clara.job, '학생', '클라라는 갈 길을 정하지 않는다');
  for (const k of kids.slice(1)) {
    assert.equal(k.adultPath, year, `${k.name}: 갈 길을 정했다`);
    assert.equal(k.lookJob, '학생');
    assert.ok(!['영주', '세금 실무자', '경비대장', '교사', '기사'].includes(k.job), `${k.name}: 연방 직위는 물려받지 않는다 (${k.job})`);
    assert.equal(k.job, expectJob.get(k.id), `${k.name}: 같은 집 어른 직업을 잇는다`);
  }
  if (lordKid) assert.equal(lordKid.job, '농사 품꾼', '마을 회관 아이는 이을 직업이 없어 품꾼');
  const jobs = kids.map((k) => k.job).join();
  comingOfAgeTurn(dayOf(), 60);
  assert.equal(kids.map((k) => k.job).join(), jobs, '한 번 정하면 다시 정하지 않는다');

  // 4) 가난한 집 토석 재질: 문턱을 넘는 해에는 그날 밤 제 집 안에서 왼손을 돌로 굳혀 강꾼이 된다
  const poor = kids.find((k) => k !== clara && (k.home.tier === '하' || k.home.tier === '중하'))!;
  assert.ok(poor, '가난한 집 반 친구가 있다');
  const rich = kids.find((k) => k !== clara && k.home.tier !== '하' && k.home.tier !== '중하')!;
  assert.equal(riverDoor(rich), 0, '넉넉한 집은 강꾼 문턱이 없다');
  let riverYear = -1, stayYear = -1;
  for (let y = 412; y < 600 && (riverYear < 0 || stayYear < 0); y++) {
    if (hash01(poor.id, y, 53) < riverDoor(poor)) { if (riverYear < 0) riverYear = y; } else if (stayYear < 0) stayYear = y;
  }
  assert.ok(riverYear > 0 && stayYear > 0);
  poor.mat = '화강암'; poor.job = '학생'; poor.adultPath = undefined; poor.transforming = null;
  [poor.x, poor.y] = poor.home.floors[0];
  decideAdultPath(poor, stayYear, dayOf());
  assert.notEqual(poor.job, '강꾼', '문턱을 못 넘으면 부모 직업을 잇는다');
  assert.ok(!poor.transforming);
  poor.job = '학생'; poor.adultPath = undefined;
  decideAdultPath(poor, riverYear, dayOf());
  assert.ok(poor.transforming && !poor.transforming.fail && poor.transforming.isEarth, '돌손 몸 바꾸기를 시작한다 (실패 판정 없음)');
  finishTransform(poor);
  assert.equal(poor.job, '강꾼');
  assert.ok(poor.body.trans?.왼팔, '왼손이 돌로 굳었다');
  assert.equal(poor.lookJob, '학생', '강꾼이 되어도 그림은 학생');

  // 5) 전쟁 재질: 새해 사흘 뒤 아침 떠나 240일 동안 마을에 없다가 기사가 되어 돌아와 주인공을 찾아온다
  wk.mat = war.mat; wk.job = '학생'; wk.adultPath = undefined; wk.backDay = undefined; wk.abroad = false; wk.greetedBack = false;
  const d0 = dayOf();
  decideAdultPath(wk, year, d0);
  assert.equal(wk.backDay, d0 + 3 + ABROAD_DAYS);
  assert.equal(abroadPlan(wk), null, '떠나는 날 아침 전에는 일과 그대로');
  G.mins = leaveMins(wk)!;
  assert.equal(abroadPlan(wk)?.key, 'abroad', '떠나는 날 아침 서쪽 교역로로 걷는다');
  comingOfAgeTurn(dayOf(), G.mins % 1440);
  assert.ok(G.chronicle.some((e) => e.kind === 'abroadLeave' && e.who.includes(wk.id)), '떠남이 연대기에 남는다');
  [wk.x, wk.y] = EXIT_W;
  wk.key = 'abroad';
  comingOfAgeTurn(dayOf(), G.mins % 1440);
  assert.ok(!G.npcs.includes(wk) && wk.abroad && G.students.includes(wk), '교역로 끝에 닿으면 마을에서 빠지고 반 친구 목록에는 남는다');
  saveGame();
  loadGame();
  const back = G.students.find((k) => k.id === wk.id)!;
  assert.ok(back.abroad && !G.npcs.some((n) => n.id === wk.id), '저장·불러오기 뒤에도 연방에 가 있다');
  G.mins = back.backDay! * 1440 + 8 * 60;
  comingOfAgeTurn(dayOf(), 8 * 60);
  assert.ok(G.npcs.includes(back) && !back.abroad, '240일 뒤 아침 마을로 돌아온다');
  assert.deepEqual([back.x, back.y], [...EXIT_W]);
  assert.equal(back.job, '기사');
  assert.ok(back.mat.includes('2단계'), '재질에 2단계가 붙는다');
  assert.ok((ABROAD_RELICS as readonly string[]).includes(back.item ?? ''), '플레이어가 얻을 수 없는 유물을 들고 온다');
  assert.equal(back.lookJob, '학생');
  assert.ok(!back.outsider, '마을에 사는 기사다 (연방 기사 방문을 막지 않는다)');
  assert.equal(plan(back, 23).key, 'sleep', '밤에는 제 집에서 잔다');
  // 주인공이 밖에 있으면 찾아와 먼저 말을 건다
  while (dialogOpen()) dialogKey('Enter');
  P.gone = false;
  [P.x, P.y] = [EXIT_W[0] + 6, EXIT_W[1]];
  G.mins = back.backDay! * 1440 + 10 * 60;
  comingOfAgeTurn(dayOf(), 10 * 60);
  assert.ok(back.plead, '주인공 쪽으로 걸어온다');
  [back.x, back.y] = [P.x - 1, P.y];
  comingOfAgeTurn(dayOf(), 10 * 60 + 1);
  assert.ok(back.greetedBack && dialogOpen(), '곁에 닿으면 돌아왔다고 말을 건다');
  while (dialogOpen()) dialogKey('Enter');
  assert.ok(!back.plead, '인사를 마치면 제 일로 돌아간다');
}

// 대치 전투 배경: 싸움이 난 자리에 맞는 그림 이름 (combat/duelBackdrop.ts)
{
  const M = await import('../src/game/map/map');
  const { FOREST_KING_ANCHOR } = await import('../src/game/units/forestKing');
  const { place: placeAt } = await import('../src/game/map/town');
  const room = (n: string) => M.DUNGEON_ROOMS.find((r) => r.name === n)!;
  const mid = (r: { x: number; y: number; w: number; h: number }) => [r.x + (r.w >> 1), r.y + (r.h >> 1)] as const;
  assert.equal(duelBackdrop(0, 0, true), 'plateau', '숲의 왕은 어디서든 바위고원');
  assert.equal(duelBackdrop(...FOREST_KING_ANCHOR), 'plateau');
  assert.equal(duelBackdrop(...placeAt('장터')), 'plaza', '장터는 광장');
  assert.equal(duelBackdrop(M.houses[5].door[0], M.houses[5].door[1] + 1), 'farm', '주인공 집 앞은 밭');
  const shore = M.moatShoreT[0];
  if (shore) assert.equal(duelBackdrop(...shore), 'moat', '해자 물가');
  if (M.MINE) {
    assert.equal(duelBackdrop(...mid(M.MINE)), 'mine', '광산 구덩이 안');
    assert.equal(duelBackdrop(M.MINE.x - 3, M.MINE.y + (M.MINE.h >> 1)), 'quarry', '광산 둘레');
  }
  assert.equal(duelBackdrop(20, 20), 'river', '북서 바이킹 영지');
  assert.equal(duelBackdrop(300, 20), 'lake', '북동 요정의 심연');
  assert.equal(duelBackdrop(40, 150), 'hills', '남서 가을빛 구릉');
  assert.equal(duelBackdrop(300, 225), 'forest', '남동 고대 단풍 숲');
  const lot = M.SOUTH_BUILD_LOTS[0];
  if (lot) assert.equal(duelBackdrop(...mid(lot)), 'southgate', '남문 밖 새터 부지');
  if (M.DUNGEON_ROOMS.length) {
    assert.equal(duelBackdrop(...mid(room('지하 1'))), 'sewer', '던전 물길');
    assert.equal(duelBackdrop(...mid(room('지하 7'))), 'prison', '던전 감옥');
    assert.equal(duelBackdrop(...mid(room('지하 12'))), 'manor', '던전 깊은 곳 예배당');
  }
  assert.equal(duelBackdrop(...M.innH.floors[0]), 'tavern', '실내는 술집 홀');

  // 뒤틀린 자 대치 그림: 재질 → 그림 넷 (battle/twistedArt.ts), 표에 없으면 계열로
  assert.equal(twistedArtKey('화강암'), 'basalt');
  assert.equal(twistedArtKey('불', 'ranged'), 'basalt', '불은 주황 불빛 현무암');
  assert.equal(twistedArtKey('제트점토', 'soft'), 'clay', '제트점토는 하늘빛 점토');
  assert.equal(twistedArtKey('뼈'), 'steel');
  assert.equal(twistedArtKey('독', 'ranged'), 'crystal', '독은 초록 수정');
  assert.equal(twistedArtKey('처음 보는 재질', 'soft'), 'clay', '표에 없는 무른 재질');
  assert.equal(twistedArtKey(undefined, 'ranged'), 'steel', '표에 없는 쏘는 재질');
}

// ───────── 본편 반 친구 동료 (village/classmateCompanion.ts): 인연 40 이상이면 그날 저녁까지 함께 다닌다 ─────────
{
  seedEvents(412);
  G.paused = false; G.dead = false;
  initVillage();
  G.foes = [];
  while (dialogOpen()) dialogKey('Enter');
  P.story = 'main'; P.gone = false;
  const kids = G.students.slice();
  const clara = kids[0];
  const d = dayOf();
  G.mins = d * 1440 + 9 * 60;
  for (const k of kids) { k.adultPath = 413; k.follow = false; k.plead = false; k.mateDay = undefined; }
  const mate = kids.find((k) => k !== clara && G.npcs.includes(k) && !k.fugitive && !k.transforming && !(k.jailedUntil && G.mins < k.jailedUntil))!;
  mate.key = null;
  mate.bond = MATE_BOND - 1;
  assert.equal(mateOptions(mate).length, 0, '인연이 모자라면 함께 다니자고 할 수 없다');
  mate.bond = MATE_BOND;
  clara.bond = 100;
  assert.equal(canInvite(clara), false, '클라라는 동료로 부르지 않는다');
  P.story = 'ch6';
  assert.equal(canInvite(mate), false, '프롤로그 6장에는 프롤로그 동료만');
  P.story = 'main';
  G.mins = d * 1440 + 21 * 60;
  assert.equal(canInvite(mate), false, '저녁 8시 뒤에는 부르지 않는다');
  G.mins = d * 1440 + 9 * 60;
  const inv = mateOptions(mate);
  assert.equal(inv.length, 1, '인연이 깊으면 함께 다니자고 할 수 있다');
  inv[0].fn!();
  while (dialogOpen()) dialogKey('Enter');
  assert.ok(mate.follow && mate.mateDay === d && mate.attitude === '우호' && mateNow() === mate, '그날 뒤를 따른다');
  const other = kids.find((k) => k !== clara && k !== mate && G.npcs.includes(k))!;
  other.bond = MATE_BOND;
  assert.equal(mateOptions(other).length, 0, '한 번에 한 명만');

  // 멀어지면 곁으로 건너온다
  [mate.x, mate.y] = [P.x + 30, P.y];
  mateTurn(d, 9 * 60 + 1);
  assert.ok(cheb(mate, P) <= 1, '멀어지면 곁으로 온다');

  // 싸움에서 우리 편 2번 칸으로 선다
  const foe: Foe = { kind: 'bear', name: '곰', x: P.x + 3, y: P.y, hp: 15, max: 15, armor: 1, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 8, color: [145, 95, 58], facing: [0, 1], desc: '' };
  const sides = combatSides([foe]);
  assert.ok(sides.allies.includes(mate), '함께 다니는 반 친구는 싸움에 우리 편으로 낀다');
  if (sides.allies.length === 1) assert.equal(duelAlly(sides), mate, '혼자 곁에 있으면 대치 전투 2번 칸 동료');
  mate.mateDay = d - 1;
  assert.ok(!combatSides([foe]).allies.includes(mate) || mate.job === '경비병' || mate.job === '헌터' || mate.job === '기사' || mate.job === '강꾼', '지난날 약속으로는 싸우는 동료가 되지 않는다');
  mate.mateDay = d;

  // [오늘은 여기까지] → 돌려보낸다
  const off = mateOptions(mate);
  assert.equal(off.length, 1);
  off[0].fn!();
  while (dialogOpen()) dialogKey('Enter');
  assert.ok(!mate.follow && mate.mateDay === undefined && mateNow() === undefined, '돌려보내면 따르지 않는다');

  // 다시 불렀다가 저녁 8시가 되면 돌아간다
  mateOptions(mate)[0].fn!();
  while (dialogOpen()) dialogKey('Enter');
  [mate.x, mate.y] = [P.x - 1, P.y];
  G.mins = d * 1440 + 20 * 60;
  mateTurn(d, 20 * 60);
  assert.ok(!mate.follow && mate.mateDay === undefined && mate.attitude === undefined, '저녁 8시가 되면 제 집으로 돌아간다');
  // 날이 바뀌면 남은 약속도 풀린다
  G.mins = d * 1440 + 10 * 60;
  mateOptions(mate)[0].fn!();
  while (dialogOpen()) dialogKey('Enter');
  mateTurn(d + 1, 9 * 60);
  assert.ok(!mate.follow, '이튿날에는 다시 불러야 한다');

  // 프롤로그 동료가 본편에도 따라다니는 채로 남아 있으면 푼다
  other.plannedClassmate = true; other.follow = true; other.attitude = '우호';
  mateTurn(d, 10 * 60);
  assert.ok(!other.follow, '프롤로그 동료는 본편에서 따라다니지 않는다');
  other.plannedClassmate = false;

  // 연방에서 돌아온 기사의 유물: 대치 전투에서 한 번 쓰고 세계에서도 없어진다
  const knight = mate;
  const k0 = { job: knight.job, item: knight.item, mat: knight.mat, age: knight.age };
  Object.assign(knight, { job: '기사', item: '방벽 유리판', mat: '불 (2단계)', age: 20 });
  const bandit = { ...foe, kind: 'bandit', name: '도적' } as Foe;
  const kOpt = duelOptions(bandit, knight);
  assert.equal(kOpt.battle.allyRelics?.glassWall, 1, '방벽 유리판을 하나 든다');
  const wallB = newBattle(kOpt.battle);
  wallB.heroSlots = ['hero', 'ally', null, null];
  wallB.foeSlots = [0, null, null, null];
  wallB.order = ['ally', 'hero', 'king'];
  assert.ok(battleActions(wallB, 'ally').find((a) => a.id === 'glassWall')?.ok, '동료 메뉴에 유리판이 있다');
  battleAct(wallB, 'glassWall');
  assert.equal(wallB.allyRelics?.glassWall, 0, '유리판을 쓴다');
  assert.ok((wallB.wallBlocks ?? 0) <= 2 && (wallB.wallBlocks ?? 0) >= 0, '유리벽이 선다');
  assert.ok(drainBattleEvents(wallB).some((e) => e.t === 'miss' && e.text.includes('유리벽')) || wallB.wallBlocks === 2, '적의 공격이 유리벽에 막힌다');
  assert.ok(!battleActions(wallB, 'ally').find((a) => a.id === 'glassWall')?.ok, '다 쓴 유리판은 못 고른다');
  wallB.over = 'win';
  applyDuel(wallB, bandit, kOpt.start, knight);
  assert.equal(knight.item, undefined, '쓴 유물은 세계에서도 없어진다');

  // 약점 자: 갑옷을 무시하는 한 번의 일격
  knight.item = '약점 자';
  const rulerB = newBattle(duelOptions(bandit, knight).battle);
  rulerB.heroSlots = ['hero', 'ally', null, null];
  rulerB.foeSlots = [0, null, null, null];
  rulerB.order = ['ally', 'hero', 'king'];
  assert.equal(rulerB.allyRelics?.weakRuler, 1);
  battleAct(rulerB, 'rulerStrike', 'torso');
  assert.equal(rulerB.allyRelics?.weakRuler, 0, '약점 자를 쓴다');

  // 천리 신발: 확실히 도망친다
  knight.item = '천리 신발';
  const runB = newBattle(duelOptions(bandit, knight).battle);
  runB.order = ['ally', 'hero', 'king'];
  battleAct(runB, 'farStride');
  assert.equal(runB.over, 'fled', '천리 신발이면 반드시 빠져나간다');
  Object.assign(knight, k0);
  G.foes = [];
}

// ───────── 대치 전투 무기 길이: 무기 칸이 빈 주인공은 단검뿐, 산 무기는 길이 1 (docs/combat.md 8장) ─────────
{
  const sword = GEAR.longsword;
  const armed = { weapon: { hands: sword.hands ?? 1, attacks: sword.attacks! } } as const;
  // 무기 칸이 비었으면 단검 찌르기 하나뿐이다 (내려치기·찌르고 빠지기·파고들기 없음)
  const bare = newBattle({ seed: 4, foe: 'bandit', pack: [{ foe: 'bandit' }], dist: 0, gear: {} });
  bare.order = ['hero', 'king', 'king1'];
  const bareMenu = battleActions(bare, 'hero');
  assert.equal(bareMenu.find((a) => a.id === 'slash')?.name, '단검 찌르기', '무기가 없으면 단검');
  for (const [id, name] of [['cleave', '손목 긋기'], ['thrust', '오금 베기'], ['lunge', '목 노리기']] as const) {
    assert.equal(bareMenu.find((a) => a.id === id)?.name, name, `무기가 없어도 단검 4기술(${id})이 열린다`);
  }
  battleTarget(bare, 1);
  assert.equal(battleActions(bare, 'hero').find((a) => a.id === 'slash')?.why, '맨 앞 적에게만 닿는다', '단검은 뒤 칸 적에게 닿지 않는다');
  // 산 무기(롱소드)는 길이 1: 붙었을 때 뒤 칸 적까지 닿는다
  const withSword = newBattle({ seed: 4, foe: 'bandit', pack: [{ foe: 'bandit' }], dist: 0, gear: armed });
  withSword.order = ['hero', 'king', 'king1'];
  battleTarget(withSword, 1);
  const swing = battleActions(withSword, 'hero').find((a) => a.id === 'slash')!;
  assert.ok(swing.ok && swing.name === '롱소드 베기', '롱소드는 붙었을 때 뒤 칸 적에게도 닿는다');
  withSword.heroSlots = [null, 'hero', null, null];
  assert.ok(!battleActions(withSword, 'hero').find((a) => a.id === 'slash')?.ok, '뒤 칸으로 떨어지면 뒤 칸 적에게 닿지 않는다');
  // 대장장이가 파는 나무 봉: 가장 싼 무기, 한손(오른팔이 묶인 주인공도 쥔다), 길이 1, 휘두르기·내려치기
  const staff = GEAR.staff;
  assert.ok(GEAR_IDS.includes('staff') && staff.price === 30 && staff.hands === 1, '나무 봉은 30닢 한손 무기');
  assert.ok(GEAR_IDS.every((id) => GEAR[id].slot !== 'weapon' || GEAR[id].price >= staff.price), '가장 싼 무기');
  const withStaff = newBattle({ seed: 4, foe: 'bandit', pack: [{ foe: 'bandit' }], dist: 0, fighter: 'protagonist', gear: { weapon: { hands: 1, attacks: staff.attacks! }, friendArm: true } });
  withStaff.order = ['hero', 'king', 'king1'];
  const staffMenu = battleActions(withStaff, 'hero');
  assert.equal(staffMenu.find((a) => a.id === 'slash')?.name, '봉 휘두르기');
  assert.ok(staffMenu.find((a) => a.id === 'slash')?.ok, '오른팔이 묶여도 한 손으로 봉을 쥔다');
  assert.equal(staffMenu.find((a) => a.id === 'cleave')?.name, '봉 내려치기');
  battleTarget(withStaff, 1);
  assert.ok(battleActions(withStaff, 'hero').find((a) => a.id === 'slash')?.ok, '봉은 붙었을 때 뒤 칸 적에게도 닿는다');
  // 대장간에서 사면 가방에 들어온다
  const smithNpc = G.npcs.find((n) => n.job === '대장장이');
  if (smithNpc) {
    const money0 = G.money;
    G.money = Math.max(G.money, staff.price);
    const before = G.money;
    const r = buyGear(P, smithNpc, 'staff');
    if (r.ok) assert.equal(G.money, before - staff.price, '30닢을 치른다');
    G.money = money0;
  }

  assert.equal(battleActions(newBattle({ seed: 4 }), 'hero').find((a) => a.id === 'slash')?.name, HERO_SKILLS.slash.name);
}

// ───────── 대치 전투 자리 바꾸기 (docs/combat.md 8장 결정 3, 2단계: advance·retreat로 칸 옮기기·자리 바꾸기) ─────────
{
  const sw = newBattle({ seed: 6, ally: 'guard' });
  sw.heroSlots = ['hero', 'ally', null, null];
  sw.foeSlots = [0, null, null, null];
  sw.order = ['hero', 'ally', 'king'];
  assert.equal(battleFront(sw), 'hero', '처음에는 주인공이 1번 칸');
  assert.ok(battleActions(sw, 'hero').find((a) => a.id === 'retreat')?.ok, '주인공 메뉴에 뒤로 옮기기(물러서기)');
  drainBattleEvents(sw);
  battleAct(sw, 'retreat');
  assert.equal(battleFront(sw), 'ally', '뒤로 옮기면 2번 칸 동료와 자리를 바꾼다');
  assert.deepEqual([battleRank(sw, 'hero'), battleRank(sw, 'ally')], [1, 0]);
  assert.ok(drainBattleEvents(sw).some((e) => e.t === 'swap' && e.front === 'ally'), '화면에 자리 바꾸기를 알린다');
  assert.equal(battleDistOf(sw, 'hero'), 1, '2번 칸 주인공은 한 칸 더 멀다');
  assert.equal(battleDistOf(sw, 'ally'), 0);
  const allyFront = battleActions(sw, 'ally');
  assert.ok(allyFront.some((a) => a.id === 'retreat'), '1번 칸 동료는 뒤로 옮길 수 있다');
  const heroBack = battleActions(sw, 'hero');
  assert.ok(heroBack.find((a) => a.id === 'slash')?.ok, '2번 칸에서도 칼(길이 1)은 붙은 맨 앞 적에게 닿는다');
  // 적의 1번 칸 공격은 1번 칸에 선 동료를 친다
  let smashTried = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const b = newBattle({ seed, ally: 'guard' });
    b.heroSlots = ['ally', 'hero', null, null];
    b.foeSlots = [0, null, null, null];
    b.order = ['hero', 'king'];
    b.king.intent = 'smash';
    drainBattleEvents(b);
    battleAct(b, 'guard');
    const ev = drainBattleEvents(b);
    const i = ev.findIndex((e) => e.t === 'act' && e.who === 'king');
    if (i < 0) continue;
    const end = ev.findIndex((e, j) => j > i && (e.t === 'turn' || e.t === 'round'));
    const kingEv = ev.slice(i, end < 0 ? undefined : end);
    const at = (who: string) => kingEv.filter((e) => (e.t === 'hit' || e.t === 'miss') && e.who === who).length;
    if (!kingEv.some((e) => e.t === 'act' && e.who === 'king' && e.strike)) continue;
    smashTried++;
    assert.equal(at('hero'), 0, '2번 칸 주인공은 내려찍기를 맞지 않는다');
    assert.equal(at('ally'), 1, '1번 칸 동료가 내려찍기를 맞는다');
  }
  assert.ok(smashTried > 0, '내려찍기가 나온 판이 있다');
  // 다리가 묶이면 자리를 못 바꾼다
  const tied = newBattle({ seed: 6, ally: 'guard' });
  tied.order = ['hero', 'king'];
  tied.hero.bound = 1;
  assert.equal(battleActions(tied, 'hero').find((a) => a.id === 'retreat')?.why, '다리가 묶였다');
  // 1번 칸 동료가 쓰러지면 주인공이 다시 1번 칸이다
  const fall = newBattle({ seed: 6, ally: 'guard' });
  fall.heroSlots = ['ally', 'hero', null, null];
  fall.ally!.down = true;
  assert.equal(battleFront(fall), 'hero', '쓰러진 동료 대신 주인공이 1번 칸');
  // 단검 주인공이 2번 칸이면 칠 수 없고, 나무 봉을 들면 붙은 맨 앞 적을 친다
  const dagger = newBattle({ seed: 6, ally: 'guard', fighter: 'protagonist', gear: { friendArm: true } });
  dagger.heroSlots = ['ally', 'hero', null, null];
  dagger.foeSlots = [0, null, null, null];
  dagger.order = ['hero', 'king'];
  assert.ok(!battleActions(dagger, 'hero').find((a) => a.id === 'slash')?.ok, '2번 칸에서 단검은 닿지 않는다');
  const staffed = newBattle({ seed: 6, ally: 'guard', fighter: 'protagonist', gear: { friendArm: true, weapon: { hands: 1, attacks: GEAR.staff.attacks! } } });
  staffed.heroSlots = ['ally', 'hero', null, null];
  staffed.foeSlots = [0, null, null, null];
  staffed.order = ['hero', 'king'];
  const staffSwing = battleActions(staffed, 'hero').find((a) => a.id === 'slash');
  assert.ok(staffSwing?.ok, `2번 칸에서 나무 봉은 붙은 맨 앞 적에게 닿는다 (${staffSwing?.why})`);
  // 같은 시드면 바꾼 판도 같은 기록
  const run = () => {
    const b = newBattle({ seed: 31, ally: 'guard' });
    b.order = ['hero', 'ally', 'king'];
    battleAct(b, 'retreat');
    for (let i = 0; i < 30 && !b.over; i++) battleAct(b, battleActor(b) === 'ally' ? 'spear' : 'guard');
    return b.log;
  };
  assert.deepEqual(run(), run(), '자리 바꾼 판도 같은 시드는 같은 기록');
}

// ───────── 빈칸 뒤 조사 (2026-12-17 문장 채우기): 유물·재질 이름의 받침에 따라 조사가 바뀐다 ─────────
{
  // 돌아온 반 친구의 유물 (village/comingOfAge.ts): "약점 자"는 받침이 없다
  assert.equal(J('약점 자', '을', '를'), '약점 자를');
  assert.equal(J('약점 자', '이야', '야'), '약점 자야');
  assert.equal(J('방벽 유리판', '이야', '야'), '방벽 유리판이야');
  // 심판 기록의 재질 이름 (village/judgment.ts): 따옴표 뒤에 조사만 붙인다
  const tail = (mat: string) => J(mat, '이라', '라').slice(mat.length);
  assert.deepEqual(['전기', '불', '강철'].map((m) => `“${m}”${tail(m)}`), ['“전기”라', '“불”이라', '“강철”이라']);
}

// ───────── 우리 편 넷 (docs/combat.md 8장 결정 4, 4단계 1): 2~4번 칸 동료, 칸 순서, 쓰러지면 당겨 서기 ─────────
{
  const four = () => newBattle({ seed: 8, ally: 'guard', more: [{ ally: 'hunter', name: '사냥꾼' }, { ally: 'blacksmith', name: '대장장이' }] });
  const b4 = four();
  b4.heroSlots = ['hero', 'ally', 'ally2', 'ally3'];
  b4.foeSlots = [0, null, null, null];
  assert.deepEqual(battleLine(b4), ['hero', 'ally', 'ally2', 'ally3'], '들어온 순서대로 1~4번 칸');
  assert.deepEqual(['hero', 'ally', 'ally2', 'ally3'].map((w) => battleRank(b4, w as never)), [0, 1, 2, 3]);
  assert.deepEqual(['ally2', 'ally3'].map((w) => battleDistOf(b4, w as never)), [2, 2], '3·4번 칸은 멀리');
  // 3번 칸은 도망 못 하고, 4번 칸 망치는 닿지 않는다. 앞뒤 칸 옮기기로 자리를 바꾼다
  const a3 = battleActions(b4, 'ally2');
  assert.ok(!a3.some((a) => a.id === 'flee'), '동료는 도망치지 못한다');
  assert.ok(!battleActions(b4, 'ally3').find((a) => a.id === 'slash')?.ok, '4번 칸 망치는 맨 앞 적에 닿지 않는다');
  assert.ok(a3.find((a) => a.id === 'advance')?.ok && a3.find((a) => a.id === 'retreat')?.ok, '가운데 칸은 앞뒤로 옮긴다');
  assert.ok(!battleActions(b4, 'ally3').find((a) => a.id === 'retreat')?.ok, '맨 뒤 칸은 더 뒤로 못 간다');
  // 라운드 순서에 넷이 모두 든다
  const seen = new Set<string>();
  for (let i = 0; i < 40 && !b4.over && seen.size < 4; i++) {
    const w = battleActor(b4);
    seen.add(w);
    battleAct(b4, 'guard');
  }
  assert.ok(seen.has('ally2') && seen.has('ally3'), `3·4번 칸 동료도 차례가 온다 (${[...seen].join(',')})`);
  // 자리 바꾸기: 3번 칸이 앞으로 옮기면 2번과, 뒤로 옮기면 4번과
  const sb = four();
  sb.heroSlots = ['hero', 'ally', 'ally2', 'ally3'];
  sb.order = ['ally2', 'hero'];
  battleAct(sb, 'advance');
  assert.deepEqual(battleLine(sb), ['hero', 'ally2', 'ally', 'ally3'], '3번 칸이 앞사람과 바꾼다');
  const sb2 = four();
  sb2.heroSlots = ['hero', 'ally', 'ally2', 'ally3'];
  sb2.order = ['ally2', 'hero'];
  battleAct(sb2, 'retreat');
  assert.deepEqual(battleLine(sb2), ['hero', 'ally', 'ally3', 'ally2'], '뒤로 옮기기는 뒷사람과');
  // 2번 칸이 쓰러지면 뒷사람이 한 칸씩 당겨 선다
  const fb = four();
  fb.ally!.down = true;
  assert.deepEqual([battleRank(fb, 'ally2'), battleRank(fb, 'ally3'), battleRank(fb, 'ally')], [1, 2, 3], '쓰러진 자리는 뒷사람이 채운다');
  // 쏘는 적은 4번 칸까지 노린다 (근접 적은 2번 칸까지)
  let deep = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const b = newBattle({ seed, foe: 'bandit', ally: 'guard', more: [{ ally: 'hunter' }, { ally: 'farmer' }] });
    b.order = ['hero', 'king'];
    b.king.intent = 'sling';
    drainBattleEvents(b);
    battleAct(b, 'guard');
    if (drainBattleEvents(b).some((e) => (e.t === 'hit' || e.t === 'miss') && (e.who === 'ally2' || e.who === 'ally3'))) deep++;
  }
  assert.ok(deep > 0, '돌팔매는 3·4번 칸까지 닿는다');
  // 옆 사람 감기: 천이 넉넉한 의원·재봉사만, 바로 앞·뒤 칸에서 가장 다친 사람
  const tb = newBattle({ seed: 8, ally: 'physician', more: [{ ally: 'guard' }], dist: 1 });
  assert.ok(!battleActions(tb, 'hero').some((a) => a.id === 'bandageMate'), '천이 적은 사람은 옆 사람을 감지 못한다');
  assert.equal(battleActions(tb, 'ally').find((a) => a.id === 'bandageMate')?.why, '곁에 다친 사람이 없다');
  tb.hero.parts.torso.hp -= 8;
  tb.more[0].state.parts.torso.hp -= 3;
  tb.order = ['ally', 'king'];
  const torsoBefore = tb.hero.parts.torso.hp;
  battleAct(tb, 'bandageMate');
  assert.equal(tb.hero.parts.torso.hp, torsoBefore + 5, '의원이 더 많이 다친 1번 칸 주인공을 감는다');
  assert.equal(tb.ally!.bandage, FIGHTER_PROFILES.physician.items.bandage! - 1, '의원의 천이 하나 준다');
  // 들이받기에 나동그라진 1번 칸은 뒷사람 뒤로 밀려나 자리가 바뀐다
  let pushed = 0;
  for (let seed = 1; seed <= 40 && !pushed; seed++) {
    const b = newBattle({ seed, foe: 'moose', ally: 'guard', dist: 1 });
    b.order = ['hero', 'king'];
    b.king.intent = 'charge';
    drainBattleEvents(b);
    battleAct(b, 'guard');
    // 나동그라짐은 다음 라운드를 굴릴 때 풀리므로, 밀려난 외침과 자리 바꿈 이벤트로 본다
    const ev = drainBattleEvents(b);
    if (ev.some((e) => e.t === 'call' && e.text.includes('밀려나')) && ev.some((e) => e.t === 'swap' && e.front === 'ally')) pushed++;
  }
  assert.ok(pushed > 0, '들이받기에 나동그라지면 2번 칸으로 밀려난다');
  // 같은 시드면 넷이 싸운 판도 같은 기록, 자동 플레이가 끝까지 돈다
  const run = () => battlePlayOut(77, tellPolicy, { ally: 'guard', more: [{ ally: 'hunter' }, { ally: 'farmer' }] }).b.log;
  assert.deepEqual(run(), run(), '넷이 싸운 판도 같은 시드는 같은 기록');
}

// ───────── 적 부위-기술 표 (docs/combat.md 8장 결정 2): 모든 적의 부위가 막는 기술이 있다 ─────────
{
  const breakPart = (b: ReturnType<typeof newBattle>, key: (typeof BATTLE_PARTS)[number]) => { b.king.parts[key].hp = 0; };
  // 곰 할퀴기는 두 앞발이 다 있어야 한다 (예전에는 하나만 있어도 됐다)
  const bear = newBattle({ seed: 2, foe: 'bear', dist: 0 });
  assert.ok(foeCanDo(bear, 'claw'), '성한 곰은 할퀸다');
  breakPart(bear, 'larm');
  assert.ok(!foeCanDo(bear, 'claw'), '앞발 하나가 꺾이면 할퀴지 못한다');
  // 지팡이 도적의 단검은 왼손이다
  const wand = newBattle({ seed: 2, foe: 'wandBandit', dist: 0 });
  breakPart(wand, 'rarm');
  assert.ok(foeCanDo(wand, 'stab'), '지팡이 든 팔이 꺾여도 왼손 단검은 쓴다');
  const wand2 = newBattle({ seed: 2, foe: 'wandBandit', dist: 0 });
  breakPart(wand2, 'larm');
  assert.ok(!foeCanDo(wand2, 'stab'), '왼팔이 꺾이면 단검을 못 쓴다');
  // 독사는 목이 꺾이면 물지 못한다
  const snake = newBattle({ seed: 2, foe: 'snake', dist: 0 });
  breakPart(snake, 'larm');
  assert.ok(!foeCanDo(snake, 'fangs'), '목이 꺾인 독사는 물지 못한다');
  // 들개는 뒷다리가 꺾이면 덮치지 못한다
  const dog = newBattle({ seed: 2, foe: 'dog', dist: 0 });
  breakPart(dog, 'legs');
  assert.ok(!foeCanDo(dog, 'dogLunge'), '다리가 꺾인 들개는 덮치지 못한다');
  // 머리가 부서진 도적은 어지러워 덜 맞힌다: 부위가 성할 때는 같은 시드가 같은 기록이다
  const hits = (dizzy: boolean) => {
    let n = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const b = newBattle({ seed, foe: 'bandit' });
      b.heroSlots = ['hero', null, null, null];
      b.foeSlots = [0, null, null, null];
      b.order = ['hero', 'king'];
      if (dizzy) breakPart(b, 'head');
      b.hero.parts.torso.hp = 999;
      b.hero.parts.torso.max = 999;
      drainBattleEvents(b);
      battleAct(b, 'guard');
      n += drainBattleEvents(b).filter((e) => e.t === 'hit' && e.who === 'hero').length;
    }
    return n;
  };
  assert.ok(hits(true) < hits(false), '머리가 부서진 도적은 덜 맞힌다');
  // 예고에 기술을 쓰는 부위와 노리는 곳이 붙는다
  const tb = newBattle({ seed: 2, foe: 'bear', dist: 0 });
  tb.king.intent = 'claw';
  const tell = battleTell(tb);
  assert.ok(tell?.uses?.includes('·'), `할퀴기 예고에 두 앞발 (${tell?.uses})`);
  // 부위가 부서질 때 새로 막힌 기술을 알린다
  const lb = newBattle({ seed: 2, foe: 'bear' });
  lb.king.parts.rarm.hp = 0;
  lb.king.parts.larm.hp = 1;
  lb.order = ['hero', 'king'];
  const lbCalls: string[] = [];
  for (let i = 0; i < 20 && lb.king.parts.larm.hp > 0 && !lb.over; i++) {
    if (battleActor(lb) !== 'hero') break;
    battleTarget(lb, 0);
    const a = battleActions(lb, 'hero').find((x) => x.ok && x.targetPart === 'larm') ?? battleActions(lb, 'hero').find((x) => x.ok && x.id === 'advance');
    if (!a) break;
    battleAct(lb, a.id);
    for (const e of drainBattleEvents(lb)) if (e.t === 'call') lbCalls.push(e.text);
  }
  assert.ok(lb.king.parts.larm.hp <= 0, '앞발을 꺾었다');
  assert.ok(lbCalls.some((l) => l.includes('할퀴기') && l.includes('못 한다')), `앞발이 꺾이면 할퀴기를 못 한다고 알린다 (${lbCalls.join(' / ')})`);
  // 휘감는 덩굴(숲의 왕)이 2번 칸을 감으면 1번 칸으로 끌어낸다
  let pulled = 0;
  for (let seed = 1; seed <= 60 && !pulled; seed++) {
    const b = newBattle({ seed, ally: 'guard' });
    b.heroSlots = ['hero', 'ally', null, null];
    b.foeSlots = [0, null, null, null];
    b.order = ['hero', 'king'];
    b.king.intent = 'roots';
    drainBattleEvents(b);
    battleAct(b, 'guard');
    const ev = drainBattleEvents(b);
    if (ev.some((e) => e.t === 'swap' && e.front === 'ally')) {
      assert.equal(battleFront(b), 'ally', '감긴 동료가 1번 칸으로 끌려 나왔다');
      pulled++;
    }
  }
  assert.ok(pulled > 0, '덩굴이 2번 칸을 감아 끌어낸 판이 있다');
}

// ───────── 대치 전투 4단계 균형: 동료 스펙 복구 + 초반 경비병·반 친구 + 적 강화 + 잘 잡는 적 + [인연] 반 친구 쪽 ─────────
{
  // 1) 초반 판정: 프롤로그(412년, 0~59일) + 본편 첫 해(413년, 60~179일)는 true, 둘째 해(414년, 180일~)는 false
  assert.equal(EARLY_ALLY_END_YEAR, 414);
  assert.equal(earlyAllyOnly(0), true, '412년 가을 1일(프롤로그)은 초반');
  assert.equal(earlyAllyOnly(59), true, '412년 겨울 30일은 초반');
  assert.equal(earlyAllyOnly(60), true, '413년 봄 1일(본편 첫 해)은 초반');
  assert.equal(earlyAllyOnly(179), true, '413년 겨울 30일은 초반');
  assert.equal(earlyAllyOnly(180), false, '414년 봄 1일(둘째 해)부터 초반 해제');

  // 2) 초반에는 반 친구(G.students 전부)와 경비병('경비병'·'경비대장')만 낀다. 반 친구·경비병이 아닌 헌터·우호 어른은 빠진다
  initVillage();
  P.gone = false;
  P.form = 'human';
  P.story = 'main';
  G.mins = 60 * 1440 + 10 * 60; // 본편 첫 해 봄 1일
  const [px, py] = marketCells[0];
  [P.x, P.y] = [px, py];
  const adultGuard = G.npcs.find((n) => n.job === '경비병' && !G.students.includes(n))!;
  const adultHunter = G.npcs.find((n) => n.job === '헌터' && !G.students.includes(n))!;
  const mate = G.students.find((n) => n !== G.students[0] && G.npcs.includes(n))!;
  const enemy = makeBear(px + 2, py);
  G.foes = [enemy];
  [adultGuard.x, adultGuard.y] = [px + 1, py];
  [adultHunter.x, adultHunter.y] = [px - 1, py];
  [mate.x, mate.y] = [px, py + 1];
  adultGuard.attitude = '중립';
  adultHunter.attitude = '우호';
  // 영입하지 않았어도 싸울 수 있는 반 친구(G.students)는 초반에 합류한다
  mate.job = '헌터';
  mate.attitude = '중립';
  assert.ok(isEarlyAlly(adultGuard), '경비병은 초반에도 합류 대상');
  assert.ok(!isEarlyAlly(adultHunter), '반 친구·경비병이 아닌 헌터는 초반 제외');
  assert.ok(isClassmateAlly(mate) && isEarlyAlly(mate));
  const earlySides = combatSides([enemy]);
  assert.ok(earlySides.allies.includes(adultGuard), '초반에도 경비병은 동료로 낀다');
  assert.ok(earlySides.allies.includes(mate), '초반에 영입 안 한 반 친구도 싸울 수 있으면 낀다');
  assert.ok(!earlySides.allies.includes(adultHunter), '초반에 반 친구·경비병이 아닌 우호 헌터는 빠진다');
  // 반 친구는 한 싸움에 한 사람만: 곁을 따르는 동료가 있으면 그 사람만, 없으면 가장 가까운 한 사람만 (경비병은 그대로 낀다)
  const mate2 = G.students.find((n) => n !== G.students[0] && n !== mate && G.npcs.includes(n))!;
  [mate2.x, mate2.y] = [px, py - 1];
  mate2.job = '헌터';
  mate2.attitude = '중립';
  const twoKids = combatSides([enemy]);
  assert.equal(twoKids.allies.filter((u) => !('kind' in u) && G.students.includes(u as Npc)).length, 1, '동료가 없어도 반 친구는 한 사람만 낀다');
  assert.ok(twoKids.allies.includes(adultGuard), '경비병은 반 친구와 상관없이 낀다');
  mate2.mateDay = dayOf();
  mate2.follow = true;
  mate2.attitude = '우호';
  const withMate = combatSides([enemy]);
  assert.ok(withMate.allies.includes(mate2), '함께 다니는 동료가 낀다');
  assert.ok(!withMate.allies.includes(mate), '동료가 있으면 다른 반 친구는 끼지 않는다');
  mate2.mateDay = undefined;
  mate2.follow = false;
  mate2.attitude = undefined;
  [mate2.x, mate2.y] = mate2.home.door;

  // 본편 둘째 해(414년)부터는 반 친구·경비병이 아닌 어른도 합류한다
  G.mins = 180 * 1440 + 10 * 60;
  const laterSides = combatSides([enemy]);
  assert.ok(laterSides.allies.includes(adultGuard) && laterSides.allies.includes(adultHunter), '둘째 해부터는 헌터·우호 어른도 낀다');

  // 3) 동료 스펙 그대로 + PARTY_HP 0 (동료를 데려가도 적이 세지지 않는다)
  const bSolo = newBattle({ seed: 10, foe: 'forestKing', dist: 0 });
  const bOne = newBattle({ seed: 10, foe: 'forestKing', ally: 'guard', dist: 0 });
  const bThree = newBattle({ seed: 10, foe: 'forestKing', ally: 'guard', more: [{ ally: 'farmer' }, { ally: 'riverWorker' }], dist: 0 });
  const bHeroGuard = newBattle({ seed: 10, foe: 'forestKing', fighter: 'guard', dist: 0 });
  assert.equal(PARTY_HP, 0, 'PARTY_HP는 0으로 꺼 둔다');
  assert.equal(bOne.ally!.stamina, 70, '동료 시작 기력은 원래대로 70');
  assert.equal(bOne.ally!.food, FIGHTER_PROFILES.guard.items.food, '동료 먹이는 직업 그대로');
  assert.equal(bOne.ally!.bandage, FIGHTER_PROFILES.guard.items.bandage, '동료 천은 직업 그대로');
  assert.equal(battleHit(bOne, 'spear', 'torso', 'ally'), battleHit(bHeroGuard, 'spear', 'torso', 'hero'), '동료 명중은 주인공 자리와 같다');
  assert.equal(bOne.king.parts.torso.max, bSolo.king.parts.torso.max, '동료를 데려가도 적 체력이 오르지 않는다');
  assert.equal(bThree.king.parts.torso.max, bSolo.king.parts.torso.max, '동료가 셋이어도 적 체력은 그대로');

  // 4) 직업마다 잘 잡는 적 (favored): 주인공·동료 자리 모두, 무리 판에서는 b.target 기준
  const bHunterFk = newBattle({ seed: 10, foe: 'forestKing', fighter: 'hunter', dist: 0 });
  const bHunterBear = newBattle({ seed: 10, foe: 'bear', fighter: 'hunter', dist: 0 });
  const bFhBear = newBattle({ seed: 10, foe: 'bear', ally: 'forestHunter', dist: 1 });
  const bFhFk = newBattle({ seed: 10, foe: 'forestKing', ally: 'forestHunter', dist: 1 });
  assert.ok(favoredBonus(bHunterFk, 'hero'), '헌터는 숲의 왕을 잘 잡는다');
  assert.equal(favoredBonus(bHunterBear, 'hero'), null, '헌터는 곰에 보너스가 없다');
  assert.ok(favoredBonus(bFhBear, 'ally'), '숲 사냥꾼 동료는 곰을 잘 잡는다');
  assert.equal(favoredBonus(bFhFk, 'ally'), null, '숲 사냥꾼은 숲의 왕에 보너스가 없다');
  // 무리 판에서 b.target 기준 판정 (1번 도적 → 보너스 없음, 2번 들개 → 숲 사냥꾼 보너스 있음)
  const bPackFav = newBattle({ seed: 10, foe: 'bandit', pack: [{ foe: 'dog' }], ally: 'forestHunter', dist: 1 });
  assert.equal(favoredBonus(bPackFav, 'ally'), null, '도적을 노릴 때는 보너스 없음');
  battleTarget(bPackFav, 1);
  assert.ok(favoredBonus(bPackFav, 'ally'), '노린 적을 들개로 바꾸면 숲 사냥꾼 보너스가 붙는다');

  // 5) 승률 검증 (2026-12-18 대치 2차, infoPolicy 기준, 기력 70, 500판): 6종 적 목표 띠와 순서
  const fkHunter = winRates(infoPolicy, 300, { fighter: 'protagonist', stamina: 70, foe: 'forestKing', ally: 'hunter' }).count.win / 300;
  assert.ok(fkHunter >= 0.75, `맞는 직업 헌터는 숲의 왕을 쉽게 잡는다 (${(fkHunter * 100).toFixed(1)}%)`);

  // 5-2) infoPolicy 최종 목표 띠 검증 (6단계 완료: 혼자 15~30%, 학생 1 45~75%, 동료 2 85~92%, 동료 3 90~95%, 순서 혼자 ≤ 하나 ≤ 둘 ≤ 셋)
  const crowdCases = [
    ['숲의 왕', { foe: 'forestKing' }],
    ['곰', { foe: 'bear' }],
    ['도적', { foe: 'bandit' }],
    ['도적 둘', { foe: 'bandit', pack: [{ foe: 'bandit' }] }],
    ['지팡이 도적', { foe: 'wandBandit' }],
    ['큰문어', { foe: 'kraken' }],
  ] as const;
  for (const [label, foeOpts] of crowdCases) {
    const solo = winRates(infoPolicy, 500, { fighter: 'protagonist', stamina: 70, ...foeOpts }).count.win / 500;
    const one = winRates(infoPolicy, 500, { fighter: 'protagonist', stamina: 70, ...foeOpts, ally: 'youth' }).count.win / 500;
    const two = winRates(infoPolicy, 500, { fighter: 'protagonist', stamina: 70, ...foeOpts, ally: 'youth', more: [{ ally: 'scout' }] }).count.win / 500;
    const three = winRates(infoPolicy, 500, { fighter: 'protagonist', stamina: 70, ...foeOpts, ally: 'youth', more: [{ ally: 'farmer' }, { ally: 'scout' }] }).count.win / 500;
    assert.ok(solo >= 0.15 && solo <= 0.30, `${label} 혼자 승률 ${(solo * 100).toFixed(1)}% (목표 15~30%)`);
    assert.ok(one >= 0.45 && one <= 0.75, `${label} 학생 1 승률 ${(one * 100).toFixed(1)}% (목표 45~75%)`);
    assert.ok(two >= 0.85 && two <= 0.92, `${label} 동료 둘 승률 ${(two * 100).toFixed(1)}% (목표 85~92%)`);
    assert.ok(three >= 0.90 && three <= 0.95, `${label} 동료 셋 승률 ${(three * 100).toFixed(1)}% (목표 90~95%)`);
    assert.ok(
      solo <= one && one <= two && two <= three,
      `${label} 순서 위반: 혼자 ${(solo * 100).toFixed(1)}% / 하나 ${(one * 100).toFixed(1)}% / 둘 ${(two * 100).toFixed(1)}% / 셋 ${(three * 100).toFixed(1)}%`,
    );
  }
  // 무리 기술 예고·부위 파괴·혼자/둘 제외·멀리 회피
  assert.ok(!FOES.forestKing.options(0, () => true, false, null, 2).some(([m]) => m === 'thrash'), '동료 1까지는 마구 휘두르기 없음');
  assert.ok(FOES.forestKing.options(0, () => true, false, null, 3).some(([m]) => m === 'thrash'), '우리 편 셋 이상이면 마구 휘두르기 선택 가능');
  assert.ok(!FOES.bandit.options(0, () => true, false, null, 1).some(([m]) => m === 'flurry'), '혼자일 때는 몰아 베기 없음');
  assert.ok(FOES.bandit.options(0, () => true, false, null, 3).some(([m]) => m === 'flurry'), '우리 편 셋 이상이면 몰아 베기 선택 가능');
  const bThrash = newBattle({ seed: 15, foe: 'forestKing', ally: 'youth', more: [{ ally: 'scout' }] });
  bThrash.foeSlots = [null, null, 0, null];
  bThrash.king.intent = 'thrash';
  bThrash.king.intentHidden = false;
  assert.equal(battleTell(bThrash)?.uses, '왼팔·오른팔', '마구 휘두르기 예고에 쓰는 부위 표시');
  assert.equal(battleTell(bThrash)?.aims, '몸통', '마구 휘두르기 예고에 노리는 부위 표시');
  bThrash.order = ['hero', 'king'];
  const hpBeforeThrash = bThrash.hero.parts.torso.hp;
  battleAct(bThrash, 'guard');
  assert.equal(bThrash.hero.parts.torso.hp, hpBeforeThrash, '멀리 떨어져 있으면 마구 휘두르기가 빗나간다');
  bThrash.king.parts.larm.hp = 0;
  assert.ok(!foeCanDo(bThrash, 'thrash'), '왼팔이 부서지면 마구 휘두르기 불가');
  const bFlurry = newBattle({ seed: 15, foe: 'bandit', ally: 'youth', more: [{ ally: 'scout' }] });
  bFlurry.foeSlots = [null, null, 0, null];
  bFlurry.king.intent = 'flurry';
  bFlurry.king.intentHidden = false;
  assert.equal(battleTell(bFlurry)?.uses, '오른팔', '몰아 베기 예고에 쓰는 부위 표시');
  assert.equal(battleTell(bFlurry)?.aims, '오른팔', '몰아 베기 예고에 노리는 부위 표시');
  bFlurry.king.parts.rarm.hp = 0;
  assert.ok(!foeCanDo(bFlurry, 'flurry'), '오른팔이 부서지면 몰아 베기 불가');

  // 6) [인연] 창 반 친구 쪽 (ui/socialPanel.ts)
  initVillage();
  P.story = 'main';
  P.gone = false;
  P.form = 'human';
  P.arm = { name: G.students[0].name, hunger: 0, stage: 1, met: true };
  G.mins = 60 * 1440 + 10 * 60;
  const cl = classmateList();
  assert.equal(cl[0], G.students[0], '클라라가 반 친구 목록 맨 위에 온다');
  const claraInfo = classmateSummary(cl[0]);
  assert.ok(claraInfo.isClara && !claraInfo.invitable && claraInfo.status.includes('오른팔'), '클라라는 오른팔 상태로 표시되고 초대 불가');
  const peer = cl[1];
  peer.adultPath = undefined;
  peer.bond = 10;
  assert.ok(!classmateSummary(peer).invitable && inviteBlockReason(peer)?.includes('스무 살'), '스무 살 전에는 초대 불가 까닭 표시');
  peer.adultPath = 413;
  peer.job = '농부';
  assert.ok(!classmateSummary(peer).invitable && inviteBlockReason(peer)?.includes('인연'), '인연 부족 시 까닭 표시');
  peer.bond = 50;
  peer.key = 'work';
  peer.follow = false;
  assert.ok(classmateSummary(peer).invitable && classmateSummary(peer).path === '농부', '조건을 채우면 동료 초대 가능·직업 이름은 [임시] 없이 그대로 표시');
  setSocialSub('classmates');
  assert.equal(socialSubTab(), 'classmates');
  setSocialSub('neighbors');
  assert.equal(socialSubTab(), 'neighbors');
}

// ───────── 대치 전투 자르기(sever) · 패배 시 의원 깨어남 · 의족 · 빚 (combat.md 8장 "자르기와 쓰러진 뒤") ─────────
{
  // 1) 자르기 예고에 정확한 부위(왼팔·오른팔·다리) 표시
  const bTell = newBattle({ seed: 12, foe: 'bandit', dist: 0 });
  bTell.king.intent = 'sever';
  bTell.king.severPart = 'larm';
  bTell.king.severTarget = 'hero';
  assert.equal(battleTell(bTell)?.aims, '왼팔', '자르기 예고에 왼팔 표시');
  bTell.king.severPart = 'rarm';
  assert.equal(battleTell(bTell)?.aims, '오른팔', '자르기 예고에 오른팔 표시');
  bTell.king.severPart = 'legs';
  assert.equal(battleTell(bTell)?.aims, '다리', '자르기 예고에 다리 표시');
  assert.equal(battleTell(bTell)?.uses, '오른팔', '도적 자르기 쓰는 부위: 오른팔');

  // 2) 쓰는 부위를 부수면 못 씀 (도적 오른팔, 지팡이 도적 왼팔, 칼 없는 사람 적 불가)
  assert.ok(foeCanDo(bTell, 'sever'), '도적 오른팔이 성하면 자르기 가능');
  bTell.king.parts.rarm.hp = 0;
  assert.ok(!foeCanDo(bTell, 'sever'), '도적 오른팔이 부서지면 자르기 불가');
  const bWand = newBattle({ seed: 12, foe: 'wandBandit', dist: 0 });
  assert.ok(foeCanDo(bWand, 'sever'), '지팡이 도적 왼팔이 성하면 자르기 가능');
  bWand.king.parts.larm.hp = 0;
  assert.ok(!foeCanDo(bWand, 'sever'), '지팡이 도적 왼팔이 부서지면 자르기 불가');
  const bKnight = newBattle({ seed: 12, foe: 'person', person: { fighter: 'knight' }, dist: 0 });
  const bFarmer = newBattle({ seed: 12, foe: 'person', person: { fighter: 'farmer' }, dist: 0 });
  assert.ok(foeCanDo(bKnight, 'sever'), '칼 든 기사는 자르기 가능');
  assert.ok(!foeCanDo(bFarmer, 'sever'), '괭이 든 농부는 자르기 불가');
  assert.ok(!FOES.bear.options(0, () => true, false, null).some(([m]) => m === 'sever'), '짐승(곰)은 자르기를 쓰지 않는다');
  assert.ok(!FOES.bandit.options(0, () => true, false, 'sever').some(([m]) => m === 'sever'), '바로 앞 차례에 쓴 뒤에는 다시 고르지 않는다');

  // 3) 막기(guard) 중이면 잘리지 않고 최소 1 남음
  let guardedHit = false;
  for (let seed = 1; seed <= 30 && !guardedHit; seed++) {
    const b = newBattle({ seed, foe: 'bandit' });
    b.heroSlots = ['hero', null, null, null];
    b.foeSlots = [0, null, null, null];
    b.order = ['hero', 'king'];
    b.king.intent = 'sever';
    b.king.severPart = 'larm';
    b.king.severTarget = 'hero';
    b.hero.parts.larm.hp = 2;
    battleAct(b, 'guard');
    const ev = drainBattleEvents(b);
    if (ev.some((e) => e.t === 'hit' && e.who === 'hero' && e.part === 'larm')) {
      assert.ok(b.hero.parts.larm.hp >= 1, '막기 중이면 자르기에 맞아도 부위가 0이 되지 않는다');
      guardedHit = true;
    }
  }
  assert.ok(guardedHit, '막기 중 자르기 피격 검증 완료');

  // 4) 막지 않고 맞으면 부위가 0으로 잘림 + 다리 잘림 시 severedLegs 표시
  let severedHit = false;
  for (let seed = 1; seed <= 30 && !severedHit; seed++) {
    const b = newBattle({ seed, foe: 'bandit' });
    b.heroSlots = ['hero', null, null, null];
    b.foeSlots = [0, null, null, null];
    b.order = ['hero', 'king'];
    b.king.intent = 'sever';
    b.king.severPart = 'legs';
    b.king.severTarget = 'hero';
    battleAct(b, 'breathe');
    const ev = drainBattleEvents(b);
    if (ev.some((e) => e.t === 'hit' && e.who === 'hero' && e.part === 'legs')) {
      assert.equal(b.hero.parts.legs.hp, 0, '막지 않고 자르기에 맞으면 다리가 0이 된다');
      assert.equal(b.hero.severedLegs, true, '자르기로 다리가 잘리면 severedLegs 표시');
      severedHit = true;
    }
  }
  assert.ok(severedHit, '자르기 명중 시 부위 절단 검증 완료');

  // 5) 닿지 않으면 빗나감 (물러서기 / 자리 바꾸기)
  const bRet = newBattle({ seed: 5, foe: 'bandit' });
  bRet.heroSlots = ['hero', null, null, null];
  bRet.foeSlots = [0, null, null, null];
  bRet.order = ['hero', 'king'];
  bRet.king.intent = 'sever';
  bRet.king.severPart = 'larm';
  bRet.king.severTarget = 'hero';
  battleAct(bRet, 'retreat');
  assert.ok(bRet.hero.parts.larm.hp === bRet.hero.parts.larm.max, '물러서면 자르기가 빗나간다');

  const bSwap = newBattle({ seed: 5, foe: 'bandit', ally: 'guard' });
  bSwap.heroSlots = ['hero', 'ally', null, null];
  bSwap.foeSlots = [0, null, null, null];
  bSwap.order = ['hero', 'king'];
  bSwap.king.intent = 'sever';
  bSwap.king.severPart = 'larm';
  bSwap.king.severTarget = 'hero';
  battleAct(bSwap, 'retreat');
  assert.ok(bSwap.hero.parts.larm.hp === bSwap.hero.parts.larm.max && bSwap.ally!.parts.larm.hp === bSwap.ally!.parts.larm.max, '노린 사람이 뒤로 옮겨 빠지면 자르기가 빗나간다');

  // 6) 굳힌 팔 면역 (주인공 fixedArms, 동료 stone)
  let fixedBlocked = false;
  for (let seed = 1; seed <= 30 && !fixedBlocked; seed++) {
    const b = newBattle({ seed, foe: 'bandit', gear: { fixedArms: ['larm'] } });
    b.heroSlots = ['hero', null, null, null];
    b.foeSlots = [0, null, null, null];
    b.order = ['hero', 'king'];
    b.king.intent = 'sever';
    b.king.severPart = 'larm';
    b.king.severTarget = 'hero';
    battleAct(b, 'breathe');
    const ev = drainBattleEvents(b);
    if (ev.some((e) => e.t === 'call' && e.text.includes('막아냈다'))) {
      assert.equal(b.hero.parts.larm.hp, b.hero.parts.larm.max, '굳힌 팔은 자르기에 면역');
      fixedBlocked = true;
    }
  }
  assert.ok(fixedBlocked, '주인공 굳힌 팔 자르기 면역 확인');

  let mateFixedBlocked = false;
  for (let seed = 1; seed <= 30 && !mateFixedBlocked; seed++) {
    const b = newBattle({ seed, foe: 'bandit', ally: 'riverWorker', allyStoneArms: ['rarm'] });
    b.heroSlots = ['ally', 'hero', null, null];
    b.foeSlots = [0, null, null, null];
    b.order = ['hero', 'king'];
    b.king.intent = 'sever';
    b.king.severPart = 'rarm';
    b.king.severTarget = 'ally';
    battleAct(b, 'breathe');
    const ev = drainBattleEvents(b);
    if (ev.some((e) => e.t === 'call' && e.text.includes('막아냈다'))) {
      assert.equal(b.ally!.parts.rarm.hp, b.ally!.parts.rarm.max, '동료의 굳힌 팔(강꾼 오른팔)도 자르기에 면역');
      mateFixedBlocked = true;
    }
  }
  assert.ok(mateFixedBlocked, '동료 굳힌 팔 자르기 면역 확인');

  // 6b) 주인공 묶인 오른팔(클라라, gear.friendArm)은 자르기 대상에서 빠지고 맞아도 막아냄
  let severPlannedCount = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const b = newBattle({ seed, foe: 'bandit', fighter: 'protagonist', gear: { friendArm: true } });
    b.heroSlots = ['hero', null, null, null];
    b.foeSlots = [0, null, null, null];
    b.king.last = 'cut';
    b.order = ['hero', 'king'];
    b.king.intent = 'cut';
    battleAct(b, 'breathe');
    if (b.king.intent === 'sever') {
      severPlannedCount++;
      assert.notEqual(b.king.severPart, 'rarm', '묶인 오른팔(클라라)은 sever 계획 대상에서 빠진다');
    }
  }
  assert.ok(severPlannedCount > 0, 'friendArm 주인공 상대 sever 계획 검증 완료');
  let claraBlocked = false;
  for (let seed = 1; seed <= 30 && !claraBlocked; seed++) {
    const b = newBattle({ seed, foe: 'bandit', fighter: 'protagonist', gear: { friendArm: true } });
    b.heroSlots = ['hero', null, null, null];
    b.foeSlots = [0, null, null, null];
    b.order = ['hero', 'king'];
    b.king.intent = 'sever';
    b.king.severPart = 'rarm';
    b.king.severTarget = 'hero';
    battleAct(b, 'breathe');
    const ev = drainBattleEvents(b);
    if (ev.some((e) => e.t === 'call' && e.text.includes('막아냈다'))) {
      assert.equal(b.hero.parts.rarm.hp, b.hero.parts.rarm.max, '묶인 오른팔은 강제 sever에도 잘리지 않는다');
      claraBlocked = true;
    }
  }
  assert.ok(claraBlocked, '묶인 오른팔(클라라) 자르기 면역 확인');

  // 6c) 나무 의족(woodLeg): 값 120닢, 상점 진열, 특수 효과 없이 이동 느려짐만 해소
  assert.equal(RESCUE_LEG_LIMB, 'woodLeg');
  assert.equal(RESCUE_LEG_PRICE, 120);
  assert.equal(LIMBS.woodLeg.slot, 'leg');
  initVillage();
  const limbMaker = prostheticMaker()!;
  openLimbShop(limbMaker);
  let sawWoodLeg = false;
  for (let i = 0; i < 15; i++) {
    if (limbShopPicked() === 'woodLeg') { sawWoodLeg = true; break; }
    limbShopStep(1);
  }
  closeLimbShop();
  assert.ok(sawWoodLeg, '의수상점 진열대에서 나무 의족을 판다');
  P.limbs = [];
  P.body.왼다리.hp = 0;
  assert.equal(legStepMul(P), 2, '다리 하나를 잃으면 걸음이 느려진다');
  const wLeg = gainLimb('woodLeg');
  assert.equal(wearLimb(wLeg, '왼다리'), null, '잃은 다리에 나무 의족 장착');
  assert.equal(legStepMul(P), 1, '나무 의족을 끼면 이동 느려짐이 사라진다');
  assert.equal(holdingIronLeg(), null, '나무 의족은 쇠받침 효과가 없다');
  assert.equal(springMoveBonus(), 0, '나무 의족은 용수철 효과가 없다');

  // 밤 흘리기 완료 도우미
  const runWake = (foeName: string, rescuer?: string): WakeResult => {
    let out: WakeResult | undefined;
    wakeInClinic(foeName, rescuer, (r) => { out = r; });
    for (let guard = 0; guard < 1200 && sleepRunning(); guard++) sleepRunTick();
    assert.ok(out, '아침까지 세계 턴이 돌아 깨어남 콜백이 불린다');
    return out!;
  };

  // 7) 대치 패배 → 세계 턴으로 아침까지 돌고 의원에서 깨어남 · 나무 의족과 빚 · 팔은 의수 없음 · 빚 갚기 · 옛 저장 호환
  initVillage();
  P.story = 'main';
  P.gone = false;
  P.limbs = [];
  P.debt = undefined;
  G.dead = false;
  G.paused = false;
  G.mins = 65 * 1440 + 23 * 60 + 30; // 밤 23:30 (아침 6시까지 세계 턴으로 진행)
  const foeBandit = makeBear(P.x + 1, P.y);
  const startDay = dayOf();

  // 7a) 다리 잘린 채 패배 → 세계에서 두 다리 중 하나만 잃고, 의원 깨어남에서 나무 의족 장착 + 120닢 빚
  const bLeg = newBattle({ seed: 3, foe: 'bandit', dist: 0 });
  bLeg.hero.parts.legs.hp = 0;
  bLeg.hero.severedLegs = true;
  bLeg.hero.parts.torso.hp = 0;
  bLeg.over = 'lose';
  applyDuel(bLeg, foeBandit, { food: 2, bracelet: 0, bandage: 2, wand: 0, stress: 0, friendArm: false });
  const lostLegs = (['왼다리', '오른다리'] as const).filter((pt) => P.body[pt].hp <= 0);
  assert.equal(lostLegs.length, 1, '자르기로 다리를 잃으면 세계에서는 두 다리 중 하나만 잃는다');
  const wakeRes = runWake('도적');
  for (let k = 0; k < 10 && dialogOpen(); k++) dialogKey('Enter');
  assert.equal(G.dead, false, '대치 전투에서 져도 죽지 않는다');
  assert.equal(wakeRes.place, 'clinic');
  assert.ok(inClinic(P), '의원 1층에서 깨어난다');
  assert.ok(P.body.몸통.hp >= 2 && P.body.머리.hp >= 2, '몸통과 머리가 깨어날 만큼 되살아난다');
  assert.equal(dayOf(), startDay + 1, '세계 턴이 돌아 이튿날 아침으로 시간이 흐른다');
  assert.deepEqual(wakeRes.fittedLegs, lostLegs, '잃은 다리 자리에 의족을 달아 준다');
  assert.equal(wornOn(lostLegs[0])?.id, 'woodLeg', '기본 나무 의족이 장착된다');
  assert.equal(wakeRes.debtAdded, 120, '나무 의족 값 120닢만큼 빚이 생긴다');
  assert.equal(P.debt?.amount, 120, 'Player.debt에 남은 빚 기록');
  const journalWithDebt = objectiveJournal();
  assert.ok(journalWithDebt.side.some((g) => g.id === 'debt' && g.next.includes('120닢')), '[목표]에 남은 빚 표시');
  assert.ok(journalWithDebt.personal[0].includes('120닢'), '상황 칸에 남은 빚 표시');

  // 7b) 팔만 잃고 쓰러졌을 때는 의수·빚 없음
  P.debt = undefined;
  P.limbs = [];
  P.body.왼다리.hp = P.body.왼다리.max;
  P.body.오른다리.hp = P.body.오른다리.max;
  P.body.왼팔.hp = 0;
  G.mins = 67 * 1440 + 23 * 60 + 30;
  const wakeArm = runWake('도적');
  for (let k = 0; k < 10 && dialogOpen(); k++) dialogKey('Enter');
  assert.equal(wakeArm.fittedLegs.length, 0, '팔을 잃어도 의수를 달아 주지 않는다');
  assert.equal(wakeArm.debtAdded, 0, '팔만 잃었으면 빚도 없다');
  assert.equal(P.limbs.length, 0, '팔 의수가 추가되지 않았다');
  assert.equal(P.debt, undefined, '빚이 생기지 않았다');

  // 7c) 숨어 지내는 5장(P.story === 'ch6')에는 의원이 아니라 자기 집에서 깨어나고 의족·빚 없음 + 겨울 30일 밤 endPrologue 발생
  initVillage();
  P.story = 'ch6';
  P.gone = false;
  P.limbs = [];
  P.debt = undefined;
  P.body.왼다리.hp = 0;
  G.dead = false;
  G.paused = false;
  G.introVisitorDone = true;
  G.cmStage = 2;
  // 실제 5장처럼 주인공 집에는 주인공 혼자 산다 (부모는 서쪽 집으로 옮겨 간 뒤)
  for (const n of G.npcs) if (n.home === P.home) { n.x = 1; n.y = 1; }
  P.ch6WeatherTut = 'done';
  P.ch6BondTut = 'done';
  P.ch6GatherTut = 'done';
  P.ch6DuelTut = 'done';
  P.ch6MindTut = { done: true };
  G.mins = 59 * 1440 + 23 * 60 + 50; // 겨울 30일 밤 23:50 (10분 뒤 새해 자정 → endPrologue)
  const hideRes = runWake('도적', G.students[1].name);
  const hideDlg = dialogOpen() ? frontText() : '';
  for (let k = 0; k < 10 && dialogOpen(); k++) dialogKey('Enter');
  assert.equal(hideRes.place, 'home', '5장에서는 자기 집에서 깨어난다');
  assert.ok(!inClinic(P) && P.home.floors.some(([x, y]) => x === P.x && y === P.y), '주인공 집 안으로 옮겨졌다');
  assert.equal(hideRes.fittedLegs.length, 0, '5장에서는 의족을 달아 주지 않는다');
  assert.equal(P.debt, undefined, '5장에서는 빚이 생기지 않는다');
  assert.equal(P.story, 'main', `겨울 30일 밤을 세계 턴으로 지나며 새해 자정에 endPrologue가 실행된다 (day=${dayOf()} min=${G.mins % 1440} inter=${hideRes.interrupted} dead=${G.dead} dlg=${hideDlg})`);

  // 7d) 계절 끝 밤에 지면 자정의 계절 끝 판정(restoreTurn)이 빠지지 않고 실행된다
  initVillage();
  P.story = 'main';
  P.gone = false;
  G.dead = false;
  G.paused = false;
  G.introVisitorDone = true;
  const endSeasonDay = 60 + SEASON_DAYS - 1; // 413년 봄 마지막 날
  const curSeason = Math.floor(endSeasonDay / SEASON_DAYS);
  G.restore = { order: 0, given: [5, 5, 0, 3], since: curSeason };
  G.mins = endSeasonDay * 1440 + 23 * 60 + 50;
  runWake('도적');
  for (let k = 0; k < 10 && dialogOpen(); k++) dialogKey('Enter');
  assert.equal(G.restore?.late, 1, '계절 끝 밤을 세계 턴으로 지나며 restoreTurn이 빠져나가지 않고 실행된다');

  // 7e) 의수 장인에게 빚 갚기 (일부 → 전액)
  const maker = prostheticMaker()!;
  assert.ok(maker, '의수 장인이 마을에 있다');
  P.debt = { to: maker.id, amount: RESCUE_LEG_PRICE, reason: '의족 값' };
  const opts = debtOptions(maker);
  assert.equal(opts.length, 1, '의수 장인 대화에 빚 갚기 선택지가 나온다');
  const makerBefore = maker.home.money;
  G.money = 50;
  const r1 = payDebt(maker);
  assert.deepEqual(r1, { paid: 50, left: RESCUE_LEG_PRICE - 50 }, '가진 만큼 일부 갚는다');
  assert.equal(G.money, 0);
  assert.equal(maker.home.money, makerBefore + 50);
  G.money = RESCUE_LEG_PRICE;
  const r2 = payDebt(maker);
  assert.deepEqual(r2, { paid: RESCUE_LEG_PRICE - 50, left: 0 }, '나머지를 다 갚는다');
  assert.equal(P.debt, undefined, '다 갚으면 빚이 지워진다');
  assert.equal(debtOptions(maker).length, 0, '다 갚으면 빚 갚기 선택지가 사라진다');

  // 7f) 옛 저장(midas-deungjan-v15, P.debt 필드 없음) 불러오기 호환
  P.debt = { to: maker.id, amount: 80 };
  saveGame();
  const rawSave = JSON.parse(localStorage.getItem('midas-deungjan-v15')!);
  delete rawSave.P.debt;
  localStorage.setItem('midas-deungjan-v15', JSON.stringify(rawSave));
  loadGame();
  assert.equal(P.debt, undefined, '옛 저장(debt 없음)을 불러오면 빚 없이 정상 복원된다');
}

// ───────── 남서 가을빛 구릉 출현표 & 곰 영역(굴·경고·추격·귀환) ─────────
{
  initVillage();
  // 1) 새 게임 시작 뒤 남서 안의 종류별 마릿수가 기준 수 이상인지
  for (const [kind, , target] of SW_WILD_TARGETS) {
    const cnt = G.foes.filter((f) => f.kind === kind && inSwDistrict(f.x, f.y)).length;
    assert.ok(cnt >= target, `남서 ${kind} 마릿수 ${cnt} >= ${target}`);
  }
  const swBears = G.foes.filter((f) => f.kind === 'bear' && f.den && inSwDistrict(f.den[0], f.den[1]));
  assert.ok(swBears.length >= 1, '남서에 굴이 있는 곰이 최소 1마리 있어야 함');

  // 2) 남서 곰 굴이 교역로 ROAD 12칸↑, 숲의 왕 바위산 15칸↑, 집 문 13칸↑ 떨어져 있는지
  const den = swBearDen();
  assert.ok(den, '남서 곰 굴 자리가 존재해야 함');
  const swBear = swBears[0];
  assert.deepEqual(swBear.den, den, '남서 곰은 고정 굴 자리를 가져야 함');
  assert.equal(swBear.denRange, BEAR_DEN_RANGE, '곰 영역 반경 10칸');
  assert.ok(Math.max(Math.abs(den![0] - FOREST_KING_ANCHOR[0]), Math.abs(den![1] - FOREST_KING_ANCHOR[1])) >= 15, '굴은 숲의 왕 바위산에서 15칸 이상 떨어져야 함');
  assert.ok(houses.every((h) => Math.max(Math.abs(den![0] - h.door[0]), Math.abs(den![1] - h.door[1])) >= 13), '굴은 집 문에서 13칸 이상 떨어져야 함');
  let minRoad = 1e9;
  for (let y = Math.max(0, den![1] - 12); y <= Math.min(OUTDOOR_H - 1, den![1] + 12); y++) {
    for (let x = Math.max(0, den![0] - 12); x <= Math.min(W - 1, den![0] + 12); x++) {
      if (tile[I(x, y)] === ROAD) {
        const d = Math.max(Math.abs(x - den![0]), Math.abs(y - den![1]));
        if (d < minRoad) minRoad = d;
      }
    }
  }
  assert.ok(minRoad >= 12, `굴은 ROAD에서 12칸 이상 떨어져야 함 (실제 ${minRoad})`);

  // 테스트용 빈 평지에서 영역 곰 동작 검증 (주변 NPC/다른 적 간섭 차단)
  const testDen = den!;
  const savedFoes = G.foes;
  const savedNpcs = G.npcs;
  const savedP = { x: P.x, y: P.y, gone: P.gone };
  const savedMins = G.mins;
  try {
    G.npcs = [];
    P.gone = false;
    G.mins = 10 * 60; // 낮 (시야 8)

    // 굴 주변에서 영역 안(거리 6~7)·영역 밖(거리 11~12, 곰에서 시야 8칸 안) 걸을 수 있는 칸 찾기
    const findPass = (fn: (x: number, y: number) => boolean) => {
      for (let r = 1; r <= 18; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const x = testDen[0] + dx;
            const y = testDen[1] + dy;
            if (x > 1 && y > 1 && x < W - 2 && y < OUTDOOR_H - 2 && epass(x, y) && fn(x, y)) return [x, y] as [number, number];
          }
        }
      }
      return null;
    };

    const bear = makeBear(testDen[0], testDen[1], [1, 0]);
    bear.den = [testDen[0], testDen[1]];
    bear.denRange = BEAR_DEN_RANGE;
    G.foes = [bear];

    // 3) 영역 밖의 주인공은 보여도 쫓지 않는다 (곰을 영역 끝쪽(거리 7)에 두고, 주인공을 영역 밖(거리 11, 곰에서 4칸)에 배치)
    const edgeSpot = findPass((x, y) => {
      const dd = Math.max(Math.abs(x - testDen[0]), Math.abs(y - testDen[1]));
      return dd >= 6 && dd <= 8;
    })!;
    assert.ok(edgeSpot, '영역 가장자리 테스트 칸이 있어야 함');
    bear.x = edgeSpot[0];
    bear.y = edgeSpot[1];
    const outsideSpot = findPass((x, y) => {
      const dd = Math.max(Math.abs(x - testDen[0]), Math.abs(y - testDen[1]));
      const bd = Math.max(Math.abs(x - bear.x), Math.abs(y - bear.y));
      return dd >= BEAR_DEN_RANGE + 1 && dd <= BEAR_DEN_RANGE + 2 && bd <= 6;
    })!;
    assert.ok(outsideSpot, '영역 밖·시야 안 테스트 칸이 있어야 함');
    P.x = outsideSpot[0];
    P.y = outsideSpot[1];
    updateFoe(bear, 1);
    assert.equal(bear.targetKey, undefined, '영역 밖의 주인공은 시야 안에 있어도 쫓지 않는다');
    assert.equal(bear.warnedAt, undefined, '영역 밖에서는 경고하지 않는다');

    // 4) 영역에 들어오면 첫 턴에는 경고만 하고(warnedAt), 5칸 안으로 다가가면 쫓는다
    bear.x = testDen[0];
    bear.y = testDen[1];
    const warnSpot = findPass((x, y) => {
      const dd = Math.max(Math.abs(x - testDen[0]), Math.abs(y - testDen[1]));
      return dd >= BEAR_WARN_DIST + 1 && dd <= 7; // 6~7칸: 시야(8) 안, 영역(10) 안, 5칸 밖
    })!;
    assert.ok(warnSpot, '경고 거리(6~7칸) 테스트 칸이 있어야 함');
    P.x = warnSpot[0];
    P.y = warnSpot[1];
    const bx0 = bear.x;
    const by0 = bear.y;
    updateFoe(bear, 2);
    assert.equal(bear.warnedAt, G.mins, '영역 안 첫 발견 시 경고 시각을 남긴다');
    assert.equal(bear.targetKey, undefined, '첫 경고 턴에는 쫓지 않는다');
    assert.equal(bear.x, bx0);
    assert.equal(bear.y, by0);

    // 5칸 안으로 다가가면 쫓는다
    const closeSpot = findPass((x, y) => {
      const bd = Math.max(Math.abs(x - bear.x), Math.abs(y - bear.y));
      return bd >= 3 && bd <= BEAR_WARN_DIST;
    })!;
    assert.ok(closeSpot, '5칸 안 테스트 칸이 있어야 함');
    P.x = closeSpot[0];
    P.y = closeSpot[1];
    G.mins += 2;
    updateFoe(bear, 3);
    assert.equal(bear.targetKey, 'P', '경고 뒤 5칸 안으로 다가가면 쫓기 시작한다');

    // 5) 영역 + 3칸 밖으로 나가면 쫓기를 그만두고 경고도 풀린다
    const farSpot = findPass((x, y) => Math.max(Math.abs(x - testDen[0]), Math.abs(y - testDen[1])) >= BEAR_DEN_RANGE + BEAR_CHASE_EXTRA + 1)!;
    assert.ok(farSpot, '영역+3칸 밖 테스트 칸이 있어야 함');
    P.x = farSpot[0];
    P.y = farSpot[1];
    G.mins += 2;
    updateFoe(bear, 4);
    assert.equal(bear.targetKey, undefined, '영역+3칸 밖으로 나가면 쫓기를 그만둔다');
    assert.equal(bear.warnedAt, undefined, '영역을 벗어나면 경고가 풀린다');

    // 6) 여러 턴 동안 곰이 영역 밖으로 나가지 않는다
    bear.x = testDen[0];
    bear.y = testDen[1];
    P.gone = true;
    for (let t = 0; t < 80; t++) {
      G.mins += 2;
      updateFoe(bear, 10 + t);
      const d = Math.max(Math.abs(bear.x - testDen[0]), Math.abs(bear.y - testDen[1]));
      assert.ok(d <= BEAR_DEN_RANGE, `80턴 배회 중 곰이 영역(${BEAR_DEN_RANGE}) 밖으로 나가지 않아야 함 (실제 ${d})`);
    }

    // 7) 굴 없는 곰(옛 저장 모양)은 예전처럼 보이면 바로 쫓는다
    P.gone = false;
    const legacyBear = makeBear(testDen[0], testDen[1], [1, 0]);
    G.foes = [legacyBear];
    P.x = warnSpot[0];
    P.y = warnSpot[1];
    updateFoe(legacyBear, 100);
    assert.equal(legacyBear.targetKey, 'P', '굴 없는 곰은 시야 안에 보이면 바로 쫓는다');
  } finally {
    G.foes = savedFoes;
    G.npcs = savedNpcs;
    P.x = savedP.x;
    P.y = savedP.y;
    P.gone = savedP.gone;
    G.mins = savedMins;
  }
}

// ───────── 대치 전투 1차: 결과 창 · 적 정보판 기술 목록 · 노리는 칸(slots) · infoPolicy ─────────
{
  // 1) 적 행동 전에는 다음 기술이 화면 데이터(foeLastResult)에 드러나지 않는다
  const b0 = newBattle({ seed: 30, foe: 'forestKing', dist: 0, ally: 'youth' });
  b0.pack[0].lastResult = undefined;
  b0.lastFoeSlot = undefined;
  assert.equal(foeLastResult(b0), null, '적이 아직 행동하지 않았으면 결과 창 데이터가 비어 있다');
  assert.equal(foeLastResult(b0, 0), null, '특정 적 칸의 결과도 행동 전에는 비어 있다');

  // 2) 적 행동 뒤 결과 창 내용이 기술 이름·쓴 부위·맞은 칸·맞은 부위로 채워진다
  b0.order = ['hero', 'king'];
  b0.king.intent = 'sweep';
  battleAct(b0, 'guard');
  const rSweep = foeLastResult(b0);
  assert.ok(rSweep, '적 행동 뒤 결과가 기록된다');
  assert.equal(rSweep!.move, 'sweep');
  assert.equal(rSweep!.moveName, '휩쓸기');
  assert.equal(rSweep!.uses, '왼팔');
  // 3) 여럿을 친 기술(휩쓸기: 1·2번 칸)은 맞은 사람마다 줄이 생긴다
  assert.equal(rSweep!.hits.length, 2, '동료가 있을 때 휩쓸기는 1·2번 칸 두 명을 모두 기록한다');
  assert.deepEqual(rSweep!.hits.map((h) => h.slot), [1, 2], '맞은 칸 번호가 1·2번으로 기록된다');
  const lines = formatFoeResultLines(rSweep!);
  assert.equal(lines.length, 2, '여럿을 친 기술은 맞은 사람마다 한 줄씩 만든다');
  assert.ok(lines[0].includes('휩쓸기') && lines[0].includes('왼팔') && lines[0].includes('1번 칸'), `결과 줄 형식 확인: ${lines[0]}`);
  assert.ok(lines[1].includes('2번 칸'), `둘째 줄 2번 칸 확인: ${lines[1]}`);

  // 4) 정보판 기술 목록과 부위별 기술이 부서진 부위에 맞게 바뀐다
  const catBefore = foeMoveCatalog(b0, 0);
  assert.ok(catBefore.some((m) => m.id === 'sweep' && m.usable), '왼팔이 성하면 휩쓸기가 사용 가능');
  assert.ok(catBefore.some((m) => m.id === 'thrash' && m.crowd), '무리 대응 기술은 crowd 표시가 있다');
  assert.ok(foePartMoves(b0, 0, 'larm').includes('휩쓸기'), '왼팔 부위 줄에 휩쓸기가 붙는다');
  b0.king.parts.larm.hp = 0;
  const catAfter = foeMoveCatalog(b0, 0);
  assert.equal(catAfter.find((m) => m.id === 'sweep')?.usable, false, '왼팔이 부서지면 휩쓸기가 사용 불가로 바뀐다');
  assert.equal(catAfter.find((m) => m.id === 'thrash')?.usable, false, '왼팔이 부서지면 마구 휘두르기도 사용 불가로 바뀐다');
  assert.equal(catAfter.find((m) => m.id === 'smash')?.usable, true, '오른팔 기술 내려찍기는 여전히 사용 가능');

  // 5) slots 데이터가 실제 맞은 칸과 어긋나지 않는다 (여러 적·여러 시드, 동료 3명 편성)
  for (const foeId of ['forestKing', 'bear', 'bandit', 'wandBandit', 'dog', 'kraken'] as const) {
    for (let seed = 1; seed <= 12; seed++) {
      const b = newBattle({
        seed, foe: foeId, fighter: 'protagonist', stamina: 70,
        ally: 'youth', more: [{ ally: 'farmer' }, { ally: 'scout' }],
      });
      for (let step = 0; step < 30 && !b.over; step++) {
        const [id, part] = battleActor(b) === 'hero' ? infoPolicy(b, () => 0.5) : ['guard' as const, 'torso' as const];
        battleAct(b, id, part);
        const r = foeLastResult(b);
        if (r && r.hits.length) {
          const allowed = KING_MOVES[r.move].slots;
          assert.ok(allowed && allowed.length > 0, `${foeId}/${r.move}: 타격 기술에 slots가 정의되어 있어야 함`);
          for (const hit of r.hits) {
            assert.ok(allowed!.includes(hit.slot), `${foeId}/${r.move} 시드 ${seed}: 맞은 칸 ${hit.slot}이 slots(${allowed!.join(',')}) 안에 있어야 함`);
          }
        }
      }
    }
  }

  // ───────── 대치 전투 2차: 쏘는 무기 칸 감점 · 혼자 1번 칸 타격 · 정책 intent 미참조 · 이야기 싸움 ─────────
  // 1) 쏘는 기술이 1번 칸에서 명중 -15 깎이고 2~4번 칸에서 그대로다
  const bBow1 = newBattle({ seed: 20, foe: 'forestKing', fighter: 'scout', dist: 1 });
  const bBow2 = newBattle({ seed: 20, foe: 'forestKing', fighter: 'protagonist', ally: 'scout', dist: 1 });
  assert.equal(battleHit(bBow2, 'bow', 'torso', 'ally') - battleHit(bBow1, 'bow', 'torso', 'hero'), 15, '활 쏘기는 1번 칸에서 명중 -15');
  assert.equal(battleActions(bBow1, 'hero').find((a) => a.id === 'bow')?.slotPenalty, 15, '1번 칸 활 쏘기에 slotPenalty 15 표시');
  assert.equal(battleActions(bBow2, 'ally').find((a) => a.id === 'bow')?.slotPenalty, undefined, '2번 칸 활 쏘기는 감점 없음');

  // 2) 혼자 싸울 때는 뒤 칸을 노리는 기술(roots·sling·bolt)도 1번 칸 주인공에게 간다
  for (const [foeId, move] of [['forestKing', 'roots'], ['bandit', 'sling'], ['wandBandit', 'bolt']] as const) {
    const bs = newBattle({ seed: 21, foe: foeId });
    bs.heroSlots = ['hero', null, null, null];
    bs.foeSlots = [0, null, null, null];
    bs.order = ['hero', 'king', 'hero'];
    bs.king.intent = move;
    battleAct(bs, 'guard');
    const r = foeLastResult(bs);
    assert.ok(r && r.hits.length === 1 && r.hits[0].who === 'hero' && r.hits[0].slot === 1, `혼자일 때 ${move}는 1번 칸 주인공에게 간다`);
  }

  // 2-1) 정보판의 노리는 칸은 서 있는 사람 수로 실제 닿는 칸만 보인다 (뿌리 당기기: 혼자 1번, 둘이면 2번)
  const rootsSlots = (opts: Parameters<typeof newBattle>[0]) => foeMoveCatalog(newBattle({ seed: 23, ...opts }), 0).find((m) => m.id === 'roots')?.slots;
  assert.deepEqual(rootsSlots({ foe: 'forestKing', fighter: 'protagonist' }), [1], '혼자면 뿌리 당기기는 1번 칸으로 보인다');
  assert.deepEqual(rootsSlots({ foe: 'forestKing', fighter: 'protagonist', ally: 'youth' }), [2], '둘이면 뿌리 당기기는 2번 칸으로 보인다');
  assert.deepEqual(rootsSlots({ foe: 'forestKing', fighter: 'protagonist', ally: 'youth', more: [{ ally: 'scout' }, { ally: 'farmer' }] }), [2, 3, 4], '넷이면 2~4번 칸');
  {
    const br = newBattle({ seed: 23, foe: 'forestKing', fighter: 'protagonist', ally: 'youth', dist: 0 });
    br.order = ['hero', 'king'];
    br.king.intent = 'roots';
    battleAct(br, 'guard');
    const shown = foeMoveCatalog(br, 0).find((m) => m.id === 'roots')?.slots ?? [];
    for (const h of foeLastResult(br)?.hits ?? []) assert.ok(shown.includes(h.slot), `둘일 때 뿌리 당기기가 맞힌 ${h.slot}번 칸이 정보판 칸(${shown.join(',')})에 있다`);
  }

  // 2-2) 무리 대응 기술을 쓰기 시작하는 인원은 기술 고르기(foe.options)와 같다: 몰아 베기 2명, 마구 휘두르기 3명
  assert.equal(moveMinParty(FOES.bandit, 'flurry'), 2, '도적 몰아 베기는 우리 편 2명부터');
  assert.equal(moveMinParty(FOES.wandBandit, 'flurry'), 2, '지팡이 도적 몰아 베기는 우리 편 2명부터');
  assert.equal(moveMinParty(FOES.forestKing, 'thrash'), 3, '숲의 왕 마구 휘두르기는 우리 편 3명부터');
  assert.equal(moveMinParty(FOES.bandit, 'cut'), 1, '보통 기술은 혼자부터');
  const flurryInfo = foeMoveCatalog(newBattle({ seed: 24, foe: 'bandit', fighter: 'protagonist' }), 0).find((m) => m.id === 'flurry');
  assert.ok(flurryInfo?.crowd && flurryInfo.minParty === 2, '정보판의 몰아 베기는 2명+로 표시된다');

  // 2-3) 1번 칸 감점은 진짜 쏘는 무기만: 팔찌(주먹)·분사 쏘기(미카 오른팔)·화포 팔(앞 범위)은 깎이지 않는다
  const bFront = newBattle({ seed: 25, foe: 'forestKing', fighter: 'protagonist', dist: 0 });
  for (const a of battleActions(bFront, 'hero').filter((x) => x.id === 'bracelet' || x.id === 'jetShot' || x.id === 'limbCannon')) {
    assert.equal(a.slotPenalty, undefined, `${a.name}는 1번 칸에서도 감점이 없다`);
  }

  // 3) infoPolicy·infoCalmPolicy는 k.intent·k.intentHidden을 읽지 않는다
  for (const pol of [infoPolicy, infoCalmPolicy]) {
    const bp = newBattle({ seed: 22, foe: 'forestKing', fighter: 'protagonist', dist: 0 });
    bp.king.intent = 'smash';
    bp.king.intentHidden = false;
    const pickA = pol(bp, () => 0.5);
    bp.king.intent = 'approach';
    bp.king.intentHidden = true;
    const pickB = pol(bp, () => 0.5);
    assert.deepEqual(pickA, pickB, `${pol.name}는 intent와 intentHidden을 바꿔도 같은 수를 고른다`);
  }

  // 4) 이야기 싸움·달래기(infoCalmPolicy) 검증 (500판)
  const alleySurv = winRates(infoPolicy, 500, {
    fighter: 'alleyYouth', foe: 'person', person: { fighter: 'alleyThug', name: '낯선 사내', sub: '골목의 사내 · 사람' },
    stamina: 70, dist: 0, surviveRounds: 5, noParley: true,
  }).count;
  assert.ok((alleySurv.win + alleySurv.calm) / 500 >= 0.95, `1장 골목 5라운드 버티기 ${((alleySurv.win + alleySurv.calm) / 5).toFixed(1)}% (목표 95%+)`);
  // 6단계 최종 균형: 6장 숲의 왕 학생 동행 45~65%, 배고픈 적 달래기 85%+
  const fkCh6Youth = winRates(infoPolicy, 500, { fighter: 'protagonist', stamina: 70, foe: 'forestKing', ally: 'youth' }).count.win / 500;
  assert.ok(fkCh6Youth >= 0.45 && fkCh6Youth <= 0.65, `6장 숲의 왕 학생 동행 ${(fkCh6Youth * 100).toFixed(1)}% (목표 45~65%)`);
  const fkCalm = winRates(infoCalmPolicy, 500, { fighter: 'protagonist', stamina: 70, foe: 'forestKing' }).count.calm / 500;
  const bearCalm = winRates(infoCalmPolicy, 500, { fighter: 'protagonist', stamina: 70, foe: 'bear' }).count.calm / 500;
  assert.ok(fkCalm >= 0.85, `숲의 왕 달래기(infoCalmPolicy) ${(fkCalm * 100).toFixed(1)}% (목표 85%+)`);
  assert.ok(bearCalm >= 0.85, `곰 달래기(infoCalmPolicy) ${(bearCalm * 100).toFixed(1)}% (목표 85%+)`);
}

// ───────── 남서 몫 짐승은 구역 안에 머물고 쌓이지 않는다 · 일하러 갈 사람은 새 이야기를 받지 않는다 (2026-12-18) ─────────
{
  initVillage();
  const savedMins = G.mins;
  const savedGone = P.gone;
  P.gone = true;
  // 남서 몫 짐승은 구역 밖으로 걷지 않고, 밖에 나와 있으면 구역 쪽으로 돌아온다
  const sq = G.foes.find((f) => f.swWild && f.kind === 'squirrel')!;
  assert.ok(sq, '남서 몫 다람쥐가 있다');
  for (let t = 0; t < 400; t++) {
    updateFoe(sq, t);
    assert.ok(inSwDistrict(sq.x, sq.y), `남서 몫 다람쥐는 구역 밖으로 나가지 않는다 (${sq.x},${sq.y})`);
  }
  // 구역 밖으로 옮겨 두면 돌아온다 (구역 동쪽 가장자리 바로 바깥의 걸을 수 있는 칸)
  let out: [number, number] | null = null;
  for (let x = 0; x < W && !out; x++) for (let y = 0; y < OUTDOOR_H && !out; y++) {
    if (!inSwDistrict(x, y) && inSwDistrict(x - 3, y) && epass(x, y) && !G.foes.some((f) => f.x === x && f.y === y)) out = [x, y];
  }
  if (out) {
    [sq.x, sq.y] = out;
    for (let t = 0; t < 200 && !inSwDistrict(sq.x, sq.y); t++) updateFoe(sq, t);
    assert.ok(inSwDistrict(sq.x, sq.y), '구역 밖의 남서 몫 짐승은 구역 쪽으로 돌아온다');
    // 구역 밖에 서 있어도 남서 몫으로 세어 새로 채우지 않는다
    [sq.x, sq.y] = out;
    const before = G.foes.filter((f) => f.swWild && f.kind === 'squirrel').length;
    spawnWildlife(false);
    assert.equal(G.foes.filter((f) => f.swWild && f.kind === 'squirrel').length, before, '밖에 나간 짐승 몫을 또 채우지 않는다');
  }
  for (const [kind, , target] of SW_WILD_TARGETS) {
    assert.ok(G.foes.filter((f) => f.swWild && f.kind === kind).length <= target, `남서 몫 ${kind}는 기준 수를 넘지 않는다`);
  }
  P.gone = savedGone;
  G.mins = savedMins;

  // 쉬는 일(eve)을 하던 사람의 일과가 일(f2)로 바뀌면 표시가 남고, 새 이야기는 걸리지 않으며 쉬는 시간끼리는 그대로 걸린다
  const [a, b] = G.npcs.filter((n) => !G.students.includes(n) && n.job === '농부');
  endChat(a);
  endChat(b);
  a.key = 'eve';
  b.key = 'eve';
  markOverdue(a, 'f2');
  markOverdue(b, 'eve');
  assert.equal(a.overdue, true, '쉬는 일을 하는데 일과가 일로 바뀌면 표시가 남는다');
  assert.equal(b.overdue, undefined, '쉬는 시간끼리는 표시가 없다');
  [b.x, b.y] = [a.x + 1, a.y];
  startChat(a, b);
  assert.ok(!a.chat && !b.chat, '일하러 가야 할 사람은 새 이야기를 받지 않는다');
  markOverdue(a, 'eve');
  assert.equal(a.overdue, undefined, '다시 쉬는 시간이면 표시가 풀린다');
  startChat(a, b);
  assert.ok(chatPartner(a) === b, '쉬는 시간끼리는 이야기가 걸린다');
  // 이미 하던 이야기는 일과가 바뀌어도 끝까지 마친다
  markOverdue(a, 'f2');
  assert.ok(chatPartner(a) === b, '하던 이야기는 그대로 이어진다');
  endChat(a);
  delete a.overdue;
}

// ───────── 대치 전투 개편 1단계: 기술 판 세 칸 묶음 (공격·유물·행동, 2026-12-18) ─────────
{
  assert.deepEqual(
    MENU_GROUPS,
    [['attack', '공격'], ['relic', '유물'], ['act', '행동']],
    '기술 판 묶음은 공격·유물·행동 세 칸이다',
  );
  const validGroups = new Set(['attack', 'relic', 'act']);
  const b = newBattle({ seed: 1, fighter: 'protagonist' });
  const acts = battleActions(b, 'hero');
  assert.ok(acts.length > 0, '주인공 기본 판에 기술이 있다');
  for (const a of acts) {
    assert.ok(validGroups.has(a.group), `${a.id}의 group(${a.group})이 세 칸 안이다`);
  }
  const groupOf = (id: keyof typeof HERO_SKILLS) => acts.find((a) => a.id === id)?.group ?? HERO_SKILLS[id].group;
  assert.equal(groupOf('bandage'), 'act', '응급 지혈은 행동 칸');
  assert.equal(groupOf('feed'), 'act', '먹이 투척은 행동 칸');
  assert.equal(groupOf('talk'), 'act', '말 걸기는 행동 칸');
  assert.equal(groupOf('guard'), 'act', '막기는 행동 칸');
  assert.equal(groupOf('wand'), 'relic', '유물 지팡이는 유물 칸');
  assert.equal(groupOf('bracelet'), 'relic', '바람통 팔찌는 유물 칸');
  assert.equal(groupOf('slash'), 'attack', '베기는 공격 칸');
  assert.equal(groupOf('throwStone'), 'attack', '돌 던지기는 공격 칸');
  // HERO_SKILLS 전체도 세 칸으로만 나뉜다
  for (const [id, s] of Object.entries(HERO_SKILLS)) {
    assert.ok(validGroups.has(s.group), `HERO_SKILLS.${id}.group(${s.group})이 세 칸 안이다`);
  }
}

// ───────── 대치 전투 개편 2단계: 거리 없애기·1번 칸 마주 붙어 시작·빈 칸 이동·적 밀기/당기기·언제든 도망 (2026-12-18) ─────────
{
  // 1) 양쪽이 1번 칸에서 마주 붙어 시작한다
  const startB = newBattle({ seed: 7, foe: 'bear', fighter: 'protagonist' });
  startB.heroSlots = ['hero', null, null, null];
  startB.foeSlots = [0, null, null, null];
  assert.equal(battleRank(startB, 'hero'), 0, '주인공은 1번 칸에서 시작');
  assert.equal(battleFoeRank(startB, 0), 0, '적도 1번 칸에서 시작');
  assert.equal(battleGap(startB, 'hero', 0), 0, '양쪽이 마주 붙어 간격 0');

  // 2) 혼자여도 1~4번 빈 칸으로 앞뒤 이동 가능
  startB.order = ['hero', 'hero', 'hero', 'hero'];
  battleAct(startB, 'retreat');
  assert.equal(battleRank(startB, 'hero'), 1, '혼자서 2번 빈 칸으로 물러난다');
  battleAct(startB, 'retreat');
  assert.equal(battleRank(startB, 'hero'), 2, '3번 빈 칸으로 물러난다');
  battleAct(startB, 'advance');
  assert.equal(battleRank(startB, 'hero'), 1, '2번 칸으로 다시 앞으로 옮긴다');

  // 3) 적이 혼자여도 밀어내기(팔찌 등)를 맞으면 2번 빈 칸으로 밀려난다
  const soloPush = newBattle({ seed: 7, foe: 'bear', fighter: 'hero' });
  soloPush.heroSlots = ['hero', null, null, null];
  soloPush.foeSlots = [0, null, null, null];
  soloPush.order = ['hero', 'hero'];
  battleAct(soloPush, 'bracelet');
  assert.equal(battleFoeRank(soloPush, 0), 1, '혼자 있는 곰도 팔찌에 맞아 2번 칸으로 밀려난다');

  // 4) 적 무리에서 앞 적을 밀어내면 뒤 적과 자리가 바뀐다
  const packPush = newBattle({ seed: 7, foe: 'bandit', pack: [{ foe: 'wandBandit' }], fighter: 'hero' });
  packPush.heroSlots = ['hero', null, null, null];
  packPush.foeSlots = [0, 1, null, null];
  packPush.order = ['hero', 'hero'];
  battleTarget(packPush, 0);
  battleAct(packPush, 'bracelet');
  assert.deepEqual([battleFoeRank(packPush, 0), battleFoeRank(packPush, 1)], [1, 0], '앞 적을 밀면 뒤 적과 자리가 바뀐다');

  // 5) 도망은 어느 칸에서든 시도할 수 있고, 다리 상태와 적 속도가 성공 확률을 정한다
  const slowFoe = newBattle({ seed: 7, foe: 'forestKing', fighter: 'protagonist' });
  const fastFoe = newBattle({ seed: 7, foe: 'snake', fighter: 'protagonist' });
  slowFoe.heroSlots = ['hero', null, null, null];
  fastFoe.heroSlots = ['hero', null, null, null];
  assert.ok(battleActions(slowFoe, 'hero').find((a) => a.id === 'flee')?.ok, '1번 칸에서도 도망 시도 가능');
  assert.ok(battleFleeChance(slowFoe, 'hero') > battleFleeChance(fastFoe, 'hero'), '느린 적(숲의 왕)일수록 빠른 적(독사)보다 도망 확률이 높다');
  const fullLegOdds = battleFleeChance(slowFoe, 'hero');
  slowFoe.hero.parts.legs.hp = 0;
  assert.ok(battleFleeChance(slowFoe, 'hero') < fullLegOdds, '다리가 부서지면 도망 확률이 떨어진다');
  assert.equal(battleActions(slowFoe, 'hero').find((a) => a.id === 'flee')?.why, '다리를 못 쓴다', '3단계: 다리가 부서지면 도망·이동이 막힌다');
}

// ───────── 대치 전투 개편 3단계: 부위가 부서지면 생기는 일 (팔·다리·머리·몸통, 2026-12-18) ─────────
{
  // 1) 적 다리 부서짐: 주저앉음(stunned), approach 막힘, 회피 -15(우리 명중 상승)
  const legB = newBattle({ seed: 11, foe: 'bandit', fighter: 'protagonist' });
  legB.heroSlots = ['hero', null, null, null];
  legB.foeSlots = [0, null, null, null];
  const hitBeforeLeg = battleHit(legB, 'slash', 'torso', 'hero');
  legB.king.parts.legs.hp = 1;
  legB.order = ['hero', 'hero'];
  legB.rng = 0;
  battleAct(legB, 'thrust'); // 봉 3번 기술: 정강이 쓸기 (다리)
  assert.equal(legB.king.parts.legs.hp, 0, '적 다리가 부서졌다');
  assert.ok(legB.king.stunned >= 1, '다리가 부서지면 주저앉아 휘청인다');
  assert.equal(foeCanDo(legB, 'approach'), false, '다리가 부서진 적은 다가오지 못한다');
  assert.ok(battleHit(legB, 'slash', 'torso', 'hero') > hitBeforeLeg, '적 다리가 부서지면 회피가 떨어져 더 잘 맞는다');

  // 2) 적 머리 부서짐: 휘청임(stunned) + 명중 하락(-15)
  const headB = newBattle({ seed: 11, foe: 'bear', fighter: 'protagonist' });
  headB.heroSlots = ['hero', null, null, null];
  headB.foeSlots = [0, null, null, null];
  headB.king.parts.head.hp = 1;
  headB.order = ['hero', 'hero'];
  headB.rng = 0;
  battleAct(headB, 'cleave');
  assert.equal(headB.king.parts.head.hp, 0, '곰 머리가 부서졌다');
  assert.ok(headB.king.stunned >= 1, '머리가 부서지면 휘청인다');

  // 3) 적 무기 팔(오른팔) 부서짐: 무기 떨어뜨림(disarmed)
  const armB = newBattle({ seed: 11, foe: 'person', person: { fighter: 'guard' }, fighter: 'protagonist' });
  armB.heroSlots = ['hero', null, null, null];
  armB.foeSlots = [0, null, null, null];
  armB.king.parts.rarm.hp = 1;
  armB.order = ['hero', 'hero'];
  armB.rng = 0;
  battleAct(armB, 'jetShot'); // 분사 쏘기 (팔)
  assert.equal(armB.king.parts.rarm.hp, 0, '사람 적 오른팔이 부서졌다');
  assert.equal(armB.king.disarmed, true, '무기를 떨어뜨렸다');
  assert.equal(foeCanDo(armB, 'pSpear'), false, '무기를 떨어뜨리면 창 찌르기를 못 한다');

  // 4) 적 몸통 절반 이하: 출혈 3턴
  const torsoB = newBattle({ seed: 11, foe: 'bear', fighter: 'protagonist' });
  torsoB.heroSlots = ['hero', null, null, null];
  torsoB.foeSlots = [0, null, null, null];
  torsoB.king.parts.torso.hp = Math.floor(torsoB.king.parts.torso.max / 2) + 1;
  torsoB.order = ['hero', 'hero'];
  torsoB.rng = 0;
  battleAct(torsoB, 'slash');
  assert.ok((torsoB.king.bleeding?.length ?? 0) > 0, '몸통이 절반 아래로 꺾이면 출혈이 생긴다');

  // 5) 우리 편 머리 파괴 → 명중 -15, 다리 파괴 → 이동·도망 불가, 출혈 → 응급 지혈로 막음
  const heroB = newBattle({ seed: 11, foe: 'bear', fighter: 'protagonist' });
  heroB.heroSlots = [null, 'hero', null, null];
  heroB.foeSlots = [0, null, null, null];
  const fullHeadHit = battleHit(heroB, 'jetShot', 'torso', 'hero');
  heroB.hero.parts.head.hp = 0;
  assert.equal(fullHeadHit - battleHit(heroB, 'jetShot', 'torso', 'hero'), 15, '우리 머리가 부서지면 명중 -15');
  heroB.hero.parts.legs.hp = 0;
  for (const id of ['advance', 'retreat', 'flee'] as const) {
    assert.equal(battleActions(heroB, 'hero').find((a) => a.id === id)?.why, '다리를 못 쓴다', `다리가 부서지면 ${id} 불가`);
  }
  heroB.hero.bleed = 3;
  assert.ok(battleActions(heroB, 'hero').find((a) => a.id === 'bandage')?.ok, '출혈이 있으면 응급 지혈 가능');
  heroB.order = ['hero', 'hero'];
  battleAct(heroB, 'bandage');
  assert.equal(heroB.hero.bleed, 0, '응급 지혈로 출혈을 막는다');
}

// ───────── 대치 전투 개편 4단계: 무기별 기술 4개 + 단검 4개 + 효과 (2026-12-18) ─────────
{
  // 시험장 남자 주인공(protagonist)은 봉(staff) 4기술을 쓴다
  const b = newBattle({ seed: 12, foe: 'bandit', fighter: 'protagonist' });
  b.heroSlots = ['hero', null, null, null];
  b.foeSlots = [0, null, null, null];
  const acts = battleActions(b, 'hero');
  assert.equal(acts.find((a) => a.id === 'slash')?.targetPart, 'torso', '봉 휘두르기는 몸통 고정');
  assert.equal(acts.find((a) => a.id === 'cleave')?.targetPart, 'head', '봉 내려치기는 머리 고정');
  assert.equal(acts.find((a) => a.id === 'thrust')?.targetPart, 'legs', '정강이 쓸기는 다리 고정');
  assert.equal(acts.find((a) => a.id === 'lunge')?.targetPart, 'torso', '명치 찌르기는 몸통(밀기) 고정');
  // 팔 기술(단검 손목 긋기)은 오른팔이 부서지면 자동으로 왼팔을 노린다
  const dag = newBattle({ seed: 12, foe: 'bandit', gear: {} });
  dag.heroSlots = ['hero', null, null, null];
  dag.foeSlots = [0, null, null, null];
  assert.equal(battleActions(dag, 'hero').find((a) => a.id === 'cleave')?.targetPart, 'rarm', '단검 2번(손목 긋기)은 오른팔');
  dag.king.parts.rarm.hp = 0;
  assert.equal(battleActions(dag, 'hero').find((a) => a.id === 'cleave')?.targetPart, 'larm', '오른팔이 부서지면 왼팔로 자동 전환');

  // 단검(무기 칸 빔) + 대장장이 무기 7종 모두 4개 기술이 열리고 무기마다 이름·부위 구성이 다르다
  const weaponSets = [
    ['dagger', {}],
    ['staff', { weapon: { id: 'staff' as const, hands: 1 as const, attacks: GEAR.staff.attacks! } }],
    ['handAxe', { weapon: { id: 'handAxe' as const, hands: 1 as const, attacks: GEAR.handAxe.attacks! } }],
    ['flail', { weapon: { id: 'flail' as const, hands: 1 as const, attacks: GEAR.flail.attacks! } }],
    ['longsword', { weapon: { id: 'longsword' as const, hands: 1 as const, attacks: GEAR.longsword.attacks! } }],
    ['spear', { weapon: { id: 'spear' as const, hands: 1 as const, attacks: GEAR.spear.attacks! } }],
    ['battleAxe', { weapon: { id: 'battleAxe' as const, hands: 2 as const, attacks: GEAR.battleAxe.attacks! } }],
    ['greatsword', { weapon: { id: 'greatsword' as const, hands: 2 as const, attacks: GEAR.greatsword.attacks! } }],
  ] as const;
  const sigs = new Set<string>();
  for (const [wName, gear] of weaponSets) {
    const wb = newBattle({ seed: 12, foe: 'bandit', gear });
    const wActs = (['slash', 'cleave', 'thrust', 'lunge'] as const).map((id) => battleActions(wb, 'hero').find((a) => a.id === id));
    assert.ok(wActs.every((a) => !!a), `${wName}: 4개 기술이 모두 열린다`);
    sigs.add(wActs.map((a) => `${a!.name}:${a!.targetPart}`).join('|'));
  }
  assert.equal(sigs.size, weaponSets.length, '단검과 대장장이 무기 7종 모두 서로 다른 4기술 구성을 가진다');

  // 효과별 검증: 출혈(단검 1)·휘청(봉 2)·넘어뜨림(봉 3)·밀기(봉 4)·당기기(창 2)·갑옷 깎기(손도끼 4)·무기 떨어뜨림(단검 2)·휩쓸기(대검 2)
  const effTest = (gear: DuelOptions['gear'], id: 'slash' | 'cleave' | 'thrust' | 'lunge', foe = 'bandit', pack?: { foe: string }[]) => {
    const eb = newBattle({ seed: 12, foe, pack, gear });
    eb.heroSlots = ['hero', null, null, null];
    eb.foeSlots = pack ? [0, 1, null, null] : [0, null, null, null];
    eb.order = ['hero', 'hero'];
    eb.rng = 0;
    return { eb, run: () => battleAct(eb, id) };
  };
  {
    const { eb, run } = effTest({}, 'slash');
    eb.king.parts.torso.armor = 0;
    run();
    assert.ok((eb.king.bleeding?.length ?? 0) > 0, '단검 찌르기: 출혈 효과');
  }
  {
    let stunned = false;
    for (let r = 0; r < 50 && !stunned; r++) {
      const { eb, run } = effTest({ weapon: { id: 'staff', hands: 1, attacks: GEAR.staff.attacks! } }, 'cleave');
      eb.rng = r * 997;
      run();
      if (eb.king.stunned > 0) stunned = true;
    }
    assert.ok(stunned, '봉 내려치기: 휘청 효과');
  }
  {
    let knocked = false;
    for (let r = 0; r < 50 && !knocked; r++) {
      const { eb, run } = effTest({ weapon: { id: 'staff', hands: 1, attacks: GEAR.staff.attacks! } }, 'thrust');
      eb.rng = r * 997;
      run();
      if (eb.king.stunned > 0) knocked = true;
    }
    assert.ok(knocked, '봉 정강이 쓸기: 넘어뜨림 효과');
  }
  {
    const { eb, run } = effTest({ weapon: { id: 'staff', hands: 1, attacks: GEAR.staff.attacks! } }, 'lunge');
    run();
    assert.equal(eb.foeSlots[1], 0, '봉 명치 찌르기: 맞으면 뒤 칸으로 밀기');
  }
  {
    const { eb, run } = effTest({ weapon: { id: 'spear', hands: 1, attacks: GEAR.spear.attacks! } }, 'cleave');
    eb.foeSlots = [null, 0, null, null];
    run();
    assert.equal(eb.foeSlots[0], 0, '창 다리 걸어 당기기: 맞으면 앞 칸으로 당기기');
  }
  {
    const { eb, run } = effTest({ weapon: { id: 'handAxe', hands: 1, attacks: GEAR.handAxe.attacks! } }, 'lunge', 'forestKing');
    const armor0 = eb.king.parts.torso.armor;
    run();
    assert.equal(eb.king.parts.torso.armor, armor0 - 1, '손도끼 갑옷 쪼개기: 몸통 갑옷 -1');
  }
  {
    let disarmed = false;
    for (let r = 0; r < 50 && !disarmed; r++) {
      const { eb, run } = effTest({}, 'cleave');
      eb.rng = r * 997;
      run();
      if (eb.king.disarmed) disarmed = true;
    }
    assert.ok(disarmed, '단검 손목 긋기: 무기 떨어뜨리기 효과');
  }
  {
    const { eb, run } = effTest({ weapon: { id: 'greatsword', hands: 2, attacks: GEAR.greatsword.attacks! } }, 'cleave', 'bandit', [{ foe: 'bandit' }]);
    const hp0 = eb.pack[0].king.parts.torso.hp;
    const hp1 = eb.pack[1].king.parts.torso.hp;
    run();
    assert.ok(eb.pack[0].king.parts.torso.hp < hp0 && eb.pack[1].king.parts.torso.hp < hp1, '대검 휩쓸기: 1·2번 칸 적 동시 타격');
  }

  // 0-1) 부서진 팔이 무기를 쥔 손이고 남은 팔로 못 쥘 때만 무기를 놓친다
  // (a) 남자 주인공(b.arm) 오른팔 파괴 → 왼손에 봉을 쥐므로 놓치지 않음
  const mArm = newBattle({ seed: 13, foe: 'bear', fighter: 'protagonist' });
  mArm.heroSlots = ['hero', null, null, null];
  mArm.foeSlots = [0, null, null, null];
  mArm.hero.parts.rarm.hp = 1;
  mArm.king.intent = 'claw';
  mArm.order = ['hero', 'king', 'hero'];
  mArm.rng = 0;
  battleAct(mArm, 'breathe');
  assert.equal(mArm.hero.parts.rarm.hp, 0, '남자 주인공 오른팔 파괴');
  assert.ok(!mArm.hero.disarmed, '남자 주인공은 왼손에 무기를 쥐므로 오른팔 파괴로 놓치지 않는다');
  // (b) 여주인공(hero) 오른팔 파괴 → 왼손으로 칼을 쥐므로 놓치지 않음
  const fArm = newBattle({ seed: 13, foe: 'bear' });
  fArm.heroSlots = ['hero', null, null, null];
  fArm.foeSlots = [0, null, null, null];
  fArm.hero.parts.rarm.hp = 1;
  fArm.king.intent = 'claw';
  fArm.order = ['hero', 'king', 'hero'];
  fArm.rng = 0;
  battleAct(fArm, 'breathe');
  assert.equal(fArm.hero.parts.rarm.hp, 0, '여주인공 오른팔 파괴');
  assert.ok(!fArm.hero.disarmed, '여주인공은 왼손으로 칼을 쥐므로 놓치지 않는다');
  // (c) 한손 무기(hands: 1)는 남은 왼팔로 쥘 수 있어 놓치지 않고, 양손 무기(hands: 2)는 놓친다
  const oneH = newBattle({ seed: 13, foe: 'bear', gear: { weapon: { id: 'longsword', hands: 1, attacks: GEAR.longsword.attacks! } } });
  oneH.heroSlots = ['hero', null, null, null];
  oneH.foeSlots = [0, null, null, null];
  oneH.hero.parts.rarm.hp = 1;
  oneH.king.intent = 'claw';
  oneH.order = ['hero', 'king', 'hero'];
  oneH.rng = 0;
  battleAct(oneH, 'breathe');
  assert.ok(!oneH.hero.disarmed, '한손 무기는 남은 성한 팔로 쥘 수 있어 놓치지 않는다');
  const twoH = newBattle({ seed: 13, foe: 'bear', gear: { weapon: { id: 'battleAxe', hands: 2, attacks: GEAR.battleAxe.attacks! } } });
  twoH.heroSlots = ['hero', null, null, null];
  twoH.foeSlots = [0, null, null, null];
  twoH.hero.parts.rarm.hp = 1;
  twoH.king.intent = 'claw';
  twoH.order = ['hero', 'king', 'hero'];
  twoH.rng = 0;
  battleAct(twoH, 'breathe');
  assert.equal(twoH.hero.disarmed, true, '양손 무기는 한 팔이 부서지면 무기를 놓친다');
  // (d) 굳힌 오른팔(fixedArms)이면 막아내며 놓치지 않는다
  const fixedB = newBattle({ seed: 13, foe: 'bear', gear: { fixedArms: ['rarm'], weapon: { id: 'battleAxe', hands: 2, attacks: GEAR.battleAxe.attacks! } } });
  fixedB.heroSlots = ['hero', null, null, null];
  fixedB.foeSlots = [0, null, null, null];
  fixedB.hero.parts.rarm.hp = 1;
  fixedB.king.intent = 'claw';
  fixedB.order = ['hero', 'king', 'hero'];
  fixedB.rng = 0;
  battleAct(fixedB, 'breathe');
  assert.ok(!fixedB.hero.disarmed, '굳힌 팔은 막아내어 무기를 놓치지 않는다');
}

// ───────── 대치 전투 개편 5단계: 적도 같은 규칙으로 우리 부위 노리기 (곰·들개·도적 등, 2026-12-18) ─────────
{
  // 1) 적 정보판 기술 목록에 고정 노리는 부위가 표시된다
  const checkCatalog = (foe: string, expected: Record<string, string>) => {
    const b = newBattle({ seed: 13, foe, fighter: 'protagonist' });
    const cat = foeMoveCatalog(b);
    for (const [id, part] of Object.entries(expected)) {
      const m = cat.find((x) => x.id === id);
      assert.ok(m, `${foe}에 ${id} 기술이 있어야 한다`);
      assert.equal(m.aims, part, `${foe}의 ${id}는 ${part}를 고정으로 노린다`);
    }
  };
  checkCatalog('bear', { claw: 'rarm', bite: 'head', charge: 'legs', thrash: 'torso' });
  checkCatalog('dog', { dogBite: 'legs', dogLunge: 'rarm' });
  checkCatalog('bandit', { cut: 'torso', chop: 'head', sling: 'head', feint: 'legs', flurry: 'rarm' });
  checkCatalog('forestKing', { smash: 'head', sweep: 'larm', quake: 'legs', roots: 'legs', thrash: 'torso' });

  // 2) 실제 타격도 해당 고정 부위에 들어간다 (곰 할퀴기 → 오른팔, 들개 물어뜯기 → 다리, 도적 내려베기 → 머리)
  const hitFixed = (foe: string, move: 'claw' | 'dogBite' | 'chop', expectedPart: 'rarm' | 'legs' | 'head') => {
    const b = newBattle({ seed: 13, foe, fighter: 'protagonist' });
    b.heroSlots = ['hero', null, null, null];
    b.foeSlots = [0, null, null, null];
    b.king.intent = move;
    b.order = ['hero', 'king', 'hero'];
    b.rng = 0;
    drainBattleEvents(b);
    battleAct(b, 'breathe');
    const hit = drainBattleEvents(b).find((e) => e.t === 'hit' && e.who === 'hero');
    assert.ok(hit && hit.t === 'hit', `${foe}의 ${move}가 주인공을 맞혀야 한다`);
    assert.equal(hit.part, expectedPart, `${foe}의 ${move}는 반드시 ${expectedPart}를 친다`);
  };
  hitFixed('bear', 'claw', 'rarm');
  hitFixed('dog', 'dogBite', 'legs');
  hitFixed('bandit', 'chop', 'head');

  // 3) 오른팔이 이미 부서지고 왼팔이 성하면 적의 팔 공격(곰 할퀴기)도 왼팔로 자동 전환한다
  const armSwap = newBattle({ seed: 13, foe: 'bear', fighter: 'protagonist' });
  armSwap.heroSlots = ['hero', null, null, null];
  armSwap.foeSlots = [0, null, null, null];
  armSwap.hero.parts.rarm.hp = 0;
  armSwap.king.intent = 'claw';
  armSwap.order = ['hero', 'king', 'hero'];
  armSwap.rng = 0;
  drainBattleEvents(armSwap);
  battleAct(armSwap, 'breathe');
  const armHit = drainBattleEvents(armSwap).find((e) => e.t === 'hit' && e.who === 'hero');
  assert.ok(armHit && armHit.t === 'hit', '곰 할퀴기가 주인공을 맞혀야 한다');
  assert.equal(armHit.part, 'larm', '오른팔이 부서지면 곰 할퀴기가 왼팔로 자동 전환한다');
}

// ───────── 대치 전투 개편 검토 수정 A: 파고들기 사거리 + 무기 떨어뜨리기 (2026-12-18) ─────────
{
  // 1) 파고들기(lunge) 사거리: 도적 셋, 주인공 1번 칸에서 3번 칸 도적은 불가, 1번 칸 도적은 가능
  const trio = newBattle({ seed: 14, foe: 'bandit', pack: [{ foe: 'bandit' }, { foe: 'bandit' }], fighter: 'protagonist' });
  trio.heroSlots = ['hero', null, null, null];
  trio.foeSlots = [0, 1, 2, null];
  trio.order = ['hero', 'king', 'king1', 'king2'];
  battleTarget(trio, 2);
  const lungeFar = battleActions(trio, 'hero').find((a) => a.id === 'lunge');
  assert.equal(lungeFar?.ok, false, '주인공 1번 칸에서 3번 칸 도적에게는 파고들기 불가');
  assert.deepEqual(lungeFar?.foeSlots, [1, 2], '파고들기 foeSlots 표시도 무기 길이(1~2번 칸)와 일치');
  battleTarget(trio, 0);
  const lungeNear = battleActions(trio, 'hero').find((a) => a.id === 'lunge');
  assert.equal(lungeNear?.ok, true, '주인공 1번 칸에서 1번 칸 도적에게는 파고들기 가능');

  // 2) 적 무기 떨어뜨리기(disarmed): 비인간 도적·지팡이 도적도 무기 기술이 막히고 맨손 행동은 남는다
  const disBandit = newBattle({ seed: 14, foe: 'bandit', fighter: 'protagonist' });
  disBandit.king.disarmed = true;
  for (const m of ['cut', 'chop', 'flurry', 'sever'] as const) {
    assert.equal(foeCanDo(disBandit, m), false, `무기를 놓친 도적은 ${m} 불가`);
  }
  for (const m of ['feint', 'backoff', 'approach', 'sling'] as const) {
    assert.equal(foeCanDo(disBandit, m), true, `무기를 놓쳐도 도적의 ${m}는 가능`);
  }
  const disWand = newBattle({ seed: 14, foe: 'wandBandit', fighter: 'protagonist' });
  disWand.king.disarmed = true;
  assert.equal(foeCanDo(disWand, 'stab'), false, '무기를 놓친 지팡이 도적은 단검 찌르기 불가');
  assert.equal(foeCanDo(disWand, 'feint'), true, '무기를 놓쳐도 지팡이 도적의 발 걸기는 가능');

  // 3) 우리 편 무기 떨어뜨리기(disarmed): 무기 기술 4종 막힘 + 주먹질로 대체 + 응급 지혈로 회복
  const disHero = newBattle({ seed: 14, foe: 'bandit', fighter: 'protagonist' });
  disHero.heroSlots = ['hero', null, null, null];
  disHero.foeSlots = [0, null, null, null];
  disHero.order = ['hero', 'hero', 'hero'];
  disHero.hero.disarmed = true;
  const disActs = battleActions(disHero, 'hero');
  for (const id of ['slash', 'cleave', 'thrust', 'lunge'] as const) {
    const a = disActs.find((x) => x.id === id);
    assert.equal(a?.ok, false, `무기를 놓치면 ${id} 불가`);
    assert.equal(a?.why, '무기를 놓쳤다', `${id} 불가 사유 일치`);
  }
  const punchAct = disActs.find((x) => x.id === 'punch');
  assert.equal(punchAct?.ok, true, '무기를 놓치면 주먹질로 대신 칠 수 있다');
  disHero.rng = 0;
  drainBattleEvents(disHero);
  battleAct(disHero, 'punch');
  assert.ok(drainBattleEvents(disHero).some((e) => e.t === 'act' && e.who === 'hero' && e.name === '주먹질'), '주먹질 실행');
  assert.equal(battleActions(disHero, 'hero').find((x) => x.id === 'bandage')?.ok, true, '다친 데가 없어도 무기를 놓쳤으면 응급 지혈 가능');
  battleAct(disHero, 'bandage');
  assert.equal(disHero.hero.disarmed, false, '응급 지혈을 쓰면 무기를 다시 쥔다');
  assert.equal(battleActions(disHero, 'hero').find((x) => x.id === 'slash')?.ok, true, '무기를 다시 쥐면 베기가 다시 열린다');
}

// 대화창 큰 초상화: 선택지는 초상화 오른쪽에 놓이고, 긴 선택지는 두 줄, 다 쌓아 넘치면 한 줄로 돌아온다
{
  const browser = globalThis as Record<string, unknown>;
  const was = { document: browser.document, Image: browser.Image, HTMLImageElement: browser.HTMLImageElement };
  class FakeImage { onload?: () => void; complete = true; naturalWidth = 64; set src(_url: string) { this.onload?.(); } }
  browser.document = { querySelector: () => null, createElement: () => ({ getContext: () => ({ save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, fillRect() {}, strokeRect() {}, drawImage() {}, getImageData: () => ({ data: [] }), putImageData() {} }) }) };
  browser.Image = FakeImage;
  browser.HTMLImageElement = FakeImage;
  try {
    initScreen();
    while (dialogOpen()) pickLastChoice() || dialogKey('Enter');
    // 화면 전체를 훑어 선택지 단추들이 차지한 자리를 모은다
    const optionBoxes = () => {
      clearHits();
      drawDialog();
      const boxes = new Map<string, { x: number; y: number; w: number; h: number }>();
      for (let y = 0; y < 180; y++) for (let x = 0; x < 320; x++) {
        const hit = hitAt(x, y);
        if (hit?.id.startsWith('dlg-opt-')) boxes.set(hit.id, hit);
      }
      return [...boxes.values()];
    };
    const long = '가나다라 '.repeat(8).trim();
    const open = (labels: string[], speaker: string) => {
      choose('시험', labels.map((label) => ({ label, fn: () => {} })), speaker);
      const boxes = optionBoxes();
      pickLastChoice();
      return boxes;
    };
    const faced = open(['짧다', long, '그만'], '엄마 · 시험');
    assert.equal(faced.length, 3);
    assert.ok(faced.every((b) => b.x >= 4 + 92), '선택지가 초상화를 가리지 않는다');
    assert.ok(faced.every((b) => b.x + b.w <= 320 && b.y >= 0 && b.y + b.h <= 118), '선택지가 화면과 대화창 사이에 들어간다');
    assert.ok(faced[1].h > faced[0].h, '긴 선택지는 두 줄 단추가 된다');
    assert.ok(faced[1].y + faced[1].h <= faced[2].y, '두 줄 단추가 아래 단추와 겹치지 않는다');
    assert.ok(open(['짧다', '그만'], '나레이션').every((b) => b.x < 92), '초상화가 없으면 왼쪽부터 놓인다');
    const crowded = open([long, long, long, long, long], '엄마 · 시험');
    assert.equal(crowded.length, 5, '모두 길어도 다섯 개가 다 눌린다');
    assert.ok(crowded.every((b) => b.h === faced[0].h && b.y + b.h <= 118), '다 쌓아 넘치면 한 줄로 줄인다');
    assert.equal(dialogOpen(), false);
  } finally {
    Object.assign(browser, was);
  }
}

// 반 친구 이름 고정: 새 게임을 시작할 때 이미 샤를로트로 정해져, 학교에서부터 같은 이름·얼굴이다. 금이 나와도 심판 다음 날 도망치지 않는다
{
  seedEvents(412);
  initVillage();
  const wasNamed = G.students.find((n) => n.name === '샤를로트');
  if (wasNamed) wasNamed.name = '시험이름'; // 반에 그 이름이 없는 판
  const other = G.npcs.find((n) => !G.students.includes(n))!;
  other.name = '샤를로트'; // 다른 주민이 그 이름을 쓰는 판
  setupPrologue();
  const c = G.students.find((n) => n.plannedClassmate)!;
  assert.ok(c.name === '샤를로트' && c.gender === 'F' && c !== friendOf() && other.name !== '샤를로트');
  assert.ok(isClaraFriend(c));
}

// 88. 새 5장(코드 6장) 첫날: 혼자서는 절대 못 이기는 도적 → 패배 → 컷씬 → 클라라의 반 친구와 함께 이기기 (prologue/ambush.ts)
{
  seedEvents(412);
  Object.assign(G, { cmDay: -1, cmStage: 0, claraDay: -1, claraStage: 0, scholarStage: 0, scholarId: -1, scholarDay: -1, paused: false, dead: false });
  initVillage();
  G.foes = [];
  startChapter6();
  drainDialog();
  P.ch6BondTut = 'done';
  assert.equal(P.ch6Ambush, 'due');
  const d = dayOf();
  const mate = classmateFriend()!;
  assert.equal(mate.gender, 'F');
  assert.equal(mate.name, '샤를로트', '클라라의 반 친구 이름은 고정');
  assert.equal([...new Set([...G.npcs, ...G.students])].filter((n) => n.name === '샤를로트').length, 1, '샤를로트는 한 명뿐');
  assert.equal(G.students.filter((n) => n.plannedClassmate).length, 1);

  // 옛 저장(ch6Ambush 없음)은 도적 없이 예전처럼 걸어서 찾아온다
  P.ch6Ambush = undefined;
  [P.x, P.y] = outdoorSpotNear(P.home.door[0], P.home.door[1]);
  classmateTurn(d, 8 * 60);
  assert.ok(mate.plead && G.claraStage === 1 && !dialogOpen());
  mate.plead = false;
  G.claraStage = 0;
  P.ch6Ambush = 'due';

  // 집 안과 밤에는 나타나지 않고, 첫날 낮에 밖에 나선 바로 그 턴에 반드시 막아선다
  const out: [number, number] = [P.x, P.y];
  [P.x, P.y] = P.home.floors[0];
  classmateTurn(d, 8 * 60);
  assert.equal(dialogOpen(), false);
  [P.x, P.y] = out;
  classmateTurn(d, 22 * 60);
  assert.equal(dialogOpen(), false);

  const views: { o: BattleOptions; allyCast?: string; done: (b: Battle) => void }[] = [];
  setDuelView((o, _w, done, extra) => { views.push({ o, allyCast: extra?.allyCast, done }); return { destroy() {} }; });
  const play = (o: BattleOptions, policy = infoPolicy) => battlePlayOut(o.seed!, policy, o).b;
  const toChoice = () => { const t: string[] = []; for (let i = 0; i < 20 && dialogOpen() && !frontChoiceLabels().length; i++) { t.push(frontText()); dialogKey('Enter'); } t.push(frontText()); return t; };
  const bodyWas = JSON.stringify(P.body);
  const bagWas = JSON.stringify(P.inv);

  classmateTurn(d, 8 * 60);
  assert.equal(dialogOpen(), true, '첫날 밖에 나서면 도적이 막아선다');
  assert.equal(G.foes.filter((f) => f.ambusher).length, 1);
  toChoice();
  assert.equal(frontChoiceLabels().length, 1, '피할 길은 없다');
  dialogKey('1');
  assert.equal(views.length, 1);
  const solo = views[0].o;
  assert.equal(solo.ally, undefined, '첫 판은 혼자다');

  // 어떻게 싸워도, 제작자 모드 배율로 쳐도, 누구도 혼자서는 이기지 못한다
  for (let seed = 1; seed <= 60; seed++) for (const policy of [infoPolicy, breakerPolicy, battleRandom]) {
    const b = battlePlayOut(seed, policy, { ...solo, creatorAttack: seed % 3 ? undefined : 99, stamina: 100 }).b;
    assert.equal(b.over, 'lose', `혼자서는 진다 (seed ${seed})`);
    assert.ok(b.round <= AMBUSH_ROUNDS);
    assert.ok(Object.values(b.king.parts).every((p) => p.hp >= 1), '도적의 부위는 하나도 부서지지 않는다');
  }
  const first = newBattle(solo);
  const run = battleActions(first).find((a) => a.id === 'flee');
  assert.ok(!run || !run.ok, '달아나지 못한다');

  // 지면 컷씬과 함께 반 친구가 끼어들고, 같은 도적과 둘이서 다시 싸운다
  views[0].done(play(solo));
  const rescueTexts = toChoice();
  assert.ok(rescueTexts.some((t) => t.includes('머리카락')));
  assert.ok(rescueTexts.some((t) => t.includes('샤를로트다')), '누가 구했는지 이름으로 알려 준다');
  assert.ok(cheb(mate, P) <= 1, '반 친구가 곁에 선다');
  dialogKey('1');
  assert.equal(views.length, 2);
  const duo = views[1].o;
  assert.equal(views[1].allyCast, 'classmate');
  assert.equal(duo.ally, 'classmate');
  assert.equal(duo.unbeatable, undefined);
  let wins = 0;
  for (let seed = 1; seed <= 100; seed++) if (battlePlayOut(seed, infoPolicy, duo).b.over === 'win') wins++;
  assert.ok(wins >= 75, `함께면 이길 만하다 (${wins}/100)`);

  // 함께 졌을 때: 다시 일어설 수 있다
  views[1].done({ ...newBattle(duo), over: 'lose' });
  toChoice();
  assert.equal(frontChoiceLabels().length, 2);
  assert.equal(P.ch6Ambush, 'due');
  dialogKey('1');
  assert.equal(views.length, 3);

  // 이기면 동료 튜토리얼을 말하고, 그 자리에서 클라라를 묻는다. 몸과 물건에는 흔적이 없다
  views[2].done({ ...newBattle(duo), over: 'win' });
  const after = toChoice();
  assert.ok(after.some((t) => t.includes('혼자서는 이기지 못하는 적도 동료가 있으면 이길 수 있다')));
  assert.equal(P.ch6Ambush, 'done');
  assert.equal(G.foes.some((f) => f.ambusher), false);
  assert.equal(frontChoiceLabels().length, 3, '이어서 클라라를 묻는다');
  assert.equal(JSON.stringify(P.body), bodyWas);
  assert.equal(JSON.stringify(P.inv), bagWas);
  dialogKey('1');
  assert.equal(G.claraStage, 2);
  assert.ok(mate.follow);
  for (let i = 0; i < 40 && dialogOpen(); i++) dialogKey(frontChoiceLabels().length ? '1' : 'Enter'); // 엿들은 학자까지
  assert.equal(dialogOpen(), false);
  setDuelView(null);

  // 그 뒤의 싸움에서도 제 그림과 싸움꾼으로 서고, 지도에서는 흰 옷에 긴 남색 머리다
  assert.equal(duelOptions(undefined, mate).allyCast, 'classmate');
  assert.ok(layersOf(mate, undefined).list.includes('HumanHair_Long_blue'));
}
