// 의수 구매 화면: 의수상점 주인(의수 장인)에게 말을 걸면 열린다.
//
// 보통 상점(ui/storePanel.ts)은 작은 칸에 물건을 늘어놓지만, 의수는 집 몇 채 값의 큰 물건이라
// 한 번에 한 점씩, 장인 초상화 오른쪽에 크게 보여 준다.
//   왼쪽: 조명 아래 받침 위에 놓인 그림 (작은 캔버스에 그려 크게 키운다)
//   오른쪽: 이름, 내구도(의수), 두 배 크기 값
//   그 아래: ◀ ▶ 넘기기, [사기], 나가기
//   아래 대화창(choice.ts drawShopTalk): 쓰임과 설명, 또는 장인의 말
//
// 진열 순서: 다리 2 → 팔 4 → 소모품 3 → 수리. 의수는 비싸서 한 번 더 눌러야 산다. 소모품·수리는 한 번에.
// 사고 고치는 규칙은 player/limbs.ts에 있다. 여기서는 보여 주고 버튼만 연결한다.

import { J } from '../core/korean';
import { G } from '../core/state';
import type { Npc } from '../core/types';
import { prostheticH } from '../map/map';
import {
  LIMBS, LIMB_IDS, LIMB_MAX_DUR, LIMB_SUPPLIES, REPAIR_DESC, durLabel, firstBroken, gainLimb, gainSupply, ownedLimbs, repairLimb, repairPrice,
  type LimbId, type LimbSupply,
} from '../player/limbs';
import { P, pMonster } from '../player/player';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { addBond } from '../units/relations';
import { nine } from './assets';
import { drawShopTalk, shopArea } from './choice';
import { addHit, press } from './hits';
import { log } from './log';
import { BAG_FULL_MSG, hasRoom } from '../player/inventory';
import { playSfx } from './sfx';
import { type FontKey, text, textWidth, wrap } from './text';

const GOLD = '#f2c45a';
const GOLD_DIM = '#a07a30';
const DIM = '#9c8c74';

/** 진열대 한 칸 */
type Ware = { kind: 'limb'; id: LimbId } | { kind: 'supply'; s: LimbSupply } | { kind: 'repair' };
let catalog: Ware[] | undefined;
const wares = (): Ware[] => (catalog ??= [
  ...LIMB_IDS.map((id): Ware => ({ kind: 'limb', id })),
  ...LIMB_SUPPLIES.map((s): Ware => ({ kind: 'supply', s })),
  { kind: 'repair' },
]);
/** 테스트·그림용 열쇠: 의수 id, 소모품 item, 'repair' */
const wareKey = (w: Ware) => (w.kind === 'limb' ? w.id : w.kind === 'supply' ? w.s.item : 'repair');

const shop: { open: boolean; keeper: Npc | null; idx: number; confirm: boolean; msg: string } = {
  open: false,
  keeper: null,
  idx: 0,
  confirm: false,
  msg: '',
};

export const limbShopOpen = () => shop.open;

export function openLimbShop(keeper: Npc) {
  shop.open = true;
  shop.keeper = keeper;
  shop.idx = 0;
  shop.confirm = false;
  shop.msg = '';
  shop.msg = '“쇠로 짠 팔다리다. 함부로 만지지 마라. 하나에 집 몇 채 값이다.”';
  log(`${keeper.name}: “쇠로 짠 팔다리다. 함부로 만지지 마라. 하나에 집 몇 채 값이다.”`);
  G.paused = true;
  playSfx('panel_open');
}

export function closeLimbShop() {
  if (!shop.open) return;
  shop.open = false;
  shop.keeper = null;
  G.paused = false;
  playSfx('panel_open');
}

/** 테스트용: 지금 보고 있는 칸의 열쇠 (의수 id, 소모품 item, 'repair') */
export const limbShopPicked = (): string => wareKey(wares()[shop.idx]);

/** 진열대에서 옆 칸으로 넘긴다(d = -1 왼쪽, +1 오른쪽). 넘기면 '정말 산다' 확인과 말을 지운다. */
export function limbShopStep(d: number) {
  const count = wares().length;
  shop.idx = (shop.idx + count + d) % count;
  shop.confirm = false;
  shop.msg = '';
}

/** 돈을 내고 가게 금고에 넣는다 */
function pay(price: number) {
  G.money -= price;
  if (prostheticH) prostheticH.money += price;
  playSfx('coin');
}

/** 보고 있는 칸을 산다(수리면 고친다). 확인 단계 없이: 의수 버튼은 두 번 눌러야 여기로 온다 */
export function buyPickedLimb(): { ok: boolean; msg: string } {
  const w = wares()[shop.idx];
  const keeper = shop.keeper?.name ?? '의수 장인';
  if (w.kind === 'repair') {
    const l = firstBroken();
    if (!l) return { ok: false, msg: `${keeper}: “부서진 게 없는데 뭘 고치라는 거냐.”` };
    const price = repairPrice(l);
    if (G.money < price) return { ok: false, msg: `${keeper}: “${price}닢이다. 쇠를 다시 붙이는 데도 돈이 든다.”` };
    pay(price);
    repairLimb(l);
    const msg = `${J(LIMBS[l.id as LimbId].name, '을', '를')} ${price}닢에 고쳤다. 장인이 부러진 쇠를 달궈 다시 잇는다.`;
    log(msg);
    return { ok: true, msg };
  }
  if (w.kind === 'supply') {
    if (G.money < w.s.price) return { ok: false, msg: `${keeper}: “${w.s.price}닢이다. 그것도 없으면 나가라.”` };
    if (!hasRoom(P.inv, w.s.item)) return { ok: false, msg: BAG_FULL_MSG };
    pay(w.s.price);
    gainSupply(w.s);
    const msg = `${J(w.s.name, '을', '를')} ${w.s.price}닢에 샀다. 가방에 넣었다.`;
    log(msg);
    return { ok: true, msg };
  }
  const limb = LIMBS[w.id];
  if (pMonster()) return { ok: false, msg: `${keeper}: “그 몸에는 달 자리가 없다.”` };
  if (G.money < limb.price) return { ok: false, msg: `${keeper}: “${limb.price.toLocaleString()}닢이다. 모자란 돈으로는 손가락 하나 못 판다.”` };
  pay(limb.price);
  gainLimb(limb.id);
  if (shop.keeper) addBond(shop.keeper, 8);
  const msg = `${J(limb.name, '을', '를')} ${limb.price.toLocaleString()}닢에 샀다. 장인이 기름 먹인 천에 싸서 건넨다. 가방이 무겁다.`;
  log(msg);
  return { ok: true, msg };
}

// ───────── 그림 ─────────

/** 큰 글씨: 비트맵 글꼴을 정수배로 키워 찍는다 (픽셀이 뭉개지지 않게) */
function bigText(s: string, x: number, y: number, f: FontKey, scale: number, color: string, shadow: string | null = '#000000') {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  if (shadow) text(s, 1, 1, f, shadow);
  text(s, 0, 0, f, color);
  ctx.restore();
}

/** 외곽선을 두른 네모 (그림 그리기용) */
function part(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, edge = '#14100e') {
  g.fillStyle = edge;
  g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
}

const STEEL = '#8a94a6', STEEL_HI = '#d2dae6', BRONZE = '#b08850', BRONZE_HI = '#e0c080', IRON = '#3a3836', LEATHER = '#7a3a26';

/** 어깨 덮개·위팔·팔꿈치 관절 (팔 의수 공통) */
function shoulder(g: CanvasRenderingContext2D) {
  part(g, 2, 6, 8, 13, BRONZE); // 청동 어깨 덮개
  g.fillStyle = BRONZE_HI;
  g.fillRect(3, 7, 2, 10);
  part(g, 10, 9, 9, 7, STEEL); // 위팔 강철판
  g.fillStyle = STEEL_HI;
  g.fillRect(10, 9, 9, 1);
  g.fillStyle = '#14100e';
  g.fillRect(12, 13, 1, 1); // 리벳
  g.fillRect(16, 13, 1, 1);
  part(g, 19, 9, 5, 7, BRONZE); // 팔꿈치 톱니 관절
  g.fillStyle = BRONZE_HI;
  g.fillRect(20, 10, 1, 1);
  g.fillRect(22, 14, 1, 1);
}

/** 넓적다리 소켓 (다리 의수 공통, 다리를 옆으로 눕혀 그린다: 왼쪽이 무릎 위) */
function thigh(g: CanvasRenderingContext2D) {
  part(g, 2, 6, 9, 12, '#5a3a24'); // 가죽 소켓
  g.fillStyle = '#8a5a34';
  g.fillRect(3, 7, 7, 2);
  g.fillStyle = LEATHER;
  g.fillRect(5, 6, 2, 12); // 조이는 끈
  part(g, 11, 9, 4, 6, BRONZE); // 무릎 관절
  g.fillStyle = BRONZE_HI;
  g.fillRect(12, 10, 1, 1);
}

const ART: Record<string, (g: CanvasRenderingContext2D) => void> = {
  ironLeg(g) {
    thigh(g);
    part(g, 15, 10, 20, 4, STEEL); // 정강이 쇠막대
    g.fillStyle = STEEL_HI;
    g.fillRect(15, 10, 20, 1);
    part(g, 33, 6, 6, 12, IRON); // 발목 쇠받침 (두꺼운 덧댐)
    g.fillStyle = '#6a6662';
    g.fillRect(33, 6, 1, 12);
    for (const ry of [8, 15]) { g.fillStyle = BRONZE_HI; g.fillRect(36, ry, 1, 1); } // 리벳
    part(g, 39, 3, 5, 18, IRON); // 넓적한 발판
    g.fillStyle = '#6a6662';
    g.fillRect(39, 3, 1, 18);
  },
  springLeg(g) {
    thigh(g);
    // 감은 용수철: 굵은 고리를 번갈아 찍는다
    for (let k = 0; k < 8; k++) {
      const x = 16 + k * 2;
      part(g, x, k % 2 ? 7 : 9, 1, 8, k % 2 ? STEEL_HI : STEEL);
    }
    part(g, 33, 10, 7, 4, STEEL); // 아래 정강이
    g.fillStyle = STEEL_HI;
    g.fillRect(33, 10, 7, 1);
    part(g, 40, 5, 4, 14, BRONZE); // 발판
    g.fillStyle = BRONZE_HI;
    g.fillRect(40, 5, 1, 14);
  },
  woodLeg(g) {
    thigh(g);
    part(g, 15, 9, 22, 6, '#7a5230'); // 깎은 나무 정강이
    g.fillStyle = '#9c6c42';
    g.fillRect(15, 9, 22, 2);
    part(g, 24, 9, 2, 6, IRON); // 보강 쇠테
    part(g, 37, 8, 5, 8, IRON); // 닳지 않게 씌운 쇠굽
    g.fillStyle = STEEL;
    g.fillRect(37, 8, 1, 8);
  },
  hookArm(g) {
    shoulder(g);
    part(g, 24, 10, 12, 5, STEEL); // 아래팔
    g.fillStyle = STEEL_HI;
    g.fillRect(24, 10, 12, 1);
    g.fillStyle = LEATHER;
    g.fillRect(28, 10, 2, 5);
    // 갈고리: 앞으로 뻗었다가 아래로 굽는다
    part(g, 36, 11, 6, 2, IRON);
    part(g, 42, 11, 2, 8, IRON);
    part(g, 39, 18, 4, 2, IRON);
    part(g, 38, 16, 2, 2, IRON);
    g.fillStyle = '#6a6662';
    g.fillRect(36, 11, 6, 1);
    g.fillRect(42, 11, 1, 8);
  },
  shieldArm(g) {
    shoulder(g);
    part(g, 24, 10, 8, 5, STEEL); // 짧은 아래팔
    part(g, 30, 1, 14, 22, IRON); // 두꺼운 쇠판
    g.fillStyle = '#6a6662';
    g.fillRect(30, 1, 14, 2);
    g.fillRect(30, 1, 2, 22);
    g.fillStyle = BRONZE;
    g.fillRect(36, 9, 3, 6); // 가운데 청동 돌기
    g.fillStyle = BRONZE_HI;
    for (const [rx, ry] of [[33, 4], [41, 4], [33, 19], [41, 19]]) g.fillRect(rx, ry, 1, 1); // 리벳
  },
  crossbowArm(g) {
    shoulder(g);
    part(g, 24, 10, 15, 5, STEEL); // 아래팔
    g.fillStyle = STEEL_HI;
    g.fillRect(24, 10, 15, 1);
    g.fillStyle = LEATHER; // 가죽끈
    g.fillRect(27, 10, 2, 5);
    g.fillRect(33, 10, 2, 5);
    part(g, 26, 7, 18, 3, '#8a5a34'); // 나무 활틀
    g.fillStyle = '#b07a48';
    g.fillRect(26, 7, 18, 1);
    // 쇠 활대: 앞 끝에서 위아래로 휘어 뻗는다
    g.fillStyle = '#14100e';
    for (let k = 0; k <= 8; k++) {
      const bend = Math.round((k * k) / 16);
      g.fillRect(42 - bend, 8 - k, 3, 1);
      g.fillRect(42 - bend, 8 + k, 3, 1);
    }
    g.fillStyle = STEEL_HI;
    for (let k = 0; k <= 7; k++) {
      const bend = Math.round((k * k) / 16);
      g.fillRect(43 - bend, 8 - k, 1, 1);
      g.fillRect(43 - bend, 8 + k, 1, 1);
    }
    // 시위
    g.strokeStyle = '#e8e0d0';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(39.5, 0.5);
    g.lineTo(33.5, 8.5);
    g.lineTo(39.5, 16.5);
    g.stroke();
    // 재워 둔 화살
    g.fillStyle = '#3a2c22';
    g.fillRect(31, 6, 14, 1);
    g.fillStyle = STEEL_HI;
    g.fillRect(45, 5, 2, 3);
  },
  cannonArm(g) {
    shoulder(g);
    part(g, 23, 5, 20, 14, IRON); // 포신
    g.fillStyle = '#6a6662';
    g.fillRect(23, 7, 20, 2); // 포신 윗면 빛
    g.fillStyle = '#26221e';
    g.fillRect(23, 16, 20, 3);
    for (const bx of [26, 33, 40]) {
      // 청동 띠
      g.fillStyle = '#14100e';
      g.fillRect(bx - 1, 4, 4, 16);
      g.fillStyle = BRONZE;
      g.fillRect(bx, 5, 2, 14);
      g.fillStyle = BRONZE_HI;
      g.fillRect(bx, 5, 1, 14);
    }
    part(g, 43, 3, 3, 18, IRON); // 포구 테
    g.fillStyle = '#6a6662';
    g.fillRect(43, 3, 1, 18);
    g.fillStyle = '#0a0808';
    g.fillRect(45, 8, 1, 8); // 포구 구멍
    part(g, 29, 1, 2, 4, BRONZE); // 약실 심지관
    g.fillStyle = '#c8c8d0';
    g.fillRect(30, 0, 1, 1);
  },
  crossbowBolt(g) {
    // 짧게 깎은 화살 다섯 대를 끈으로 묶었다
    for (let k = 0; k < 5; k++) {
      const y = 6 + k * 3;
      g.fillStyle = '#14100e';
      g.fillRect(9, y - 1, 30, 3);
      g.fillStyle = '#8a5a34';
      g.fillRect(10, y, 26, 1); // 자루
      g.fillStyle = STEEL_HI;
      g.fillRect(36, y - 1, 3, 3); // 쇠 촉
      g.fillStyle = '#c8b8a0';
      g.fillRect(10, y - 1, 3, 1); // 깃
    }
    g.fillStyle = LEATHER;
    g.fillRect(21, 4, 3, 17); // 묶은 끈
  },
  gunpowder(g) {
    part(g, 16, 8, 16, 14, '#6a5a40'); // 삼베 봉지
    g.fillStyle = '#8a7a58';
    g.fillRect(17, 9, 6, 12);
    part(g, 20, 4, 8, 4, '#5a4a34'); // 묶은 목
    g.fillStyle = LEATHER;
    g.fillRect(19, 7, 10, 1);
    g.fillStyle = '#26221e';
    for (const [x, y] of [[24, 13], [27, 16], [22, 18], [28, 11]]) g.fillRect(x, y, 1, 1); // 새어 나온 화약
  },
  limbOil(g) {
    part(g, 15, 9, 14, 12, '#4a5a3a'); // 기름통
    g.fillStyle = '#6a7a52';
    g.fillRect(16, 10, 3, 10);
    part(g, 29, 11, 10, 2, '#4a5a3a'); // 긴 주둥이
    part(g, 38, 9, 2, 3, '#4a5a3a');
    part(g, 18, 5, 8, 3, BRONZE); // 손잡이
    g.fillStyle = '#c8a030';
    g.fillRect(40, 12, 1, 2); // 맺힌 기름
  },
  repair(g) {
    // 망치와 집게
    part(g, 8, 11, 26, 3, '#8a5a34'); // 망치 자루
    part(g, 32, 5, 7, 14, IRON); // 망치 머리
    g.fillStyle = '#6a6662';
    g.fillRect(32, 5, 7, 2);
    part(g, 10, 18, 22, 2, STEEL); // 집게
    part(g, 10, 3, 22, 2, STEEL);
    part(g, 30, 4, 2, 15, STEEL);
  },
};

const artCache: Record<string, HTMLCanvasElement> = {};
function wareArt(key: string): HTMLCanvasElement {
  if (artCache[key]) return artCache[key];
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 24;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  ART[key]?.(g);
  return (artCache[key] = c);
}

/** 크게 그린 버튼 (보통 버튼보다 높고, 글씨를 두 배로) */
function bigButton(id: string, x: number, y: number, w: number, h: number, label: string, fn: () => void, o: { disabled?: boolean; hot?: boolean } = {}) {
  const down = press.id === id && !o.disabled;
  nine(down ? 'buttonDown' : o.hot ? 'buttonOn' : 'button', x, y, w, h);
  if (o.disabled) ctx.globalAlpha = 0.45;
  const scale = h >= 24 && textWidth(label, 9) * 2 + 12 <= w ? 2 : 1;
  const tw = textWidth(label, 9) * scale;
  bigText(label, x + (w - tw) / 2, y + (h - 9 * scale) / 2 - (scale === 1 ? 2 : 0), 9, scale, o.hot ? '#5c1e0c' : '#2c180c', null);
  ctx.globalAlpha = 1;
  if (!o.disabled) addHit(id, x, y, w, h, () => { playSfx('click'); fn(); });
}

/** 칸마다 보여 줄 글: 이름·쓰임 한 줄·아래 줄(내구도 등)·값·설명 */
function wareInfo(w: Ware): { name: string; use: string; sub: string[]; price: number | null; priceLabel: string; desc: string } {
  if (w.kind === 'limb') {
    const l = LIMBS[w.id];
    const have = ownedLimbs().filter((o) => o.id === w.id).length;
    return {
      name: l.name, use: l.use, price: l.price, priceLabel: `${l.price.toLocaleString()}닢`, desc: l.desc,
      sub: [`${l.slot === 'leg' ? '다리' : '팔'} 의수 · 내구도 ${LIMB_MAX_DUR}/${LIMB_MAX_DUR} (최대 ${LIMB_MAX_DUR})`, have ? `가진 것 ${have}점` : ''].filter(Boolean),
    };
  }
  if (w.kind === 'supply') {
    return { name: w.s.name, use: w.s.use, price: w.s.price, priceLabel: `${w.s.price}닢`, desc: w.s.desc, sub: [] };
  }
  const b = firstBroken();
  const broken = ownedLimbs().filter((l) => l.broken);
  return {
    name: '의수 수리', use: '싸움에서 부서진 의수 고치기 · 의수 값의 1/5', desc: REPAIR_DESC,
    price: b ? repairPrice(b) : null, priceLabel: b ? `${repairPrice(b)}닢` : '—',
    sub: broken.length ? broken.slice(0, 2).map((l) => `${LIMBS[l.id as LimbId].name}: ${durLabel(l)}`) : ['부서진 의수가 없다'],
  };
}

export function drawLimbShop() {
  if (!shop.open) return;
  const { x: X, y: Y, w: W, h: H } = shopArea();
  addHit('ls-bg', 0, 0, BASE_W, BASE_H, () => {});

  // 바탕: 어두운 진열실. 그림 위에서 떨어지는 조명
  ctx.fillStyle = '#0c0908';
  ctx.fillRect(X, Y, W, H);
  const artW = Math.floor(W * 0.5);
  const glow = ctx.createRadialGradient(X + artW / 2, Y + H * 0.42, 4, X + artW / 2, Y + H * 0.42, H * 0.62);
  glow.addColorStop(0, 'rgba(255,214,140,.32)');
  glow.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(X, Y, W, H);
  // 금빛 테두리 두 줄
  ctx.lineWidth = 1;
  ctx.strokeStyle = GOLD_DIM;
  ctx.strokeRect(X + 0.5, Y + 0.5, W - 1, H - 1);
  ctx.strokeStyle = GOLD;
  ctx.strokeRect(X + 2.5, Y + 2.5, W - 5, H - 5);

  const w = wares()[shop.idx];
  const info = wareInfo(w);
  text(`의수상점 진열대   ${shop.idx + 1} / ${wares().length}`, X + 7, Y + 6, 7, DIM);

  // 왼쪽: 받침 위의 그림 (정수배로 최대한 크게)
  const art = wareArt(w.kind === 'limb' && w.id === 'woodArm' ? 'hookArm' : wareKey(w)); // 기존 팔 그림을 빌린다
  const by = Y + H - 24, footY = by - 12;
  const scale = Math.max(1, Math.min(Math.floor((artW - 8) / art.width), Math.floor((footY - Y - 20) / art.height)));
  const aw = art.width * scale, ah = art.height * scale;
  const ax = X + 4 + Math.round((artW - aw) / 2);
  const ay = footY - ah - 6;
  // 받침: 붉은 천을 깐 돌 받침
  ctx.fillStyle = '#2a1e18';
  ctx.fillRect(ax - 2, footY - 4, aw + 4, 8);
  ctx.fillStyle = '#6a1c18';
  ctx.fillRect(ax, footY - 6, aw, 4);
  ctx.fillStyle = '#9a3028';
  ctx.fillRect(ax, footY - 6, aw, 1);
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.fillRect(ax + 4, footY - 8, aw - 8, 2); // 그림자
  // 천천히 떠오르듯 1픽셀 숨쉬기
  const bob = Math.round(Math.sin(performance.now() / 600));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(art, ax, ay + bob, aw, ah);
  // 반짝임
  const tw = (performance.now() / 900) % 3;
  if (tw < 1) {
    const sx = ax + aw * (0.2 + 0.6 * tw), sy = ay + ah * 0.3 + bob;
    ctx.fillStyle = `rgba(255,250,220,${0.9 * (1 - Math.abs(tw - 0.5) * 2)})`;
    ctx.fillRect(sx - 3, sy, 7, 1);
    ctx.fillRect(sx, sy - 3, 1, 7);
  }

  // 오른쪽: 이름 · 내구도 · 값
  const rx = X + artW + 8, rw = X + W - 7 - rx;
  let y = Y + 17;
  const nameScale = textWidth(info.name, 11) * 2 <= rw ? 2 : 1;
  bigText(info.name, rx, y, 11, nameScale, GOLD);
  y += 11 * nameScale + 4;
  for (const l of info.sub.flatMap((t) => wrap(t, 7, rw)).slice(0, 3)) {
    text(l, rx, y, 7, DIM);
    y += 8;
  }
  // 값: 크게
  const priceScale = textWidth(info.priceLabel, 11) * 2 <= rw ? 2 : 1;
  bigText(info.priceLabel, rx, by - 13 - 12 * priceScale, 11, priceScale, info.price !== null && G.money >= info.price ? GOLD : GOLD_DIM);
  text(`가진 돈 ${G.money.toLocaleString()}닢`, rx, by - 11, 7, info.price === null || G.money >= info.price ? DIM : '#d06050');

  // 아래 줄: ◀ ▶ · 사기 · 나가기
  const bh = 18, exitW = 42;
  bigButton('ls-prev', X + 6, by, 22, bh, '◀', () => limbShopStep(-1));
  bigButton('ls-next', X + 30, by, 22, bh, '▶', () => limbShopStep(1));
  bigButton('ls-exit', X + W - 6 - exitW, by, exitW, bh, '나가기', closeLimbShop);
  const buyX = X + 56, buyW = X + W - 6 - exitW - 4 - buyX;
  const cannot = info.price === null || G.money < info.price || (w.kind === 'limb' && pMonster());
  const doBuy = () => {
    const r = buyPickedLimb();
    shop.confirm = false;
    shop.msg = spoken(r.msg);
  };
  if (w.kind !== 'limb') {
    bigButton('ls-buy', buyX, by, buyW, bh, w.kind === 'repair' ? '고치기' : '사기', doBuy, { disabled: cannot });
  } else if (!shop.confirm) {
    bigButton('ls-buy', buyX, by, buyW, bh, '사기', () => {
      shop.confirm = true;
      shop.msg = `“${info.priceLabel}이다. 정말 들일 거냐?”`;
    }, { disabled: cannot });
  } else {
    bigButton('ls-confirm', buyX, by, buyW, bh, '정말 산다', doBuy, { hot: true });
  }

  // 아래 대화창: 장인의 말(사려 할 때·산 뒤), 없으면 쓰임과 설명
  if (shop.keeper) drawShopTalk(shop.keeper, shop.msg, `${info.name} · ${info.use}`, info.desc);
}

/** 대화창에는 이미 이름이 떠 있으므로 말 앞의 "이름: "을 뗀다 */
const spoken = (msg: string) => msg.replace(/^[^“]*: (?=“)/, '');
