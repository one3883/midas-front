// 소지품 창 (메뉴 → 소지품): 가진 것을 칸에 아이콘으로 늘어놓는다.
// 칸을 누르면 아래에 이름·개수·설명·가게에 넘기면 받는 값을 보여 준다.
// 보여 주기만 하고 아무것도 바꾸지 않는다 (사고팔기는 잡화점, 유물 끼우기는 메뉴 → 유물 칸).

import { J } from '../core/korean';
import { G } from '../core/state';
import { CROP_IDS, CROPS } from '../map/crops';
import { FULL_PER_MEAL, TOO_FULL, eat } from '../player/hunger';
import { ITEM_NAMES, countItem, removeItem } from '../player/inventory';
import { LIMBS, LIMB_SUPPLIES, durLabel, freeSlots, oilLimb, ownedLimbs, takeOffLimb, wearLimb, type LimbId } from '../player/limbs';
import { P } from '../player/player';
import { RELICS } from '../player/relics';
import { gainStamina } from '../player/stamina';
import { family } from '../units/people';
import { addBond } from '../units/relations';
import { addStock, ensureHouseFields } from '../village/farmEconomy';
import { GOODS } from '../village/goods';
import { FISH_MAP, OLD_BOOT_ID, RODS } from '../village/fishing';
import { refusedWhy, sellPrice } from '../rules/trade';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { corners, nine, sprite } from './assets';
import { addHit } from './hits';
import { drawItemIcon, hasItemIcon } from './itemIcons';
import { log } from './log';
import { playSfx } from './sfx';
import { DIM, GOLD, INK, clip, clipRect, text, textWidth, wrap } from './text';
import { button } from './widgets';
import { FIBER_PRICES, FLOWER_ITEMS, HERB_PRICES, LOG_PRICES, ORE_PRICES } from '../rules/gathering';

interface Entry { id: string; name: string; n: number; desc: string }

let picked = '';
let bagRowOffset = 0;

const RELIC_DESC: Record<string, string> = {
  dew: '한 방울이면 사흘을 잠든다. 뒤틀린 자도 잠재운다.',
  soap: '거품에 닿으면 변환과 살기가 씻겨 힘을 잃고 주저앉는다.',
  rubberBand: '팔다리를 찰나에 휘감아 움직이지 못하게 묶어 둔다.',
  bracelet: '주먹을 내지르면 공기포 한 발이 터지고 팔찌는 소모된다.',
  wand: '끝으로 가리키면 번개가 뻗어 나간다. 다 쓰면 잠든다.',
  doll: '지닌 사람이 입을 치명상을 한 번 대신 받고 녹아내린다.',
  excalibur: '대장장이가 영감 끝에 벼린 성검. 방어를 가르는 일격을 꽂는다.',
  skyCloak: '재봉사가 바람을 엮어 지은 외투. 걸음과 회피를 크게 끌어올린다.',
  skeletonKey: '어느 집 자물쇠든 소리 없이 여는 고대 열쇠. 잠긴 금고를 소모 없이 열 수 있다.',
};

const seedCrop = (id: string) => CROP_IDS.map((c) => CROPS[c]).find((c) => c.seedItem === id);

export function describeItem(id: string): string {
  // 가진 의수 한 점: 'limb:<번호>' (P.limbs 위치). 상점 설명 + 내구도
  if (id.startsWith('limb:')) {
    const l = ownedLimbs()[Number(id.slice(5))];
    return l ? `${LIMBS[l.id as LimbId].desc} ${durLabel(l)}${l.on ? ` · ${l.on}에 끼움` : ''}.` : '';
  }
  const supply = LIMB_SUPPLIES.find((s) => s.item === id);
  if (supply) return supply.desc;
  if (id === 'money') return '연방 통일화폐.';
  if (id === 'axe') return '목수에게 산 도끼. 벌목 나무를 바라보고 [E]를 누르면 찍는다. 손에 들지 않아도 소지품에 있으면 된다.';
  if (id === 'pickaxe') return '대장장이에게 산 곡괭이. 광맥을 바라보고 [E]를 누르면 캔다. 손에 들지 않아도 소지품에 있으면 된다.';
  if ((FLOWER_ITEMS as readonly string[]).includes(id)) return '성 밖 덤불에서 꺾은 꽃. 그 지역에서만 피고 겨울에는 시든다. 팔 데는 없지만 선물로 건넬 수 있다. 사람마다 좋아하는 꽃이 하나씩 있다.';
  if (FIBER_PRICES[id]) return `성 밖에서 뜯은 섬유 식물. 그 지역에서만 자라고 겨울에는 시든다. 재봉사에게 한 줌에 ${FIBER_PRICES[id]}닢에 팔 수 있다.`;
  if (HERB_PRICES[id]) return `성 밖 풀숲에서 뜯은 약초. 그 지역에서만 돋고 겨울에는 시든다. 의원에게 하나에 ${HERB_PRICES[id]}닢에 팔 수 있다.`;
  if (ORE_PRICES[id]) return `광맥을 캐서 얻은 광석. 그 지역에서만 난다. 대장장이에게 하나에 ${ORE_PRICES[id]}닢에 팔 수 있다.`;
  if (LOG_PRICES[id]) return `도끼로 나무를 베어 얻은 통나무. 목수에게 하나에 ${LOG_PRICES[id]}닢에 팔 수 있다.`;
  if (id === 'dagger') return '늘 지니고 다니는 단검.';
  if (id === 'forestKingCore') return '바위산 꼭대기의 숲의 왕에게서 꺼낸 핵. 주먹만 하고, 다른 핵보다 무겁다. 떠돌이 학자가 찾던 것이다.';
  if (id === 'mindPotion') return '떠돌이 학자가 숲의 왕의 핵을 갈아 넣어 달인 약. 흐린 초록 물이 한 병. 뒤틀린 것 속에 남은 사람 마음을 키운다고 한다. [먹을 것]에서 오른팔에게 먹인다.';
  if (id === 'bakedCookie') return '작물을 빻아 반죽해 납작하게 구운 과자. 오른팔이 처음 한 말이 이것이었다. [먹을 것]에서 오른팔에게 먹인다.';
  if (id === 'knot') return '뒤틀린 자에게서 꺼낸 증표. 현상금은 핵을 보고 치른다.';
  if (id === 'hair') return '재질로 바꾼 머리카락. 다시 자란다.';
  if (id === 'matPart') return `마을 사람 손끝에서 떼어 온 재질 조각(${(P.matParts ?? []).join(', ') || '특수'}). 충동에 빠진 장인에게 건넬 수 있다.`;
  if (id === 'bow') return '숲 사냥꾼이 쓰는 붉은 느릅나무 활. 지니고 있으면 전투에서 [활 쏘기](사거리 4)를 쓸 수 있다.';
  if (id === 'torch') return '타오르는 횃불. 전투에서 야생동물에게 [위협 추방]으로 쓰면 놀라 달아나게 한다.';
  if (id === 'lockpick') return '대장간에서 맞춘 얇은 자물쇠 따개. 잠긴 남의 집 금고를 한 번 열 때 쓰인다.';
  if (id === 'woodenLock') return '집 궤짝에 다는 1단계 나무 빗장. 엉성한 밤 도둑을 막아 준다.';
  if (id === 'ironLock') return '대장장이가 벼린 2단계 쇠 자물쇠. 어지간한 도둑은 열지 못한다.';
  if (id === 'chicken') return '주인공 집 닭장에 들이는 닭. 매일 아침 달걀을 낳고 번식할 수 있다.';
  if (id === 'sheep') return '주인공 집 축사에 들이는 양. 양털을 깎아 장터나 직물점에 팔 수 있다.';
  if (id === 'cow') return '주인공 집 축사에 들이는 젖소. 매일 아침 우유를 짤 수 있다.';
  if (id === 'rareSeedBundle') return '계절을 가리지 않고 심을 수 있는 작물 씨앗과 하룻밤 밀 씨앗이 함께 든 희귀 묶음.';
  if (id === 'bait') return '낚시 미끼. 유리섬유·명품 낚싯대로 낚시할 때 입질이 빨라지고 좋은 물고기가 잘 문다.';
  if (id === 'trapBobber') return '함정 찌. 명품 낚싯대에 달면 물고기가 초록 막대 밖으로 벗어나도 쉽게 놓치지 않는다.';
  if (id === OLD_BOOT_ID) return '호수 밑바닥에서 건져 올린 낡은 장화. 쓸모가 없다.';
  const rod = RODS.find((r) => r.id === id);
  if (rod) return rod.desc;
  const fish = FISH_MAP.get(id);
  if (fish) return `물에서 낚은 ${fish.name}. 먹으면 ${fish.foodMeals}끼를 채우고, 낚시꾼의 집에 ${fish.price}닢에 팔 수 있다.`;
  if (RELICS[id]) {
    const crafted = G.craftedRelics[id];
    return crafted
      ? `${RELICS[id].grade} 유물(${crafted.maker} 작). ${crafted.story}${crafted.history?.length ? ` 내력: ${crafted.history.join(' → ')}` : ''}`
      : `${RELICS[id].grade} 유물. ${RELIC_DESC[id] ?? ''}`;
  }
  if (id === 'overnightSeed') return '철을 가리지 않고 하룻밤에 다 자란다. 씨를 남기지 않는다.';
  const sc = seedCrop(id);
  if (sc) return `${sc.seedDesc} ${sc.sowingSeasons.length === 4 ? '아무 철에나' : `${sc.sowingSeasons.join('·')}에`} 심는다. ${sc.growthDays}일이면 ${sc.sky ? '다 자란다' : '거둔다'}.`;
  const crop = CROPS[id];
  if (crop) return `${crop.desc} ${J(`한 ${crop.unit}`, '으로', '로')} ${crop.foodMeals}끼를 먹는다.`;
  const good = GOODS[id];
  if (good) {
    if (good.desc) return good.desc;
    if (good.foodMeals > 0) return `상인이나 여관에서 구한 ${good.name}. 먹으면 배고픔을 달래고 기력을 회복한다 (${good.foodMeals}끼분).`;
    return `마을 장터에서 쓰이는 ${good.name}. 잡화점이나 거래에 쓸 수 있다.`;
  }
  return '';
}

function foodInfo(id: string): { meals: number; unit: string } | null {
  const good = GOODS[id];
  if (good && good.foodMeals > 0) return { meals: good.foodMeals, unit: good.unit };
  const crop = CROPS[id];
  if (crop && crop.foodMeals > 0) return { meals: crop.foodMeals, unit: crop.unit };
  const fish = FISH_MAP.get(id);
  if (fish && fish.foodMeals > 0) return { meals: fish.foodMeals, unit: fish.unit };
  return null;
}

export function eatFromBag(it: { id: string; name: string }) {
  const info = foodInfo(it.id);
  if (!info) return;
  if (P.full >= TOO_FULL) {
    log('배가 불러 더 들어가지 않는다.');
    return;
  }
  if (!removeItem(P.inv, it.id, 1)) return;
  eat(info.meals * FULL_PER_MEAL, `${J(`${it.name} 1${info.unit}`, '을', '를')} 먹었다. 속이 든든하다.`);
  gainStamina(info.meals * 6, '');
}

function storeAtHome(it: Entry) {
  const info = foodInfo(it.id);
  if (!info || P.gone || P.fugitive || !P.home || !removeItem(P.inv, it.id, 1)) return;
  ensureHouseFields(P.home);
  if (GOODS[it.id]) addStock(P.home.goods!, it.id, 1);
  else addStock(P.home.pantry!, it.id, 1);
  for (const m of family(P.home)) addBond(m, 2);
  log(`집 곳간에 ${J(`${it.name} 1${info.unit}`, '을', '를')} 두었다. 식구들과 함께 먹을 수 있다.`);
}

function entries(): Entry[] {
  const e: Entry[] = [{ id: 'money', name: '닢', n: G.money, desc: '' }, { id: 'dagger', name: '단검', n: 1, desc: '' }];
  if (G.pknots) e.push({ id: 'knot', name: '핵', n: G.pknots, desc: '' });
  for (const id of Object.keys(RELICS)) {
    const n = RELICS[id].count();
    if (n > 0) e.push({ id, name: RELICS[id].name, n, desc: '' });
  }
  if (P.hair) e.push({ id: 'hair', name: '바꾼 머리카락', n: P.hair, desc: '' });
  for (const s of P.inv) if (s.n > 0) e.push({ id: s.id, name: ITEM_NAMES[s.id] ?? s.id, n: s.n, desc: '' });
  // 의수는 내구도가 저마다 달라서 한 점씩 칸을 차지한다. 끼운 것도 여기서 보고 빼거나 기름을 먹인다
  ownedLimbs().forEach((l, i) => {
    e.push({ id: `limb:${i}`, name: `${LIMBS[l.id as LimbId].name}${l.on ? `(${l.on})` : ''}`, n: 1, desc: '' });
  });
  return e.map((x) => ({ ...x, desc: describeItem(x.id) }));
}

export function drawBag(close: () => void, onTab?: (tab: 'bag' | 'stats' | 'log' | 'chronicle') => void) {
  const x = 6;
  const y = 14;
  const W = BASE_W - 12;
  const H = BASE_H - 18;
  addHit('bag-bg', 0, 0, BASE_W, BASE_H, () => {});

  // Grim 상단 탭 ([내 정보] · [기록] · [소지품])
  if (onTab) {
    const tabs: { id: 'stats' | 'log' | 'bag' | 'chronicle'; label: string; icon: 'iconBody' | 'iconBook' | 'iconBag' | 'iconScroll' }[] = [
      { id: 'stats', label: '내 정보', icon: 'iconBody' },
      { id: 'log', label: '기록', icon: 'iconBook' },
      { id: 'chronicle', label: '연대기', icon: 'iconScroll' },
      { id: 'bag', label: '소지품', icon: 'iconBag' },
    ];
    tabs.forEach((t, idx) => {
      const tw = 50;
      const tx = x + 12 + idx * (tw + 3);
      const active = t.id === 'bag';
      const ty = active ? y - 12 : y - 10;
      if (!active) ctx.globalAlpha = 0.72;
      nine('tabGrim', tx, ty, tw, 15);
      sprite(t.icon, tx + 6, ty + 4);
      clipRect(tx + 15, ty + 2, tw - 17, 11, () => {
        text(clip(t.label, 7, tw - 18), tx + 16, ty + 4, 7, active ? GOLD : INK);
      });
      ctx.globalAlpha = 1;
      if (!active) addHit(`bag-tab-${t.id}`, tx, ty, tw, 14, () => { playSfx('click'); onTab(t.id); });
    });
  }

  nine('grimPanel', x, y, W, H);
  text('소지품', x + 12, y + 6, 11, GOLD);
  const cashTxt = `${G.money}닢`;
  const cw = textWidth(cashTxt, 9);
  sprite('iconPurse', x + W - cw - 24, y + 8);
  text(cashTxt, x + W - cw - 12, y + 7, 9, GOLD);

  // 가로 점선 구분선 (Grim_UI 스타일)
  ctx.fillStyle = '#524034';
  for (let dx = x + 10; dx < x + W - 12; dx += 4) ctx.fillRect(dx, y + 20, 2, 1);

  const list = entries();
  const S = 20; // 칸 크기
  const GAP = 3;
  const barW = 14;
  const cols = Math.max(1, Math.floor((W - 22 - barW + GAP) / (S + GAP)));
  const totalRows = Math.max(1, Math.ceil(list.length / cols));
  const visRows = Math.min(3, totalRows);
  const maxOffset = Math.max(0, totalRows - visRows);
  if (bagRowOffset > maxOffset) bagRowOffset = maxOffset;

  const gx = x + 12 + barW;
  const gy = y + 24;

  // 왼쪽 세로 스크롤 바 장식 (Grim_UI 스타일)
  const sbX = x + 12;
  const sbY = gy + 2;
  const sbH = Math.max(36, visRows * (S + GAP) - GAP - 4);
  ctx.fillStyle = '#47362b';
  ctx.fillRect(sbX + 3, sbY + 4, 1, sbH - 8);
  ctx.fillStyle = '#9c8a78';
  ctx.fillRect(sbX + 2, sbY + 1, 3, 1);
  ctx.fillRect(sbX + 1, sbY + 2, 5, 1);
  ctx.fillRect(sbX + 1, sbY + sbH - 3, 5, 1);
  ctx.fillRect(sbX + 2, sbY + sbH - 2, 3, 1);
  const knobY = maxOffset > 0 ? sbY + 7 + Math.round(((sbH - 18) * bagRowOffset) / maxOffset) : sbY + 7;
  ctx.fillStyle = '#d4c3aa';
  ctx.fillRect(sbX + 2, knobY, 3, 4);
  if (maxOffset > 0) {
    addHit('bag-up', sbX - 2, sbY - 2, 12, Math.floor(sbH / 2), () => { bagRowOffset = Math.max(0, bagRowOffset - 1); });
    addHit('bag-dn', sbX - 2, sbY + Math.floor(sbH / 2), 12, Math.ceil(sbH / 2), () => { bagRowOffset = Math.min(maxOffset, bagRowOffset + 1); });
  }

  const startIdx = bagRowOffset * cols;
  const shown = list.slice(startIdx, startIdx + visRows * cols);
  shown.forEach((it, i) => {
    const sx = gx + (i % cols) * (S + GAP);
    const sy = gy + Math.floor(i / cols) * (S + GAP);
    nine('grimSlot', sx, sy, S, S);
    if (hasItemIcon(it.id)) drawItemIcon(it.id, sx + 6, sy + 6);
    else text(it.name.slice(0, 1), sx + 6, sy + 5, 9, INK); // 그림이 없는 물건은 첫 글자
    if (it.n !== 1) {
      const s = it.n > 999 ? '999+' : String(it.n);
      text(s, sx + S - 1 - textWidth(s, 7), sy + S - 8, 7, INK, '#000000');
    }
    if (picked === it.id) {
      nine('selectWhite', sx - 1, sy - 1, S + 2, S + 2);
      corners('White', sx, sy, S, S);
    }
    addHit(`bag-${it.id}`, sx, sy, S, S, () => { playSfx('click'); picked = it.id; });
  });

  // 고른 칸 설명
  const dy = gy + visRows * (S + GAP) + 5;
  const it = list.find((e) => e.id === picked);
  if (it) {
    const p = it.id === 'money' ? null : sellPrice(it.id);
    const sale = it.id === 'money' ? '' : p !== null ? ` · 잡화점에 넘기면 하나에 ${p}닢` : ` · ${refusedWhy(it.id) === '값을 쳐줄 수 없는 물건이다' ? '가게에 팔 수 없다' : refusedWhy(it.id)}`;
    const head = clip(`${it.name} ×${it.n}${sale}`, 9, W - 24);
    clipRect(x + 8, dy - 1, W - 16, Math.max(0, y + H - 24 - dy), () => {
      text(head, x + 12, dy, 9, GOLD);
      wrap(it.desc, 7, W - 24).slice(0, 3).forEach((l, i) => text(l, x + 12, dy + 12 + i * 9, 7, DIM));
    });
    const limb = it.id.startsWith('limb:') ? ownedLimbs()[Number(it.id.slice(5))] : null;
    if (limb) {
      // 의수: 끼우기(잃은 자리가 있을 때)·빼기, 의수 기름 먹이기
      if (limb.on) button('bag-limb-off', x + W - 98, y + H - 22, '빼기', () => takeOffLimb(limb), {}, 42);
      else button('bag-limb-on', x + W - 98, y + H - 22, '끼우기', () => { const why = wearLimb(limb); if (why) log(why); }, { disabled: !freeSlots(limb).length }, 42);
      button('bag-limb-oil', x + W - 170, y + H - 22, '기름 먹이기', () => { const why = oilLimb(limb); if (why) log(why); }, { disabled: countItem(P.inv, 'limbOil') <= 0 }, 68);
    }
    if (foodInfo(it.id)) {
      button('bag-eat', x + W - 98, y + H - 22, '먹기', () => eatFromBag(it), {}, 42);
      if (!P.gone && !P.fugitive && P.home) {
        button('bag-store', x + W - 158, y + H - 22, '집에 두기', () => storeAtHome(it), {}, 56);
      }
    }
  } else {
    text('칸을 누르면 설명이 나온다.', x + 12, dy, 7, DIM);
  }

  button('bag-close', x + W - 50, y + H - 22, '닫기', close, {}, 40);
}
