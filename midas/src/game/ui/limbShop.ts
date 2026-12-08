// 의수 구매 화면: 의수상점 주인(의수 장인)에게 말을 걸면 열린다.
//
// 보통 상점(ui/storePanel.ts)은 작은 칸에 물건을 늘어놓지만, 의수는 집 몇 채 값의 큰 물건이라
// 한 화면에 한 점씩, 화면을 꽉 채워 보여 준다.
//   왼쪽: 조명 아래 받침 위에 놓인 의수 그림 (작은 캔버스에 그려 크게 키운다)
//   오른쪽: 두 배 크기 이름, 한 줄 소개, 설명, 성능, 두 배 크기 값
//   아래: ◀ ▶ 넘기기, 큰 [사기] 버튼 (한 번 더 눌러야 산다), 나가기
//
// 사고 끼우는 규칙은 player/limbs.ts에 있다. 여기서는 보여 주고 버튼만 연결한다.

import { J } from '../core/korean';
import { G } from '../core/state';
import type { Npc } from '../core/types';
import { LIMBS, LIMB_IDS, type LimbId, gainLimb, ownsLimb, wearLimb, wornLimb } from '../player/limbs';
import { pMonster } from '../player/player';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { addBond } from '../units/relations';
import { nine } from './assets';
import { addHit, press } from './hits';
import { log } from './log';
import { playSfx } from './sfx';
import { type FontKey, text, textWidth, wrap } from './text';

const GOLD = '#f2c45a';
const GOLD_DIM = '#a07a30';
const PALE = '#e8dcc0';
const DIM = '#9c8c74';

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
  log(`${keeper.name}: “쇠로 짠 팔이다. 함부로 만지지 마라. 하나에 집 몇 채 값이다.”`);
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

/** 테스트용: 지금 보고 있는 의수 */
export const limbShopPicked = (): LimbId => LIMB_IDS[shop.idx];

/** 진열대에서 옆 의수로 넘긴다(d = -1 왼쪽, +1 오른쪽). 넘기면 '정말 산다' 확인과 말을 지운다. */
export function limbShopStep(d: number) {
  shop.idx = (shop.idx + LIMB_IDS.length + d) % LIMB_IDS.length;
  shop.confirm = false;
  shop.msg = '';
}

/** 보고 있는 의수를 산다 (확인 단계 없이. 버튼은 두 번 눌러야 여기로 온다) */
export function buyPickedLimb(): { ok: boolean; msg: string } {
  const limb = LIMBS[LIMB_IDS[shop.idx]];
  const keeper = shop.keeper?.name ?? '의수 장인';
  if (ownsLimb(limb.id)) return { ok: false, msg: '이미 가진 의수다.' };
  if (pMonster()) return { ok: false, msg: `${keeper}: “그 몸에는 달 자리가 없다.”` };
  if (G.money < limb.price) return { ok: false, msg: `${keeper}: “${limb.price.toLocaleString()}닢이다. 모자란 돈으로는 손가락 하나 못 판다.”` };
  G.money -= limb.price;
  gainLimb(limb.id);
  if (shop.keeper) addBond(shop.keeper, 8);
  playSfx('coin');
  const msg = `${J(limb.name, '을', '를')} ${limb.price.toLocaleString()}닢에 샀다. 장인이 왼팔에 가죽끈을 조이고 쇠 고리를 채운다. 팔이 무겁다.`;
  log(msg);
  return { ok: true, msg };
}

// ───────── 그림 ─────────

/** 큰 글씨: 비트맵 글꼴을 정수배로 키워 찍는다 (픽셀이 뭉개지지 않게) */
function bigText(s: string, x: number, y: number, f: FontKey, scale: number, color: string, shadow = '#000000') {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  text(s, 1, 1, f, shadow);
  text(s, 0, 0, f, color);
  ctx.restore();
}

/** 외곽선을 두른 네모 (의수 그림 그리기용) */
function part(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, edge = '#14100e') {
  g.fillStyle = edge;
  g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
}

/** 어깨 덮개·위팔·팔꿈치 관절 (두 의수 공통) */
function shoulder(g: CanvasRenderingContext2D) {
  part(g, 2, 6, 8, 13, '#b08850'); // 청동 어깨 덮개
  g.fillStyle = '#e0c080';
  g.fillRect(3, 7, 2, 10);
  part(g, 10, 9, 9, 7, '#8a94a6'); // 위팔 강철판
  g.fillStyle = '#d2dae6';
  g.fillRect(10, 9, 9, 1);
  g.fillStyle = '#14100e';
  g.fillRect(12, 13, 1, 1); // 리벳
  g.fillRect(16, 13, 1, 1);
  part(g, 19, 9, 5, 7, '#b08850'); // 팔꿈치 톱니 관절
  g.fillStyle = '#e0c080';
  g.fillRect(20, 10, 1, 1);
  g.fillRect(22, 14, 1, 1);
}

const LIMB_ART: Record<LimbId, (g: CanvasRenderingContext2D) => void> = {
  crossbow(g) {
    shoulder(g);
    part(g, 24, 10, 15, 5, '#8a94a6'); // 아래팔
    g.fillStyle = '#d2dae6';
    g.fillRect(24, 10, 15, 1);
    g.fillStyle = '#7a3a26'; // 가죽끈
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
    g.fillStyle = '#d2dae6';
    for (let k = 0; k <= 7; k++) {
      const bend = Math.round((k * k) / 16);
      g.fillRect(43 - bend, 8 - k, 1, 1);
      g.fillRect(43 - bend, 8 + k, 1, 1);
    }
    // 시위
    g.fillStyle = '#e8e0d0';
    g.strokeStyle = '#e8e0d0';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(39.5, 0.5);
    g.lineTo(33.5, 8.5);
    g.lineTo(39.5, 16.5);
    g.stroke();
    // 재워 둔 쇠살
    g.fillStyle = '#3a2c22';
    g.fillRect(31, 6, 14, 1);
    g.fillStyle = '#d2dae6';
    g.fillRect(45, 5, 2, 3);
  },
  cannon(g) {
    shoulder(g);
    part(g, 23, 5, 20, 14, '#3a3836'); // 포신
    g.fillStyle = '#6a6662';
    g.fillRect(23, 7, 20, 2); // 포신 윗면 빛
    g.fillStyle = '#26221e';
    g.fillRect(23, 16, 20, 3);
    for (const bx of [26, 33, 40]) {
      // 청동 띠
      g.fillStyle = '#14100e';
      g.fillRect(bx - 1, 4, 4, 16);
      g.fillStyle = '#b08850';
      g.fillRect(bx, 5, 2, 14);
      g.fillStyle = '#e0c080';
      g.fillRect(bx, 5, 1, 14);
    }
    part(g, 43, 3, 3, 18, '#3a3836'); // 포구 테
    g.fillStyle = '#6a6662';
    g.fillRect(43, 3, 1, 18);
    g.fillStyle = '#0a0808';
    g.fillRect(45, 8, 1, 8); // 포구 구멍
    part(g, 29, 1, 2, 4, '#b08850'); // 약실 심지관
    g.fillStyle = '#c8c8d0';
    g.fillRect(30, 0, 1, 1);
  },
};

const artCache: Partial<Record<LimbId, HTMLCanvasElement>> = {};
function limbArt(id: LimbId): HTMLCanvasElement {
  if (artCache[id]) return artCache[id]!;
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 24;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  LIMB_ART[id](g);
  return (artCache[id] = c);
}

/** 크게 그린 버튼 (보통 버튼보다 높고, 글씨를 두 배로) */
function bigButton(id: string, x: number, y: number, w: number, h: number, label: string, fn: () => void, o: { disabled?: boolean; hot?: boolean } = {}) {
  const down = press.id === id && !o.disabled;
  nine(down ? 'buttonDown' : o.hot ? 'buttonOn' : 'button', x, y, w, h);
  if (o.disabled) ctx.globalAlpha = 0.45;
  const scale = textWidth(label, 9) * 2 + 12 <= w ? 2 : 1;
  const tw = textWidth(label, 9) * scale;
  bigText(label, x + (w - tw) / 2, y + (h - 9 * scale) / 2, 9, scale, o.hot ? '#5c1e0c' : '#2c180c', 'rgba(0,0,0,0)');
  ctx.globalAlpha = 1;
  if (!o.disabled) addHit(id, x, y, w, h, () => { playSfx('click'); fn(); });
}

export function drawLimbShop() {
  if (!shop.open) return;
  const W = BASE_W, H = BASE_H;
  addHit('ls-bg', 0, 0, W, H, () => {});

  // 바탕: 어두운 진열실. 가운데 위에서 떨어지는 조명
  ctx.fillStyle = '#0c0908';
  ctx.fillRect(0, 0, W, H);
  const artW = Math.floor(W * 0.55);
  const glow = ctx.createRadialGradient(artW / 2, H * 0.42, 4, artW / 2, H * 0.42, H * 0.62);
  glow.addColorStop(0, 'rgba(255,214,140,.32)');
  glow.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  // 금빛 테두리 두 줄
  ctx.strokeStyle = GOLD_DIM;
  ctx.lineWidth = 1;
  ctx.strokeRect(3.5, 3.5, W - 7, H - 7);
  ctx.strokeStyle = GOLD;
  ctx.strokeRect(6.5, 6.5, W - 13, H - 13);

  const limb = LIMBS[LIMB_IDS[shop.idx]];
  const owned = ownsLimb(limb.id);
  const worn = wornLimb()?.id === limb.id;

  // 위: 가게 이름
  const head = `의수상점 · ${shop.keeper?.name ?? '의수 장인'}의 진열대   ${shop.idx + 1} / ${LIMB_IDS.length}`;
  text(head, 12, 11, 7, DIM);

  // 왼쪽: 받침 위의 의수 (정수배로 최대한 크게)
  const art = limbArt(limb.id);
  const footY = H - 60;
  const scale = Math.max(2, Math.min(Math.floor((artW - 24) / art.width), Math.floor((footY - 30) / art.height)));
  const aw = art.width * scale, ah = art.height * scale;
  const ax = Math.round((artW - aw) / 2) + 4;
  const ay = Math.round(footY - ah - 6);
  // 받침: 붉은 천을 깐 돌 받침
  ctx.fillStyle = '#2a1e18';
  ctx.fillRect(ax - 8, footY - 4, aw + 16, 10);
  ctx.fillStyle = '#6a1c18';
  ctx.fillRect(ax - 4, footY - 6, aw + 8, 4);
  ctx.fillStyle = '#9a3028';
  ctx.fillRect(ax - 4, footY - 6, aw + 8, 1);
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

  // 오른쪽: 이름 · 소개 · 설명 · 성능 · 값
  const rx = artW + 4;
  const rw = W - rx - 12;
  let y = 24;
  const nameScale = textWidth(limb.name, 11) * 2 <= rw ? 2 : 1;
  bigText(limb.name, rx, y, 11, nameScale, GOLD);
  y += 11 * nameScale + 6;
  for (const l of wrap(limb.tagline, 7, rw).slice(0, 2)) {
    text(l, rx, y, 7, PALE);
    y += 9;
  }
  y += 2;
  const a = limb.attack;
  const traits = [a.ignore ? '갑옷 무시' : '', a.blast ? '둘레 폭발' : '', a.push ? '밀쳐 냄' : '', a.stun ? '휘청임' : '', a.bleed ? '출혈' : '', limb.reload ? `${limb.reload - 1}라운드 식힘` : '매 차례'].filter(Boolean).join(' · ');
  for (const l of wrap(`사거리 ${a.range}칸 · 피해 ${a.dmg[0]}~${a.dmg[1]} · 명중 ${a.acc} · ${traits}`, 7, rw).slice(0, 3)) {
    text(l, rx, y, 7, DIM);
    y += 9;
  }

  // 값: 아주 크게
  const price = `${limb.price.toLocaleString()}닢`;
  const priceY = Math.max(y + 2, footY - 38);
  bigText(price, rx, priceY, 11, 2, owned ? GOLD_DIM : GOLD);
  const wallet = `가진 돈 ${G.money.toLocaleString()}닢`;
  text(wallet, rx, priceY + 27, 7, G.money >= limb.price || owned ? DIM : '#d06050');

  // 아래 줄: ◀ ▶ · 사기 · 나가기
  const by = H - 34;
  const bh = 24;
  bigButton('ls-prev', 12, by, 28, bh, '◀', () => limbShopStep(-1));
  bigButton('ls-next', 44, by, 28, bh, '▶', () => limbShopStep(1));
  const exitW = 54;
  bigButton('ls-exit', W - 12 - exitW, by, exitW, bh, '나가기', closeLimbShop);
  const buyX = 80, buyW = W - 12 - exitW - 6 - buyX;
  if (owned) {
    bigButton('ls-wear', buyX, by, buyW, bh, worn ? '왼팔에 끼우고 있다' : '왼팔에 바꿔 끼우기', () => {
      wearLimb(limb.id);
      shop.msg = `${J(limb.name, '을', '를')} 왼팔에 끼웠다.`;
      log(shop.msg);
      playSfx('click');
    }, { disabled: worn });
  } else if (!shop.confirm) {
    bigButton('ls-buy', buyX, by, buyW, bh, `사기`, () => {
      shop.confirm = true;
      shop.msg = `${shop.keeper?.name ?? '장인'}: “${limb.price.toLocaleString()}닢이다. 정말 들일 거냐?”`;
    }, { disabled: G.money < limb.price || pMonster() });
  } else {
    bigButton('ls-confirm', buyX, by, buyW, bh, `정말 산다`, () => {
      const r = buyPickedLimb();
      shop.confirm = false;
      shop.msg = r.msg;
    }, { hot: true });
  }

  // 아래 두 줄: 장인의 말(사려 할 때·산 뒤), 없으면 의수 설명
  const say = shop.msg || limb.desc;
  wrap(say, 7, W - 24).slice(0, 2).forEach((l, k) => text(l, 12, footY + 8 + k * 9, 7, shop.msg ? PALE : DIM));
}
