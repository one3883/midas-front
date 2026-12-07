// 저장과 불러오기 (브라우저 localStorage).
//
// 객체끼리 서로 가리키는 것(사람 → 집)은 JSON으로 그대로 저장할 수 없어서,
// 저장할 때는 번호로 바꾸고(hIdx) 불러올 때 다시 객체로 찾는다(hOf).
// ※ 나중에 CLAUDE.md 계획대로 IndexedDB(Dexie)로 바꿀 자리.

import { CB } from './combat/combat';
import { G, glowers } from './core/state';
import { dateStr, hourOf } from './core/time';
import type { Building, Corpse, Foe, Npc, PendingGrave, Pos, Traits } from './core/types';
import { abandonedFields, B, fieldT, homePlot, I, offset, pass, resetDynamicBuildings, VISIT, W, H, tile } from './map/map';
import { resetDynamicFurniture } from './map/furniture';
import { applyBuiltHouse } from './village/construction';
import { applyBarnBuilding, initLivestock, rebuildOldBarns } from './village/livestock';
import { GRAVE, HOME_FIELD, SOIL } from './map/tiles';
import { CROP_IDS, WHEAT_ID, plantDry, plantKind, plantStage } from './map/crops';
import { crop, decals, farmSoil, fieldOwner, graves, type Decal } from './map/traces';
import { startingInventory } from './player/inventory';
import { P, PROLOGUE_NAME } from './player/player';
import { RELIC_FIRST, ownedRelics } from './player/relics';
import { renameOldNote, restoreSchool, saveSchool } from './prologue/ch3';
import { render } from './render/render';
import { clearPersonCache } from './render/sprites';
import { closeEnding } from './ui/endings';
import { clearPortraitCache } from './ui/portrait';
import { log } from './ui/log';
import { makeBody } from './units/body';
import { IRON_KNIGHT } from './units/dialogue';
import { spawnWildlife } from './units/foes';
import { spawnLakeLife } from './units/lakeLife';
import { addFisherFamily, addShopFamily, dress, inferGender, syncFighterBody, usedNames } from './units/people';
import { ensureEconomyInitialized } from './village/farmEconomy';
import { ensureLifeRecords } from './village/lifeStories';
import { ensureMysteryState, onMysteryCombatResolved } from './village/mystery';
import { mysteryCombatHook } from './combat/pacify';
import { wireRoadsideHooks } from './village/roadside';
import { rumors, type Rumor } from './village/rumor';

// v8: 건물 45채를 남쪽 중앙 생활권으로 옮겼다(scripts/compact-village.mjs). 좌표가 달라진 v7 저장은 읽지 않는다
const SAVE_KEY = 'midas-deungjan-v8';
const OLD_SAVE_KEY = 'midas-deungjan-v6';

/** 집 → 저장용 번호 ('V' = 장터) */
const hIdx = (h: Building | null | undefined) => (h === VISIT ? 'V' : h ? B.indexOf(h) : null);
/** 저장용 번호 → 집 */
const hOf = (i: number | 'V' | null) => (i === 'V' ? VISIT : i === null ? null : B[i]);

/** G에서 그대로 저장하는 숫자·참거짓 값들 */
const G_KEYS = ['mins', 'tick', 'money', 'pknots', 'pdew', 'stonePrice', 'weather', 'lastTax', 'lastHunt', 'pillarSkip', 'pillarDead', 'lastCaravan', 'forcedDesperate', 'mysteryEnd', 'eraseDay', 'guardLostDay', 'twDeadDay', 'crematorUntil', 'reportUntil', 'cmDay', 'cmStage', 'nextId', 'nextSiteId', 'constructions', 'barns', 'animals', 'nextAnimalId', 'lastDeadName', 'glowLoggedDay', 'nextLaborId', 'econInit', 'lastCrisisDay', 'lastMoodDay', 'nextSecretId', 'rumorFeed', 'nextRumorId', 'smuggleFavor', 'confidants', 'confidantStart', 'careDay', 'careGives', 'lastRemarkMins', 'lastRoadEncounterMins', 'lastRoadEncounterKind', 'lastRoadVisitorDay', 'lastRoadTraceMins', 'recent', 'introVisitorDone', 'chronicle', 'nextChronicleId'] as const;

export function saveGame() {
  if (G.monthRun || G.paused) {
    log('지금은 저장할 수 없다.');
    return;
  }
  try {
    // NPC 저장: 집은 번호로, 길·계획은 불러올 때 새로 정하므로 버린다
    const ser = (n: Npc) => {
      const o: Record<string, unknown> = { ...n };
      o.home = hIdx(n.home);
      delete o.path;
      delete o.plan;
      delete o.pastime; // 같은 날·같은 칸이면 불러온 뒤에도 같은 답이 다시 나온다
      delete o.anchor;
      return o;
    };
    const st: Record<string, unknown> = {};
    for (const k of G_KEYS) st[k] = G[k];
    st.px = P.x;
    st.py = P.y;
    st.used = [...usedNames];
    st.shopFamily = true; // 잡화점 식구가 있는 판. 없으면 불러올 때 채워 넣는다
    st.fisherFamily = true; // 낚시꾼 가족이 있는 판
    st.crop = [...crop];
    st.clearedFields = [...abandonedFields.keys()].filter((i) => tile[i] === HOME_FIELD);
    st.farmSoil = [...farmSoil];
    st.plantKind = [...plantKind];
    st.plantStage = [...plantStage];
    st.plantDry = [...plantDry];
    st.graves = [...graves];
    st.decals = [...decals];
    st.houses = B.map((b) => ({
      money: b.money, hunger: b.hunger, noStone: b.noStone, coldNights: b.coldNights, lastName: b.lastName,
      householdLabel: b.householdLabel,
      tier: b.tier,
      livestock: b.livestock ? { ...b.livestock } : undefined,
      pantry: b.pantry ? { ...b.pantry } : undefined,
      seeds: b.seeds ? { ...b.seeds } : undefined,
      forSale: b.forSale ? { ...b.forSale } : undefined,
      goods: b.goods ? { ...b.goods } : undefined,
      fromPlayer: b.fromPlayer ? { ...b.fromPlayer } : undefined,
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
    st.shortage = { ...G.shortage };
    st.crisis = G.crisis ? { ...G.crisis, goods: [...G.crisis.goods] } : null;
    st.artisanMood = G.artisanMood ? { ...G.artisanMood } : null;
    st.craftedRelics = { ...G.craftedRelics };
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
    st.heir = ser(G.heir);
    st.culprit = ser(G.culprit);
    st.clues = G.clues;
    st.mystery = G.mystery ? { ...G.mystery, suspectIds: [...G.mystery.suspectIds] } : null;
    localStorage.setItem(SAVE_KEY, JSON.stringify(st));
    log(`저장했다. (${dateStr()})`);
  } catch {
    log('저장하지 못했다. 이 브라우저에서는 저장 공간을 쓸 수 없다.');
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any -- 저장 파일은 모양을 믿고 읽는다 */
function migrateVillage(st: any) {
  if (st.crop?.length === W * H) return;
  const doors: Pos[] = [[31,21],[17,14],[16,28],[46,28],[24,12],[34,11],[11,20],[17,20],
    [22,29],[27,30],[35,30],[40,22],[46,22],[39,35],[20,47],[42,15]];
  function move(x: number, y: number): Pos {
    let nearest = 0;
    doors.forEach(([dx,dy], i) => {
      if (Math.hypot(x-dx,y-dy) < Math.hypot(x-doors[nearest][0],y-doors[nearest][1])) nearest = i;
    });
    const dest = nearest === 15 ? VISIT.door : B[nearest].door;
    const [ox,oy] = doors[nearest];
    const target = offset(dest, x-ox, nearest === 2 || nearest === 3 ? oy-y : y-oy);
    return pass(...target) ? target : [...dest];
  }
  [st.px,st.py] = move(st.px,st.py);
  const entities = [...st.npcs,...(st.students ?? []),st.captain,st.pillar,st.heir,st.culprit,
    ...st.foes,...(st.corpses ?? []),...st.items,...(st.school?.seats ?? [])];
  for (const o of entities) {
    if (!o) continue;
    [o.x,o.y] = move(o.x,o.y);
    if (o.dest) o.dest = move(o.dest[0],o.dest[1]);
    if (o.anchor) o.anchor = move(o.anchor[0],o.anchor[1]);
    if (o.path) o.path = [];
  }
  if (st.school) st.school.savedP = move(st.school.savedP[0],st.school.savedP[1]);
  const farmCells = new Map<number,number>();
  for (let y=0;y<3;y++) for(let x=0;x<4;x++) farmCells.set((32+y)*64+26+x, I(...offset(homePlot,x,y)));
  const debris = [...abandonedFields.keys()];
  let next = 0;
  for (const [left,top,width] of [[24,44,6],[33,47,5]]) {
    for (let y=0;y<4;y++) for(let x=0;x<width;x++) farmCells.set((top+y)*64+left+x,debris[next++]);
  }
  for (const key of ['plantKind','plantStage','plantDry','wheatStage','farmSoil']) {
    if (!st[key]) continue;
    const values = new Int16Array(W * H);
    for (const [from,to] of farmCells) values[to] = st[key][from] ?? 0;
    st[key] = values;
  }
  st.clearedFields = (st.clearedFields ?? []).map((i: number) => farmCells.get(i));
  const growth = crop.slice();
  let n = 0;
  for (const value of st.crop) if (value && n < fieldT.length) growth[I(...fieldT[n++])] = value;
  st.crop = growth;
  const mapped = (i: number) => I(...move(i % 64, Math.floor(i / 64)));
  st.decals = st.decals.map(([i,d]: [number,Decal]) => [mapped(i),d]);
  const occupied = new Set<number>();
  st.graves = st.graves.map(([i,name]: [number,string]) => {
    let j = mapped(i);
    while (tile[j] !== SOIL || occupied.has(j)) j = (j + 1) % tile.length;
    occupied.add(j);
    return [j,name];
  });
}

export function loadGame() {
  if (G.monthRun) {
    log('한 달을 보내는 중에는 불러올 수 없다.');
    return;
  }
  if (CB) {
    log('전투 중에는 불러올 수 없다.');
    return;
  }
  let st: any;
  try {
    const current = localStorage.getItem(SAVE_KEY);
    st = JSON.parse(current ?? localStorage.getItem(OLD_SAVE_KEY)!);
    if (!current && st) migrateVillage(st);
  } catch {
    st = null;
  }
  if (!st) {
    log('저장된 기록이 없다.');
    return;
  }
  G.cmDay = -1;
  G.cmStage = 0;
  G.lastTax = G.lastHunt = G.lastCrisisDay = G.lastMoodDay = -99;
  G.nextSecretId = 1;
  G.rumorFeed = [];
  G.chronicle = []; // 옛 저장에는 없다
  G.nextChronicleId = 1;
  G.nextRumorId = 1;
  G.smuggleFavor = 0;
  G.confidants = []; // 옛 저장에는 없다: 다음 자정에 그때의 인연으로 고른다
  G.confidantStart = -1;
  G.careDay = -1; // NPC가 먼저 챙겨 주기 (village/npcCare.ts). 옛 저장에는 없다
  G.careGives = 0;
  G.lastRemarkMins = -9999;
  G.lastRoadEncounterMins = -9999;
  G.lastRoadEncounterKind = '';
  G.lastRoadVisitorDay = -99;
  G.lastRoadTraceMins = -9999;
  G.recent = []; // 옛 저장에는 없다
  G.introVisitorDone = false; // 옛 저장에는 없다
  G.econInit = false;
  G.shortage = st.shortage ? { ...st.shortage } : {};
  G.crisis = st.crisis ? { ...st.crisis, goods: [...(st.crisis.goods ?? [])] } : null;
  G.artisanMood = st.artisanMood ? { ...st.artisanMood } : null;
  G.craftedRelics = st.craftedRelics ? { ...st.craftedRelics } : {};
  G.secrets = Array.isArray(st.secrets) ? st.secrets.map((s: any) => ({ ...s, clues: [...(s.clues ?? [])], feedPos: Array.isArray(s.feedPos) ? [s.feedPos[0], s.feedPos[1]] : undefined })) : [];
  G.doorHp = st.doorHp ? { ...st.doorHp } : {};
  G.laborJobs = [];
  G.nextLaborId = 1;
  G.econStats = { harvested: 0, consumedMeals: 0, marketSold: 0, laborPaid: 0, craftedGoods: 0, tradedGoods: 0, servicePaid: 0, exported: 0, taxCollected: 0, stipendPaid: 0 };
  for (const k of G_KEYS) if (st[k] !== undefined) (G as any)[k] = st[k]; // 새로 생긴 값은 옛 저장에 없다: 기본값을 둔다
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
  for (const [i] of graves) tile[i] = SOIL;
  graves.clear();
  const cleared = new Set<number>(st.clearedFields ?? []);
  for (const [i, kind] of abandonedFields) tile[i] = cleared.has(i) ? HOME_FIELD : kind;
  for (const [i, nm] of st.graves as [number, string][]) {
    graves.set(i, nm);
    tile[i] = GRAVE;
  }
  decals.clear();
  for (const [i, d] of st.decals as [number, Decal][]) decals.set(i, d);
  resetDynamicBuildings();
  resetDynamicFurniture();
  G.constructions = Array.isArray(st.constructions) ? (st.constructions as any[]).map((s) => ({ ...s, settlerIds: [...(s.settlerIds ?? [])] })) : [];
  G.nextSiteId ??= G.constructions.reduce((m, s) => Math.max(m, s.id + 1), 1);
  G.barns = Array.isArray(st.barns) ? (st.barns as any[]).map((b) => ({ ...b })) : [];
  G.animals = Array.isArray(st.animals) ? (st.animals as any[]).map((a) => ({ ...a })) : [];
  G.nextAnimalId ??= G.animals.reduce((m, a) => Math.max(m, a.id + 1), 1);
  // 새로 지은 집과 축사를 처음 세운 순서(B 인덱스) 그대로 다시 세워야 집 번호가 어긋나지 않는다
  const oldBarns = G.barns.filter((b) => b.bid === undefined); // 옛 저장의 울타리 우리 → 아래에서 축사로 새로 세운다
  G.barns = G.barns.filter((b) => b.bid !== undefined);
  const rebuild = [
    ...G.constructions.filter((s) => s.status === 'done').map((s) => ({ at: s.houseIdx ?? Infinity, run: () => applyBuiltHouse(s) })),
    ...G.barns.map((b) => ({ at: b.bid!, run: () => { b.bid = undefined; applyBarnBuilding(b); } })),
  ].sort((a, b) => a.at - b.at);
  for (const r of rebuild) r.run();
  for (const b of B) {
    b.householdLabel = undefined;
    b.tier = undefined;
    b.livestock = undefined;
    b.pantry = undefined;
    b.seeds = undefined;
    b.forSale = undefined;
    b.goods = undefined;
    b.fromPlayer = undefined;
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
  }
  (st.houses as Partial<Building>[]).forEach((o, i) => {
    if (!B[i]) return;
    Object.assign(B[i], o);
    if (o.householdLabel === '기둥 일가 빈집') B[i].householdLabel = '현자 일가 빈집';
    if (o.chest) B[i].chest = { money: o.chest.money ?? 0, items: { ...(o.chest.items ?? {}) } };
    if (o.hidden) B[i].hidden = { money: o.hidden.money ?? 0, items: { ...(o.hidden.items ?? {}) } };
    if (o.robbedLog) B[i].robbedLog = o.robbedLog.map((e) => ({ ...e }));
  });
  if (oldBarns.length) rebuildOldBarns();
  else if (!G.barns.length) initLivestock();
  fieldOwner.fill(-1);
  if (Array.isArray(st.fieldOwner)) {
    for (const [ti, oi] of st.fieldOwner as [number, number][]) fieldOwner[ti] = oi;
  }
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
  // 잡화점 식구가 생기기 전에 저장한 판이나 수레 공방 상인만 교대하던 판을 불러오면 세 식구를 채워 넣는다
  const shiftedMerchants = G.npcs.filter((n) => n.job === '상인' && n.shift);
  for (const m of shiftedMerchants) delete m.shift;
  if (!st.shopFamily || (shiftedMerchants.length > 0 && !G.npcs.some((n) => n.job.startsWith('잡화점')))) {
    for (const n of addShopFamily()) dress(n);
  }
  if (!st.fisherFamily && !G.npcs.some((n) => n.job === '낚시꾼')) {
    for (const n of addFisherFamily()) dress(n);
  }
  const residents = new Map(G.npcs.map((n) => [n.id, n]));
  const restoreRole = (record: any): Npc => residents.get(record.id) ?? de(record);
  G.pillar = restoreRole(st.pillar);
  G.heir = restoreRole(st.heir);
  G.culprit = restoreRole(st.culprit);
  // 옛 저장에서 마을을 떠난 대장은 마을 밖에 둔다.
  G.captain = st.captain ? restoreRole(st.captain)
    : G.npcs.find((n) => n.job === '경비대장') ?? null;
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
  G.pendingGraves = st.pendingGraves as PendingGrave[];
  G.foes = (st.foes as any[]).map((f) => ({ ...f, originHome: hOf(f.originHome) }) as Foe);
  if (!G.foes.some((f) => ['bear', 'snake', 'moose', 'fox', 'badger', 'squirrel'].includes(f.kind))) {
    spawnWildlife(true);
  }
  if (!G.foes.some((f) => f.aquatic)) spawnLakeLife(true); // 호수 생물이 생기기 전에 저장한 판
  G.corpses = ((st.corpses ?? []) as any[]).map((c) => ({ ...c, home: hOf(c.home) }) as Corpse); // 시체가 생기기 전에 저장한 판은 빈 목록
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
    const k = G.npcs.find((n) => n.job === '교사');
    if (k) {
      k.name = IRON_KNIGHT;
      k.gender = 'M';
    }
  }
  for (const n of G.npcs) syncFighterBody(n);
  P.facing = pd.facing ?? [0, 1];
  P.canWater = pd.canWater ?? 0;
  P.inv = pd.inv ?? startingInventory();
  if (P.notes) P.notes = P.notes.map(renameOldNote); // 용어를 바꾸기 전 수첩 줄
  // 유물 칸이 생기기 전에 저장한 판: 가진 유물을 빈 칸부터 끼운다
  P.bar = Array.isArray(pd.bar) ? pd.bar : [null, null, null, null];
  if (!Array.isArray(pd.bar)) for (const id of ownedRelics()) if (P.bar.includes(null)) P.bar[P.bar.indexOf(null)] = id;
  const handOk = Number.isInteger(pd.hand) && pd.hand >= 0 && (pd.hand < RELIC_FIRST ? pd.hand < P.inv.length : !!P.bar[pd.hand - RELIC_FIRST]);
  P.hand = handOk ? pd.hand : 0;
  P.home = hOf(pd.home)!;
  P.feeder = pd.feeder != null ? G.npcs.find((n) => n.id === pd.feeder) : null;
  P.body = st.pbody;
  P.maxStamina ??= 100; // 기력이 생기기 전에 저장한 판
  P.stamina ??= P.maxStamina;
  if (typeof P.full !== 'number') P.full = 70; // 배부름이 생기기 전에 저장한 판
  P.breakfastDay ??= -1;
  P.dinnerDay ??= -1;
  P.fullBandLogged ??= undefined;
  P.arm ??= null; // 오른팔이 생기기 전에 저장한 판
  P.murders ??= 0;
  P.hiddenMurders ??= 0;
  P.bounty ??= 0;
  P.wantedLevel ??= 0;
  P.skeletonKey ??= 0;
  P.soap ??= 0;
  P.rubberBand ??= 0;
  P.fishSkill ??= 0;
  if (P.carryCorpse !== undefined && !G.corpses.some((c) => c.id === P.carryCorpse && c.carrier === -1)) {
    P.carryCorpse = undefined;
  }

  restoreSchool(st.school);
  ensureEconomyInitialized();
  ensureLifeRecords();
  clearPersonCache();
  clearPortraitCache();
  glowers.length = 0;
  G.glowKid = G.students.find((n) => n.glow && G.npcs.includes(n)) ?? (st.playerJudgedNow ? P : null);
  G.sel = null;
  G.inspected = null;
  G.dead = false;
  closeEnding();
  G.lastHour = Math.floor(hourOf());
  log(`불러왔다. (${dateStr()})`);
  render();
}
