// 주인공 집 안의 곳간·궤짝·숨긴 자리 메뉴 (player/actions.ts talk()에서 부른다).

import { rememberPlayerTheft } from '../village/playerGrudge';
import { J } from '../core/korean';
import { chance } from '../core/random';
import { G } from '../core/state';
import type { Building, ChoiceOption } from '../core/types';
import { B, bidA, I, indoor, lordH } from '../map/map';
import { cheb } from '../map/path';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { canSee } from '../units/awareness';
import { family, who } from '../units/people';
import { addBond } from '../units/relations';
import { addHouseLog, addStock, dailyMealsOf, ensureHouseFields, pantryMealsOf } from '../village/farmEconomy';
import { noteMinorCrime } from '../village/federation';
import { DRAWER_KINDS, HIDDEN_ITEM_CAP, drawerKinds, drawerRefuses, foodInfoOf, hasHouseSafe, houseSpots, lockDesc } from '../village/storage';
import { BAG_FULL_MSG, ITEM_NAMES, countItem, hasRoom, removeItem } from './inventory';
import { P } from './player';
import { tieredName } from '../rules/tools';
import { receive } from './pickup';

export interface StorageHit {
  home: Building;
  isOwn: boolean;
  nearPantry: boolean;
  nearChest: boolean;
}

/** 지금 주인공이 자기 집 곳간/궤짝, 또는 남의 집 금고(궤짝) 1칸 안에 서 있는가 */
export function nearAnyStorage(): StorageHit | null {
  if (!indoor(P.x, P.y)) return null;
  const bid = bidA[I(P.x, P.y)];
  const h = bid >= 0 ? B[bid] : null;
  if (!h) return null;
  const spots = houseSpots(h);
  const nearChest = cheb(P, { x: spots.chest[0], y: spots.chest[1] }) <= 1;
  if (h === P.home) {
    const nearPantry = cheb(P, { x: spots.pantry[0], y: spots.pantry[1] }) <= 1;
    if (!nearPantry && !nearChest) return null;
    return { home: h, isOwn: true, nearPantry, nearChest };
  }
  if (!hasHouseSafe(h) || !nearChest) return null;
  return { home: h, isOwn: false, nearPantry: false, nearChest: true };
}

/** 지금 주인공이 자기 집 곳간이나 궤짝 위·곁(1칸)에 서 있는가 */
export function nearHomeStorage(): { nearPantry: boolean; nearChest: boolean } | null {
  const hit = nearAnyStorage();
  if (!hit || !hit.isOwn) return null;
  return { nearPantry: hit.nearPantry, nearChest: hit.nearChest };
}

function ensureChest(h: Building) {
  ensureHouseFields(h);
  h.chest ??= { money: 0, items: {} };
  h.hidden ??= { money: 0, items: {} };
  return { chest: h.chest, hidden: h.hidden };
}

export function totalCount(items: Record<string, number>): number {
  return Object.values(items).reduce((s, n) => s + (n > 0 ? n : 0), 0);
}

export function stockSummary(items: Record<string, number>): string {
  const entries = Object.entries(items).filter(([, n]) => n > 0);
  if (!entries.length) return '없음';
  return entries.map(([id, n]) => `${ITEM_NAMES[id] ?? id} ×${n}`).join(', ');
}

function openPutPantry(h: Building, nearChest: boolean) {
  ensureHouseFields(h);
  const foods = P.inv.filter((s) => s.n > 0 && foodInfoOf(s.id));
  const opts: ChoiceOption[] = foods.map((s) => {
    const info = foodInfoOf(s.id)!;
    return {
      label: `${info.name} 1${info.unit} 넣는다 (가진 것 ${s.n})`,
      fn: () => {
        if (!removeItem(P.inv, s.id, 1)) return;
        if (info.isGood) addStock(h.goods!, s.id, 1);
        else addStock(h.pantry!, s.id, 1);
        for (const m of family(h)) addBond(m, 2);
        log(`집 곳간에 ${J(`${info.name} 1${info.unit}`, '을', '를')} 두었다. 식구들과 함께 먹을 수 있다.`);
        openPutPantry(h, nearChest);
      },
    };
  });
  opts.push({ label: '뒤로', fn: () => openPantryMenu(h, nearChest) });
  choose(foods.length ? '곳간에 넣을 먹을 것을 고른다.' : '가방에 넣을 먹을 것이 없다.', opts, '나레이션');
}

function openTakePantry(h: Building, nearChest: boolean) {
  ensureHouseFields(h);
  const stockEntries: { id: string; n: number; info: NonNullable<ReturnType<typeof foodInfoOf>> }[] = [];
  for (const [id, n] of Object.entries(h.goods ?? {})) {
    const info = foodInfoOf(id);
    if (n > 0 && info) stockEntries.push({ id, n, info });
  }
  for (const [id, n] of Object.entries(h.pantry ?? {})) {
    const info = foodInfoOf(id);
    if (n > 0 && info) stockEntries.push({ id, n, info });
  }
  const opts: ChoiceOption[] = stockEntries.map(({ id, n, info }) => ({
    label: `${info.name} 1${info.unit} 꺼낸다 (곳간 ${n})`,
    disabled: !hasRoom(P.inv, id),
    fn: () => {
      if (!hasRoom(P.inv, id)) return log(BAG_FULL_MSG);
      if (info.isGood) addStock(h.goods!, id, -1);
      else addStock(h.pantry!, id, -1);
      receive(id, 1);
      const fam = family(h);
      for (const m of fam) addBond(m, -3);
      log(`집 곳간에서 ${J(`${info.name} 1${info.unit}`, '을', '를')} 꺼내 소지품에 넣었다.`);
      if (fam.length > 0 && (h.hunger >= 1 || pantryMealsOf(h) < dailyMealsOf(h))) {
        log('곳간에서 식구 몫을 꺼내 가 오늘 저녁이 빠듯하다.');
      }
      openTakePantry(h, nearChest);
    },
  }));
  opts.push({ label: '뒤로', fn: () => openPantryMenu(h, nearChest) });
  choose(stockEntries.length ? '곳간에서 꺼낼 먹을 것을 고른다. 식구 몫이 줄어든다.' : '곳간에 먹을 것이 비어 있다.', opts, '나레이션');
}

function openPantryMenu(h: Building, nearChest: boolean) {
  ensureHouseFields(h);
  const foodList: string[] = [];
  for (const [id, n] of Object.entries(h.goods ?? {})) {
    const info = foodInfoOf(id);
    if (n > 0 && info) foodList.push(`${info.name} ×${n}`);
  }
  for (const [id, n] of Object.entries(h.pantry ?? {})) {
    const info = foodInfoOf(id);
    if (n > 0 && info) foodList.push(`${info.name} ×${n}`);
  }
  const opts: ChoiceOption[] = [
    { label: '먹을 것을 넣는다', fn: () => openPutPantry(h, nearChest) },
    { label: '먹을 것을 꺼낸다', fn: () => openTakePantry(h, nearChest) },
  ];
  if (nearChest) opts.push({ label: `${J(DRAWER, '을', '를')} 본다`, fn: () => openChestMenu(h, true) });
  opts.push({ label: '그만둔다', fn: () => {} });
  choose(`집 곳간이다. 식구들의 저녁상이 여기서 나온다. 남은 먹을 것: ${foodList.length ? foodList.join(', ') : '없음'}.`, opts, '나레이션');
}

type Box = { money: number; items: Record<string, number> };

/** 주인공 집 궤짝은 화면에서 서랍이라 부른다(이 메뉴는 주인공 집에서만 열린다). 남의 집 금고는 그대로 궤짝이다 */
const DRAWER = '서랍';
/** 서랍에 새 종류를 더 넣지 못할 때 (village/storage.ts DRAWER_KINDS) */
export const DRAWER_FULL_MSG = `${DRAWER}에는 물건을 ${DRAWER_KINDS}가지까지만 넣는다. 이미 든 것과 같은 물건은 더 넣을 수 있다.`;

/** 보관함(궤짝·숨긴 자리·놓은 상자)에 돈과 물건을 하나씩 넣는 메뉴. back은 '뒤로'를 눌렀을 때, full(id)이 참이면 그 물건을 더 못 넣는다 */
export function openBoxPut(box: Box, title: string, verb: string, back: () => void, full: (id: string) => boolean = () => false, capNote = () => '') {
  const again = () => openBoxPut(box, title, verb, back, full, capNote);
  const opts: ChoiceOption[] = [
    {
      label: `5닢 ${verb} (지갑 ${G.money}닢)`,
      disabled: G.money < 5,
      fn: () => {
        G.money -= 5;
        box.money += 5;
        log(`${title}에 5닢을 두었다.`);
        again();
      },
    },
    {
      label: `가진 돈 전부 ${verb} (${G.money}닢)`,
      disabled: G.money <= 0,
      fn: () => {
        const amt = G.money;
        G.money = 0;
        box.money += amt;
        log(`${title}에 ${amt}닢을 두었다.`);
        again();
      },
    },
  ];
  for (const s of P.inv) {
    if (s.n <= 0) continue;
    const nm = tieredName(P, s.id);
    opts.push({
      label: `${nm} 1개 ${verb} (가진 것 ${s.n})`,
      disabled: full(s.id),
      fn: () => {
        if (full(s.id) || !removeItem(P.inv, s.id, 1)) return;
        addStock(box.items, s.id, 1);
        log(`${title}에 ${J(nm, '을', '를')} 하나 두었다.`);
        again();
      },
    });
  }
  opts.push({ label: '뒤로', fn: back });
  choose(`${title}에 무엇을 둘까?${capNote()}`, opts, '나레이션');
}

/** 보관함에서 돈과 물건을 하나씩 꺼내는 메뉴 */
export function openBoxTake(box: Box, title: string, back: () => void) {
  const again = () => openBoxTake(box, title, back);
  const opts: ChoiceOption[] = [
    {
      label: `5닢 꺼내기 (보관 ${box.money}닢)`,
      disabled: box.money < 5,
      fn: () => {
        box.money -= 5;
        G.money += 5;
        log(`${title}에서 5닢을 꺼냈다.`);
        again();
      },
    },
    {
      label: `돈 전부 꺼내기 (${box.money}닢)`,
      disabled: box.money <= 0,
      fn: () => {
        const amt = box.money;
        box.money = 0;
        G.money += amt;
        log(`${title}에서 ${amt}닢을 꺼냈다.`);
        again();
      },
    },
  ];
  for (const [id, n] of Object.entries(box.items)) {
    if (n <= 0) continue;
    const nm = ITEM_NAMES[id] ?? id;
    opts.push({
      label: `${nm} 1개 꺼내기 (보관 ${n})`,
      disabled: !hasRoom(P.inv, id),
      fn: () => {
        if (!hasRoom(P.inv, id)) return log(BAG_FULL_MSG);
        addStock(box.items, id, -1);
        receive(id, 1);
        log(`${title}에서 ${J(nm, '을', '를')} 하나 꺼냈다.`);
        again();
      },
    });
  }
  opts.push({ label: '뒤로', fn: back });
  choose(`${title}에서 무엇을 꺼낼까?`, opts, '나레이션');
}

function openChestPut(h: Building, target: 'chest' | 'hidden', nearPantry: boolean) {
  const { chest, hidden } = ensureChest(h);
  const hide = target === 'hidden';
  openBoxPut(
    hide ? hidden : chest,
    hide ? '숨긴 자리' : DRAWER,
    hide ? '숨기기' : '넣기',
    () => openChestMenu(h, nearPantry),
    (id) => (hide ? totalCount(hidden.items) >= HIDDEN_ITEM_CAP : drawerRefuses(chest.items, id)),
    () => (hide ? ` (물건 ${totalCount(hidden.items)}/${HIDDEN_ITEM_CAP})`
      : ` (${drawerKinds(chest.items)}/${DRAWER_KINDS}가지)` + (drawerKinds(chest.items) >= DRAWER_KINDS ? `\n${DRAWER_FULL_MSG}` : '')),
  );
}

function openChestTake(h: Building, target: 'chest' | 'hidden', nearPantry: boolean) {
  const { chest, hidden } = ensureChest(h);
  openBoxTake(target === 'chest' ? chest : hidden, target === 'chest' ? DRAWER : '숨긴 자리', () => openChestMenu(h, nearPantry));
}

function openChestMenu(h: Building, nearPantry: boolean) {
  const { chest, hidden } = ensureChest(h);
  const opts: ChoiceOption[] = [
    { label: '넣는다', fn: () => openChestPut(h, 'chest', nearPantry) },
    { label: '꺼낸다', fn: () => openChestTake(h, 'chest', nearPantry) },
    { label: `숨긴다 (${totalCount(hidden.items)}/${HIDDEN_ITEM_CAP})`, fn: () => openChestPut(h, 'hidden', nearPantry) },
    { label: '숨긴 것을 꺼낸다', fn: () => openChestTake(h, 'hidden', nearPantry) },
  ];
  if (nearPantry) opts.push({ label: '곳간을 본다', fn: () => openPantryMenu(h, true) });
  opts.push({ label: '그만둔다', fn: () => {} });
  choose(
    `내 몫 ${DRAWER}이다. ${lockDesc(h.lock)}\n${DRAWER}: ${chest.money}닢 · ${stockSummary(chest.items)} (${drawerKinds(chest.items)}/${DRAWER_KINDS}가지)\n마룻장 밑 숨긴 자리: ${hidden.money}닢 · ${stockSummary(hidden.items)} (${totalCount(hidden.items)}/${HIDDEN_ITEM_CAP})`,
    opts,
    '나레이션',
  );
}

function safeWitness(h: Building) {
  return G.npcs.find((n) => n.key !== 'sleep' && (bidA[I(n.x, n.y)] === h.id || (cheb(n, P) <= 5 && canSee(n, P))));
}

function takeFromNpcSafe(h: Building, amt: number) {
  const taken = Math.min(h.money, Math.max(0, amt));
  if (taken <= 0) return;
  h.money -= taken;
  if (h.chest) h.chest.money = h.money;
  G.money += taken;
  log(`${h.name} 금고에서 ${taken}닢을 꺼냈다.`);
  const fam = family(h);
  if (fam.length > 0) {
    for (const m of fam) addBond(m, -20);
    addHouseLog(h, `금고에서 ${taken}닢을 도둑맞았다`);
    noteMinorCrime(`${h.name} 금고의 돈이 감쪽같이 사라졌대.`, Math.min(40, Math.max(15, taken)));
  }
}

function showNpcSafeMoney(h: Building) {
  h.chest ??= { money: h.money, items: {} };
  h.chest.money = h.money;
  const famCount = family(h).length;
  const opts: ChoiceOption[] = [];
  if (h.money > 0) {
    const chunk = Math.min(10, h.money);
    opts.push({ label: `${chunk}닢 꺼낸다`, fn: () => { takeFromNpcSafe(h, chunk); showNpcSafeMoney(h); } });
    if (h.money > chunk) {
      opts.push({ label: `전부 꺼낸다 (${h.money}닢)`, fn: () => { takeFromNpcSafe(h, h.money); showNpcSafeMoney(h); } });
    }
  }
  opts.push({ label: '닫는다', fn: () => {} });
  const emptyNote = famCount === 0 ? ' 집을 지키는 식구가 남아 있지 않다.' : '';
  choose(`${h.name}의 금고다. 안에 ${h.money}닢이 들어 있다.${emptyNote}`, opts, '나레이션');
}

function wakeSleeperOnLock(h: Building, prob: number): boolean {
  const sleepers = G.npcs.filter((n) => bidA[I(n.x, n.y)] === h.id && n.key === 'sleep');
  if (!sleepers.length || !chance(prob)) return false;
  const n = sleepers[0];
  n.key = null;
  n.speech = { kind: 'alarm', text: '도둑이야!!', until: G.mins + 80 };
  for (const m of family(h)) addBond(m, -15);
  rememberPlayerTheft(family(h)); // 들킨 도둑질은 그 집 식구가 기억한다 (village/playerGrudge.ts)
  log(`금고 빗장을 만지다 ${J(who(n), '을', '를')} 깨웠다! “도둑이야!”`);
  noteMinorCrime(`${h.name} 집에서 도둑이 들켰대.`, 15);
  return true;
}

function openNpcSafeMenu(h: Building) {
  // 유물 값이 도는 금고라 따개로도 만능 열쇠로도 열 수 없다 (2026-12-29 사용자 결정)
  if (h === lordH) {
    log('[임시] 영주의 금고다. 따개도 열쇠도 듣지 않는다.');
    return;
  }
  ensureHouseFields(h);
  h.chest ??= { money: h.money, items: {} };
  h.chest.money = h.money;
  const w = safeWitness(h);
  if (w) {
    log(`${J(who(w), '이', '가')} 보고 있어 남의 집 금고에 손댈 수 없다.`);
    return;
  }
  const lock = h.lock ?? 0;
  if (lock === 0) {
    showNpcSafeMoney(h);
    return;
  }
  const hasKeyRelic = (P.skeletonKey ?? 0) > 0;
  const pickCount = countItem(P.inv, 'lockpick');
  const opts: ChoiceOption[] = [];
  if (hasKeyRelic) {
    opts.push({
      label: '만능 열쇠로 연다 (소모 없음)',
      fn: () => {
        h.lock = 0;
        log(`만능 열쇠가 소리 없이 돌아가며 ${h.name} 금고가 열렸다.`);
        showNpcSafeMoney(h);
      },
    });
  } else if (pickCount > 0) {
    opts.push({
      label: `자물쇠 따개로 딴다 (보유 ${pickCount}개)`,
      fn: () => {
        removeItem(P.inv, 'lockpick', 1);
        if (wakeSleeperOnLock(h, lock === 1 ? 0.15 : 0.3)) return;
        h.lock = 0;
        log(`자물쇠 따개 하나로 ${h.name} 금고의 자물쇠를 열었다.`);
        showNpcSafeMoney(h);
      },
    });
  }
  opts.push({ label: '물러선다', fn: () => {} });
  const needHint =
    !hasKeyRelic && pickCount <= 0
      ? ' 대장장이에게서 자물쇠 따개를 구하거나 만능 열쇠 유물이 있어야 열 수 있다.'
      : '';
  choose(`${h.name}의 금고다. ${lockDesc(lock)}${needHint}`, opts, '나레이션');
}

/** 내 집 곳간·궤짝, 또는 남의 집 금고 메뉴를 연다 */
export function openAnyStorageMenu(hit: StorageHit) {
  if (!hit.isOwn) {
    openNpcSafeMenu(hit.home);
    return;
  }
  openStorageMenu({ nearPantry: hit.nearPantry, nearChest: hit.nearChest });
}

/** 곳간·궤짝 메뉴를 연다 */
export function openStorageMenu(near: { nearPantry: boolean; nearChest: boolean }) {
  const h = P.home;
  if (!h) return;
  const spots = houseSpots(h);
  const onChest = P.x === spots.chest[0] && P.y === spots.chest[1];
  if (near.nearChest && (!near.nearPantry || onChest)) {
    openChestMenu(h, near.nearPantry);
  } else {
    openPantryMenu(h, near.nearChest);
  }
}
