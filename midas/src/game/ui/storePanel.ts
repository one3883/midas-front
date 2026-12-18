// 통합 상점·거래 장부 창: 모든 팔고 사는 품목을 아이템 아이콘 슬롯으로 보여 주고,
// 아이템을 누르면 아래에 상세 설명·가격·재고가 나오며 [사기]/[팔기]/[납품] 버튼으로 거래한다.

import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf, seasonOf } from '../core/time';
import type { Npc } from '../core/types';
import { CROPS, CROP_IDS, WHEAT_ID, inSeason } from '../map/crops';
import { generalStore } from '../map/map';
import { BAG_FULL_MSG, ITEM_NAMES, bagUsed, BAG_SLOTS, countItem, hasRoom } from '../player/inventory';
import { buyToolFromHouse, toolBuyReason } from '../player/gathering';
import { TOOL_COST, type GatherTool } from '../rules/gathering';
import { RELICS } from '../player/relics';
import { P } from '../player/player';
import { onCh6StoreBought } from '../prologue/ch6';
import {
  STORE_SEEDS,
  STORE_SUPPLIES,
  bagLines,
  buySeeds,
  buySupply,
  isFreshSeed,
  refusedWhy,
  sellItem,
  type BagLine,
  type SeedWare,
} from '../rules/trade';
import { addBond } from '../units/relations';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { corners, nine, sprite } from './assets';
import { describeItem } from './bagPanel';
import { addHit } from './hits';
import { drawItemIcon, hasItemIcon } from './itemIcons';
import { log } from './log';
import { playSfx } from './sfx';
import { BTN_H, button } from './widgets';
import { clip, clipRect, text, textWidth, wrap } from './text';
import { receive } from '../player/pickup';

const PARCH_TITLE = '#5c1e0c';
const PARCH_INK = '#2c180c';
const PARCH_DIM = '#6e4c34';
const PARCH_GOLD = '#7a3b08';

export interface ShopEntry {
  key: string;
  icon: string;
  name: string;
  unit?: string;
  price: number | null;
  desc: string;
  meta?: string;
  badge?: string;
  countLabel?: string;
  maxQty: number;
  bulkStep?: number;
  bulkLabel?: string;
  actionLabel?: string;
  disabledReason?: string;
  onTrade: (qty: number) => { ok: boolean; msg: string; switchToKey?: string };
}

export interface ShopTabConfig {
  id: string;
  label: string;
  build: () => ShopEntry[];
  bulkAll?: () => { label: string; fn: () => string } | null;
}

export interface CatalogStoreConfig {
  title: string;
  keeper: string;
  greeting: string;
  vaultLabel?: () => string;
  tabs: ShopTabConfig[];
  initialTab?: string;
}

const store: {
  open: boolean;
  cfg: CatalogStoreConfig | null;
  tab: string;
  page: number;
  pickedKey: string;
  msg: string;
} = {
  open: false,
  cfg: null,
  tab: 'buy',
  page: 0,
  pickedKey: '',
  msg: '',
};

export const storeOpen = () => store.open;

export function closeStore() {
  if (!store.open) return;
  store.open = false;
  store.cfg = null;
  G.paused = false;
  playSfx('panel_open');
}

/** 통합 아이콘 격자 상점을 연다 */
export function openCatalogStore(cfg: CatalogStoreConfig) {
  const firstTab = cfg.initialTab && cfg.tabs.some((t) => t.id === cfg.initialTab) ? cfg.initialTab : cfg.tabs[0]?.id ?? 'buy';
  const entries = cfg.tabs.find((t) => t.id === firstTab)?.build() ?? [];
  store.open = true;
  store.cfg = cfg;
  store.tab = firstTab;
  store.page = 0;
  store.pickedKey = entries[0]?.key ?? '';
  store.msg = `${cfg.keeper}: “${cfg.greeting}”`;
  G.paused = true;
  playSfx('panel_open');
}

/** 테스트·디버깅용 현재 상점 상태 조회 */
export function storeSnapshot() {
  const tabCfg = store.cfg?.tabs.find((t) => t.id === store.tab);
  const entries = tabCfg?.build() ?? [];
  const picked = entries.find((e) => e.key === store.pickedKey) ?? entries[0] ?? null;
  return {
    open: store.open,
    title: store.cfg?.title ?? '',
    tab: store.tab,
    entries,
    picked,
    msg: store.msg,
  };
}

function makeGeneralBuyEntries(discount = 1, wholesale = false, peddler?: Npc): ShopEntry[] {
  const season = seasonOf(dayOf());
  const unitDiscountPrice = (base: number) => (wholesale ? Math.max(1, Math.round(base * discount)) : base);
  const seedList: SeedWare[] = wholesale
    ? [
        // 한 계절 작물(premium)은 행상이 다루지 않는다: 30%를 깎으면 비율 2.0이 2.86으로 뛴다. 잡화점 정가로만 판다
        ...STORE_SEEDS.filter((w) => !w.crop.premium).sort((a, b) => Number(isFreshSeed(a, season)) - Number(isFreshSeed(b, season))),
        { item: 'overnightSeed', crop: CROPS[WHEAT_ID], price: CROPS[WHEAT_ID].overnightSeedPrice ?? 25 },
      ]
    : // 제철 씨앗을 앞에 둔다 (작물이 10종이 넘어 철 지난 씨앗이 첫 쪽을 차지하지 않게)
      STORE_SEEDS.slice().sort((a, b) => Number(isFreshSeed(b, season)) - Number(isFreshSeed(a, season)));

  const entries: ShopEntry[] = seedList.map((w: SeedWare) => {
    const unitPrice = unitDiscountPrice(w.price);
    const most = Math.floor(G.money / unitPrice);
    const have = countItem(P.inv, w.item);
    const name = ITEM_NAMES[w.item] ?? w.item;
    const when =
      w.item === 'overnightSeed'
        ? '특수 · 하룻밤 여뭄'
        : isFreshSeed(w, season)
          ? `제철 · ${w.crop.growthDays}일`
          : `${w.crop.sowingSeasons.join('·')} 씨앗`;
    return {
      key: `seed:${w.item}`,
      icon: w.item,
      name,
      unit: '개',
      price: unitPrice,
      desc: `${describeItem(w.item)} (${when})`,
      meta: `가진 것 ${have}${wholesale ? ` · 정가 ${w.price}닢→30%↓` : ''}`,
      badge: wholesale ? '30%↓' : undefined,
      countLabel: `${unitPrice}`,
      maxQty: most,
      bulkStep: 5,
      bulkLabel: '최대',
      actionLabel: '사기',
      disabledReason: most < 1 ? `돈이 모자란다 (${unitPrice}닢 필요)` : undefined,
      onTrade: (q) => {
        const r = buySeeds(P, w, q, unitPrice, !wholesale);
        if (r.ok && wholesale && peddler) addBond(peddler, 1);
        return {
          ok: r.ok,
          msg: r.ok ? `${name} ${q}개를 ${r.money}닢에 샀다.` : r.reason,
        };
      },
    };
  });

  if (wholesale) {
    const offSeeds = CROP_IDS.filter((id) => !CROPS[id].premium && !CROPS[id].special && (!inSeason(CROPS[id], season) || id !== WHEAT_ID)).slice(0, 3);
    const bundlePrice = 15;
    const names = [...offSeeds.map((id) => CROPS[id].name), '하룻밤 밀'].join(', ');
    entries.push({
      key: 'bundle:rareSeedBundle',
      icon: 'rareSeedBundle',
      name: '계절 외 희귀 씨앗 묶음',
      unit: '묶음',
      price: bundlePrice,
      desc: `${describeItem('rareSeedBundle')} 구성: ${names} 씨앗 각 1개.`,
      meta: '특별 묶음 4종',
      badge: '×4',
      countLabel: `${bundlePrice}`,
      maxQty: G.money >= bundlePrice ? 1 : 0,
      actionLabel: '묶음 사기',
      disabledReason: G.money < bundlePrice ? `돈이 모자란다 (${bundlePrice}닢 필요)` : undefined,
      onTrade: () => {
        if (G.money < bundlePrice) return { ok: false, msg: `돈이 모자란다 (${bundlePrice}닢 필요).` };
        const newKinds = [...offSeeds.map((id) => CROPS[id].seedItem), 'overnightSeed'].filter((id) => countItem(P.inv, id) <= 0 && !P.inv.some((s) => s.id === id)).length;
        if (bagUsed(P.inv) + newKinds > BAG_SLOTS) return { ok: false, msg: BAG_FULL_MSG };
        G.money -= bundlePrice;
        for (const id of offSeeds) receive(CROPS[id].seedItem, 1);
        receive('overnightSeed', 1);
        if (peddler) addBond(peddler, 6);
        return { ok: true, msg: `희귀 씨앗 묶음(${names})을 ${bundlePrice}닢에 샀다.` };
      },
    });
  }

  for (const s of STORE_SUPPLIES) {
    const unitPrice = unitDiscountPrice(s.price);
    const most = Math.floor(G.money / unitPrice);
    const have = countItem(P.inv, s.item);
    entries.push({
      key: `sup:${s.item}`,
      icon: s.item,
      name: s.name,
      unit: '개',
      price: unitPrice,
      desc: describeItem(s.item) || s.desc,
      meta: `가진 것 ${have}${wholesale ? ` · 정가 ${s.price}닢→30%↓` : ''}`,
      badge: wholesale ? '30%↓' : undefined,
      countLabel: `${unitPrice}`,
      maxQty: most,
      bulkStep: 3,
      bulkLabel: '최대',
      actionLabel: '사기',
      disabledReason: most < 1 ? `돈이 모자란다 (${unitPrice}닢 필요)` : undefined,
      onTrade: (q) => {
        const r = buySupply(P, s, q, unitPrice, !wholesale);
        return {
          ok: r.ok,
          msg: r.ok ? `${s.name} ${q}개를 ${r.money}닢에 샀다.` : r.reason,
        };
      },
    });
  }
  if (!wholesale) {
    for (const tool of ['axe', 'pickaxe'] as readonly GatherTool[]) {
      const price = TOOL_COST[tool];
      const reason = toolBuyReason(P, tool);
      const have = countItem(P.inv, tool);
      entries.push({
        key: `tool:${tool}`,
        icon: tool,
        name: ITEM_NAMES[tool] ?? tool,
        unit: '개',
        price,
        desc: describeItem(tool),
        meta: `가진 것 ${have}`,
        countLabel: `${price}`,
        maxQty: reason ? 0 : 1,
        actionLabel: '사기',
        disabledReason: reason ?? undefined,
        onTrade: () => buyToolFromHouse(P, generalStore, tool),
      });
    }
  }
  return entries;
}

function makeGeneralSellEntries(): ShopEntry[] {
  const lines = bagLines(P);
  lines.sort((a, b) => Number(a.price === null) - Number(b.price === null) || Number(!!b.tag) - Number(!!a.tag) || Number(b.isCrop) - Number(a.isCrop));
  return lines.map((l: BagLine) => {
    const unitPrice = l.price;
    const maxQty = unitPrice === null ? 0 : Math.min(l.n, Math.floor(generalStore.money / unitPrice));
    const storeBroke = unitPrice !== null && maxQty < 1;
    const baseNote = l.isCrop ? `거둔 것 · ${l.unit} · 장터 판매` : '되팔면 반값';
    return {
      key: `sell:${l.item}`,
      icon: l.item,
      name: l.name,
      unit: l.unit,
      price: unitPrice,
      desc: `${describeItem(l.item) || l.name}${l.tag ? ` (${l.tag}, 평소 ${l.basePrice}닢)` : ''}`,
      meta: unitPrice === null ? refusedWhy(l.item) : storeBroke ? `잡화점 금고 부족 (보유 ${generalStore.money}닢)` : `보유 ${l.n}${l.unit} · ${baseNote}`,
      badge: l.tag ? (l.tag.startsWith('급구') ? '×2' : '+50%') : undefined,
      countLabel: `×${l.n}`,
      maxQty,
      bulkStep: 5,
      bulkLabel: '전부',
      actionLabel: '팔기',
      disabledReason: unitPrice === null ? refusedWhy(l.item) : storeBroke ? `잡화점 금고 부족 (${generalStore.money}닢)` : undefined,
      onTrade: (q) => {
        const r = sellItem(P, l.item, q);
        return {
          ok: r.ok,
          msg: r.ok
            ? `${J(`${l.name} ${q}${l.unit}`, '을', '를')} 넘기고 ${r.money}닢을 받았다.${l.isCrop ? ' (장터 매물로 진열)' : ''}`
            : r.reason,
        };
      },
    };
  });
}

/** 계산대 앞에서 잡화점 진열대를 연다 */
export function openStore(n: Npc, greeting: string) {
  openCatalogStore({
    title: '잡화점 장부',
    keeper: n.name,
    greeting,
    vaultLabel: () => `금고 ${generalStore.money}닢`,
    tabs: [
      { id: 'buy', label: '사기', build: () => makeGeneralBuyEntries(1, false) },
      {
        id: 'sell',
        label: '팔기',
        build: makeGeneralSellEntries,
        bulkAll: () => {
          const sellable = bagLines(P).filter((l) => l.isCrop && l.price !== null);
          if (!sellable.length) return null;
          return {
            label: '거둔 것 전부 팔기',
            fn: () => {
              const got = sellable
                .map((l) => {
                  const maxQ = Math.min(l.n, Math.floor(generalStore.money / l.price!));
                  return maxQ > 0 ? sellItem(P, l.item, maxQ) : { ok: false as const, reason: '' };
                })
                .reduce((s, r) => s + (r.ok ? r.money : 0), 0);
              return got > 0
                ? `거둔 것을 넘기고 ${got}닢을 받았다. (장터 매물로 진열)`
                : `잡화점 금고가 모자란다 (보유 ${generalStore.money}닢).`;
            },
          };
        },
      },
    ],
  });
}

/** 길 위 외지 행상인의 30% 할인 도매 상점을 연다 (계절 외 씨앗 + 하룻밤 씨앗 + 희귀 묶음) */
export function openWholesaleStore(n: Npc, greeting: string, discount = 0.7) {
  openCatalogStore({
    title: '행상인 도매 장부',
    keeper: n.name,
    greeting,
    vaultLabel: () => '30% 할인',
    tabs: [{ id: 'buy', label: '사기', build: () => makeGeneralBuyEntries(discount, true, n) }],
  });
}

/** 돈 표시: 주머니 아이콘 + 닢 (오른쪽 끝을 rx에 맞춘다) */
function money(rx: number, y: number, n: number, color = PARCH_GOLD) {
  const s = `${n}닢`;
  const w = textWidth(s, 9);
  sprite('iconPurse', rx - w - 11, y + 2);
  text(s, rx - w, y, 9, color);
}

export function executeEntryTrade(entry: ShopEntry, qty: number) {
  const q = Math.max(1, Math.min(qty, entry.maxQty));
  // 사는 물건이 가방에 들어갈 자리가 없으면 돈을 치르기 전에 막는다 (유물·집에 다는 것은 가방에 들지 않는다)
  const buying = entry.actionLabel === '사기' || entry.actionLabel === '묶음 사기';
  if (buying && ITEM_NAMES[entry.icon] && !RELICS[entry.icon] && !hasRoom(P.inv, entry.icon)) {
    store.msg = BAG_FULL_MSG;
    return;
  }
  const res = entry.onTrade(q);
  store.msg = res.msg;
  if (res.ok) {
    playSfx('coin');
    log(res.msg);
    if (buying) onCh6StoreBought();
    if (res.switchToKey) store.pickedKey = res.switchToKey;
  }
}

export function drawStore() {
  if (!store.open || !store.cfg) return;
  const cfg = store.cfg;
  const x = 6;
  const y = 4;
  const W = BASE_W - 12;
  const H = BASE_H - 8;
  addHit('st-bg', 0, 0, BASE_W, BASE_H, () => {});
  nine('classicPanel', x, y, W, H);

  const vault = cfg.vaultLabel ? ` (${cfg.vaultLabel()})` : '';
  text(clip(`${cfg.title} · ${cfg.keeper}${vault}`, 11, W - 82), x + 10, y + 7, 11, PARCH_TITLE);
  money(x + W - 10, y + 8, G.money);

  // 탭 줄
  const ty = y + 22;
  let tx = x + 8;
  for (const t of cfg.tabs) {
    const tw = Math.max(38, textWidth(t.label, 9) + 14);
    button(
      `st-tab-${t.id}`,
      tx,
      ty,
      t.label,
      () => {
        playSfx('click');
        store.tab = t.id;
        store.page = 0;
        const first = t.build()[0];
        store.pickedKey = first?.key ?? '';
      },
      { on: store.tab === t.id },
      tw,
    );
    tx += tw + 4;
  }

  const activeTab = cfg.tabs.find((t) => t.id === store.tab) ?? cfg.tabs[0]!;
  const entries = activeTab.build();
  const bulk = activeTab.bulkAll?.();
  if (bulk) {
    const bw = textWidth(bulk.label, 7) + 12;
    button(
      'st-bulk-all',
      x + W - 8 - bw,
      ty,
      bulk.label,
      () => {
        const msg = bulk.fn();
        store.msg = msg;
        if (!msg.includes('모자란다') && !msg.includes('없다')) playSfx('coin');
        log(msg);
      },
      { font: 7 },
      bw,
    );
  }

  ctx.fillStyle = '#9c7146';
  ctx.fillRect(x + 8, ty + BTN_H + 1, W - 16, 1);

  // 아이콘 격자 (2줄 × 12칸 = 페이지당 24개)
  const S = 20;
  const GAP = 3;
  const cols = 12;
  const visRows = 2;
  const perPage = cols * visRows;
  const pages = Math.max(1, Math.ceil(entries.length / perPage));
  store.page = Math.min(store.page, pages - 1);
  const gx = x + Math.floor((W - (cols * S + (cols - 1) * GAP)) / 2);
  const gy = ty + BTN_H + 5;

  const pageEntries = entries.slice(store.page * perPage, store.page * perPage + perPage);
  if (!entries.length) {
    text('여기에 놓인 물건이 없다.', x + 14, gy + 12, 9, PARCH_DIM);
  }

  let picked = entries.find((e) => e.key === store.pickedKey);
  if (!picked && pageEntries.length) {
    picked = pageEntries[0];
    store.pickedKey = picked.key;
  }

  pageEntries.forEach((entry, i) => {
    const sx = gx + (i % cols) * (S + GAP);
    const sy = gy + Math.floor(i / cols) * (S + GAP);
    const selected = picked?.key === entry.key;

    addHit(`st-slot-${entry.key}`, sx, sy, S, S, () => {
      playSfx('click');
      store.pickedKey = entry.key;
      store.msg = '';
    });

    if (entry.maxQty <= 0) ctx.globalAlpha = 0.62;
    nine('classicSlot', sx, sy, S, S);
    if (hasItemIcon(entry.icon)) drawItemIcon(entry.icon, sx + 6, sy + 6);
    else text(entry.name.slice(0, 1), sx + 6, sy + 5, 9, PARCH_INK);
    ctx.globalAlpha = 1;

    if (entry.badge) {
      text(entry.badge, sx + 1, sy + 1, 7, PARCH_GOLD);
    }
    const rightTxt = entry.countLabel ?? (entry.price !== null ? String(entry.price) : '');
    if (rightTxt) {
      const rw = textWidth(rightTxt, 7);
      text(rightTxt, sx + S - 1 - rw, sy + S - 8, 7, PARCH_INK);
    }
    if (selected) {
      nine('selectGreen', sx - 1, sy - 1, S + 2, S + 2);
      corners('White', sx, sy, S, S);
    }
  });

  // 하단 선택 아이템 상세 설명 + 거래 버튼
  const dy = gy + visRows * (S + GAP) + 4;
  ctx.fillStyle = '#c49d72';
  ctx.fillRect(x + 8, dy - 2, W - 16, 1);

  const footY = y + H - 22;
  const notice = store.msg || (picked && picked.maxQty <= 0 ? picked.disabledReason ?? '' : '');

  if (picked) {
    clipRect(x + 8, dy - 1, W - 16, Math.max(0, footY - dy - (notice ? 10 : 2)), () => {
      if (hasItemIcon(picked.icon)) drawItemIcon(picked.icon, x + 10, dy + 2);
      const priceTxt = picked.price !== null ? `${picked.price}닢` : '거래 불가';
      const headerTxt = `${picked.name} · ${priceTxt}${picked.meta ? ` · ${picked.meta}` : ''}`;
      text(clip(headerTxt, 9, W - 32), x + 22, dy + 1, 9, PARCH_TITLE);
      wrap(picked.desc, 7, W - 24).slice(0, 3).forEach((line, idx) => {
        text(line, x + 12, dy + 14 + idx * 9, 7, PARCH_INK);
      });
    });
  } else {
    clipRect(x + 8, dy - 1, W - 16, Math.max(0, footY - dy - 2), () => {
      text('아이템 아이콘을 누르면 자세한 설명이 나온다.', x + 12, dy + 4, 7, PARCH_DIM);
    });
  }

  if (notice) {
    clipRect(x + 8, footY - 11, W - 16, 10, () => {
      text(clip(notice, 7, W - 24), x + 12, footY - 10, 7, notice.includes('모자란') || notice.includes('없다') ? PARCH_TITLE : PARCH_GOLD);
    });
  }

  // 거래 버튼 줄
  let bx = x + 10;
  if (picked) {
    const actName = picked.actionLabel ?? (store.tab === 'sell' ? '팔기' : '사기');
    const oneLabel = picked.bulkStep ? `1${picked.unit ?? '개'} ${actName}` : actName;
    const oneW = Math.max(46, textWidth(oneLabel, 7) + 12);
    button(
      'st-act-1',
      bx,
      footY,
      oneLabel,
      () => executeEntryTrade(picked!, 1),
      { font: 7, disabled: picked.maxQty < 1 },
      oneW,
    );
    bx += oneW + 4;

    if (picked.bulkStep && picked.maxQty >= 1) {
      const stepLabel = `×${picked.bulkStep}`;
      const stepW = Math.max(28, textWidth(stepLabel, 7) + 10);
      button(
        'st-act-step',
        bx,
        footY,
        stepLabel,
        () => executeEntryTrade(picked!, picked!.bulkStep!),
        { font: 7, disabled: picked.maxQty < picked.bulkStep },
        stepW,
      );
      bx += stepW + 4;

      if (picked.bulkLabel) {
        const maxW = Math.max(32, textWidth(picked.bulkLabel, 7) + 10);
        button(
          'st-act-max',
          bx,
          footY,
          picked.bulkLabel,
          () => executeEntryTrade(picked!, picked!.maxQty),
          { font: 7, disabled: picked.maxQty < 1 },
          maxW,
        );
      }
    }
  }

  // 닫기 & 페이지 넘김
  let fx = x + W - 10;
  fx -= 40;
  button('st-close', fx, footY, '닫기', closeStore, {}, 40);
  if (pages > 1) {
    fx -= 32;
    button('st-next', fx, footY, '다음', () => (store.page = Math.min(pages - 1, store.page + 1)), { font: 7, disabled: store.page >= pages - 1 }, 30);
    fx -= 32;
    button('st-prev', fx, footY, '이전', () => (store.page = Math.max(0, store.page - 1)), { font: 7, disabled: store.page <= 0 }, 30);
    text(`${store.page + 1}/${pages}`, fx - 24, footY + 4, 7, PARCH_DIM);
  }
}
