// 잡화점 진열대 창 (스타듀밸리식 가게 목록).
//   [사기] 씨앗 다섯 가지. 줄을 누르면 하나, ×5 / 최대 버튼으로 여러 개
//   [팔기] 가방 물건. 줄을 누르면 하나, ×5 / 전부 버튼. 받지 않는 물건은 흐리게 까닭을 적는다
// 창이 떠 있는 동안 세계는 멈춘다 (G.paused). 값과 계산은 rules/trade.ts, 여는 곳은 village/shops.ts storeMenu.

import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf, seasonOf } from '../core/time';
import type { Npc } from '../core/types';
import { CROPS, WHEAT_ID } from '../map/crops';
import { generalStore } from '../map/map';
import { ITEM_NAMES, countItem } from '../player/inventory';
import { P } from '../player/player';
import { STORE_SEEDS, STORE_SUPPLIES, bagLines, buySeeds, buySupply, isFreshSeed, refusedWhy, sellItem, type BagLine, type SeedWare, type SupplyWare } from '../rules/trade';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { nine, sprite } from './assets';
import { addHit, press } from './hits';
import { drawItemIcon } from './itemIcons';
import { log } from './log';
import { clip, text, textWidth } from './text';
import { BTN_H, button } from './widgets';
import { playSfx } from './sfx';

const PARCH_TITLE = '#5c1e0c';
const PARCH_INK = '#2c180c';
const PARCH_DIM = '#6e4c34';
const PARCH_GOLD = '#7a3b08';

const store = { open: false, tab: 'buy' as 'buy' | 'sell', page: 0, keeper: '', msg: '', discount: 1, wholesale: false };

export const storeOpen = () => store.open;

/** 계산대 앞에서 진열대를 연다 */
export function openStore(n: Npc, greeting: string) {
  Object.assign(store, { open: true, tab: 'buy', page: 0, keeper: n.name, msg: `${n.name}: “${greeting}”`, discount: 1, wholesale: false });
  G.paused = true;
  playSfx('panel_open');
}

/** 길 위 외지 행상인의 30% 할인 도매 상점을 연다 (계절 외 씨앗 + 하룻밤 씨앗 포함) */
export function openWholesaleStore(n: Npc, greeting: string, discount = 0.7) {
  Object.assign(store, { open: true, tab: 'buy', page: 0, keeper: n.name, msg: `${n.name}: “${greeting}”`, discount, wholesale: true });
  G.paused = true;
  playSfx('panel_open');
}

export function closeStore() {
  if (!store.open) return;
  store.open = false;
  G.paused = false;
  playSfx('panel_open');
}

const ROW_H = 20;

/** 한 줄: 칸 + 아이콘, 이름, 작은 설명, 값. 오른쪽에 여러 개 버튼. 줄을 누르면 하나 */
interface Row { id: string; item: string; name: string; info: string; price: string; dim: boolean; one: () => void; many: [string, () => void, boolean?][] }

function unitDiscountPrice(base: number): number {
  return store.wholesale ? Math.max(1, Math.round(base * store.discount)) : base;
}

function buyRows(): Row[] {
  const season = seasonOf(dayOf());
  const seedList: SeedWare[] = store.wholesale
    ? [
        ...STORE_SEEDS.slice().sort((a, b) => Number(isFreshSeed(a, season)) - Number(isFreshSeed(b, season))),
        { item: 'overnightSeed', crop: CROPS[WHEAT_ID], price: CROPS[WHEAT_ID].overnightSeedPrice ?? 25 },
      ]
    : STORE_SEEDS;
  const seedRows: Row[] = seedList.map((w: SeedWare) => {
    const unitPrice = unitDiscountPrice(w.price);
    const most = Math.floor(G.money / unitPrice);
    const have = countItem(P.inv, w.item);
    const when = w.item === 'overnightSeed'
      ? '특수 · 다음 날 바로 여뭄'
      : isFreshSeed(w, season)
        ? `제철 · ${w.crop.growthDays}일`
        : `${w.crop.sowingSeasons.join('·')} 씨앗`;
    return {
      id: w.item,
      item: w.item,
      name: ITEM_NAMES[w.item],
      info: `${when}${store.wholesale ? ` · 정가 ${w.price}닢→30%↓` : ''} · 가진 것 ${have}`,
      price: `${unitPrice}`,
      dim: most < 1,
      one: () => buy(w, 1, unitPrice),
      many: [
        ['×5', () => buy(w, 5, unitPrice), most < 5],
        ['최대', () => buy(w, most, unitPrice), most < 1],
      ],
    };
  });
  const supplyRows: Row[] = STORE_SUPPLIES.map((s: SupplyWare) => {
    const unitPrice = unitDiscountPrice(s.price);
    const most = Math.floor(G.money / unitPrice);
    const have = countItem(P.inv, s.item);
    return {
      id: s.item,
      item: s.item,
      name: s.name,
      info: `${s.desc}${store.wholesale ? ` · 정가 ${s.price}닢→30%↓` : ''} · 가진 것 ${have}`,
      price: `${unitPrice}`,
      dim: most < 1,
      one: () => buyOther(s, 1, unitPrice),
      many: [['×3', () => buyOther(s, 3, unitPrice), most < 3]],
    };
  });
  return [...seedRows, ...supplyRows];
}

function sellRows(): Row[] {
  const lines = bagLines(P);
  // 받는 물건 먼저, 품귀 물건·거둔 작물 먼저
  lines.sort((a, b) => Number(a.price === null) - Number(b.price === null) || Number(!!b.tag) - Number(!!a.tag) || Number(b.isCrop) - Number(a.isCrop));
  return lines.map((l: BagLine) => {
    const unitPrice = l.price;
    const maxQty = unitPrice === null ? 0 : Math.min(l.n, Math.floor(generalStore.money / unitPrice));
    const storeBroke = unitPrice !== null && maxQty < 1;
    const baseNote = l.isCrop ? `거둔 것 · ${l.unit} · 장터 판매` : '되팔면 반값';
    return {
      id: l.item,
      item: l.item,
      name: l.tag ? `${l.name} ×${l.n} [${l.tag}]` : `${l.name} ×${l.n}`,
      info: unitPrice === null ? refusedWhy(l.item) : storeBroke ? `잡화점 금고 부족 (보유 ${generalStore.money}닢)` : l.tag ? `시세 상승 (평소 ${l.basePrice}닢)` : baseNote,
      price: unitPrice === null ? '' : `${unitPrice}`,
      dim: unitPrice === null || storeBroke,
      one: () => sell(l, 1),
      many: unitPrice === null ? [] : [
        ['×5', () => sell(l, 5), maxQty < 5],
        ['전부', () => sell(l, maxQty), maxQty < 1],
      ],
    };
  });
}

function buy(w: SeedWare, q: number, unitPrice = w.price) {
  if (q < 1) return void (store.msg = '돈이 모자란다.');
  const r = buySeeds(P, w, q, unitPrice, !store.wholesale);
  store.msg = r.ok ? `${ITEM_NAMES[w.item]} ${q}개를 ${r.money}닢에 샀다.` : `${r.reason}.`;
  if (r.ok) { playSfx('coin'); log(store.msg); }
}

function buyOther(s: SupplyWare, q: number, unitPrice = s.price) {
  if (q < 1) return void (store.msg = '돈이 모자란다.');
  const r = buySupply(P, s, q, unitPrice, !store.wholesale);
  store.msg = r.ok ? `${s.name} ${q}개를 ${r.money}닢에 샀다.` : `${r.reason}.`;
  if (r.ok) { playSfx('coin'); log(store.msg); }
}

function sell(l: BagLine, q: number) {
  const r = sellItem(P, l.item, q);
  store.msg = r.ok
    ? `${J(`${l.name} ${q}${l.unit}`, '을', '를')} 넘기고 ${r.money}닢을 받았다.${l.isCrop ? ' (장터 매물로 진열)' : ''}`
    : `${r.reason}.`;
  if (r.ok) { playSfx('coin'); log(store.msg); }
}

function sellAllCrops() {
  const got = bagLines(P)
    .filter((l) => l.isCrop && l.price !== null)
    .map((l) => {
      const maxQ = Math.min(l.n, Math.floor(generalStore.money / l.price!));
      return maxQ > 0 ? sellItem(P, l.item, maxQ) : { ok: false as const, reason: '' };
    })
    .reduce((s, r) => s + (r.ok ? r.money : 0), 0);
  store.msg = got > 0 ? `거둔 것을 넘기고 ${got}닢을 받았다. (장터 매물로 진열)` : `잡화점 금고가 모자란다 (보유 ${generalStore.money}닢).`;
  if (got > 0) playSfx('coin');
  log(store.msg);
}

/** 돈 표시: 주머니 아이콘 + 닢 (오른쪽 끝을 rx에 맞춘다) */
function money(rx: number, y: number, n: number, color = PARCH_GOLD) {
  const s = `${n}닢`;
  const w = textWidth(s, 9);
  sprite('iconPurse', rx - w - 11, y + 2);
  text(s, rx - w, y, 9, color);
}

export function drawStore() {
  if (!store.open) return;
  const x = 6;
  const y = 4;
  const W = BASE_W - 12;
  const H = BASE_H - 8;
  addHit('st-bg', 0, 0, BASE_W, BASE_H, () => {});
  nine('classicPanel', x, y, W, H);
  text(
    store.wholesale
      ? `행상인 도매 장부 · ${store.keeper} (전 품목 30% 할인)`
      : `잡화점 장부 · ${store.keeper} (금고 ${generalStore.money}닢)`,
    x + 10,
    y + 7,
    11,
    PARCH_TITLE,
  );
  money(x + W - 10, y + 8, G.money);

  // 탭
  const ty = y + 22;
  const tab = (id: 'buy' | 'sell', label: string, tx: number) =>
    button(`st-tab-${id}`, tx, ty, label, () => Object.assign(store, { tab: id, page: 0 }), { on: store.tab === id }, 44);
  tab('buy', '사기', x + 8);
  tab('sell', '팔기', x + 56);
  if (store.tab === 'sell' && bagLines(P).some((l) => l.isCrop && l.price !== null)) {
    const label = '거둔 것 전부 팔기';
    const bw = textWidth(label, 9) + 10;
    button('st-allcrops', x + W - 8 - bw, ty, label, sellAllCrops, {}, bw);
  }
  ctx.fillStyle = '#9c7146';
  ctx.fillRect(x + 8, ty + BTN_H + 1, W - 16, 1);

  // 목록
  const rows = store.tab === 'buy' ? buyRows() : sellRows();
  const listY = ty + BTN_H + 4;
  const footY = y + H - 22;
  const per = Math.max(1, Math.floor((footY - 12 - listY) / ROW_H));
  const pages = Math.max(1, Math.ceil(rows.length / per));
  store.page = Math.min(store.page, pages - 1);
  if (!rows.length) text(store.tab === 'buy' ? '진열대가 비었다.' : '내놓을 물건이 없다.', x + 12, listY + 6, 9, PARCH_DIM);
  rows.slice(store.page * per, store.page * per + per).forEach((r, i) => {
    const ry = listY + i * ROW_H;
    const rw = W - 16;
    const rx = x + 8;
    // 오른쪽 버튼들
    let bx = rx + rw;
    const btns: [number, string, () => void, boolean][] = [];
    for (const [label, fn, off] of [...r.many].reverse()) {
      const bw = textWidth(label, 7) + 10;
      bx -= bw + 2;
      btns.push([bx, label, fn, !!off]);
    }
    const priceR = bx - 4;
    // 줄 전체를 누르면 하나 (버튼보다 먼저 등록해 버튼이 위에 온다). 흐린 줄도 누르면 못 하는 까닭을 아래에 적는다
    addHit(`st-row-${r.id}`, rx, ry, priceR - rx, ROW_H - 2, r.one);
    if (r.dim) ctx.globalAlpha = 0.55;
    nine('classicSlot', rx, ry, 16, 16);
    drawItemIcon(r.item, rx + 4, ry + 4);
    if (press.id === `st-row-${r.id}`) sprite('selectGreen', rx - 1, ry - 1);
    text(clip(r.name, 9, priceR - rx - 60), rx + 20, ry, 9, PARCH_INK);
    text(clip(r.info, 7, priceR - rx - 50), rx + 20, ry + 11, 7, PARCH_DIM);
    if (r.price) money(priceR, ry + 3, Number(r.price), PARCH_INK);
    ctx.globalAlpha = 1;
    for (const [bxx, label, fn, off] of btns) button(`st-${r.id}-${label}`, bxx, ry, label, fn, { font: 7, disabled: r.dim || off }, textWidth(label, 7) + 10);
  });

  // 아래: 마지막 한 일, 공급 위기 안내, 쪽, 닫기
  const footNote = store.tab === 'sell' && G.crisis && store.msg.startsWith(store.keeper) ? `지금 시세: ${G.crisis.reason}` : store.msg;
  text(clip(footNote, 7, W - 24), x + 12, footY - 10, 7, store.tab === 'sell' && G.crisis ? PARCH_GOLD : PARCH_DIM);
  let fx = x + W - 10;
  fx -= 40;
  button('st-close', fx, footY, '닫기', closeStore, {}, 40);
  if (pages > 1) {
    fx -= 34;
    button('st-next', fx, footY, '다음', () => (store.page = Math.min(pages - 1, store.page + 1)), { disabled: store.page >= pages - 1 }, 32);
    fx -= 34;
    button('st-prev', fx, footY, '이전', () => (store.page = Math.max(0, store.page - 1)), { disabled: store.page <= 0 }, 32);
    text(`${store.page + 1}/${pages}`, x + 12, footY + 4, 7, PARCH_DIM);
  } else {
    text('줄을 누르면 하나씩', x + 12, footY + 4, 7, PARCH_DIM);
  }
}
