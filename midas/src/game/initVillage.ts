import { addSamuelSword } from './village/familyDevotion';
import { LORD_START_MONEY } from './rules/relicPrices';
import './map/map';
import './map/traces';
import './map/furniture';
import { homePlotDebris, lordH, resetDynamicBuildings, tile } from './map/map';
import { HOME_FIELD } from './map/tiles';
import { resetDynamicFurniture } from './map/furniture';
import { hourOf } from './core/time';
import { initPlayer } from './player/player';
import { crimeHook, deathHook, addFortuneTeller, addLoner, addQuestParty, addResidentAdults, applyResidentMats, dressAll, initPeople } from './units/people';
import { dropCorpse } from './map/corpses';
import { onPlayerMurder } from './village/federation';
import { G } from './core/state';
import { finishTurn } from './core/turn';
import { initNpcPlans } from './units/schedule';
import { spawnWildlife } from './units/foes';
import { spawnLakeLife } from './units/lakeLife';
import { initEconomy, stockStartingFood } from './village/farmEconomy';
import { initLivestock } from './village/livestock';
import { initMysteryCase, onMysteryCombatResolved } from './village/mystery';
import { mysteryCombatHook } from './combat/pacify';
import { wireRoadsideHooks } from './village/roadside';
import { linkEternal } from './village/eternal';
import { rumors } from './village/rumor';
import { addOddHouse } from './village/oddHouse';
import { addLordDaughter } from './village/lordDaughter';
import { addManorMaster } from './village/manorMaster';
import { assignRoles } from './village/townRoles';

export function initVillage() {
  finishTurn(); // 옛 세계의 남은 턴이 새 세계에서 돌지 않게 (core/turn.ts)
  G.npcs = [];
  G.lastChatterLogMins = -9999;
  G.foes = [];
  G.corpses = [];
  G.items = [];
  G.pendingGraves = [];
  G.nextId = 1;
  resetDynamicBuildings();
  for (const i of homePlotDebris.keys()) tile[i] = HOME_FIELD;
  resetDynamicFurniture();
  G.constructions = [];
  G.homeOrder = null;
  G.dishes = [];
  G.suppers = [];
  G.innServed = { day: -1, n: 0 };
  G.depleted = {};
  G.nextSiteId = 1;
  G.doorHp = {};
  G.shortage = {};
  G.crisis = null;
  G.lastCrisisDay = -99;
  G.artisanMood = null;
  G.lastMoodDay = -99;
  G.craftedRelics = {};
  G.wholePressure = {};
  G.familyRelics = [];
  G.storeRelics = null;
  G.nextSettlers = undefined;
  G.relicOrigins = {};
  G.teller = {};
  G.festival = null;
  G.restore = null;
  G.outing = null;
  G.hallDungeon = null;
  G.swPosts = null;
  G.questBoard = null;
  G.fieldBattles = undefined;
  G.questErrands = null;
  G.partyTrip = null;
  G.knightTrip = null;
  G.partyCore = undefined;
  G.partyTale = undefined;
  G.eternal = null;
  linkEternal();
  G.expedition = null;
  G.lastExpeditionDay = 0;
  G.outerGathered = {};
  G.secrets = [];
  G.nextSecretId = 1;
  G.rumorFeed = [];
  G.chronicle = []; // 옛 저장에는 없다
  G.chronicleArchive = [];
  G.playerLife = [];
  G.nextChronicleId = 1;
  G.nextRumorId = 1;
  G.introVisitorDone = false;
  G.lastRoadEncounterMins = -9999;
  G.lastRoadEncounterKind = '';
  G.lastRoadVisitorDay = -99;
  G.lastRoadTraceMins = -9999;
  rumors.length = 0;
  G.smuggleFavor = 0;
  G.clues = [];
  G.mysteryEnd = '';
  G.eraseDay = -1;
  G.mystery = null;
  initPeople();
  initPlayer();
  initMysteryCase();
  initEconomy();
  initLivestock();
  spawnWildlife(true);
  spawnLakeLife(true); // 서쪽 호수의 생물 (units/lakeLife.ts)
  dressAll();
  addFortuneTeller(); // 맨 뒤에: 다른 사람의 번호와 난수를 밀지 않는다
  addQuestParty(); // 토벌대 네 사람 (village/questParty.ts). 역시 난수를 밀지 않는다
  addLoner(); // 라그나 (village/loner.ts)
  for (const home of addResidentAdults()) stockStartingFood(home);
  addOddHouse(); // 약초꾼의 집 네 사람 (village/oddHouse.ts)
  addLordDaughter(); // 셀린 (village/lordDaughter.ts)
  addManorMaster(); // 멜키오르 (village/manorMaster.ts)
  applyResidentMats(); // 범인을 뽑은(initMysteryCase) 뒤에: 주민 재질표로 덮어쓴다
  assignRoles(); // 싸움 직업·경험·서민 (village/townRoles.ts)
  addSamuelSword(); // 번호도 난수도 쓰지 않는다
  lordH.money = LORD_START_MONEY;

  // 모두 지금 시각의 일과와 목표·경로로 시작
  initNpcPlans(hourOf());
  deathHook.drop = dropCorpse;
  crimeHook.onMurder = onPlayerMurder;
  mysteryCombatHook.onResolved = onMysteryCombatResolved;
  wireRoadsideHooks();
}
