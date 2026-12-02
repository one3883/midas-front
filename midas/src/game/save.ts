// 저장과 불러오기 (브라우저 localStorage).
//
// 객체끼리 서로 가리키는 것(사람 → 집)은 JSON으로 그대로 저장할 수 없어서,
// 저장할 때는 번호로 바꾸고(hIdx) 불러올 때 다시 객체로 찾는다(hOf).
// ※ 나중에 CLAUDE.md 계획대로 IndexedDB(Dexie)로 바꿀 자리.

import { CB } from './combat/combat';
import { G, glowers } from './core/state';
import { dateStr, hourOf } from './core/time';
import type { Building, Corpse, Foe, Npc, PendingGrave } from './core/types';
import { abandonedFields, B, VISIT, tile } from './map/map';
import { GRAVE, HOME_FIELD, SOIL } from './map/tiles';
import { CROP_IDS, WHEAT_ID, plantDry, plantKind, plantStage } from './map/crops';
import { crop, decals, farmSoil, graves, type Decal } from './map/traces';
import { startingInventory } from './player/inventory';
import { P, PROLOGUE_NAME } from './player/player';
import { RELIC_FIRST, ownedRelics } from './player/relics';
import { render } from './render/render';
import { clearPersonCache } from './render/sprites';
import { closeEnding } from './ui/endings';
import { log } from './ui/log';
import { makeBody } from './units/body';
import { IRON_KNIGHT } from './units/dialogue';
import { usedNames } from './units/people';
import { rumors, type Rumor } from './village/rumor';

const SAVE_KEY = 'midas-deungjan-v6';

/** 집 → 저장용 번호 ('V' = 장터) */
const hIdx = (h: Building | null | undefined) => (h === VISIT ? 'V' : h ? B.indexOf(h) : null);
/** 저장용 번호 → 집 */
const hOf = (i: number | 'V' | null) => (i === 'V' ? VISIT : i === null ? null : B[i]);

/** G에서 그대로 저장하는 숫자·참거짓 값들 */
const G_KEYS = ['mins', 'tick', 'money', 'pknots', 'pdew', 'stonePrice', 'weather','pillarSkip', 'pillarDead', 'lastCaravan', 'forcedDesperate', 'mysteryEnd', 'eraseDay', 'guardLostDay', 'twDeadDay', 'reportUntil', 'cmDay', 'cmStage', 'nextId', 'lastDeadName', 'glowLoggedDay'] as const;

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
    st.crop = [...crop];
    st.clearedFields = [...abandonedFields.keys()].filter((i) => tile[i] === HOME_FIELD);
    st.farmSoil = [...farmSoil];
    st.plantKind = [...plantKind];
    st.plantStage = [...plantStage];
    st.plantDry = [...plantDry];
    st.graves = [...graves];
    st.decals = [...decals];
    st.houses = B.map((b) => ({ money: b.money, hunger: b.hunger, noStone: b.noStone, coldNights: b.coldNights, lastName: b.lastName }));
    st.npcs = G.npcs.map(ser);
    st.pendingGraves = G.pendingGraves.map((n) => ({ name: n.name, job: n.job, graveDue: n.graveDue }));
    st.foes = G.foes.map((f) => ({ ...f, originHome: hIdx(f.originHome) }));
    st.corpses = G.corpses.map((c) => ({ ...c, home: hIdx(c.home) }));
    st.items = G.items;
    st.rumors = rumors;
    // 플레이어: 위치·몸은 따로 저장
    const p: Record<string, unknown> = {};
    for (const k of Object.keys(P) as (keyof typeof P)[]) if (k !== 'x' && k !== 'y' && k !== 'body') p[k] = P[k];
    p.home = hIdx(P.home);
    p.feeder = P.feeder ? P.feeder.id : null;
    st.P = p;
    st.pbody = P.body;
    st.ids = G.students.map((k) => k.id);
    st.pillar = ser(G.pillar);
    st.heir = ser(G.heir);
    st.culprit = ser(G.culprit);
    st.clues = G.clues;
    localStorage.setItem(SAVE_KEY, JSON.stringify(st));
    log(`저장했다. (${dateStr()})`);
  } catch {
    log('저장하지 못했다. 이 브라우저에서는 저장 공간을 쓸 수 없다.');
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any -- 저장 파일은 모양을 믿고 읽는다 */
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
    st = JSON.parse(localStorage.getItem(SAVE_KEY)!);
  } catch {
    st = null;
  }
  if (!st) {
    log('저장된 기록이 없다.');
    return;
  }
  for (const k of G_KEYS) if (st[k] !== undefined) (G as any)[k] = st[k]; // 새로 생긴 값은 옛 저장에 없다: 기본값을 둔다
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
  (st.houses as Partial<Building>[]).forEach((o, i) => Object.assign(B[i], o));

  const de = (o: any): Npc => ({ ...o, home: hOf(o.home), path: [], plan: null, anchor: null, key: null });
  G.npcs = (st.npcs as any[]).map(de);
  G.pillar = G.npcs.find((n) => n.id === st.pillar.id) || de(st.pillar);
  // 기둥 손자와 범인: 이미 죽었거나 떠났으면 세계 밖의 껍데기로 둔다
  G.heir = G.npcs.find((n) => n.id === st.heir.id) || de(st.heir);
  G.culprit = G.npcs.find((n) => n.id === st.culprit.id) || de(st.culprit);
  G.clues = [...(st.clues as string[])];
  // 같은 반 아이: 이미 떠난 아이는 빈 껍데기로 채운다
  const byId_ = (id: number) => G.npcs.find((n) => n.id === id) || ({ id, leaving: false, body: makeBody() } as unknown as Npc);
  G.students = (st.ids as number[]).map(byId_);
  for (const student of G.students) {
    if (student.job === '아이') student.job = '학생';
  }
  // ※ 시제품 그대로 경비대장(G.captain)은 다시 연결하지 않는다. 불러온 뒤엔 체포가 일어나지 않는 버그가 있다
  G.pendingGraves = st.pendingGraves as PendingGrave[];
  G.foes = (st.foes as any[]).map((f) => ({ ...f, originHome: hOf(f.originHome) }) as Foe);
  G.corpses = ((st.corpses ?? []) as any[]).map((c) => ({ ...c, home: hOf(c.home) }) as Corpse); // 시체가 생기기 전에 저장한 판은 빈 목록
  G.items = st.items;
  rumors.length = 0;
  rumors.push(...(st.rumors as Rumor[]));
  const pd = st.P;
  for (const k of Object.keys(pd)) if (k !== 'home' && k !== 'feeder') (P as any)[k] = pd[k];
  P.story = pd.story;
  if (P.story && P.story !== 'free' && P.story !== 'ch1') P.name = PROLOGUE_NAME;
  // 프롤로그 담임은 늘 "철의 기사" (이름을 고정하기 전에 저장한 판도 고친다)
  if (P.story && P.story !== 'free') {
    const k = G.npcs.find((n) => n.job === '교사');
    if (k) k.name = IRON_KNIGHT;
  }
  P.facing = pd.facing ?? [0, 1];
  P.canWater = pd.canWater ?? 0;
  P.inv = pd.inv ?? startingInventory();
  // 유물 칸이 생기기 전에 저장한 판: 가진 유물을 빈 칸부터 끼운다
  P.bar = Array.isArray(pd.bar) ? pd.bar : [null, null, null, null];
  if (!Array.isArray(pd.bar)) for (const id of ownedRelics()) if (P.bar.includes(null)) P.bar[P.bar.indexOf(null)] = id;
  const handOk = Number.isInteger(pd.hand) && pd.hand >= 0 && (pd.hand < RELIC_FIRST ? pd.hand < P.inv.length : !!P.bar[pd.hand - RELIC_FIRST]);
  P.hand = handOk ? pd.hand : 0;
  P.home = hOf(pd.home)!;
  P.feeder = pd.feeder != null ? G.npcs.find((n) => n.id === pd.feeder) : null;
  Object.assign(P.body, st.pbody);
  P.maxStamina ??= 100; // 기력이 생기기 전에 저장한 판
  P.stamina ??= P.maxStamina;
  P.arm ??= null; // 오른팔이 생기기 전에 저장한 판

  clearPersonCache();
  glowers.length = 0;
  G.glowKid = null;
  G.sel = null;
  G.inspected = null;
  G.dead = false;
  closeEnding();
  G.lastHour = Math.floor(hourOf());
  log(`불러왔다. (${dateStr()})`);
  render();
}
