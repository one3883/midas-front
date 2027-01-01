// 저장과 불러오기 (브라우저 localStorage).
//
// 객체끼리 서로 가리키는 것(사람 → 집)은 JSON으로 그대로 저장할 수 없어서,
// 저장할 때는 번호로 바꾸고(hIdx) 불러올 때 다시 객체로 찾는다(hOf).
// ※ 나중에 CLAUDE.md 계획대로 IndexedDB(Dexie)로 바꿀 자리.

import { isCrafted } from './units/crafted';
import { PLAIN_JOBS } from './village/extras';
import { duelOpen } from './combat/duel';
import { renameSavedText } from './rules/shownNames';
import { FUGITIVE_JOB } from './village/visitors';
import { stableTurn } from './village/horses';
import { wagonTurn } from './village/wagon';
import { CB } from './combat/combat';
import { G, glowers } from './core/state';
import { hash01 } from './core/random';
import { finishTurn } from './core/turn';
import { dateStr, dayOf, hourOf } from './core/time';
import { legacyThoughts } from './units/thoughts';
import type { Building, Corpse, Foe, Npc, PendingGrave, Traits } from './core/types';
import { addInnLoft, houses, INN_LOFT, abandonedFields, homePlotDebris, B, crematoriumSpot, fishHouse, guardH, lodgeH, pass, resetDynamicBuildings, VISIT, tile, wizardH } from './map/map';
import { resetDynamicFurniture } from './map/furniture';
import { moveSavedRooms, roomRects } from './map/roomMoves';
import { clearBarnLots } from './player/placeables';
import { deckUnder } from './player/deck';
import { applyGoneHouse, rehomeFromGone } from './village/construction';
import { applyBarnBuilding, initLivestock, rebuildOldBarns, resiteBarns, settleBarnAnimals } from './village/livestock';
import { GRAVE, HOME_FIELD, SOIL, WILD } from './map/tiles';
import { inSouthwest } from './map/southwestPlan';
import { W } from './map/town';
import { CROP_IDS, WHEAT_ID, bigPlants, plantDry, plantKind, plantStage, restoreBigPlants } from './map/crops';
import { crop, decals, farmSoil, fieldOwner, graves, type Decal } from './map/traces';
import { HOTBAR_SLOTS, INV_LAYOUT, addStoryItem, countItem, padHotbar, relicMark, slotEmpty, startingInventory } from './player/inventory';
import { carryOldGrowth } from './rules/experience';
import { retireOldGear } from './rules/weapons';
import { forgetWear, formsToGear, platesToTrinkets, restMisfits, swapRetired } from './village/oldRelics';
import { migrateLimbs } from './player/limbs';
import { P, PROLOGUE_NAME } from './player/player';
import { RELICS, ownedRelics } from './player/relics';
import { renameOldNote, restoreSchool, saveSchool } from './prologue/ch3';
import { clearScholarStory } from './prologue/scholar';
import { clearForestKing } from './village/questBoard';
import { render } from './render/render';
import { clearPersonCache } from './render/sprites';
import { closeEnding } from './ui/endings';
import { baselinePlayerLife } from './village/playerLife';
import { clearPortraitCache } from './ui/portrait';
import { log } from './ui/log';
import { makeBody } from './units/body';
import { IRON_KNIGHT } from './units/dialogue';
import { spawnWildlife } from './units/foes';
import { clearOldLakeLife, spawnLakeLife } from './units/lakeLife';
import { MAT_COLOR, MATS, RENAMED_MATS, TEACHER_MAT, TELLER_MAT, addFisherFamily, addFortuneTeller, addLoner, addProstheticMaker, addQuestParty, addShopFamily, addWizardFamily, claimNewHomes, dress, inferGender, isOliver, OLIVER_HAIR, raiseMage, renameQuestParty, syncFighterBody, usedNames } from './units/people';
import { plainMat } from './rules/materials';
import { isPartyMember, partyHouse } from './village/questParty';
import { ensureEconomyInitialized } from './village/farmEconomy';
import { ensureLifeRecords } from './village/lifeStories';
import { ensureMysteryState, onMysteryCombatResolved } from './village/mystery';
import { mysteryCombatHook } from './combat/pacify';
import { wireRoadsideHooks } from './village/roadside';
import { rumors, type Rumor } from './village/rumor';
import { resetView, watching } from './ui/watchMode';
import { linkEternal } from './village/eternal';
import { restoreHallDungeon } from './village/hallDungeon';
import { restoreFieldGear } from './combat/fieldRow';
import { restoreBodies } from './player/bodyCarry';
import { MOOD_JOBS } from './village/artisanMood';

// v11: 지도를 320×240으로 줄이고 성 안·성 밖을 다시 배치했다.
// v12: midas-map.png 구도(바이킹 영지·요정의 심연·가을빛 구릉·고대 단풍 숲·성벽 마을) + 워프 실내(Premade_Interior)로 재구성.
// v13: 주인공 집을 성 안 남동쪽으로 옮기고 집 앞 밭(대부분 버려진 밭)을 새로 냈다. 성 안 바닥을 풀밭 + 포장길로 바꿨다.
// v14: 해자를 진짜 물로, 낚시꾼의 집을 성 안으로 옮기고 부모님 집·성 안 마을 밭을 새로 냈다(성 밖 이웃 밭은 없앴다). 건물 번호가 하나 늘었다.
// v15: 남서 바위고원 꼭대기에 고원 나무집(워프 실내)을 새로 지었다. 건물 번호가 하나 늘었다.
// v16: 성벽 마을을 Mana Seed 초안 22 배치로 통째로 새로 짰다(성벽·건물·밭·물 자리가 모두 바뀜).
const SAVE_KEY = 'midas-deungjan-v16';
/** 관전 모드의 기록 (ui/watchMode.ts). 본편 기록을 덮지도 불러오지도 않게 자리를 나눈다 */
const WATCH_SAVE_KEY = 'midas-watch-v16';
const saveKey = () => (watching() ? WATCH_SAVE_KEY : SAVE_KEY);
/** 이전 구도 기록. 좌표·건물 번호가 달라 불러오지 않고 안내만 한다 */
const OLD_SAVE_KEYS = ['midas-deungjan-v15', 'midas-deungjan-v14', 'midas-deungjan-v13', 'midas-deungjan-v12', 'midas-deungjan-v11', 'midas-deungjan-v10', 'midas-deungjan-v9', 'midas-deungjan-v8', 'midas-deungjan-v7', 'midas-deungjan-v6'];

/** 집 → 저장용 번호 ('V' = 장터) */
const hIdx = (h: Building | null | undefined) => (h === VISIT ? 'V' : h ? B.indexOf(h) : null);
/** 저장용 번호 → 집 */
const hOf = (i: number | 'V' | null) => (i === 'V' ? VISIT : i === null ? null : B[i]);

/** G에서 그대로 저장하는 숫자·참거짓 값들 */
const G_KEYS = ['fieldBattles', 'crewTrip', 'loneTrip', 'knightTrip', 'partyCore', 'partyTale', 'gameSeed', 'questErrands', 'partyTrip', 'questBoard', 'eternal', 'swPosts', 'hallDungeon', 'mins', 'tick', 'money', 'pknots', 'pdew', 'stonePrice', 'weather', 'lastTax', 'lastHunt', 'pillarSkip', 'pillarDead', 'lastCaravan', 'mysteryEnd', 'eraseDay', 'guardLostDay', 'twDeadDay', 'crematorUntil', 'reportUntil', 'cmDay', 'cmStage', 'claraDay', 'claraStage', 'scholarStage', 'scholarId', 'scholarDay', 'forestKingDeadDay', 'nextId', 'nextSiteId', 'constructions', 'barns', 'homeOrder', 'dishes', 'suppers', 'innServed', 'depleted', 'placedChests', 'placedMachines', 'animals', 'nextAnimalId', 'lastDeadName', 'glowLoggedDay', 'nextLaborId', 'econInit', 'lastCrisisDay', 'lastMoodDay', 'nextSecretId', 'rumorFeed', 'nextRumorId', 'smuggleFavor', 'confidants', 'confidantStart', 'careDay', 'careGives', 'lastRemarkMins', 'lastRoadEncounterMins', 'lastRoadEncounterKind', 'lastRoadVisitorDay', 'lastRoadTraceMins', 'recent', 'introVisitorDone', 'chronicle', 'nextChronicleId', 'chronicleArchive', 'playerLife', 'festival', 'restore', 'outing', 'expedition', 'lastExpeditionDay', 'outerGathered'] as const;

/** 게임에 아이는 없다 (2026-12-28). 옛 저장의 '아이'는 스무 살 어른으로 바꾼다. 반 친구는 먼저 '학생'이 되어 여기 오지 않는다 */
function growKids() {
  for (const n of G.npcs) {
    if (n.job !== '아이') continue;
    n.job = n.fugitive ? FUGITIVE_JOB : n.home === fishHouse ? '낚시꾼' : n.home === wizardH ? '마법사 제자' : '농사 품꾼';
    n.age = Math.max(20, n.age);
    delete n.cloth;
    if (n.mat.startsWith('아직')) n.mat = MATS[Math.floor(hash01(n.id, 20, 1228) * MATS.length)];
  }
}

export function saveGame() {
  finishTurn(); // 턴의 반만 돈 세계를 저장하지 않는다
  if (G.monthRun || G.paused || duelOpen()) {
    log('지금은 저장할 수 없다.');
    return;
  }
  try {
    // NPC 저장: 집은 번호로, 길·계획은 불러올 때 새로 정하므로 버린다
    const ser = (n: Npc) => {
      const o: Record<string, unknown> = { ...n };
      o.home = hIdx(n.home);
      o.thoughts = n.thoughts ?? [];
      delete o.path;
      delete o.plan;
      delete o.pastime; // 같은 날·같은 칸이면 불러온 뒤에도 같은 답이 다시 나온다
      delete o.anchor;
      return o;
    };
    const st: Record<string, unknown> = {};
    for (const k of G_KEYS) st[k] = G[k];
    if (G.fieldBattles) st.fieldBattles = G.fieldBattles.map((b) => ({ ...b, engine: { ...b.engine, events: [] } }));
    st.lastChatterLogMins = G.lastChatterLogMins;
    st.rooms = roomRects(); // 새로 짠 방이 지도에서 옮겨 가면 불러올 때 따라간다
    st.px = P.x;
    st.py = P.y;
    st.used = [...usedNames];
    st.shopFamily = true; // 잡화점 식구가 있는 판. 없으면 불러올 때 채워 넣는다
    st.fisherFamily = true; // 낚시꾼 가족이 있는 판
    st.wizardFamily = true; // 마법사 가족이 있는 판
    st.prostheticMaker = true; // 의수상점 주인이 있는 판
    st.fortuneTeller = true; // 광장 점술사가 있는 판
    st.loner = true; // 라그나가 있는 판
    st.questParty = true; // 토벌대 네 사람이 있는 판
    st.crop = [...crop];
    st.clearedFields = [...abandonedFields.keys()].filter((i) => tile[i] === HOME_FIELD);
    st.clearedHomePlot = [...homePlotDebris.keys()].filter((i) => tile[i] === HOME_FIELD);
    st.farmSoil = [...farmSoil];
    st.plantKind = [...plantKind];
    st.plantStage = [...plantStage];
    st.plantDry = [...plantDry];
    st.bigPlants = [...bigPlants];
    st.graves = [...graves];
    st.decals = [...decals];
    st.innLoft = houses.some((h) => h.name === INN_LOFT);
    st.houses = B.map((b) => ({
      money: b.money, hunger: b.hunger, noStone: b.noStone, coldNights: b.coldNights, lastName: b.lastName,
      hungerSince: b.hungerSince ?? null,
      stonePaidDay: b.stonePaidDay,
      householdLabel: b.householdLabel,
      lordOwned: b.lordOwned,
      tier: b.tier,
      livestock: b.livestock ? { ...b.livestock } : undefined,
      pantry: b.pantry ? { ...b.pantry } : undefined,
      seeds: b.seeds ? { ...b.seeds } : undefined,
      forSale: b.forSale ? { ...b.forSale } : undefined,
      goods: b.goods ? { ...b.goods } : undefined,
      fromPlayer: b.fromPlayer ? { ...b.fromPlayer } : undefined,
      giftTo: b.giftTo ? { ...b.giftTo } : undefined,
      mealCredit: b.mealCredit,
      lastMealInfo: b.lastMealInfo,
      lastGoodsInfo: b.lastGoodsInfo,
      todayLog: b.todayLog ? [...b.todayLog] : undefined,
      dailyEarned: b.dailyEarned,
      dailySpent: b.dailySpent,
      lock: b.lock,
      chest: b.chest ? { money: b.chest.money, items: { ...b.chest.items } } : undefined,
      hidden: b.hidden ? { money: b.hidden.money, items: { ...b.hidden.items } } : undefined,
      robbedLog: b.robbedLog ? b.robbedLog.map((e) => ({ ...e })) : undefined,
    }));
    const ownedFields: [number, number][] = [];
    for (let i = 0; i < fieldOwner.length; i++) if (fieldOwner[i] >= 0) ownedFields.push([i, fieldOwner[i]]);
    st.fieldOwner = ownedFields;
    st.laborJobs = G.laborJobs.map((j) => ({ ...j, tiles: [...j.tiles] }));
    st.econStats = { ...G.econStats };
    st.artisanStockSeeded = G.artisanStockSeeded;
    st.shortage = { ...G.shortage };
    st.crisis = G.crisis ? { ...G.crisis, goods: [...G.crisis.goods] } : null;
    st.artisanMood = G.artisanMood ? { ...G.artisanMood } : null;
    st.craftedRelics = { ...G.craftedRelics };
    st.wholePressure = G.wholePressure;
    st.familyRelics = G.familyRelics;
    st.storeRelics = G.storeRelics;
    st.nextSettlers = G.nextSettlers;
    st.relicOrigins = G.relicOrigins;
    st.teller = G.teller;
    st.secrets = G.secrets.map((s) => ({ ...s, clues: [...s.clues], feedPos: s.feedPos ? [...s.feedPos] : undefined }));
    st.doorHp = { ...G.doorHp };
    st.npcs = G.npcs.map(ser);
    st.pendingGraves = G.pendingGraves.map((n) => ({ name: n.name, job: n.job, graveDue: n.graveDue }));
    st.foes = G.foes.map((f) => {
      const fo: Record<string, unknown> = { ...f, originHome: hIdx(f.originHome) };
      delete fo.path;
      return fo;
    });
    st.corpses = G.corpses.map((c) => ({ ...c, home: hIdx(c.home) }));
    st.items = G.items;
    st.rumors = rumors;
    // 플레이어: 위치·몸은 따로 저장
    const p: Record<string, unknown> = {};
    for (const k of Object.keys(P) as (keyof typeof P)[]) if (k !== 'x' && k !== 'y' && k !== 'body') p[k] = P[k];
    p.home = hIdx(P.home);
    p.feeder = P.feeder ? P.feeder.id : null;
    st.playerJudgedNow = G.glowKid === P;
    st.school = saveSchool();
    st.P = p;
    st.pbody = P.body;
    st.captain = G.captain && ser(G.captain);
    st.students = G.students.map(ser);
    st.ids = G.students.map((k) => k.id);
    st.pillar = ser(G.pillar);
    st.culprit = ser(G.culprit);
    st.clues = G.clues;
    st.mystery = G.mystery ? { ...G.mystery, suspectIds: [...G.mystery.suspectIds] } : null;
    localStorage.setItem(saveKey(), JSON.stringify(st));
    log(`저장했다. (${dateStr()})`);
  } catch {
    log('저장하지 못했다. 이 브라우저에서는 저장 공간을 쓸 수 없다.');
  }
}

/** 막힌 칸에 선 사람을 둘레를 한 겹씩 넓혀 가며 찾은 가장 가까운 빈 칸으로 옮긴다 */
function unstick(u: { x: number; y: number }) {
  if (pass(u.x, u.y)) return;
  for (let r = 1; r <= 12; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (pass(u.x + dx, u.y + dy)) { u.x += dx; u.y += dy; return; }
    }
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any -- 저장 파일은 모양을 믿고 읽는다 */
/** 도끼와 곡괭이를 사서 쓰던 옛 저장: 없는 것을 하나씩 챙겨 주고(빈 아이템 줄 칸 먼저, 가방이 차도 넣는다),
 *  없앤 첫걸음 첫 단계('도끼와 곡괭이 장만하기')만큼 단계 번호를 당긴다. 대장장이에게 맡겼거나 상자에 둔 것은 가진 것이다.
 *  G.placedChests와 집 궤짝을 되살린 뒤에 부른다 */
function giveStartTools() {
  const home = P.home;
  const boxes = [home?.chest, home?.hidden, ...G.placedChests];
  for (const b of boxes) if (b?.items.krakenInk) { b.items.sharkTooth = b.items.krakenInk; delete b.items.krakenInk; } // 여름 약 재료가 바뀌었다 (2026-12-27)
  for (const id of ['axe', 'pickaxe']) {
    if (countItem(P.inv, id) > 0 || P.toolUpgrade?.tool === id || boxes.some((b) => (b?.items[id] ?? 0) > 0)) continue;
    const hole = P.inv.findIndex((s, i) => i < HOTBAR_SLOTS && slotEmpty(s));
    if (hole >= 0) P.inv[hole] = { id, n: 1 };
    else addStoryItem(P.inv, id);
  }
  if (P.firstSteps) P.firstSteps--;
  P.startTools = true;
}

export function loadGame() {
  finishTurn(); // 옛 세계의 남은 턴이 불러온 세계에서 돌지 않게
  if (G.monthRun) {
    log('한 달을 보내는 중에는 불러올 수 없다.');
    return;
  }
  if (CB || duelOpen()) {
    log('전투 중에는 불러올 수 없다.');
    return;
  }
  let st: any;
  try {
    const current = localStorage.getItem(saveKey());
    if (!current && !watching() && OLD_SAVE_KEYS.some((k) => localStorage.getItem(k))) {
      log('지도가 새로 지어져서 예전 기록은 불러올 수 없다. 새로 시작해 주세요.');
      return;
    }
    st = JSON.parse(current!);
  } catch {
    st = null;
  }
  if (!st) {
    log('저장된 기록이 없다.');
    return;
  }
  moveSavedRooms(st);
  st.graves = st.graves.filter(([, name]: [number, string]) => !/^(현자|기둥) 가문 /.test(name)); // 마법사의 손자는 없던 사람이 됐다 (2026-12-28)
  renameSavedText(st); // 기록에 남은 옛 호칭 '현자'
  G.cmDay = -1;
  G.cmStage = 0;
  G.claraDay = -1;
  G.claraStage = 0;
  G.scholarStage = 0;
  G.scholarId = -1;
  G.scholarDay = -1;
  G.outing = null; // 옛 저장에는 없다
  G.swPosts = null; // 옛 저장에는 없다
  G.questBoard = null; // 옛 저장에는 없다
  G.questErrands = null; // 옛 저장에는 없다
  G.gameSeed = undefined;
  G.knightTrip = G.crewTrip = G.loneTrip = null;
  G.partyCore = undefined;
  G.partyTale = undefined;
  G.partyTrip = null; // 옛 저장에는 없다
  G.eternal = null; // 옛 저장에는 없다
  G.fieldBattles = undefined;
  G.restore = null; // 옛 저장에는 없다 (아래 G_KEYS가 있으면 덮어쓴다)
  G.forestKingDeadDay = -99;
  G.lastTax = G.lastHunt = G.lastCrisisDay = G.lastMoodDay = -99;
  G.nextSecretId = 1;
  G.rumorFeed = [];
  G.chronicle = []; // 옛 저장에는 없다
  G.chronicleArchive = []; // 영구 기록. 옛 저장에는 없다
  G.playerLife = []; // 주인공 인생 연대기. 옛 저장에는 없다 (끝에서 baselinePlayerLife)
  G.nextChronicleId = 1;
  G.nextRumorId = 1;
  G.smuggleFavor = 0;
  G.confidants = []; // 옛 저장에는 없다: 다음 자정에 그때의 인연으로 고른다
  G.confidantStart = -1;
  G.careDay = -1; // NPC가 먼저 챙겨 주기 (village/npcCare.ts). 옛 저장에는 없다
  G.careGives = 0;
  G.lastRemarkMins = -9999;
  G.lastChatterLogMins = typeof st.lastChatterLogMins === 'number' ? st.lastChatterLogMins : -9999;
  G.lastRoadEncounterMins = -9999;
  G.lastRoadEncounterKind = '';
  G.lastRoadVisitorDay = -99;
  G.lastRoadTraceMins = -9999;
  G.recent = []; // 옛 저장에는 없다
  G.introVisitorDone = false; // 옛 저장에는 없다
  G.econInit = false;
  G.artisanStockSeeded = st.artisanStockSeeded === true;
  G.shortage = st.shortage ? { ...st.shortage } : {};
  G.crisis = st.crisis ? { ...st.crisis, goods: [...(st.crisis.goods ?? [])] } : null;
  // 대장장이의 영감은 없앴다 (village/artisanMood.ts)
  G.artisanMood = st.artisanMood && MOOD_JOBS.includes(st.artisanMood.job) ? { ...st.artisanMood } : null;
  G.craftedRelics = st.craftedRelics ? { ...st.craftedRelics } : {};
  G.wholePressure = st.wholePressure ?? {};
  G.familyRelics = st.familyRelics ?? [];
  G.storeRelics = st.storeRelics === undefined ? [] : st.storeRelics; // 옛 저장에는 없다. 첫 진열은 새 판에만 한다
  G.nextSettlers = st.nextSettlers;
  G.relicOrigins = st.relicOrigins ?? {};
  G.teller = st.teller;
  G.secrets = Array.isArray(st.secrets) ? st.secrets.map((s: any) => ({ ...s, clues: [...(s.clues ?? [])], feedPos: Array.isArray(s.feedPos) ? [s.feedPos[0], s.feedPos[1]] : undefined })) : [];
  G.doorHp = st.doorHp ? { ...st.doorHp } : {};
  G.laborJobs = [];
  G.nextLaborId = 1;
  G.econStats = { harvested: 0, consumedMeals: 0, marketSold: 0, laborPaid: 0, craftedGoods: 0, tradedGoods: 0, servicePaid: 0, injuryFeesPaid: 0, exported: 0, taxCollected: 0, stipendPaid: 0 };
  G.homeOrder = null;
  G.dishes = []; // 옛 저장에는 없다
  G.suppers = [];
  G.innServed = { day: -1, n: 0 };
  G.depleted = st.loggedTrees ?? {}; // 광맥이 생기기 전에는 벤 나무만 'loggedTrees'로 적었다
  for (const k of G_KEYS) if (st[k] !== undefined) (G as any)[k] = st[k]; // 새로 생긴 값은 옛 저장에 없다: 기본값을 둔다
  // 버릇이 여섯이던 때의 식구 유물: 없어진 셋은 원한이 남았으면 원한, 아니면 헌신으로 읽는다
  for (const r of G.familyRelics) {
    if (!['cautious', 'ambitious', 'loyal', 'grudge'].includes(r.habit)) r.habit = r.relation?.kind === 'grudge' ? 'grudge' : 'loyal';
    if ((r.relation?.kind as string) === 'love') delete r.relation; // 짝사랑 규칙은 없앴다 (2026-12-29)
  }
  // 집 공사 기록이 생기기 전의 저장: 맡겨 둔 축사 공사(barnOrder)를 왼쪽 외양간 공사로 읽는다 (village/homeWorks.ts)
  if (st.homeOrder === undefined && st.barnOrder) G.homeOrder = { kind: 'barnLeft', startedAt: st.barnOrder.startedAt, finishAt: st.barnOrder.finishAt, carpenterId: st.barnOrder.carpenterId };
  if (st.placedChests === undefined) G.placedChests = []; // 놓은 상자가 생기기 전에 저장한 판
  if (st.placedMachines === undefined) G.placedMachines = []; // 작업대·용광로가 생기기 전에 저장한 판
  G.lastRoadEncounterMins = st.lastRoadEncounterMins ?? -9999;
  G.lastRoadEncounterKind = st.lastRoadEncounterKind ?? '';
  G.lastRoadVisitorDay = st.lastRoadVisitorDay ?? -99;
  G.lastRoadTraceMins = st.lastRoadTraceMins ?? -9999;
  G.confidants = Array.isArray(st.confidants) ? [...st.confidants] : [];
  if (st.confidantStart === undefined) G.confidantStart = -2; // 옛 저장: 지켜보는 기간이 이미 지난 것으로 본다
  G.introVisitorDone = st.introVisitorDone ?? false;
  P.x = st.px;
  P.y = st.py;
  usedNames.clear();
  for (const u of st.used) usedNames.add(u);
  crop.fill(0);
  crop.set(st.crop);
  plantKind.fill(0);
  plantStage.fill(0);
  plantDry.fill(0);
  if (st.plantKind && st.plantStage) {
    plantKind.set(st.plantKind);
    plantStage.set(st.plantStage);
    if (st.plantDry) plantDry.set(st.plantDry);
  } else if (st.wheatStage) {
    // 한 작물 시절의 저장: 양수는 등잔밀 성장도, -1은 심어 둔 하룻밤 씨앗(등잔밀로 자란다)
    const wheatKind = CROP_IDS.indexOf(WHEAT_ID) + 1;
    (st.wheatStage as number[]).forEach((v, i) => {
      if (!v) return;
      plantKind[i] = wheatKind;
      plantStage[i] = v;
    });
  }
  farmSoil.fill(0);
  if (st.farmSoil) farmSoil.set(st.farmSoil);
  // 무덤: 지금 지도의 무덤을 지우고 저장된 무덤을 다시 판다
  for (const [i] of graves) tile[i] = inSouthwest(i % W, Math.floor(i / W)) ? WILD : SOIL;
  graves.clear();
  const cleared = new Set<number>(st.clearedFields ?? []);
  for (const [i, kind] of abandonedFields) tile[i] = cleared.has(i) ? HOME_FIELD : kind;
  const clearedHomePlot = new Set<number>(st.clearedHomePlot ?? homePlotDebris.keys());
  for (const [i, kind] of homePlotDebris) tile[i] = clearedHomePlot.has(i) ? HOME_FIELD : kind;
  for (const [i, nm] of st.graves as [number, string][]) {
    graves.set(i, nm);
    tile[i] = GRAVE;
  }
  decals.clear();
  for (const [i, d] of st.decals as [number, Decal][]) decals.set(i, d);
  resetDynamicBuildings();
  if (st.innLoft) addInnLoft(); // 축사보다 먼저 세워야 집 번호가 저장할 때와 같다
  resetDynamicFurniture();
  G.constructions = Array.isArray(st.constructions) ? (st.constructions as any[]).map((s) => ({ ...s, settlerIds: [...(s.settlerIds ?? [])] })) : [];
  G.nextSiteId ??= G.constructions.reduce((m, s) => Math.max(m, s.id + 1), 1);
  G.barns = Array.isArray(st.barns) ? (st.barns as any[]).map((b) => ({ ...b })) : [];
  G.animals = Array.isArray(st.animals) ? (st.animals as any[]).map((a) => ({ ...a })) : [];
  G.nextAnimalId ??= G.animals.reduce((m, a) => Math.max(m, a.id + 1), 1);
  // 새로 지은 집과 축사를 처음 세운 순서(B 인덱스) 그대로 다시 세워야 집 번호가 어긋나지 않는다
  const oldBarns = G.barns.filter((b) => b.bid === undefined); // 옛 저장의 울타리 우리 → 아래에서 축사로 새로 세운다
  G.barns = G.barns.filter((b) => b.bid !== undefined);
  resiteBarns(G.barns);
  const rebuild = [
    ...G.constructions.filter((s) => s.status === 'done').map((s) => ({ at: s.houseIdx ?? Infinity, run: () => applyGoneHouse(s) })),
    ...G.barns.map((b) => ({ at: b.bid!, run: () => { b.bid = undefined; applyBarnBuilding(b); } })),
  ].sort((a, b) => a.at - b.at);
  for (const r of rebuild) r.run();
  for (const b of B) {
    delete b.hungerSince;
    b.householdLabel = undefined;
    b.lordOwned = undefined;
    b.tier = undefined;
    b.livestock = undefined;
    b.pantry = undefined;
    b.seeds = undefined;
    b.forSale = undefined;
    b.goods = undefined;
    b.fromPlayer = undefined;
    b.giftTo = undefined;
    b.mealCredit = 0;
    b.lastMealInfo = undefined;
    b.lastGoodsInfo = undefined;
    b.todayLog = [];
    b.dailyEarned = 0;
    b.dailySpent = 0;
    b.dailyLabor = 0;
    b.lock = undefined;
    b.chest = undefined;
    b.hidden = undefined;
    b.robbedLog = undefined;
    delete b.stonePaidDay;
  }
  (st.houses as (Omit<Partial<Building>, 'hungerSince'> & { hungerSince?: number | null })[]).forEach((o, i) => {
    if (!B[i]) return;
    Object.assign(B[i], o);
    // 옛 저장에서 이미 굶던 집은 새 사건으로 중복 기록하지 않는다.
    B[i].hungerSince = o.hungerSince ?? (o.hungerSince === undefined && B[i].hunger >= 2 ? dayOf() : undefined);
    if (o.householdLabel === '기둥 일가 빈집') B[i].householdLabel = '현자 일가 빈집';
    if (o.chest) B[i].chest = { money: o.chest.money ?? 0, items: { ...(o.chest.items ?? {}) } };
    if (o.hidden) B[i].hidden = { money: o.hidden.money ?? 0, items: { ...(o.hidden.items ?? {}) } };
    if (o.robbedLog) B[i].robbedLog = o.robbedLog.map((e) => ({ ...e }));
  });
  if (oldBarns.length) rebuildOldBarns();
  else if (!G.barns.length) initLivestock();
  else settleBarnAnimals(); // 마을 집 축사가 벽 상자에서 헛간 방으로 바뀐 옛 저장: 가축을 방 안으로
  fieldOwner.fill(-1);
  if (Array.isArray(st.fieldOwner)) {
    for (const [ti, oi] of st.fieldOwner as [number, number][]) fieldOwner[ti] = oi;
  }
  restoreBigPlants(st.bigPlants);
  G.laborJobs = Array.isArray(st.laborJobs) ? st.laborJobs.map((j: any) => ({ ...j, tiles: [...(j.tiles ?? [])] })) : [];
  if (st.econStats) {
    G.econStats = {
      harvested: 0,
      consumedMeals: 0,
      marketSold: 0,
      laborPaid: 0,
      craftedGoods: 0,
      tradedGoods: 0,
      servicePaid: 0,
      injuryFeesPaid: 0,
      exported: 0,
      taxCollected: 0,
      stipendPaid: 0,
      ...st.econStats,
    };
  }

  const migrateTraits = (raw: Record<string, number> | undefined, id: number): Traits => {
    const r = raw ?? {};
    const fixedSoc = (Math.imul((id + 1) * 2654435761, 2246822507) >>> 0) % 101;
    return {
      연방신뢰: r.연방신뢰 ?? r.세뇌 ?? 50,
      인정: r.인정 ?? r.양심 ?? 50,
      자기보호: r.자기보호 ?? r.생존 ?? 50,
      야망: r.야망 ?? 50,
      의리: r.의리 ?? r.유대 ?? 50,
      사교성: r.사교성 ?? fixedSoc,
    };
  };

  const de = (o: any): Npc => ({
    ...o,
    job: o.job === '기둥' ? '현자' : o.job === '기둥 가문' ? '현자 가문' : o.job,
    tr: migrateTraits(o.tr, o.id ?? 0),
    gender: o.gender ?? inferGender(o.name, o.id ?? 0),
    portraitSeed: o.portraitSeed ?? (o.id ?? 0) * 7919,
    home: hOf(o.home),
    path: [],
    plan: null,
    anchor: null,
    key: null,
  });
  G.npcs = (st.npcs as any[]).map(de);
  for (const n of G.npcs) n.thoughts = legacyThoughts(n, dayOf());
  // 숙소에 묵는 토벌대의 집을 정거장 숙소로 적어 둔 판(2026-12-28 하루)을 고친다. 아래의 경비대장 식구 옮기기보다 먼저 한다
  for (const n of G.npcs) if ((isPartyMember(n) || n.loner) && n.lodger) n.home = VISIT;
  // 정거장 숙소가 외지인 숙소가 되기 전 판: 거기 살던 경비대장 식구는 경비 초소로 옮긴다 (village/lodging.ts)
  if (lodgeH && G.npcs.some((n) => n.home === lodgeH)) {
    const from = lodgeH as unknown as Record<string, unknown>, to = guardH as unknown as Record<string, unknown>;
    for (const k of ['money', 'hunger', 'hungerSince', 'noStone', 'coldNights', 'stonePaidDay', 'householdLabel', 'tier', 'livestock', 'pantry', 'seeds', 'forSale', 'goods', 'fromPlayer', 'giftTo', 'mealCredit', 'todayLog', 'dailyEarned', 'dailySpent', 'lock', 'robbedLog']) {
      to[k] = from[k];
      from[k] = undefined;
    }
    lodgeH.money = 0;
    const li = B.indexOf(lodgeH), gi = B.indexOf(guardH);
    for (let i = 0; i < fieldOwner.length; i++) if (fieldOwner[i] === li) fieldOwner[i] = gi;
    for (const n of G.npcs) if (n.home === lodgeH) n.home = guardH;
  }
  // 가게에 일가가 살기 전 판: 옛 집 식구와 살림을 가게로 옮기고, 옛 집은 영주 소유 빈집으로 (village/households.ts).
  // 대장장이 일가(목수의 집 → 대장간 2층)도 같은 길로 옮긴다
  for (const [oldName, shopName] of [['재봉사 집', '방앗간'], ['남쪽 이층집', '빵집'], ['골목 서쪽 집', '직물점'], ['약초꾼의 집', '의원'], ['목수의 집', '대장간']]) {
    const oldH = B.find((b) => b.name === oldName), shopH = B.find((b) => b.name === shopName);
    if (!oldH || !shopH || oldH === P.home || !G.npcs.some((n) => n.home === oldH) || G.npcs.some((n) => n.home === shopH)) continue;
    const from = oldH as unknown as Record<string, unknown>, to = shopH as unknown as Record<string, unknown>;
    for (const k of ['money', 'hunger', 'hungerSince', 'noStone', 'coldNights', 'stonePaidDay', 'lastName', 'householdLabel', 'tier', 'livestock', 'pantry', 'seeds', 'forSale', 'goods', 'fromPlayer', 'giftTo', 'mealCredit', 'todayLog', 'dailyEarned', 'dailySpent', 'lock', 'chest', 'hidden', 'robbedLog']) {
      to[k] = from[k];
      from[k] = undefined;
    }
    oldH.money = 0;
    oldH.hunger = 0;
    oldH.mealCredit = 0;
    oldH.todayLog = [];
    oldH.dailyEarned = 0;
    oldH.dailySpent = 0;
    oldH.lordOwned = true;
    oldH.householdLabel = '영주 소유 빈집';
    const oi = B.indexOf(oldH), si = B.indexOf(shopH);
    for (let i = 0; i < fieldOwner.length; i++) if (fieldOwner[i] === oi) fieldOwner[i] = si;
    for (const n of G.npcs) if (n.home === oldH) n.home = shopH;
    for (const a of G.animals) if (a.homeIdx === oi) a.homeIdx = si;
    for (const barn of G.barns) {
      if (barn.homeIdx !== oi) continue;
      barn.homeIdx = si;
      const bb = barn.bid !== undefined ? B[barn.bid] : undefined;
      if (bb?.barnFor === oi) { bb.barnFor = si; bb.name = shopName + ' 축사'; }
    }
  }
  // 잡화점 식구가 생기기 전에 저장한 판이나 수레 공방 상인만 교대하던 판을 불러오면 세 식구를 채워 넣는다
  const shiftedMerchants = G.npcs.filter((n) => n.job === '상인' && n.shift);
  for (const m of shiftedMerchants) delete m.shift;
  if (!st.shopFamily || (shiftedMerchants.length > 0 && !G.npcs.some((n) => n.job.startsWith('잡화점')))) {
    for (const n of addShopFamily()) dress(n);
  }
  if (!st.fisherFamily && !G.npcs.some((n) => n.job === '낚시꾼')) {
    for (const n of addFisherFamily()) dress(n);
  }
  if (!st.wizardFamily && !G.npcs.some((n) => n.job === '마법사')) {
    for (const n of addWizardFamily()) dress(n);
  }
  if (!st.prostheticMaker && !G.npcs.some((n) => n.job === '의수 장인')) {
    for (const n of addProstheticMaker()) dress(n);
  }
  if (!st.fortuneTeller && !G.npcs.some((n) => n.job === '점술사')) addFortuneTeller();
  if (!st.questParty && !G.npcs.some(isPartyMember)) {
    const ph = partyHouse();
    if (ph && !G.npcs.some((n) => n.home === ph)) ph.lordOwned = undefined;
    addQuestParty();
  }
  if (!st.loner && !G.npcs.some((n) => n.loner)) addLoner();
  renameQuestParty();
  // 저택 마법사는 3단계, 제자는 2단계이고 집 형편은 최상이다 (2026-12-28)
  if (wizardH) wizardH.tier = '최상';
  G.npcs.forEach(raiseMage);
  // 2단계를 가르치는 사람은 철의 기사 하나다. 경비대장 집의 둘째 교사는 농부가 된다 (2026-12-28)
  for (const n of G.npcs) if (n.job === '교사' && !n.filled && n.name !== IRON_KNIGHT && n.home.name !== '철의 기사 집') n.job = '농부';
  // 교사도 아무 재질이나 뽑던 판 (2026-12-27)
  for (const n of G.npcs) if (n.job === '교사' && MATS.includes(n.mat)) n.mat = TEACHER_MAT;
  // 점술사도 아무 재질이나 뽑던 판 (2026-12-28)
  for (const n of G.npcs) if (n.job === '점술사' && MATS.includes(n.mat)) n.mat = TELLER_MAT;
  for (const n of G.npcs) n.mat = RENAMED_MATS[n.mat] ?? n.mat;
  // 옛 저장의 돌손 강꾼은 왼팔을 잃은 것으로 남아 있다 → 몸에 붙은 굳은 팔로 바꾼다 (economy.ts finishTransform)
  for (const n of G.npcs) {
    if (n.job !== '강꾼' || n.body.왼팔.hp > 0 || n.body.trans?.왼팔) continue;
    n.body.왼팔.hp = n.body.왼팔.max;
    (n.body.trans ??= {}).왼팔 = true;
  }
  // 서민 표시가 없던 판: 농사와 품을 팔던 이름뿐인 사람들이 서민이다. 이주민이 올 자리도 이 수로 센다 (village/townRoles.ts)
  if (!G.npcs.some((n) => n.common)) for (const n of G.npcs) if (!n.outsider && PLAIN_JOBS.includes(n.job) && !isCrafted(n)) n.common = true;
  const residents = new Map(G.npcs.map((n) => [n.id, n]));
  const restoreRole = (record: any): Npc => residents.get(record.id) ?? de(record);
  G.pillar = restoreRole(st.pillar);
  G.culprit = restoreRole(st.culprit);
  // 옛 저장에서 마을을 떠난 대장은 마을 밖에 둔다.
  G.captain = st.captain ? restoreRole(st.captain)
    : G.npcs.find((n) => n.job === '경비대장') ?? null;
  if (G.captain && isOliver(G.captain)) G.captain.hair = [...OLIVER_HAIR]; // 금발로 정하기 전 판
  G.clues = [...st.clues];
  G.mystery = st.mystery ? { ...st.mystery, suspectIds: [...(st.mystery.suspectIds ?? [])] } : null;
  ensureMysteryState();
  mysteryCombatHook.onResolved = onMysteryCombatResolved;
  wireRoadsideHooks();
  G.students = st.students ? st.students.map(restoreRole)
    : (st.ids as number[]).map((id) => residents.get(id) ?? de({ id, leaving: false, body: makeBody(), home: null }));
  for (const student of G.students) {
    if (student.job === '아이') student.job = '학생';
  }
  growKids();
  G.pendingGraves = st.pendingGraves as PendingGrave[];
  G.foes = (st.foes as any[]).map((f) => ({ ...f, originHome: hOf(f.originHome) }) as Foe);
  // 옛 길목 도적은 치운다. 마을 싸움을 저장했으면 아직 합류하지 않은 야외 도적도 남긴다.
  G.foes = G.foes.filter((f) => f.ambusher || (f.kind !== 'bandit' && f.kind !== 'wandbandit') ||
    (G.fieldBattles?.length && !f.post && f.dungeon === undefined && !f.outing));
  if (!G.foes.some((f) => ['bear', 'snake', 'moose', 'fox', 'badger', 'squirrel'].includes(f.kind))) {
    spawnWildlife(true);
  }
  clearOldLakeLife(); // 큰문어·돌고래 등은 뺐다 (2026-12-27)
  if (!G.foes.some((f) => f.aquatic)) spawnLakeLife(true); // 호수 생물이 생기기 전에 저장한 판
  G.corpses = ((st.corpses ?? []) as any[]).map((c) => ({ ...c, home: hOf(c.home) }) as Corpse); // 시체가 생기기 전에 저장한 판은 빈 목록
  for (const c of G.corpses) if (c.plan === 'burn' && c.dest) c.dest = crematoriumSpot(); // 성 밖 소각로로 옮기던 옛 저장 (2026-12-27 창고 지하로 옮겼다)
  G.crematorUntil ??= -1;
  G.items = st.items;
  rumors.length = 0;
  rumors.push(...(st.rumors as Rumor[]));
  const pd = st.P;
  for (const k of Object.keys(P)) {
    if (!(k in pd) && !['x', 'y', 'body'].includes(k)) Reflect.deleteProperty(P, k);
  }
  for (const k of Object.keys(pd)) if (k !== 'home' && k !== 'feeder') (P as any)[k] = pd[k];
  P.story = pd.story;
  if (P.story && P.story !== 'free' && P.story !== 'ch1') {
    P.name = PROLOGUE_NAME;
    P.gender = 'M';
  } else {
    P.gender = pd.gender ?? inferGender(P.name);
  }
  // 프롤로그 담임은 늘 "철의 기사" (이름을 고정하기 전에 저장한 판도 고친다)
  if (P.story && P.story !== 'free') {
    const k = G.npcs.find((n) => n.job === '교사' && !n.filled);
    if (k) {
      k.name = IRON_KNIGHT;
      k.gender = 'M';
    }
  }
  for (const n of G.npcs) syncFighterBody(n);
  P.facing = pd.facing ?? [0, 1];
  P.canWater = pd.canWater ?? 0;
  P.inv = pd.inv ?? startingInventory();
  for (const it of P.inv) if (it.id === 'log') it.id = 'logOak'; // 나무 종류가 나뉘기 전의 통나무
  for (const it of P.inv) if (it.id === 'krakenInk') it.id = 'sharkTooth'; // 여름 약 재료가 큰문어 먹물주머니이던 판 (2026-12-27)
  if (P.notes) P.notes = P.notes.map(renameOldNote); // 용어를 바꾸기 전 수첩 줄
  const OLD_HOTBAR = 4; // 아이템 줄이 8칸이 되기 전의 도구 칸 수
  // 아이템 줄이 8칸이 되기 전 판(도구 4칸 + 가방, 유물 칸은 P.bar 4칸): 가방 앞에 빈 칸 6개를 끼워 넣고,
  // 끼워 두었던 유물을 그 5~8칸에 그대로 놓는다. 손에 든 칸 번호(0~3 도구, 4~7 유물)도 그대로 맞는다.
  // 유물 칸이 생기기 전 판(P.bar도 없음)은 가진 유물을 앞에서부터 끼운다
  if (pd.invLayout === 2) {
    // 아이템 줄이 8칸이던 판: 8번 칸 뒤에 빈 칸 2개를 끼운다. 가방 물건은 순서 그대로 밀리고 손에 든 칸 번호는 맞는다
    while (P.inv.length < 8) P.inv.push({ id: '', n: 0 });
    P.inv.splice(8, 0, { id: '', n: 0 }, { id: '', n: 0 });
    P.invLayout = INV_LAYOUT;
  } else if (pd.invLayout !== INV_LAYOUT) {
    while (P.inv.length < OLD_HOTBAR) P.inv.push({ id: '', n: 0 });
    P.inv.splice(OLD_HOTBAR, 0, ...Array.from({ length: HOTBAR_SLOTS - OLD_HOTBAR }, () => ({ id: '', n: 0 })));
    const oldBar: (string | null)[] = Array.isArray(pd.bar) ? pd.bar : ownedRelics().slice(0, HOTBAR_SLOTS - OLD_HOTBAR);
    oldBar.slice(0, HOTBAR_SLOTS - OLD_HOTBAR).forEach((id, k) => { if (id && RELICS[id]) P.inv[OLD_HOTBAR + k] = relicMark(id); });
    P.invLayout = INV_LAYOUT;
  }
  delete P.bar;
  padHotbar(P.inv);
  P.hand = Number.isInteger(pd.hand) && pd.hand >= 0 && pd.hand < HOTBAR_SLOTS ? pd.hand : 0;
  P.home = hOf(pd.home)!;
  if (!pd.startTools) giveStartTools();
  P.feeder = pd.feeder != null ? G.npcs.find((n) => n.id === pd.feeder) : null;
  P.body = st.pbody;
  P.maxStamina ??= 100; // 기력이 생기기 전에 저장한 판
  P.stamina ??= P.maxStamina;
  if (typeof P.full !== 'number') P.full = 70; // 배부름이 생기기 전에 저장한 판
  P.breakfastDay ??= -1;
  P.dinnerDay ??= -1;
  P.fullBandLogged ??= undefined;
  P.arm ??= null; // 오른팔이 생기기 전에 저장한 판
  if (P.arm) Reflect.deleteProperty(P.arm, 'hungrySeen'); // 잠시 쓰던 학자 조건
  if (P.arm?.hunger !== undefined) {
    P.full = Math.max(10, Math.min(P.full, 100 - P.arm.hunger));
    delete P.arm.hunger;
    P.hunger = 0;
  }
  clearScholarStory([P.home?.chest, P.home?.hidden, ...G.placedChests].filter((b) => !!b)); // 빼 둔 학자 이야기 (rules/storySwitch.ts)
  clearForestKing(); // 빼 둔 숲의 왕 (rules/storySwitch.ts)
  P.murders ??= 0;
  P.hiddenMurders ??= 0;
  P.bounty ??= 0;
  P.wantedLevel ??= 0;
  P.skeletonKey ??= 0;
  P.endlessCan ??= 0;
  P.soap ??= 0;
  P.rubberBand ??= 0;
  // 의수가 생기기 전 판은 빈 목록, 옛 석궁·대포 의수 판은 쇠뇌 팔·화포 팔 한 점씩으로 옮긴다
  P.limbs = migrateLimbs(P.limbs);
  delete (P as { limb?: unknown }).limb;
  P.fishSkill ??= 0;
  const refund = retireOldGear(P); // 투구·장화·방패·전투 도끼·수리 도구가 있던 판. 갑옷은 몸의 단계가 된다
  formsToGear(); // 온몸 유물이 모양과 장신구를 함께 갖던 판
  swapRetired(); // 게임에서 뺀 장신구를 지닌 판
  platesToTrinkets(); // 유물 갑옷이 있던 판
  forgetWear(); // 모든 장비가 닳던 판
  restMisfits(); // 직업 전용을 가리지 않던 판
  carryOldGrowth(P); // 경험이 없던 판과, 경험이 직업을 가리지 않던 판
  P.knownRecipes ??= []; // 제작법이 생기기 전에 저장한 판
  if (P.carryCorpse !== undefined && !G.corpses.some((c) => c.id === P.carryCorpse && c.carrier === -1)) {
    P.carryCorpse = undefined;
  }
  // 업고 있던 쓰러진 사람이 없거나 이미 일어났으면 내려놓은 것으로 (village/downedHelp.ts)
  if (P.carryDowned !== undefined && !G.npcs.some((n) => n.id === P.carryDowned && n.carriedBy === -1 && (n.body.몸통.hp <= 0 || n.body.머리.hp <= 0))) {
    P.carryDowned = undefined;
  }
  for (const n of G.npcs) if (n.carriedBy === -1 && P.carryDowned !== n.id) n.carriedBy = undefined;

  restoreFieldGear();
  restoreBodies(); // 가방에 있던 옛 저장의 굳은 몸은 발치에 놓는다 (player/bodyCarry.ts)
  wagonTurn(); // 광장 짐수레와 말 우리의 말이 막는 칸을 불러온 세계에 맞춘다
  stableTurn();
  clearBarnLots(); // 새 축사 터에 놓아 둔 상자·작업대는 곁으로 옮긴다
  // 다른 지도 변경 때문에 막힌 칸에 놓인 사람은 가까운 빈 칸으로 옮긴다.
  if (!P.onDeck || !deckUnder(P.x, P.y)) { P.onDeck = undefined; unstick(P); }
  for (const n of G.npcs) unstick(n);
  restoreSchool(st.school);
  ensureEconomyInitialized();
  ensureLifeRecords();
  claimNewHomes();
  rehomeFromGone();
  clearPersonCache();
  clearPortraitCache();
  glowers.length = 0;
  for (const n of G.npcs) {
    const tf = n.transforming;
    if (tf?.wholeBody && tf.until > G.mins) glowers.push({ n, c: MAT_COLOR[plainMat(n.mat)] ?? [200, 200, 200], until: tf.until });
  }
  G.glowKid = G.students.find((n) => n.glow && G.npcs.includes(n)) ?? (st.playerJudgedNow ? P : null);
  G.sel = null;
  resetView(); // 관전에서 따라가던 이는 옛 판의 사람이다
  G.inspected = null;
  G.dead = false;
  closeEnding();
  restoreHallDungeon(); // 회관의 비밀 벽이 열려 있었으면 다시 잇는다 (resetDynamicBuildings가 지웠다)
  linkEternal(); // 이터널 던전의 문을 저장된 대로 잇거나 끊는다 (village/eternal.ts)
  G.lastHour = Math.floor(hourOf());
  if (st.playerLife === undefined) baselinePlayerLife();
  log(`불러왔다. (${dateStr()})`);
  if (refund) log(`[임시] 없어진 장비 값으로 ${refund}닢을 돌려받았다.`);
  render();
}
