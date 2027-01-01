// 통합 상점·거래 장부 창: 모든 팔고 사는 품목을 아이템 아이콘 슬롯으로 보여 주고,
// 창은 상인 초상화 오른쪽에 뜨고, 아이템을 누르면 아래 대화창(choice.ts drawShopTalk)에 상세 설명·가격·재고가 나오며 [사기]/[팔기]/[납품] 버튼으로 거래한다.

import { J } from '../core/korean';
import { gameRelic, noteRelic, relicJobName } from '../rules/gameRelics';
import { G } from '../core/state';
import { dayOf, seasonOf } from '../core/time';
import type { Npc } from '../core/types';
import { CROPS, CROP_IDS, WHEAT_ID, inSeason } from '../map/crops';
import { generalStore, lordH } from '../map/map';
import { BAG_FULL_MSG, ITEM_NAMES, bagUsed, BAG_SLOTS, countItem, hasRoom } from '../player/inventory';
import { RELICS } from '../player/relics';
import { P } from '../player/player';
import { BODY_SALE_PARTS, BODY_SALE_PRICE, bodySaleIssue, bodySaleOffered, sellBodyPart } from '../player/bodySale';
import {
  STORE_SEEDS,
  STORE_SUPPLIES,
  VILLAGE_CORE_PRICE,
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
import { choose, drawShopTalk, shopArea } from './choice';
import { addHit } from './hits';
import { drawItemIcon, hasItemIcon } from './itemIcons';
import { log } from './log';
import { playSfx } from './sfx';
import { BTN_H, button } from './widgets';
import { GOLD, INK, clip, shortPrice, text, textWidth } from './text';
import { receive } from '../player/pickup';
import { FOREST_KING_CORE } from '../units/forestKing';
import { buyPartyCores } from '../village/questCore';
import { armDur, isPlate, relicArmName } from '../rules/relicArms';
import { RELIC_MAX } from '../rules/relicWear';
import { buyWare, ownsWare, rawName, sellToStore, storeBodies, type Ware, wares } from '../village/relicTrade';
import { originOf, rawOrigin } from '../rules/relicOrigin';
import { bodyGrade } from '../player/bodyCarry';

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
  /** 물건 위에서 먼저 고르는 종류 (대장간의 무기 종류). build가 고른 것을 받는다 */
  kinds?: { id: string; icon: string }[];
  build: (kind: string) => ShopEntry[];
  bulkAll?: () => { label: string; fn: () => string } | null;
}

export interface CatalogStoreConfig {
  title: string;
  /** 물건을 고르는 동안 초상화와 대화창으로 남는 상인 */
  keeper: Npc;
  greeting: string;
  vaultLabel?: () => string;
  tabs: ShopTabConfig[];
  initialTab?: string;
  initialKind?: string;
}

const store: {
  open: boolean;
  cfg: CatalogStoreConfig | null;
  tab: string;
  kind: string;
  page: number;
  pickedKey: string;
  msg: string;
} = {
  open: false,
  cfg: null,
  tab: 'buy',
  kind: '',
  page: 0,
  pickedKey: '',
  msg: '',
};

function seeShopEntry(icon: string | undefined) {
  if (icon && (gameRelic(icon) || Object.hasOwn(RELICS, icon) || icon === 'endlessCan')) noteRelic(P, icon);
}

export const storeOpen = () => store.open;

/** 그 탭에 지금 놓인 물건. 종류를 고르는 탭이면 고른 종류의 것만이다 */
const build = (tab: ShopTabConfig) => tab.build(tab.kinds?.some((k) => k.id === store.kind) ? store.kind : tab.kinds?.[0].id ?? '');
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
  store.kind = cfg.initialKind ?? '';
  const first = cfg.tabs.find((t) => t.id === firstTab), entries = first ? build(first) : [];
  store.open = true;
  store.cfg = cfg;
  store.tab = firstTab;
  store.page = 0;
  store.pickedKey = entries[0]?.key ?? '';
  seeShopEntry(entries[0]?.icon);
  store.msg = `“${cfg.greeting}”`;
  G.paused = true;
  playSfx('panel_open');
}

/** 테스트·디버깅용 현재 상점 상태 조회 */
export function storeSnapshot() {
  const tabCfg = store.cfg?.tabs.find((t) => t.id === store.tab);
  const entries = tabCfg ? build(tabCfg) : [];
  const picked = entries.find((e) => e.key === store.pickedKey) ?? entries[0] ?? null;
  return {
    open: store.open,
    title: store.cfg?.title ?? '',
    tab: store.tab,
    kinds: tabCfg?.kinds?.map((k) => k.id) ?? [],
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
  const stocked = G.partyCore?.stocked ?? 0;
  if (!wholesale && stocked > 0) {
    const maxQty = Math.min(stocked, Math.floor(G.money / VILLAGE_CORE_PRICE));
    entries.unshift({
      key: FOREST_KING_CORE, icon: FOREST_KING_CORE, name: ITEM_NAMES[FOREST_KING_CORE],
      unit: '개', price: VILLAGE_CORE_PRICE, desc: describeItem(FOREST_KING_CORE),
      countLabel: `${stocked}`, maxQty, actionLabel: '사기',
      disabledReason: maxQty < 1 ? `돈이 모자란다 (${VILLAGE_CORE_PRICE}닢 필요)` : undefined,
      onTrade: (qty) => buyPartyCores(qty)
        ? { ok: true, msg: `숲의 왕의 핵 ${qty}개를 ${qty * VILLAGE_CORE_PRICE}닢에 샀다.` }
        : { ok: false, msg: '지금은 살 수 없다.' },
    });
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

/** 아직 가공하지 않은 몸의 그림 (itemIcons.ts BODY_ICONS) */
export const rawIcon = (whole: boolean, twisted: boolean) => (twisted ? 'rawTwisted' : whole ? 'rawWhole' : 'rawArm');
/** 잡화점에 놓인 재료. 굳은 몸이 맨 앞이다 (2026-12-31 사용자 결정) */
const makeRawEntries = () => relicEntries(wares().filter((w) => w.raw).sort((a, b) => Number(!!bodyGrade(b.item)) - Number(!!bodyGrade(a.item))));
/** 들고 있거나 곁에 내려놓은 굳은 몸을 잡화점에 넘긴다 */
const makeBodySellEntries = (): ShopEntry[] => storeBodies().map((b) => {
  const maxQty = Math.min(b.n, Math.floor(lordH.money / b.price));
  return {
    key: `sell:body:${b.key}`, icon: rawIcon(true, b.twisted), name: b.name, unit: '구', price: b.price, desc: b.origin,
    meta: `보유 ${b.n}구`, countLabel: `×${b.n}`, maxQty, bulkStep: 5, bulkLabel: '전부', actionLabel: '팔기',
    disabledReason: maxQty < 1 ? `영주 금고가 모자란다 (보유 ${lordH.money}닢)` : undefined,
    onTrade: (q) => sellToStore(b.key, q),
  };
});
/** 영주가 내놓은 유물과 재료 (village/relicTrade.ts). 누구였고 어쩌다 생겼는지도 적는다 (2026-12-29 사용자 결정) */
function relicEntries(list: Ware[]): ShopEntry[] {
  return list.map((w): ShopEntry => {
    const { gear } = w.item, r = w.raw || gear ? undefined : gameRelic(w.item.relicId!)!;
    const whole = 'origin' in w.item || !!w.item.body, owned = ownsWare(w), { price } = w;
    return {
      key: `relic:${w.key}`, icon: gear?.of ?? r?.id ?? rawIcon(whole, !('origin' in w.item) && !!w.item.body), name: gear ? relicArmName(gear) : r?.name ?? rawName(w.item), price: price ?? null,
      desc: (r ? [r.lines.filter((l) => !l.idle).map((l) => l.text).join(' · '), relicJobName(r.id) && `쓰는 사람: ${relicJobName(r.id)}`, originOf(r.id)]
        : gear ? [isPlate(gear) ? '[임시] 장신구를 하나 더 끼울 수 있다.' : '[임시] 보통 무기의 절반만 닳는다. 버릇이 남아 있다.', rawOrigin('origin' in w.item ? w.item : gear)]
        : [rawOrigin(w.item), '대장장이에게 맡기면 유물이 되거나, 닳은 유물을 되살린다. 하루가 지나면 영주가 가져간다.']).filter(Boolean).join('\n'),
      meta: gear ? `${w.grade} · ${gear.rank + 1}등급 · 내구도 ${armDur(gear)}/${RELIC_MAX}` : r ? w.grade : `재료 · 가공비 ${w.fee}닢`,
      badge: price === undefined ? '팔지 않음' : owned ? '보유' : undefined,
      countLabel: price === undefined ? '-' : `${price}`,
      maxQty: price !== undefined && !owned && G.money >= price ? 1 : 0,
      actionLabel: '사기',
      disabledReason: price === undefined ? '팔지 않는다' : owned ? '이미 지니고 있다' : G.money < price ? `돈이 모자란다 (${price}닢 필요)` : undefined,
      onTrade: () => buyWare(w.key),
    };
  });
}

/** 계산대 앞에서 잡화점 진열대를 연다 */
export function openStore(n: Npc, greeting: string, initialTab?: string) {
  openCatalogStore({
    title: '잡화점 장부',
    keeper: n,
    greeting,
    vaultLabel: () => (store.tab === 'body' ? '' : `금고 ${generalStore.money}닢`), // 신체 값은 가게 돈이 아니다 (player/bodySale.ts)
    initialTab,
    tabs: [
      { id: 'buy', label: '사기', build: () => [...makeRawEntries(), ...makeGeneralBuyEntries(1, false)] },
      { id: 'relic', label: '유물', build: () => relicEntries(wares().filter((w) => !w.raw)) },
      {
        id: 'sell',
        label: '팔기',
        build: () => [...makeBodySellEntries(), ...makeGeneralSellEntries()],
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
      ...(bodySaleOffered(n) ? [{
        id: 'body',
        label: '신체',
        build: (): ShopEntry[] => BODY_SALE_PARTS.map((part) => {
          const issue = bodySaleIssue(n, part);
          return {
            key: `body:${part}`, name: part, icon: 'rawArm', price: BODY_SALE_PRICE,
            desc: '제 손으로 금으로 굳혀 떼어 낸 부위를 판다. 다시 자라지 않는다.',
            maxQty: issue ? 0 : 1, disabledReason: issue, actionLabel: '팔기',
            onTrade: () => {
              const blocked = bodySaleIssue(n, part);
              if (blocked) return { ok: false, msg: blocked };
              const reopen = () => openStore(n, greeting, 'body');
              closeStore();
              choose(`${J(part, '을', '를')} ${BODY_SALE_PRICE}닢에 판다. 한번 팔면 영영 돌아오지 않는다. 그래도 팔겠는가?`, [
                { label: '팔기로 한다', fn: () => {
                  const failure = sellBodyPart(n, part);
                  reopen();
                  store.msg = failure ?? `${J(part, '을', '를')} 금으로 굳혀 떼어 냈다. ${BODY_SALE_PRICE}닢을 받았다.`;
                  log(store.msg);
                  if (!failure) playSfx('coin');
                } },
                { label: '그만둔다', fn: reopen },
              ], n);
              return { ok: false, msg: '' };
            },
          };
        }),
      }] : []),
    ],
  });
}

/** 길 위 외지 행상인의 30% 할인 도매 상점을 연다 (계절 외 씨앗 + 하룻밤 씨앗 + 희귀 묶음) */
export function openWholesaleStore(n: Npc, greeting: string, discount = 0.7) {
  openCatalogStore({
    title: '행상인 도매 장부',
    keeper: n,
    greeting,
    vaultLabel: () => '30% 할인',
    tabs: [{ id: 'buy', label: '사기', build: () => makeGeneralBuyEntries(discount, true, n) }],
  });
}

/** 돈 표시: 주머니 아이콘 + 닢 (오른쪽 끝을 rx에 맞춘다) */
function money(rx: number, y: number, n: number, color = PARCH_GOLD) {
  const s = `${n}닢`;
  const w = textWidth(s, 9);
  sprite('iconPurse', rx - w - 14, y + 2);
  text(s, rx - w, y, 9, color);
}

export function executeEntryTrade(entry: ShopEntry, qty: number) {
  const q = Math.max(1, Math.min(qty, entry.maxQty));
  // 사는 물건이 가방에 들어갈 자리가 없으면 돈을 치르기 전에 막는다 (유물·집에 다는 것은 가방에 들지 않는다)
  const buying = entry.actionLabel === '사기' || entry.actionLabel === '묶음 사기';
  if (buying && entry.icon !== FOREST_KING_CORE && ITEM_NAMES[entry.icon] && !RELICS[entry.icon] && !hasRoom(P.inv, entry.icon)) {
    store.msg = BAG_FULL_MSG;
    return;
  }
  const res = entry.onTrade(q);
  store.msg = res.msg;
  if (res.ok) {
    playSfx('coin');
    log(res.msg);
    if (res.switchToKey) store.pickedKey = res.switchToKey;
  }
}

export function drawStore() {
  if (!store.open || !store.cfg) return;
  const cfg = store.cfg;
  const { x, y, w: W, h: H } = shopArea();
  addHit('st-bg', 0, 0, BASE_W, BASE_H, () => {});
  nine('classicPanel', x, y, W, H);

  const purse = textWidth(`${G.money}닢`, 9) + 20;
  const label = cfg.vaultLabel?.();
  const vault = label ? ` (${label})` : '';
  text(clip(`${cfg.title}${vault}`, 9, W - 30 - purse), x + 13, y + 5, 9, PARCH_TITLE);
  money(x + W - 14, y + 5, G.money);

  // 탭 줄
  const ty = y + 17;
  let tx = x + 6;
  for (const t of cfg.tabs) {
    const tw = Math.max(32, textWidth(t.label, 9) + 10);
    button(
      `st-tab-${t.id}`,
      tx,
      ty,
      t.label,
      () => {
        playSfx('click');
        store.tab = t.id;
        store.page = 0;
        store.msg = '';
        const first = build(t)[0];
        store.pickedKey = first?.key ?? '';
      },
      { on: store.tab === t.id },
      tw,
    );
    tx += tw + 2;
  }

  const activeTab = cfg.tabs.find((t) => t.id === store.tab) ?? cfg.tabs[0]!;
  const entries = build(activeTab);
  const bulk = activeTab.bulkAll?.();
  if (bulk) {
    const bw = textWidth(bulk.label, 7) + 8;
    button(
      'st-bulk-all',
      x + W - 6 - bw,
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
  ctx.fillRect(x + 6, ty + BTN_H + 1, W - 12, 1);

  // 아이콘 격자: 창에 들어가는 만큼 (가장 작은 화면에서 2줄 × 9칸)
  const S = 20;
  const GAP = 3;
  let gy = ty + BTN_H + 4;
  if (activeTab.kinds) {
    const K = 16, now = activeTab.kinds.some((k) => k.id === store.kind) ? store.kind : activeTab.kinds[0].id;
    activeTab.kinds.forEach((k, i) => {
      const kx = x + 6 + i * (K + 4);
      addHit(`st-kind-${k.id}`, kx, gy, K, K, () => {
        playSfx('click');
        store.kind = k.id;
        store.page = 0;
        store.msg = '';
        store.pickedKey = build(activeTab)[0]?.key ?? '';
      });
      nine('classicSlot', kx, gy, K, K);
      drawItemIcon(k.icon, kx + 4, gy + 4);
      if (k.id === now) nine('selectGreen', kx - 1, gy - 1, K + 2, K + 2);
    });
    ctx.fillRect(x + 6, gy + K + 2, W - 12, 1);
    gy += K + 5;
  }
  const footY = y + H - 22;
  const cols = Math.max(1, Math.floor((W - 12 + GAP) / (S + GAP)));
  const visRows = Math.max(1, Math.floor((footY - 8 - gy + GAP) / (S + GAP)));
  const perPage = cols * visRows;
  const pages = Math.max(1, Math.ceil(entries.length / perPage));
  store.page = Math.min(store.page, pages - 1);
  const gx = x + Math.floor((W - (cols * S + (cols - 1) * GAP)) / 2);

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
      seeShopEntry(entry.icon);
      store.msg = '';
    });

    if (entry.maxQty <= 0) ctx.globalAlpha = 0.62;
    nine('classicSlot', sx, sy, S, S);
    if (hasItemIcon(entry.icon)) drawItemIcon(entry.icon, sx + 6, sy + 6);
    else text(entry.name.slice(0, 1), sx + 6, sy + 5, 9, PARCH_INK);
    ctx.globalAlpha = 1;

    if (entry.badge) {
      text(entry.badge, sx + 1, sy + 1, 7, GOLD, '#000000');
    }
    const label = entry.countLabel ?? (entry.price !== null ? String(entry.price) : '');
    const rightTxt = /^\d+$/.test(label) ? shortPrice(+label) : label;
    if (rightTxt) {
      const rw = textWidth(rightTxt, 7);
      text(rightTxt, sx + S - 2 - rw, sy + S - 10, 7, INK, '#000000');
    }
    if (selected) {
      nine('selectGreen', sx - 1, sy - 1, S + 2, S + 2);
      corners('White', sx, sy, S, S);
    }
  });

  // 고른 물건의 값·설명과 상인의 말은 아래 대화창에 나온다
  const header = picked ? `${picked.name} · ${picked.price !== null ? `${picked.price}닢` : '거래 불가'}${picked.meta ? ` · ${picked.meta}` : ''}` : '';
  const why = picked && picked.maxQty <= 0 ? picked.disabledReason ?? '' : '';
  drawShopTalk(cfg.keeper, store.msg, header, picked?.desc, header.includes(why) ? '' : why);

  // 거래 버튼 줄
  let bx = x + 6;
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
  let fx = x + W - 6 - 34;
  button('st-close', fx, footY, '닫기', closeStore, {}, 34);
  if (pages > 1) {
    fx -= 18;
    button('st-next', fx, footY, '▶', () => (store.page = Math.min(pages - 1, store.page + 1)), { disabled: store.page >= pages - 1 }, 16);
    fx -= 18;
    button('st-prev', fx, footY, '◀', () => (store.page = Math.max(0, store.page - 1)), { disabled: store.page <= 0 }, 16);
    const at = `${store.page + 1}/${pages}`;
    text(at, fx + 17 - Math.floor(textWidth(at, 7) / 2), footY - 9, 7, PARCH_DIM);
  }
}
