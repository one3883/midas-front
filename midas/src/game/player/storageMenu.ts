// 주인공 집 안의 곳간·궤짝·숨긴 자리 메뉴 (player/actions.ts talk()에서 부른다).

import { J } from '../core/korean';
import { G } from '../core/state';
import type { Building, ChoiceOption } from '../core/types';
import { bidA, I, indoor } from '../map/map';
import { cheb } from '../map/path';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { family } from '../units/people';
import { addBond } from '../units/relations';
import { addStock, dailyMealsOf, ensureHouseFields, pantryMealsOf } from '../village/farmEconomy';
import { HIDDEN_ITEM_CAP, foodInfoOf, houseSpots, lockDesc } from '../village/storage';
import { ITEM_NAMES, addItem, removeItem } from './inventory';
import { P } from './player';

/** 지금 주인공이 자기 집 곳간이나 궤짝 위·곁(1칸)에 서 있는가 */
export function nearHomeStorage(): { nearPantry: boolean; nearChest: boolean } | null {
  if (!P.home || !indoor(P.x, P.y) || bidA[I(P.x, P.y)] !== P.home.id) return null;
  const spots = houseSpots(P.home);
  const nearPantry = cheb(P, { x: spots.pantry[0], y: spots.pantry[1] }) <= 1;
  const nearChest = cheb(P, { x: spots.chest[0], y: spots.chest[1] }) <= 1;
  if (!nearPantry && !nearChest) return null;
  return { nearPantry, nearChest };
}

function ensureChest(h: Building) {
  ensureHouseFields(h);
  h.chest ??= { money: 0, items: {} };
  h.hidden ??= { money: 0, items: {} };
  return { chest: h.chest, hidden: h.hidden };
}

function totalCount(items: Record<string, number>): number {
  return Object.values(items).reduce((s, n) => s + (n > 0 ? n : 0), 0);
}

function stockSummary(items: Record<string, number>): string {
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
    fn: () => {
      if (info.isGood) addStock(h.goods!, id, -1);
      else addStock(h.pantry!, id, -1);
      addItem(P.inv, id, 1);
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
  if (nearChest) opts.push({ label: '궤짝을 본다', fn: () => openChestMenu(h, true) });
  opts.push({ label: '그만둔다', fn: () => {} });
  choose(`집 곳간이다. 식구들의 저녁상이 여기서 나온다. 남은 먹을 것: ${foodList.length ? foodList.join(', ') : '없음'}.`, opts, '나레이션');
}

function openChestPut(h: Building, target: 'chest' | 'hidden', nearPantry: boolean) {
  const { chest, hidden } = ensureChest(h);
  const box = target === 'chest' ? chest : hidden;
  const title = target === 'chest' ? '궤짝' : '숨긴 자리';
  const capFull = target === 'hidden' && totalCount(hidden.items) >= HIDDEN_ITEM_CAP;

  const opts: ChoiceOption[] = [
    {
      label: `5냥 ${target === 'chest' ? '넣기' : '숨기기'} (지갑 ${G.money}냥)`,
      disabled: G.money < 5,
      fn: () => {
        G.money -= 5;
        box.money += 5;
        log(`${title}에 5냥을 두었다.`);
        openChestPut(h, target, nearPantry);
      },
    },
    {
      label: `가진 돈 전부 ${target === 'chest' ? '넣기' : '숨기기'} (${G.money}냥)`,
      disabled: G.money <= 0,
      fn: () => {
        const amt = G.money;
        G.money = 0;
        box.money += amt;
        log(`${title}에 ${amt}냥을 두었다.`);
        openChestPut(h, target, nearPantry);
      },
    },
  ];
  for (const s of P.inv) {
    if (s.n <= 0) continue;
    const nm = ITEM_NAMES[s.id] ?? s.id;
    opts.push({
      label: `${nm} 1개 ${target === 'chest' ? '넣기' : '숨기기'} (가진 것 ${s.n})`,
      disabled: capFull,
      fn: () => {
        if (!removeItem(P.inv, s.id, 1)) return;
        addStock(box.items, s.id, 1);
        log(`${title}에 ${J(nm, '을', '를')} 하나 두었다.`);
        openChestPut(h, target, nearPantry);
      },
    });
  }
  opts.push({ label: '뒤로', fn: () => openChestMenu(h, nearPantry) });
  const capNote = target === 'hidden' ? ` (물건 ${totalCount(hidden.items)}/${HIDDEN_ITEM_CAP})` : '';
  choose(`${title}에 무엇을 둘까?${capNote}`, opts, '나레이션');
}

function openChestTake(h: Building, target: 'chest' | 'hidden', nearPantry: boolean) {
  const { chest, hidden } = ensureChest(h);
  const box = target === 'chest' ? chest : hidden;
  const title = target === 'chest' ? '궤짝' : '숨긴 자리';

  const opts: ChoiceOption[] = [
    {
      label: `5냥 꺼내기 (보관 ${box.money}냥)`,
      disabled: box.money < 5,
      fn: () => {
        box.money -= 5;
        G.money += 5;
        log(`${title}에서 5냥을 꺼냈다.`);
        openChestTake(h, target, nearPantry);
      },
    },
    {
      label: `돈 전부 꺼내기 (${box.money}냥)`,
      disabled: box.money <= 0,
      fn: () => {
        const amt = box.money;
        box.money = 0;
        G.money += amt;
        log(`${title}에서 ${amt}냥을 꺼냈다.`);
        openChestTake(h, target, nearPantry);
      },
    },
  ];
  for (const [id, n] of Object.entries(box.items)) {
    if (n <= 0) continue;
    const nm = ITEM_NAMES[id] ?? id;
    opts.push({
      label: `${nm} 1개 꺼내기 (보관 ${n})`,
      fn: () => {
        addStock(box.items, id, -1);
        addItem(P.inv, id, 1);
        log(`${title}에서 ${J(nm, '을', '를')} 하나 꺼냈다.`);
        openChestTake(h, target, nearPantry);
      },
    });
  }
  opts.push({ label: '뒤로', fn: () => openChestMenu(h, nearPantry) });
  choose(`${title}에서 무엇을 꺼낼까?`, opts, '나레이션');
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
    `내 몫 궤짝이다. ${lockDesc(h.lock)}\n궤짝: ${chest.money}냥 · ${stockSummary(chest.items)}\n마룻장 밑 숨긴 자리: ${hidden.money}냥 · ${stockSummary(hidden.items)} (${totalCount(hidden.items)}/${HIDDEN_ITEM_CAP})`,
    opts,
    '나레이션',
  );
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
